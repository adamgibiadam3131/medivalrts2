import { SoundFX } from './audio';
import { ALL_RESEARCH_IDS, BUILDING_DEFS, RESEARCH_DEFS, SPELL_DEFS, UNIT_DEFS } from './catalog';
import {
  BASE_BUILDING_CAP,
  BASE_POP_CAP,
  BUILDER_BUILD_RANGE,
  BUILDER_WORK_RADIUS,
  CAMERA_PAN_SPEED,
  CASTLE_MAX_HP,
  FIRST_WAVE_DELAY,
  INCOME_TICK_SEC,
  MAX_ZOOM,
  MIN_ZOOM,
  OUTPOST_GUARD_LEASH,
  OUTPOST_GUARD_MAX,
  OUTPOST_GUARD_RESPAWN,
  STARTING_BUILDERS,
  STARTING_GOLD,
  TOWER_WALL_LINK_DIST,
  TOWER_WALL_MIN_DIST,
  WAVE_INTERVAL,
  WORLD_H,
  WORLD_W,
} from './constants';
import { type GeneratedMap, generateMedievalMap, isPointInWater } from './mapGen';
import { RTSRenderer3D } from './renderer3d';
import type { BotDifficulty, GameSettings } from './settings';
import type {
  BuildMode,
  Building,
  BuildingType,
  CameraState,
  CommandRing,
  FloatingText,
  GamePhase,
  MapId,
  MarqueeBox,
  Particle,
  PlacementPreview,
  PlacementReason,
  Projectile,
  ResearchId,
  SpellEffect,
  SpellId,
  UISnapshot,
  Unit,
  UnitType,
  Vec2,
  WallLink,
  WheatField,
} from './types';

function distPointToSeg(px: number, py: number, x1: number, y1: number, x2: number, y2: number): { dist: number; cx: number; cy: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return { dist: Math.hypot(px - x1, py - y1), cx: x1, cy: y1 };
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return { dist: Math.hypot(px - cx, py - cy), cx, cy };
}

export class RTSEngine {
  private canvas: HTMLCanvasElement;
  private overlayCanvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private renderer: RTSRenderer3D;
  private sfx = new SoundFX();

  private map: GeneratedMap;
  private buildings: Building[] = [];
  private wallLinks: WallLink[] = [];
  private units: Unit[] = [];
  private projectiles: Projectile[] = [];
  private spellEffects: SpellEffect[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private commandRings: CommandRing[] = [];

  private phase: GamePhase = 'TITLE';
  private mapId: MapId = 'island';
  private gameMode: 'bot' | 'online' = 'bot';
  private playerColor = '#3b82f6';
  private castleColor = '#2e5282';
  private weaponColor = '#bec7d1';
  private bannerColor = '#2563eb';
  private vfxColor = '#fbbf24';
  private cameraSensitivity = 1.0;
  private cameraInvertPan = false;
  private edgePanning = false;
  private botDifficulty: BotDifficulty = 'normal';
  private playerSlotIndex = 0;
  private holdZActive = false;
  private totalEnemyCastles = 1;
  private onLocalAction: ((action: Record<string, unknown>) => void) | null = null;
  private gold = STARTING_GOLD;
  private enemyGold = 120;
  private elapsedSec = 0;
  private simTime = 0;
  private gameSpeed: 1 | 2 = 1;
  private waveTimer = FIRST_WAVE_DELAY;
  private waveNumber = 0;
  private fishingIncomeTimer = 0;

  private completedResearch = new Set<ResearchId>();
  private godMode = false;
  private buildMode: BuildMode = { kind: 'none' };
  private selectedBuildingId: string | null = null;
  private hoveredFieldId: string | null = null;
  private mouseScreen: Vec2 = { x: 0, y: 0 };
  private mouseInsideCanvas = false;
  private mouseWorld: Vec2 = { x: 0, y: 0 };
  private placementPreview: PlacementPreview | null = null;

  private camera: CameraState = {
    x: 560,
    y: WORLD_H - 420,
    zoom: 1,
    yaw: 0,
    pitch: 0.86,
    viewportW: 1280,
    viewportH: 720,
  };

  private marquee: MarqueeBox = {
    active: false,
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
  };

  private keys = new Set<string>();
  private isPanning = false;
  private isOrbiting = false;
  private rightDragActive = false;
  private rightDragMoved = false;
  private rightDragStart: Vec2 = { x: 0, y: 0 };
  private panLast: Vec2 = { x: 0, y: 0 };
  private orbitLast: Vec2 = { x: 0, y: 0 };
  private lastClickTime = 0;
  private lastClickUnitId: string | null = null;

  private nextId = 1;
  private rafId: number | null = null;
  private lastFrameTs = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fpsValue = 60;
  private snapshotTimer = 0;
  private onSnapshot: (snap: UISnapshot) => void;

  private toast: { id: number; text: string; tone: 'info' | 'warn' | 'good' } | null = null;
  private toastTimer = 0;
  private toastSeq = 1;

  constructor(canvas: HTMLCanvasElement, overlayCanvas: HTMLCanvasElement, onSnapshot: (snap: UISnapshot) => void) {
    this.canvas = canvas;
    this.overlayCanvas = overlayCanvas;
    const context = overlayCanvas.getContext('2d');
    if (!context) throw new Error('Overlay 2D context unavailable');
    this.ctx = context;
    this.renderer = new RTSRenderer3D(canvas);
    this.onSnapshot = onSnapshot;
    this.map = generateMedievalMap('island', 1453);
    this.resetWorld('TITLE');
    this.handleResize();
    this.bindEvents();
  }

  setActionCallback(cb: ((action: Record<string, unknown>) => void) | null): void {
    this.onLocalAction = cb;
  }

  setPlayerColor(color: string): void {
    this.playerColor = color;
  }

  setCosmetics(cos: {
    soldierColor: string;
    castleColor: string;
    weaponColor: string;
    bannerColor: string;
    vfxColor: string;
  }): void {
    this.playerColor = cos.soldierColor;
    this.castleColor = cos.castleColor;
    this.weaponColor = cos.weaponColor;
    this.bannerColor = cos.bannerColor;
    this.vfxColor = cos.vfxColor;
  }

  applySettings(settings: GameSettings): void {
    this.cameraSensitivity = settings.cameraSensitivity;
    this.cameraInvertPan = settings.cameraInvertPan;
    this.edgePanning = settings.edgePanning;
    this.botDifficulty = settings.botDifficulty;
    this.sfx.setVolume(settings.sfxVolume);
    this.renderer.setGraphicsQuality(settings.graphicsQuality);
    this.renderer.setResolutionScale(settings.resolutionScale);
    this.renderer.setShadowsEnabled(settings.shadows);
    this.renderer.setVfxEnabled(settings.vfxEnabled);
  }

  resetCameraAngle(): void {
    this.camera.yaw = 0;
    this.camera.pitch = 0.86;
    this.camera.zoom = 1;
    this.clampCamera();
  }

  getFps(): number {
    return this.fpsValue;
  }

  addGold(amount: number, fromName: string): void {
    this.gold += amount;
    this.sfx.playCoin(true);
    this.showToast(`${fromName} sana ${amount} altın gönderdi!`, 'good');
    this.emitSnapshot();
  }

  spendGold(amount: number): boolean {
    if (this.gold < amount || amount <= 0) return false;
    this.gold -= amount;
    this.emitSnapshot();
    return true;
  }

  getGodMode(): boolean {
    return this.godMode;
  }

  adminSetGodMode(enabled: boolean): void {
    this.godMode = enabled;
    if (enabled) {
      this.adminHealAll();
      this.showToast('Ölümsüzlük Modu AÇIK!', 'good');
    } else {
      this.showToast('Ölümsüzlük Modu kapatıldı.', 'info');
    }
    this.emitSnapshot();
  }

  adminAddGold(amount: number): void {
    this.gold += amount;
    this.sfx.playCoin(true);
    this.showToast(`Admin: +${amount} Altın eklendi.`, 'good');
    this.emitSnapshot();
  }

  adminInstantBuildAll(): void {
    let finished = 0;
    for (const b of this.buildings) {
      if (b.faction === 'player' && (b.isUnderConstruction || b.isUpgrading)) {
        const def = BUILDING_DEFS[b.type];
        const wasUpgrading = b.isUpgrading;
        b.isUnderConstruction = false;
        b.isUpgrading = false;
        b.buildProgress = 1;
        if (wasUpgrading) {
          b.level = 2;
          if (def.hpLv2) b.maxHp = def.hpLv2;
          if (def.incomePerMinLv2) b.incomePerMin = def.incomePerMinLv2;
          if (def.attackDamageLv2) b.attackDamage = def.attackDamageLv2;
        }
        b.hp = b.maxHp;
        finished += 1;
      }
    }
    this.rebuildWallLinks();
    this.sfx.playBuildComplete();
    this.showToast(finished > 0 ? `Admin: ${finished} yapı anında tamamlandı!` : 'Admin: İnşaat halinde yapı yok.', 'good');
    this.emitSnapshot();
  }

  adminHealAll(): void {
    for (const b of this.buildings) {
      if (b.faction === 'player') b.hp = b.maxHp;
    }
    for (const u of this.units) {
      if (u.faction === 'player') u.hp = u.maxHp;
    }
    this.sfx.playBuildComplete();
    this.showToast('Admin: Tüm dost birimler ve binalar tamir edildi!', 'good');
    this.emitSnapshot();
  }

  adminUnlockAllResearch(): void {
    for (const id of ALL_RESEARCH_IDS) this.completedResearch.add(id);
    this.sfx.playBuildComplete();
    this.showToast('Admin: Tüm araştırmalar açıldı!', 'good');
    this.emitSnapshot();
  }

  adminSpawnUnit(unitType: UnitType, count = 1): void {
    const castle = this.buildings.find((b) => b.id === 'castle_player') ?? this.buildings.find((b) => b.faction === 'player');
    const baseX = castle ? castle.x : this.map.playerCastlePos.x;
    const baseY = castle ? castle.y : this.map.playerCastlePos.y;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / Math.max(1, count) + Math.random() * 0.4;
      const dist = 96 + Math.random() * 38;
      const u = this.createUnitInstance(unitType, 'player', baseX + Math.cos(ang) * dist, baseY + Math.sin(ang) * dist);
      this.units.push(u);
    }
    this.sfx.playSelect();
    this.showToast(`Admin: ${count}× ${UNIT_DEFS[unitType].label} doğuruldu!`, 'good');
    this.emitSnapshot();
  }

  adminDamageEnemyCastles(amount: number): void {
    const enemyCastles = this.buildings.filter((b) => b.faction === 'enemy' && b.type === 'castle');
    for (const c of enemyCastles) {
      c.hp = Math.max(0, c.hp - amount);
      this.spawnFloatingText(c.x, c.y - 60, `-${amount}`, '#f87171', 18);
      if (c.hp <= 0) {
        this.handleBuildingDestroyed(c);
      }
    }
    this.sfx.playExplosion();
    this.emitSnapshot();
  }

  adminWinNow(): void {
    const enemyCastles = this.buildings.filter((b) => b.faction === 'enemy' && b.type === 'castle');
    for (const c of enemyCastles) {
      c.hp = 0;
      this.handleBuildingDestroyed(c);
    }
    if (this.phase !== 'VICTORY') {
      this.phase = 'VICTORY';
      this.sfx.playVictory();
      this.emitSnapshot();
    }
  }

  startMatch(options: { mode: 'bot' | 'online'; mapId: MapId; seed?: number; playerColor?: string; slotIndex?: number }): void {
    this.sfx.unlock();
    this.gameMode = options.mode;
    this.mapId = options.mapId;
    if (options.playerColor) this.playerColor = options.playerColor;
    this.playerSlotIndex = options.slotIndex ?? 0;
    this.resetWorld('PLAYING', options.seed ?? Math.floor(1000 + Math.random() * 8999));
    this.sfx.playBuildComplete();
    this.showToast(
      options.mode === 'online'
        ? `Online maç başladı! Harita: ${options.mapId.toUpperCase()}`
        : `Maç başladı! Harita: ${options.mapId.toUpperCase()} — Tüm düşman kalelerini yık!`,
      'info'
    );
  }

  applyRemoteAction(_slotIndex: number, action: Record<string, unknown>): void {
    if (this.phase !== 'PLAYING') return;
    const kind = String(action.kind || '');
    if (kind === 'spawn_unit') {
      const unitType = String(action.unitType || '') as UnitType;
      const x = Number(action.x || 0);
      const y = Number(action.y || 0);
      if (UNIT_DEFS[unitType]) {
        this.units.push(this.createUnitInstance(unitType, 'enemy', x, y));
      }
    } else if (kind === 'place_building') {
      const bType = String(action.buildingType || '') as BuildingType;
      const x = Number(action.x || 0);
      const y = Number(action.y || 0);
      if (BUILDING_DEFS[bType]) {
        this.buildings.push(this.createBuildingInstance(bType, 'enemy', x, y, false));
        if (bType === 'tower') this.rebuildWallLinks();
      }
    } else if (kind === 'wave_push') {
      const enemyCastle = this.buildings.find((b) => b.faction === 'enemy' && b.type === 'castle');
      if (enemyCastle) {
        const u = this.createUnitInstance('swordsman', 'enemy', enemyCastle.x - 60, enemyCastle.y + 60);
        u.targetPos = { x: this.map.playerCastlePos.x, y: this.map.playerCastlePos.y };
        u.state = 'moving';
        this.units.push(u);
      }
    }
  }

  private isWaterAt(x: number, y: number, padding = 0): boolean {
    return isPointInWater(x, y, this.map.waterZones, padding, this.map.isWaterWorld, this.map.landIslands);
  }

  private uid(prefix: string): string {
    this.nextId += 1;
    return `${prefix}_${this.nextId}`;
  }

  attachMinimap(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  start(): void {
    this.lastFrameTs = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastFrameTs) / 1000;
      this.lastFrameTs = now;
      if (rawDt > 0 && rawDt < 1) {
        this.fpsAccum += rawDt;
        this.fpsFrames += 1;
        if (this.fpsAccum >= 0.45) {
          this.fpsValue = Math.round(this.fpsFrames / this.fpsAccum);
          this.fpsAccum = 0;
          this.fpsFrames = 0;
        }
      }
      const dt = Math.min(rawDt, 0.05);
      this.update(dt);
      this.render();
      if (this.renderer.isSoftwareGl) {
        this.renderer.scheduleAfterDraw(() => {
          if (this.rafId !== null) tick(performance.now());
        });
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindEvents();
    this.renderer.dispose();
  }

  private createBuildingInstance(
    type: BuildingType,
    faction: 'player' | 'enemy',
    x: number,
    y: number,
    isUnderConstruction: boolean,
    fieldId?: string
  ): Building {
    const def = BUILDING_DEFS[type];
    return {
      id: this.uid(type),
      type,
      faction,
      x,
      y,
      radius: def.radius,
      hp: def.hp,
      maxHp: def.hp,
      level: 1,
      fieldId,
      isUnderConstruction,
      isUpgrading: false,
      buildProgress: isUnderConstruction ? 0 : 1,
      buildDuration: def.buildTime,
      assignedBuildersCount: 0,
      incomePerMin: def.incomePerMin ?? 0,
      incomeTimer: 0,
      attackCooldown: 0,
      attackRange: def.attackRange ?? 0,
      attackDamage: def.attackDamage ?? 0,
      healTimer: 0,
      guardRespawnTimer: 2,
      spellCooldown: 0,
      activeResearch: null,
      sailAngle: Math.random() * 2,
      bannerPhase: Math.random() * 3,
      hitFlash: 0,
      trainQueue: [],
      rallyPoint: faction === 'player' && def.trainable.length > 0 ? { x: x + def.radius + 58, y: y + 28 } : null,
      armed: true,
    };
  }

  private createUnitInstance(type: UnitType, faction: 'player' | 'enemy', x: number, y: number, guardHomeId?: string): Unit {
    const def = UNIT_DEFS[type];
    return {
      id: this.uid(type),
      type,
      faction,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: def.radius,
      hp: def.hp,
      maxHp: def.hp,
      speed: def.speed,
      damage: def.damage,
      attackRange: def.range,
      attackInterval: def.interval,
      isRanged: Boolean(def.isRanged),
      isNaval: Boolean(def.isNaval),
      isFlying: Boolean(def.isFlying),
      isHorse: Boolean(def.isHorse),
      isSiege: Boolean(def.isSiege),
      targetsBuildingsOnly: Boolean(def.targetsBuildingsOnly),
      isGuard: type === 'outpost_guard',
      guardHomeId,
      garrisonCap: def.garrisonCap ?? 0,
      garrisonMode: def.garrisonMode ?? 'land',
      garrisonedIds: [],
      garrisonedInId: null,
      isFishing: false,
      splashRadius: def.splashRadius ?? 0,
      facing: 0,
      state: 'idle',
      targetPos: null,
      targetBuildingId: null,
      targetUnitId: null,
      burnTimer: 0,
      burnTick: 0,
      stunTimer: 0,
      rampageTimer: 0,
      hasteTimer: 0,
      kingBuffTimer: 0,
      carryingGold: 0,
      walkPhase: Math.random() * 6,
      actionPhase: 0,
      soundTimer: 0,
      attackCooldown: 0,
      selected: false,
    };
  }

  resetWorld(targetPhase: GamePhase = 'PLAYING', seed = 1453): void {
    this.map = generateMedievalMap(this.mapId, seed);
    this.buildings = [];
    this.wallLinks = [];
    this.units = [];
    this.projectiles = [];
    this.spellEffects = [];
    this.particles = [];
    this.floatingTexts = [];
    this.commandRings = [];
    this.completedResearch.clear();

    this.gold = STARTING_GOLD;
    this.enemyGold = 120;
    this.elapsedSec = 0;
    this.gameSpeed = 1;
    this.waveTimer = FIRST_WAVE_DELAY;
    this.waveNumber = 0;
    this.fishingIncomeTimer = 0;
    this.buildMode = { kind: 'none' };
    this.selectedBuildingId = null;
    this.placementPreview = null;
    this.marquee.active = false;
    this.holdZActive = false;
    this.phase = targetPhase;
    this.toast = null;
    this.toastTimer = 0;

    // Assign Player Castle slot from allCastleSlots (6-castle maps!)
    const slots = this.map.allCastleSlots;
    const pSlot = slots[this.playerSlotIndex % slots.length] ?? this.map.playerCastlePos;
    this.map.playerCastlePos = pSlot;

    const playerCastle = this.createBuildingInstance('castle', 'player', pSlot.x, pSlot.y, false);
    playerCastle.id = 'castle_player';
    playerCastle.rallyPoint = { x: playerCastle.x + 125, y: playerCastle.y + 38 };
    this.buildings.push(playerCastle);

    // Spawn enemy castles (on 6-castle maps in Bot mode, spawn 2 active enemy castles for crisp pacing; in Online spawn opposing slots!)
    const enemySlots = slots.filter((_, idx) => idx !== (this.playerSlotIndex % slots.length));
    const activeEnemySlots = this.gameMode === 'online' ? enemySlots.slice(0, 1) : enemySlots.slice(0, 2);
    this.totalEnemyCastles = activeEnemySlots.length;
    activeEnemySlots.forEach((es, idx) => {
      const ec = this.createBuildingInstance('castle', 'enemy', es.x, es.y, false);
      ec.id = idx === 0 ? 'castle_enemy' : `castle_enemy_${idx}`;
      this.buildings.push(ec);
      if (idx === 0) {
        this.map.enemyCastlePos = es;
        // Enemy starter watchtower & defenders
        const tx = es.x + (es.x > WORLD_W / 2 ? -140 : 140);
        const ty = es.y + (es.y > WORLD_H / 2 ? -95 : 95);
        if (!this.isWaterAt(tx, ty, 20)) {
          this.buildings.push(this.createBuildingInstance('watchtower', 'enemy', tx, ty, false));
        }
        this.units.push(
          this.createUnitInstance('swordsman', 'enemy', es.x + (es.x > WORLD_W / 2 ? -95 : 95), es.y + 65),
          this.createUnitInstance('archer', 'enemy', es.x + (es.x > WORLD_W / 2 ? -110 : 110), es.y + 105)
        );
      }
    });

    // Enemy starting windmill on closest farm
    const mainEnemy = this.map.enemyCastlePos;
    const enemyField = [...this.map.wheatFields].sort(
      (a, b) => Math.hypot(a.x - mainEnemy.x, a.y - mainEnemy.y) - Math.hypot(b.x - mainEnemy.x, b.y - mainEnemy.y)
    )[0];
    if (enemyField && Math.hypot(enemyField.x - pSlot.x, enemyField.y - pSlot.y) > 260) {
      const ew = this.createBuildingInstance('windmill', 'enemy', enemyField.x, enemyField.y, false, enemyField.id);
      enemyField.buildingId = ew.id;
      this.buildings.push(ew);
    }

    // Starting Player King (irreplaceable! +50% damage, healing, and build speed aura)
    const king = this.createUnitInstance('king', 'player', playerCastle.x + 88, playerCastle.y + 82);
    this.units.push(king);

    // Starting Player Builders pre-selected near home castle
    for (let i = 0; i < STARTING_BUILDERS; i++) {
      const u = this.createUnitInstance(
        'builder',
        'player',
        playerCastle.x + 115 + i * 36,
        playerCastle.y + 34 + (i % 2 === 0 ? -12 : 16)
      );
      u.selected = true;
      this.units.push(u);
    }

    this.rebuildWallLinks();

    this.camera.zoom = 0.96;
    this.camera.x = playerCastle.x + 250;
    this.camera.y = playerCastle.y - 60;
    this.clampCamera();
    this.emitSnapshot();
  }

  // ---- Derived Cap & Limit Helpers ----

  private getMaxHuts(): number {
    return this.completedResearch.has('extra_hut') ? 7 : 6;
  }

  private getMaxHouses(): number {
    return this.completedResearch.has('extra_house') ? 7 : 6;
  }

  private getBuildingCap(): { used: number; max: number } {
    let used = 0;
    let max = BASE_BUILDING_CAP;
    for (const b of this.buildings) {
      if (b.faction !== 'player') continue;
      const def = BUILDING_DEFS[b.type];
      used += def.capCost;
      if (!b.isUnderConstruction) {
        max += def.capGrant;
      }
    }
    return { used, max };
  }

  private getPopCap(): { used: number; max: number } {
    let used = 0;
    let max = BASE_POP_CAP;
    for (const u of this.units) {
      if (u.faction !== 'player' || u.isGuard) continue;
      used += UNIT_DEFS[u.type].popCost;
    }
    for (const b of this.buildings) {
      if (b.faction !== 'player' || b.isUnderConstruction) continue;
      const def = BUILDING_DEFS[b.type];
      max += b.level === 2 ? def.popGrantLv2 : def.popGrant;
    }
    return { used, max };
  }

  private rebuildWallLinks(): void {
    const links: WallLink[] = [];
    const towers = this.buildings.filter((b) => b.type === 'tower' && !b.isUnderConstruction);
    for (let i = 0; i < towers.length; i++) {
      for (let j = i + 1; j < towers.length; j++) {
        const a = towers[i];
        const b = towers[j];
        if (a.faction !== b.faction) continue;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d >= TOWER_WALL_MIN_DIST && d <= TOWER_WALL_LINK_DIST) {
          links.push({
            id: `wall_${a.id}_${b.id}`,
            aId: a.id,
            bId: b.id,
            faction: a.faction,
            x1: a.x,
            y1: a.y,
            x2: b.x,
            y2: b.y,
            disabledTimer: 0,
          });
        }
      }
    }
    this.wallLinks = links;
  }

  // ---- Public UI Commands ----

  startGame(): void {
    this.sfx.unlock();
    this.sfx.playBuildComplete();
    this.phase = 'PLAYING';
    this.showToast('Buğday tarlalarına Yel Değirmeni (10) kur, kulelerle duvar ör ve düşman kalesini yık!', 'info');
    this.emitSnapshot();
  }

  togglePause(): void {
    if (this.phase === 'PLAYING') this.phase = 'PAUSED';
    else if (this.phase === 'PAUSED') this.phase = 'PLAYING';
    this.emitSnapshot();
  }

  toggleSpeed(): void {
    this.gameSpeed = this.gameSpeed === 1 ? 2 : 1;
    this.sfx.playSelect();
    this.emitSnapshot();
  }

  toggleMute(): void {
    this.sfx.unlock();
    this.sfx.toggleMute();
    this.emitSnapshot();
  }

  setBuildBuildingMode(buildingType: BuildingType): void {
    this.sfx.unlock();
    if (this.phase !== 'PLAYING') return;
    if (this.buildMode.kind === 'build' && this.buildMode.buildingType === buildingType) {
      this.buildMode = { kind: 'none' };
      this.placementPreview = null;
      this.emitSnapshot();
      return;
    }

    const def = BUILDING_DEFS[buildingType];
    if (this.gold < def.cost) {
      this.sfx.playError();
      this.showToast(`${def.label} için ${def.cost} altın gerekiyor.`, 'warn');
      return;
    }

    // Check max building limit upfront
    const currentCount = this.buildings.filter((b) => b.faction === 'player' && b.type === buildingType).length;
    const maxLimit =
      buildingType === 'builder_hut'
        ? this.getMaxHuts()
        : buildingType === 'house'
          ? this.getMaxHouses()
          : def.maxCount;
    if (maxLimit !== undefined && currentCount >= maxLimit) {
      this.sfx.playError();
      this.showToast(`${def.label} maksimum sınırına ulaştın (${currentCount}/${maxLimit}).`, 'warn');
      return;
    }

    const cap = this.getBuildingCap();
    if (def.capCost > 0 && cap.used + def.capCost > cap.max) {
      this.sfx.playError();
      this.showToast(`Yetersiz bina alanı (${cap.used}/${cap.max}). İnşaatçı Kulübesi kur!`, 'warn');
      return;
    }

    this.buildMode = { kind: 'build', buildingType };
    this.sfx.playSelect();
    this.updatePlacementPreview();
    this.emitSnapshot();
  }

  setMoveMode(): void {
    this.sfx.unlock();
    if (this.phase !== 'PLAYING') return;
    this.buildMode = this.buildMode.kind === 'move' ? { kind: 'none' } : { kind: 'move' };
    this.placementPreview = null;
    this.sfx.playSelect();
    this.emitSnapshot();
  }

  startSpellCast(spellId: SpellId): void {
    this.sfx.unlock();
    if (this.phase !== 'PLAYING' || !this.selectedBuildingId) return;
    const b = this.buildings.find((x) => x.id === this.selectedBuildingId && x.type === 'spell_factory');
    if (!b || b.isUnderConstruction) return;
    const def = SPELL_DEFS[spellId];
    if (b.spellCooldown > 0) {
      this.sfx.playError();
      this.showToast(`Büyü soğumada (${Math.ceil(b.spellCooldown)} sn kaldı).`, 'warn');
      return;
    }
    if (this.gold < def.cost) {
      this.sfx.playError();
      this.showToast(`${def.label} büyüsü için ${def.cost} altın gerekiyor.`, 'warn');
      return;
    }
    this.buildMode = { kind: 'spell', spellId, casterId: b.id };
    this.sfx.playSelect();
    this.emitSnapshot();
  }

  startResearch(researchId: ResearchId): void {
    this.sfx.unlock();
    if (this.phase !== 'PLAYING' || !this.selectedBuildingId) return;
    const b = this.buildings.find((x) => x.id === this.selectedBuildingId && x.type === 'armory');
    if (!b || b.isUnderConstruction) return;
    if (this.completedResearch.has(researchId)) {
      this.showToast('Bu araştırma zaten tamamlandı.', 'info');
      return;
    }
    if (b.activeResearch) {
      this.showToast('Cephanelikte zaten bir araştırma sürüyor.', 'warn');
      return;
    }
    const def = RESEARCH_DEFS[researchId];
    if (this.gold < def.cost) {
      this.sfx.playError();
      this.showToast(`${def.label} için ${def.cost} altın gerekiyor.`, 'warn');
      return;
    }
    this.gold -= def.cost;
    b.activeResearch = { id: researchId, timer: 0, duration: def.duration };
    this.sfx.playPlace();
    this.spawnFloatingText(b.x, b.y - 54, `${def.label} Başladı`, '#7dd3fc', 13);
    this.emitSnapshot();
  }

  trainUnitFromSelected(unitType: UnitType): void {
    this.sfx.unlock();
    if (this.phase !== 'PLAYING') return;
    const unitDef = UNIT_DEFS[unitType];
    if (unitDef.requiresResearch && !this.completedResearch.has(unitDef.requiresResearch)) {
      this.sfx.playError();
      this.showToast(`${unitDef.label} için önce Cephanelikte araştırma yap!`, 'warn');
      return;
    }

    let producer: Building | undefined;
    if (this.selectedBuildingId) {
      const sel = this.buildings.find((b) => b.id === this.selectedBuildingId && b.faction === 'player');
      if (sel && !sel.isUnderConstruction && BUILDING_DEFS[sel.type].trainable.includes(unitType)) {
        producer = sel;
      }
    }
    if (!producer) {
      producer = this.buildings.find(
        (b) => b.faction === 'player' && !b.isUnderConstruction && BUILDING_DEFS[b.type].trainable.includes(unitType)
      );
    }
    if (!producer) {
      this.sfx.playError();
      this.showToast(`${unitDef.label} üretmek için uygun binayı önce inşa et.`, 'warn');
      return;
    }

    if (this.gold < unitDef.cost) {
      this.sfx.playError();
      this.showToast(`${unitDef.label} için ${unitDef.cost} altın gerekiyor.`, 'warn');
      return;
    }
    if (unitDef.maxCount !== undefined) {
      const aliveCount = this.units.filter((u) => u.faction === 'player' && u.type === unitType).length;
      const queuedCount = this.buildings.reduce(
        (sum, b) => sum + (b.faction === 'player' ? b.trainQueue.filter((q) => q.unitType === unitType).length : 0),
        0
      );
      if (aliveCount + queuedCount >= unitDef.maxCount) {
        this.sfx.playError();
        this.showToast(`${unitDef.label} maksimum sınırına ulaştın (${unitDef.maxCount}).`, 'warn');
        return;
      }
    }
    const pop = this.getPopCap();
    if (pop.used + unitDef.popCost > pop.max) {
      this.sfx.playError();
      this.showToast(`Yetersiz birim alanı (${pop.used}/${pop.max}). Ev inşa et veya Sv.2 yap!`, 'warn');
      return;
    }
    if (producer.trainQueue.length >= 6) {
      this.showToast('Üretim kuyruğu dolu (en fazla 6).', 'warn');
      return;
    }

    this.gold -= unitDef.cost;
    producer.trainQueue.push({ unitType, timer: 0, duration: unitDef.trainTime });
    this.sfx.playSelect();
    this.spawnFloatingText(producer.x, producer.y - 54, `-${unitDef.cost} Altın`, '#fde68a', 12);
    this.emitSnapshot();
  }

  upgradeSelectedBuilding(): void {
    this.sfx.unlock();
    if (this.phase !== 'PLAYING' || !this.selectedBuildingId) return;
    const b = this.buildings.find((x) => x.id === this.selectedBuildingId && x.faction === 'player');
    if (!b || b.level !== 1 || b.isUnderConstruction || b.isUpgrading) return;
    const def = BUILDING_DEFS[b.type];
    if (!def.upgradeCost || !def.upgradeTime) return;

    if (this.gold < def.upgradeCost) {
      this.sfx.playError();
      this.showToast(`Sv.2 yükseltme için ${def.upgradeCost} altın gerekiyor.`, 'warn');
      return;
    }
    const nearby = this.getNearbyFriendlyBuilders(b.x, b.y);
    if (nearby.length === 0) {
      this.sfx.playError();
      this.showToast('Yükseltmek için önce bir inşaatçıyı binanın yanına götür!', 'warn');
      return;
    }

    this.gold -= def.upgradeCost;
    b.isUpgrading = true;
    b.buildProgress = 0;
    b.buildDuration = def.upgradeTime;
    this.sfx.playPlace();
    this.assignBuildersToBuilding(nearby, b);
    this.spawnFloatingText(b.x, b.y - 62, 'Sv.2 Başladı!', '#fde68a', 14);
    this.emitSnapshot();
  }

  selectPlayerCastle(): void {
    this.sfx.unlock();
    const castle = this.buildings.find((b) => b.id === 'castle_player');
    if (!castle) return;
    this.clearUnitSelection();
    this.selectedBuildingId = castle.id;
    this.buildMode = { kind: 'none' };
    this.placementPreview = null;
    this.focusOn(castle.x, castle.y);
    this.sfx.playSelect();
    this.emitSnapshot();
  }

  selectAllBuilders(): void {
    this.sfx.unlock();
    this.selectedBuildingId = null;
    let count = 0;
    for (const u of this.units) {
      const match = u.faction === 'player' && !u.garrisonedInId && u.type === 'builder';
      u.selected = match;
      if (match) count += 1;
    }
    if (count > 0) this.sfx.playSelect();
    this.emitSnapshot();
  }

  selectAllArmy(): void {
    this.sfx.unlock();
    this.selectedBuildingId = null;
    let count = 0;
    for (const u of this.units) {
      const match =
        u.faction === 'player' &&
        !u.isGuard &&
        !u.garrisonedInId &&
        u.type !== 'builder' &&
        u.type !== 'repairer' &&
        u.type !== 'fishing_boat';
      u.selected = match;
      if (match) count += 1;
    }
    if (count > 0) this.sfx.playSelect();
    this.emitSnapshot();
  }

  sellSelectedUnits(): void {
    this.sfx.unlock();
    if (this.phase !== 'PLAYING') return;
    const sellable = this.units.filter(
      (u) => u.selected && u.faction === 'player' && !u.isGuard && u.type !== 'king' && !u.garrisonedInId
    );
    if (sellable.length === 0) return;

    let totalRefund = 0;
    let totalLoot = 0;
    const removeIds = new Set<string>();
    for (const u of sellable) {
      // Safely eject any passengers before selling a transport
      if (u.garrisonedIds.length > 0) this.unloadTransport(u, true);
      const def = UNIT_DEFS[u.type];
      totalRefund += def.sellValue ?? Math.round(def.cost * 0.72);
      if (u.carryingGold > 0) {
        totalLoot += u.carryingGold;
        u.carryingGold = 0;
      }
      removeIds.add(u.id);
      this.spawnDustBurst(u.x, u.y, 6, '#fde047');
    }
    this.units = this.units.filter((u) => !removeIds.has(u.id));
    this.gold += totalRefund + totalLoot;
    this.sfx.playCoin(totalLoot > 0);
    this.showToast(
      totalLoot > 0
        ? `${sellable.length} birim satıldı (+${totalRefund} altın, +${totalLoot} çalıntı altın korundu)!`
        : `${sellable.length} birim satıldı (+${totalRefund} altın).`,
      'good'
    );
    this.emitSnapshot();
  }

  private canBoardTransport(transport: Unit, passenger: Unit): boolean {
    if (passenger.id === transport.id || passenger.faction !== transport.faction) return false;
    if (passenger.garrisonedInId || passenger.isGuard || passenger.isNaval || passenger.isFlying) return false;
    if (transport.garrisonMode === 'siege') {
      return passenger.isSiege;
    }
    if (transport.garrisonMode === 'any_non_siege') {
      return !passenger.isSiege;
    }
    // 'land' (war_wagon, balloon, horses): small non-siege, non-horse land units
    return !passenger.isSiege && !passenger.isHorse;
  }

  private isInFishingSpot(u: Unit): boolean {
    return this.map.fishingSpots.some((fs) => Math.hypot(u.x - fs.x, u.y - fs.y) <= fs.radius + u.radius);
  }

  private findNearestLandPoint(wx: number, wy: number, maxR = 135): Vec2 {
    if (!this.isWaterAt(wx, wy, -4)) return { x: wx, y: wy };
    for (let r = 28; r <= maxR; r += 14) {
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI * 2) / 16;
        const tx = Math.max(36, Math.min(WORLD_W - 36, wx + Math.cos(a) * r));
        const ty = Math.max(36, Math.min(WORLD_H - 36, wy + Math.sin(a) * r));
        if (!this.isWaterAt(tx, ty, -2)) return { x: tx, y: ty };
      }
    }
    return { x: wx, y: wy };
  }

  private loadIntoTransport(transport: Unit): number {
    if (transport.garrisonCap <= 0 || transport.garrisonedIds.length >= transport.garrisonCap) return 0;
    const loadRange = Math.max(transport.attackRange, 115);
    const candidates = this.units
      .filter((u) => this.canBoardTransport(transport, u) && Math.hypot(u.x - transport.x, u.y - transport.y) <= loadRange)
      .sort((a, b) => Math.hypot(a.x - transport.x, a.y - transport.y) - Math.hypot(b.x - transport.x, b.y - transport.y));
    let loaded = 0;
    for (const p of candidates) {
      if (transport.garrisonedIds.length >= transport.garrisonCap) break;
      if (p.garrisonedIds.length > 0) continue; // prevent nesting transports
      p.garrisonedInId = transport.id;
      p.selected = false;
      p.state = 'idle';
      p.targetPos = null;
      p.targetBuildingId = null;
      p.targetUnitId = null;
      p.x = transport.x;
      p.y = transport.y;
      transport.garrisonedIds.push(p.id);
      loaded += 1;
    }
    return loaded;
  }

  private unloadTransport(transport: Unit, quiet = false): number {
    if (transport.garrisonedIds.length === 0) return 0;
    const dropCenter = transport.isNaval || this.isWaterAt(transport.x, transport.y, -4)
      ? this.findNearestLandPoint(transport.x, transport.y, 155)
      : { x: transport.x, y: transport.y };
    const count = transport.garrisonedIds.length;
    transport.garrisonedIds.forEach((id, idx) => {
      const p = this.units.find((u) => u.id === id);
      if (!p) return;
      const a = (idx * Math.PI * 2) / Math.max(1, count);
      const r = transport.radius + 16;
      const rawX = dropCenter.x + Math.cos(a) * r;
      const rawY = dropCenter.y + Math.sin(a) * r;
      const safe = !p.isNaval && !p.isFlying ? this.findNearestLandPoint(rawX, rawY, 64) : { x: rawX, y: rawY };
      p.garrisonedInId = null;
      p.x = Math.max(30, Math.min(WORLD_W - 30, safe.x));
      p.y = Math.max(30, Math.min(WORLD_H - 30, safe.y));
      p.state = 'idle';
    });
    transport.garrisonedIds = [];
    if (!quiet) {
      this.sfx.playCommand();
      this.spawnDustBurst(dropCenter.x, dropCenter.y, 8, '#e2c08d');
    }
    return count;
  }

  loadSelectedTransport(): void {
    this.sfx.unlock();
    if (this.phase !== 'PLAYING') return;
    const targets = this.units.filter((u) => u.selected && u.faction === 'player' && u.garrisonCap > 0);
    let total = 0;
    for (const t of targets) total += this.loadIntoTransport(t);
    if (total > 0) {
      this.sfx.playSelect();
      this.showToast(`${total} birlik bindirildi.`, 'good');
    } else {
      this.sfx.playError();
      this.showToast('Yakında binebilecek uygun birlik yok veya kapasite dolu.', 'warn');
    }
    this.emitSnapshot();
  }

  unloadSelectedTransport(): void {
    this.sfx.unlock();
    if (this.phase !== 'PLAYING') return;
    const targets = this.units.filter((u) => u.selected && u.faction === 'player' && u.garrisonedIds.length > 0);
    let total = 0;
    for (const t of targets) total += this.unloadTransport(t);
    if (total > 0) {
      this.showToast(`${total} birlik indirildi.`, 'info');
    }
    this.emitSnapshot();
  }

  interactSelectedUnits(): void {
    this.sfx.unlock();
    if (this.phase !== 'PLAYING') return;
    const selected = this.units.filter((u) => u.selected && u.faction === 'player' && !u.garrisonedInId);
    if (selected.length === 0) return;

    // 1. Toggle Fishing Boats
    const boats = selected.filter((u) => u.type === 'fishing_boat');
    if (boats.length > 0) {
      const turnOn = boats.some((b) => !b.isFishing);
      for (const b of boats) {
        b.isFishing = turnOn;
        if (turnOn) {
          b.state = 'idle';
          b.targetPos = null;
        }
      }
      this.sfx.playSelect();
      const bonusCount = boats.filter((b) => this.isInFishingSpot(b)).length;
      this.showToast(
        turnOn
          ? `Balıkçılık aktif! ${bonusCount > 0 ? `${bonusCount} tekne mavi balık alanında (2x = +30/dk)!` : '+15/dk kazanç başladı.'}`
          : 'Balıkçılık durduruldu.',
        turnOn ? 'good' : 'info'
      );
      this.emitSnapshot();
      return;
    }

    // 2. Transports / Horses: smart toggle (load nearby if room & candidates exist, else unload)
    const transports = selected.filter((u) => u.garrisonCap > 0);
    if (transports.length === 0) return;

    let loadedTotal = 0;
    let unloadedTotal = 0;
    for (const t of transports) {
      const loaded = this.loadIntoTransport(t);
      if (loaded > 0) {
        loadedTotal += loaded;
      } else if (t.garrisonedIds.length > 0) {
        unloadedTotal += this.unloadTransport(t);
      }
    }

    if (loadedTotal > 0) {
      this.sfx.playSelect();
      this.showToast(`${loadedTotal} birlik bindirildi! İndirmek için tekrar Q bas.`, 'good');
    } else if (unloadedTotal > 0) {
      this.showToast(`${unloadedTotal} birlik güvenle indirildi.`, 'info');
    } else {
      this.sfx.playError();
      this.showToast('Yakında binecek uygun birlik yok.', 'warn');
    }
    this.emitSnapshot();
  }

  stopSelectedUnits(): void {
    this.buildMode = { kind: 'none' };
    this.placementPreview = null;
    for (const u of this.units) {
      if (u.selected && !u.isGuard) {
        u.state = 'idle';
        u.targetPos = null;
        u.targetBuildingId = null;
        u.targetUnitId = null;
      }
    }
    this.sfx.playCommand();
    this.emitSnapshot();
  }

  focusOn(wx: number, wy: number): void {
    this.camera.x = wx;
    this.camera.y = wy;
    this.clampCamera();
  }

  focusOnCastle(): void {
    this.focusOn(this.map.playerCastlePos.x + 150, this.map.playerCastlePos.y - 40);
  }

  focusOnEnemyCastle(): void {
    this.focusOn(this.map.enemyCastlePos.x - 120, this.map.enemyCastlePos.y + 40);
  }

  jumpCameraFromMinimap(normX: number, normY: number): void {
    this.camera.x = normX * WORLD_W;
    this.camera.y = normY * WORLD_H;
    this.clampCamera();
  }

  private showToast(text: string, tone: 'info' | 'warn' | 'good'): void {
    this.toastSeq += 1;
    this.toast = { id: this.toastSeq, text, tone };
    this.toastTimer = 3.2;
    this.emitSnapshot();
  }

  // ---- Coordinate & Selection Helpers ----

  private screenToWorld(sx: number, sy: number): Vec2 {
    return this.renderer.screenToWorld(sx, sy, this.camera.viewportW, this.camera.viewportH);
  }

  private clampCamera(): void {
    const margin = 280;
    this.camera.x = Math.max(-margin, Math.min(WORLD_W + margin, this.camera.x));
    this.camera.y = Math.max(-margin, Math.min(WORLD_H + margin, this.camera.y));
    this.camera.pitch = Math.max(0.36, Math.min(1.34, this.camera.pitch ?? 0.86));
    this.camera.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.camera.zoom));
  }

  private panCameraByScreenDelta(screenRight: number, screenUp: number): void {
    const yaw = this.camera.yaw ?? 0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    this.camera.x += screenRight * cos - screenUp * sin;
    this.camera.y += -screenRight * sin - screenUp * cos;
    this.clampCamera();
  }

  private getSelectedBuilders(): Unit[] {
    return this.units.filter((u) => u.selected && u.faction === 'player' && u.type === 'builder');
  }

  private getNearbyFriendlyBuilders(wx: number, wy: number, restrictToSelected = false): Unit[] {
    const pool = restrictToSelected
      ? this.getSelectedBuilders()
      : this.units.filter((u) => u.faction === 'player' && u.type === 'builder');
    return pool.filter((u) => Math.hypot(u.x - wx, u.y - wy) <= BUILDER_BUILD_RANGE);
  }

  private clearUnitSelection(): void {
    for (const u of this.units) u.selected = false;
  }

  private findWheatFieldAt(wx: number, wy: number): WheatField | null {
    for (const f of this.map.wheatFields) {
      const dx = wx - f.x;
      const dy = wy - f.y;
      const cos = Math.cos(-f.angle);
      const sin = Math.sin(-f.angle);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      if (Math.abs(lx) <= f.w / 2 + 12 && Math.abs(ly) <= f.h / 2 + 12) return f;
    }
    return null;
  }

  private findBuildingAt(wx: number, wy: number): Building | null {
    for (const b of this.buildings) {
      if (Math.hypot(wx - b.x, wy - b.y) <= b.radius + 8) return b;
    }
    return null;
  }

  private findUnitAt(wx: number, wy: number): Unit | null {
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.isGuard || u.garrisonedInId) continue;
      if (Math.hypot(wx - u.x, wy - u.y) <= u.radius + 8) return u;
    }
    return null;
  }

  private updatePlacementPreview(): void {
    if (this.buildMode.kind !== 'build') {
      this.placementPreview = null;
      this.hoveredFieldId = null;
      return;
    }
    const bType = this.buildMode.buildingType;
    const def = BUILDING_DEFS[bType];
    const w = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);

    let px = w.x;
    let py = w.y;
    let snappedFieldId: string | null = null;
    let reason: PlacementReason = 'ok';

    if (def.placement === 'wheat') {
      const field = this.findWheatFieldAt(w.x, w.y);
      this.hoveredFieldId = field?.id ?? null;
      if (!field) reason = 'no_field';
      else {
        px = field.x;
        py = field.y;
        snappedFieldId = field.id;
        if (field.buildingId) reason = 'occupied';
      }
    } else if (def.placement === 'water') {
      this.hoveredFieldId = null;
      if (!this.isWaterAt(px, py, -8)) reason = 'need_water';
    } else if (def.placement === 'shore') {
      this.hoveredFieldId = null;
      const nearWater = this.isWaterAt(px, py, 38);
      const deepWater = this.isWaterAt(px, py, -26);
      if (!nearWater || deepWater) reason = 'need_shore';
    } else {
      this.hoveredFieldId = null;
      if (this.isWaterAt(px, py, def.radius * 0.6)) reason = 'on_water';
    }

    // Check overlapping buildings
    if (reason === 'ok' && def.placement !== 'wheat') {
      for (const b of this.buildings) {
        if (Math.hypot(px - b.x, py - b.y) < def.radius + b.radius + 6) {
          reason = 'blocked';
          break;
        }
      }
    }

    // Proximity check for builders (note: Sea Mines can also be placed from near shoreline!)
    const selected = this.getSelectedBuilders();
    const checkPool = selected.length > 0 ? selected : this.units.filter((u) => u.faction === 'player' && u.type === 'builder');
    let nearest = Infinity;
    for (const u of checkPool) {
      const d = Math.hypot(u.x - px, u.y - py);
      if (d < nearest) nearest = d;
    }
    const maxDist = def.placement === 'water' ? BUILDER_BUILD_RANGE + 115 : BUILDER_BUILD_RANGE;
    if (reason === 'ok' && nearest > maxDist) {
      reason = 'no_builder';
    }

    // Limit & Cap & Gold checks
    if (reason === 'ok') {
      const currentCount = this.buildings.filter((b) => b.faction === 'player' && b.type === bType).length;
      const maxLimit = bType === 'builder_hut' ? this.getMaxHuts() : bType === 'house' ? this.getMaxHouses() : def.maxCount;
      if (maxLimit !== undefined && currentCount >= maxLimit) reason = 'max_limit';
    }
    if (reason === 'ok') {
      const cap = this.getBuildingCap();
      if (def.capCost > 0 && cap.used + def.capCost > cap.max) reason = 'no_cap';
    }
    if (reason === 'ok' && this.gold < def.cost) reason = 'no_gold';

    // Compute live wall links for Tower preview
    const linkingTowerIds: string[] = [];
    if (bType === 'tower') {
      for (const b of this.buildings) {
        if (b.type === 'tower' && b.faction === 'player' && !b.isUnderConstruction) {
          const d = Math.hypot(px - b.x, py - b.y);
          if (d >= TOWER_WALL_MIN_DIST && d <= TOWER_WALL_LINK_DIST) linkingTowerIds.push(b.id);
        }
      }
    }

    this.placementPreview = {
      valid: reason === 'ok',
      reason,
      buildingType: bType,
      snappedFieldId,
      x: px,
      y: py,
      nearestBuilderDist: nearest,
      linkingTowerIds,
    };
  }

  private tryPlaceBuilding(): void {
    this.updatePlacementPreview();
    const p = this.placementPreview;
    if (!p) return;

    if (!p.valid) {
      this.sfx.playError();
      const mapMsg: Partial<Record<PlacementReason, string>> = {
        no_field: 'Yel değirmeni sadece buğday tarlasının üstüne kurulur!',
        need_water: 'Deniz mayını sadece suya kurulur!',
        need_shore: 'Liman su kıyısına kurulmalıdır!',
        on_water: 'Bu yapı suya kurulamaz!',
        occupied: 'Bu tarlada zaten değirmen var.',
        blocked: 'Bu alanda başka bir yapı var.',
        no_builder: 'İnşaatçı yakın değil! Önce seçip yakına götür.',
        no_gold: 'Altın yetersiz.',
        no_cap: 'Bina alanı yetersiz. İnşaatçı Kulübesi kur!',
        max_limit: 'Bu yapıdan maksimum sayıya ulaştın.',
      };
      this.showToast(mapMsg[p.reason] ?? 'Buraya inşa edilemez.', 'warn');
      return;
    }

    const def = BUILDING_DEFS[p.buildingType];
    this.gold -= def.cost;
    const b = this.createBuildingInstance(p.buildingType, 'player', p.x, p.y, true, p.snappedFieldId ?? undefined);
    if (p.snappedFieldId) {
      const f = this.map.wheatFields.find((fl) => fl.id === p.snappedFieldId);
      if (f) f.buildingId = b.id;
    }
    this.buildings.push(b);
    if (this.gameMode === 'online') {
      this.onLocalAction?.({ kind: 'place_building', buildingType: b.type, x: b.x, y: b.y });
    }
    this.sfx.playPlace();
    this.spawnFloatingText(b.x, b.y - def.radius - 16, `-${def.cost} Altın`, '#fde68a', 13);
    this.spawnDustBurst(b.x, b.y, 12, '#d4b46c');

    const nearbySel = this.getNearbyFriendlyBuilders(b.x, b.y, true);
    const nearbyIdle = this.getNearbyFriendlyBuilders(b.x, b.y, false).filter(
      (u) => u.state === 'idle' && !nearbySel.includes(u)
    );
    const helpers = [...nearbySel, ...nearbyIdle];
    if (helpers.length === 0 && p.buildingType === 'sea_mine') {
      // Water mine allowed from slightly further shore — auto finish by nearest builder quickly
      const closest = this.units
        .filter((u) => u.faction === 'player' && u.type === 'builder')
        .sort((a, z) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(z.x - b.x, z.y - b.y))[0];
      if (closest) b.assignedBuildersCount = 1;
      b.isUnderConstruction = false;
      b.buildProgress = 1;
    } else {
      this.assignBuildersToBuilding(helpers, b);
      if (helpers.length >= 2) {
        this.showToast(`${helpers.length} inşaatçı birlikte inşa ediyor (${helpers.length}x hız)!`, 'good');
      }
    }

    if (!this.keys.has('ShiftLeft') && !this.keys.has('ShiftRight')) {
      this.buildMode = { kind: 'none' };
      this.placementPreview = null;
    } else {
      this.updatePlacementPreview();
    }
    this.emitSnapshot();
  }

  private tryCastSpell(wx: number, wy: number): void {
    if (this.buildMode.kind !== 'spell') return;
    const { casterId, spellId } = this.buildMode;
    const caster = this.buildings.find((b) => b.id === casterId);
    const sDef = SPELL_DEFS[spellId];
    if (!caster) {
      this.buildMode = { kind: 'none' };
      return;
    }
    if (Math.hypot(wx - caster.x, wy - caster.y) > caster.attackRange) {
      this.sfx.playError();
      this.showToast('Hedef Büyü Fabrikası menzilinin dışında!', 'warn');
      return;
    }
    if (this.gold < sDef.cost || caster.spellCooldown > 0) {
      this.buildMode = { kind: 'none' };
      return;
    }

    this.gold -= sDef.cost;
    caster.spellCooldown = sDef.cooldown;
    this.sfx.playSpell();
    this.spellEffects.push({
      id: this.uid('spell'),
      spellId: sDef.id,
      x: wx,
      y: wy,
      radius: sDef.radius,
      life: 1.15,
      maxLife: 1.15,
    });

    if (sDef.id === 'heal') {
      for (const u of this.units) {
        if (u.faction === 'player' && Math.hypot(u.x - wx, u.y - wy) <= sDef.radius) {
          u.hp = Math.min(u.maxHp, u.hp + 95);
          this.spawnFloatingText(u.x, u.y - 16, '+95', '#4ade80', 11);
        }
      }
      this.showToast('İyileşme büyüsü uygulandı!', 'good');
    } else if (sDef.id === 'rampage') {
      for (const u of this.units) {
        if (u.faction === 'player' && Math.hypot(u.x - wx, u.y - wy) <= sDef.radius) {
          u.rampageTimer = 10;
        }
      }
      this.showToast('Öfke büyüsü! Dost birlikler güçlendi!', 'good');
    } else if (sDef.id === 'lightning') {
      for (const u of [...this.units]) {
        if (u.faction === 'enemy' && Math.hypot(u.x - wx, u.y - wy) <= sDef.radius) {
          this.damageUnit(u, 85);
        }
      }
      this.spawnDustBurst(wx, wy, 24, '#38bdf8');
      this.renderer.triggerShake(0.45);
      this.sfx.playExplosion();
    } else if (sDef.id === 'earthquake') {
      for (const u of [...this.units]) {
        if (u.faction === 'enemy' && Math.hypot(u.x - wx, u.y - wy) <= sDef.radius) {
          u.stunTimer = 4.0;
          this.damageUnit(u, 40);
        }
      }
      for (const b of [...this.buildings]) {
        if (b.faction === 'enemy' && Math.hypot(b.x - wx, b.y - wy) <= sDef.radius + b.radius) {
          b.hp = Math.max(0, b.hp - 120);
          b.hitFlash = 1;
          if (b.hp <= 0) this.handleBuildingDestroyed(b);
        }
      }
      this.spawnDustBurst(wx, wy, 28, '#d97706');
      this.renderer.triggerShake(0.95);
      this.sfx.playExplosion();
    }

    this.buildMode = { kind: 'none' };
    this.emitSnapshot();
  }

  private assignBuildersToBuilding(builders: Unit[], b: Building): void {
    const count = builders.length;
    if (count === 0) return;
    builders.forEach((u, idx) => {
      const baseAngle = Math.atan2(u.y - b.y, u.x - b.x);
      const spread = count > 1 ? (idx - (count - 1) / 2) * 0.65 : 0;
      const angle = baseAngle + spread;
      const dist = b.type === 'castle' ? b.radius + 18 : Math.max(b.radius + 20, BUILDER_WORK_RADIUS);
      u.targetBuildingId = b.id;
      u.targetUnitId = null;
      u.targetPos = { x: b.x + Math.cos(angle) * dist, y: b.y + Math.sin(angle) * dist };
      u.state = 'moving';
    });
  }

  private issueContextCommand(wx: number, wy: number): void {
    const selected = this.units.filter((u) => u.selected && u.faction === 'player' && !u.isGuard);
    if (selected.length === 0) {
      if (this.selectedBuildingId) {
        const b = this.buildings.find((x) => x.id === this.selectedBuildingId && x.faction === 'player');
        if (b && BUILDING_DEFS[b.type].trainable.length > 0) {
          b.rallyPoint = { x: Math.max(40, Math.min(WORLD_W - 40, wx)), y: Math.max(40, Math.min(WORLD_H - 40, wy)) };
          this.sfx.playCommand();
          this.commandRings.push({ x: wx, y: wy, color: '#60a5fa', life: 0.55, maxLife: 0.55, maxRadius: 34 });
        }
      }
      return;
    }

    const clickedEnemyUnit = this.findUnitAt(wx, wy);
    if (clickedEnemyUnit && clickedEnemyUnit.faction === 'enemy') {
      let warnedEmptyHorse = false;
      for (const u of selected) {
        if (u.isHorse && u.garrisonedIds.length === 0) {
          warnedEmptyHorse = true;
          continue;
        }
        if (u.targetsBuildingsOnly) {
          u.targetPos = { x: clickedEnemyUnit.x, y: clickedEnemyUnit.y };
          u.state = 'moving';
          continue;
        }
        u.targetUnitId = clickedEnemyUnit.id;
        u.targetBuildingId = null;
        u.targetPos = null;
        u.state = 'attacking';
      }
      if (warnedEmptyHorse) this.showToast('Atlar binici olmadan hareket edemez! (Q ile bindir)', 'warn');
      this.sfx.playCommand();
      this.commandRings.push({ x: clickedEnemyUnit.x, y: clickedEnemyUnit.y, color: '#ef4444', life: 0.55, maxLife: 0.55, maxRadius: 28 });
      return;
    }

    const clickedB = this.findBuildingAt(wx, wy);
    if (clickedB) {
      if (clickedB.faction === 'enemy') {
        for (const u of selected) {
          if (u.isHorse && u.garrisonedIds.length === 0) continue;
          u.targetBuildingId = clickedB.id;
          u.targetUnitId = null;
          u.targetPos = null;
          u.state = 'attacking';
        }
        this.sfx.playCommand();
        this.commandRings.push({ x: clickedB.x, y: clickedB.y, color: '#ef4444', life: 0.6, maxLife: 0.6, maxRadius: clickedB.radius + 20 });
        return;
      }
      const builders = selected.filter((u) => u.type === 'builder');
      if (builders.length > 0 && (clickedB.isUnderConstruction || clickedB.isUpgrading)) {
        this.assignBuildersToBuilding(builders, clickedB);
        this.sfx.playCommand();
        this.commandRings.push({ x: clickedB.x, y: clickedB.y, color: '#34d399', life: 0.6, maxLife: 0.6, maxRadius: 54 });
        return;
      }
      const repairers = selected.filter((u) => u.type === 'repairer');
      if (repairers.length > 0 && clickedB.hp < clickedB.maxHp) {
        this.assignBuildersToBuilding(repairers, clickedB);
        this.sfx.playCommand();
        return;
      }
    }

    // Move formation (empty horses cannot move!)
    const movable = selected.filter((u) => !(u.isHorse && u.garrisonedIds.length === 0));
    if (movable.length === 0 && selected.some((u) => u.isHorse)) {
      this.sfx.playError();
      this.showToast('Boş at hareket edemez! Önce yakına bir birim getirip Q tuşuna bas.', 'warn');
      return;
    }
    const count = movable.length;
    const cols = Math.ceil(Math.sqrt(count));
    const spacing = 32;
    movable.forEach((u, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const ox = (col - (Math.min(count, cols) - 1) / 2) * spacing;
      const oy = (row - (Math.ceil(count / cols) - 1) / 2) * spacing;
      u.targetBuildingId = null;
      u.targetUnitId = null;
      u.targetPos = {
        x: Math.max(36, Math.min(WORLD_W - 36, wx + ox)),
        y: Math.max(36, Math.min(WORLD_H - 36, wy + oy)),
      };
      u.state = 'moving';
    });
    this.sfx.playCommand();
    this.commandRings.push({ x: wx, y: wy, color: '#34d399', life: 0.55, maxLife: 0.55, maxRadius: 34 });
  }

  // ---- Simulation Loop ----

  private update(rawDt: number): void {
    if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
      let screenRight = 0;
      let screenUp = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) screenRight -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) screenRight += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) screenUp += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) screenUp -= 1;

      if (this.edgePanning && this.mouseInsideCanvas && !this.isPanning && !this.isOrbiting && !this.marquee.active) {
        const edge = 22;
        if (this.mouseScreen.x < edge) screenRight -= 1;
        else if (this.mouseScreen.x > this.camera.viewportW - edge) screenRight += 1;
        if (this.mouseScreen.y < edge) screenUp += 1;
        else if (this.mouseScreen.y > this.camera.viewportH - edge) screenUp -= 1;
      }

      if (this.keys.has('KeyE')) {
        this.camera.yaw = (this.camera.yaw ?? 0) - 1.55 * this.cameraSensitivity * rawDt;
      }
      if (this.keys.has('KeyR')) {
        this.camera.yaw = (this.camera.yaw ?? 0) + 1.55 * this.cameraSensitivity * rawDt;
      }

      if (screenRight !== 0 || screenUp !== 0) {
        const len = Math.hypot(screenRight, screenUp);
        const speed = (CAMERA_PAN_SPEED * this.cameraSensitivity) / Math.max(0.45, this.camera.zoom);
        this.panCameraByScreenDelta((screenRight / len) * speed * rawDt, (screenUp / len) * speed * rawDt);
        this.mouseWorld = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
        if (this.buildMode.kind === 'build') this.updatePlacementPreview();
      }
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= rawDt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.emitSnapshot();
      }
    }

    const simDt = this.phase === 'PLAYING' ? rawDt * this.gameSpeed : rawDt * 0.4;
    this.simTime += simDt;

    for (const c of this.map.clouds) {
      c.x += c.speed * simDt;
      if (c.x - c.rx > WORLD_W + 60) c.x = -c.rx - 40;
    }

    for (const b of this.buildings) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - rawDt * 4);
      if (b.type === 'windmill' && !b.isUnderConstruction) {
        b.sailAngle += (b.isUpgrading ? 0.5 : b.level === 2 ? 2.15 : 1.35) * simDt;
      }
    }

    if (this.phase === 'PLAYING') {
      this.elapsedSec += simDt;
      this.updateEnemyWaves(simDt);
      this.updateUnits(simDt);
      this.updateBuildings(simDt);
      this.updateProjectiles(simDt);
      this.updateEffects(simDt);
    } else {
      this.updateEffects(rawDt * 0.7);
    }

    this.snapshotTimer += rawDt;
    if (this.snapshotTimer >= 0.085) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }
  }

  private updateEnemyWaves(dt: number): void {
    const enemyCastle = this.buildings.find((b) => b.id === 'castle_enemy');
    if (!enemyCastle) return;
    this.waveTimer -= dt;
    if (this.waveTimer > 0) return;

    this.waveNumber += 1;
    const diffMult = this.botDifficulty === 'easy' ? 1.35 : this.botDifficulty === 'hard' ? 0.72 : 1.0;
    this.waveTimer = WAVE_INTERVAL * diffMult;
    const bonus = this.botDifficulty === 'hard' ? 1 : 0;
    const capCount = this.botDifficulty === 'easy' ? 4 : this.botDifficulty === 'hard' ? 8 : 6;
    const count = Math.min(capCount, Math.max(1, (this.botDifficulty === 'easy' ? 1 : 2) + bonus + Math.floor(this.waveNumber / 2)));
    for (let i = 0; i < count; i++) {
      const t: UnitType = i % 3 === 2 && this.waveNumber >= 2 ? 'archer' : this.waveNumber >= 3 && i === 0 ? 'knight' : 'swordsman';
      const u = this.createUnitInstance(
        t,
        'enemy',
        enemyCastle.x - 95 - i * 18,
        enemyCastle.y + 85 + (i % 2) * 28
      );
      u.targetPos = { x: this.map.playerCastlePos.x + 120, y: this.map.playerCastlePos.y - 40 };
      u.state = 'moving';
      this.units.push(u);
    }
    this.showToast(`Düşman akını yaklaşıyor! (${count} birlik)`, 'warn');
  }

  private updateUnits(dt: number): void {
    for (const b of this.buildings) b.assignedBuildersCount = 0;

    // Tick disabled tower wall timers (set by Battering Rams)
    for (const wall of this.wallLinks) {
      if (wall.disabledTimer > 0) wall.disabledTimer = Math.max(0, wall.disabledTimer - dt);
    }

    // Fishing Boat income: $1 every 4s ($15/min) when active with Q, 2x ($30/min) in blue Fishing Spot ring!
    const activeBoats = this.units.filter((u) => u.faction === 'player' && u.type === 'fishing_boat' && u.isFishing);
    if (activeBoats.length > 0) {
      this.fishingIncomeTimer += dt;
      if (this.fishingIncomeTimer >= 4) {
        this.fishingIncomeTimer -= 4;
        let gain = 0;
        for (const boat of activeBoats) {
          const val = this.isInFishingSpot(boat) ? 2 : 1;
          gain += val;
          this.spawnFloatingText(boat.x, boat.y - 18, `+${val}`, '#7dd3fc', 11);
        }
        this.gold += gain;
      }
    }

    // Enemy passive treasury growth so Rogue raids always have real gold to steal
    this.enemyGold += dt * 0.45;
    for (const eb of this.buildings) {
      if (eb.faction === 'enemy' && eb.type === 'windmill' && !eb.isUnderConstruction) {
        this.enemyGold += (eb.incomePerMin / 60) * dt;
      }
    }

    // Keep garrisoned passengers synced to their transport position
    for (const u of this.units) {
      if (u.garrisonedInId) {
        const carrier = this.units.find((c) => c.id === u.garrisonedInId);
        if (carrier) {
          u.x = carrier.x;
          u.y = carrier.y;
        } else {
          u.garrisonedInId = null;
        }
      }
    }

    // Reset haste & King buff auras
    for (const u of this.units) {
      u.hasteTimer = 0;
      u.kingBuffTimer = 0;
    }
    for (const k of this.units) {
      if (k.type !== 'king') continue;
      const auraR = UNIT_DEFS.king.range;
      for (const ally of this.units) {
        if (ally.faction === k.faction && Math.hypot(ally.x - k.x, ally.y - k.y) <= auraR) {
          ally.kingBuffTimer = 1;
        }
      }
    }
    for (const h of this.units) {
      if (!h.isHorse || h.garrisonedIds.length === 0) continue;
      for (const ally of this.units) {
        if (ally.faction === h.faction && ally.id !== h.id && !ally.garrisonedInId && Math.hypot(ally.x - h.x, ally.y - h.y) <= 105) {
          ally.hasteTimer = 1;
        }
      }
    }

    // Soft separation (skip garrisoned units)
    for (let i = 0; i < this.units.length; i++) {
      const a = this.units[i];
      if (a.garrisonedInId) continue;
      for (let j = i + 1; j < this.units.length; j++) {
        const b = this.units[j];
        if (b.garrisonedInId) continue;
        if (a.isFlying !== b.isFlying || a.isNaval !== b.isNaval) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius + 3;
        if (dist > 0.01 && dist < minDist) {
          const push = ((minDist - dist) / minDist) * 75 * dt;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    for (const u of [...this.units]) {
      if (u.hp <= 0) continue;

      // Garrisoned passengers stay sheltered — only War Wagon & Horse passengers can attack outward!
      if (u.garrisonedInId) {
        if (u.attackCooldown > 0) u.attackCooldown -= dt;
        const carrier = this.units.find((c) => c.id === u.garrisonedInId);
        if (carrier && (carrier.type === 'war_wagon' || carrier.isHorse) && u.damage > 0 && u.attackCooldown <= 0) {
          const fireRange = u.isRanged ? u.attackRange + 14 : Math.max(46, u.attackRange + carrier.radius);
          const targetU = this.units.find((e) => {
            if (e.faction === u.faction || e.garrisonedInId) return false;
            if (e.type === 'rogue' && e.carryingGold === 0) return false;
            if (e.isFlying && !this.canUnitAttackBalloon(u)) return false;
            return Math.hypot(e.x - carrier.x, e.y - carrier.y) <= fireRange + e.radius;
          });
          if (targetU) {
            this.performAttackOnUnit(u, targetU);
          } else {
            const targetB = this.buildings.find((b) => b.faction !== u.faction && Math.hypot(b.x - carrier.x, b.y - carrier.y) <= fireRange + b.radius);
            if (targetB) this.performAttackOnBuilding(u, targetB);
          }
        }
        continue;
      }

      // Burn damage from Fire Arrows
      if (u.burnTimer > 0) {
        u.burnTimer -= dt;
        u.burnTick -= dt;
        if (u.burnTick <= 0) {
          u.burnTick = 0.7;
          this.damageUnit(u, 5);
          this.spawnDustBurst(u.x, u.y - 6, 2, '#fb923c');
        }
      }
      if (u.rampageTimer > 0) u.rampageTimer -= dt;
      if (u.stunTimer > 0) {
        u.stunTimer -= dt;
        continue;
      }
      if (u.attackCooldown > 0) u.attackCooldown -= dt;

      // Sea Mine trigger check on enemy ships
      if (u.isNaval) {
        for (const mine of [...this.buildings]) {
          if (mine.type !== 'sea_mine' || mine.isUnderConstruction || mine.faction === u.faction) continue;
          const dist = Math.hypot(u.x - mine.x, u.y - mine.y);
          if (u.faction === 'player' && this.completedResearch.has('sea_mine_detect')) continue;
          if (dist < u.radius + mine.radius + 8) {
            this.detonateSeaMine(mine);
            break;
          }
        }
      }

      // Medic auto-healing nearby injured allies (+50% boost near King!)
      if (u.type === 'medic') {
        const injured = this.units.find(
          (a) => a.faction === u.faction && a.hp < a.maxHp && a.id !== u.id && Math.hypot(a.x - u.x, a.y - u.y) <= u.attackRange
        );
        if (injured && u.attackCooldown <= 0) {
          u.attackCooldown = u.attackInterval;
          const healAmt = Math.round(16 * (u.kingBuffTimer > 0 ? 1.5 : 1));
          injured.hp = Math.min(injured.maxHp, injured.hp + healAmt);
          this.spawnDustBurst(injured.x, injured.y - 8, 3, '#4ade80');
        }
      }

      // Rogue stealth heist logic: touch Enemy Castle to steal 25%, bring back to Player Castle!
      if (u.type === 'rogue' && u.faction === 'player') {
        const eCastle = this.buildings.find((b) => b.id === 'castle_enemy');
        const pCastle = this.buildings.find((b) => b.id === 'castle_player');
        if (u.carryingGold <= 0 && eCastle && Math.hypot(u.x - eCastle.x, u.y - eCastle.y) <= eCastle.radius + 36) {
          const stolen = Math.max(5, Math.floor(this.enemyGold * 0.25));
          if (this.enemyGold >= 1) {
            this.enemyGold = Math.max(0, this.enemyGold - stolen);
            u.carryingGold = stolen;
            this.sfx.playCoin(true);
            this.spawnFloatingText(u.x, u.y - 24, `Çalındı: ${stolen}`, '#fde047', 13);
            this.showToast(`Haydut düşman kalesinden ${stolen} altın çaldı! Kalene getir.`, 'good');
            if (pCastle) {
              u.targetPos = { x: pCastle.x + 88, y: pCastle.y + 30 };
              u.state = 'moving';
            }
          }
        } else if (u.carryingGold > 0 && pCastle && Math.hypot(u.x - pCastle.x, u.y - pCastle.y) <= pCastle.radius + 42) {
          const amt = u.carryingGold;
          u.carryingGold = 0;
          this.gold += amt;
          this.sfx.playCoin(true);
          this.spawnFloatingText(pCastle.x, pCastle.y - 72, `+${amt} Hırsızlık!`, '#4ade80', 14);
          this.showToast(`Haydut ${amt} altını kalene yatırdı!`, 'good');
        }
      }

      // Repairer auto-repair nearby damaged buildings
      if (u.type === 'repairer' && u.state === 'idle') {
        const dmgB = this.buildings.find(
          (b) => b.faction === u.faction && !b.isUnderConstruction && b.hp < b.maxHp && Math.hypot(b.x - u.x, b.y - u.y) <= 220
        );
        if (dmgB) this.assignBuildersToBuilding([u], dmgB);
      }

      // Builder auto-assist nearby construction sites
      if (u.type === 'builder' && u.faction === 'player' && u.state === 'idle') {
        const site = this.buildings.find(
          (b) => b.faction === 'player' && (b.isUnderConstruction || b.isUpgrading) && Math.hypot(u.x - b.x, u.y - b.y) <= BUILDER_BUILD_RANGE
        );
        if (site) this.assignBuildersToBuilding([u], site);
      }

      // Outpost guard tether
      if (u.isGuard && u.guardHomeId) {
        const home = this.buildings.find((b) => b.id === u.guardHomeId);
        if (home && Math.hypot(u.x - home.x, u.y - home.y) > OUTPOST_GUARD_LEASH) {
          u.targetUnitId = null;
          u.targetPos = { x: home.x + (Math.random() - 0.5) * 60, y: home.y + (Math.random() - 0.5) * 60 };
          u.state = 'moving';
        }
      }

      // Auto-acquire nearby enemies (respects Balloon immunity, building-only siege, stealth Rogue!)
      const hasBalloonBombs = u.type === 'balloon' && u.faction === 'player' && this.completedResearch.has('balloon_bombs');
      const effectiveDmg = hasBalloonBombs ? 45 : u.damage;
      const isCombat =
        effectiveDmg > 0 &&
        u.type !== 'builder' &&
        u.type !== 'repairer' &&
        u.type !== 'medic' &&
        u.type !== 'king' &&
        u.type !== 'rogue' &&
        u.type !== 'shieldman' &&
        u.type !== 'fishing_boat' &&
        u.type !== 'war_wagon' &&
        u.type !== 'transport_ship' &&
        u.type !== 'siege_ferry' &&
        !u.isHorse;

      if (isCombat && u.targetsBuildingsOnly && !u.targetBuildingId) {
        const acquireB = Math.max(u.attackRange + 85, 240);
        const enemyB = this.buildings.find(
          (b) => b.faction !== u.faction && b.type !== 'sea_mine' && Math.hypot(b.x - u.x, b.y - u.y) <= acquireB
        );
        if (enemyB && (u.state === 'idle' || u.faction === 'enemy')) {
          u.targetBuildingId = enemyB.id;
        }
      } else if (isCombat && !u.targetsBuildingsOnly && (!u.targetUnitId && (!u.targetBuildingId || u.faction === 'enemy'))) {
        const acquireRange = Math.max(u.attackRange + 75, u.faction === 'enemy' ? 210 : 185);
        const enemyU = this.units.find((e) => {
          if (e.faction === u.faction || e.garrisonedInId) return false;
          const d = Math.hypot(e.x - u.x, e.y - u.y);
          if (d > acquireRange) return false;
          if (e.type === 'rogue' && e.carryingGold === 0) return false; // stealth!
          if (e.isFlying && !this.canUnitAttackBalloon(u)) return false; // Balloon immunity!
          return true;
        });
        if (enemyU && (u.state === 'idle' || u.faction === 'enemy' || u.isGuard)) {
          u.targetUnitId = enemyU.id;
        }
      }

      // Handle building/repairing/attacking targetBuilding
      if (u.targetBuildingId) {
        const tb = this.buildings.find((b) => b.id === u.targetBuildingId);
        if (!tb) {
          u.targetBuildingId = null;
          u.state = 'idle';
        } else {
          const dist = Math.hypot(tb.x - u.x, tb.y - u.y);
          if (tb.faction === u.faction && (u.type === 'builder' || u.type === 'repairer')) {
            const reach = Math.max(tb.radius + 36, BUILDER_WORK_RADIUS + 26);
            if (u.type === 'builder' && !tb.isUnderConstruction && !tb.isUpgrading) {
              u.targetBuildingId = null;
              u.state = 'idle';
            } else if (u.type === 'repairer' && tb.hp >= tb.maxHp) {
              u.targetBuildingId = null;
              u.state = 'idle';
            } else if (dist <= reach) {
              u.facing = Math.atan2(tb.y - u.y, tb.x - u.x);
              if (u.type === 'builder') {
                u.state = 'building';
                tb.assignedBuildersCount += 1;
                u.soundTimer -= dt;
                if (u.soundTimer <= 0) {
                  u.soundTimer = 0.6;
                  this.sfx.playHammer();
                  this.spawnDustBurst(u.x + Math.cos(u.facing) * 14, u.y + Math.sin(u.facing) * 14, 2, '#e2c08d');
                }
              } else {
                u.state = 'repairing';
                tb.hp = Math.min(tb.maxHp, tb.hp + 14 * dt);
              }
              continue;
            }
          } else if (tb.faction !== u.faction) {
            if (dist <= u.attackRange + tb.radius) {
              u.facing = Math.atan2(tb.y - u.y, tb.x - u.x);
              u.state = 'attacking';
              if (u.attackCooldown <= 0) {
                this.performAttackOnBuilding(u, tb);
              }
              continue;
            } else {
              u.targetPos = { x: tb.x, y: tb.y };
              u.state = 'moving';
            }
          }
        }
      }

      // Handle attacking targetUnit
      if (u.targetUnitId) {
        const tu = this.units.find((x) => x.id === u.targetUnitId);
        if (!tu || tu.garrisonedInId || (tu.isFlying && !this.canUnitAttackBalloon(u)) || u.targetsBuildingsOnly) {
          u.targetUnitId = null;
          u.state = 'idle';
        } else {
          const dist = Math.hypot(tu.x - u.x, tu.y - u.y);
          if (dist <= u.attackRange + tu.radius) {
            u.facing = Math.atan2(tu.y - u.y, tu.x - u.x);
            u.state = 'attacking';
            if (u.attackCooldown <= 0) {
              this.performAttackOnUnit(u, tu);
            }
            continue;
          } else {
            u.targetPos = { x: tu.x, y: tu.y };
            u.state = 'moving';
          }
        }
      }

      // Movement
      if (u.state === 'moving' && u.targetPos) {
        const dx = u.targetPos.x - u.x;
        const dy = u.targetPos.y - u.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 6) {
          u.targetPos = null;
          if (!u.targetBuildingId && !u.targetUnitId) u.state = 'idle';
        } else {
          let spd = u.speed;
          if (u.rampageTimer > 0) spd *= 1.55;
          else if (u.hasteTimer > 0) spd *= 1.18;
          const step = Math.min(dist, spd * dt);
          const nx = u.x + (dx / dist) * step;
          const ny = u.y + (dy / dist) * step;

          // Terrain constraints (naval stays in water, land avoids deep water)
          let blocked = false;
          if (!u.isFlying) {
            if (u.isNaval && !this.isWaterAt(nx, ny, -4)) blocked = true;
            if (!u.isNaval && this.isWaterAt(nx, ny, -8)) blocked = true;
          }

          // Tower wall blocking (ignores walls disabled by Battering Ram & friendly units!)
          if (!blocked && !u.isFlying) {
            for (const wall of this.wallLinks) {
              if (wall.faction === u.faction || wall.disabledTimer > 0) continue;
              const check = distPointToSeg(nx, ny, wall.x1, wall.y1, wall.x2, wall.y2);
              if (check.dist < u.radius + 9) {
                blocked = true;
                const tower = this.buildings.find((b) => b.id === wall.aId || b.id === wall.bId);
                if (tower && !u.targetBuildingId) u.targetBuildingId = tower.id;
                break;
              }
            }
          }

          if (!blocked) {
            u.x = nx;
            u.y = ny;
          }
          u.facing = Math.atan2(dy, dx);
          u.walkPhase += dt * 13;
        }
      }

      // Solid building pushout
      if (!u.isFlying) {
        for (const b of this.buildings) {
          if (b.type === 'sea_mine') continue;
          const dx = u.x - b.x;
          const dy = u.y - b.y;
          const dist = Math.hypot(dx, dy);
          const keepOut = b.radius + u.radius + 3;
          if (dist > 0.01 && dist < keepOut) {
            u.x = b.x + (dx / dist) * keepOut;
            u.y = b.y + (dy / dist) * keepOut;
          }
        }
      }
      u.x = Math.max(24, Math.min(WORLD_W - 24, u.x));
      u.y = Math.max(24, Math.min(WORLD_H - 24, u.y));
    }
  }

  private canUnitAttackBalloon(attacker: Unit): boolean {
    // Balloons cannot be hit by melee or splash units; only arrows/bolts and Attack Ships!
    if (attacker.type === 'attack_ship') return true;
    return (
      attacker.type === 'archer' ||
      attacker.type === 'longbowman' ||
      attacker.type === 'crossbowman' ||
      attacker.type === 'ballista'
    );
  }

  private performAttackOnUnit(attacker: Unit, target: Unit): void {
    attacker.attackCooldown = attacker.attackInterval;
    const isBombBalloon = attacker.type === 'balloon' && attacker.faction === 'player' && this.completedResearch.has('balloon_bombs');
    const baseDmg = isBombBalloon ? 45 : attacker.damage;
    if (baseDmg <= 0) return;
    if (target.isFlying && !this.canUnitAttackBalloon(attacker)) return;

    const kingBoost = attacker.kingBuffTimer > 0 ? 1.5 : 1;
    const rampageBoost = attacker.rampageTimer > 0 ? 1.6 : 1;
    let dmg = baseDmg * kingBoost * rampageBoost;

    // Spearman one-shots enemy horses!
    if (attacker.type === 'spearman' && target.isHorse) {
      dmg = target.maxHp + 50;
      this.spawnFloatingText(target.x, target.y - 20, 'Tek Atış!', '#fbbf24', 12);
    }

    const hasFireArrows =
      attacker.faction === 'player' &&
      this.completedResearch.has('fire_arrows') &&
      (attacker.type === 'archer' || attacker.type === 'longbowman' || attacker.type === 'crossbowman');

    if (attacker.isRanged) {
      this.spawnProjectile(
        attacker.faction,
        attacker.x,
        attacker.y,
        target.x,
        target.y,
        dmg,
        hasFireArrows,
        attacker.type,
        target.id,
        undefined,
        isBombBalloon ? 50 : attacker.splashRadius
      );
      this.sfx.playArrow();
    } else {
      this.damageUnit(target, dmg);
    }
  }

  private performAttackOnBuilding(attacker: Unit, target: Building): void {
    attacker.attackCooldown = attacker.attackInterval;
    const isBombBalloon = attacker.type === 'balloon' && attacker.faction === 'player' && this.completedResearch.has('balloon_bombs');
    const baseDmg = isBombBalloon ? 45 : attacker.damage;
    if (baseDmg <= 0) return;

    // Battering Ram unique mechanic: disables tower walls while attacking!
    if (attacker.type === 'battering_ram') {
      for (const w of this.wallLinks) {
        if (w.aId === target.id || w.bId === target.id || distPointToSeg(attacker.x, attacker.y, w.x1, w.y1, w.x2, w.y2).dist < 75) {
          if (w.faction !== attacker.faction) w.disabledTimer = 4.0;
        }
      }
      this.spawnDustBurst(target.x, target.y, 5, '#d6d3d1');
    }

    const dmg = baseDmg * (attacker.rampageTimer > 0 ? 1.6 : 1) * (attacker.kingBuffTimer > 0 ? 1.5 : 1);
    if (attacker.isRanged) {
      this.spawnProjectile(
        attacker.faction,
        attacker.x,
        attacker.y,
        target.x,
        target.y,
        dmg,
        false,
        attacker.type,
        undefined,
        target.id,
        isBombBalloon ? 50 : attacker.splashRadius
      );
      this.sfx.playArrow();
    } else {
      target.hp = Math.max(0, target.hp - dmg);
      target.hitFlash = 1;
      if (target.hp <= 0) this.handleBuildingDestroyed(target);
    }
  }

  private spawnProjectile(
    faction: 'player' | 'enemy',
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    damage: number,
    isFire: boolean,
    unitType?: UnitType,
    targetUnitId?: string,
    targetBuildingId?: string,
    customSplash?: number
  ): void {
    const kind: Projectile['kind'] =
      unitType === 'catapult' || unitType === 'trebuchet' || unitType === 'balloon'
        ? 'boulder'
        : unitType === 'ballista'
          ? 'bolt'
          : unitType === 'wizard'
            ? 'orb'
            : unitType === 'attack_ship' || unitType === 'battleship' || unitType === 'siege_ferry'
              ? 'cannonball'
              : isFire
                ? 'fire_arrow'
                : 'arrow';
    const splash = customSplash !== undefined ? customSplash : kind === 'boulder' ? 50 : kind === 'orb' ? 38 : 0;
    this.projectiles.push({
      id: this.uid('proj'),
      faction,
      kind,
      x: sx,
      y: sy,
      startX: sx,
      startY: sy,
      targetX: tx,
      targetY: ty,
      targetUnitId,
      targetBuildingId,
      progress: 0,
      speed: kind === 'boulder' ? 1.25 : kind === 'bolt' ? 3.2 : 2.8,
      damage,
      splashRadius: splash,
      isFire,
      arcHeight: kind === 'boulder' ? 62 : kind === 'orb' ? 14 : kind === 'bolt' ? 12 : 26,
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.progress += p.speed * dt;
      p.x = p.startX + (p.targetX - p.startX) * p.progress;
      p.y = p.startY + (p.targetY - p.startY) * p.progress;
      if (p.progress >= 1) {
        if (p.splashRadius > 0) {
          for (const u of [...this.units]) {
            if (u.faction !== p.faction && !u.garrisonedInId && !u.isFlying && Math.hypot(u.x - p.targetX, u.y - p.targetY) <= p.splashRadius) {
              // Knights take bonus damage from Catapult/Boulder splash! (Balloons are immune to splash!)
              const mult = p.kind === 'boulder' && u.type === 'knight' ? 1.75 : 1;
              this.damageUnit(u, p.damage * mult);
            }
          }
          for (const b of [...this.buildings]) {
            if (b.faction !== p.faction && Math.hypot(b.x - p.targetX, b.y - p.targetY) <= p.splashRadius + b.radius) {
              b.hp = Math.max(0, b.hp - p.damage);
              b.hitFlash = 1;
              if (b.hp <= 0) this.handleBuildingDestroyed(b);
            }
          }
          this.spawnDustBurst(p.targetX, p.targetY, 10, p.kind === 'orb' ? '#38bdf8' : '#d6d3d1');
        } else {
          if (p.targetUnitId) {
            const u = this.units.find((x) => x.id === p.targetUnitId);
            if (u) {
              // Shieldman passive: 0.3x damage from NON-FLAMING arrows!
              const isArrow = p.kind === 'arrow' || p.kind === 'bolt';
              const finalDmg = u.type === 'shieldman' && isArrow && !p.isFire ? p.damage * 0.3 : p.damage;
              this.damageUnit(u, finalDmg);
              if (p.isFire) {
                u.burnTimer = 4.0;
                u.burnTick = 0.6;
              }
            }
          }
          if (p.targetBuildingId) {
            const b = this.buildings.find((x) => x.id === p.targetBuildingId);
            if (b) {
              b.hp = Math.max(0, b.hp - p.damage);
              b.hitFlash = 1;
              if (b.hp <= 0) this.handleBuildingDestroyed(b);
            }
          }
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  private detonateSeaMine(mine: Building): void {
    this.sfx.playExplosion();
    this.spawnDustBurst(mine.x, mine.y, 32, '#fb923c');
    this.spellEffects.push({
      id: this.uid('mine_fx'),
      spellId: 'lightning',
      x: mine.x,
      y: mine.y,
      radius: 95,
      life: 0.7,
      maxLife: 0.7,
    });
    for (const u of [...this.units]) {
      if (u.faction !== mine.faction && !u.garrisonedInId && !u.isFlying && Math.hypot(u.x - mine.x, u.y - mine.y) <= 105) {
        this.damageUnit(u, 650); // One-shots Battleships (550 HP) & Transports!
      }
    }
    this.buildings = this.buildings.filter((b) => b.id !== mine.id);
  }

  private damageUnit(u: Unit, amount: number): void {
    if (this.godMode && u.faction === 'player') return;
    u.hp -= amount;
    if (u.hp <= 0) {
      if (u.garrisonedIds.length > 0) {
        if (u.isHorse) {
          // Horses act as protective armor mounts: rider survives when horse falls!
          this.unloadTransport(u, true);
          this.spawnFloatingText(u.x, u.y - 20, 'Binici Kurtuldu!', '#fde68a', 11);
        } else {
          // War Wagon, Balloon, Transport Ship & Siege Ferry lose passengers when destroyed!
          const lostIds = [...u.garrisonedIds];
          for (const pid of lostIds) {
            const passenger = this.units.find((x) => x.id === pid);
            if (passenger?.type === 'king' && passenger.faction === 'player') {
              this.showToast('Kral araçla birlikte yok oldu! Yerine yenisi üretilemez.', 'warn');
            }
          }
          this.units = this.units.filter((x) => !lostIds.includes(x.id));
          if (u.faction === 'player') {
            this.showToast(`${UNIT_DEFS[u.type].label} içindeki ${lostIds.length} birimle birlikte yok oldu!`, 'warn');
          }
        }
      }
      if (u.type === 'king' && u.faction === 'player') {
        this.showToast('Kral öldü! Yerine yenisi üretilemez.', 'warn');
      }
      if (u.type === 'rogue' && u.carryingGold > 0) {
        this.enemyGold += u.carryingGold;
        this.spawnFloatingText(u.x, u.y - 20, `İade: ${u.carryingGold}`, '#fca5a5', 12);
        this.showToast('Haydut ölünce çalıntı altın düşmana iade edildi!', 'warn');
      }
      this.spawnDustBurst(u.x, u.y, 8, u.faction === 'player' ? '#93c5fd' : '#fca5a5');
      this.units = this.units.filter((x) => x.id !== u.id);
    }
  }

  private updateBuildings(dt: number): void {
    for (const b of [...this.buildings]) {
      if (this.godMode && b.faction === 'player') b.hp = b.maxHp;
      if (b.spellCooldown > 0) b.spellCooldown = Math.max(0, b.spellCooldown - dt);

      // Defensive fire (Castle, Tower, Watchtower)
      if (!b.isUnderConstruction && b.attackDamage > 0 && b.type !== 'spell_factory') {
        b.attackCooldown -= dt;
        if (b.attackCooldown <= 0) {
          const target = this.units.find((u) => {
            if (u.faction === b.faction) return false;
            if (u.type === 'rogue' && u.carryingGold === 0) return false; // stealth!
            return Math.hypot(u.x - b.x, u.y - b.y) <= b.attackRange;
          });
          if (target) {
            b.attackCooldown = b.type === 'watchtower' ? 1.15 : 1.35;
            const fire = b.faction === 'player' && this.completedResearch.has('fire_arrows');
            this.spawnProjectile(b.faction, b.x, b.y - 16, target.x, target.y, b.attackDamage, fire, undefined, target.id);
            this.sfx.playArrow();
          }
        }
      }

      // Hospital auto-healing
      if (b.type === 'hospital' && !b.isUnderConstruction && b.faction === 'player') {
        b.healTimer -= dt;
        if (b.healTimer <= 0) {
          b.healTimer = 1.0;
          const r = b.level === 2 ? 225 : 175;
          const amount = b.level === 2 ? 22 : 11;
          for (const u of this.units) {
            if (u.faction === 'player' && u.hp < u.maxHp && Math.hypot(u.x - b.x, u.y - b.y) <= r) {
              u.hp = Math.min(u.maxHp, u.hp + amount);
              this.spawnDustBurst(u.x, u.y - 8, 2, '#4ade80');
            }
          }
        }
      }

      // Outpost spawns up to 3 uncommandable guards
      if (b.type === 'outpost' && !b.isUnderConstruction) {
        const alive = this.units.filter((u) => u.guardHomeId === b.id).length;
        if (alive < OUTPOST_GUARD_MAX) {
          b.guardRespawnTimer -= dt;
          if (b.guardRespawnTimer <= 0) {
            b.guardRespawnTimer = OUTPOST_GUARD_RESPAWN;
            const g = this.createUnitInstance('outpost_guard', b.faction, b.x + (Math.random() - 0.5) * 60, b.y + 46, b.id);
            this.units.push(g);
          }
        }
      }

      // Armory research progression
      if (b.activeResearch) {
        b.activeResearch.timer += dt;
        if (b.activeResearch.timer >= b.activeResearch.duration) {
          const id = b.activeResearch.id;
          this.completedResearch.add(id);
          b.activeResearch = null;
          this.sfx.playBuildComplete();
          this.spawnFloatingText(b.x, b.y - 60, `${RESEARCH_DEFS[id].label} Hazır!`, '#7dd3fc', 14);
          this.showToast(`Araştırma tamamlandı: ${RESEARCH_DEFS[id].label}!`, 'good');
        }
      }

      // Unit production queue
      if (b.trainQueue.length > 0 && b.faction === 'player') {
        const cur = b.trainQueue[0];
        cur.timer += dt;
        if (cur.timer >= cur.duration) {
          b.trainQueue.shift();
          const uDef = UNIT_DEFS[cur.unitType];
          const spawnPos = uDef.isNaval
            ? { x: b.x + 25, y: b.y + 38 }
            : { x: b.x + b.radius + 18, y: b.y + 20 };
          const nu = this.createUnitInstance(cur.unitType, 'player', spawnPos.x, spawnPos.y);
          if (b.rallyPoint && !uDef.isNaval) {
            nu.targetPos = { x: b.rallyPoint.x + (Math.random() - 0.5) * 24, y: b.rallyPoint.y + (Math.random() - 0.5) * 24 };
            nu.state = 'moving';
          }
          this.units.push(nu);
          if (this.gameMode === 'online') {
            this.onLocalAction?.({ kind: 'spawn_unit', unitType: nu.type, x: nu.x, y: nu.y });
          }
          this.sfx.playBuildComplete();
          this.spawnFloatingText(b.x, b.y - 54, `${uDef.label} Hazır!`, '#93c5fd', 12);
        }
      }

      // Construction & Upgrade progression (scales with nearby builder count + King +50% aura!)
      if (b.isUnderConstruction || b.isUpgrading) {
        if (b.assignedBuildersCount > 0) {
          const kingNearby = this.units.some(
            (u) => u.type === 'king' && u.faction === b.faction && Math.hypot(u.x - b.x, u.y - b.y) <= UNIT_DEFS.king.range
          );
          const buildRate = b.assignedBuildersCount * (kingNearby ? 1.5 : 1);
          b.buildProgress += (dt * buildRate) / b.buildDuration;
          if (b.buildProgress >= 1) {
            b.buildProgress = 1;
            const def = BUILDING_DEFS[b.type];
            if (b.isUnderConstruction) {
              b.isUnderConstruction = false;
              this.sfx.playBuildComplete();
              this.spawnDustBurst(b.x, b.y, 16, '#fde047');
              this.spawnFloatingText(b.x, b.y - b.radius - 18, `${def.shortLabel} Tamam!`, '#bbf7d0', 13);
              if (b.type === 'tower') this.rebuildWallLinks();
            } else if (b.isUpgrading) {
              b.isUpgrading = false;
              b.level = 2;
              if (def.hpLv2) {
                b.maxHp = def.hpLv2;
                b.hp = def.hpLv2;
              }
              if (def.incomePerMinLv2) b.incomePerMin = def.incomePerMinLv2;
              if (def.attackDamageLv2) b.attackDamage = def.attackDamageLv2;
              this.sfx.playCoin(true);
              this.spawnDustBurst(b.x, b.y, 22, '#fbbf24');
              const detail =
                b.type === 'windmill'
                  ? `+${def.incomePerMinLv2}/dk Gelir!`
                  : b.type === 'house'
                    ? `+${def.popGrantLv2} Nüfus (1.5x)!`
                    : b.type === 'hospital'
                      ? '2x Şifa · +%50 HP!'
                      : `Sv.2 Hazır!`;
              this.spawnFloatingText(b.x, b.y - b.radius - 20, detail, '#fde047', 14);
              this.showToast(`${def.label} Seviye 2 oldu: ${detail}`, 'good');
            }
          }
        }
      }

      // Passive income (Windmill & Outpost)
      if (b.faction === 'player' && !b.isUnderConstruction && !b.isUpgrading && b.incomePerMin > 0) {
        b.incomeTimer += dt;
        if (b.incomeTimer >= INCOME_TICK_SEC) {
          b.incomeTimer -= INCOME_TICK_SEC;
          const payout = Math.max(1, Math.round((b.incomePerMin * INCOME_TICK_SEC) / 60));
          this.gold += payout;
          this.sfx.playCoin(false);
          this.spawnFloatingText(b.x, b.y - 50, `+${payout}`, '#fde047', 14);
        }
      }
    }
  }

  private handleBuildingDestroyed(b: Building): void {
    this.spawnDustBurst(b.x, b.y, 34, '#fca5a5');
    if (b.id === 'castle_player') {
      this.buildings = this.buildings.filter((x) => x.id !== b.id);
      this.phase = 'DEFEAT';
      this.emitSnapshot();
    } else if (b.type === 'castle' && b.faction === 'enemy') {
      this.buildings = this.buildings.filter((x) => x.id !== b.id);
      const remaining = this.buildings.filter((x) => x.type === 'castle' && x.faction === 'enemy').length;
      if (remaining === 0) {
        this.phase = 'VICTORY';
        this.sfx.playVictory();
      } else {
        this.sfx.playExplosion();
        this.showToast(`Bir düşman kalesi yıkıldı! (${remaining} kale kaldı)`, 'good');
      }
      this.emitSnapshot();
    } else {
      if (b.type === 'windmill' && b.faction === 'enemy') {
        this.gold += 10;
        this.sfx.playCoin(true);
        this.spawnFloatingText(b.x, b.y - 36, '+10 Yağma!', '#fde047', 14);
        this.showToast('Düşman yel değirmeni yıkıldı! +10 altın yağmaladın ve tarla açıldı.', 'good');
      }
      if (b.fieldId) {
        const f = this.map.wheatFields.find((fl) => fl.id === b.fieldId);
        if (f) f.buildingId = null;
      }
      this.buildings = this.buildings.filter((x) => x.id !== b.id);
      this.units = this.units.filter((u) => u.guardHomeId !== b.id);
      if (b.type === 'tower') this.rebuildWallLinks();
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.spellEffects.length - 1; i >= 0; i--) {
      this.spellEffects[i].life -= dt;
      if (this.spellEffects[i].life <= 0) this.spellEffects.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
      else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
      }
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      else ft.y += ft.vy * dt;
    }
    for (let i = this.commandRings.length - 1; i >= 0; i--) {
      this.commandRings[i].life -= dt;
      if (this.commandRings[i].life <= 0) this.commandRings.splice(i, 1);
    }
  }

  private spawnDustBurst(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 68;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        size: 2.2 + Math.random() * 2.8,
        color,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        gravity: 95,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, size = 14): void {
    this.floatingTexts.push({ x, y, vy: -34, text, color, life: 1.35, maxLife: 1.35, size });
  }

  private render(): void {
    const state = {
      map: this.map,
      buildings: this.buildings,
      wallLinks: this.wallLinks,
      units: this.units,
      projectiles: this.projectiles,
      spellEffects: this.spellEffects,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      commandRings: this.commandRings,
      camera: this.camera,
      time: this.simTime,
      marquee: this.marquee,
      buildMode: this.buildMode,
      placementPreview: this.placementPreview,
      selectedBuildingId: this.selectedBuildingId,
      hoveredFieldId: this.hoveredFieldId,
      mouseWorld: this.mouseWorld,
      playerColor: this.playerColor,
      castleColor: this.castleColor,
      weaponColor: this.weaponColor,
      bannerColor: this.bannerColor,
      vfxColor: this.vfxColor,
      isTitle: this.phase === 'TITLE',
      holdZActive: this.holdZActive,
    };
    this.renderer.render(this.ctx, state);
    if (this.minimapCanvas) {
      const mctx = this.minimapCanvas.getContext('2d');
      if (mctx) this.renderer.renderMinimap(mctx, this.minimapCanvas.width, this.minimapCanvas.height, state);
    }
  }

  private emitSnapshot(): void {
    const playerCastle = this.buildings.find((b) => b.id === 'castle_player');
    const enemyCastle = this.buildings.find((b) => b.id === 'castle_enemy');
    const cap = this.getBuildingCap();
    const pop = this.getPopCap();

    const playerBuildings = this.buildings.filter((b) => b.faction === 'player');
    const incomePerMin =
      playerBuildings.filter((b) => !b.isUnderConstruction).reduce((s, b) => s + b.incomePerMin, 0) +
      this.units
        .filter((u) => u.faction === 'player' && u.type === 'fishing_boat' && u.isFishing)
        .reduce((s, u) => s + (this.isInFishingSpot(u) ? 30 : 15), 0);

    const selectedUnits = this.units.filter((u) => u.selected && u.faction === 'player' && !u.garrisonedInId);
    const selectedBuilders = selectedUnits.filter((u) => u.type === 'builder');
    let selectedTransportInfo: UISnapshot['selectedTransportInfo'] = null;
    const primaryTransport = selectedUnits.find((u) => u.garrisonCap > 0 || u.type === 'fishing_boat');
    if (primaryTransport) {
      selectedTransportInfo =
        primaryTransport.type === 'fishing_boat'
          ? {
              id: primaryTransport.id,
              label: UNIT_DEFS[primaryTransport.type].label,
              kind: 'fishing',
              occupied: 0,
              capacity: 0,
              isFishing: primaryTransport.isFishing,
              inFishingSpot: this.isInFishingSpot(primaryTransport),
            }
          : {
              id: primaryTransport.id,
              label: UNIT_DEFS[primaryTransport.type].label,
              kind: 'garrison',
              occupied: primaryTransport.garrisonedIds.length,
              capacity: primaryTransport.garrisonCap,
              isFishing: false,
              inFishingSpot: false,
            };
    }
    let selectedUnitSummary: UISnapshot['selectedUnitSummary'] = null;
    if (selectedUnits.length > 0) {
      const primaryType = selectedUnits[0].type;
      selectedUnitSummary = {
        primaryType,
        label: UNIT_DEFS[primaryType].label,
        count: selectedUnits.length,
      };
    }

    let selB: UISnapshot['selectedBuilding'] = null;
    if (this.selectedBuildingId) {
      const b = this.buildings.find((x) => x.id === this.selectedBuildingId);
      if (b) {
        const def = BUILDING_DEFS[b.type];
        const nearby = this.getNearbyFriendlyBuilders(b.x, b.y).length;
        selB = {
          id: b.id,
          type: b.type,
          label: def.label,
          faction: b.faction,
          level: b.level,
          hp: Math.round(b.hp),
          maxHp: b.maxHp,
          isUnderConstruction: b.isUnderConstruction,
          isUpgrading: b.isUpgrading,
          buildProgress: b.buildProgress,
          assignedBuildersCount: b.assignedBuildersCount,
          incomePerMin: b.incomePerMin,
          spellCooldown: b.spellCooldown,
          activeResearch: b.activeResearch
            ? { id: b.activeResearch.id, progress: b.activeResearch.timer / b.activeResearch.duration }
            : null,
          trainQueue: b.trainQueue.map((t) => ({ unitType: t.unitType, progress: t.timer / t.duration })),
          canUpgradeNow:
            Boolean(def.upgradeCost) &&
            b.faction === 'player' &&
            b.level === 1 &&
            !b.isUnderConstruction &&
            !b.isUpgrading &&
            this.gold >= (def.upgradeCost ?? 0) &&
            nearby > 0,
          upgradeCost: def.upgradeCost ?? 0,
          nearbyFriendlyBuilders: nearby,
          guardCount: this.units.filter((u) => u.guardHomeId === b.id).length,
        };
      }
    }

    this.onSnapshot({
      phase: this.phase,
      mapId: this.mapId,
      gameMode: this.gameMode,
      gold: Math.floor(this.gold),
      incomePerMin,
      elapsedSec: Math.floor(this.elapsedSec),
      capUsed: cap.used,
      capMax: cap.max,
      popUsed: pop.used,
      popMax: pop.max,
      builderCount: this.units.filter((u) => u.faction === 'player' && u.type === 'builder').length,
      armyCount: this.units.filter((u) => u.faction === 'player' && !u.isGuard && u.type !== 'builder' && u.type !== 'repairer' && u.type !== 'king').length,
      kingAlive: this.units.some((u) => u.faction === 'player' && u.type === 'king'),
      medicCount: this.units.filter((u) => u.faction === 'player' && u.type === 'medic').length,
      knightCount: this.units.filter((u) => u.faction === 'player' && u.type === 'knight').length,
      enemyGold: Math.floor(this.enemyGold),
      enemyCastlesAlive: this.buildings.filter((b) => b.faction === 'enemy' && b.type === 'castle').length,
      totalEnemyCastles: this.totalEnemyCastles,
      windmillCount: playerBuildings.filter((b) => b.type === 'windmill').length,
      windmillLv2Count: playerBuildings.filter((b) => b.type === 'windmill' && b.level === 2 && !b.isUnderConstruction).length,
      hutCount: playerBuildings.filter((b) => b.type === 'builder_hut').length,
      hutMax: this.getMaxHuts(),
      houseCount: playerBuildings.filter((b) => b.type === 'house').length,
      houseMax: this.getMaxHouses(),
      outpostCount: playerBuildings.filter((b) => b.type === 'outpost').length,
      playerCastleHp: Math.round(playerCastle?.hp ?? 0),
      playerCastleMaxHp: playerCastle?.maxHp ?? CASTLE_MAX_HP,
      enemyCastleHp: Math.round(enemyCastle?.hp ?? 0),
      enemyCastleMaxHp: enemyCastle?.maxHp ?? CASTLE_MAX_HP,
      buildMode: this.buildMode,
      muted: this.sfx.isMuted(),
      gameSpeed: this.gameSpeed,
      holdZActive: this.holdZActive,
      completedResearch: Array.from(this.completedResearch),
      selectedUnitIds: selectedUnits.map((u) => u.id),
      selectedBuilderCount: selectedBuilders.length,
      selectedTransportInfo,
      selectedUnitSummary,
      selectedBuilding: selB,
      toast: this.toast,
    });
  }

  // ---- Input Handlers ----

  private handleResize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.overlayCanvas.width = Math.round(w * dpr);
    this.overlayCanvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.renderer.resize(w, h);
    this.camera.viewportW = w;
    this.camera.viewportH = h;
    this.clampCamera();
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.sfx.unlock();
    if (this.phase !== 'PLAYING') return;

    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    this.mouseScreen = { x: sx, y: sy };
    this.mouseWorld = this.screenToWorld(sx, sy);

    // Alt+Left Drag or Shift+Middle Drag => Orbit & Tilt camera
    if ((e.button === 0 && e.altKey) || (e.button === 1 && e.shiftKey)) {
      e.preventDefault();
      this.isOrbiting = true;
      this.orbitLast = { x: sx, y: sy };
      return;
    }

    // Middle Drag => Free pan
    if (e.button === 1) {
      e.preventDefault();
      this.isPanning = true;
      this.panLast = { x: sx, y: sy };
      return;
    }

    // Right button => Track drag for free pan; short click executes command / cancels build
    if (e.button === 2) {
      e.preventDefault();
      this.rightDragActive = true;
      this.rightDragMoved = false;
      this.rightDragStart = { x: sx, y: sy };
      this.panLast = { x: sx, y: sy };
      return;
    }

    if (e.button !== 0) return;

    if (this.buildMode.kind === 'build') {
      this.tryPlaceBuilding();
      return;
    }
    if (this.buildMode.kind === 'spell') {
      this.tryCastSpell(this.mouseWorld.x, this.mouseWorld.y);
      return;
    }
    if (this.buildMode.kind === 'move') {
      this.issueContextCommand(this.mouseWorld.x, this.mouseWorld.y);
      this.buildMode = { kind: 'none' };
      this.emitSnapshot();
      return;
    }

    this.marquee = { active: true, startX: sx, startY: sy, currentX: sx, currentY: sy };
  };

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    this.mouseScreen = { x: sx, y: sy };
    this.mouseInsideCanvas = true;
    this.mouseWorld = this.screenToWorld(sx, sy);

    if (this.isOrbiting) {
      const dx = sx - this.orbitLast.x;
      const dy = sy - this.orbitLast.y;
      this.camera.yaw = (this.camera.yaw ?? 0) - dx * 0.0068 * this.cameraSensitivity;
      this.camera.pitch = (this.camera.pitch ?? 0.86) + dy * 0.0052 * this.cameraSensitivity;
      this.orbitLast = { x: sx, y: sy };
      this.clampCamera();
      return;
    }

    if (this.rightDragActive) {
      const totalDist = Math.hypot(sx - this.rightDragStart.x, sy - this.rightDragStart.y);
      if (totalDist > 7) {
        this.rightDragMoved = true;
      }
      if (this.rightDragMoved) {
        const dx = sx - this.panLast.x;
        const dy = sy - this.panLast.y;
        const inv = this.cameraInvertPan ? -1 : 1;
        const scale = (1.15 * this.cameraSensitivity) / Math.max(0.42, this.camera.zoom);
        this.panCameraByScreenDelta(-dx * scale * inv, dy * scale * inv);
        this.panLast = { x: sx, y: sy };
        return;
      }
    }

    if (this.isPanning) {
      const dx = sx - this.panLast.x;
      const dy = sy - this.panLast.y;
      const inv = this.cameraInvertPan ? -1 : 1;
      const scale = (1.15 * this.cameraSensitivity) / Math.max(0.42, this.camera.zoom);
      this.panCameraByScreenDelta(-dx * scale * inv, dy * scale * inv);
      this.panLast = { x: sx, y: sy };
      return;
    }

    if (this.marquee.active) {
      this.marquee.currentX = sx;
      this.marquee.currentY = sy;
    }
    if (this.buildMode.kind === 'build') this.updatePlacementPreview();
  };

  private onMouseLeave = (): void => {
    this.mouseInsideCanvas = false;
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (this.isOrbiting) {
      this.isOrbiting = false;
      return;
    }
    if (this.isPanning) {
      this.isPanning = false;
      return;
    }
    if (this.rightDragActive && e.button === 2) {
      const wasDrag = this.rightDragMoved;
      this.rightDragActive = false;
      this.rightDragMoved = false;
      if (!wasDrag && this.phase === 'PLAYING') {
        if (this.buildMode.kind !== 'none') {
          this.buildMode = { kind: 'none' };
          this.placementPreview = null;
          this.emitSnapshot();
          return;
        }
        const rect = this.canvas.getBoundingClientRect();
        const w = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
        this.issueContextCommand(w.x, w.y);
      }
      return;
    }
    if (!this.marquee.active || e.button !== 0) return;

    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    this.marquee.currentX = sx;
    this.marquee.currentY = sy;
    this.marquee.active = false;

    const dx = Math.abs(this.marquee.currentX - this.marquee.startX);
    const dy = Math.abs(this.marquee.currentY - this.marquee.startY);
    const shiftHeld = e.shiftKey;

    if (dx < 6 && dy < 6) {
      const w = this.screenToWorld(sx, sy);
      const u = this.findUnitAt(w.x, w.y);
      if (u && u.faction === 'player') {
        const now = performance.now();
        if (this.lastClickUnitId === u.id && now - this.lastClickTime < 340) {
          this.selectedBuildingId = null;
          for (const unit of this.units) {
            if (unit.faction === 'player' && unit.type === u.type) unit.selected = true;
          }
          this.sfx.playSelect();
          this.lastClickTime = 0;
        } else {
          this.selectedBuildingId = null;
          if (!shiftHeld) this.clearUnitSelection();
          u.selected = shiftHeld ? !u.selected : true;
          this.sfx.playSelect();
          this.lastClickTime = now;
          this.lastClickUnitId = u.id;
        }
        this.emitSnapshot();
        return;
      }
      const b = this.findBuildingAt(w.x, w.y);
      if (b) {
        if (!shiftHeld) this.clearUnitSelection();
        this.selectedBuildingId = b.id;
        this.sfx.playSelect();
        this.emitSnapshot();
        return;
      }
      if (!shiftHeld) {
        this.clearUnitSelection();
        this.selectedBuildingId = null;
        this.emitSnapshot();
      }
      return;
    }

    const minX = Math.min(this.marquee.startX, sx);
    const maxX = Math.max(this.marquee.startX, sx);
    const minY = Math.min(this.marquee.startY, sy);
    const maxY = Math.max(this.marquee.startY, sy);
    if (!shiftHeld) this.clearUnitSelection();
    let count = 0;
    for (const u of this.units) {
      if (u.faction !== 'player' || u.isGuard || u.garrisonedInId) continue;
      const gy = Math.max(0.1, this.renderer.groundHeightAt(u.x, u.y));
      const sp = this.renderer.worldToScreen(u.x, u.y, gy + 0.6, this.camera.viewportW, this.camera.viewportH);
      if (sp.visible && sp.x >= minX && sp.x <= maxX && sp.y >= minY && sp.y <= maxY) {
        u.selected = true;
        count += 1;
      }
    }
    if (count > 0) {
      this.selectedBuildingId = null;
      this.sfx.playSelect();
    } else if (!shiftHeld) {
      this.selectedBuildingId = null;
    }
    this.emitSnapshot();
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const before = this.screenToWorld(sx, sy);
    this.camera.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.camera.zoom * (e.deltaY < 0 ? 1.1 : 0.91)));
    const after = this.screenToWorld(sx, sy);
    this.camera.x += before.x - after.x;
    this.camera.y += before.y - after.y;
    this.clampCamera();
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code);
    if (e.code === 'KeyZ') {
      this.holdZActive = true;
    }
    if (this.phase !== 'PLAYING' && this.phase !== 'PAUSED') return;
    if (e.code === 'Escape') {
      if (this.buildMode.kind !== 'none') {
        this.buildMode = { kind: 'none' };
        this.placementPreview = null;
      } else {
        this.clearUnitSelection();
        this.selectedBuildingId = null;
      }
      this.emitSnapshot();
    } else if (e.code === 'KeyB' && this.phase === 'PLAYING') {
      this.setBuildBuildingMode('windmill');
    } else if (e.code === 'KeyQ' && this.phase === 'PLAYING') {
      this.interactSelectedUnits();
    } else if (e.code === 'Space' || e.code === 'KeyH') {
      e.preventDefault();
      this.focusOnCastle();
    } else if (e.code === 'KeyC') {
      this.resetCameraAngle();
      this.showToast('Kamera açısı sıfırlandı.', 'info');
    } else if (e.code === 'KeyP') {
      this.togglePause();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyZ') {
      this.holdZActive = false;
    }
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mouseup', this.onMouseUp);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mouseleave', this.onMouseLeave);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mouseleave', this.onMouseLeave);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
  }
}

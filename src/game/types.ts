export type Faction = 'player' | 'enemy';

export type GamePhase = 'TITLE' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'DEFEAT';

export type MapId = 'shroomland' | 'woodlands' | 'green_isles' | 'winter' | 'island';

export type MapBiome = 'shroom' | 'woodland' | 'isles' | 'snow' | 'meadow';

export interface ElevationZone {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
}

export interface OverpassBridge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

export type BuildingType =
  | 'castle'
  | 'windmill'
  | 'builder_hut'
  | 'house'
  | 'tower'
  | 'watchtower'
  | 'outpost'
  | 'barracks'
  | 'stables'
  | 'harbor'
  | 'sea_mine'
  | 'siege_workshop'
  | 'hospital'
  | 'spell_factory'
  | 'armory';

export type BuildCategory = 'economy' | 'defense' | 'military' | 'special';

export type UnitType =
  // Special starting unit
  | 'king'
  // Castle
  | 'builder'
  | 'swordsman'
  | 'archer'
  | 'repairer'
  | 'rogue'
  // Outpost guard (uncommandable)
  | 'outpost_guard'
  // Barracks
  | 'knight'
  | 'longbowman'
  | 'crossbowman'
  | 'wizard'
  | 'spearman'
  | 'shieldman'
  // Stables
  | 'horse_basic'
  | 'horse_fast'
  | 'horse_strong'
  // Siege Workshop
  | 'war_wagon'
  | 'ballista'
  | 'catapult'
  | 'trebuchet'
  | 'balloon'
  | 'battering_ram'
  // Hospital
  | 'medic'
  // Harbor (naval)
  | 'fishing_boat'
  | 'transport_ship'
  | 'attack_ship'
  | 'siege_ferry'
  | 'battleship';

export type SpellId = 'heal' | 'rampage' | 'lightning' | 'earthquake';

export type ResearchId =
  | 'fire_arrows'
  | 'balloon'
  | 'balloon_bombs'
  | 'battleship'
  | 'siege_ferry'
  | 'sea_mine_detect'
  | 'extra_hut'
  | 'extra_house';

export type BuildMode =
  | { kind: 'none' }
  | { kind: 'move' }
  | { kind: 'build'; buildingType: BuildingType }
  | { kind: 'spell'; spellId: SpellId; casterId: string };

export type UnitState = 'idle' | 'moving' | 'building' | 'repairing' | 'attacking' | 'healing';

export interface Vec2 {
  x: number;
  y: number;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  yaw?: number;
  pitch?: number;
  viewportW: number;
  viewportH: number;
}

export interface WheatField {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  swayOffset: number;
  buildingId: string | null;
}

export interface WaterZone {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
}

export interface FishingSpot {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export interface WallLink {
  id: string;
  aId: string;
  bId: string;
  faction: Faction;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  disabledTimer: number;
}

export interface TrainItem {
  unitType: UnitType;
  timer: number;
  duration: number;
}

export interface Building {
  id: string;
  type: BuildingType;
  faction: Faction;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  level: 1 | 2;
  fieldId?: string;
  // Construction / Upgrade
  isUnderConstruction: boolean;
  isUpgrading: boolean;
  buildProgress: number;
  buildDuration: number;
  assignedBuildersCount: number;
  // Economy
  incomePerMin: number;
  incomeTimer: number;
  // Combat
  attackCooldown: number;
  attackRange: number;
  attackDamage: number;
  // Hospital healing
  healTimer: number;
  // Outpost guard spawning
  guardRespawnTimer: number;
  // Spell cooldown
  spellCooldown: number;
  // Research (Armory)
  activeResearch: { id: ResearchId; timer: number; duration: number } | null;
  // Visual anim
  sailAngle: number;
  bannerPhase: number;
  hitFlash: number;
  // Training queue
  trainQueue: TrainItem[];
  rallyPoint: Vec2 | null;
  // Sea mine armed state
  armed: boolean;
}

export interface Unit {
  id: string;
  type: UnitType;
  faction: Faction;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackInterval: number;
  isRanged: boolean;
  isNaval: boolean;
  isFlying: boolean;
  isHorse: boolean;
  isSiege: boolean;
  targetsBuildingsOnly: boolean;
  isGuard: boolean;
  guardHomeId?: string;
  // Garrison & fishing mechanics
  garrisonCap: number;
  garrisonMode: 'land' | 'siege' | 'any_non_siege';
  garrisonedIds: string[];
  garrisonedInId: string | null;
  isFishing: boolean;
  splashRadius: number;
  facing: number;
  state: UnitState;
  targetPos: Vec2 | null;
  targetBuildingId: string | null;
  targetUnitId: string | null;
  // Status effects
  burnTimer: number;
  burnTick: number;
  stunTimer: number;
  rampageTimer: number;
  hasteTimer: number;
  kingBuffTimer: number;
  carryingGold: number;
  // Animation timers
  walkPhase: number;
  actionPhase: number;
  soundTimer: number;
  attackCooldown: number;
  selected: boolean;
}

export interface Projectile {
  id: string;
  faction: Faction;
  kind: 'arrow' | 'fire_arrow' | 'bolt' | 'boulder' | 'orb' | 'cannonball';
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetUnitId?: string;
  targetBuildingId?: string;
  progress: number;
  speed: number;
  damage: number;
  splashRadius: number;
  isFire: boolean;
  arcHeight: number;
}

export interface SpellEffect {
  id: string;
  spellId: SpellId;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface TreeProp {
  x: number;
  y: number;
  r: number;
  kind: 'oak' | 'pine' | 'bush';
  shade: number;
  swayOffset: number;
}

export interface RockProp {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
  shade: number;
}

export interface FlowerPatch {
  x: number;
  y: number;
  count: number;
  color: string;
  seed: number;
}

export interface CloudShadow {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
  opacity: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

export interface CommandRing {
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
  maxRadius: number;
}

export interface MarqueeBox {
  active: boolean;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

export type PlacementReason =
  | 'ok'
  | 'no_field'
  | 'need_water'
  | 'need_shore'
  | 'on_water'
  | 'occupied'
  | 'blocked'
  | 'no_builder'
  | 'no_gold'
  | 'no_cap'
  | 'max_limit';

export interface PlacementPreview {
  valid: boolean;
  reason: PlacementReason;
  buildingType: BuildingType;
  snappedFieldId: string | null;
  x: number;
  y: number;
  nearestBuilderDist: number;
  linkingTowerIds: string[];
}

export interface BuildingDef {
  type: BuildingType;
  label: string;
  shortLabel: string;
  category: BuildCategory;
  cost: number;
  capCost: number;
  capGrant: number;
  popGrant: number;
  popGrantLv2: number;
  maxCount?: number;
  radius: number;
  hp: number;
  hpLv2?: number;
  buildTime: number;
  upgradeCost?: number;
  upgradeTime?: number;
  incomePerMin?: number;
  incomePerMinLv2?: number;
  attackRange?: number;
  attackDamage?: number;
  attackDamageLv2?: number;
  placement: 'wheat' | 'land' | 'shore' | 'water';
  hotkey?: string;
  trainable: UnitType[];
  summary: string;
}

export interface UnitDef {
  type: UnitType;
  label: string;
  cost: number;
  sellValue?: number;
  popCost: number;
  maxCount?: number;
  trainTime: number;
  hp: number;
  speed: number;
  damage: number;
  range: number;
  interval: number;
  radius: number;
  isRanged?: boolean;
  isNaval?: boolean;
  isFlying?: boolean;
  isHorse?: boolean;
  isSiege?: boolean;
  targetsBuildingsOnly?: boolean;
  splashRadius?: number;
  garrisonCap?: number;
  garrisonMode?: 'land' | 'siege' | 'any_non_siege';
  requiresResearch?: ResearchId;
  summary: string;
}

export interface SpellDef {
  id: SpellId;
  label: string;
  cost: number;
  cooldown: number;
  radius: number;
  color: string;
  summary: string;
}

export interface ResearchDef {
  id: ResearchId;
  label: string;
  cost: number;
  duration: number;
  summary: string;
}

export interface UISnapshot {
  phase: GamePhase;
  mapId: MapId;
  gameMode: 'bot' | 'online';
  gold: number;
  incomePerMin: number;
  elapsedSec: number;
  capUsed: number;
  capMax: number;
  popUsed: number;
  popMax: number;
  builderCount: number;
  armyCount: number;
  kingAlive: boolean;
  medicCount: number;
  knightCount: number;
  enemyGold: number;
  enemyCastlesAlive: number;
  totalEnemyCastles: number;
  windmillCount: number;
  windmillLv2Count: number;
  hutCount: number;
  hutMax: number;
  houseCount: number;
  houseMax: number;
  outpostCount: number;
  playerCastleHp: number;
  playerCastleMaxHp: number;
  enemyCastleHp: number;
  enemyCastleMaxHp: number;
  buildMode: BuildMode;
  muted: boolean;
  gameSpeed: 1 | 2;
  holdZActive: boolean;
  completedResearch: ResearchId[];
  selectedUnitIds: string[];
  selectedBuilderCount: number;
  selectedTransportInfo: {
    id: string;
    label: string;
    kind: 'garrison' | 'fishing';
    occupied: number;
    capacity: number;
    isFishing: boolean;
    inFishingSpot: boolean;
  } | null;
  selectedUnitSummary: {
    primaryType: UnitType;
    label: string;
    count: number;
  } | null;
  selectedBuilding: {
    id: string;
    type: BuildingType;
    label: string;
    faction: Faction;
    level: 1 | 2;
    hp: number;
    maxHp: number;
    isUnderConstruction: boolean;
    isUpgrading: boolean;
    buildProgress: number;
    assignedBuildersCount: number;
    incomePerMin: number;
    spellCooldown: number;
    activeResearch: { id: ResearchId; progress: number } | null;
    trainQueue: Array<{ unitType: UnitType; progress: number }>;
    canUpgradeNow: boolean;
    upgradeCost: number;
    nearbyFriendlyBuilders: number;
    guardCount: number;
  } | null;
  toast: { id: number; text: string; tone: 'info' | 'warn' | 'good' } | null;
}

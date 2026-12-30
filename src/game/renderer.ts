import { BUILDING_DEFS, SPELL_DEFS } from './catalog';
import { BUILDER_BUILD_RANGE, COLORS, WORLD_H, WORLD_W } from './constants';
import type { GeneratedMap } from './mapGen';
import type {
  BuildMode,
  Building,
  CameraState,
  CommandRing,
  FloatingText,
  MarqueeBox,
  Particle,
  PlacementPreview,
  Projectile,
  SpellEffect,
  Unit,
  WallLink,
  WheatField,
} from './types';

export interface RenderContextState {
  map: GeneratedMap;
  buildings: Building[];
  wallLinks: WallLink[];
  units: Unit[];
  projectiles: Projectile[];
  spellEffects: SpellEffect[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  commandRings: CommandRing[];
  camera: CameraState;
  time: number;
  marquee: MarqueeBox;
  buildMode: BuildMode;
  placementPreview: PlacementPreview | null;
  selectedBuildingId: string | null;
  hoveredFieldId: string | null;
  mouseWorld: { x: number; y: number };
  playerColor: string;
  castleColor?: string;
  weaponColor?: string;
  bannerColor?: string;
  vfxColor?: string;
  holdZActive: boolean;
  isTitle?: boolean;
}

export class RTSRenderer {
  private grassPattern: CanvasPattern | null = null;

  private ensureGrassPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.grassPattern) return this.grassPattern;
    const tile = document.createElement('canvas');
    tile.width = 256;
    tile.height = 256;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;

    tctx.fillStyle = '#5c8a3c';
    tctx.fillRect(0, 0, 256, 256);

    const patches = [
      { x: 40, y: 50, r: 58, c: 'rgba(108, 152, 66, 0.35)' },
      { x: 185, y: 40, r: 64, c: 'rgba(72, 114, 46, 0.32)' },
      { x: 130, y: 155, r: 72, c: 'rgba(116, 160, 70, 0.28)' },
      { x: 35, y: 215, r: 55, c: 'rgba(66, 108, 43, 0.28)' },
      { x: 225, y: 210, r: 50, c: 'rgba(102, 146, 62, 0.3)' },
    ];
    for (const p of patches) {
      const grad = tctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
      grad.addColorStop(0, p.c);
      grad.addColorStop(1, 'rgba(92,138,60,0)');
      tctx.fillStyle = grad;
      tctx.beginPath();
      tctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      tctx.fill();
    }

    let s = 42;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let i = 0; i < 320; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const len = 3 + rand() * 4.5;
      tctx.strokeStyle = rand() > 0.5 ? 'rgba(148, 192, 88, 0.28)' : 'rgba(54, 88, 34, 0.24)';
      tctx.lineWidth = 1;
      tctx.beginPath();
      tctx.moveTo(x, y);
      tctx.lineTo(x + (rand() - 0.5) * 3, y - len);
      tctx.stroke();
    }
    this.grassPattern = ctx.createPattern(tile, 'repeat');
    return this.grassPattern;
  }

  render(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const { camera, time } = state;
    const { viewportW, viewportH, zoom } = camera;

    ctx.save();
    ctx.fillStyle = '#2d4721';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.translate(viewportW / 2, viewportH / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-camera.x, -camera.y);

    // 1. Biome Base (Ocean for island maps, Snow for Winter, Shroom/Woodland/Meadow land)
    const biome = state.map.biome;
    if (state.map.isWaterWorld) {
      ctx.fillStyle = '#1f5e7c';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      // Ocean ripples
      ctx.strokeStyle = 'rgba(200, 240, 255, 0.14)';
      ctx.lineWidth = 2;
      for (let y = 120; y < WORLD_H; y += 160) {
        for (let x = 100; x < WORLD_W; x += 260) {
          const ox = Math.sin(time * 0.8 + y * 0.01 + x * 0.01) * 18;
          ctx.beginPath();
          ctx.moveTo(x + ox, y);
          ctx.quadraticCurveTo(x + 30 + ox, y - 7, x + 60 + ox, y);
          ctx.stroke();
        }
      }
      // Sandy outer island rims
      ctx.fillStyle = '#cbb37d';
      for (const isl of state.map.landIslands) {
        ctx.save();
        ctx.translate(isl.x, isl.y);
        ctx.rotate(isl.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, isl.rx + 18, isl.ry + 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Green grass islands
      ctx.fillStyle = this.ensureGrassPattern(ctx) || '#5c8a3c';
      for (const isl of state.map.landIslands) {
        ctx.save();
        ctx.translate(isl.x, isl.y);
        ctx.rotate(isl.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, isl.rx, isl.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (biome === 'snow') {
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      const snowGrad = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
      snowGrad.addColorStop(0, 'rgba(255,255,255,0.45)');
      snowGrad.addColorStop(1, 'rgba(148,163,184,0.28)');
      ctx.fillStyle = snowGrad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    } else {
      ctx.fillStyle = this.ensureGrassPattern(ctx) || '#5c8a3c';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      if (biome === 'shroom') {
        ctx.fillStyle = 'rgba(88, 28, 135, 0.14)';
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      } else if (biome === 'woodland') {
        ctx.fillStyle = 'rgba(20, 60, 24, 0.12)';
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      }
    }

    const sunGrad = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
    sunGrad.addColorStop(0, 'rgba(255, 244, 194, 0.08)');
    sunGrad.addColorStop(0.5, 'rgba(255, 244, 194, 0.01)');
    sunGrad.addColorStop(1, 'rgba(24, 42, 18, 0.14)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // 1b. Elevated plateaus (Woodlands & Winter high-ground bases)
    for (const el of state.map.elevations) {
      ctx.save();
      ctx.translate(el.x, el.y);
      ctx.rotate(el.angle);
      ctx.fillStyle = biome === 'snow' ? '#94a3b8' : '#4a6b32';
      ctx.beginPath();
      ctx.ellipse(0, 8, el.rx + 12, el.ry + 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = biome === 'snow' ? '#f8fafc' : '#6e9c46';
      ctx.beginPath();
      ctx.ellipse(0, 0, el.rx, el.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = biome === 'snow' ? 'rgba(100,116,139,0.45)' : 'rgba(42,68,26,0.4)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Water zones (lakes / rivers) + tiny Shroomland lake islands + Fishing Spots
    if (!state.map.isWaterWorld) {
      this.drawWaterZones(ctx, state.map.waterZones, time);
      // Draw tiny islands inside Shroomland lakes
      for (const isl of state.map.landIslands) {
        ctx.save();
        ctx.translate(isl.x, isl.y);
        ctx.fillStyle = '#cbb37d';
        ctx.beginPath();
        ctx.ellipse(0, 0, isl.rx + 10, isl.ry + 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5c8a3c';
        ctx.beginPath();
        ctx.ellipse(0, 0, isl.rx, isl.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    this.drawFishingSpots(ctx, state.map.fishingSpots, time);

    // 3. Packed-earth medieval roads & Overpass Bridges (Woodlands)
    this.drawRoads(ctx, state.map.roadPaths);
    for (const br of state.map.bridges) {
      ctx.save();
      ctx.strokeStyle = 'rgba(20, 16, 12, 0.35)';
      ctx.lineWidth = br.width + 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(br.x1, br.y1 + 6);
      ctx.lineTo(br.x2, br.y2 + 6);
      ctx.stroke();
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = br.width;
      ctx.beginPath();
      ctx.moveTo(br.x1, br.y1);
      ctx.lineTo(br.x2, br.y2);
      ctx.stroke();
      ctx.strokeStyle = '#78502c';
      ctx.lineWidth = br.width - 14;
      ctx.beginPath();
      ctx.moveTo(br.x1, br.y1);
      ctx.lineTo(br.x2, br.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Flowers & rocks
    this.drawFlowers(ctx, state.map.flowers);
    this.drawRocks(ctx, state.map.rocks);

    // 5. Wheat fields
    const highlightWheat = state.buildMode.kind === 'build' && state.buildMode.buildingType === 'windmill';
    for (const field of state.map.wheatFields) {
      const isHighlight = highlightWheat && !field.buildingId;
      const isHovered =
        state.hoveredFieldId === field.id ||
        state.placementPreview?.snappedFieldId === field.id;
      this.drawWheatField(ctx, field, time, isHighlight, isHovered);
    }

    // 6. Stone walls connecting nearby Towers
    for (const wall of state.wallLinks) {
      this.drawTowerWall(ctx, wall);
    }

    // 7. Ground command rings
    for (const ring of state.commandRings) {
      this.drawCommandRing(ctx, ring);
    }

    // 8. Builder build-range rings when builders selected or in build mode
    const strongRange = state.buildMode.kind === 'build';
    for (const u of state.units) {
      if (u.selected && u.faction === 'player' && u.type === 'builder') {
        this.drawRangeCircle(ctx, u.x, u.y, BUILDER_BUILD_RANGE, '#34d399', strongRange, time);
      }
    }

    // 9. Selected building attack/heal/spell range indicator & rally line
    if (state.selectedBuildingId) {
      const selB = state.buildings.find((b) => b.id === state.selectedBuildingId);
      if (selB) {
        if (selB.attackRange > 0 && !selB.isUnderConstruction) {
          const rCol = selB.type === 'spell_factory' ? '#38bdf8' : selB.faction === 'player' ? '#60a5fa' : '#f87171';
          this.drawRangeCircle(ctx, selB.x, selB.y, selB.attackRange, rCol, true, time);
        }
        if (selB.type === 'hospital' && !selB.isUnderConstruction) {
          this.drawRangeCircle(ctx, selB.x, selB.y, selB.level === 2 ? 225 : 175, '#4ade80', false, time);
        }
        if (selB.rallyPoint && selB.faction === 'player') {
          ctx.save();
          ctx.setLineDash([7, 6]);
          ctx.strokeStyle = 'rgba(96, 165, 250, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(selB.x, selB.y + 30);
          ctx.lineTo(selB.rallyPoint.x, selB.rallyPoint.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#60a5fa';
          ctx.beginPath();
          ctx.arc(selB.rallyPoint.x, selB.rallyPoint.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // 10. Ground & naval entities depth-sorted (flying units drawn above!)
    type DrawItem = { y: number; draw: () => void };
    const items: DrawItem[] = [];
    for (const b of state.buildings) {
      if (b.type === 'sea_mine') {
        items.push({
          y: b.y - 20,
          draw: () => this.drawSeaMine(ctx, b, b.id === state.selectedBuildingId, time),
        });
      } else {
        items.push({
          y: b.y + (b.type === 'castle' ? 30 : 12),
          draw: () => this.drawBuilding(ctx, b, b.id === state.selectedBuildingId, time, state.playerColor),
        });
      }
    }
    for (const u of state.units) {
      if (u.isFlying || u.garrisonedInId) continue;
      items.push({ y: u.y, draw: () => this.drawUnit(ctx, u, time, state.playerColor, state.holdZActive) });
    }
    for (const t of state.map.trees) {
      items.push({ y: t.y + t.r * 0.35, draw: () => this.drawTree(ctx, t, time, biome === 'snow') });
    }
    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();

    // 11. Flying units (Balloons) hover above walls and trees
    for (const u of state.units) {
      if (u.isFlying && !u.garrisonedInId) this.drawUnit(ctx, u, time, state.playerColor, state.holdZActive);
    }

    // 12. Projectiles
    for (const p of state.projectiles) {
      this.drawProjectile(ctx, p);
    }

    // 13. Spell AOE effects
    for (const ef of state.spellEffects) {
      this.drawSpellEffect(ctx, ef);
    }

    // 14. Build placement ghost preview or Spell target preview
    if (state.buildMode.kind === 'build' && state.placementPreview) {
      this.drawPlacementPreview(ctx, state.placementPreview, state.buildings, state.units, time);
    } else if (state.buildMode.kind === 'spell') {
      const { casterId, spellId } = state.buildMode;
      const sDef = SPELL_DEFS[spellId];
      const caster = state.buildings.find((b) => b.id === casterId);
      if (caster) {
        const d = Math.hypot(state.mouseWorld.x - caster.x, state.mouseWorld.y - caster.y);
        const inRange = d <= caster.attackRange;
        this.drawRangeCircle(ctx, caster.x, caster.y, caster.attackRange, '#38bdf8', true, time);
        ctx.save();
        ctx.translate(state.mouseWorld.x, state.mouseWorld.y);
        ctx.fillStyle = inRange ? `${sDef.color}33` : 'rgba(239,68,68,0.22)';
        ctx.strokeStyle = inRange ? sDef.color : '#ef4444';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, sDef.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '700 12px "DM Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = inRange ? '#f8fafc' : '#fecaca';
        ctx.fillText(inRange ? `${sDef.label} Uygula` : 'Büyü Menzili Dışında', 0, -sDef.radius - 10);
        ctx.restore();
      }
    }

    // 15. Particles
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 16. Ambient cloud shadows
    for (const c of state.map.clouds) {
      ctx.fillStyle = `rgba(18, 30, 14, ${c.opacity})`;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.rx, c.ry, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // 17. Floating texts
    for (const ft of state.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      ctx.font = `700 ${ft.size}px "DM Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(20, 16, 12, 0.85)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // 18. Screen-space Marquee Box
    if (state.marquee.active) {
      const x = Math.min(state.marquee.startX, state.marquee.currentX);
      const y = Math.min(state.marquee.startY, state.marquee.currentY);
      const w = Math.abs(state.marquee.currentX - state.marquee.startX);
      const h = Math.abs(state.marquee.currentY - state.marquee.startY);
      if (w > 4 || h > 4) {
        ctx.save();
        ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.75;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
        ctx.restore();
      }
    }
  }

  private drawWaterZones(
    ctx: CanvasRenderingContext2D,
    zones: GeneratedMap['waterZones'],
    time: number
  ): void {
    // Sandy shore outer pass
    ctx.fillStyle = '#c4ab77';
    for (const z of zones) {
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(z.angle);
      ctx.beginPath();
      ctx.ellipse(0, 0, z.rx + 18, z.ry + 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Shallow teal rim
    ctx.fillStyle = '#3e92b5';
    for (const z of zones) {
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(z.angle);
      ctx.beginPath();
      ctx.ellipse(0, 0, z.rx + 4, z.ry + 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Deep water center
    ctx.fillStyle = '#246685';
    for (const z of zones) {
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(z.angle);
      ctx.beginPath();
      ctx.ellipse(0, 0, z.rx - 14, z.ry - 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle shimmering waves
      ctx.strokeStyle = 'rgba(214, 244, 255, 0.22)';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        const ox = Math.sin(time * 1.1 + i + z.x * 0.01) * 14;
        ctx.beginPath();
        ctx.moveTo(-z.rx * 0.35 + ox, i * (z.ry * 0.3));
        ctx.quadraticCurveTo(ox, i * (z.ry * 0.3) - 6, z.rx * 0.35 + ox, i * (z.ry * 0.3));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawFishingSpots(
    ctx: CanvasRenderingContext2D,
    spots: GeneratedMap['fishingSpots'],
    time: number
  ): void {
    for (const fs of spots) {
      const pulse = Math.sin(time * 2.5 + fs.x * 0.05) * 4;
      ctx.save();
      ctx.translate(fs.x, fs.y);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, fs.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 6]);
      ctx.lineDashOffset = -time * 14;
      ctx.beginPath();
      ctx.arc(0, 0, fs.radius + pulse * 0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 9.5px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText('Balık 2x', 0, fs.radius + 11);
      ctx.restore();
    }
  }

  private drawTowerWall(ctx: CanvasRenderingContext2D, wall: WallLink): void {
    const isPlayer = wall.faction === 'player';
    const disabled = wall.disabledTimer > 0;
    ctx.save();
    if (disabled) {
      // Disabled wall hit by Battering Ram — enemy/ally can march through!
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.65)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.setLineDash([10, 12]);
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    // Soft shadow
    ctx.strokeStyle = 'rgba(18, 28, 14, 0.36)';
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(wall.x1 + 3, wall.y1 + 6);
    ctx.lineTo(wall.x2 + 3, wall.y2 + 6);
    ctx.stroke();

    // Thick stone base
    ctx.strokeStyle = '#6f695e';
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(wall.x1, wall.y1);
    ctx.lineTo(wall.x2, wall.y2);
    ctx.stroke();

    // Upper crenellated walkway
    ctx.strokeStyle = '#bdb5a7';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(wall.x1, wall.y1);
    ctx.lineTo(wall.x2, wall.y2);
    ctx.stroke();

    // Team-tinted subtle dashed parapet signifying friendly pass-through
    ctx.strokeStyle = isPlayer ? 'rgba(59, 130, 246, 0.65)' : 'rgba(239, 68, 68, 0.65)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 9]);
    ctx.beginPath();
    ctx.moveTo(wall.x1, wall.y1);
    ctx.lineTo(wall.x2, wall.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawRoads(ctx: CanvasRenderingContext2D, paths: Array<Array<{ x: number; y: number }>>): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(116, 98, 62, 0.52)';
    ctx.lineWidth = 50;
    for (const p of paths) this.strokeSmoothPath(ctx, p);
    ctx.strokeStyle = '#b99f72';
    ctx.lineWidth = 36;
    for (const p of paths) this.strokeSmoothPath(ctx, p);
    ctx.strokeStyle = 'rgba(212, 189, 144, 0.52)';
    ctx.lineWidth = 16;
    for (const p of paths) this.strokeSmoothPath(ctx, p);
    ctx.restore();
  }

  private strokeSmoothPath(ctx: CanvasRenderingContext2D, pts: Array<{ x: number; y: number }>): void {
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      const my = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
  }

  private drawFlowers(ctx: CanvasRenderingContext2D, flowers: GeneratedMap['flowers']): void {
    for (const patch of flowers) {
      ctx.fillStyle = patch.color;
      for (let i = 0; i < patch.count; i++) {
        const a = patch.seed + i * 2.1;
        const d = 6 + ((i * 11) % 18);
        ctx.beginPath();
        ctx.arc(patch.x + Math.cos(a) * d, patch.y + Math.sin(a) * d, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawRocks(ctx: CanvasRenderingContext2D, rocks: GeneratedMap['rocks']): void {
    for (const r of rocks) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.angle);
      ctx.fillStyle = 'rgba(20, 32, 16, 0.28)';
      ctx.beginPath();
      ctx.ellipse(3, 4, r.rx, r.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = r.shade > 0.5 ? '#8f8b82' : '#7a766d';
      ctx.beginPath();
      ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(220, 215, 200, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-r.rx * 0.25, -r.ry * 0.25, r.rx * 0.5, r.ry * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawWheatField(
    ctx: CanvasRenderingContext2D,
    field: WheatField,
    time: number,
    highlightAvailable: boolean,
    isHovered: boolean
  ): void {
    ctx.save();
    ctx.translate(field.x, field.y);
    ctx.rotate(field.angle);
    const hw = field.w / 2;
    const hh = field.h / 2;

    ctx.fillStyle = 'rgba(28, 38, 18, 0.26)';
    this.roundRect(ctx, -hw - 4, -hh - 2, field.w + 10, field.h + 10, 12);
    ctx.fill();

    ctx.fillStyle = '#6f5130';
    this.roundRect(ctx, -hw - 4, -hh - 4, field.w + 8, field.h + 8, 10);
    ctx.fill();

    ctx.fillStyle = '#be8f28';
    this.roundRect(ctx, -hw, -hh, field.w, field.h, 7);
    ctx.fill();

    for (let r = 0; r < 7; r++) {
      const baseY = -hh + 10 + (r * (field.h - 18)) / 6;
      for (let c = 0; c < 10; c++) {
        const baseX = -hw + 9 + (c * (field.w - 18)) / 9;
        const wave = Math.sin(time * 2.2 + field.swayOffset + c * 0.45 + r * 0.3) * 3.5;
        ctx.strokeStyle = (r + c) % 2 === 0 ? COLORS.wheatBright : COLORS.wheatGold;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(baseX, baseY + 3);
        ctx.lineTo(baseX + wave, baseY - 6);
        ctx.stroke();
      }
    }

    ctx.strokeStyle = '#614122';
    ctx.lineWidth = 2.5;
    this.roundRect(ctx, -hw - 4, -hh - 4, field.w + 8, field.h + 8, 10);
    ctx.stroke();

    if (highlightAvailable) {
      ctx.strokeStyle = isHovered ? '#4ade80' : '#fbbf24';
      ctx.lineWidth = isHovered ? 3.5 : 2.5;
      ctx.setLineDash([8, 6]);
      this.roundRect(ctx, -hw - 7, -hh - 7, field.w + 14, field.h + 14, 13);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (!field.buildingId) {
      ctx.fillStyle = 'rgba(28, 22, 14, 0.56)';
      this.roundRect(ctx, -38, hh - 19, 76, 17, 5);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.font = '600 10px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Buğday Tarlası', 0, hh - 10.5);
    }
    ctx.restore();
  }

  private drawCommandRing(ctx: CanvasRenderingContext2D, ring: CommandRing): void {
    const t = 1 - ring.life / ring.maxLife;
    const r = 6 + t * ring.maxRadius;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y, r, r * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawRangeCircle(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    color: string,
    strong: boolean,
    time: number
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = strong ? `${color}14` : `${color}08`;
    ctx.fill();
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -time * 18;
    ctx.strokeStyle = strong ? `${color}a8` : `${color}55`;
    ctx.lineWidth = strong ? 1.8 : 1.2;
    ctx.stroke();
    ctx.restore();
  }

  private drawSeaMine(ctx: CanvasRenderingContext2D, b: Building, isSelected: boolean, time: number): void {
    ctx.save();
    ctx.translate(b.x, b.y);
    if (isSelected) {
      ctx.strokeStyle = COLORS.select;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
    }
    const bob = Math.sin(time * 3 + b.x) * 1.5;
    ctx.translate(0, bob);

    if (b.isUnderConstruction) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
      this.drawWorkProgressOverlay(ctx, b, 'Mayın Kuruluyor');
      ctx.restore();
      return;
    }

    // Water ripple
    ctx.strokeStyle = 'rgba(220, 245, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + Math.sin(time * 2.5) * 2, 0, Math.PI * 2);
    ctx.stroke();

    // Spikes
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
      ctx.stroke();
    }
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    // Faction warning light
    ctx.fillStyle = b.faction === 'player' ? '#38bdf8' : '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawBuilding(ctx: CanvasRenderingContext2D, b: Building, isSelected: boolean, time: number, playerColor = COLORS.player): void {
    const isPlayer = b.faction === 'player';
    const teamColor = isPlayer ? playerColor : COLORS.enemy;

    if (b.type === 'castle') {
      this.drawCastle(ctx, b, isSelected, time, playerColor);
      return;
    }
    if (b.type === 'windmill') {
      this.drawWindmill(ctx, b, isSelected, time, playerColor);
      return;
    }

    ctx.save();
    ctx.translate(b.x, b.y);

    if (isSelected) {
      ctx.strokeStyle = COLORS.select;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(0, 4, b.radius + 9, b.radius * 0.8 + 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (b.isUnderConstruction) {
      ctx.fillStyle = 'rgba(28, 22, 14, 0.35)';
      ctx.beginPath();
      ctx.ellipse(2, 6, b.radius, b.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b8376';
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * (0.55 + b.buildProgress * 0.35), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8b5e34';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-b.radius * 0.65, -b.radius * 0.55);
      ctx.lineTo(b.radius * 0.65, b.radius * 0.55);
      ctx.moveTo(b.radius * 0.65, -b.radius * 0.55);
      ctx.lineTo(-b.radius * 0.65, b.radius * 0.55);
      ctx.stroke();
      this.drawWorkProgressOverlay(ctx, b, BUILDING_DEFS[b.type].shortLabel);
      ctx.restore();
      return;
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(20, 28, 14, 0.35)';
    ctx.beginPath();
    ctx.ellipse(6, 9, b.radius * 0.98, b.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    const flash = b.hitFlash > 0;

    switch (b.type) {
      case 'builder_hut': {
        ctx.fillStyle = flash ? '#fca5a5' : '#9c7144';
        this.roundRect(ctx, -22, -16, 44, 34, 6);
        ctx.fill();
        ctx.strokeStyle = '#4a3018';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.moveTo(-26, -8);
        ctx.lineTo(0, -28);
        ctx.lineTo(26, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Timber stacks beside hut
        ctx.fillStyle = '#d4a373';
        ctx.fillRect(14, 6, 12, 8);
        break;
      }
      case 'house': {
        const isLv2 = b.level === 2;
        if (isLv2) {
          // Two-story Level 2 Manor House (1.5x unit limit)
          ctx.fillStyle = flash ? '#fca5a5' : '#ede4d3';
          this.roundRect(ctx, -30, -18, 60, 38, 6);
          ctx.fill();
          ctx.strokeStyle = '#a17c32';
          ctx.lineWidth = 2.6;
          ctx.stroke();

          // Timber cross-beams
          ctx.strokeStyle = '#6b472a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-30, 0);
          ctx.lineTo(30, 0);
          ctx.moveTo(0, -18);
          ctx.lineTo(0, 20);
          ctx.stroke();

          // Terracotta pitched roof
          ctx.fillStyle = '#9a3412';
          ctx.beginPath();
          ctx.moveTo(-34, -10);
          ctx.lineTo(0, -38);
          ctx.lineTo(34, -10);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#4a1d0b';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Stone chimney + gentle smoke puff
          ctx.fillStyle = '#78716c';
          ctx.fillRect(12, -33, 8, 13);
          const drift = Math.sin(time * 2.2 + b.x) * 3;
          ctx.fillStyle = 'rgba(241, 245, 249, 0.45)';
          ctx.beginPath();
          ctx.arc(16 + drift, -38 - (Math.sin(time * 2) * 2), 4.5, 0, Math.PI * 2);
          ctx.fill();

          // Warm lit manor windows
          ctx.fillStyle = '#fde047';
          ctx.fillRect(-19, -7, 8, 7);
          ctx.fillRect(11, -7, 8, 7);
          ctx.fillRect(-19, 6, 8, 7);
          ctx.fillRect(11, 6, 8, 7);
          // Arched wooden door
          ctx.fillStyle = '#5c3a1e';
          ctx.beginPath();
          ctx.roundRect(-5, 6, 10, 14, [5, 5, 0, 0]);
          ctx.fill();
        } else {
          ctx.fillStyle = flash ? '#fca5a5' : '#d7cbb5';
          this.roundRect(ctx, -22, -14, 44, 32, 5);
          ctx.fill();
          ctx.strokeStyle = '#4a3c2f';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#7c4327';
          ctx.beginPath();
          ctx.moveTo(-26, -10);
          ctx.lineTo(0, -28);
          ctx.lineTo(26, -10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(-10, 0, 7, 7);
          ctx.fillRect(5, 0, 7, 7);
        }
        break;
      }
      case 'outpost': {
        ctx.fillStyle = flash ? '#fca5a5' : '#b8b0a1';
        this.roundRect(ctx, -32, -26, 64, 54, 8);
        ctx.fill();
        ctx.strokeStyle = '#524b3f';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Gold-rimmed central roof
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(0, -4, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        // Corner mini posts
        for (const [px, py] of [[-28, -22], [28, -22], [-28, 22], [28, 22]]) {
          ctx.fillStyle = '#8b8376';
          ctx.beginPath();
          ctx.arc(px, py, 8, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'tower': {
        ctx.fillStyle = flash ? '#fca5a5' : '#bfb8aa';
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#4e483f';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#857f73';
        ctx.beginPath();
        ctx.arc(0, -2, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = teamColor;
        ctx.beginPath();
        ctx.arc(0, -2, 5.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'watchtower': {
        const isLv2 = b.level === 2;
        ctx.fillStyle = flash ? '#fca5a5' : isLv2 ? '#d6cfc2' : '#b7afa1';
        ctx.beginPath();
        ctx.arc(0, 0, isLv2 ? 27 : 23, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isLv2 ? '#d97706' : '#4a4339';
        ctx.lineWidth = isLv2 ? 3 : 2.5;
        ctx.stroke();
        ctx.fillStyle = isPlayer ? '#1e40af' : '#991b1b';
        ctx.beginPath();
        ctx.arc(0, -4, isLv2 ? 17 : 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isLv2 ? '#fde047' : '#f8fafc';
        ctx.beginPath();
        ctx.arc(0, -4, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'barracks': {
        ctx.fillStyle = flash ? '#fca5a5' : '#a89f90';
        this.roundRect(ctx, -34, -26, 68, 52, 7);
        ctx.fill();
        ctx.strokeStyle = '#433c33';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = isPlayer ? '#1e3a8a' : '#7f1d1d';
        this.roundRect(ctx, -38, -28, 76, 26, 5);
        ctx.fill();
        // Crossed sword emblem
        ctx.strokeStyle = '#e5e7eb';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-10, -22);
        ctx.lineTo(10, -8);
        ctx.moveTo(10, -22);
        ctx.lineTo(-10, -8);
        ctx.stroke();
        // Door
        ctx.fillStyle = '#452b15';
        ctx.fillRect(-10, 6, 20, 20);
        break;
      }
      case 'stables': {
        ctx.fillStyle = flash ? '#fca5a5' : '#8b5e34';
        this.roundRect(ctx, -32, -22, 64, 46, 6);
        ctx.fill();
        ctx.strokeStyle = '#3f2814';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.moveTo(-36, -6);
        ctx.lineTo(0, -30);
        ctx.lineTo(36, -6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Hay pile
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(20, 14, 9, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'siege_workshop': {
        ctx.fillStyle = flash ? '#fca5a5' : '#7c6e5c';
        this.roundRect(ctx, -38, -28, 76, 56, 7);
        ctx.fill();
        ctx.strokeStyle = '#332d25';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.fillStyle = '#4b5563';
        this.roundRect(ctx, -32, -22, 64, 24, 4);
        ctx.fill();
        // Wooden gear circle
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 10, 11, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'harbor': {
        // Wooden pier extending over water
        ctx.fillStyle = '#78502c';
        this.roundRect(ctx, -36, -18, 72, 38, 6);
        ctx.fill();
        ctx.strokeStyle = '#3f2814';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        // Plank lines
        ctx.strokeStyle = 'rgba(40, 22, 10, 0.45)';
        ctx.lineWidth = 1.5;
        for (let x = -28; x <= 28; x += 9) {
          ctx.beginPath();
          ctx.moveTo(x, -16);
          ctx.lineTo(x, 18);
          ctx.stroke();
        }
        // Boathouse cabin
        ctx.fillStyle = teamColor;
        ctx.fillRect(-18, -24, 36, 20);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-18, -24, 36, 20);
        break;
      }
      case 'hospital': {
        const isLv2 = b.level === 2;
        if (isLv2) {
          // Gentle pulsing green healing aura
          const pulse = 0.22 + Math.sin(time * 3.2) * 0.1;
          ctx.fillStyle = `rgba(34, 197, 94, ${pulse})`;
          ctx.beginPath();
          ctx.arc(0, 0, 44, 0, Math.PI * 2);
          ctx.fill();

          // Grand Level 2 Marble Sanctuary (+50% HP, 2x healing)
          ctx.fillStyle = flash ? '#fca5a5' : '#f8fafc';
          this.roundRect(ctx, -36, -28, 72, 56, 10);
          ctx.fill();
          ctx.strokeStyle = '#16a34a';
          ctx.lineWidth = 3.2;
          ctx.stroke();

          // Side wing columns with gold trim
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(-38, -14, 9, 28);
          ctx.fillRect(29, -14, 9, 28);
          ctx.strokeStyle = '#ca8a04';
          ctx.lineWidth = 2;
          ctx.strokeRect(-32, -24, 64, 48);

          // Bold emerald double-layered healing cross
          ctx.fillStyle = '#15803d';
          ctx.fillRect(-7, -18, 14, 36);
          ctx.fillRect(-18, -7, 36, 14);
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(-3.5, -14, 7, 28);
          ctx.fillRect(-14, -3.5, 28, 7);
        } else {
          ctx.fillStyle = flash ? '#fca5a5' : '#f1f5f9';
          this.roundRect(ctx, -30, -24, 60, 48, 8);
          ctx.fill();
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.fillStyle = '#16a34a';
          ctx.fillRect(-5, -15, 10, 30);
          ctx.fillRect(-15, -5, 30, 10);
        }
        break;
      }
      case 'spell_factory': {
        ctx.fillStyle = flash ? '#fca5a5' : '#312e81';
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        const glow = 0.72 + Math.sin(time * 4.5) * 0.22;
        ctx.fillStyle = `rgba(56, 189, 248, ${glow})`;
        ctx.beginPath();
        ctx.arc(0, -2, 13, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'armory': {
        ctx.fillStyle = flash ? '#fca5a5' : '#57534e';
        this.roundRect(ctx, -36, -26, 72, 52, 8);
        ctx.fill();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        // Anvil emblem
        ctx.fillStyle = '#d6d3d1';
        ctx.fillRect(-16, -6, 32, 10);
        ctx.fillRect(-8, 4, 16, 10);
        break;
      }
    }

    // Building tag / HP bar / Training bar
    if (b.isUpgrading) {
      this.drawWorkProgressOverlay(ctx, b, 'Sv.2 Yükseltiliyor');
    } else {
      const def = BUILDING_DEFS[b.type];
      const tag =
        b.type === 'outpost'
          ? `Karakol · +${b.incomePerMin}/dk`
          : def.upgradeCost
            ? `${def.shortLabel} Sv.${b.level}`
            : def.shortLabel;
      const hpRatio = Math.max(0, b.hp / b.maxHp);
      ctx.fillStyle = 'rgba(20, 17, 14, 0.78)';
      this.roundRect(ctx, -38, -b.radius - 22, 76, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#f5efe4';
      ctx.font = '600 9.5px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, 0, -b.radius - 14);

      if (hpRatio < 0.99 || isSelected) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(-28, -b.radius - 5, 56, 4);
        ctx.fillStyle = isPlayer ? '#3b82f6' : '#ef4444';
        ctx.fillRect(-28, -b.radius - 5, 56 * hpRatio, 4);
      }

      if (b.trainQueue.length > 0 && isPlayer) {
        const cur = b.trainQueue[0];
        const tr = Math.min(1, cur.timer / cur.duration);
        ctx.fillStyle = 'rgba(20,17,14,0.85)';
        ctx.fillRect(-30, b.radius + 5, 60, 7);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-29, b.radius + 6, 58 * tr, 5);
      }
      if (b.activeResearch && isPlayer) {
        const tr = Math.min(1, b.activeResearch.timer / b.activeResearch.duration);
        ctx.fillStyle = 'rgba(20,17,14,0.85)';
        ctx.fillRect(-32, b.radius + 5, 64, 7);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-31, b.radius + 6, 62 * tr, 5);
      }
    }

    ctx.restore();
  }

  private drawCastle(ctx: CanvasRenderingContext2D, b: Building, isSelected: boolean, time: number, playerColor = COLORS.player): void {
    const isPlayer = b.faction === 'player';
    const bannerColor = isPlayer ? playerColor : COLORS.enemy;

    ctx.save();
    ctx.translate(b.x, b.y);
    if (isSelected) {
      ctx.strokeStyle = COLORS.select;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 6, b.radius + 14, b.radius * 0.86 + 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(18, 28, 14, 0.38)';
    this.roundRect(ctx, -68, -48, 150, 128, 12);
    ctx.fill();

    ctx.fillStyle = '#8b857a';
    this.roundRect(ctx, -70, -60, 140, 118, 10);
    ctx.fill();
    ctx.strokeStyle = '#575249';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#a69f92';
    this.roundRect(ctx, -56, -46, 112, 90, 6);
    ctx.fill();

    ctx.fillStyle = b.hitFlash > 0 ? '#fca5a5' : '#cbc4b8';
    this.roundRect(ctx, -38, -42, 76, 66, 6);
    ctx.fill();
    ctx.strokeStyle = '#59534b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = isPlayer ? '#2a4b7c' : '#7f2424';
    ctx.beginPath();
    ctx.moveTo(-42, -10);
    ctx.lineTo(0, -48);
    ctx.lineTo(42, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2b241d';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (const [tx, ty] of [[-64, -54], [64, -54], [-64, 52], [64, 52]]) {
      ctx.fillStyle = b.hitFlash > 0 ? '#fecaca' : '#c0b9ac';
      ctx.beginPath();
      ctx.arc(tx, ty, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#524d45';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = isPlayer ? '#1f4172' : '#7a1f1f';
      ctx.beginPath();
      ctx.arc(tx, ty - 2, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#4e331b';
    ctx.beginPath();
    ctx.roundRect(-16, 24, 32, 34, [14, 14, 0, 0]);
    ctx.fill();

    const wave = Math.sin(time * 4 + b.bannerPhase) * 4;
    ctx.strokeStyle = '#3b2e1e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(0, -88);
    ctx.stroke();
    ctx.fillStyle = bannerColor;
    ctx.beginPath();
    ctx.moveTo(1, -86);
    ctx.quadraticCurveTo(18, -82 + wave, 34, -79 + wave * 0.6);
    ctx.lineTo(28, -70 + wave * 0.4);
    ctx.lineTo(34, -62 + wave * 0.8);
    ctx.quadraticCurveTo(16, -64 + wave * 0.5, 1, -62);
    ctx.closePath();
    ctx.fill();

    const hpRatio = Math.max(0, b.hp / b.maxHp);
    ctx.fillStyle = 'rgba(20, 17, 14, 0.82)';
    this.roundRect(ctx, -56, -109, 112, 16, 4);
    ctx.fill();
    ctx.fillStyle = isPlayer ? '#3b82f6' : '#ef4444';
    this.roundRect(ctx, -53, -106, 106 * hpRatio, 10, 2.5);
    ctx.fill();
    ctx.fillStyle = '#f5efe4';
    ctx.font = '700 11px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(isPlayer ? 'Ana Kalen' : 'Düşman Kalesi', 0, -113);

    if (isPlayer && b.trainQueue.length > 0) {
      const cur = b.trainQueue[0];
      const tr = Math.min(1, cur.timer / cur.duration);
      ctx.fillStyle = 'rgba(20, 17, 14, 0.86)';
      this.roundRect(ctx, -46, 66, 92, 10, 3);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      this.roundRect(ctx, -44, 68, 88 * tr, 6, 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawWindmill(ctx: CanvasRenderingContext2D, b: Building, isSelected: boolean, time: number, playerColor = COLORS.player): void {
    const isLv2 = b.level === 2;
    ctx.save();
    ctx.translate(b.x, b.y);
    if (isSelected) {
      ctx.strokeStyle = COLORS.select;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(0, 4, b.radius + 10, b.radius * 0.82 + 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (b.isUnderConstruction) {
      ctx.fillStyle = '#8b8376';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8b5e34';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-22, -20);
      ctx.lineTo(22, 20);
      ctx.moveTo(22, -20);
      ctx.lineTo(-22, 20);
      ctx.stroke();
      this.drawWorkProgressOverlay(ctx, b, 'İnşa Ediliyor');
      ctx.restore();
      return;
    }

    ctx.fillStyle = 'rgba(20, 28, 14, 0.36)';
    ctx.beginPath();
    ctx.ellipse(10, 12, isLv2 ? 34 : 29, isLv2 ? 24 : 20, 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isLv2 ? '#e3dccf' : '#d2cabd';
    ctx.beginPath();
    ctx.arc(0, 0, isLv2 ? 29 : 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isLv2 ? '#a17c32' : '#5e564a';
    ctx.lineWidth = isLv2 ? 3.2 : 2.5;
    ctx.stroke();

    if (isLv2) {
      ctx.fillStyle = `rgba(253, 224, 71, ${0.78 + Math.sin(time * 4) * 0.14})`;
      ctx.beginPath();
      ctx.arc(0, 12, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = isLv2 ? '#9a3412' : '#6b472a';
    ctx.beginPath();
    ctx.arc(0, -3, isLv2 ? 22 : 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.faction === 'player' ? playerColor : COLORS.enemy;
    ctx.beginPath();
    ctx.arc(0, -3, isLv2 ? 7 : 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, -3);
    ctx.rotate(b.sailAngle);
    const bladeLen = isLv2 ? 46 : 38;
    const bladeW = isLv2 ? 12 : 10;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.fillStyle = isLv2 ? '#fef3c7' : '#efe7d3';
      ctx.strokeStyle = isLv2 ? '#d97706' : '#78502c';
      ctx.lineWidth = isLv2 ? 1.8 : 1.2;
      ctx.fillRect(8, -bladeW / 2 - 2, bladeLen - 8, bladeW);
      ctx.strokeRect(8, -bladeW / 2 - 2, bladeLen - 8, bladeW);
      ctx.strokeStyle = '#4e3116';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(bladeLen + 2, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = isLv2 ? '#f59e0b' : '#4a3219';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (b.isUpgrading) {
      this.drawWorkProgressOverlay(ctx, b, 'Sv.2 Yükseltiliyor');
    } else {
      ctx.fillStyle = isLv2 ? 'rgba(120, 53, 15, 0.88)' : 'rgba(24, 21, 18, 0.78)';
      this.roundRect(ctx, -39, -52, 78, 17, 5);
      ctx.fill();
      ctx.fillStyle = isLv2 ? '#fde68a' : '#f5efe4';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`Sv.${b.level} · +${b.incomePerMin}/dk`, 0, -43.5);
    }
    ctx.restore();
  }

  private drawWorkProgressOverlay(ctx: CanvasRenderingContext2D, b: Building, label: string): void {
    const pct = Math.round(b.buildProgress * 100);
    ctx.fillStyle = 'rgba(20, 17, 14, 0.88)';
    this.roundRect(ctx, -40, -b.radius - 18, 80, 11, 4);
    ctx.fill();
    ctx.fillStyle = b.assignedBuildersCount > 0 ? '#34d399' : '#f59e0b';
    this.roundRect(ctx, -38, -b.radius - 16, 76 * Math.min(1, b.buildProgress), 7, 2.5);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.font = '700 9.5px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const sub =
      b.assignedBuildersCount > 0
        ? `${b.assignedBuildersCount}x · %${pct}`
        : `${label} · Bekliyor`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(18, 15, 12, 0.85)';
    ctx.strokeText(sub, 0, -b.radius - 21);
    ctx.fillText(sub, 0, -b.radius - 21);
  }

  private drawUnit(ctx: CanvasRenderingContext2D, u: Unit, time: number, playerColor = COLORS.player, holdZActive = false): void {
    const isPlayer = u.faction === 'player';
    const teamColor = u.isGuard ? '#d97706' : isPlayer ? playerColor : COLORS.enemy;

    ctx.save();
    ctx.translate(u.x, u.y);

    if (holdZActive && isPlayer && !u.isGuard) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, u.radius + 9 + Math.sin(time * 7) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (u.selected) {
      ctx.strokeStyle = COLORS.select;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 4, u.radius + 5, u.radius * 0.72 + 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rampage glow aura
    if (u.rampageTimer > 0) {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.8)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, u.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // King gleaming +50% buff aura ring
    if (u.type === 'king') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 195, 0, Math.PI * 2);
      ctx.fillStyle = u.selected ? 'rgba(251, 191, 36, 0.08)' : 'rgba(251, 191, 36, 0.03)';
      ctx.fill();
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -time * 16;
      ctx.strokeStyle = u.selected ? 'rgba(251, 191, 36, 0.7)' : 'rgba(251, 191, 36, 0.28)';
      ctx.lineWidth = u.selected ? 2 : 1.2;
      ctx.stroke();
      ctx.restore();
    }

    // Stealth translucency for sneaky Rogue!
    if (u.type === 'rogue' && u.carryingGold === 0) {
      ctx.globalAlpha = 0.52;
    }

    // Subtle King buff dot glow on boosted allies
    if (u.kingBuffTimer > 0 && u.type !== 'king') {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 4, u.radius + 2.5, u.radius * 0.7 + 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Flying balloon shadow below
    if (u.isFlying) {
      ctx.fillStyle = 'rgba(10, 20, 10, 0.25)';
      ctx.beginPath();
      ctx.ellipse(10, 26, 16, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(0, -14 + Math.sin(time * 2.4 + u.walkPhase) * 3);
      ctx.fillStyle = isPlayer ? '#3b82f6' : '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.fillStyle = '#78502c';
      ctx.fillRect(-5, 13, 10, 6);
    } else if (u.isNaval) {
      if (u.type === 'fishing_boat' && u.isFishing) {
        // Pulsing cyan fishing ripple ring
        ctx.strokeStyle = `rgba(125, 211, 252, ${0.45 + Math.sin(time * 4) * 0.25})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, u.radius + 9 + Math.sin(time * 3) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.rotate(u.facing);
      const hullColor = u.type === 'battleship' ? '#3f2e21' : u.type === 'siege_ferry' ? '#5c4028' : '#6b4226';
      ctx.fillStyle = hullColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, u.radius + 5, u.radius * 0.64, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#26170c';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      if (u.type === 'battleship') {
        // Heavy dreadnought broadside cannons
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-10, -u.radius * 0.72, 20, 4);
        ctx.fillRect(-10, u.radius * 0.72 - 4, 20, 4);
      } else if (u.type === 'siege_ferry') {
        // Flat timber siege loading ramp
        ctx.fillStyle = '#a16207';
        ctx.fillRect(-u.radius * 0.55, -u.radius * 0.42, u.radius * 1.2, u.radius * 0.84);
      }
      // Sail
      if (u.type !== 'siege_ferry') {
        ctx.fillStyle = isPlayer ? '#eff6ff' : '#fee2e2';
        ctx.beginPath();
        ctx.moveTo(0, -u.radius * 0.58);
        ctx.quadraticCurveTo(u.type === 'battleship' ? 12 : 9, 0, 0, u.radius * 0.58);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = teamColor;
      ctx.fillRect(-3, -3, 6, 6);
    } else if (
      u.type === 'catapult' ||
      u.type === 'trebuchet' ||
      u.type === 'ballista' ||
      u.type === 'war_wagon' ||
      u.type === 'battering_ram'
    ) {
      ctx.rotate(u.facing);
      ctx.fillStyle = u.type === 'battering_ram' ? '#573b21' : '#6e4724';
      this.roundRect(ctx, -u.radius, -u.radius * 0.68, u.radius * 2, u.radius * 1.36, 4);
      ctx.fill();
      ctx.strokeStyle = '#2d1c0c';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (u.type === 'war_wagon') {
        // Armored covered roof wagon
        ctx.fillStyle = teamColor;
        this.roundRect(ctx, -u.radius * 0.76, -u.radius * 0.52, u.radius * 1.52, u.radius * 1.04, 4);
        ctx.fill();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (u.type === 'battering_ram') {
        // Heavy iron-tipped ram beam protruding front
        ctx.fillStyle = '#334155';
        ctx.fillRect(-u.radius * 0.6, -4, u.radius * 1.9, 8);
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(u.radius * 1.25, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (u.type === 'ballista') {
        // Wide torsion bow arms
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(4, -u.radius * 0.9);
        ctx.quadraticCurveTo(14, 0, 4, u.radius * 0.9);
        ctx.stroke();
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(-u.radius * 0.5, -2, u.radius * 1.4, 4);
      } else if (u.type === 'trebuchet') {
        // Tall A-frame counterweight arm
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(-u.radius * 0.7, -3.5, u.radius * 1.65, 7);
        ctx.fillStyle = '#475569';
        ctx.fillRect(-u.radius * 0.85, -7, 8, 14);
      } else {
        // Catapult boulder arm
        ctx.fillStyle = '#d97706';
        ctx.fillRect(-u.radius * 0.5, -3, u.radius * 1.25, 6);
        ctx.fillStyle = '#9ca3af';
        ctx.beginPath();
        ctx.arc(-u.radius * 0.45, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (u.isHorse) {
      ctx.rotate(u.facing);
      // Distinct coat colors: basic chestnut, fast palomino, strong dark warhorse
      ctx.fillStyle = u.type === 'horse_strong' ? '#3d2817' : u.type === 'horse_fast' ? '#d4a373' : '#8b5e34';
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2d1c0c';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Show saddle when empty, vivid rider token when mounted!
      if (u.garrisonedIds.length > 0) {
        ctx.fillStyle = teamColor;
        ctx.beginPath();
        ctx.arc(-1, 0, 6.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f2c9a0';
        ctx.beginPath();
        ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(-5, -4, 8, 8);
      }
    } else {
      const bob = u.state === 'moving' ? Math.abs(Math.sin(u.walkPhase)) * 2.8 : 0;
      ctx.translate(0, -bob);
      ctx.rotate(u.facing);
      ctx.fillStyle =
        u.type === 'king'
          ? '#7c2d12'
          : u.type === 'rogue'
            ? '#334155'
            : u.type === 'shieldman'
              ? '#475569'
              : teamColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, u.type === 'king' ? 11 : 9, u.type === 'king' ? 12.5 : 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = u.type === 'king' ? '#fbbf24' : '#1e1b18';
      ctx.lineWidth = u.type === 'king' ? 2 : 1.5;
      ctx.stroke();

      // Tool / weapon silhouette
      if (u.type === 'king') {
        // Golden royal crown + staff
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (u.type === 'builder' || u.type === 'repairer') {
        ctx.strokeStyle = '#5c3a1e';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(4, 7);
        ctx.lineTo(13, 4);
        ctx.stroke();
        ctx.fillStyle = u.type === 'repairer' ? '#fbbf24' : '#d1d5db';
        ctx.fillRect(11, 0, 4, 8);
      } else if (u.type === 'archer' || u.type === 'longbowman' || u.type === 'crossbowman') {
        ctx.strokeStyle = '#8b5e34';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(8, 0, u.type === 'longbowman' ? 9 : 7, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
      } else if (u.type === 'spearman') {
        // Long anti-cavalry spear
        ctx.strokeStyle = '#78502c';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-4, 6);
        ctx.lineTo(22, 6);
        ctx.stroke();
        ctx.fillStyle = '#e5e7eb';
        ctx.beginPath();
        ctx.moveTo(22, 3);
        ctx.lineTo(27, 6);
        ctx.lineTo(22, 9);
        ctx.closePath();
        ctx.fill();
      } else if (u.type === 'shieldman') {
        // Large curved iron tower shield in front
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(7, -10, 6, 20, 3);
        ctx.fill();
        ctx.stroke();
      } else if (u.type === 'rogue') {
        // Gold loot sack when carrying stolen coins!
        if (u.carryingGold > 0) {
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(-6, -4, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      } else if (u.type === 'wizard') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(10, 4, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (u.type === 'medic') {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(6, -1.5, 8, 3);
        ctx.fillRect(8.5, -4, 3, 8);
      } else {
        ctx.strokeStyle = '#e5e7eb';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(5, 6);
        ctx.lineTo(15, 2);
        ctx.stroke();
      }

      if (u.type !== 'king') {
        ctx.fillStyle = u.type === 'rogue' ? '#1e293b' : '#f2c9a0';
        ctx.beginPath();
        ctx.arc(1, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    ctx.globalAlpha = 1;

    // Unit status & HP bar (when damaged or burning/stunned)
    if (u.hp < u.maxHp || u.burnTimer > 0 || u.stunTimer > 0) {
      const r = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(u.x - 12, u.y - u.radius - 10, 24, 3.5);
      ctx.fillStyle = u.burnTimer > 0 ? '#f97316' : u.faction === 'player' ? '#4ade80' : '#ef4444';
      ctx.fillRect(u.x - 12, u.y - u.radius - 10, 24 * r, 3.5);
    }

    // Compact garrison passenger badge (e.g. 2/4, 1/1, 6/12)
    if (u.garrisonCap > 0 && (u.garrisonedIds.length > 0 || u.selected)) {
      const label = `${u.garrisonedIds.length}/${u.garrisonCap}`;
      const badgeY = u.isFlying ? u.y - u.radius - 28 : u.y - u.radius - 18;
      ctx.fillStyle = u.garrisonedIds.length > 0 ? 'rgba(15, 23, 42, 0.9)' : 'rgba(20, 17, 14, 0.72)';
      this.roundRect(ctx, u.x - 15, badgeY - 7, 30, 14, 4);
      ctx.fill();
      ctx.strokeStyle = u.garrisonedIds.length > 0 ? '#fbbf24' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = u.garrisonedIds.length > 0 ? '#fde68a' : '#cbd5e1';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, u.x, badgeY);
    }
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile): void {
    const arc = Math.sin(p.progress * Math.PI) * p.arcHeight;
    const x = p.x;
    const y = p.y - arc;
    ctx.save();
    if (p.kind === 'boulder' || p.kind === 'cannonball') {
      ctx.fillStyle = p.kind === 'boulder' ? '#78716c' : '#1f2937';
      ctx.beginPath();
      ctx.arc(x, y, p.kind === 'boulder' ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'orb') {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const ang = Math.atan2(p.targetY - p.startY, p.targetX - p.startX);
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.strokeStyle = p.isFire ? '#fb923c' : '#f8fafc';
      ctx.lineWidth = p.isFire ? 2.8 : 2;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(7, 0);
      ctx.stroke();
      if (p.isFire) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(6, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawSpellEffect(ctx: CanvasRenderingContext2D, ef: SpellEffect): void {
    const alpha = Math.max(0, ef.life / ef.maxLife);
    const s = SPELL_DEFS[ef.spellId];
    ctx.save();
    ctx.globalAlpha = alpha * 0.72;
    ctx.fillStyle = `${s.color}33`;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ef.x, ef.y, ef.radius * (1.05 - alpha * 0.2), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawTree(ctx: CanvasRenderingContext2D, t: GeneratedMap['trees'][number], time: number, isSnow = false): void {
    const sway = Math.sin(time * 1.1 + t.swayOffset) * 2;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.fillStyle = 'rgba(20, 32, 14, 0.3)';
    ctx.beginPath();
    ctx.ellipse(8, 10, t.r * 1.02, t.r * 0.74, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3d23';
    ctx.fillRect(-3, -2, 6, 10);
    ctx.translate(sway, -4);
    ctx.fillStyle = isSnow ? '#1e3a2f' : t.kind === 'pine' ? '#264d2c' : '#35682a';
    ctx.beginPath();
    ctx.arc(0, 0, t.r * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isSnow ? '#e2e8f0' : t.kind === 'pine' ? '#3d7844' : '#57943b';
    ctx.beginPath();
    ctx.arc(-t.r * 0.22, -t.r * 0.22, t.r * 0.66, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPlacementPreview(
    ctx: CanvasRenderingContext2D,
    preview: PlacementPreview,
    buildings: Building[],
    units: Unit[],
    time: number
  ): void {
    const def = BUILDING_DEFS[preview.buildingType];
    const color =
      preview.reason === 'ok'
        ? COLORS.valid
        : preview.reason === 'no_builder' || preview.reason === 'no_gold' || preview.reason === 'no_cap'
          ? COLORS.warn
          : COLORS.invalid;

    ctx.save();

    // Dashed preview lines to towers that will auto-link with a wall!
    if (preview.buildingType === 'tower' && preview.linkingTowerIds.length > 0) {
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.9)';
      ctx.lineWidth = 4;
      for (const tid of preview.linkingTowerIds) {
        const t = buildings.find((b) => b.id === tid);
        if (!t) continue;
        ctx.beginPath();
        ctx.moveTo(preview.x, preview.y);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    if (preview.reason === 'no_builder') {
      let best: Unit | null = null;
      let bestD = Infinity;
      for (const u of units) {
        if (u.faction !== 'player' || u.type !== 'builder') continue;
        const d = Math.hypot(u.x - preview.x, u.y - preview.y);
        if (d < bestD) {
          bestD = d;
          best = u;
        }
      }
      if (best) {
        ctx.setLineDash([7, 7]);
        ctx.lineDashOffset = -time * 24;
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(best.x, best.y);
        ctx.lineTo(preview.x, preview.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    ctx.translate(preview.x, preview.y);
    ctx.fillStyle = `${color}38`;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, def.radius + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const reasonText: Record<PlacementPreview['reason'], string> = {
      ok: `${def.label} Kur · ${def.cost} Altın`,
      no_field: 'Sadece Buğday Tarlasının Üstüne Kurulur',
      need_water: 'Deniz Mayını Sadece Suya Kurulur',
      need_shore: 'Liman Su Kıyısına Kurulur',
      on_water: 'Bu Yapı Suya Kurulamaz',
      occupied: 'Bu Tarlada Zaten Değirmen Var',
      blocked: 'Bu Alan Başka Bir Yapıyla Dolu',
      no_builder: 'İnşaatçı Yakın Değil — Önce Yaklaştır!',
      no_gold: `Yetersiz Altın (${def.cost} Gerekli)`,
      no_cap: `Yetersiz Bina Alanı (${def.capCost} Gerekli)`,
      max_limit: `${def.label} Sınırına Ulaşıldı`,
    };
    const msg = reasonText[preview.reason];
    ctx.font = '700 12px "DM Sans", sans-serif';
    const boxW = ctx.measureText(msg).width + 20;
    ctx.fillStyle = 'rgba(20, 17, 14, 0.92)';
    this.roundRect(ctx, -boxW / 2, -def.radius - 36, boxW, 24, 6);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(msg, 0, -def.radius - 24);
    ctx.restore();
  }

  private roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  renderMinimap(ctx: CanvasRenderingContext2D, width: number, height: number, state: RenderContextState): void {
    const sx = width / WORLD_W;
    const sy = height / WORLD_H;

    if (state.map.isWaterWorld) {
      ctx.fillStyle = '#1f5e7c';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#486e30';
      for (const isl of state.map.landIslands) {
        ctx.save();
        ctx.translate(isl.x * sx, isl.y * sy);
        ctx.rotate(isl.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, isl.rx * sx, isl.ry * sy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      ctx.fillStyle = state.map.biome === 'snow' ? '#cbd5e1' : state.map.biome === 'shroom' ? '#3f5742' : '#486e30';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#2b7394';
      for (const z of state.map.waterZones) {
        ctx.save();
        ctx.translate(z.x * sx, z.y * sy);
        ctx.rotate(z.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, z.rx * sx, z.ry * sy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#486e30';
      for (const isl of state.map.landIslands) {
        ctx.save();
        ctx.translate(isl.x * sx, isl.y * sy);
        ctx.beginPath();
        ctx.ellipse(0, 0, isl.rx * sx, isl.ry * sy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    for (const fs of state.map.fishingSpots) {
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(fs.x * sx, fs.y * sy, 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const f of state.map.wheatFields) {
      ctx.fillStyle = f.buildingId ? '#b45309' : '#eab308';
      ctx.fillRect((f.x - f.w / 2) * sx, (f.y - f.h / 2) * sy, f.w * sx, f.h * sy);
    }

    for (const wall of state.wallLinks) {
      ctx.strokeStyle = wall.faction === 'player' ? '#93c5fd' : '#fca5a5';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wall.x1 * sx, wall.y1 * sy);
      ctx.lineTo(wall.x2 * sx, wall.y2 * sy);
      ctx.stroke();
    }

    for (const b of state.buildings) {
      ctx.fillStyle = b.faction === 'player' ? state.playerColor : '#ef4444';
      const s = b.type === 'castle' ? 9 : 4.5;
      ctx.fillRect(b.x * sx - s / 2, b.y * sy - s / 2, s, s);
    }

    for (const u of state.units) {
      ctx.fillStyle = u.selected ? '#34d399' : u.faction === 'player' ? '#93c5fd' : '#fca5a5';
      ctx.fillRect(u.x * sx - 1.5, u.y * sy - 1.5, 3, 3);
    }

    const { camera } = state;
    const viewW = camera.viewportW / camera.zoom;
    const viewH = camera.viewportH / camera.zoom;
    ctx.strokeStyle = '#f5efe4';
    ctx.lineWidth = 1.3;
    ctx.strokeRect((camera.x - viewW / 2) * sx, (camera.y - viewH / 2) * sy, viewW * sx, viewH * sy);
  }
}

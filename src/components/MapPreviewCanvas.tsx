import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { WORLD_H, WORLD_W } from '../game/constants';
import { type GeneratedMap, generateMedievalMap } from '../game/mapGen';
import type { MapBiome, MapId } from '../game/types';

const mapCache = new Map<MapId, GeneratedMap>();

function getCachedMap(mapId: MapId): GeneratedMap {
  let m = mapCache.get(mapId);
  if (!m) {
    m = generateMedievalMap(mapId, 1453);
    mapCache.set(mapId, m);
  }
  return m;
}

const BIOME_COLORS: Record<
  MapBiome,
  {
    waterDeep: string;
    waterShallow: string;
    sand: string;
    land: string;
    elev: string;
    cliff: string;
    tree: string[];
    road: string;
  }
> = {
  shroom: {
    waterDeep: '#184b66',
    waterShallow: '#2d7c99',
    sand: '#968f70',
    land: '#44683b',
    elev: '#557844',
    cliff: '#383029',
    tree: ['#9b4d6a', '#7c4f7a', '#b56343'],
    road: '#b39f7e',
  },
  woodland: {
    waterDeep: '#1c4d66',
    waterShallow: '#317c94',
    sand: '#9b8d69',
    land: '#3f6b32',
    elev: '#588240',
    cliff: '#5b5247',
    tree: ['#24572a', '#316b2c', '#3c7a33'],
    road: '#a89270',
  },
  isles: {
    waterDeep: '#144c6b',
    waterShallow: '#2680a1',
    sand: '#cbb887',
    land: '#48823c',
    elev: '#5b9448',
    cliff: '#6b604e',
    tree: ['#36702d', '#4c8a35', '#2c5f24'],
    road: '#bfa77e',
  },
  snow: {
    waterDeep: '#1f445c',
    waterShallow: '#3c6f8a',
    sand: '#9aaab5',
    land: '#d2dde6',
    elev: '#e8eff5',
    cliff: '#5f6b75',
    tree: ['#355f4f', '#284a3d', '#94b1c4'],
    road: '#948b7e',
  },
  meadow: {
    waterDeep: '#164e6b',
    waterShallow: '#2a84a6',
    sand: '#c9b785',
    land: '#4e8537',
    elev: '#629944',
    cliff: '#635847',
    tree: ['#39702b', '#4d8a35', '#316124'],
    road: '#bfa87f',
  },
};

interface MapPreviewCanvasProps {
  mapId: MapId;
  interactive?: boolean;
  className?: string;
}

export function MapPreviewCanvas({ mapId, interactive = false, className = '' }: MapPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const map = useMemo(() => getCachedMap(mapId), [mapId]);
  const [view, setView] = useState({ yaw: -0.22, pitch: 0.72, zoom: 1.0 });
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 320;
    const h = canvas.clientHeight || 180;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pal = BIOME_COLORS[map.biome];
    const yaw = interactive ? view.yaw : 0;
    const tilt = interactive ? view.pitch : 1.0;
    const zoom = interactive ? view.zoom : 1.0;

    // Background ocean depth gradient or muted parchment-framed landmass
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.05, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    if (map.isWaterWorld) {
      bgGrad.addColorStop(0, '#2c809e');
      bgGrad.addColorStop(0.55, pal.waterShallow);
      bgGrad.addColorStop(1, pal.waterDeep);
    } else {
      bgGrad.addColorStop(0, pal.land);
      bgGrad.addColorStop(1, '#232e1e');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle cartographic lat/long grid lines
    ctx.strokeStyle = map.isWaterWorld ? 'rgba(218, 240, 250, 0.08)' : 'rgba(245, 232, 200, 0.06)';
    ctx.lineWidth = 0.75;
    const gridStep = interactive ? 44 : 34;
    ctx.beginPath();
    for (let gx = gridStep; gx < w; gx += gridStep) {
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
    }
    for (let gy = gridStep; gy < h; gy += gridStep) {
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
    }
    ctx.stroke();

    const scaleBase = Math.min((w * 0.92) / WORLD_W, (h * 0.92) / WORLD_H) * zoom;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    const proj = (wx: number, wy: number, wz = 0) => {
      const dx = wx - WORLD_W / 2;
      const dy = wy - WORLD_H / 2;
      const rx = dx * cosY - dy * sinY;
      const ry = dx * sinY + dy * cosY;
      return {
        x: w * 0.5 + rx * scaleBase,
        y: h * 0.5 + ry * scaleBase * tilt - wz * scaleBase * 1.15 * (1.15 - tilt * 0.45),
      };
    };

    const drawEllipseWorld = (
      x: number,
      y: number,
      rx: number,
      ry: number,
      angle: number,
      z: number,
      fill: string,
      stroke?: string,
      lineW = 1
    ) => {
      const steps = 32;
      ctx.beginPath();
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const lx = Math.cos(t) * rx;
        const ly = Math.sin(t) * ry;
        const px = x + lx * ca - ly * sa;
        const py = y + lx * sa + ly * ca;
        const p = proj(px, py, z);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineW;
        ctx.stroke();
      }
    };

    // World bounds landmass frame on land maps
    if (!map.isWaterWorld) {
      const c1 = proj(0, 0, 0);
      const c2 = proj(WORLD_W, 0, 0);
      const c3 = proj(WORLD_W, WORLD_H, 0);
      const c4 = proj(0, WORLD_H, 0);
      ctx.beginPath();
      ctx.moveTo(c1.x, c1.y);
      ctx.lineTo(c2.x, c2.y);
      ctx.lineTo(c3.x, c3.y);
      ctx.lineTo(c4.x, c4.y);
      ctx.closePath();
      ctx.fillStyle = pal.land;
      ctx.fill();
      ctx.strokeStyle = 'rgba(204, 174, 118, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Subtle sunlit hillshade contour rings across land maps
      drawEllipseWorld(WORLD_W * 0.25, WORLD_H * 0.28, 420, 260, 0.2, 0, 'rgba(255,244,210,0.045)');
      drawEllipseWorld(WORLD_W * 0.72, WORLD_H * 0.72, 460, 280, -0.25, 0, 'rgba(18,28,14,0.08)');
    }

    // Water zones (lakes with sandy shores, shallow shelves & foam rings)
    if (!map.isWaterWorld) {
      for (const wz of map.waterZones) {
        drawEllipseWorld(wz.x, wz.y, wz.rx + 28, wz.ry + 28, wz.angle, 0, 'rgba(42, 34, 24, 0.25)');
        drawEllipseWorld(wz.x, wz.y, wz.rx + 18, wz.ry + 18, wz.angle, 0, pal.sand);
        drawEllipseWorld(wz.x, wz.y, wz.rx, wz.ry, wz.angle, -2, pal.waterShallow, 'rgba(220,245,252,0.4)', 1);
        drawEllipseWorld(wz.x, wz.y, wz.rx * 0.72, wz.ry * 0.72, wz.angle, -3, pal.waterDeep);
      }
    }

    // Land islands (water worlds + tiny lake islands)
    for (const isl of map.landIslands) {
      drawEllipseWorld(isl.x, isl.y, isl.rx + 42, isl.ry + 42, isl.angle, -4, 'rgba(84, 184, 208, 0.22)');
      drawEllipseWorld(isl.x, isl.y, isl.rx + 20, isl.ry + 20, isl.angle, -3, 'rgba(228, 246, 250, 0.3)', 'rgba(235, 250, 255, 0.45)', 0.9);
      drawEllipseWorld(isl.x, isl.y, isl.rx + 12, isl.ry + 12, isl.angle, -2, pal.cliff);
      drawEllipseWorld(isl.x, isl.y, isl.rx + 5, isl.ry + 5, isl.angle, 4, pal.sand);
      drawEllipseWorld(isl.x, isl.y, isl.rx - 9, isl.ry - 9, isl.angle, 12, pal.land, 'rgba(255,244,210,0.12)', 0.8);
      drawEllipseWorld(isl.x - 10, isl.y - 10, Math.max(12, isl.rx * 0.56), Math.max(10, isl.ry * 0.56), isl.angle, 18, pal.elev);
    }

    // Elevated plateaus (Woodlands / Winter) with stepped contour shadows
    for (const el of map.elevations) {
      drawEllipseWorld(el.x + 12, el.y + 18, el.rx + 24, el.ry + 24, el.angle, 2, 'rgba(0,0,0,0.28)');
      drawEllipseWorld(el.x, el.y, el.rx + 15, el.ry + 15, el.angle, 8, pal.cliff);
      drawEllipseWorld(el.x, el.y, el.rx, el.ry, el.angle, 46, pal.elev, 'rgba(255,248,225,0.28)', 1.1);
      drawEllipseWorld(el.x, el.y, el.rx * 0.72, el.ry * 0.72, el.angle, 52, '', 'rgba(40,34,26,0.16)', 0.8);
    }

    // Dual-pass packed-earth roads (edged border + warm core)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const rp of map.roadPaths) {
      if (rp.length < 2) continue;
      ctx.beginPath();
      rp.forEach((pt, idx) => {
        const p = proj(pt.x, pt.y, 16);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = 'rgba(54, 40, 24, 0.55)';
      ctx.lineWidth = Math.max(2.6, 36 * scaleBase);
      ctx.stroke();
      ctx.strokeStyle = pal.road;
      ctx.lineWidth = Math.max(1.6, 22 * scaleBase);
      ctx.stroke();
    }

    // Overpass Bridges
    for (const br of map.bridges) {
      const a = proj(br.x1, br.y1, 56);
      const b = proj(br.x2, br.y2, 56);
      ctx.strokeStyle = 'rgba(0,0,0,0.38)';
      ctx.lineWidth = Math.max(6.5, br.width * scaleBase * 1.32);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 2);
      ctx.lineTo(b.x, b.y + 2);
      ctx.stroke();
      ctx.strokeStyle = '#523b24';
      ctx.lineWidth = Math.max(5, br.width * scaleBase * 1.12);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = '#c49a68';
      ctx.lineWidth = Math.max(2.8, br.width * scaleBase * 0.72);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Wheat farms with furrowed crop rows
    for (const f of map.wheatFields) {
      const p = proj(f.x, f.y, 18);
      const fw = Math.max(4.4, 52 * scaleBase);
      const fh = fw * 0.72 * tilt;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(yaw + f.angle);
      ctx.fillStyle = '#6f4e22';
      ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
      ctx.fillStyle = '#d9ae38';
      ctx.fillRect(-fw / 2 + 0.8, -fh / 2 + 0.8, fw - 1.6, fh - 1.6);
      ctx.strokeStyle = 'rgba(110, 74, 24, 0.5)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(-fw / 2 + 1, 0);
      ctx.lineTo(fw / 2 - 1, 0);
      ctx.stroke();
      ctx.strokeStyle = '#563c18';
      ctx.lineWidth = 0.75;
      ctx.strokeRect(-fw / 2, -fh / 2, fw, fh);
      ctx.restore();
    }

    // Fishing spots
    for (const fs of map.fishingSpots) {
      const p = proj(fs.x, fs.y, 0);
      const r = Math.max(4.2, fs.radius * scaleBase);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * tilt, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.2)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 235, 255, 0.82)';
      ctx.lineWidth = interactive ? 1.5 : 1.1;
      ctx.stroke();
    }

    // Shadowed trees / mushroom canopies
    const step = interactive ? 1 : 2;
    for (let i = 0; i < map.trees.length; i += step) {
      const tr = map.trees[i];
      const p = proj(tr.x, tr.y, 24);
      const r = Math.max(1.8, tr.r * scaleBase * 1.0);
      ctx.fillStyle = 'rgba(10, 12, 8, 0.28)';
      ctx.beginPath();
      ctx.arc(p.x + r * 0.28, p.y + r * 0.34, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.tree[i % pal.tree.length];
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,244,214,0.16)';
      ctx.beginPath();
      ctx.arc(p.x - r * 0.24, p.y - r * 0.24, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Castles (detailed keep silhouette w/ roof & team ring)
    map.allCastleSlots.forEach((slot, idx) => {
      const isPlayer = Math.hypot(slot.x - map.playerCastlePos.x, slot.y - map.playerCastlePos.y) < 30;
      const isMainEnemy = Math.hypot(slot.x - map.enemyCastlePos.x, slot.y - map.enemyCastlePos.y) < 30;
      const p = proj(slot.x, slot.y, 48);
      const sz = interactive ? Math.max(7.2, 68 * scaleBase) : Math.max(5.2, 56 * scaleBase);
      const roofHex = isPlayer ? '#2563eb' : isMainEnemy ? '#c0392b' : '#b7791f';

      // ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(p.x + 1, p.y + sz * 0.48, sz * 0.95, sz * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();

      // outer stone keep box
      ctx.fillStyle = '#c6bba8';
      ctx.fillRect(p.x - sz * 0.58, p.y - sz * 0.48, sz * 1.16, sz * 0.96);
      ctx.strokeStyle = '#33291e';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x - sz * 0.58, p.y - sz * 0.48, sz * 1.16, sz * 0.96);

      // pitched colored keep roof
      ctx.fillStyle = roofHex;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - sz * 0.88);
      ctx.lineTo(p.x + sz * 0.68, p.y - sz * 0.28);
      ctx.lineTo(p.x - sz * 0.68, p.y - sz * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f5ecd9';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      if (interactive) {
        ctx.fillStyle = '#fff9ec';
        ctx.font = '700 8.5px "DM Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isPlayer ? 'SEN' : isMainEnemy ? 'D' : String(idx + 1), p.x, p.y + sz * 0.08);
      }
    });

    // Subtle handcrafted compass rose on interactive preview
    if (interactive && w > 220) {
      const cx = w - 26;
      const cy = 26;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(yaw * 0.5);
      ctx.strokeStyle = 'rgba(218, 188, 126, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#d9b56c';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(3, 0);
      ctx.lineTo(0, -2);
      ctx.lineTo(-3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(240, 224, 184, 0.78)';
      ctx.font = '700 7px "Cinzel", serif';
      ctx.textAlign = 'center';
      ctx.fillText('K', 0, -14);
      ctx.restore();
    }

    // Warm antique border vignette
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(10,8,5,0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(196, 160, 96, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }, [map, interactive, view]);

  if (!interactive) {
    return <canvas ref={canvasRef} className={`block h-full w-full ${className}`} />;
  }

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      onMouseDown={(e) => {
        dragRef.current = { active: true, x: e.clientX, y: e.clientY };
      }}
      onMouseMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.x;
        const dy = e.clientY - dragRef.current.y;
        dragRef.current = { active: true, x: e.clientX, y: e.clientY };
        setView((prev) => ({
          ...prev,
          yaw: prev.yaw + dx * 0.009,
          pitch: Math.max(0.45, Math.min(1.0, prev.pitch + dy * 0.004)),
        }));
      }}
      onMouseUp={() => {
        dragRef.current.active = false;
      }}
      onMouseLeave={() => {
        dragRef.current.active = false;
      }}
      onWheel={(e) => {
        e.preventDefault();
        setView((prev) => ({
          ...prev,
          zoom: Math.max(0.75, Math.min(1.85, prev.zoom * (e.deltaY < 0 ? 1.1 : 0.91))),
        }));
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute bottom-2 left-2 flex flex-wrap items-center gap-2 rounded-md bg-black/65 px-2 py-1 text-[10px] font-medium text-[#e7dcc8]">
        <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-xs bg-blue-500" /> Sen</span>
        <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-xs bg-red-500" /> Düşman</span>
        <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-xs bg-amber-400" /> Tarla</span>
        <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-sky-300" /> Balık</span>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setView({ yaw: -0.22, pitch: 0.72, zoom: 1.0 });
        }}
        title="Önizleme açısını sıfırla"
        className="absolute right-2 bottom-2 flex items-center gap-1 rounded-md border border-[#b69254]/40 bg-black/70 px-2 py-1 text-[10px] font-semibold text-[#f5efe4] hover:border-amber-400 cursor-pointer"
      >
        <RotateCcw className="h-3 w-3" /> Sıfırla
      </button>
    </div>
  );
}

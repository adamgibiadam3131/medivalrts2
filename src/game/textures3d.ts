import * as THREE from 'three';
import type { MapBiome } from './types';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface ProceduralTexturePack {
  grass: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  roofRed: THREE.CanvasTexture;
  roofBlue: THREE.CanvasTexture;
  roofSlate: THREE.CanvasTexture;
  roofBump: THREE.CanvasTexture;
  wheat: THREE.CanvasTexture;
  wheatBump: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  dirtBump: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  dispose: () => void;
}

function makeTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function createGrassCanvas(biome: MapBiome): HTMLCanvasElement {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const r = seededRand(biome.length * 919 + 137);

  const drawWrapped = (x: number, y: number, draw: (ox: number, oy: number) => void) => {
    for (const dx of [-S, 0, S]) {
      for (const dy of [-S, 0, S]) {
        if (x + dx > -110 && x + dx < S + 110 && y + dy > -110 && y + dy < S + 110) {
          draw(x + dx, y + dy);
        }
      }
    }
  };

  if (biome === 'snow') {
    ctx.fillStyle = '#dde7f0';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 120; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 24 + r() * 68;
      const isLight = r() > 0.48;
      drawWrapped(x, y, (ox, oy) => {
        const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, rad);
        g.addColorStop(0, isLight ? 'rgba(255,255,255,0.48)' : 'rgba(162,188,214,0.28)');
        g.addColorStop(1, 'rgba(221,231,240,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ox, oy, rad, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    // Crisp crystalline snow sparkle flecks
    for (let i = 0; i < 650; i++) {
      const x = r() * S;
      const y = r() * S;
      ctx.fillStyle = r() > 0.35 ? 'rgba(255,255,255,0.65)' : 'rgba(182,208,232,0.45)';
      ctx.fillRect(x, y, 2, 2);
    }
    return c;
  }

  const base =
    biome === 'shroom' ? '#4f6e3f' : biome === 'woodland' ? '#436b2f' : biome === 'isles' ? '#588738' : '#558336';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);

  // Multi-scale painterly meadow/moss variation
  for (let i = 0; i < 150; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 28 + r() * 76;
    const mode = r();
    const col =
      mode > 0.58
        ? biome === 'shroom'
          ? 'rgba(116, 140, 82, 0.24)'
          : 'rgba(132, 174, 72, 0.22)'
        : mode > 0.22
          ? 'rgba(34, 62, 24, 0.22)'
          : 'rgba(112, 102, 54, 0.11)'; // subtle dry meadow warmth
    drawWrapped(x, y, (ox, oy) => {
      const g = ctx.createRadialGradient(ox, oy, 3, ox, oy, rad);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ox, oy, rad, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Clover / soft ground speckle noise
  for (let i = 0; i < 1200; i++) {
    const x = r() * S;
    const y = r() * S;
    ctx.fillStyle = r() > 0.5 ? 'rgba(156, 198, 92, 0.18)' : 'rgba(28, 52, 20, 0.16)';
    ctx.fillRect(x, y, 2.2, 2.2);
  }

  // Clustered hand-drawn grass blades
  for (let i = 0; i < 720; i++) {
    const x = r() * S;
    const y = r() * S;
    const len = 4 + r() * 7;
    const lean = (r() - 0.5) * 4;
    const stroke = r() > 0.42 ? 'rgba(158, 202, 92, 0.30)' : 'rgba(30, 56, 20, 0.26)';
    drawWrapped(x, y, (ox, oy) => {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(ox + lean * 0.4, oy - len * 0.55, ox + lean, oy - len);
      ctx.stroke();
    });
  }

  // Tiny scattered meadow wildflower flecks
  const flowerCol =
    biome === 'shroom' ? ['rgba(232,121,249,0.45)', 'rgba(253,224,71,0.45)'] : ['rgba(254,249,195,0.45)', 'rgba(253,224,71,0.42)'];
  for (let i = 0; i < 65; i++) {
    const x = r() * S;
    const y = r() * S;
    ctx.fillStyle = flowerCol[Math.floor(r() * flowerCol.length)];
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + r() * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function createStonePair(): { color: HTMLCanvasElement; bump: HTMLCanvasElement } {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = S;
  bc.height = S;
  const bctx = bc.getContext('2d')!;

  const r = seededRand(1337);

  // Deep recessed mortar base
  ctx.fillStyle = '#474139';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#282828';
  bctx.fillRect(0, 0, S, S);

  const rows = 8;
  const rowH = S / rows;
  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : 44;
    let x = -offset;
    while (x < S) {
      const w = 64 + Math.floor(r() * 56);
      const tone = 136 + Math.floor((r() - 0.5) * 38);
      const warm = Math.floor((r() - 0.4) * 14);
      const bw = w - 6;
      const bh = rowH - 6;
      const bx = x + 3;
      const by = row * rowH + 3;

      // Stone block body with slight vertical weathering gradient
      const sg = ctx.createLinearGradient(bx, by, bx, by + bh);
      sg.addColorStop(0, `rgb(${tone + 14 + warm}, ${tone + 9}, ${tone - 3})`);
      sg.addColorStop(0.55, `rgb(${tone + 4 + warm}, ${tone}, ${tone - 11})`);
      sg.addColorStop(1, `rgb(${tone - 12 + warm}, ${tone - 15}, ${tone - 22})`);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 5);
      ctx.fill();

      // Bump height block with chamfered bright face
      const bumpTone = 175 + Math.floor((r() - 0.5) * 44);
      bctx.fillStyle = `rgb(${bumpTone},${bumpTone},${bumpTone})`;
      bctx.beginPath();
      bctx.roundRect(bx + 2, by + 2, bw - 4, bh - 4, 5);
      bctx.fill();
      bctx.strokeStyle = 'rgb(110,110,110)';
      bctx.lineWidth = 3;
      bctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);

      // Subtle limestone speckles & pitting
      for (let s = 0; s < 14; s++) {
        const sx = bx + 4 + r() * (bw - 8);
        const sy = by + 4 + r() * (bh - 8);
        ctx.fillStyle = r() > 0.5 ? 'rgba(255,248,232,0.14)' : 'rgba(30,26,20,0.16)';
        ctx.fillRect(sx, sy, 2 + r() * 4, 2 + r() * 3);
        bctx.fillStyle = r() > 0.5 ? 'rgba(235,235,235,0.22)' : 'rgba(80,80,80,0.24)';
        bctx.fillRect(sx, sy, 2 + r() * 3, 2 + r() * 2);
      }

      // Occasional hairline crack
      if (r() > 0.72) {
        const cx = bx + bw * (0.25 + r() * 0.5);
        const cy = by + 2;
        ctx.strokeStyle = 'rgba(32,28,22,0.42)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (r() - 0.5) * 16, cy + bh * 0.45);
        ctx.lineTo(cx + (r() - 0.5) * 20, cy + bh * 0.85);
        ctx.stroke();

        bctx.strokeStyle = 'rgb(50,50,50)';
        bctx.lineWidth = 2;
        bctx.stroke();
      }

      // Chamfer top highlight
      ctx.fillStyle = 'rgba(255,248,230,0.22)';
      ctx.fillRect(bx + 4, by + 1, bw - 8, 4);

      // Bottom moss / damp weathering along lower edge
      if (r() > 0.62) {
        ctx.fillStyle = 'rgba(66,94,46,0.28)';
        ctx.fillRect(bx + 3, by + bh - 8, bw * (0.4 + r() * 0.5), 7);
      } else {
        ctx.fillStyle = 'rgba(24,20,16,0.28)';
        ctx.fillRect(bx + 3, by + bh - 5, bw - 6, 4);
      }

      x += w;
    }
  }
  return { color: c, bump: bc };
}

function createWoodPair(): { color: HTMLCanvasElement; bump: HTMLCanvasElement } {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = S;
  bc.height = S;
  const bctx = bc.getContext('2d')!;

  const r = seededRand(2025);
  ctx.fillStyle = '#4e3018';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#383838';
  bctx.fillRect(0, 0, S, S);

  const planks = 8;
  const ph = S / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * ph;
    const shift = Math.floor((r() - 0.5) * 28);
    const pg = ctx.createLinearGradient(0, y, 0, y + ph);
    pg.addColorStop(0, `rgb(${126 + shift}, ${82 + Math.floor(shift * 0.7)}, ${46 + Math.floor(shift * 0.4)})`);
    pg.addColorStop(0.5, `rgb(${108 + shift}, ${69 + Math.floor(shift * 0.7)}, ${37 + Math.floor(shift * 0.4)})`);
    pg.addColorStop(1, `rgb(${88 + shift}, ${55 + Math.floor(shift * 0.7)}, ${28 + Math.floor(shift * 0.4)})`);
    ctx.fillStyle = pg;
    ctx.fillRect(0, y + 1, S, ph - 2);

    bctx.fillStyle = `rgb(${170 + Math.floor((r() - 0.5) * 24)},${170 + Math.floor((r() - 0.5) * 24)},${170 + Math.floor((r() - 0.5) * 24)})`;
    bctx.fillRect(0, y + 2, S, ph - 4);

    // Rich wood grain curves
    for (let i = 0; i < 8; i++) {
      const gy = y + 3 + r() * (ph - 6);
      ctx.strokeStyle = r() > 0.35 ? 'rgba(42,24,10,0.34)' : 'rgba(176,128,76,0.20)';
      ctx.lineWidth = 0.8 + r() * 0.9;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + (r() - 0.5) * 5, 170, gy + (r() - 0.5) * 5, S, gy);
      ctx.stroke();

      bctx.strokeStyle = 'rgba(110,110,110,0.38)';
      bctx.lineWidth = 1;
      bctx.stroke();
    }

    // Iron nails at vertical plank joints
    const seamX = (p % 2 === 0 ? 48 : 168) + Math.floor((r() - 0.5) * 18);
    ctx.fillStyle = 'rgba(26,18,12,0.58)';
    ctx.fillRect(seamX, y + 1, 2, ph - 2);
    bctx.fillStyle = '#202020';
    bctx.fillRect(seamX, y + 1, 2, ph - 2);
    for (const nx of [seamX - 6, seamX + 6]) {
      for (const ny of [y + 8, y + ph - 8]) {
        ctx.fillStyle = '#2f3236';
        ctx.beginPath();
        ctx.arc(nx, ny, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return { color: c, bump: bc };
}

function createRoofCanvas(baseHex: string, darkHex: string, lightHex: string): HTMLCanvasElement {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const r = seededRand(baseHex.charCodeAt(1) * 73 + baseHex.charCodeAt(3) * 19);

  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, S, S);
  const rows = 10;
  const cols = 8;
  const rh = S / rows;
  const cw = S / cols;

  for (let row = 0; row < rows; row++) {
    const ox = row % 2 === 0 ? 0 : cw / 2;
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + ox;
      const y = row * rh;
      // Drop shadow under overlapping shingle
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 4, cw - 2, rh - 1, [0, 0, 9, 9]);
      ctx.fill();

      // Main scalloped shingle tile with sunlit gradient
      const pick = r();
      const fill = pick > 0.72 ? lightHex : pick < 0.2 ? darkHex : baseHex;
      const g = ctx.createLinearGradient(x, y, x, y + rh);
      g.addColorStop(0, fill);
      g.addColorStop(1, darkHex);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x + 1.5, y + 1, cw - 3, rh - 2.5, [2, 2, 9, 9]);
      ctx.fill();

      // Subtle ridge highlight along shingle top
      ctx.fillStyle = 'rgba(255,244,225,0.16)';
      ctx.fillRect(x + 4, y + 2, cw - 8, 2.5);

      // Rare mossy weathered tile
      if (r() > 0.88) {
        ctx.fillStyle = 'rgba(72,98,52,0.28)';
        ctx.beginPath();
        ctx.arc(x + cw * 0.5, y + rh * 0.75, 5 + r() * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return c;
}

function createRoofBumpCanvas(): HTMLCanvasElement {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#303030';
  ctx.fillRect(0, 0, S, S);
  const rows = 10;
  const cols = 8;
  const rh = S / rows;
  const cw = S / cols;
  for (let row = 0; row < rows; row++) {
    const ox = row % 2 === 0 ? 0 : cw / 2;
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + ox;
      const y = row * rh;
      const g = ctx.createLinearGradient(x, y, x, y + rh);
      g.addColorStop(0, '#9a9a9a');
      g.addColorStop(1, '#eaeaea');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 1, cw - 4, rh - 2, [2, 2, 9, 9]);
      ctx.fill();
    }
  }
  return c;
}

function createWheatPair(): { color: HTMLCanvasElement; bump: HTMLCanvasElement } {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = S;
  bc.height = S;
  const bctx = bc.getContext('2d')!;

  const r = seededRand(888);

  // Rich dark loamy tilled earth
  ctx.fillStyle = '#5a3c1d';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#323232';
  bctx.fillRect(0, 0, S, S);

  // Furrowed golden wheat rows with feathery wind-swept tips
  for (let y = 10; y < S - 10; y += 34) {
    // Deep furrow shadow
    ctx.fillStyle = 'rgba(54, 34, 14, 0.72)';
    ctx.fillRect(8, y, S - 16, 10);
    bctx.fillStyle = '#242424';
    bctx.fillRect(8, y, S - 16, 10);

    const rowGrad = ctx.createLinearGradient(0, y + 6, 0, y + 32);
    rowGrad.addColorStop(0, '#8f651d');
    rowGrad.addColorStop(0.45, '#d5a838');
    rowGrad.addColorStop(0.75, '#ecc759');
    rowGrad.addColorStop(1, '#a97b24');
    ctx.fillStyle = rowGrad;
    ctx.fillRect(10, y + 7, S - 20, 24);

    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(10, y + 8, S - 20, 22);

    // Dense swaying stalks & sunlit wheat heads
    for (let x = 12; x < S - 14; x += 5) {
      const h = 14 + r() * 14;
      const lean = (r() - 0.35) * 6;
      const pick = r();
      ctx.strokeStyle = pick > 0.55 ? '#f5dc78' : pick > 0.25 ? '#cca034' : '#8d661e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y + 28);
      ctx.lineTo(x + lean, y + 28 - h);
      ctx.stroke();

      // Golden ear tip
      ctx.fillStyle = pick > 0.45 ? '#fde990' : '#d8ae3c';
      ctx.beginPath();
      ctx.ellipse(x + lean, y + 28 - h, 2.2, 4.2, lean * 0.08, 0, Math.PI * 2);
      ctx.fill();

      bctx.fillStyle = '#efefef';
      bctx.fillRect(x + lean - 1, y + 28 - h - 2, 2.5, 6);
    }
  }

  // Darkened earthy perimeter border
  ctx.strokeStyle = 'rgba(58, 38, 16, 0.78)';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, S - 18, S - 18);
  return { color: c, bump: bc };
}

function createDirtPair(): { color: HTMLCanvasElement; bump: HTMLCanvasElement } {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = S;
  bc.height = S;
  const bctx = bc.getContext('2d')!;

  const r = seededRand(555);
  ctx.fillStyle = '#92754d';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, S, S);

  // Soil pockets & worn cart ruts
  for (let i = 0; i < 240; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 3 + r() * 14;
    const light = r() > 0.5;
    ctx.fillStyle = light ? 'rgba(192, 162, 114, 0.25)' : 'rgba(72, 50, 28, 0.24)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = light ? 'rgba(165,165,165,0.28)' : 'rgba(65,65,65,0.28)';
    bctx.beginPath();
    bctx.arc(x, y, rad, 0, Math.PI * 2);
    bctx.fill();
  }

  // Worn river pebbles & cobbles
  for (let i = 0; i < 95; i++) {
    const x = r() * S;
    const y = r() * S;
    const rx = 2.6 + r() * 3.8;
    const ry = 2 + r() * 2.6;
    const ang = r() * Math.PI;
    ctx.fillStyle = r() > 0.45 ? 'rgba(206, 188, 156, 0.42)' : 'rgba(96, 82, 66, 0.36)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, ang, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = '#dadada';
    bctx.beginPath();
    bctx.ellipse(x, y, rx, ry, ang, 0, Math.PI * 2);
    bctx.fill();
  }
  return { color: c, bump: bc };
}

function createWaterRippleCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, 256, 256);
  const r = seededRand(909);
  for (let i = 0; i < 120; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const rad = 10 + r() * 28;
    const g = ctx.createRadialGradient(x, y, 1, x, y, rad);
    g.addColorStop(0, 'rgba(176, 166, 255, 0.4)');
    g.addColorStop(0.5, 'rgba(110, 128, 255, 0.18)');
    g.addColorStop(1, 'rgba(128, 128, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

export function createProceduralTexturePack(biome: MapBiome, maxAniso: number): ProceduralTexturePack {
  const stonePair = createStonePair();
  const woodPair = createWoodPair();
  const wheatPair = createWheatPair();
  const dirtPair = createDirtPair();
  const roofBumpCanvas = createRoofBumpCanvas();

  const grass = makeTex(createGrassCanvas(biome), 16, 10, true, maxAniso);
  const stone = makeTex(stonePair.color, 2, 2, true, maxAniso);
  const stoneBump = makeTex(stonePair.bump, 2, 2, false, maxAniso);
  const wood = makeTex(woodPair.color, 1.5, 1.5, true, maxAniso);
  const woodBump = makeTex(woodPair.bump, 1.5, 1.5, false, maxAniso);
  const roofRed = makeTex(createRoofCanvas('#9f3326', '#631c14', '#c24d3b'), 2, 2, true, maxAniso);
  const roofBlue = makeTex(createRoofCanvas('#2d5588', '#1a3457', '#4273ae'), 2, 2, true, maxAniso);
  const roofSlate = makeTex(createRoofCanvas('#4d5b68', '#2f3840', '#697887'), 2, 2, true, maxAniso);
  const roofBump = makeTex(roofBumpCanvas, 2, 2, false, maxAniso);
  const wheat = makeTex(wheatPair.color, 1, 1, true, maxAniso);
  const wheatBump = makeTex(wheatPair.bump, 1, 1, false, maxAniso);
  const dirt = makeTex(dirtPair.color, 4, 4, true, maxAniso);
  const dirtBump = makeTex(dirtPair.bump, 4, 4, false, maxAniso);
  const waterNormal = makeTex(createWaterRippleCanvas(), 10, 7, false, maxAniso);

  return {
    grass,
    stone,
    stoneBump,
    wood,
    woodBump,
    roofRed,
    roofBlue,
    roofSlate,
    roofBump,
    wheat,
    wheatBump,
    dirt,
    dirtBump,
    waterNormal,
    dispose: () => {
      grass.dispose();
      stone.dispose();
      stoneBump.dispose();
      wood.dispose();
      woodBump.dispose();
      roofRed.dispose();
      roofBlue.dispose();
      roofSlate.dispose();
      roofBump.dispose();
      wheat.dispose();
      wheatBump.dispose();
      dirt.dispose();
      dirtBump.dispose();
      waterNormal.dispose();
    },
  };
}

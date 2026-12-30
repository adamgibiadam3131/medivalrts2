import { CASTLE_RADIUS, WORLD_H, WORLD_W } from './constants';
import { MAP_META } from './mapCatalog';
import type {
  CloudShadow,
  ElevationZone,
  FishingSpot,
  FlowerPatch,
  MapBiome,
  MapId,
  OverpassBridge,
  RockProp,
  TreeProp,
  Vec2,
  WaterZone,
  WheatField,
} from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface GeneratedMap {
  mapId: MapId;
  biome: MapBiome;
  isWaterWorld: boolean;
  playerCastlePos: Vec2;
  enemyCastlePos: Vec2;
  allCastleSlots: Vec2[];
  roadPaths: Vec2[][];
  wheatFields: WheatField[];
  waterZones: WaterZone[];
  landIslands: ElevationZone[]; // used for water-world islands (green_isles, island)
  elevations: ElevationZone[]; // high-ground plateaus (woodlands, winter)
  bridges: OverpassBridge[]; // overpass crossing middle (woodlands)
  fishingSpots: FishingSpot[];
  trees: TreeProp[];
  rocks: RockProp[];
  flowers: FlowerPatch[];
  clouds: CloudShadow[];
}

export function isPointInEllipse(x: number, y: number, z: { x: number; y: number; rx: number; ry: number; angle: number }, padding = 0): boolean {
  const dx = x - z.x;
  const dy = y - z.y;
  const cos = Math.cos(-z.angle);
  const sin = Math.sin(-z.angle);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const rx = Math.max(10, z.rx + padding);
  const ry = Math.max(10, z.ry + padding);
  return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1;
}

export function isPointInWater(
  x: number,
  y: number,
  zones: WaterZone[],
  padding = 0,
  isWaterWorld = false,
  landIslands: ElevationZone[] = []
): boolean {
  if (isWaterWorld) {
    // In island maps (green_isles, island), everywhere is water EXCEPT inside landIslands!
    for (const isl of landIslands) {
      if (isPointInEllipse(x, y, isl, -padding)) return false;
    }
    return true;
  }
  // In land maps (shroomland, woodlands, winter), water is inside waterZones UNLESS inside a tiny lake island!
  for (const isl of landIslands) {
    if (isPointInEllipse(x, y, isl, -padding)) return false;
  }
  for (const z of zones) {
    if (isPointInEllipse(x, y, z, padding)) return true;
  }
  return false;
}

function makeField(x: number, y: number, idx: number, rng: () => number): WheatField {
  return {
    id: `field_${idx + 1}`,
    x: Math.max(110, Math.min(WORLD_W - 110, x)),
    y: Math.max(110, Math.min(WORLD_H - 110, y)),
    w: 76,
    h: 62,
    angle: (rng() - 0.5) * 0.14,
    swayOffset: rng() * Math.PI * 2,
    buildingId: null,
  };
}

export function generateMedievalMap(mapId: MapId = 'island', seed = 1453): GeneratedMap {
  const rng = mulberry32(seed + mapId.length * 197);
  const biome = MAP_META[mapId].biome;
  let isWaterWorld = false;
  const waterZones: WaterZone[] = [];
  const landIslands: ElevationZone[] = [];
  const elevations: ElevationZone[] = [];
  const bridges: OverpassBridge[] = [];
  const fishingSpots: FishingSpot[] = [];
  const rawFarms: Vec2[] = [];
  let allCastleSlots: Vec2[] = [];
  const roadPaths: Vec2[][] = [];

  if (mapId === 'shroomland') {
    // Big map divided into 3 parts (2 castles each = 6 castles), 3 central lakes with tiny islands & outer fishing spots, 23 farms
    allCastleSlots = [
      { x: 300, y: WORLD_H - 320 }, // Slot 0 (Player default)
      { x: 340, y: 310 },
      { x: 1300, y: WORLD_H - 250 },
      { x: 1300, y: 250 },
      { x: WORLD_W - 300, y: 310 },
      { x: WORLD_W - 320, y: WORLD_H - 320 },
    ];
    // 3 lakes across the middle
    const lakeXs = [780, 1300, 1820];
    lakeXs.forEach((lx, i) => {
      waterZones.push({ x: lx, y: WORLD_H / 2, rx: 195, ry: 215, angle: i === 1 ? 0 : i === 0 ? -0.08 : 0.08 });
      // Tiny island in center of each lake (1 farm each)
      landIslands.push({ x: lx, y: WORLD_H / 2, rx: 92, ry: 84, angle: 0 });
      rawFarms.push({ x: lx, y: WORLD_H / 2 });
      // 1 fishing spot inside each lake
      fishingSpots.push({ id: `fish_lake_${i}`, x: lx + 115, y: WORLD_H / 2 + 60, radius: 36 });
    });
    // Outer water bays with 3 more fishing spots
    waterZones.push(
      { x: 760, y: 115, rx: 220, ry: 85, angle: 0 },
      { x: 1840, y: 115, rx: 220, ry: 85, angle: 0 },
      { x: 1300, y: WORLD_H - 95, rx: 260, ry: 78, angle: 0 }
    );
    fishingSpots.push(
      { id: 'fish_out_1', x: 760, y: 105, radius: 38 },
      { id: 'fish_out_2', x: 1840, y: 105, radius: 38 },
      { id: 'fish_out_3', x: 1300, y: WORLD_H - 95, radius: 38 }
    );
    // 20 more farms = 23 total (including 3 on earth passages!)
    rawFarms.push(
      // 3 middle earth passages
      { x: 1040, y: WORLD_H / 2 - 40 },
      { x: 1560, y: WORLD_H / 2 + 40 },
      { x: 520, y: WORLD_H / 2 },
      // West pair farms
      { x: 480, y: WORLD_H - 420 },
      { x: 460, y: WORLD_H - 220 },
      { x: 260, y: WORLD_H - 560 },
      { x: 520, y: 310 },
      { x: 350, y: 520 },
      { x: 540, y: 470 },
      // Center pair farms
      { x: 1090, y: 290 },
      { x: 1510, y: 290 },
      { x: 1140, y: WORLD_H - 350 },
      { x: 1470, y: WORLD_H - 350 },
      { x: 1020, y: 440 },
      { x: 1580, y: 440 },
      // East pair farms
      { x: 2120, y: 330 },
      { x: 2290, y: 520 },
      { x: 2080, y: WORLD_H - 400 },
      { x: 2140, y: WORLD_H - 210 },
      { x: 2340, y: WORLD_H - 560 }
    );
    roadPaths.push(
      [allCastleSlots[0], { x: 520, y: WORLD_H / 2 }, allCastleSlots[1]],
      [allCastleSlots[0], allCastleSlots[2], allCastleSlots[5]],
      [allCastleSlots[1], allCastleSlots[3], allCastleSlots[4]],
      [allCastleSlots[4], { x: 2120, y: WORLD_H / 2 }, allCastleSlots[5]]
    );
  } else if (mapId === 'woodlands') {
    // 6 castles on elevated plateaus, lower central valley, 35 farms, central overpass bridge!
    allCastleSlots = [
      { x: 300, y: WORLD_H - 300 },
      { x: 300, y: 300 },
      { x: 1300, y: 260 },
      { x: WORLD_W - 300, y: 300 },
      { x: WORLD_W - 300, y: WORLD_H - 300 },
      { x: 1300, y: WORLD_H - 260 },
    ];
    for (const c of allCastleSlots) {
      elevations.push({ x: c.x, y: c.y, rx: 245, ry: 205, angle: 0 });
    }
    // Overpass crossing the middle of the map
    bridges.push({ x1: 680, y1: WORLD_H / 2, x2: WORLD_W - 680, y2: WORLD_H / 2, width: 58 });
    // Small scenic river running beneath the overpass
    waterZones.push({ x: 1300, y: WORLD_H / 2, rx: 70, ry: 240, angle: 0 });

    // 35 farms around castles and valley
    const rings: Vec2[] = [
      { x: 540, y: WORLD_H - 320 }, { x: 500, y: WORLD_H - 160 }, { x: 270, y: WORLD_H - 540 }, { x: 470, y: WORLD_H - 490 },
      { x: 540, y: 320 }, { x: 500, y: 170 }, { x: 270, y: 540 }, { x: 480, y: 490 },
      { x: 1090, y: 260 }, { x: 1510, y: 260 }, { x: 1170, y: 430 }, { x: 1430, y: 430 },
      { x: 2060, y: 320 }, { x: 2100, y: 170 }, { x: 2330, y: 540 }, { x: 2120, y: 490 },
      { x: 2060, y: WORLD_H - 320 }, { x: 2100, y: WORLD_H - 170 }, { x: 2330, y: WORLD_H - 540 }, { x: 2120, y: WORLD_H - 490 },
      { x: 1090, y: WORLD_H - 260 }, { x: 1510, y: WORLD_H - 260 }, { x: 1170, y: WORLD_H - 430 }, { x: 1430, y: WORLD_H - 430 },
      // Central valley farms (11 farms -> total 35)
      { x: 760, y: 610 }, { x: 930, y: 600 }, { x: 1680, y: 600 }, { x: 1850, y: 610 },
      { x: 760, y: WORLD_H - 610 }, { x: 930, y: WORLD_H - 600 }, { x: 1680, y: WORLD_H - 600 }, { x: 1850, y: WORLD_H - 610 },
      { x: 640, y: WORLD_H / 2 }, { x: 1960, y: WORLD_H / 2 }, { x: 1050, y: WORLD_H / 2 - 140 },
    ];
    rawFarms.push(...rings.slice(0, 35));
    roadPaths.push(
      [allCastleSlots[0], { x: 680, y: WORLD_H / 2 }, { x: WORLD_W - 680, y: WORLD_H / 2 }, allCastleSlots[3]],
      [allCastleSlots[1], { x: 680, y: WORLD_H / 2 }],
      [{ x: WORLD_W - 680, y: WORLD_H / 2 }, allCastleSlots[4]],
      [allCastleSlots[2], { x: 1300, y: WORLD_H / 2 - 150 }],
      [allCastleSlots[5], { x: 1300, y: WORLD_H / 2 + 150 }]
    );
  } else if (mapId === 'green_isles') {
    // 5 islands: 1 large central landmass + 4 corner mini-islands (6 farms each!), 6 castles, 43 farms!
    isWaterWorld = true;
    const centerIsland: ElevationZone = { x: WORLD_W / 2, y: WORLD_H / 2, rx: 560, ry: 410, angle: 0 };
    const miniNW: ElevationZone = { x: 400, y: 340, rx: 280, ry: 225, angle: -0.05 };
    const miniNE: ElevationZone = { x: WORLD_W - 400, y: 340, rx: 280, ry: 225, angle: 0.05 };
    const miniSW: ElevationZone = { x: 400, y: WORLD_H - 340, rx: 280, ry: 225, angle: 0.05 };
    const miniSE: ElevationZone = { x: WORLD_W - 400, y: WORLD_H - 340, rx: 280, ry: 225, angle: -0.05 };
    landIslands.push(centerIsland, miniNW, miniNE, miniSW, miniSE);

    allCastleSlots = [
      { x: 350, y: WORLD_H - 330 }, // SW island (Player)
      { x: 350, y: 330 }, // NW island
      { x: WORLD_W - 350, y: 330 }, // NE island
      { x: WORLD_W - 350, y: WORLD_H - 330 }, // SE island
      { x: WORLD_W / 2 - 260, y: WORLD_H / 2 }, // Center West
      { x: WORLD_W / 2 + 260, y: WORLD_H / 2 }, // Center East
    ];

    const addMiniFarms = (cx: number, cy: number) => {
      rawFarms.push(
        { x: cx + 145, y: cy - 70 },
        { x: cx + 145, y: cy + 75 },
        { x: cx - 145, y: cy - 70 },
        { x: cx - 145, y: cy + 75 },
        { x: cx, y: cy - 125 },
        { x: cx, y: cy + 125 }
      );
    };
    addMiniFarms(miniNW.x, miniNW.y);
    addMiniFarms(miniNE.x, miniNE.y);
    addMiniFarms(miniSW.x, miniSW.y);
    addMiniFarms(miniSE.x, miniSE.y);
    // 19 central landmass farms = 43 total!
    for (let i = 0; i < 19; i++) {
      const a = (i / 19) * Math.PI * 2;
      const rx = i % 3 === 0 ? 180 : i % 3 === 1 ? 330 : 420;
      const ry = i % 3 === 0 ? 120 : i % 3 === 1 ? 230 : 290;
      rawFarms.push({ x: WORLD_W / 2 + Math.cos(a) * rx, y: WORLD_H / 2 + Math.sin(a) * ry });
    }
    fishingSpots.push(
      { id: 'fish_g1', x: 760, y: 520, radius: 42 },
      { id: 'fish_g2', x: WORLD_W - 760, y: 520, radius: 42 },
      { id: 'fish_g3', x: 760, y: WORLD_H - 520, radius: 42 },
      { id: 'fish_g4', x: WORLD_W - 760, y: WORLD_H - 520, radius: 42 },
      { id: 'fish_g5', x: WORLD_W / 2, y: 200, radius: 42 }
    );
    roadPaths.push([allCastleSlots[4], allCastleSlots[5]]);
  } else if (mapId === 'winter') {
    // Large snow plain, 20 farms, NO fishing spots, 2 castles elevated!
    allCastleSlots = [
      { x: 320, y: WORLD_H - 340 },
      { x: 340, y: 310 }, // Elevated NW
      { x: WORLD_W - 340, y: 310 }, // Elevated NE
      { x: WORLD_W - 320, y: WORLD_H - 340 },
      { x: WORLD_W / 2 - 220, y: WORLD_H - 250 },
      { x: WORLD_W / 2 + 220, y: 250 },
    ];
    elevations.push(
      { x: 340, y: 310, rx: 255, ry: 215, angle: 0 },
      { x: WORLD_W - 340, y: 310, rx: 255, ry: 215, angle: 0 }
    );
    // 20 low-income snow farms
    rawFarms.push(
      { x: 540, y: WORLD_H - 310 }, { x: 430, y: WORLD_H - 560 }, { x: 640, y: WORLD_H - 510 },
      { x: 550, y: 320 }, { x: 340, y: 540 }, { x: 560, y: 510 },
      { x: 2040, y: 320 }, { x: 2260, y: 540 }, { x: 2040, y: 510 },
      { x: 2060, y: WORLD_H - 310 }, { x: 2160, y: WORLD_H - 560 }, { x: 1960, y: WORLD_H - 510 },
      { x: 960, y: 420 }, { x: 1300, y: 540 }, { x: 1640, y: 420 },
      { x: 960, y: WORLD_H - 420 }, { x: 1300, y: WORLD_H - 540 }, { x: 1640, y: WORLD_H - 420 },
      { x: 1080, y: WORLD_H / 2 }, { x: 1520, y: WORLD_H / 2 }
    );
    roadPaths.push(
      [allCastleSlots[0], { x: 1080, y: WORLD_H / 2 }, { x: 1520, y: WORLD_H / 2 }, allCastleSlots[2]],
      [allCastleSlots[1], { x: 1080, y: WORLD_H / 2 }],
      [{ x: 1520, y: WORLD_H / 2 }, allCastleSlots[3]]
    );
  } else {
    // 'island' — 1 large central island (23 farms) + 3 smaller islands (2 farms each = 29 total) + 4 fishing spots
    isWaterWorld = true;
    const mainIsland: ElevationZone = { x: WORLD_W / 2, y: WORLD_H / 2, rx: 845, ry: 615, angle: 0 };
    const subA: ElevationZone = { x: 245, y: WORLD_H / 2, rx: 195, ry: 185, angle: 0 };
    const subB: ElevationZone = { x: WORLD_W - 245, y: WORLD_H / 2, rx: 195, ry: 185, angle: 0 };
    const subC: ElevationZone = { x: WORLD_W / 2, y: 128, rx: 225, ry: 132, angle: 0 };
    landIslands.push(mainIsland, subA, subB, subC);

    // All 6 castles spawn on the main central island with generous courtyard spacing
    allCastleSlots = [
      { x: WORLD_W / 2 - 530, y: WORLD_H / 2 + 275 },
      { x: WORLD_W / 2 - 530, y: WORLD_H / 2 - 255 },
      { x: WORLD_W / 2, y: WORLD_H / 2 - 415 },
      { x: WORLD_W / 2 + 530, y: WORLD_H / 2 - 255 },
      { x: WORLD_W / 2 + 530, y: WORLD_H / 2 + 275 },
      { x: WORLD_W / 2, y: WORLD_H / 2 + 415 },
    ];
    // 2 farms on each smaller island (6) — cleanly centered away from shorelines
    rawFarms.push(
      { x: subA.x - 56, y: subA.y - 46 }, { x: subA.x + 56, y: subA.y + 46 },
      { x: subB.x - 56, y: subB.y - 46 }, { x: subB.x + 56, y: subB.y + 46 },
      { x: subC.x - 74, y: subC.y }, { x: subC.x + 74, y: subC.y }
    );
    // 23 well-spaced farms on central island arranged in 2 concentric rings + center
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;
    // Center farm
    rawFarms.push({ x: cx, y: cy });
    // Inner ring (6 farms evenly around full 360°)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      rawFarms.push({ x: cx + Math.cos(a) * 235, y: cy + Math.sin(a) * 185 });
    }
    // Outer ring (16 farms carefully placed away from the 6 castles and water edges)
    const outerSpots: Vec2[] = [
      { x: cx - 395, y: cy - 125 }, { x: cx - 395, y: cy + 125 },
      { x: cx + 395, y: cy - 125 }, { x: cx + 395, y: cy + 125 },
      { x: cx - 210, y: cy - 375 }, { x: cx + 210, y: cy - 375 },
      { x: cx - 210, y: cy + 375 }, { x: cx + 210, y: cy + 375 },
      { x: cx - 615, y: cy },       { x: cx + 615, y: cy },
      { x: cx - 365, y: cy - 335 }, { x: cx + 365, y: cy - 335 },
      { x: cx - 365, y: cy + 335 }, { x: cx + 365, y: cy + 335 },
      { x: cx - 680, y: cy - 165 }, { x: cx + 680, y: cy + 165 },
    ];
    rawFarms.push(...outerSpots);
    fishingSpots.push(
      { id: 'fish_i1', x: 465, y: 270, radius: 42 },
      { id: 'fish_i2', x: WORLD_W - 465, y: 270, radius: 42 },
      { id: 'fish_i3', x: 465, y: WORLD_H - 270, radius: 42 },
      { id: 'fish_i4', x: WORLD_W - 465, y: WORLD_H - 270, radius: 42 }
    );
    roadPaths.push(
      [allCastleSlots[0], { x: WORLD_W / 2, y: WORLD_H / 2 }, allCastleSlots[3]],
      [allCastleSlots[1], { x: WORLD_W / 2, y: WORLD_H / 2 }, allCastleSlots[4]],
      [allCastleSlots[2], { x: WORLD_W / 2, y: WORLD_H / 2 }, allCastleSlots[5]]
    );
  }

  // Filter out farms overlapping castles or overlapping other farms (76x62 footprint leaves lush meadow gaps)
  const cleanFarms: Vec2[] = [];
  for (const p of rawFarms) {
    const clearOfCastles = allCastleSlots.every((c) => Math.hypot(p.x - c.x, p.y - c.y) >= CASTLE_RADIUS + 62);
    if (!clearOfCastles) continue;
    const minFarmGap = mapId === 'island' ? 116 : 92;
    const clearOfFarms = cleanFarms.every((other) => Math.hypot(p.x - other.x, p.y - other.y) >= minFarmGap);
    if (!clearOfFarms) continue;
    if (mapId === 'island' && isPointInWater(p.x, p.y, waterZones, 38, isWaterWorld, landIslands)) continue;
    cleanFarms.push(p);
  }
  const wheatFields: WheatField[] = cleanFarms.map((f, i) => makeField(f.x, f.y, i, rng));

  const playerCastlePos = allCastleSlots[0];
  const enemyCastlePos = allCastleSlots[Math.min(3, allCastleSlots.length - 1)] ?? allCastleSlots[1];

  const isClearProp = (x: number, y: number, pad: number): boolean => {
    for (const c of allCastleSlots) {
      if (Math.hypot(x - c.x, y - c.y) < CASTLE_RADIUS + pad + 95) return false;
    }
    if (isPointInWater(x, y, waterZones, pad + 26, isWaterWorld, landIslands)) return false;
    for (const f of wheatFields) {
      if (Math.hypot(x - f.x, y - f.y) < 52 + pad) return false;
    }
    return true;
  };

  const trees: TreeProp[] = [];
  const treeCount = mapId === 'woodlands' ? 145 : mapId === 'island' ? 100 : mapId === 'winter' ? 90 : 80;
  for (let i = 0; i < treeCount; i++) {
    const x = 90 + rng() * (WORLD_W - 180);
    const y = 90 + rng() * (WORLD_H - 180);
    const r = 17 + rng() * 14;
    if (!isClearProp(x, y, r)) continue;
    trees.push({
      x,
      y,
      r,
      kind: mapId === 'winter' ? 'pine' : rng() < 0.35 ? 'pine' : rng() < 0.85 ? 'oak' : 'bush',
      shade: rng(),
      swayOffset: rng() * Math.PI * 2,
    });
  }
  trees.sort((a, b) => a.y - b.y);

  const rocks: RockProp[] = [];
  for (let i = 0; i < 34; i++) {
    const x = 110 + rng() * (WORLD_W - 220);
    const y = 110 + rng() * (WORLD_H - 220);
    if (!isClearProp(x, y, 16)) continue;
    rocks.push({ x, y, rx: 10 + rng() * 12, ry: 7 + rng() * 9, angle: rng() * Math.PI, shade: rng() });
  }

  const flowerPalette =
    mapId === 'winter'
      ? ['#e0f2fe', '#f8fafc', '#bae6fd']
      : mapId === 'shroomland'
        ? ['#e879f9', '#f472b6', '#c084fc', '#fde047']
        : ['#f8fafc', '#fde047', '#f9a8d4', '#bfdbfe'];
  const flowers: FlowerPatch[] = [];
  for (let i = 0; i < 48; i++) {
    const x = 120 + rng() * (WORLD_W - 240);
    const y = 120 + rng() * (WORLD_H - 240);
    if (!isClearProp(x, y, 8)) continue;
    flowers.push({
      x,
      y,
      count: 4 + Math.floor(rng() * 4),
      color: flowerPalette[Math.floor(rng() * flowerPalette.length)],
      seed: rng() * 1000,
    });
  }

  const clouds: CloudShadow[] = [
    { x: 350, y: 260, rx: 220, ry: 110, speed: 12, opacity: 0.055 },
    { x: 1180, y: 680, rx: 290, ry: 135, speed: 9.5, opacity: 0.05 },
    { x: 1920, y: 310, rx: 240, ry: 120, speed: 11, opacity: 0.055 },
    { x: 760, y: 1140, rx: 260, ry: 125, speed: 8.5, opacity: 0.05 },
  ];

  return {
    mapId,
    biome,
    isWaterWorld,
    playerCastlePos,
    enemyCastlePos,
    allCastleSlots,
    roadPaths,
    wheatFields,
    waterZones,
    landIslands,
    elevations,
    bridges,
    fishingSpots,
    trees,
    rocks,
    flowers,
    clouds,
  };
}

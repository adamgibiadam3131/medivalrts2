import * as THREE from 'three';
import type { BuildingType, Faction, UnitType } from './types';
import type { ProceduralTexturePack } from './textures3d';

export interface MaterialLib {
  stone: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  roofRed: THREE.MeshStandardMaterial;
  roofBlue: THREE.MeshStandardMaterial;
  roofSlate: THREE.MeshStandardMaterial;
  roofThatch: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  clothWhite: THREE.MeshStandardMaterial;
  clothDark: THREE.MeshStandardMaterial;
  glowWarm: THREE.MeshStandardMaterial;
  glowCyan: THREE.MeshStandardMaterial;
  glowArcane: THREE.MeshStandardMaterial;
  scaffold: THREE.MeshStandardMaterial;
  horseBrown: THREE.MeshStandardMaterial;
  horseWhite: THREE.MeshStandardMaterial;
  horseBlack: THREE.MeshStandardMaterial;
  teamMat: (hex: string) => THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterialLib(tex: ProceduralTexturePack): MaterialLib {
  const teamCache = new Map<string, THREE.MeshStandardMaterial>();
  const std = (params: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(params);

  const stone = std({ map: tex.stone, bumpMap: tex.stoneBump, bumpScale: 0.14, roughness: 0.86, metalness: 0.05 });
  const stoneDark = std({ map: tex.stone, bumpMap: tex.stoneBump, bumpScale: 0.16, color: 0x9b958b, roughness: 0.9, metalness: 0.06 });
  const wood = std({ map: tex.wood, bumpMap: tex.woodBump, bumpScale: 0.1, roughness: 0.78, metalness: 0.04 });
  const woodDark = std({ map: tex.wood, bumpMap: tex.woodBump, bumpScale: 0.12, color: 0x7a5636, roughness: 0.82, metalness: 0.05 });
  const plaster = std({ color: 0xe9dec8, roughness: 0.88, metalness: 0.02 });
  const roofRed = std({ map: tex.roofRed, bumpMap: tex.roofBump, bumpScale: 0.14, roughness: 0.68, metalness: 0.08 });
  const roofBlue = std({ map: tex.roofBlue, bumpMap: tex.roofBump, bumpScale: 0.14, roughness: 0.68, metalness: 0.08 });
  const roofSlate = std({ map: tex.roofSlate, bumpMap: tex.roofBump, bumpScale: 0.15, roughness: 0.6, metalness: 0.18 });
  const roofThatch = std({ map: tex.wheat, bumpMap: tex.wheatBump, bumpScale: 0.12, color: 0xd0a850, roughness: 0.94, metalness: 0.0 });
  const iron = std({ color: 0x3b424c, roughness: 0.36, metalness: 0.86 });
  const steel = std({ color: 0xcbd5df, roughness: 0.22, metalness: 0.92 });
  const gold = std({ color: 0xf0c243, roughness: 0.2, metalness: 0.9 });
  const skin = std({ color: 0xe5be9b, roughness: 0.8, metalness: 0.0, flatShading: true });
  const clothWhite = std({ color: 0xf1ede4, roughness: 0.88, metalness: 0.02, flatShading: true });
  const clothDark = std({ color: 0x2a2d33, roughness: 0.85, metalness: 0.05, flatShading: true });
  const glowWarm = std({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 1.4, roughness: 0.3 });
  const glowCyan = std({ color: 0x7dd3fc, emissive: 0x0ea5e9, emissiveIntensity: 1.2, roughness: 0.3 });
  const glowArcane = std({ color: 0xc4b5fd, emissive: 0x8b5cf6, emissiveIntensity: 1.6, roughness: 0.25 });
  const scaffold = std({ color: 0xa47c48, roughness: 0.88, metalness: 0.02, flatShading: true });
  const horseBrown = std({ color: 0x6f4324, roughness: 0.82, metalness: 0.02, flatShading: true });
  const horseWhite = std({ color: 0xe7e5e0, roughness: 0.78, metalness: 0.02, flatShading: true });
  const horseBlack = std({ color: 0x27272a, roughness: 0.72, metalness: 0.06, flatShading: true });

  const baseMats = [
    stone, stoneDark, wood, woodDark, plaster, roofRed, roofBlue, roofSlate, roofThatch,
    iron, steel, gold, skin, clothWhite, clothDark, glowWarm, glowCyan, glowArcane,
    scaffold, horseBrown, horseWhite, horseBlack,
  ];

  return {
    stone, stoneDark, wood, woodDark, plaster, roofRed, roofBlue, roofSlate, roofThatch,
    iron, steel, gold, skin, clothWhite, clothDark, glowWarm, glowCyan, glowArcane,
    scaffold, horseBrown, horseWhite, horseBlack,
    teamMat: (hex: string) => {
      const k = hex.toLowerCase();
      let m = teamCache.get(k);
      if (!m) {
        m = std({ color: new THREE.Color(hex), roughness: 0.62, metalness: 0.14, flatShading: true });
        teamCache.set(k, m);
      }
      return m;
    },
    dispose: () => {
      baseMats.forEach((m) => m.dispose());
      teamCache.forEach((m) => m.dispose());
      teamCache.clear();
    },
  };
}

// Shared reusable low-poly unit/building geometries (cached cleanly for low memory)
const geoBox = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const geoCyl = (rt: number, rb: number, h: number, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
const geoCone = (r: number, h: number, s = 6) => new THREE.ConeGeometry(r, h, s);

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = cast;
      c.receiveShadow = receive;
    }
  });
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  ry = 0
): THREE.Mesh {
  const m = new THREE.Mesh(geoBox(w, h, d), mat);
  m.position.set(x, y, z);
  if (ry) m.rotation.y = ry;
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  seg = 8
): THREE.Mesh {
  const m = new THREE.Mesh(geoCyl(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function addCone(
  parent: THREE.Object3D,
  r: number,
  h: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  seg = 6,
  ry = 0
): THREE.Mesh {
  const m = new THREE.Mesh(geoCone(r, h, seg), mat);
  m.position.set(x, y, z);
  if (ry) m.rotation.y = ry;
  parent.add(m);
  return m;
}

function addBanner(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  poleH: number,
  teamMat: THREE.Material,
  woodMat: THREE.Material
): THREE.Mesh {
  addCyl(parent, 0.05, 0.06, poleH, woodMat, x, y + poleH / 2, z, 5);
  const flag = new THREE.Mesh(geoBox(0.95, 0.55, 0.06), teamMat);
  flag.position.set(x + 0.48, y + poleH - 0.32, z);
  parent.add(flag);
  return flag;
}

// =========================================================================
// 3D BUILDING MODELS (all 15 types + Lv.2 upgrades + progressive stages)
// =========================================================================

export interface BuildingRig {
  root: THREE.Group;
  foundation: THREE.Group;
  walls: THREE.Group;
  roof: THREE.Group;
  details: THREE.Group;
  scaffold: THREE.Group;
  sailPivot?: THREE.Object3D;
  bannerFlag?: THREE.Mesh;
  arcaneCrystal?: THREE.Mesh;
  craneArm?: THREE.Object3D;
  smokeOrigin?: THREE.Vector3;
  level: 1 | 2;
  hitMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

function buildScaffold(radius: number, height: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const r = radius * 0.82;
  for (const [sx, sz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
    addBox(g, 0.16, height, 0.16, mat, sx, height / 2, sz);
  }
  const plankH = Math.max(0.8, height * 0.45);
  addBox(g, r * 2.1, 0.12, 0.28, mat, 0, plankH, -r);
  addBox(g, r * 2.1, 0.12, 0.28, mat, 0, plankH, r);
  addBox(g, 0.28, 0.12, r * 2.1, mat, -r, plankH * 1.65, 0);
  addBox(g, 0.28, 0.12, r * 2.1, mat, r, plankH * 1.65, 0);
  return g;
}

export interface CosmeticVisuals {
  soldierColor: string;
  castleColor?: string;
  weaponColor?: string;
  bannerColor?: string;
  vfxColor?: string;
}

export function createBuildingRig(
  type: BuildingType,
  faction: Faction,
  level: 1 | 2,
  playerColor: string,
  mats: MaterialLib,
  cosmetics?: CosmeticVisuals
): BuildingRig {
  const root = new THREE.Group();
  const foundation = new THREE.Group();
  const walls = new THREE.Group();
  const roof = new THREE.Group();
  const details = new THREE.Group();
  root.add(foundation, walls, roof, details);

  const teamHex = faction === 'player' ? (cosmetics?.bannerColor || playerColor) : '#dc2626';
  const team = mats.teamMat(teamHex);
  const roofMat =
    faction === 'player'
      ? cosmetics?.castleColor
        ? mats.teamMat(cosmetics.castleColor)
        : mats.roofBlue
      : mats.roofRed;
  const lv2Accent = level === 2 ? mats.gold : team;

  let sailPivot: THREE.Object3D | undefined;
  let bannerFlag: THREE.Mesh | undefined;
  let arcaneCrystal: THREE.Mesh | undefined;
  let craneArm: THREE.Object3D | undefined;
  let smokeOrigin: THREE.Vector3 | undefined;
  let scafR = 2.0;
  let scafH = 2.8;

  switch (type) {
    case 'castle': {
      scafR = 4.5;
      scafH = 6.2;
      // Stepped dressed stone foundation plinth
      addBox(foundation, 8.2, 0.65, 7.2, mats.stoneDark, 0, 0.32, 0);
      addBox(foundation, 7.3, 0.42, 6.3, mats.stone, 0, 0.78, 0);
      // Corner masonry buttresses around outer walls
      for (const [bx, bz] of [[-3.3, -1.1], [-3.3, 1.1], [3.3, -1.1], [3.3, 1.1]]) {
        addBox(foundation, 0.55, 1.9, 0.65, mats.stoneDark, bx, 1.4, bz);
      }
      // Outer curtain wall ring with upper parapet walk ledge
      addBox(walls, 6.6, 2.35, 0.76, mats.stone, 0, 1.9, -2.6);
      addBox(walls, 6.6, 2.35, 0.76, mats.stone, 0, 1.9, 2.6);
      addBox(walls, 0.76, 2.35, 5.2, mats.stone, -2.95, 1.9, 0);
      addBox(walls, 0.76, 2.35, 5.2, mats.stone, 2.95, 1.9, 0);
      addBox(details, 6.85, 0.22, 0.96, mats.stoneDark, 0, 2.95, 2.6);
      addBox(details, 6.85, 0.22, 0.96, mats.stoneDark, 0, 2.95, -2.6);
      // Central grand keep + flanking side wings
      addBox(walls, 3.85, 4.45, 3.35, mats.stone, 0, 2.95, -0.3);
      addBox(walls, 1.55, 3.1, 2.55, mats.stoneDark, -2.15, 2.25, -0.45);
      addBox(walls, 1.55, 3.1, 2.55, mats.stoneDark, 2.15, 2.25, -0.45);
      addCone(roof, 1.38, 1.55, roofMat, -2.15, 4.55, -0.45, 4, Math.PI / 4);
      addCone(roof, 1.38, 1.55, roofMat, 2.15, 4.55, -0.45, 4, Math.PI / 4);
      // Rear tall spire turret
      addCyl(walls, 0.62, 0.74, 5.2, mats.stoneDark, 1.65, 3.3, -1.75, 8);
      addCone(roof, 0.92, 1.95, roofMat, 1.65, 6.85, -1.75, 8);
      addCone(details, 0.14, 0.45, mats.gold, 1.65, 7.95, -1.75, 6);
      // 4 corner round turrets with machicolations, tall spires & gold finials
      for (const [cx, cz] of [[-2.95, -2.6], [2.95, -2.6], [-2.95, 2.6], [2.95, 2.6]]) {
        addCyl(walls, 0.94, 1.12, 4.1, mats.stoneDark, cx, 2.55, cz, 10);
        addCyl(roof, 1.14, 1.0, 0.42, mats.stone, cx, 4.55, cz, 10);
        addCyl(roof, 1.22, 1.22, 0.22, mats.stoneDark, cx, 4.82, cz, 10);
        addCone(roof, 1.35, 1.95, roofMat, cx, 5.88, cz, 10);
        addCyl(details, 0.08, 0.08, 0.42, mats.gold, cx, 6.95, cz, 6);
        addBox(details, 0.18, 0.18, 0.18, mats.gold, cx, 7.18, cz);
        // Narrow arrow slits
        addBox(details, 0.16, 0.56, 0.12, mats.clothDark, cx, 2.85, cz + (cz > 0 ? 1.0 : -1.0));
      }
      // Keep pitched roof, ridge beam & brass finial
      addCone(roof, 2.95, 2.75, roofMat, 0, 6.52, -0.3, 4, Math.PI / 4);
      addCyl(details, 0.12, 0.16, 0.45, mats.gold, 0, 7.95, -0.3, 6);
      // Timbered balcony overhang on keep front
      addBox(details, 2.25, 0.58, 0.42, mats.woodDark, 0, 3.65, 1.48);
      addBox(details, 2.35, 0.14, 0.5, mats.wood, 0, 3.98, 1.48);
      // Crenellations on front/back & side walls
      for (let i = -2; i <= 2; i++) {
        addBox(details, 0.54, 0.48, 0.72, mats.stone, i * 1.08, 3.28, 2.6);
        addBox(details, 0.54, 0.48, 0.72, mats.stone, i * 1.08, 3.28, -2.6);
      }
      for (let i = -1; i <= 1; i++) {
        addBox(details, 0.72, 0.44, 0.52, mats.stone, -2.95, 3.26, i * 1.25);
        addBox(details, 0.72, 0.44, 0.52, mats.stone, 2.95, 3.26, i * 1.25);
      }
      // Fortified Gatehouse Arch + Iron Portcullis + Heraldic Shield + Braziers
      addBox(details, 2.15, 2.35, 0.52, mats.stoneDark, 0, 1.78, 2.95);
      addBox(details, 1.45, 1.78, 0.36, mats.woodDark, 0, 1.52, 3.08);
      for (const gx of [-0.45, -0.15, 0.15, 0.45]) {
        addBox(details, 0.08, 1.65, 0.1, mats.iron, gx, 1.54, 3.24);
      }
      addBox(details, 1.38, 0.1, 0.1, mats.iron, 0, 1.85, 3.24);
      addBox(details, 1.38, 0.1, 0.1, mats.iron, 0, 1.35, 3.24);
      // Heraldic crest above gate
      addBox(details, 0.62, 0.74, 0.14, team, 0, 2.75, 3.24);
      addBox(details, 0.24, 0.28, 0.18, mats.gold, 0, 2.78, 3.26);
      // Warm gatehouse braziers
      for (const lx of [-1.35, 1.35]) {
        addCyl(details, 0.18, 0.12, 0.45, mats.iron, lx, 1.85, 3.12, 6);
        addBox(details, 0.26, 0.36, 0.26, mats.glowWarm, lx, 2.22, 3.12);
      }
      // Glowing arched keep windows
      for (const wx of [-0.95, 0, 0.95]) {
        addBox(details, 0.36, 0.66, 0.14, mats.glowWarm, wx, 4.45, 1.42);
      }
      // Royal waving standard + two smaller front banners
      bannerFlag = addBanner(details, 0, 7.9, -0.3, 2.2, team, mats.woodDark);
      addBanner(details, -2.95, 6.85, 2.6, 1.15, team, mats.woodDark);
      addBanner(details, 2.95, 6.85, 2.6, 1.15, team, mats.woodDark);
      smokeOrigin = new THREE.Vector3(-1.35, 5.5, -1.25);
      break;
    }

    case 'windmill': {
      scafR = level === 2 ? 1.55 : 1.38;
      scafH = level === 2 ? 4.1 : 3.45;
      addCyl(foundation, 1.32, 1.5, 0.42, mats.stoneDark, 0, 0.21, 0, 10);
      addCyl(foundation, 1.18, 1.32, 0.18, mats.stone, 0, 0.46, 0, 10);
      const bodyH = level === 2 ? 3.2 : 2.7;
      addCyl(walls, level === 2 ? 0.8 : 0.72, level === 2 ? 1.2 : 1.08, bodyH, level === 2 ? mats.plaster : mats.stone, 0, 0.48 + bodyH / 2, 0, 10);
      // Timber balcony collar around upper mill
      addCyl(details, level === 2 ? 0.94 : 0.86, level === 2 ? 0.88 : 0.8, 0.16, mats.woodDark, 0, 0.48 + bodyH - 0.55, 0, 10);
      // Conical tiled cap + brass finial
      addCone(roof, level === 2 ? 1.08 : 0.96, 1.28, level === 2 ? mats.roofRed : mats.woodDark, 0, 0.48 + bodyH + 0.56, 0, 10);
      addCyl(details, 0.06, 0.06, 0.34, mats.gold, 0, 0.48 + bodyH + 1.3, 0, 6);
      // Framed door + stone lintel + glowing window + grain sacks
      addBox(details, 0.68, 1.02, 0.16, mats.stoneDark, 0, 0.92, level === 2 ? 1.08 : 0.96);
      addBox(details, 0.5, 0.88, 0.2, mats.woodDark, 0, 0.86, level === 2 ? 1.13 : 1.01);
      addBox(details, 0.32, 0.36, 0.14, level === 2 ? mats.glowWarm : mats.clothDark, 0, 2.24, level === 2 ? 0.88 : 0.8);
      addBox(details, 0.42, 0.08, 0.18, mats.woodDark, 0, 2.02, level === 2 ? 0.88 : 0.8);
      // Stacked flour sacks beside entrance
      addCyl(details, 0.16, 0.2, 0.32, mats.clothWhite, 0.92, 0.32, 0.72, 6);
      addCyl(details, 0.14, 0.18, 0.28, mats.roofThatch, 1.12, 0.28, 0.52, 6);
      // Rotating windmill sails with timber cross-lattice ribbing!
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.48 + bodyH - 0.18, level === 2 ? 0.92 : 0.84);
      const bladeLen = level === 2 ? 2.3 : 1.94;
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        arm.rotation.z = (i * Math.PI) / 2;
        addBox(arm, 0.12, bladeLen, 0.1, mats.woodDark, 0, bladeLen / 2, 0);
        addBox(arm, 0.54, bladeLen * 0.74, 0.04, level === 2 ? mats.gold : mats.clothWhite, 0.3, bladeLen * 0.58, 0.02);
        // Lattice cross bars on sail
        for (let r = 0; r < 3; r++) {
          addBox(arm, 0.58, 0.05, 0.06, mats.woodDark, 0.3, bladeLen * (0.35 + r * 0.22), 0.05);
        }
        pivot.add(arm);
      }
      addCyl(pivot, 0.22, 0.25, 0.34, lv2Accent, 0, 0, 0.05, 8);
      details.add(pivot);
      sailPivot = pivot;
      break;
    }

    case 'builder_hut': {
      scafR = 1.6;
      scafH = 2.2;
      addBox(foundation, 2.7, 0.3, 2.4, mats.stoneDark, 0, 0.15, 0);
      addBox(walls, 2.4, 1.35, 2.0, mats.wood, 0, 0.95, 0);
      addCone(roof, 1.95, 1.25, mats.roofThatch, 0, 2.2, 0, 4, Math.PI / 4);
      addBox(details, 0.55, 0.95, 0.16, mats.woodDark, 0, 0.78, 1.02);
      addBox(details, 0.7, 0.35, 0.55, mats.wood, 1.45, 0.4, 0.45); // timber stack
      addBox(details, 0.4, 0.4, 0.4, team, -1.0, 1.35, 0.85);
      break;
    }

    case 'house': {
      scafR = 1.65;
      scafH = level === 2 ? 3.2 : 2.3;
      addBox(foundation, 2.68, 0.38, 2.34, mats.stoneDark, 0, 0.19, 0);
      addBox(foundation, 2.48, 0.1, 2.14, mats.stone, 0, 0.4, 0);
      addBox(walls, 2.32, level === 2 ? 2.15 : 1.4, 1.96, mats.plaster, 0, level === 2 ? 1.4 : 1.02, 0);
      // Half-timbered horizontal & vertical framing beams + roof eaves
      addBox(walls, 2.4, 0.16, 2.04, mats.woodDark, 0, 1.56, 0);
      for (const bx of [-1.12, 1.12]) {
        addBox(walls, 0.16, level === 2 ? 2.15 : 1.42, 0.16, mats.woodDark, bx, level === 2 ? 1.4 : 1.02, 0.96);
        addBox(walls, 0.16, level === 2 ? 2.15 : 1.42, 0.16, mats.woodDark, bx, level === 2 ? 1.4 : 1.02, -0.96);
      }
      addBox(walls, 0.12, level === 2 ? 1.6 : 1.2, 0.14, mats.woodDark, 0.15, level === 2 ? 1.3 : 1.02, 0.96);
      // Overhanging roof with trim fascia
      addCone(roof, 2.1, 1.38, roofMat, 0, level === 2 ? 3.12 : 2.36, 0, 4, Math.PI / 4);
      addBox(roof, 2.46, 0.1, 2.1, mats.woodDark, 0, level === 2 ? 2.45 : 1.7, 0);
      // Framed doorway + step + glowing shuttered window + flower box
      addBox(details, 0.68, 0.12, 0.36, mats.stone, -0.35, 0.4, 1.08);
      addBox(details, 0.56, 0.96, 0.14, mats.woodDark, -0.35, 0.82, 0.98);
      addBox(details, 0.42, 0.42, 0.12, mats.glowWarm, 0.58, level === 2 ? 1.96 : 1.12, 0.98);
      addBox(details, 0.12, 0.44, 0.1, mats.woodDark, 0.33, level === 2 ? 1.96 : 1.12, 1.02);
      addBox(details, 0.12, 0.44, 0.1, mats.woodDark, 0.83, level === 2 ? 1.96 : 1.12, 1.02);
      addBox(details, 0.54, 0.12, 0.18, mats.wood, 0.58, level === 2 ? 1.72 : 0.88, 1.04);
      // Stone chimney stack with rim
      addBox(details, 0.42, 1.1, 0.42, mats.stoneDark, -0.82, level === 2 ? 2.98 : 2.22, -0.45);
      addBox(details, 0.56, 0.15, 0.56, mats.stone, -0.82, level === 2 ? 3.54 : 2.78, -0.45);
      smokeOrigin = new THREE.Vector3(-0.82, level === 2 ? 3.65 : 2.86, -0.45);
      break;
    }

    case 'tower':
    case 'watchtower': {
      const tall = type === 'watchtower';
      const h = tall ? (level === 2 ? 5.4 : 4.25) : 3.15;
      const r = tall ? (level === 2 ? 1.18 : 1.04) : 0.9;
      scafR = 1.45;
      scafH = h + 0.6;
      addCyl(foundation, r + 0.34, r + 0.52, 0.56, mats.stoneDark, 0, 0.28, 0, 12);
      addCyl(foundation, r + 0.2, r + 0.34, 0.22, mats.stone, 0, 0.6, 0, 12);
      addCyl(walls, r * 0.94, r * 1.1, h, mats.stone, 0, 0.5 + h / 2, 0, 12);
      // Machicolated stone parapet ring + corbel teeth
      addCyl(roof, r + 0.36, r + 0.18, 0.54, mats.stoneDark, 0, 0.5 + h + 0.15, 0, 12);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        addBox(details, 0.24, 0.34, 0.24, mats.stone, Math.cos(a) * (r + 0.26), 0.5 + h + 0.5, Math.sin(a) * (r + 0.26));
      }
      addCone(roof, r + 0.44, tall ? 1.68 : 1.24, level === 2 ? mats.gold : roofMat, 0, 0.5 + h + (tall ? 1.2 : 0.98), 0, 12);
      addCyl(details, 0.08, 0.08, 0.34, mats.gold, 0, 0.5 + h + (tall ? 2.15 : 1.68), 0, 6);
      // Warm arched watch windows & door
      addBox(details, 0.36, 0.68, 0.16, mats.glowWarm, 0, h * 0.72, r * 0.98);
      addBox(details, 0.46, 0.88, 0.18, mats.woodDark, 0, 0.92, r * 1.04);
      bannerFlag = addBanner(details, 0, 0.5 + h + (tall ? 2.08 : 1.54), 0, 1.18, team, mats.woodDark);
      break;
    }

    case 'outpost': {
      scafR = 2.4;
      scafH = 3.8;
      addBox(foundation, 4.4, 0.45, 4.0, mats.stoneDark, 0, 0.22, 0);
      addBox(walls, 3.8, 2.2, 3.4, mats.stone, 0, 1.5, 0);
      addBox(walls, 1.8, 3.4, 1.8, mats.stoneDark, 0, 2.1, -0.35);
      addCone(roof, 1.65, 1.3, roofMat, 0, 4.4, -0.35, 4, Math.PI / 4);
      addBox(details, 1.1, 1.25, 0.22, mats.woodDark, 0, 1.05, 1.72);
      bannerFlag = addBanner(details, 0, 5.0, -0.35, 1.45, team, mats.woodDark);
      break;
    }

    case 'barracks': {
      scafR = 2.6;
      scafH = 3.4;
      addBox(foundation, 4.6, 0.38, 3.4, mats.stoneDark, 0, 0.19, 0);
      addBox(walls, 4.2, 1.9, 2.8, mats.stone, 0, 1.3, 0);
      addCone(roof, 3.25, 1.45, roofMat, 0, 2.95, 0, 4, Math.PI / 4);
      // Team heraldic door + crossed shields
      addBox(details, 1.05, 1.3, 0.2, mats.woodDark, 0, 1.0, 1.42);
      addCyl(details, 0.38, 0.38, 0.12, team, -1.2, 1.4, 1.45, 6).rotation.x = Math.PI / 2;
      addCyl(details, 0.38, 0.38, 0.12, team, 1.2, 1.4, 1.45, 6).rotation.x = Math.PI / 2;
      bannerFlag = addBanner(details, 1.8, 2.4, 1.2, 1.6, team, mats.woodDark);
      break;
    }

    case 'stables': {
      scafR = 2.5;
      scafH = 2.8;
      addBox(foundation, 4.4, 0.28, 3.2, mats.woodDark, 0, 0.14, 0);
      addBox(walls, 3.8, 1.65, 2.2, mats.wood, 0, 1.05, -0.3);
      addCone(roof, 2.9, 1.25, mats.roofThatch, 0, 2.5, -0.3, 4, Math.PI / 4);
      // Wooden corral fence + golden hay bale
      addBox(details, 3.8, 0.48, 0.12, mats.woodDark, 0, 0.5, 1.45);
      addBox(details, 0.12, 0.48, 1.2, mats.woodDark, -1.85, 0.5, 0.85);
      addBox(details, 0.12, 0.48, 1.2, mats.woodDark, 1.85, 0.5, 0.85);
      addCyl(details, 0.42, 0.42, 0.72, mats.roofThatch, 1.15, 0.5, 1.0, 6).rotation.z = Math.PI / 2;
      break;
    }

    case 'siege_workshop': {
      scafR = 2.7;
      scafH = 3.5;
      addBox(foundation, 4.8, 0.38, 3.6, mats.stoneDark, 0, 0.19, 0);
      addBox(walls, 4.2, 2.0, 2.8, mats.woodDark, 0, 1.35, -0.2);
      addCone(roof, 3.3, 1.35, mats.roofSlate, 0, 3.0, -0.2, 4, Math.PI / 4);
      // Timber crane arm
      const crane = new THREE.Group();
      crane.position.set(1.6, 1.6, 1.2);
      addBox(crane, 0.25, 2.4, 0.25, mats.wood, 0, 1.0, 0);
      addBox(crane, 2.1, 0.2, 0.2, mats.wood, 0.9, 2.1, 0);
      details.add(crane);
      craneArm = crane;
      addBox(details, 0.8, 0.45, 0.8, mats.iron, -1.4, 0.55, 1.3);
      break;
    }

    case 'harbor': {
      scafR = 2.8;
      scafH = 3.2;
      addBox(foundation, 5.2, 0.42, 4.0, mats.woodDark, 0, 0.21, 0);
      // Wooden dock pier extending forward with mooring bollards
      addBox(foundation, 2.3, 0.3, 2.5, mats.wood, 0, 0.25, 2.75);
      for (const [bx, bz] of [[-0.9, 3.6], [0.9, 3.6], [-0.9, 2.2], [0.9, 2.2]]) {
        addCyl(details, 0.11, 0.13, 0.55, mats.woodDark, bx, 0.55, bz, 6);
      }
      addBox(walls, 3.0, 1.85, 2.2, mats.wood, -0.6, 1.25, -0.4);
      addCone(roof, 2.48, 1.24, roofMat, -0.6, 2.78, -0.4, 4, Math.PI / 4);
      // Harbor crane + cargo crates + barrel + glowing dock lantern
      addCyl(details, 0.12, 0.14, 2.5, mats.woodDark, 1.5, 1.45, 1.2, 6);
      addBox(details, 1.85, 0.15, 0.15, mats.woodDark, 1.5, 2.6, 1.9);
      addBox(details, 0.62, 0.52, 0.56, mats.wood, 1.5, 0.65, -0.3);
      addCyl(details, 0.24, 0.22, 0.52, mats.woodDark, 1.85, 0.65, 0.42, 8);
      addBox(details, 0.24, 0.28, 0.24, mats.glowWarm, 0.9, 1.0, 3.6);
      bannerFlag = addBanner(details, -0.6, 3.32, -0.4, 1.25, team, mats.woodDark);
      break;
    }

    case 'sea_mine': {
      scafR = 0.9;
      scafH = 1.0;
      const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), mats.iron);
      body.position.set(0, 0.4, 0);
      walls.add(body);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const spike = addCyl(details, 0.04, 0.12, 0.5, mats.steel, Math.cos(a) * 0.78, 0.48, Math.sin(a) * 0.78, 5);
        spike.rotation.z = Math.PI / 2;
        spike.rotation.y = -a;
      }
      addCyl(details, 0.16, 0.16, 0.25, mats.glowWarm, 0, 1.15, 0, 6);
      break;
    }

    case 'hospital': {
      scafR = 2.4;
      scafH = level === 2 ? 3.8 : 3.0;
      addBox(foundation, 4.2, 0.35, 3.4, mats.stoneDark, 0, 0.18, 0);
      addBox(walls, 3.7, level === 2 ? 2.3 : 1.75, 2.8, mats.clothWhite, 0, level === 2 ? 1.5 : 1.2, 0);
      addCone(roof, 2.85, 1.3, mats.roofRed, 0, level === 2 ? 3.3 : 2.7, 0, 4, Math.PI / 4);
      // Glowing sanctuary cross
      addBox(details, 0.95, 0.24, 0.16, mats.glowCyan, 0, level === 2 ? 1.9 : 1.55, 1.44);
      addBox(details, 0.24, 0.95, 0.16, mats.glowCyan, 0, level === 2 ? 1.9 : 1.55, 1.44);
      break;
    }

    case 'spell_factory': {
      scafR = 2.1;
      scafH = 4.6;
      addCyl(foundation, 2.02, 2.28, 0.48, mats.stoneDark, 0, 0.24, 0, 8);
      addCyl(walls, 1.15, 1.58, 3.1, mats.stone, 0, 1.92, 0, 8);
      addCone(roof, 1.62, 1.78, mats.roofSlate, 0, 4.28, 0, 8);
      // Glowing arcane rune ring hovering around spire
      const runeRing = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.08, 6, 20), mats.glowArcane);
      runeRing.rotation.x = Math.PI / 2;
      runeRing.position.set(0, 3.1, 0);
      details.add(runeRing);
      // Floating glowing arcane crystal!
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), mats.glowArcane);
      crystal.position.set(0, 5.55, 0);
      details.add(crystal);
      arcaneCrystal = crystal;
      break;
    }

    case 'armory': {
      scafR = 2.3;
      scafH = 3.2;
      addBox(foundation, 4.1, 0.38, 3.3, mats.stoneDark, 0, 0.19, 0);
      addBox(walls, 3.4, 1.8, 2.6, mats.stoneDark, 0, 1.25, 0);
      addCone(roof, 2.7, 1.24, mats.roofSlate, 0, 2.72, 0, 4, Math.PI / 4);
      // Forge chimney + glowing furnace + outdoor blacksmith anvil on stump
      addBox(details, 0.72, 2.45, 0.72, mats.stone, -1.15, 2.12, -0.7);
      addBox(details, 0.88, 0.16, 0.88, mats.stoneDark, -1.15, 3.38, -0.7);
      addBox(details, 0.94, 0.68, 0.22, mats.glowWarm, 0.5, 0.85, 1.32);
      addCyl(details, 0.22, 0.26, 0.42, mats.woodDark, 1.65, 0.5, 1.15, 6);
      addBox(details, 0.44, 0.18, 0.24, mats.iron, 1.65, 0.78, 1.15);
      smokeOrigin = new THREE.Vector3(-1.15, 3.55, -0.7);
      break;
    }
  }

  const scaffold = buildScaffold(scafR, scafH, mats.scaffold);
  scaffold.visible = false;
  root.add(scaffold);
  enableShadows(root, true, true);

  return {
    root,
    foundation,
    walls,
    roof,
    details,
    scaffold,
    sailPivot,
    bannerFlag,
    arcaneCrystal,
    craneArm,
    smokeOrigin,
    level,
    hitMaterials: [mats.stone],
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    },
  };
}

/**
 * Progressive 3D construction assembly animation driven directly by buildProgress (0..1)
 */
export function applyBuildingConstructionStage(rig: BuildingRig, progress: number, underConstruction: boolean): void {
  if (!underConstruction || progress >= 1) {
    rig.foundation.visible = true;
    rig.walls.visible = true;
    rig.roof.visible = true;
    rig.details.visible = true;
    rig.scaffold.visible = false;
    rig.foundation.scale.set(1, 1, 1);
    rig.walls.scale.set(1, 1, 1);
    rig.roof.scale.set(1, 1, 1);
    rig.roof.position.y = 0;
    rig.details.scale.set(1, 1, 1);
    return;
  }

  rig.scaffold.visible = true;
  // 0..25%: foundation rises
  const fT = Math.min(1, Math.max(0.08, progress / 0.25));
  rig.foundation.visible = true;
  rig.foundation.scale.set(1, fT, 1);

  // 20..65%: walls assemble upward
  const wT = Math.min(1, Math.max(0, (progress - 0.18) / 0.45));
  rig.walls.visible = wT > 0.02;
  rig.walls.scale.set(1, Math.max(0.05, wT), 1);

  // 58..88%: roof settles onto walls
  const rT = Math.min(1, Math.max(0, (progress - 0.56) / 0.3));
  rig.roof.visible = rT > 0.02;
  rig.roof.scale.set(1, Math.max(0.05, rT), 1);
  rig.roof.position.y = (1 - rT) * 1.4;

  // 84..100%: decorative details & banners pop in
  const dT = Math.min(1, Math.max(0, (progress - 0.82) / 0.18));
  rig.details.visible = dT > 0.05;
  rig.details.scale.setScalar(Math.max(0.1, dT));
}

// =========================================================================
// 3D UNIT MODELS (Articulated low-poly characters, horses, siege, naval, air)
// =========================================================================

export interface UnitRig {
  root: THREE.Group;
  body: THREE.Group;
  head?: THREE.Object3D;
  legL?: THREE.Object3D;
  legR?: THREE.Object3D;
  armL?: THREE.Object3D;
  armR?: THREE.Object3D;
  siegeArm?: THREE.Object3D;
  sail?: THREE.Object3D;
  selectionRing: THREE.Mesh;
  holdZRing: THREE.Mesh;
  auraRing?: THREE.Mesh;
  teamColorHex: string;
  dispose: () => void;
}

const _ringGeoCache = new Map<string, THREE.RingGeometry>();
function getRingGeo(inner: number, outer: number): THREE.RingGeometry {
  const k = `${inner.toFixed(2)}_${outer.toFixed(2)}`;
  let g = _ringGeoCache.get(k);
  if (!g) {
    g = new THREE.RingGeometry(inner, outer, 24);
    g.rotateX(-Math.PI / 2);
    _ringGeoCache.set(k, g);
  }
  return g;
}

export function createUnitRig(
  type: UnitType,
  faction: Faction,
  isGuard: boolean,
  playerColor: string,
  mats: MaterialLib,
  cosmetics?: CosmeticVisuals
): UnitRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const teamHex = isGuard ? '#d97706' : faction === 'player' ? (cosmetics?.soldierColor || playerColor) : '#dc2626';
  const team = mats.teamMat(teamHex);
  const weaponMat = faction === 'player' && cosmetics?.weaponColor ? mats.teamMat(cosmetics.weaponColor) : mats.steel;

  let head: THREE.Object3D | undefined;
  let legL: THREE.Object3D | undefined;
  let legR: THREE.Object3D | undefined;
  let armL: THREE.Object3D | undefined;
  let armR: THREE.Object3D | undefined;
  let siegeArm: THREE.Object3D | undefined;
  let sail: THREE.Object3D | undefined;
  let auraRing: THREE.Mesh | undefined;
  let ringR = 0.62;

  if (type === 'balloon') {
    ringR = 1.1;
    // Floating hot-air balloon suspended above basket!
    const basket = addBox(body, 0.72, 0.48, 0.72, mats.wood, 0, 2.2, 0);
    basket.castShadow = true;
    for (const [rx, rz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
      addCyl(body, 0.03, 0.03, 1.35, mats.woodDark, rx, 3.0, rz, 4);
    }
    const env = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), team);
    env.position.set(0, 4.35, 0);
    env.scale.set(1, 1.18, 1);
    body.add(env);
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.11, 5, 12), mats.gold);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 4.35, 0);
    body.add(band);
  } else if (
    type === 'fishing_boat' ||
    type === 'transport_ship' ||
    type === 'attack_ship' ||
    type === 'siege_ferry' ||
    type === 'battleship'
  ) {
    ringR = type === 'battleship' ? 1.85 : 1.45;
    const len = type === 'battleship' ? 3.2 : type === 'siege_ferry' ? 2.6 : type === 'transport_ship' ? 2.4 : 1.9;
    const wid = type === 'siege_ferry' ? 1.55 : type === 'battleship' ? 1.4 : 1.05;
    // Wooden hull
    addBox(body, wid, 0.48, len * 0.72, mats.woodDark, 0, 0.24, 0);
    const bow = addCone(body, wid * 0.56, len * 0.36, mats.woodDark, 0, 0.28, len * 0.52, 4, Math.PI / 4);
    bow.rotation.x = Math.PI / 2;
    // Deck
    addBox(body, wid * 0.85, 0.1, len * 0.65, mats.wood, 0, 0.52, 0);
    if (type === 'battleship') {
      addBox(body, wid * 1.12, 0.22, 0.32, mats.iron, 0, 0.64, -0.35);
      addBox(body, wid * 1.12, 0.22, 0.32, mats.iron, 0, 0.64, 0.4);
    }
    if (type !== 'siege_ferry') {
      addCyl(body, 0.06, 0.08, 2.5, mats.woodDark, 0, 1.7, 0, 5);
      const s = addBox(body, wid * 1.18, 1.35, 0.08, mats.clothWhite, 0, 1.85, 0.15);
      addBox(s, wid * 0.55, 0.35, 0.1, team, 0, 0, 0.02);
      sail = s;
    } else {
      addBox(body, wid * 0.9, 0.14, 0.7, mats.gold, 0, 0.58, len * 0.35);
    }
  } else if (
    type === 'catapult' ||
    type === 'trebuchet' ||
    type === 'ballista' ||
    type === 'war_wagon' ||
    type === 'battering_ram'
  ) {
    ringR = type === 'trebuchet' || type === 'battering_ram' ? 1.4 : 1.15;
    // Base wooden carriage + 4 iron-rimmed wheels
    addBox(body, 1.35, 0.24, 1.9, mats.woodDark, 0, 0.48, 0);
    for (const [wx, wz] of [[-0.78, -0.68], [0.78, -0.68], [-0.78, 0.68], [0.78, 0.68]]) {
      const wh = addCyl(body, 0.36, 0.36, 0.18, mats.wood, wx, 0.36, wz, 8);
      wh.rotation.z = Math.PI / 2;
    }
    if (type === 'war_wagon') {
      addBox(body, 1.38, 0.92, 1.85, team, 0, 1.05, 0);
      addCone(body, 1.15, 0.68, mats.clothWhite, 0, 1.8, 0, 4, Math.PI / 4);
    } else if (type === 'battering_ram') {
      addCone(body, 1.25, 0.95, mats.woodDark, 0, 1.25, 0, 4, Math.PI / 4);
      const ram = new THREE.Group();
      ram.position.set(0, 0.8, 0);
      addCyl(ram, 0.18, 0.2, 2.3, mats.iron, 0, 0, 0.25, 6).rotation.x = Math.PI / 2;
      addCone(ram, 0.24, 0.42, mats.steel, 0, 0, 1.45, 6).rotation.x = Math.PI / 2;
      body.add(ram);
      siegeArm = ram;
    } else if (type === 'ballista') {
      addBox(body, 0.26, 0.22, 1.65, mats.wood, 0, 0.86, 0.1);
      const bowPivot = new THREE.Group();
      bowPivot.position.set(0, 0.95, 0.45);
      addBox(bowPivot, 1.85, 0.16, 0.16, mats.gold, 0, 0, 0);
      addCyl(bowPivot, 0.05, 0.06, 1.35, mats.steel, 0, 0.05, 0.25, 5).rotation.x = Math.PI / 2;
      body.add(bowPivot);
      siegeArm = bowPivot;
    } else if (type === 'trebuchet') {
      // Tall A-frame
      addBox(body, 0.18, 2.2, 0.18, mats.wood, -0.5, 1.45, 0);
      addBox(body, 0.18, 2.2, 0.18, mats.wood, 0.5, 1.45, 0);
      const armPivot = new THREE.Group();
      armPivot.position.set(0, 2.4, 0);
      addBox(armPivot, 0.16, 0.16, 2.6, mats.wood, 0, 0, -0.2);
      addBox(armPivot, 0.55, 0.65, 0.55, mats.iron, 0, -0.45, 0.92); // counterweight
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mats.stoneDark);
      stone.position.set(0, 0.12, -1.4);
      armPivot.add(stone);
      body.add(armPivot);
      siegeArm = armPivot;
    } else {
      // Catapult with throwing bucket!
      addBox(body, 0.2, 0.85, 0.2, mats.wood, -0.45, 0.85, 0.2);
      addBox(body, 0.2, 0.85, 0.2, mats.wood, 0.45, 0.85, 0.2);
      const armPivot = new THREE.Group();
      armPivot.position.set(0, 1.0, 0.1);
      addBox(armPivot, 0.18, 0.18, 1.95, mats.wood, 0, 0, -0.6);
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), mats.stone);
      boulder.position.set(0, 0.22, -1.45);
      armPivot.add(boulder);
      body.add(armPivot);
      siegeArm = armPivot;
    }
  } else if (type === 'horse_basic' || type === 'horse_fast' || type === 'horse_strong' || type === 'knight') {
    ringR = type === 'knight' ? 0.95 : 0.85;
    const hMat =
      type === 'horse_fast' ? mats.horseWhite : type === 'horse_strong' ? mats.horseBlack : mats.horseBrown;
    // Horse torso + sculpted neck + head + mane + tail
    addBox(body, 0.66, 0.62, 1.38, hMat, 0, 0.88, 0);
    addBox(body, 0.38, 0.68, 0.45, hMat, 0, 1.32, 0.56).rotation.x = 0.35;
    addBox(body, 0.14, 0.52, 0.16, mats.clothDark, 0, 1.44, 0.38).rotation.x = 0.35; // mane
    addBox(body, 0.34, 0.34, 0.56, hMat, 0, 1.56, 0.84);
    addBox(body, 0.12, 0.42, 0.14, mats.clothDark, 0, 0.92, -0.74).rotation.x = -0.35; // tail
    // Legs (animated pairs) with hooves
    const lGroup = new THREE.Group();
    lGroup.position.set(0, 0.62, 0.45);
    addBox(lGroup, 0.16, 0.62, 0.16, hMat, -0.22, -0.31, 0);
    addBox(lGroup, 0.16, 0.62, 0.16, hMat, 0.22, -0.31, 0);
    addBox(lGroup, 0.18, 0.1, 0.18, mats.clothDark, -0.22, -0.58, 0);
    addBox(lGroup, 0.18, 0.1, 0.18, mats.clothDark, 0.22, -0.58, 0);
    body.add(lGroup);
    legL = lGroup;

    const rGroup = new THREE.Group();
    rGroup.position.set(0, 0.62, -0.45);
    addBox(rGroup, 0.16, 0.62, 0.16, hMat, -0.22, -0.31, 0);
    addBox(rGroup, 0.16, 0.62, 0.16, hMat, 0.22, -0.31, 0);
    addBox(rGroup, 0.18, 0.1, 0.18, mats.clothDark, -0.22, -0.58, 0);
    addBox(rGroup, 0.18, 0.1, 0.18, mats.clothDark, 0.22, -0.58, 0);
    body.add(rGroup);
    legR = rGroup;

    if (type === 'knight') {
      // Saddle cloth + horse chest barding plate + armored knight rider + pauldrons + lance pennant!
      addBox(body, 0.74, 0.36, 0.72, team, 0, 1.05, 0);
      addBox(body, 0.7, 0.36, 0.16, mats.steel, 0, 0.94, 0.72); // steel barding chest plate
      addBox(body, 0.48, 0.62, 0.36, mats.steel, 0, 1.56, -0.04);
      addBox(body, 0.24, 0.22, 0.28, mats.steel, -0.32, 1.76, -0.04); // pauldron L
      addBox(body, 0.24, 0.22, 0.28, mats.steel, 0.32, 1.76, -0.04); // pauldron R
      const helm = addBox(body, 0.35, 0.36, 0.35, mats.steel, 0, 2.04, -0.04);
      addBox(helm, 0.26, 0.08, 0.06, mats.clothDark, 0, 0.02, 0.19); // visor slit
      addBox(helm, 0.12, 0.28, 0.34, team, 0, 0.22, -0.05); // plume
      head = helm;
      const lanceArm = new THREE.Group();
      lanceArm.position.set(0.32, 1.62, 0);
      addCyl(lanceArm, 0.035, 0.06, 2.25, weaponMat, 0, 0, 0.88, 6).rotation.x = Math.PI / 2;
      addBox(lanceArm, 0.04, 0.26, 0.44, team, 0, -0.1, 1.38); // lance pennant flag
      body.add(lanceArm);
      armR = lanceArm;
    }
  } else {
    // Articulated Low-Poly Medieval Humanoid Rig
    const scale = type === 'king' ? 1.18 : 1.0;
    body.scale.setScalar(scale);
    ringR = type === 'king' ? 0.82 : 0.62;

    const torsoMat =
      type === 'medic'
        ? mats.clothWhite
        : type === 'rogue'
          ? mats.clothDark
          : type === 'wizard'
            ? mats.roofBlue
            : team;

    const lLeg = new THREE.Group();
    lLeg.position.set(-0.14, 0.46, 0);
    addBox(lLeg, 0.18, 0.46, 0.2, mats.clothDark, 0, -0.23, 0);
    body.add(lLeg);
    legL = lLeg;

    const rLeg = new THREE.Group();
    rLeg.position.set(0.14, 0.46, 0);
    addBox(rLeg, 0.18, 0.46, 0.2, mats.clothDark, 0, -0.23, 0);
    body.add(rLeg);
    legR = rLeg;

    addBox(body, 0.5, 0.58, 0.32, torsoMat, 0, 0.74, 0);
    // Belt + brass buckle
    addBox(body, 0.52, 0.1, 0.34, mats.woodDark, 0, 0.54, 0);
    addBox(body, 0.14, 0.11, 0.06, mats.gold, 0, 0.54, 0.17);
    // Shoulder pauldrons for armored units & King
    if (type === 'king' || type === 'swordsman' || type === 'shieldman' || type === 'spearman' || type === 'outpost_guard') {
      addBox(body, 0.2, 0.16, 0.26, type === 'king' ? mats.gold : mats.steel, -0.32, 0.99, 0);
      addBox(body, 0.2, 0.16, 0.26, type === 'king' ? mats.gold : mats.steel, 0.32, 0.99, 0);
    }
    // Quiver on back for archer units
    if (type === 'archer' || type === 'longbowman' || type === 'crossbowman') {
      addCyl(body, 0.08, 0.07, 0.44, mats.woodDark, 0.12, 0.82, -0.22, 6).rotation.z = -0.35;
    }

    // Head + role-specific headgear
    const hGroup = new THREE.Group();
    hGroup.position.set(0, 1.2, 0);
    addBox(hGroup, 0.34, 0.34, 0.34, mats.skin, 0, 0, 0);
    if (type === 'king') {
      addCyl(hGroup, 0.22, 0.19, 0.22, mats.gold, 0, 0.25, 0, 6);
      // Royal cape with gold trim
      addBox(body, 0.54, 0.72, 0.08, team, 0, 0.68, -0.2).rotation.x = 0.22;
      addBox(body, 0.56, 0.08, 0.09, mats.gold, 0, 0.34, -0.27).rotation.x = 0.22;
      auraRing = new THREE.Mesh(
        getRingGeo(9.5, 9.75),
        new THREE.MeshBasicMaterial({ color: cosmetics?.vfxColor ? new THREE.Color(cosmetics.vfxColor) : 0xfbbf24, transparent: true, opacity: 0.24, depthWrite: false })
      );
      auraRing.position.y = 0.06;
      root.add(auraRing);
    } else if (type === 'swordsman' || type === 'spearman' || type === 'shieldman' || type === 'outpost_guard') {
      addCyl(hGroup, 0.19, 0.23, 0.2, mats.steel, 0, 0.18, 0, 8);
      addBox(hGroup, 0.24, 0.07, 0.06, mats.clothDark, 0, 0.08, 0.19); // visor slot
    } else if (type === 'wizard') {
      addCyl(hGroup, 0.34, 0.34, 0.06, mats.roofBlue, 0, 0.16, 0, 8); // hat brim
      addCone(hGroup, 0.26, 0.62, mats.roofBlue, 0, 0.44, 0, 8);
    } else if (type === 'rogue') {
      addBox(hGroup, 0.38, 0.24, 0.38, mats.clothDark, 0, 0.14, -0.02);
    } else if (type === 'builder' || type === 'repairer') {
      addBox(hGroup, 0.37, 0.16, 0.37, mats.wood, 0, 0.16, 0);
    }
    body.add(hGroup);
    head = hGroup;

    // Left Arm (shield / offhand)
    const lArm = new THREE.Group();
    lArm.position.set(-0.34, 0.94, 0);
    addBox(lArm, 0.15, 0.42, 0.16, torsoMat, 0, -0.18, 0);
    if (type === 'shieldman') {
      addBox(lArm, 0.12, 0.88, 0.56, mats.steel, -0.14, -0.14, 0.2);
      addBox(lArm, 0.14, 0.2, 0.2, mats.gold, -0.16, -0.12, 0.2);
    } else if (type === 'swordsman' || type === 'outpost_guard') {
      addBox(lArm, 0.1, 0.5, 0.4, team, -0.1, -0.15, 0.15);
      addBox(lArm, 0.12, 0.14, 0.14, mats.gold, -0.12, -0.14, 0.15);
    }
    body.add(lArm);
    armL = lArm;

    // Right Arm (weapon / hammer / bow / staff)
    const rArm = new THREE.Group();
    rArm.position.set(0.34, 0.94, 0);
    addBox(rArm, 0.15, 0.42, 0.16, torsoMat, 0, -0.18, 0);
    if (type === 'builder' || type === 'repairer') {
      addBox(rArm, 0.08, 0.52, 0.08, mats.woodDark, 0, -0.1, 0.22);
      addBox(rArm, 0.18, 0.18, 0.3, mats.iron, 0, 0.15, 0.22);
    } else if (type === 'swordsman' || type === 'rogue' || type === 'outpost_guard') {
      const blade = addBox(rArm, 0.06, 0.74, 0.11, weaponMat, 0, 0.14, 0.24);
      blade.rotation.x = 0.35;
      addBox(rArm, 0.22, 0.06, 0.09, mats.gold, 0, -0.14, 0.18); // crossguard
    } else if (type === 'spearman') {
      addCyl(rArm, 0.03, 0.04, 1.58, mats.woodDark, 0, 0.1, 0.42, 6).rotation.x = Math.PI / 2;
      addCone(rArm, 0.07, 0.24, weaponMat, 0, 0.1, 1.28, 4).rotation.x = Math.PI / 2;
    } else if (type === 'archer' || type === 'longbowman' || type === 'crossbowman') {
      addBox(rArm, 0.06, 0.68, 0.14, mats.wood, 0, -0.05, 0.32);
      addBox(rArm, 0.04, 0.05, 0.16, mats.woodDark, 0, 0.26, 0.28);
      addBox(rArm, 0.04, 0.05, 0.16, mats.woodDark, 0, -0.34, 0.28);
    } else if (type === 'wizard') {
      addCyl(rArm, 0.03, 0.04, 1.2, mats.woodDark, 0, 0.15, 0.16, 6);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mats.glowArcane);
      orb.position.set(0, 0.82, 0.16);
      rArm.add(orb);
    } else if (type === 'medic') {
      addBox(rArm, 0.22, 0.22, 0.22, mats.glowCyan, 0, -0.16, 0.18);
    }
    body.add(rArm);
    armR = rArm;
  }

  // Selection ring & Hold-Z ring (flat on ground plane)
  const selectionRing = new THREE.Mesh(
    getRingGeo(ringR, ringR + 0.14),
    new THREE.MeshBasicMaterial({ color: cosmetics?.vfxColor ? new THREE.Color(cosmetics.vfxColor) : 0x34d399, transparent: true, opacity: 0.92, depthWrite: false })
  );
  selectionRing.position.y = 0.08;
  selectionRing.visible = false;
  root.add(selectionRing);

  const holdZRing = new THREE.Mesh(
    getRingGeo(ringR + 0.25, ringR + 0.42),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9, depthWrite: false })
  );
  holdZRing.position.y = 0.09;
  holdZRing.visible = false;
  root.add(holdZRing);

  enableShadows(body, true, true);

  return {
    root,
    body,
    head,
    legL,
    legR,
    armL,
    armR,
    siegeArm,
    sail,
    selectionRing,
    holdZRing,
    auraRing,
    teamColorHex: teamHex,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (!Array.from(_ringGeoCache.values()).includes(m.geometry as THREE.RingGeometry)) {
            m.geometry.dispose();
          }
          if (m === selectionRing || m === holdZRing || m === auraRing) {
            (m.material as THREE.Material).dispose();
          }
        }
      });
    },
  };
}

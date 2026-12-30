import * as THREE from 'three';
import type { CosmeticItem } from './cosmetics';
import { createBuildingRig, createMaterialLib, createUnitRig, type MaterialLib } from './models3d';
import { createProceduralTexturePack, type ProceduralTexturePack } from './textures3d';

const THUMB_W = 220;
const THUMB_H = 152;

const thumbCache = new Map<string, string>();
const listeners = new Map<string, Set<(url: string) => void>>();
const queue: CosmeticItem[] = [];
const queuedIds = new Set<string>();

let activeRenderer: THREE.WebGLRenderer | null = null;
let activeScene: THREE.Scene | null = null;
let activeCamera: THREE.PerspectiveCamera | null = null;
let activeTex: ProceduralTexturePack | null = null;
let activeMats: MaterialLib | null = null;
let activeRaf = 0;

function ensureContext(): boolean {
  if (activeRenderer && activeScene && activeCamera && activeMats) return true;
  try {
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(1);
    renderer.setSize(THUMB_W, THUMB_H, false);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xe6ecf5, 0x3b2f24, 1.15));
    const key = new THREE.DirectionalLight(0xffe7ba, 2.3);
    key.position.set(5, 8, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x88b4de, 0.9);
    rim.position.set(-5, 4, -5);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(34, THUMB_W / THUMB_H, 0.1, 80);
    const tex = createProceduralTexturePack('meadow', 1);
    const mats = createMaterialLib(tex);

    activeRenderer = renderer;
    activeScene = scene;
    activeCamera = camera;
    activeTex = tex;
    activeMats = mats;
    return true;
  } catch {
    return false;
  }
}

function disposeContext(): void {
  if (activeRaf) {
    cancelAnimationFrame(activeRaf);
    activeRaf = 0;
  }
  activeMats?.dispose();
  activeTex?.dispose();
  if (activeRenderer) {
    activeRenderer.dispose();
    activeRenderer.forceContextLoss();
  }
  activeRenderer = null;
  activeScene = null;
  activeCamera = null;
  activeTex = null;
  activeMats = null;
}

function bakeSingle(item: CosmeticItem): string | null {
  if (!ensureContext() || !activeRenderer || !activeScene || !activeCamera || !activeMats) return null;

  const scene = activeScene;
  const camera = activeCamera;
  const mats = activeMats;

  const stage = new THREE.Group();
  const disposables: Array<() => void> = [];

  // Carved stone plinth
  const pedGeo = new THREE.CylinderGeometry(2.05, 2.32, 0.34, 22);
  const pedMat = new THREE.MeshStandardMaterial({ color: 0x312921, roughness: 0.9, metalness: 0.12 });
  const ped = new THREE.Mesh(pedGeo, pedMat);
  ped.position.y = -0.17;
  stage.add(ped);

  const rimGeo = new THREE.TorusGeometry(2.06, 0.045, 8, 28);
  rimGeo.rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.accent), roughness: 0.35, metalness: 0.72 });
  const pedRim = new THREE.Mesh(rimGeo, rimMat);
  stage.add(pedRim);

  disposables.push(() => {
    pedGeo.dispose();
    pedMat.dispose();
    rimGeo.dispose();
    rimMat.dispose();
  });

  const modelGrp = new THREE.Group();
  modelGrp.rotation.y = 0.42;
  stage.add(modelGrp);

  if (item.category === 'soldier_skin') {
    const knight = createUnitRig('knight', 'player', false, item.color, mats, {
      soldierColor: item.color,
      weaponColor: item.accent,
    });
    knight.root.position.set(-0.62, 0, 0.16);
    knight.root.scale.setScalar(1.32);
    knight.selectionRing.visible = false;
    knight.holdZRing.visible = false;

    const sword = createUnitRig('swordsman', 'player', false, item.color, mats, {
      soldierColor: item.color,
      weaponColor: item.accent,
    });
    sword.root.position.set(0.76, 0, -0.2);
    sword.root.rotation.y = -0.28;
    sword.root.scale.setScalar(1.22);
    sword.selectionRing.visible = false;
    sword.holdZRing.visible = false;

    modelGrp.add(knight.root, sword.root);
    disposables.push(() => knight.dispose(), () => sword.dispose());
    camera.position.set(0, 2.25, 5.15);
    camera.lookAt(0, 1.0, 0);
  } else if (item.category === 'castle_skin') {
    const rig = createBuildingRig('castle', 'player', 1, item.color, mats, {
      soldierColor: item.color,
      castleColor: item.color,
      bannerColor: item.accent,
    });
    rig.root.scale.setScalar(0.32);
    modelGrp.rotation.y = 0.56;
    modelGrp.add(rig.root);
    disposables.push(() => rig.dispose());
    camera.position.set(0, 3.85, 7.35);
    camera.lookAt(0, 1.15, 0);
  } else if (item.category === 'weapon_skin') {
    const soldier = createUnitRig('knight', 'player', false, '#475569', mats, {
      soldierColor: '#475569',
      weaponColor: item.color,
    });
    soldier.root.position.set(-0.6, 0, 0);
    soldier.root.scale.setScalar(1.32);
    soldier.selectionRing.visible = false;
    soldier.holdZRing.visible = false;

    const bladeGroup = new THREE.Group();
    bladeGroup.position.set(0.9, 1.38, 0.16);
    bladeGroup.rotation.z = -0.32;
    const bladeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.color), metalness: 0.88, roughness: 0.2 });
    const guardMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.accent), metalness: 0.78, roughness: 0.3 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x3b2819, roughness: 0.88 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.72, 0.05), bladeMat);
    blade.position.y = 0.68;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.35, 4), bladeMat);
    tip.position.y = 1.7;
    tip.rotation.y = Math.PI / 4;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.14), guardMat);
    guard.position.y = -0.18;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.45, 8), gripMat);
    grip.position.y = -0.44;
    bladeGroup.add(blade, tip, guard, grip);
    modelGrp.add(soldier.root, bladeGroup);
    disposables.push(() => {
      soldier.dispose();
      bladeMat.dispose();
      guardMat.dispose();
      gripMat.dispose();
      bladeGroup.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
      });
    });
    camera.position.set(0, 2.25, 5.2);
    camera.lookAt(0.08, 1.15, 0);
  } else if (item.category === 'banner') {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4b331e, roughness: 0.85 });
    const clothMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(item.color),
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(item.accent),
      metalness: 0.68,
      roughness: 0.3,
    });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 3.2, 8), poleMat);
    pole.position.set(-0.55, 1.6, 0);
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 8), trimMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0.2, 2.75, 0);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.9, 0.06), clothMat);
    flag.position.set(0.2, 1.8, 0);
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), trimMat);
    emblem.position.set(0.2, 1.9, 0.07);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.38, 6), trimMat);
    finial.position.set(-0.55, 3.36, 0);
    modelGrp.rotation.y = -0.32;
    modelGrp.add(pole, crossbar, flag, emblem, finial);
    disposables.push(() => {
      poleMat.dispose();
      clothMat.dispose();
      trimMat.dispose();
      [pole, crossbar, flag, emblem, finial].forEach((m) => m.geometry.dispose());
    });
    camera.position.set(0, 2.35, 5.2);
    camera.lookAt(0.05, 1.62, 0);
  } else if (item.category === 'vfx') {
    const king = createUnitRig('king', 'player', false, '#3b82f6', mats, {
      soldierColor: '#3b82f6',
      vfxColor: item.color,
    });
    king.root.scale.setScalar(1.42);
    king.selectionRing.visible = true;
    king.holdZRing.visible = false;
    const ringGeo = new THREE.TorusGeometry(1.42, 0.065, 10, 44);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(item.color),
      emissive: new THREE.Color(item.color),
      emissiveIntensity: 0.85,
      roughness: 0.28,
    });
    const fxRing = new THREE.Mesh(ringGeo, ringMat);
    fxRing.position.y = 0.08;
    modelGrp.add(king.root, fxRing);
    disposables.push(() => {
      king.dispose();
      ringGeo.dispose();
      ringMat.dispose();
    });
    camera.position.set(0, 2.65, 5.1);
    camera.lookAt(0, 0.92, 0);
  } else {
    disposables.forEach((fn) => fn());
    return null;
  }

  scene.add(stage);
  activeRenderer.clear();
  activeRenderer.render(scene, camera);
  let url: string | null = null;
  try {
    url = activeRenderer.domElement.toDataURL('image/png');
  } catch {
    url = null;
  }
  scene.remove(stage);
  disposables.forEach((fn) => fn());
  return url;
}

function pumpQueue(): void {
  activeRaf = 0;
  let count = 0;
  while (queue.length > 0 && count < 3) {
    const item = queue.shift()!;
    queuedIds.delete(item.id);
    if (thumbCache.has(item.id)) continue;
    const url = bakeSingle(item);
    if (url) {
      thumbCache.set(item.id, url);
      const set = listeners.get(item.id);
      if (set) {
        set.forEach((cb) => cb(url));
        listeners.delete(item.id);
      }
    }
    count += 1;
  }
  if (queue.length > 0) {
    activeRaf = requestAnimationFrame(pumpQueue);
  } else {
    // Immediately free temporary WebGL context once batch finishes!
    disposeContext();
  }
}

export function getCachedCosmeticThumb(itemId: string): string | null {
  return thumbCache.get(itemId) ?? null;
}

export function requestCosmeticThumb(item: CosmeticItem, onReady: (url: string) => void): () => void {
  if (item.category === 'profile_frame' || item.category === 'title') {
    return () => undefined;
  }
  const existing = thumbCache.get(item.id);
  if (existing) {
    onReady(existing);
    return () => undefined;
  }

  let set = listeners.get(item.id);
  if (!set) {
    set = new Set();
    listeners.set(item.id, set);
  }
  set.add(onReady);

  if (!queuedIds.has(item.id)) {
    queuedIds.add(item.id);
    queue.push(item);
    if (!activeRaf) activeRaf = requestAnimationFrame(pumpQueue);
  }

  return () => {
    const s = listeners.get(item.id);
    if (s) {
      s.delete(onReady);
      if (s.size === 0) listeners.delete(item.id);
    }
  };
}

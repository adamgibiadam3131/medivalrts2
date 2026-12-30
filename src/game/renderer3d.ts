import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BUILDING_DEFS, SPELL_DEFS } from './catalog';
import { BUILDER_BUILD_RANGE, COLORS, WORLD_H, WORLD_W } from './constants';
import { isPointInEllipse, type GeneratedMap } from './mapGen';
import {
  applyBuildingConstructionStage,
  createBuildingRig,
  createMaterialLib,
  createUnitRig,
  type BuildingRig,
  type MaterialLib,
  type UnitRig,
} from './models3d';
import { createProceduralTexturePack, type ProceduralTexturePack } from './textures3d';
import type { RenderContextState } from './renderer';
import type { Building, CameraState, MapBiome, Unit } from './types';

export const WORLD_SCALE = 0.05; // 2600x1600 -> 130x80 3D units

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function to3DX(wx: number): number {
  return (wx - WORLD_W / 2) * WORLD_SCALE;
}

function to3DZ(wy: number): number {
  return (wy - WORLD_H / 2) * WORLD_SCALE;
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPt = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

export class RTSRenderer3D {
  private container: HTMLCanvasElement;
  public readonly isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private envTex: THREE.Texture | null = null;

  private texPack: ProceduralTexturePack | null = null;
  private mats: MaterialLib | null = null;
  private envGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private wallGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private titleDioramaGroup = new THREE.Group();

  private waterMesh: THREE.Mesh | null = null;
  private waterBaseY: Float32Array | null = null;
  private foliageInstanced: THREE.InstancedMesh[] = [];
  private fishingRings: THREE.Mesh[] = [];
  private previewMesh: THREE.Mesh;
  private previewRangeRing: THREE.Mesh;

  private buildingRigs = new Map<string, BuildingRig>();
  private unitRigs = new Map<string, UnitRig>();
  private projectileMeshes = new Map<string, THREE.Mesh>();
  private wallMeshes = new Map<string, THREE.Mesh>();
  private particleMesh: THREE.InstancedMesh;
  private readonly MAX_PARTICLES = 360;

  private currentMapSignature = '';
  private currentMap: GeneratedMap | null = null;
  private currentPlayerColor = COLORS.player;
  private currentCosmeticSig = '';
  private lastBuildTime = 0;
  private titleDioramaKey = '';

  // Configurable display settings
  private currentQuality: 'low' | 'medium' | 'high' = 'high';
  private shadowsEnabled = true;
  private resolutionScale = 1.0;
  private vfxEnabled = true;

  // Smooth free 3D camera tracking
  private camTargetX = 0;
  private camTargetZ = 0;
  private camDist = 38;
  private camYaw = 0;
  private camPitch = 0.86;
  private camInitialized = false;
  private screenShake = 0;
  private titleOrbitAngle = 0.55;

  constructor(webglCanvas: HTMLCanvasElement) {
    this.container = webglCanvas;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      canvas: webglCanvas,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x88b4cc);
    this.scene.fog = new THREE.FogExp2(0x9cb8c4, 0.0052);

    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.5, 420);

    // Zero-dependency studio environment map so metals/steel/gold gleam crisply
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.envTex;
      pmrem.dispose();
    } catch {
      this.envTex = null;
    }

    // Golden-hour medieval key / sky-bounce fill / cool rim lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xd4e4f4, 0x4f3e2a, 0.88);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe3b0, 2.25);
    this.sunLight.position.set(42, 54, 32);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 180;
    const d = 52;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x9dc2e6, 0.52);
    this.rimLight.position.set(-45, 22, -40);
    this.scene.add(this.rimLight);

    this.scene.add(this.envGroup, this.titleDioramaGroup, this.wallGroup, this.entityGroup, this.fxGroup);

    // Pooled 3D particle instanced mesh (dust, fire, smoke, debris)
    const pGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    const pMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0.0, flatShading: true });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    this.fxGroup.add(this.particleMesh);

    // 3D Placement ghost & builder range indicator ring
    const pvGeo = new THREE.CylinderGeometry(1.5, 1.65, 1.2, 8);
    const pvMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.45, depthWrite: false });
    this.previewMesh = new THREE.Mesh(pvGeo, pvMat);
    this.previewMesh.visible = false;
    this.fxGroup.add(this.previewMesh);

    const rngGeo = new THREE.RingGeometry(BUILDER_BUILD_RANGE * WORLD_SCALE - 0.14, BUILDER_BUILD_RANGE * WORLD_SCALE, 48);
    rngGeo.rotateX(-Math.PI / 2);
    this.previewRangeRing = new THREE.Mesh(
      rngGeo,
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.4, depthWrite: false })
    );
    this.previewRangeRing.position.y = 0.2;
    this.previewRangeRing.visible = false;
    this.fxGroup.add(this.previewRangeRing);

    webglCanvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /**
   * Computes authentic 3D terrain elevation at 2D world coordinates (wx, wy).
   * Positive = land/hills/plateaus, 0 = shoreline, Negative = submerged lake/ocean floor.
   */
  public groundHeightAt(wx: number, wy: number): number {
    const map = this.currentMap;
    if (!map) return 0;

    // Gentle organic rolling hills across map
    const roll =
      Math.sin(wx * 0.0042) * Math.cos(wy * 0.0048) * 0.22 +
      Math.sin(wx * 0.009 + 1.3) * Math.sin(wy * 0.0075) * 0.12;

    if (map.isWaterWorld) {
      let best = -1.6;
      for (const isl of map.landIslands) {
        const dx = wx - isl.x;
        const dy = wy - isl.y;
        const cos = Math.cos(-isl.angle);
        const sin = Math.sin(-isl.angle);
        const lx = (dx * cos - dy * sin) / Math.max(10, isl.rx);
        const ly = (dx * sin + dy * cos) / Math.max(10, isl.ry);
        const d = Math.sqrt(lx * lx + ly * ly);
        if (d < 1.32) {
          // Smooth coastal beach slope from -1.4 up to +0.55 on land!
          const t = Math.max(0, Math.min(1, (1.18 - d) / 0.36));
          const h = -1.4 + t * 1.75 + (d < 0.85 ? roll * 0.85 : 0);
          if (h > best) best = h;
        }
      }
      return best;
    }

    let h = 0.28 + roll;
    // Depress central lakes (unless on a tiny Shroomland island inside the lake!)
    let onTinyIsland = false;
    for (const isl of map.landIslands) {
      if (isPointInEllipse(wx, wy, isl, 10)) {
        onTinyIsland = true;
        h = 0.32;
        break;
      }
    }
    if (!onTinyIsland) {
      for (const wz of map.waterZones) {
        const dx = wx - wz.x;
        const dy = wy - wz.y;
        const cos = Math.cos(-wz.angle);
        const sin = Math.sin(-wz.angle);
        const lx = (dx * cos - dy * sin) / Math.max(10, wz.rx);
        const ly = (dx * sin + dy * cos) / Math.max(10, wz.ry);
        const d = Math.sqrt(lx * lx + ly * ly);
        if (d < 1.24) {
          const t = Math.max(0, Math.min(1, (d - 0.82) / 0.38));
          const lakeH = -1.15 + t * 1.43;
          h = Math.min(h, lakeH);
        }
      }
    }

    // Elevated plateaus on Woodlands / Winter
    for (const el of map.elevations) {
      const dx = wx - el.x;
      const dy = wy - el.y;
      const cos = Math.cos(-el.angle);
      const sin = Math.sin(-el.angle);
      const lx = (dx * cos - dy * sin) / Math.max(10, el.rx);
      const ly = (dx * sin + dy * cos) / Math.max(10, el.ry);
      const d = Math.sqrt(lx * lx + ly * ly);
      if (d < 1.22) {
        const t = Math.max(0, Math.min(1, (1.16 - d) / 0.32));
        h = Math.max(h, 0.3 + t * 1.25);
      }
    }
    return h;
  }

  private applyRenderFlags(): void {
    if (this.isSoftwareGl) return;
    const baseDpr =
      this.currentQuality === 'low'
        ? 0.9
        : this.currentQuality === 'medium'
          ? Math.min(window.devicePixelRatio || 1, 1.5)
          : Math.min(window.devicePixelRatio || 1, 2);
    const effective = Math.max(0.65, Math.min(2.2, baseDpr * this.resolutionScale));
    this.renderer.setPixelRatio(effective);
    const cast = this.currentQuality !== 'low' && this.shadowsEnabled;
    this.renderer.shadowMap.enabled = cast;
    this.sunLight.castShadow = cast;
  }

  public setGraphicsQuality(quality: 'low' | 'medium' | 'high'): void {
    this.currentQuality = quality;
    this.applyRenderFlags();
  }

  public setShadowsEnabled(enabled: boolean): void {
    this.shadowsEnabled = enabled;
    this.applyRenderFlags();
  }

  public setResolutionScale(scale: number): void {
    this.resolutionScale = Math.max(0.75, Math.min(1.25, scale));
    this.applyRenderFlags();
  }

  public setVfxEnabled(enabled: boolean): void {
    this.vfxEnabled = enabled;
    if (!enabled) this.particleMesh.count = 0;
  }

  public syncCameraFromState(cam: CameraState, dt: number, isTitle = false, playerCastle?: Building): void {
    let desiredX = to3DX(cam.x);
    let desiredZ = to3DZ(cam.y);
    let desiredDist = Math.max(12, Math.min(92, 38 / Math.max(0.36, cam.zoom)));
    let desiredYaw = cam.yaw ?? 0;
    let desiredPitch = Math.max(0.38, Math.min(1.32, cam.pitch ?? 0.86));

    if (isTitle && playerCastle) {
      this.titleOrbitAngle += dt * 0.11;
      desiredX = to3DX(playerCastle.x) + 1.5;
      desiredZ = to3DZ(playerCastle.y) + 1.0;
      desiredDist = 24.5;
      desiredYaw = this.titleOrbitAngle;
      desiredPitch = 0.41;
    }

    if (!this.camInitialized) {
      this.camTargetX = desiredX;
      this.camTargetZ = desiredZ;
      this.camDist = desiredDist;
      this.camYaw = desiredYaw;
      this.camPitch = desiredPitch;
      this.camInitialized = true;
    } else {
      const lam = this.isSoftwareGl ? 18 : 11;
      this.camTargetX = THREE.MathUtils.damp(this.camTargetX, desiredX, lam, dt);
      this.camTargetZ = THREE.MathUtils.damp(this.camTargetZ, desiredZ, lam, dt);
      this.camDist = THREE.MathUtils.damp(this.camDist, desiredDist, lam, dt);
      this.camYaw = THREE.MathUtils.damp(this.camYaw, desiredYaw, lam, dt);
      this.camPitch = THREE.MathUtils.damp(this.camPitch, desiredPitch, lam, dt);
    }

    let shakeX = 0;
    let shakeZ = 0;
    if (this.screenShake > 0.01) {
      shakeX = (Math.random() - 0.5) * this.screenShake;
      shakeZ = (Math.random() - 0.5) * this.screenShake;
      this.screenShake *= Math.exp(-9 * dt);
    }

    const horiz = Math.cos(this.camPitch) * this.camDist;
    const hOff = Math.sin(this.camPitch) * this.camDist;
    const xOff = Math.sin(this.camYaw) * horiz;
    const zOff = Math.cos(this.camYaw) * horiz;
    this.camera.position.set(this.camTargetX + xOff + shakeX, hOff, this.camTargetZ + zOff + shakeZ);
    this.camera.lookAt(this.camTargetX, isTitle ? 2.2 : 0.3, this.camTargetZ);

    // Keep shadow frustum tightly centered around camera target for razor-sharp shadows!
    this.sunLight.position.set(this.camTargetX + 28, 56, this.camTargetZ + 26);
    this.sunLight.target.position.set(this.camTargetX, 0, this.camTargetZ);
    this.sunLight.target.updateMatrixWorld();
  }

  public triggerShake(amount: number): void {
    this.screenShake = Math.min(1.4, this.screenShake + amount);
  }

  public screenToWorld(sx: number, sy: number, viewportW: number, viewportH: number): { x: number; y: number } {
    _ndc.set((sx / Math.max(1, viewportW)) * 2 - 1, -(sy / Math.max(1, viewportH)) * 2 + 1);
    _raycaster.setFromCamera(_ndc, this.camera);
    if (_raycaster.ray.intersectPlane(_groundPlane, _hitPt)) {
      return {
        x: _hitPt.x / WORLD_SCALE + WORLD_W / 2,
        y: _hitPt.z / WORLD_SCALE + WORLD_H / 2,
      };
    }
    return { x: WORLD_W / 2, y: WORLD_H / 2 };
  }

  public worldToScreen(
    wx: number,
    wy: number,
    yHeight: number,
    viewportW: number,
    viewportH: number
  ): { x: number; y: number; visible: boolean } {
    _projVec.set(to3DX(wx), yHeight, to3DZ(wy));
    _projVec.project(this.camera);
    const visible = _projVec.z >= -1 && _projVec.z <= 1;
    return {
      x: (_projVec.x * 0.5 + 0.5) * viewportW,
      y: (-_projVec.y * 0.5 + 0.5) * viewportH,
      visible,
    };
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) {
      const child = g.children[0];
      g.remove(child);
      child.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          (o as THREE.Mesh).geometry.dispose();
        }
      });
    }
  }

  private buildEnvironment(map: GeneratedMap): void {
    this.currentMap = map;
    this.clearGroup(this.envGroup);
    this.foliageInstanced = [];
    this.fishingRings = [];
    this.waterMesh = null;
    this.waterBaseY = null;

    if (this.texPack) this.texPack.dispose();
    if (this.mats) this.mats.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.texPack = createProceduralTexturePack(map.biome, maxAniso);
    this.mats = createMaterialLib(this.texPack);

    // Biome atmospheric fog & warm golden-hour sky tone
    const skyColors: Record<MapBiome, number> = {
      meadow: 0xadc6d6,
      woodland: 0x99b3ad,
      isles: 0x8cc0d9,
      shroom: 0xaba2bd,
      snow: 0xcbe0f0,
    };
    const skyHex = skyColors[map.biome];
    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.FogExp2(skyHex, map.biome === 'snow' ? 0.0054 : 0.0046);

    // 1. Extended 3D Terrain Heightfield Mesh
    const segX = 112;
    const segZ = 74;
    const extW = WORLD_W * WORLD_SCALE * 1.45;
    const extH = WORLD_H * WORLD_SCALE * 1.5;
    const tGeo = new THREE.PlaneGeometry(extW, extH, segX, segZ);
    tGeo.rotateX(-Math.PI / 2);

    const pos = tGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const colGrass = new THREE.Color(
      map.biome === 'snow' ? 0xeaf2f8 : map.biome === 'shroom' ? 0x5c7d48 : map.biome === 'woodland' ? 0x4b7736 : 0x5f8f3d
    );
    const colHill = new THREE.Color(map.biome === 'snow' ? 0xf8fafc : map.biome === 'shroom' ? 0x6f8e52 : 0x76a147);
    const colSand = new THREE.Color(map.biome === 'shroom' ? 0xbaa882 : 0xcfb680);
    const colShallowBed = new THREE.Color(0x458b99);
    const colCliff = new THREE.Color(0x6b645a);
    const colBed = new THREE.Color(0x1e485c);

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const wx = vx / WORLD_SCALE + WORLD_W / 2;
      const wy = vz / WORLD_SCALE + WORLD_H / 2;
      const h = this.groundHeightAt(wx, wy);
      pos.setY(i, h);

      if (h < -0.58) _tmpColor.copy(colBed);
      else if (h < -0.18) _tmpColor.copy(colBed).lerp(colShallowBed, Math.max(0, (h + 0.58) / 0.4));
      else if (h < 0.09) _tmpColor.copy(colSand).lerp(colGrass, Math.max(0, (h + 0.16) / 0.25));
      else if (h > 0.92) _tmpColor.copy(colCliff).lerp(colHill, Math.min(1, (h - 1.05) / 0.38));
      else _tmpColor.copy(colGrass).lerp(colHill, Math.min(1, Math.max(0, (h - 0.15) * 0.9)));

      colors[i * 3] = _tmpColor.r;
      colors[i * 3 + 1] = _tmpColor.g;
      colors[i * 3 + 2] = _tmpColor.b;
    }
    tGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    tGeo.computeVertexNormals();

    const tMat = new THREE.MeshStandardMaterial({
      map: this.texPack.grass,
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0,
      flatShading: false,
    });
    const terrain = new THREE.Mesh(tGeo, tMat);
    terrain.receiveShadow = true;
    this.envGroup.add(terrain);

    // 2. Animated 3D Water Surface (richer deep teal-blue w/ shoreline translucency)
    const wGeo = new THREE.PlaneGeometry(extW, extH, 52, 36);
    wGeo.rotateX(-Math.PI / 2);
    const wMat = new THREE.MeshStandardMaterial({
      color: map.biome === 'snow' ? 0x357499 : map.biome === 'shroom' ? 0x267591 : 0x1c759e,
      normalMap: this.texPack.waterNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.14,
      metalness: 0.24,
      transparent: true,
      opacity: 0.82,
    });
    const water = new THREE.Mesh(wGeo, wMat);
    water.position.y = -0.18;
    water.receiveShadow = true;
    this.envGroup.add(water);
    this.waterMesh = water;
    const wPos = wGeo.attributes.position as THREE.BufferAttribute;
    this.waterBaseY = new Float32Array(wPos.count);
    for (let i = 0; i < wPos.count; i++) this.waterBaseY[i] = wPos.getY(i);

    // Subtle shoreline foam rings around land lakes / islands
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xe6f6fa,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    if (!map.isWaterWorld) {
      for (const wz of map.waterZones) {
        const rx = wz.rx * WORLD_SCALE * 0.96;
        const ry = wz.ry * WORLD_SCALE * 0.96;
        const foamPts: THREE.Vector3[] = [];
        for (let k = 0; k <= 36; k++) {
          const a = (k / 36) * Math.PI * 2;
          foamPts.push(new THREE.Vector3(Math.cos(a) * rx, 0, Math.sin(a) * ry));
        }
        const fGeo = new THREE.BufferGeometry().setFromPoints(foamPts);
        const line = new THREE.Line(fGeo, foamMat);
        line.position.set(to3DX(wz.x), -0.14, to3DZ(wz.y));
        line.rotation.y = -wz.angle;
        this.envGroup.add(line);
      }
    }

    // 3. Smooth Terrain-Conforming Dirt Roads (zero sharp clipped box ends!)
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.texPack.dirt,
      bumpMap: this.texPack.dirtBump,
      bumpScale: 0.08,
      roughness: 0.96,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide,
    });
    for (const path of map.roadPaths) {
      if (path.length < 2) continue;
      const ctrl = path.map((pt) => new THREE.Vector3(to3DX(pt.x), 0, to3DZ(pt.y)));
      const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal', 0.5);
      const samples = Math.max(18, path.length * 10);
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      let accumU = 0;
      let prevPt: THREE.Vector3 | null = null;

      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const pt = curve.getPoint(u);
        const tan = curve.getTangent(u);
        const perpX = -tan.z;
        const perpZ = tan.x;
        const pLen = Math.hypot(perpX, perpZ) || 1;
        const nx = perpX / pLen;
        const nz = perpZ / pLen;

        // Gently taper road width at both ends so paths fade naturally into grass
        const endFade = Math.min(1, u * 7, (1 - u) * 7);
        const halfW = 0.85 * (0.45 + 0.55 * endFade);

        const lx = pt.x - nx * halfW;
        const lz = pt.z - nz * halfW;
        const rx = pt.x + nx * halfW;
        const rz = pt.z + nz * halfW;

        const lwx = lx / WORLD_SCALE + WORLD_W / 2;
        const lwy = lz / WORLD_SCALE + WORLD_H / 2;
        const rwx = rx / WORLD_SCALE + WORLD_W / 2;
        const rwy = rz / WORLD_SCALE + WORLD_H / 2;

        const ly = Math.max(-0.08, this.groundHeightAt(lwx, lwy)) + 0.045;
        const ry = Math.max(-0.08, this.groundHeightAt(rwx, rwy)) + 0.045;

        if (prevPt) accumU += pt.distanceTo(prevPt) * 0.25;
        prevPt = pt;

        positions.push(lx, ly, lz, rx, ry, rz);
        uvs.push(0, accumU, 1, accumU);

        if (i < samples) {
          const base = i * 2;
          indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }

      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      rGeo.setIndex(indices);
      rGeo.computeVertexNormals();

      const roadMesh = new THREE.Mesh(rGeo, roadMat);
      roadMesh.receiveShadow = true;
      this.envGroup.add(roadMesh);
    }

    // 4. Overpass Bridges (Woodlands)
    for (const br of map.bridges) {
      const dx = (br.x2 - br.x1) * WORLD_SCALE;
      const dz = (br.y2 - br.y1) * WORLD_SCALE;
      const len = Math.hypot(dx, dz);
      const wid = br.width * WORLD_SCALE;
      const mx = (br.x1 + br.x2) / 2;
      const my = (br.y1 + br.y2) / 2;
      const deckY = Math.max(0.55, this.groundHeightAt(mx, my)) + 0.35;
      const brGrp = new THREE.Group();
      brGrp.position.set(to3DX(mx), deckY, to3DZ(my));
      brGrp.rotation.y = Math.atan2(dx, dz);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.32, len), this.mats.wood);
      deck.castShadow = true;
      deck.receiveShadow = true;
      brGrp.add(deck);
      const rL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.55, len), this.mats.stoneDark);
      rL.position.set(-wid / 2 + 0.12, 0.35, 0);
      brGrp.add(rL);
      const rR = rL.clone();
      rR.position.x = wid / 2 - 0.12;
      brGrp.add(rR);
      this.envGroup.add(brGrp);
    }

    // 5. Rich Golden Wheat Fields (low timber frame border + layered grain bed + hay bales!)
    const wheatMat = new THREE.MeshStandardMaterial({
      map: this.texPack.wheat,
      bumpMap: this.texPack.wheatBump,
      bumpScale: 0.14,
      roughness: 0.9,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x5f4324, roughness: 0.98 });
    const railMat = this.mats.woodDark;
    for (let fi = 0; fi < map.wheatFields.length; fi++) {
      const f = map.wheatFields[fi];
      const fw = f.w * WORLD_SCALE;
      const fh = f.h * WORLD_SCALE;
      const y = Math.max(0.12, this.groundHeightAt(f.x, f.y));
      const fGrp = new THREE.Group();
      fGrp.position.set(to3DX(f.x), y, to3DZ(f.y));
      fGrp.rotation.y = -f.angle;

      // Grounded earthen base
      const baseBed = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.18, 0.18, fh + 0.18), soilMat);
      baseBed.position.y = 0.01;
      baseBed.receiveShadow = true;
      fGrp.add(baseBed);

      // Slight mounded crop bed
      const patch = new THREE.Mesh(new THREE.BoxGeometry(fw - 0.16, 0.22, fh - 0.16), wheatMat);
      patch.position.y = 0.11;
      patch.receiveShadow = true;
      fGrp.add(patch);

      // Low wooden border rails & corner posts
      const railH = 0.2;
      const rTop = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.08, 0.06, 0.07), railMat);
      rTop.position.set(0, railH, -fh / 2);
      const rBot = rTop.clone();
      rBot.position.z = fh / 2;
      const rLeft = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, fh + 0.08), railMat);
      rLeft.position.set(-fw / 2, railH, 0);
      const rRight = rLeft.clone();
      rRight.position.x = fw / 2;
      fGrp.add(rTop, rBot, rLeft, rRight);

      for (const [px, pz] of [[-fw / 2, -fh / 2], [fw / 2, -fh / 2], [-fw / 2, fh / 2], [fw / 2, fh / 2]]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.11), railMat);
        post.position.set(px, 0.16, pz);
        fGrp.add(post);
      }

      // Small decorative golden hay bale on alternating plots
      if (fi % 2 === 0) {
        const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.32, 6), this.mats.roofThatch);
        bale.rotation.z = Math.PI / 2;
        bale.position.set(fw * 0.29, 0.27, fh * 0.25);
        bale.castShadow = !this.isSoftwareGl;
        fGrp.add(bale);
      }

      this.envGroup.add(fGrp);
    }

    // 6. Fishing Spot shimmering rings
    for (const fs of map.fishingSpots) {
      const r = fs.radius * WORLD_SCALE;
      const ringGeo = new THREE.RingGeometry(r * 0.72, r * 0.94, 32);
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: 0xa5e6f8, transparent: true, opacity: 0.48, depthWrite: false })
      );
      ring.position.set(to3DX(fs.x), -0.08, to3DZ(fs.y));
      this.envGroup.add(ring);
      this.fishingRings.push(ring);
    }

    // 7. Instanced Trees & Fantasy Giant Mushrooms (with cream stems & curved spotted caps!)
    const treeCount = map.trees.length;
    if (treeCount > 0) {
      if (map.biome === 'shroom') {
        // Cream flared mushroom stalks
        const stemGeo = new THREE.CylinderGeometry(0.18, 0.34, 1.5, 8);
        stemGeo.translate(0, 0.72, 0);
        const stemMat = new THREE.MeshStandardMaterial({ color: 0xe6dac0, roughness: 0.9, flatShading: true });
        const stems = new THREE.InstancedMesh(stemGeo, stemMat, treeCount);
        stems.castShadow = !this.isSoftwareGl;
        stems.receiveShadow = true;

        // Wide curved umbrella mushroom cap
        const capGeo = new THREE.SphereGeometry(1.12, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
        capGeo.scale(1.0, 0.68, 1.0);
        capGeo.translate(0, 1.38, 0);
        const capMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, flatShading: true });
        const caps = new THREE.InstancedMesh(capGeo, capMat, treeCount);
        caps.castShadow = !this.isSoftwareGl;
        caps.receiveShadow = true;

        // Cream cap spots ring
        const spotGeo = new THREE.SphereGeometry(0.16, 6, 5);
        const spotMat = new THREE.MeshStandardMaterial({ color: 0xf5ecd6, roughness: 0.85 });
        const spots = new THREE.InstancedMesh(spotGeo, spotMat, treeCount * 2);

        const capPalette = [0x8c3b4c, 0x6f436e, 0xa85538, 0x7c4842];
        for (let i = 0; i < treeCount; i++) {
          const t = map.trees[i];
          const y = Math.max(0.05, this.groundHeightAt(t.x, t.y));
          const sc = 0.72 + (t.r / 26) * 0.62;
          _dummy.position.set(to3DX(t.x), y, to3DZ(t.y));
          _dummy.rotation.set(0, t.swayOffset * 2.1, 0);
          _dummy.scale.set(sc, sc * (0.9 + (i % 3) * 0.14), sc);
          _dummy.updateMatrix();
          stems.setMatrixAt(i, _dummy.matrix);
          caps.setMatrixAt(i, _dummy.matrix);
          _tmpColor.setHex(capPalette[i % capPalette.length]);
          caps.setColorAt(i, _tmpColor);

          // Place 2 creamy spots on the cap crown
          for (let sIdx = 0; sIdx < 2; sIdx++) {
            const ang = t.swayOffset * 3 + sIdx * 2.4;
            _dummy.position.set(
              to3DX(t.x) + Math.cos(ang) * 0.48 * sc,
              y + (1.82 + (sIdx === 0 ? 0.08 : -0.02)) * sc * (0.9 + (i % 3) * 0.14),
              to3DZ(t.y) + Math.sin(ang) * 0.48 * sc
            );
            _dummy.scale.setScalar(sc * (sIdx === 0 ? 0.95 : 0.7));
            _dummy.updateMatrix();
            spots.setMatrixAt(i * 2 + sIdx, _dummy.matrix);
          }
        }
        stems.computeBoundingSphere();
        caps.computeBoundingSphere();
        spots.computeBoundingSphere();
        this.envGroup.add(stems, caps, spots);
        this.foliageInstanced.push(caps);
      } else {
        const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.38, 6);
        trunkGeo.translate(0, 0.68, 0);
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3c22, roughness: 0.95, flatShading: true });
        const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
        trunks.castShadow = !this.isSoftwareGl;
        trunks.receiveShadow = true;

        const crownGeo =
          map.biome === 'snow' || map.biome === 'woodland'
            ? new THREE.ConeGeometry(0.95, 2.45, 7)
            : new THREE.DodecahedronGeometry(0.98, 0);
        crownGeo.translate(0, 2.15, 0);
        const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, flatShading: true });
        const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
        crowns.castShadow = !this.isSoftwareGl;
        crowns.receiveShadow = true;

        for (let i = 0; i < treeCount; i++) {
          const t = map.trees[i];
          const y = Math.max(0.05, this.groundHeightAt(t.x, t.y));
          const sc = 0.72 + (t.r / 26) * 0.65;
          _dummy.position.set(to3DX(t.x), y, to3DZ(t.y));
          _dummy.rotation.set(0, t.swayOffset * 2.1, 0);
          _dummy.scale.set(sc, sc * (0.9 + (i % 4) * 0.08), sc);
          _dummy.updateMatrix();
          trunks.setMatrixAt(i, _dummy.matrix);
          crowns.setMatrixAt(i, _dummy.matrix);

          if (map.biome === 'snow') _tmpColor.setHex(i % 3 === 0 ? 0xdbeafe : 0x3b6e57);
          else if (map.biome === 'woodland') _tmpColor.setHex(i % 3 === 0 ? 0x2d6630 : 0x3f7b32);
          else _tmpColor.setHex(i % 3 === 0 ? 0x488832 : i % 3 === 1 ? 0x629b36 : 0x397028);
          crowns.setColorAt(i, _tmpColor);
        }
        trunks.computeBoundingSphere();
        crowns.computeBoundingSphere();
        this.envGroup.add(trunks, crowns);
        this.foliageInstanced.push(crowns);
      }
    }

    // 8. Instanced Rocks
    const rockCount = map.rocks.length;
    if (rockCount > 0) {
      const rGeo = new THREE.DodecahedronGeometry(0.65, 0);
      rGeo.translate(0, 0.25, 0);
      const rMat = new THREE.MeshStandardMaterial({ color: 0x868178, roughness: 0.96, flatShading: true });
      const rocks = new THREE.InstancedMesh(rGeo, rMat, rockCount);
      rocks.castShadow = !this.isSoftwareGl;
      rocks.receiveShadow = true;
      for (let i = 0; i < rockCount; i++) {
        const rk = map.rocks[i];
        const y = this.groundHeightAt(rk.x, rk.y);
        const s = 0.65 + (rk.rx / 20) * 0.75;
        const sz = 0.65 + (rk.ry / 20) * 0.75;
        _dummy.position.set(to3DX(rk.x), y, to3DZ(rk.y));
        _dummy.rotation.set(0.2 * i, rk.angle, 0);
        _dummy.scale.set(s * 1.15, s * 0.65, sz * 1.05);
        _dummy.updateMatrix();
        rocks.setMatrixAt(i, _dummy.matrix);
      }
      rocks.computeBoundingSphere();
      this.envGroup.add(rocks);
    }

    // 9. Instanced Wildflower Patches
    const flCount = Math.min(180, map.flowers.length * 2);
    if (flCount > 0) {
      const flGeo = new THREE.BoxGeometry(0.2, 0.14, 0.2);
      flGeo.translate(0, 0.08, 0);
      const flMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const flowers = new THREE.InstancedMesh(flGeo, flMat, flCount);
      const palette = [0xfef08a, 0xffffff, 0xfda4af, 0x93c5fd];
      for (let i = 0; i < flCount; i++) {
        const fp = map.flowers[i % map.flowers.length];
        const ox = (i >= map.flowers.length ? 18 : -8) * Math.cos(i);
        const oz = (i >= map.flowers.length ? 18 : 8) * Math.sin(i);
        const y = this.groundHeightAt(fp.x + ox, fp.y + oz);
        _dummy.position.set(to3DX(fp.x + ox), Math.max(0.12, y), to3DZ(fp.y + oz));
        _dummy.rotation.set(0, i, 0);
        _dummy.scale.setScalar(0.8 + (i % 3) * 0.35);
        _dummy.updateMatrix();
        flowers.setMatrixAt(i, _dummy.matrix);
        _tmpColor.setHex(palette[i % palette.length]);
        flowers.setColorAt(i, _tmpColor);
      }
      flowers.computeBoundingSphere();
      this.envGroup.add(flowers);
    }
  }

  private syncBuildings(state: RenderContextState): void {
    if (!this.mats) return;
    const aliveIds = new Set<string>();
    const t = state.time;

    for (const b of state.buildings) {
      aliveIds.add(b.id);
      let rig = this.buildingRigs.get(b.id);
      if (rig && rig.level !== b.level) {
        this.entityGroup.remove(rig.root);
        rig.dispose();
        rig = undefined;
      }
      if (!rig) {
        rig = createBuildingRig(b.type, b.faction, b.level, state.playerColor, this.mats, {
          soldierColor: state.playerColor,
          castleColor: state.castleColor,
          weaponColor: state.weaponColor,
          bannerColor: state.bannerColor,
          vfxColor: state.vfxColor,
        });
        this.buildingRigs.set(b.id, rig);
        this.entityGroup.add(rig.root);
      }

      const gy = b.type === 'sea_mine' ? -0.18 + Math.sin(t * 2.5 + b.x) * 0.08 : Math.max(0.06, this.groundHeightAt(b.x, b.y));
      rig.root.position.set(to3DX(b.x), gy, to3DZ(b.y));

      // Progressive 3D construction assembly!
      applyBuildingConstructionStage(rig, b.buildProgress, b.isUnderConstruction);

      // Animated windmill sails, waving banners, arcane crystals & cranes
      if (rig.sailPivot) rig.sailPivot.rotation.z = -b.sailAngle;
      if (rig.bannerFlag) rig.bannerFlag.rotation.y = Math.sin(t * 4.2 + b.bannerPhase) * 0.24;
      if (rig.arcaneCrystal) {
        rig.arcaneCrystal.position.y = 5.45 + Math.sin(t * 2.4) * 0.24;
        rig.arcaneCrystal.rotation.y = t * 1.4;
      }
      if (rig.craneArm) {
        rig.craneArm.rotation.y = Math.sin(t * 0.65) * 0.35;
      }
    }

    for (const [id, rig] of this.buildingRigs) {
      if (!aliveIds.has(id)) {
        this.entityGroup.remove(rig.root);
        rig.dispose();
        this.buildingRigs.delete(id);
      }
    }
  }

  private syncWalls(state: RenderContextState): void {
    if (!this.mats) return;
    const aliveIds = new Set<string>();
    for (const wl of state.wallLinks) {
      aliveIds.add(wl.id);
      let mesh = this.wallMeshes.get(wl.id);
      const dx = (wl.x2 - wl.x1) * WORLD_SCALE;
      const dz = (wl.y2 - wl.y1) * WORLD_SCALE;
      const len = Math.hypot(dx, dz);
      if (!mesh) {
        const mat = wl.faction === 'player' ? this.mats.stone : this.mats.stoneDark;
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.55, Math.max(0.5, len)), mat);
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = true;
        this.wallGroup.add(mesh);
        this.wallMeshes.set(wl.id, mesh);
      }
      const mx = (wl.x1 + wl.x2) / 2;
      const my = (wl.y1 + wl.y2) / 2;
      mesh.position.set(to3DX(mx), Math.max(0.08, this.groundHeightAt(mx, my)) + 0.72, to3DZ(my));
      mesh.rotation.y = Math.atan2(dx, dz);
      mesh.visible = wl.disabledTimer <= 0;
    }
    for (const [id, mesh] of this.wallMeshes) {
      if (!aliveIds.has(id)) {
        this.wallGroup.remove(mesh);
        mesh.geometry.dispose();
        this.wallMeshes.delete(id);
      }
    }
  }

  private syncUnits(state: RenderContextState): void {
    if (!this.mats) return;
    const aliveIds = new Set<string>();
    const t = state.time;

    for (const u of state.units) {
      if (u.garrisonedInId) continue;
      aliveIds.add(u.id);
      let rig = this.unitRigs.get(u.id);
      if (!rig) {
        rig = createUnitRig(u.type, u.faction, u.isGuard, state.playerColor, this.mats, {
          soldierColor: state.playerColor,
          castleColor: state.castleColor,
          weaponColor: state.weaponColor,
          bannerColor: state.bannerColor,
          vfxColor: state.vfxColor,
        });
        this.unitRigs.set(u.id, rig);
        this.entityGroup.add(rig.root);
      }

      const gy = u.isNaval
        ? -0.14 + Math.sin(t * 2.6 + u.walkPhase) * 0.08
        : Math.max(0.08, this.groundHeightAt(u.x, u.y));
      rig.root.position.set(to3DX(u.x), gy, to3DZ(u.y));
      // Smooth facing yaw in Three.js (+Z is forward)
      rig.body.rotation.y = Math.PI / 2 - u.facing;

      // Selection & Hold-Z rings
      rig.selectionRing.visible = u.selected;
      rig.holdZRing.visible = state.holdZActive && u.faction === 'player' && !u.isGuard;
      if (rig.holdZRing.visible) {
        const s = 1 + Math.sin(t * 7) * 0.08;
        rig.holdZRing.scale.set(s, 1, s);
      }
      if (rig.auraRing) {
        rig.auraRing.rotation.z = t * 0.25;
        (rig.auraRing.material as THREE.MeshBasicMaterial).opacity = u.selected ? 0.36 : 0.16;
      }

      // Rich State-Driven Procedural Animations
      const speedMag = Math.hypot(u.vx, u.vy);
      const moving = speedMag > 3;
      const walkSwing = moving ? Math.sin(u.walkPhase * 2.2) * 0.65 : 0;

      if (rig.legL) rig.legL.rotation.x = walkSwing;
      if (rig.legR) rig.legR.rotation.x = -walkSwing;

      if (u.state === 'building' || u.state === 'repairing') {
        // Builder hammering animation!
        if (rig.armR) rig.armR.rotation.x = -0.6 + Math.sin(t * 14 + u.walkPhase) * 0.9;
        if (rig.armL) rig.armL.rotation.x = -0.3;
        rig.body.position.y = Math.abs(Math.sin(t * 7 + u.walkPhase)) * 0.06;
      } else if (u.state === 'attacking') {
        const strike = Math.sin(t * 12 + u.actionPhase);
        if (u.type === 'spearman' && rig.armR) {
          rig.armR.position.z = strike * 0.25;
          rig.armR.rotation.x = -0.3;
        } else if ((u.type === 'archer' || u.type === 'longbowman' || u.type === 'crossbowman') && rig.armR) {
          rig.armR.rotation.x = -1.25;
        } else if (rig.armR) {
          rig.armR.rotation.x = -0.9 + strike * 0.95;
        }
        if (rig.siegeArm) {
          if (u.type === 'battering_ram') {
            rig.siegeArm.position.z = strike * 0.5;
          } else {
            rig.siegeArm.rotation.x = -0.45 + Math.max(0, strike) * 1.1;
          }
        }
      } else {
        if (rig.armR) {
          rig.armR.position.z = 0;
          rig.armR.rotation.x = -walkSwing * 0.55;
        }
        if (rig.armL) rig.armL.rotation.x = walkSwing * 0.45;
        if (rig.siegeArm && u.type !== 'battering_ram') rig.siegeArm.rotation.x = 0.25;
        if (u.isFlying) {
          rig.body.position.y = Math.sin(t * 2.1 + u.walkPhase) * 0.28;
        } else if (moving) {
          rig.body.position.y = Math.abs(Math.sin(u.walkPhase * 2.2)) * (u.isHorse || u.type === 'knight' ? 0.14 : 0.08);
        } else {
          // Subtle idle breathing
          rig.body.position.y = Math.sin(t * 2.8 + u.walkPhase) * 0.025;
        }
      }

      if (rig.sail) {
        rig.sail.rotation.y = Math.sin(t * 2 + u.walkPhase) * 0.12;
      }
    }

    for (const [id, rig] of this.unitRigs) {
      if (!aliveIds.has(id)) {
        this.entityGroup.remove(rig.root);
        rig.dispose();
        this.unitRigs.delete(id);
      }
    }
  }

  private syncProjectilesAndParticles(state: RenderContextState): void {
    const aliveProj = new Set<string>();
    for (const p of state.projectiles) {
      aliveProj.add(p.id);
      let mesh = this.projectileMeshes.get(p.id);
      if (!mesh) {
        const isBoulder = p.kind === 'boulder' || p.kind === 'cannonball';
        const geo = isBoulder
          ? new THREE.DodecahedronGeometry(p.kind === 'boulder' ? 0.28 : 0.2, 0)
          : new THREE.BoxGeometry(0.1, 0.1, p.kind === 'orb' ? 0.28 : 0.58);
        const col =
          p.kind === 'fire_arrow'
            ? 0xff7b00
            : p.kind === 'orb'
              ? 0xc084fc
              : p.kind === 'boulder'
                ? 0x78716c
                : p.kind === 'cannonball'
                  ? 0x1e293b
                  : 0xfde68a;
        const mat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: p.kind === 'fire_arrow' || p.kind === 'orb' ? col : 0x000000,
          emissiveIntensity: p.kind === 'fire_arrow' || p.kind === 'orb' ? 1.5 : 0,
        });
        mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = !this.isSoftwareGl;
        this.fxGroup.add(mesh);
        this.projectileMeshes.set(p.id, mesh);
      }
      const arcY = Math.max(0.25, Math.sin(p.progress * Math.PI) * (p.arcHeight * WORLD_SCALE + 0.5) + 0.55);
      mesh.position.set(to3DX(p.x), arcY, to3DZ(p.y));
      mesh.rotation.y = Math.atan2(p.targetX - p.startX, p.targetY - p.startY);
    }
    for (const [id, mesh] of this.projectileMeshes) {
      if (!aliveProj.has(id)) {
        this.fxGroup.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        this.projectileMeshes.delete(id);
      }
    }

    // Pooled instanced 3D particles (combat impacts, dust, smoke, fire)
    const count = this.vfxEnabled ? Math.min(this.MAX_PARTICLES, state.particles.length) : 0;
    this.particleMesh.count = count;
    for (let i = 0; i < count; i++) {
      const pt = state.particles[i];
      const lifeRatio = Math.max(0.05, pt.life / Math.max(0.01, pt.maxLife));
      const gy = Math.max(0.15, this.groundHeightAt(pt.x, pt.y));
      const sc = Math.max(0.25, (pt.size * WORLD_SCALE) * 2.1 * lifeRatio);
      _dummy.position.set(to3DX(pt.x), gy + 0.35 + (1 - lifeRatio) * 1.4, to3DZ(pt.y));
      _dummy.rotation.set(lifeRatio * 2, lifeRatio * 3, 0);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      _tmpColor.set(pt.color);
      this.particleMesh.setColorAt(i, _tmpColor);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private syncTitleDiorama(playerCastle: Building | undefined, state: RenderContextState): void {
    const show = Boolean(state.isTitle && playerCastle && this.mats);
    this.titleDioramaGroup.visible = show;
    if (!show || !playerCastle || !this.mats) return;

    const key = `${this.currentMapSignature}|${state.playerColor}|${state.castleColor || ''}|${state.bannerColor || ''}`;
    if (this.titleDioramaKey === key) return;
    this.titleDioramaKey = key;
    this.clearGroup(this.titleDioramaGroup);

    const cx = playerCastle.x;
    const cy = playerCastle.y;
    const cos = {
      soldierColor: state.playerColor,
      castleColor: state.castleColor,
      weaponColor: state.weaponColor,
      bannerColor: state.bannerColor,
      vfxColor: state.vfxColor,
    };

    // Place a grounded medieval hamlet framing the main castle ONLY on the title screen
    const props: Array<{ type: 'house' | 'watchtower' | 'barracks'; dx: number; dy: number; ry: number; lv: 1 | 2 }> = [
      { type: 'watchtower', dx: -170, dy: 120, ry: 0.4, lv: 2 },
      { type: 'watchtower', dx: 175, dy: 118, ry: -0.4, lv: 2 },
      { type: 'house', dx: -195, dy: -40, ry: 0.65, lv: 2 },
      { type: 'house', dx: 195, dy: -20, ry: -0.8, lv: 1 },
      { type: 'house', dx: -115, dy: -165, ry: 0.25, lv: 1 },
      { type: 'barracks', dx: 125, dy: -170, ry: -0.35, lv: 1 },
    ];

    for (const p of props) {
      const wx = cx + p.dx;
      const wy = cy + p.dy;
      const h = this.groundHeightAt(wx, wy);
      if (h < 0.0) continue;
      const rig = createBuildingRig(p.type, 'player', p.lv, state.playerColor, this.mats, cos);
      rig.root.position.set(to3DX(wx), h, to3DZ(wy));
      rig.root.rotation.y = p.ry;
      this.titleDioramaGroup.add(rig.root);
    }

    // Courtyard low stone curtain wall segments flanking the castle entrance
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 0.48), this.mats.stoneDark);
      const wx = cx + side * 120;
      const wy = cy + 120;
      wall.position.set(to3DX(wx), Math.max(0.08, this.groundHeightAt(wx, wy)) + 0.5, to3DZ(wy));
      wall.castShadow = !this.isSoftwareGl;
      wall.receiveShadow = true;
      this.titleDioramaGroup.add(wall);
    }

    // Warm torch lanterns lining the castle road approach
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const step = Math.floor(i / 2);
      const wx = cx + side * 46;
      const wy = cy + 108 + step * 68;
      const h = Math.max(0.08, this.groundHeightAt(wx, wy));
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.3, 6), this.mats.woodDark);
      post.position.set(to3DX(wx), h + 0.65, to3DZ(wy));
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.24), this.mats.glowWarm);
      lamp.position.set(to3DX(wx), h + 1.38, to3DZ(wy));
      this.titleDioramaGroup.add(post, lamp);
    }
  }

  public render(overlayCtx: CanvasRenderingContext2D, state: RenderContextState): void {
    const dt = Math.min(0.1, Math.max(0.008, state.time - this.lastBuildTime || 0.016));
    this.lastBuildTime = state.time;

    const sig = `${state.map.mapId}_${state.map.allCastleSlots.length}_${state.map.wheatFields.length}`;
    const cosSig = `${state.playerColor}|${state.castleColor || ''}|${state.weaponColor || ''}|${state.bannerColor || ''}|${state.vfxColor || ''}`;
    if (sig !== this.currentMapSignature || cosSig !== this.currentCosmeticSig) {
      if (sig !== this.currentMapSignature) {
        this.buildEnvironment(state.map);
        this.currentMapSignature = sig;
        this.titleDioramaKey = '';
      }
      if (cosSig !== this.currentCosmeticSig) {
        this.currentPlayerColor = state.playerColor;
        this.currentCosmeticSig = cosSig;
        this.titleDioramaKey = '';
        for (const r of this.buildingRigs.values()) {
          this.entityGroup.remove(r.root);
          r.dispose();
        }
        this.buildingRigs.clear();
        for (const r of this.unitRigs.values()) {
          this.entityGroup.remove(r.root);
          r.dispose();
        }
        this.unitRigs.clear();
      }
    }

    // 1. Animate ocean/lake ripples & vertex waves
    if (this.texPack) {
      this.texPack.waterNormal.offset.x = state.time * 0.025;
      this.texPack.waterNormal.offset.y = state.time * 0.018;
    }
    if (this.waterMesh && this.waterBaseY) {
      const wPos = (this.waterMesh.geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < wPos.count; i++) {
        const wx = wPos.getX(i);
        const wz = wPos.getZ(i);
        wPos.setY(i, this.waterBaseY[i] + Math.sin(wx * 0.25 + state.time * 1.8) * Math.cos(wz * 0.22 + state.time * 1.4) * 0.08);
      }
      wPos.needsUpdate = true;
    }
    for (let i = 0; i < this.fishingRings.length; i++) {
      const s = 1 + Math.sin(state.time * 2.4 + i) * 0.08;
      this.fishingRings[i].scale.set(s, 1, s);
    }

    // Gentle tree wind sway
    for (const fi of this.foliageInstanced) {
      fi.rotation.z = Math.sin(state.time * 0.9) * 0.012;
    }

    // 2. Sync dynamic entities & Title diorama
    const playerCastle = state.buildings.find((b) => b.id === 'castle_player');
    this.syncCameraFromState(state.camera, dt, Boolean(state.isTitle), playerCastle);
    this.syncTitleDiorama(playerCastle, state);
    this.syncBuildings(state);
    this.syncWalls(state);
    this.syncUnits(state);
    this.syncProjectilesAndParticles(state);

    // Placement ghost in 3D
    if (state.buildMode.kind === 'build' && state.placementPreview) {
      const pv = state.placementPreview;
      const bDef = BUILDING_DEFS[pv.buildingType];
      const gy = Math.max(0.05, this.groundHeightAt(pv.x, pv.y));
      this.previewMesh.visible = true;
      this.previewMesh.position.set(to3DX(pv.x), gy + 0.65, to3DZ(pv.y));
      const rScale = (bDef.radius * WORLD_SCALE) / 1.5;
      this.previewMesh.scale.set(rScale, 1, rScale);
      (this.previewMesh.material as THREE.MeshBasicMaterial).color.setHex(pv.valid ? 0x22c55e : 0xef4444);

      this.previewRangeRing.visible = false;
    } else {
      this.previewMesh.visible = false;
      this.previewRangeRing.visible = false;
    }

    // 3. Render 3D scene
    this.renderer.render(this.scene, this.camera);

    // 4. Draw razor-sharp 2D screen-space UI overlay (health bars, floating numbers, progress bars, marquee)
    this.renderOverlay(overlayCtx, state);
  }

  private renderOverlay(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const { viewportW, viewportH } = state.camera;
    ctx.clearRect(0, 0, viewportW, viewportH);

    // Building HP bars, names & construction progress bars
    for (const b of state.buildings) {
      const hOff = b.type === 'castle' ? 7.6 : b.type === 'watchtower' ? 6.2 : 3.9;
      const gy = Math.max(0.1, this.groundHeightAt(b.x, b.y));
      const sp = this.worldToScreen(b.x, b.y, gy + hOff, viewportW, viewportH);
      if (!sp.visible || sp.x < -80 || sp.x > viewportW + 80 || sp.y < -60 || sp.y > viewportH + 60) continue;

      if (b.isUnderConstruction || b.isUpgrading) {
        const bw = 68;
        const bh = 8;
        ctx.fillStyle = 'rgba(18, 15, 12, 0.88)';
        ctx.fillRect(sp.x - bw / 2, sp.y - bh / 2, bw, bh);
        ctx.fillStyle = b.assignedBuildersCount > 0 ? '#34d399' : '#f59e0b';
        ctx.fillRect(sp.x - bw / 2 + 1, sp.y - bh / 2 + 1, (bw - 2) * Math.min(1, b.buildProgress), bh - 2);
        ctx.font = '700 10px "DM Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef3c7';
        ctx.fillText(`%${Math.round(b.buildProgress * 100)}`, sp.x, sp.y - 8);
      } else if (b.type === 'castle' || b.hp < b.maxHp || b.id === state.selectedBuildingId) {
        const bw = b.type === 'castle' ? 92 : 52;
        const bh = b.type === 'castle' ? 9 : 6;
        const ratio = Math.max(0, b.hp / b.maxHp);
        ctx.fillStyle = 'rgba(18, 15, 12, 0.84)';
        ctx.fillRect(sp.x - bw / 2, sp.y - bh / 2, bw, bh);
        ctx.fillStyle = b.faction === 'player' ? state.playerColor : '#ef4444';
        ctx.fillRect(sp.x - bw / 2 + 1, sp.y - bh / 2 + 1, (bw - 2) * ratio, bh - 2);
        if (b.type === 'castle') {
          ctx.font = '700 11px "Cinzel", Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f5efe4';
          ctx.fillText(b.faction === 'player' ? 'Ana Kalen' : 'Düşman Kalesi', sp.x, sp.y - 9);
        }
      }
    }

    // Unit HP bars (when injured or selected)
    for (const u of state.units) {
      if (u.garrisonedInId) continue;
      if (u.hp >= u.maxHp && !u.selected) continue;
      const gy = Math.max(0.1, this.groundHeightAt(u.x, u.y));
      const sp = this.worldToScreen(u.x, u.y, gy + (u.isFlying ? 5.6 : 2.3), viewportW, viewportH);
      if (!sp.visible || sp.x < -30 || sp.x > viewportW + 30 || sp.y < -30 || sp.y > viewportH + 30) continue;
      const bw = 28;
      const ratio = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = 'rgba(15, 12, 10, 0.82)';
      ctx.fillRect(sp.x - bw / 2, sp.y, bw, 4);
      ctx.fillStyle = u.faction === 'player' ? state.playerColor : '#ef4444';
      ctx.fillRect(sp.x - bw / 2 + 0.5, sp.y + 0.5, (bw - 1) * ratio, 3);
    }

    // Command confirmation rings projected in 2D
    for (const cr of state.commandRings) {
      const gy = Math.max(0.08, this.groundHeightAt(cr.x, cr.y));
      const sp = this.worldToScreen(cr.x, cr.y, gy + 0.15, viewportW, viewportH);
      if (!sp.visible) continue;
      const alpha = cr.life / cr.maxLife;
      const rad = 8 + (1 - alpha) * 20;
      ctx.strokeStyle = cr.color;
      ctx.globalAlpha = Math.max(0, alpha * 0.85);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, rad, rad * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Floating combat & economy numbers
    for (const ft of state.floatingTexts) {
      const gy = Math.max(0.1, this.groundHeightAt(ft.x, ft.y));
      const sp = this.worldToScreen(ft.x, ft.y, gy + 2.8, viewportW, viewportH);
      if (!sp.visible) continue;
      const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(ft.size)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.72)';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, sp.x, sp.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sp.x, sp.y);
      ctx.globalAlpha = 1;
    }

    // Spell targeting ring preview
    if (state.buildMode.kind === 'spell') {
      const spDef = SPELL_DEFS[state.buildMode.spellId];
      const sp = this.worldToScreen(state.mouseWorld.x, state.mouseWorld.y, 0.25, viewportW, viewportH);
      if (sp.visible) {
        ctx.strokeStyle = spDef.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.min(120, spDef.radius * 0.65), 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Marquee selection box
    if (state.marquee.active) {
      const x = Math.min(state.marquee.startX, state.marquee.currentX);
      const y = Math.min(state.marquee.startY, state.marquee.currentY);
      const w = Math.abs(state.marquee.currentX - state.marquee.startX);
      const h = Math.abs(state.marquee.currentY - state.marquee.startY);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x, y, w, h);
    }
  }

  public renderMinimap(ctx: CanvasRenderingContext2D, w: number, h: number, state: RenderContextState): void {
    const sx = w / WORLD_W;
    const sy = h / WORLD_H;
    const biome = state.map.biome;

    ctx.fillStyle = state.map.isWaterWorld
      ? '#1b5e7c'
      : biome === 'snow'
        ? '#cbd5e1'
        : biome === 'shroom'
          ? '#4b6844'
          : '#497331';
    ctx.fillRect(0, 0, w, h);

    if (state.map.isWaterWorld) {
      ctx.fillStyle = '#5d8e3e';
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
      ctx.fillStyle = '#246b8e';
      for (const z of state.map.waterZones) {
        ctx.save();
        ctx.translate(z.x * sx, z.y * sy);
        ctx.rotate(z.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, z.rx * sx, z.ry * sy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.fillStyle = '#d4aa3c';
    for (const f of state.map.wheatFields) {
      ctx.fillRect(f.x * sx - 2, f.y * sy - 1.5, 4, 3);
    }

    for (const b of state.buildings) {
      ctx.fillStyle = b.faction === 'player' ? state.playerColor : '#ef4444';
      const sz = b.type === 'castle' ? 6 : 3.5;
      ctx.fillRect(b.x * sx - sz / 2, b.y * sy - sz / 2, sz, sz);
    }

    for (const u of state.units) {
      if (u.garrisonedInId) continue;
      ctx.fillStyle = u.faction === 'player' ? state.playerColor : '#fca5a5';
      ctx.fillRect(u.x * sx - 1, u.y * sy - 1, 2, 2);
    }

    const halfW = (state.camera.viewportW / (2 * state.camera.zoom)) * sx;
    const halfH = (state.camera.viewportH / (2 * state.camera.zoom)) * sy;
    ctx.strokeStyle = '#f5efe4';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(state.camera.x * sx - halfW, state.camera.y * sy - halfH, halfW * 2, halfH * 2);
  }

  public scheduleAfterDraw(cb: () => void): number {
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          window.setTimeout(cb, 80);
        }
      };
      return window.setTimeout(poll, 5);
    } catch {
      return window.setTimeout(cb, 80);
    }
  }

  public dispose(): void {
    for (const r of this.buildingRigs.values()) r.dispose();
    this.buildingRigs.clear();
    for (const r of this.unitRigs.values()) r.dispose();
    this.unitRigs.clear();
    this.clearGroup(this.envGroup);
    this.clearGroup(this.titleDioramaGroup);
    this.clearGroup(this.wallGroup);
    this.clearGroup(this.fxGroup);
    if (this.texPack) this.texPack.dispose();
    if (this.mats) this.mats.dispose();
    if (this.envTex) this.envTex.dispose();
    this.renderer.dispose();
  }
}

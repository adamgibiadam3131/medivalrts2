import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Crown } from 'lucide-react';
import { RARITY_META, type CosmeticItem } from '../game/cosmetics';
import { getCachedCosmeticThumb, requestCosmeticThumb } from '../game/cosmeticThumbs';
import { createBuildingRig, createMaterialLib, createUnitRig } from '../game/models3d';
import { createProceduralTexturePack } from '../game/textures3d';

interface CosmeticPreviewProps {
  item: CosmeticItem;
  size?: 'sm' | 'lg';
}

function Cosmetic3DStage({ item }: { item: CosmeticItem }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const yawRef = useRef(0.45);
  const dragRef = useRef<{ active: boolean; x: number }>({ active: false, x: 0 });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const w = host.clientWidth || 320;
    const h = host.clientHeight || 220;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 80);

    scene.add(new THREE.HemisphereLight(0xdfe8f2, 0x3b2f24, 1.15));
    const key = new THREE.DirectionalLight(0xffe7ba, 2.25);
    key.position.set(6, 9, 7);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x8bb8e8, 0.85);
    rim.position.set(-6, 5, -6);
    scene.add(rim);

    const tex = createProceduralTexturePack('meadow', 1);
    const mats = createMaterialLib(tex);

    const pedGeo = new THREE.CylinderGeometry(2.15, 2.4, 0.42, 24);
    const pedMat = new THREE.MeshStandardMaterial({ color: 0x352e27, roughness: 0.88, metalness: 0.12 });
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.y = -0.21;
    scene.add(ped);

    const rimGeo = new THREE.TorusGeometry(2.16, 0.04, 8, 32);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.accent), roughness: 0.4, metalness: 0.72 });
    const pedRim = new THREE.Mesh(rimGeo, rimMat);
    pedRim.position.y = 0.0;
    scene.add(pedRim);

    const turntable = new THREE.Group();
    scene.add(turntable);

    const disposables: Array<() => void> = [];

    if (item.category === 'soldier_skin') {
      const knight = createUnitRig('knight', 'player', false, item.color, mats, {
        soldierColor: item.color,
        weaponColor: item.accent,
      });
      knight.root.position.set(-0.68, 0, 0.15);
      knight.root.scale.setScalar(1.38);
      knight.selectionRing.visible = false;
      knight.holdZRing.visible = false;

      const sword = createUnitRig('swordsman', 'player', false, item.color, mats, {
        soldierColor: item.color,
        weaponColor: item.accent,
      });
      sword.root.position.set(0.75, 0, -0.2);
      sword.root.rotation.y = -0.25;
      sword.root.scale.setScalar(1.25);
      sword.selectionRing.visible = false;
      sword.holdZRing.visible = false;

      turntable.add(knight.root, sword.root);
      disposables.push(() => knight.dispose(), () => sword.dispose());
      camera.position.set(0, 2.35, 5.4);
      camera.lookAt(0, 1.0, 0);
    } else if (item.category === 'castle_skin') {
      const rig = createBuildingRig('castle', 'player', 1, item.color, mats, {
        soldierColor: item.color,
        castleColor: item.color,
        bannerColor: item.accent,
      });
      rig.root.scale.setScalar(0.32);
      turntable.add(rig.root);
      disposables.push(() => rig.dispose());
      camera.position.set(0, 3.85, 7.6);
      camera.lookAt(0, 1.15, 0);
    } else if (item.category === 'weapon_skin') {
      const soldier = createUnitRig('knight', 'player', false, '#475569', mats, {
        soldierColor: '#475569',
        weaponColor: item.color,
      });
      soldier.root.position.set(-0.55, 0, 0);
      soldier.root.scale.setScalar(1.42);
      soldier.selectionRing.visible = false;
      soldier.holdZRing.visible = false;

      const bladeGroup = new THREE.Group();
      bladeGroup.position.set(0.95, 1.35, 0.2);
      bladeGroup.rotation.z = -0.28;
      const bladeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.color), metalness: 0.88, roughness: 0.22 });
      const guardMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.accent), metalness: 0.78, roughness: 0.3 });
      const gripMat = new THREE.MeshStandardMaterial({ color: 0x3b2819, roughness: 0.88 });
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.65, 0.05), bladeMat);
      blade.position.y = 0.65;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.128, 0.32, 4), bladeMat);
      tip.position.y = 1.63;
      tip.rotation.y = Math.PI / 4;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.14), guardMat);
      guard.position.y = -0.18;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.45, 8), gripMat);
      grip.position.y = -0.44;
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), guardMat);
      pommel.position.y = -0.7;
      bladeGroup.add(blade, tip, guard, grip, pommel);

      turntable.add(soldier.root, bladeGroup);
      disposables.push(() => {
        soldier.dispose();
        bladeMat.dispose();
        guardMat.dispose();
        gripMat.dispose();
        bladeGroup.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
        });
      });
      camera.position.set(0, 2.3, 5.5);
      camera.lookAt(0, 1.15, 0);
    } else if (item.category === 'banner') {
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x4b331e, roughness: 0.85 });
      const clothMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.color),
        roughness: 0.72,
        side: THREE.DoubleSide,
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.accent),
        metalness: 0.65,
        roughness: 0.32,
      });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.2, 8), poleMat);
      pole.position.set(-0.55, 1.6, 0);
      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.45, 8), trimMat);
      crossbar.rotation.z = Math.PI / 2;
      crossbar.position.set(0.18, 2.75, 0);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.85, 0.06), clothMat);
      flag.position.set(0.18, 1.8, 0);
      const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), trimMat);
      emblem.position.set(0.18, 1.9, 0.06);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 6), trimMat);
      finial.position.set(-0.55, 3.35, 0);

      turntable.add(pole, crossbar, flag, emblem, finial);
      disposables.push(() => {
        poleMat.dispose();
        clothMat.dispose();
        trimMat.dispose();
        [pole, crossbar, flag, emblem, finial].forEach((m) => m.geometry.dispose());
      });
      camera.position.set(0, 2.35, 5.6);
      camera.lookAt(0, 1.55, 0);
    } else if (item.category === 'vfx') {
      const king = createUnitRig('king', 'player', false, '#3b82f6', mats, {
        soldierColor: '#3b82f6',
        vfxColor: item.color,
      });
      king.root.scale.setScalar(1.45);
      king.selectionRing.visible = true;
      king.holdZRing.visible = false;
      const ringGeo = new THREE.TorusGeometry(1.42, 0.055, 10, 48);
      ringGeo.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.color),
        emissive: new THREE.Color(item.color),
        emissiveIntensity: 0.75,
        roughness: 0.3,
      });
      const fxRing = new THREE.Mesh(ringGeo, ringMat);
      fxRing.position.y = 0.08;
      turntable.add(king.root, fxRing);
      disposables.push(() => {
        king.dispose();
        ringGeo.dispose();
        ringMat.dispose();
      });
      camera.position.set(0, 2.8, 5.5);
      camera.lookAt(0, 0.9, 0);
    } else {
      const knight = createUnitRig('knight', 'player', false, item.color, mats, {
        soldierColor: item.color,
        weaponColor: item.accent,
      });
      knight.root.scale.setScalar(1.42);
      knight.selectionRing.visible = false;
      knight.holdZRing.visible = false;
      turntable.add(knight.root);
      disposables.push(() => knight.dispose());
      camera.position.set(0, 2.25, 4.9);
      camera.lookAt(0, 1.0, 0);
    }

    let raf = 0;
    let last = performance.now();
    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!dragRef.current.active) yawRef.current += dt * 0.52;
      turntable.rotation.y = yawRef.current;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      disposables.forEach((fn) => fn());
      pedGeo.dispose();
      pedMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
      mats.dispose();
      tex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [item.id, item.category, item.color, item.accent]);

  return (
    <div
      ref={hostRef}
      onMouseDown={(e) => {
        dragRef.current = { active: true, x: e.clientX };
      }}
      onMouseMove={(e) => {
        if (!dragRef.current.active) return;
        yawRef.current += (e.clientX - dragRef.current.x) * 0.015;
        dragRef.current.x = e.clientX;
      }}
      onMouseUp={() => {
        dragRef.current.active = false;
      }}
      onMouseLeave={() => {
        dragRef.current.active = false;
      }}
      className="h-52 w-full cursor-grab overflow-hidden rounded-[3px] border border-[#6e5a3d]/55 bg-[radial-gradient(circle_at_50%_38%,rgba(68,54,39,0.52),rgba(18,14,10,0.96))] active:cursor-grabbing"
      title="3D modeli döndürmek için sürükle"
    />
  );
}

function CosmeticThumbCard({ item }: { item: CosmeticItem }) {
  const rarity = RARITY_META[item.rarity];
  const [url, setUrl] = useState<string | null>(() => getCachedCosmeticThumb(item.id));

  useEffect(() => {
    const cached = getCachedCosmeticThumb(item.id);
    if (cached) {
      setUrl(cached);
      return;
    }
    setUrl(null);
    return requestCosmeticThumb(item, (readyUrl) => setUrl(readyUrl));
  }, [item]);

  if (item.category === 'profile_frame') {
    return (
      <div className="relative flex h-[78px] w-full items-center justify-center overflow-hidden rounded-[3px] border border-[#5f4d36]/45 bg-[radial-gradient(circle_at_50%_50%,rgba(64,51,36,0.45),rgba(19,15,11,0.95))]">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-[2px] border-[4px] bg-[#241d17] shadow-inner"
          style={{ borderColor: item.accent }}
        >
          <Crown className="h-5 w-5" style={{ color: item.accent }} />
        </div>
        <span className="absolute bottom-0 left-0 right-0 h-[2px]" style={{ backgroundColor: rarity.color, opacity: 0.85 }} />
      </div>
    );
  }

  if (item.category === 'title') {
    return (
      <div className="relative flex h-[78px] w-full flex-col items-center justify-center overflow-hidden rounded-[3px] border border-[#5f4d36]/45 bg-[radial-gradient(circle_at_50%_45%,rgba(64,51,36,0.45),rgba(19,15,11,0.95))] px-2 text-center">
        <span className="font-display text-sm font-bold leading-tight tracking-wide" style={{ color: item.accent }}>
          {item.badgeText || item.name}
        </span>
        <span className="mt-1.5 h-px w-12" style={{ backgroundColor: item.color }} />
        <span className="absolute bottom-0 left-0 right-0 h-[2px]" style={{ backgroundColor: rarity.color, opacity: 0.85 }} />
      </div>
    );
  }

  return (
    <div className="relative flex h-[78px] w-full items-center justify-center overflow-hidden rounded-[3px] border border-[#5f4d36]/45 bg-[radial-gradient(circle_at_50%_40%,rgba(74,58,42,0.45),rgba(18,14,11,0.96))]">
      {url ? (
        <img src={url} alt={item.name} className="h-full w-full object-contain" draggable={false} />
      ) : (
        <div className="h-6 w-6 animate-pulse rounded-full border border-[#8e744e]/45 bg-[#2d241c]" />
      )}
      <span className="absolute bottom-0 left-0 right-0 h-[2px]" style={{ backgroundColor: rarity.color, opacity: 0.85 }} />
    </div>
  );
}

export function CosmeticPreview({ item, size = 'lg' }: CosmeticPreviewProps) {
  if (size === 'lg') {
    if (item.category === 'profile_frame') {
      return (
        <div
          className="flex h-52 w-full items-center justify-center rounded-[3px] border bg-[radial-gradient(circle_at_50%_42%,rgba(68,54,39,0.45),rgba(18,14,11,0.96))]"
          style={{ borderColor: '#5c4b34' }}
        >
          <div
            className="flex h-28 w-28 items-center justify-center rounded-[3px] border-[6px] bg-[#211b15] shadow-2xl"
            style={{ borderColor: item.accent }}
          >
            <Crown className="h-12 w-12" style={{ color: item.accent }} />
          </div>
        </div>
      );
    }
    if (item.category === 'title') {
      return (
        <div
          className="flex h-52 w-full flex-col items-center justify-center rounded-[3px] border bg-[radial-gradient(circle_at_50%_42%,rgba(68,54,39,0.45),rgba(18,14,11,0.96))] px-4 text-center"
          style={{ borderColor: '#5c4b34' }}
        >
          <span className="font-display text-2xl font-bold tracking-wide" style={{ color: item.accent }}>
            {item.badgeText || item.name}
          </span>
          <span className="mt-2 h-px w-24" style={{ backgroundColor: item.color }} />
          <span className="mt-2 text-[10px] tracking-[0.22em] uppercase text-[#a3947b]">Unvan</span>
        </div>
      );
    }
    return <Cosmetic3DStage item={item} />;
  }

  return <CosmeticThumbCard item={item} />;
}

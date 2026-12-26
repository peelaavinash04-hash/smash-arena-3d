import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const MODEL_URLS: Record<string, string> = {
  // Playable 3D Vehicles (6 real sculpted GLBs!)
  'kart-turbo': '/models/kart-turbo.glb',
  'kart-arcade': '/models/kart-arcade.glb',
  'kart-sportster': '/models/kart-sportster.glb',
  'kart-coupe': '/models/kart-coupe.glb',
  'kart-banana': '/models/kart-banana.glb',
  'kart-supercar': '/models/kart-supercar.glb',

  // Weapons, Pickups & Mode Objectives
  'wpn-missile': '/models/wpn-missile.glb',
  'wpn-bomb': '/models/wpn-bomb.glb',
  'wpn-grenade': '/models/wpn-grenade.glb',
  'wpn-mine': '/models/wpn-mine.glb',
  'wpn-minigun': '/models/wpn-minigun.glb',
  'wpn-cannon': '/models/wpn-cannon.glb',
  'prop-crate': '/models/prop-crate.glb',
  'prop-crown': '/models/prop-crown.glb',

  // Arena Scenery & Props (all 4 arenas!)
  'env-castle': '/models/env-castle.glb',
  'env-tree-lush': '/models/env-tree-lush.glb',
  'env-tree-autumn': '/models/env-tree-autumn.glb',
  'env-pine-snow': '/models/env-pine-snow.glb',
  'env-cabin': '/models/env-cabin.glb',
  'env-rock': '/models/env-rock.glb',
  'env-banner-red': '/models/env-banner-red.glb',
  'env-banner-blue': '/models/env-banner-blue.glb',
  'env-banner-gold': '/models/env-banner-gold.glb',
  'env-barrel': '/models/env-barrel.glb',
  'env-crates': '/models/env-crates.glb',
  'env-pillar': '/models/env-pillar.glb',
  'env-chest': '/models/env-chest.glb',
  'env-grandstand': '/models/env-grandstand.glb',
  'env-grandstand-round': '/models/env-grandstand-round.glb',
  'env-gantry': '/models/env-gantry.glb',
  'env-pits': '/models/env-pits.glb',
  'env-banner-tower': '/models/env-banner-tower.glb',
  'env-flag-checkers': '/models/env-flag-checkers.glb',
  'env-lightpost': '/models/env-lightpost.glb',

  // Kept wreck debris & traffic cones (Textures/colormap.png)
  'debris-tire': '/models/debris-tire.glb',
  'debris-bumper': '/models/debris-bumper.glb',
  'debris-spoiler': '/models/debris-spoiler-a.glb',
  cone: '/models/cone.glb',
};

interface KartModelMeta {
  rotY: number;
  targetLen: number;
  openCockpit: boolean;
  seatYFrac: number;
  seatOffsetZ: number;
  wheelSpinAxis: 'x' | 'z';
}

export const KART_MODEL_META: Record<string, KartModelMeta> = {
  'kart-turbo': {
    rotY: 0,
    targetLen: 3.7,
    openCockpit: true,
    seatYFrac: 0.56,
    seatOffsetZ: -0.25,
    wheelSpinAxis: 'x',
  },
  'kart-arcade': {
    rotY: 0,
    targetLen: 3.65,
    openCockpit: true,
    seatYFrac: 0.55,
    seatOffsetZ: -0.18,
    wheelSpinAxis: 'x',
  },
  'kart-sportster': {
    rotY: 0,
    targetLen: 3.9,
    openCockpit: false,
    seatYFrac: 0.52,
    seatOffsetZ: -0.22,
    wheelSpinAxis: 'x',
  },
  'kart-coupe': {
    rotY: 0,
    targetLen: 4.15,
    openCockpit: false,
    seatYFrac: 0.65,
    seatOffsetZ: 0,
    wheelSpinAxis: 'x',
  },
  'kart-banana': {
    rotY: 0,
    targetLen: 4.05,
    openCockpit: true,
    seatYFrac: 0.58,
    seatOffsetZ: -0.15,
    wheelSpinAxis: 'x',
  },
  'kart-supercar': {
    rotY: 0,
    targetLen: 4.25,
    openCockpit: false,
    seatYFrac: 0.65,
    seatOffsetZ: 0,
    wheelSpinAxis: 'x',
  },
};

const cache = new Map<string, THREE.Group>();
const failed = new Set<string>();
let preloadPromise: Promise<void> | null = null;

export function preloadAssets(): Promise<void> {
  if (preloadPromise) return preloadPromise;

  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  dracoLoader.preload();

  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);

  preloadPromise = Promise.all(
    Object.entries(MODEL_URLS).map(
      ([key, url]) =>
        new Promise<void>((resolve) => {
          loader.load(
            url,
            (gltf) => {
              gltf.scene.traverse((obj) => {
                if (obj instanceof THREE.Mesh) {
                  obj.castShadow = true;
                  obj.receiveShadow = true;
                }
              });
              cache.set(key, gltf.scene);
              resolve();
            },
            undefined,
            (err) => {
              console.warn(`[AssetLoader] Failed to load ${key} (${url}):`, err);
              failed.add(key);
              resolve();
            }
          );
        })
    )
  ).then(() => undefined);

  return preloadPromise;
}

export function hasModel(key: string): boolean {
  return cache.has(key);
}

export function getAssetStats(): { loaded: number; failed: number; failedKeys: string[]; keys: string[] } {
  return {
    loaded: cache.size,
    failed: failed.size,
    failedKeys: Array.from(failed),
    keys: Array.from(cache.keys()),
  };
}

/**
 * Clones a loaded GLB with independent materials & marks meshes sharedGeo=true
 * so disposing scene props/projectiles never frees cached BufferGeometries.
 */
export function cloneModel(key: string): THREE.Group | null {
  const src = cache.get(key);
  if (!src) return null;
  const clone = src.clone(true);
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.userData.sharedGeo = true;
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => m.clone());
      } else if (obj.material) {
        obj.material = obj.material.clone();
      }
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return clone;
}

/**
 * Normalizes any GLB prop so its bottom sits flush at y=0 and X/Z are centered.
 */
export function buildNormalizedModel(
  key: string,
  targetHeight: number,
  targetMaxSpan?: number,
  rotY = 0,
  options?: { castShadow?: boolean; roughness?: number; envMapIntensity?: number; metalness?: number }
): THREE.Group | null {
  const raw = cloneModel(key);
  if (!raw) return null;
  if (rotY !== 0) raw.rotation.y = rotY;
  raw.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(raw);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let scale = targetHeight / Math.max(size.y, 0.001);
  if (targetMaxSpan && targetMaxSpan > 0) {
    const maxHoriz = Math.max(size.x, size.z, 0.001);
    scale = Math.min(scale, targetMaxSpan / maxHoriz);
  }
  raw.scale.setScalar(scale);
  raw.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  raw.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (options?.castShadow === false) obj.castShadow = false;
      const m = obj.material;
      if (m instanceof THREE.MeshStandardMaterial) {
        if (m.map) m.color.setHex(0xffffff);
        if (options?.roughness !== undefined) m.roughness = options.roughness;
        if (options?.metalness !== undefined) m.metalness = options.metalness;
        if (options?.envMapIntensity !== undefined) m.envMapIntensity = options.envMapIntensity;
        else m.envMapIntensity = Math.min(m.envMapIntensity ?? 0.5, 0.45);
      }
    }
  });

  const wrapper = new THREE.Group();
  wrapper.add(raw);
  return wrapper;
}

/**
 * Scales a GLB prop to fill a specific 3D collision footprint (e.g. cabins, grandstands).
 */
export function buildNormalizedToBox(
  key: string,
  targetW: number,
  targetH: number,
  targetD: number,
  rotY = 0
): THREE.Group | null {
  const raw = cloneModel(key);
  if (!raw) return null;
  if (rotY !== 0) raw.rotation.y = rotY;
  raw.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(raw);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const sx = targetW / Math.max(size.x, 0.001);
  const sy = targetH / Math.max(size.y, 0.001);
  const sz = targetD / Math.max(size.z, 0.001);
  raw.scale.set(sx, sy, sz);
  raw.position.set(-center.x * sx, -box.min.y * sy, -center.z * sz);
  raw.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      if (obj.material.map) obj.material.color.setHex(0xffffff);
      obj.material.envMapIntensity = 0.35;
    }
  });

  const wrapper = new THREE.Group();
  wrapper.add(raw);
  return wrapper;
}

export interface PreparedKartModel {
  root: THREE.Group;
  frontWheels: THREE.Object3D[];
  allWheels: THREE.Object3D[];
  bodyTopY: number;
  weaponMountY: number;
  seatOffsetZ: number;
  hasBuiltInDriver: boolean;
}

export function buildImportedKartMesh(key: string, _paintHex: string): PreparedKartModel | null {
  if (!key) return null;
  const raw = cloneModel(key);
  if (!raw) return null;

  const meta = KART_MODEL_META[key] ?? {
    rotY: 0,
    targetLen: 3.8,
    openCockpit: true,
    seatYFrac: 0.55,
    seatOffsetZ: -0.2,
    wheelSpinAxis: 'x',
  };

  if (meta.rotY !== 0) raw.rotation.y = meta.rotY;
  raw.updateMatrixWorld(true);

  const box0 = new THREE.Box3().setFromObject(raw);
  const size0 = new THREE.Vector3();
  const center0 = new THREE.Vector3();
  box0.getSize(size0);
  box0.getCenter(center0);

  // If width > length, auto-check in QA visually; default keeps specified rotY
  const maxHoriz = Math.max(size0.x, size0.z, 0.001);
  const scale = meta.targetLen / maxHoriz;
  raw.scale.setScalar(scale);
  raw.position.set(-center0.x * scale, -box0.min.y * scale, -center0.z * scale);

  const wrapper = new THREE.Group();
  wrapper.add(raw);
  wrapper.updateMatrixWorld(true);

  const frontWheels: THREE.Object3D[] = [];
  const allWheels: THREE.Object3D[] = [];
  const seenWheels = new Set<THREE.Object3D>();

  raw.traverse((obj) => {
    const nm = obj.name.toLowerCase();
    // Only spin/steer wheel nodes whose local origin sits near the wheel's own center
    // (combined/off-origin meshes like kart-turbo's 'wheel_2' would swing through the chassis!)
    if (
      (nm.includes('wheel') || nm.includes('tire')) &&
      !nm.includes('support') &&
      !nm.includes('wheel_2') &&
      !nm.includes('backwheels') &&
      !seenWheels.has(obj) &&
      key !== 'kart-turbo' &&
      key !== 'kart-banana'
    ) {
      seenWheels.add(obj);
      allWheels.push(obj);
      if (nm.includes('front')) frontWheels.push(obj);
    }

    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const upgraded = mats.map((m) => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return m;
        const mName = (m.name || '').toLowerCase();
        const isTire =
          nm.includes('wheel') ||
          nm.includes('tire') ||
          mName.includes('tire') ||
          mName.includes('rubber') ||
          mName.includes('black');
        const isGlass = mName.includes('glass') || mName.includes('window') || mName.includes('windshield');
        const col = m.map || m.vertexColors ? new THREE.Color(0xffffff) : m.color.clone();

        return new THREE.MeshPhysicalMaterial({
          color: col,
          map: m.map ?? null,
          normalMap: m.normalMap ?? null,
          roughnessMap: m.roughnessMap ?? null,
          metalnessMap: m.metalnessMap ?? null,
          vertexColors: Boolean(m.vertexColors),
          transparent: m.transparent || isGlass,
          opacity: isGlass ? Math.min(m.opacity, 0.72) : m.opacity,
          roughness: isTire ? 0.86 : isGlass ? 0.08 : m.roughnessMap ? 1.0 : Math.max(0.22, Math.min(0.45, m.roughness)),
          metalness: isTire ? 0.04 : isGlass ? 0.25 : m.metalnessMap ? 1.0 : Math.min(0.65, Math.max(0.12, m.metalness)),
          clearcoat: isTire ? 0.0 : isGlass ? 1.0 : 0.82,
          clearcoatRoughness: 0.08,
          envMapIntensity: isTire ? 0.35 : isGlass ? 1.45 : 1.05,
        });
      });
      obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];
    }
  });

  const finalBox = new THREE.Box3().setFromObject(wrapper);
  const bodyTopY = Math.max(0.68, finalBox.max.y * meta.seatYFrac);
  const weaponMountY = Math.min(2.35, Math.max(1.25, finalBox.max.y + 0.12));
  return {
    root: wrapper,
    frontWheels,
    allWheels,
    bodyTopY,
    weaponMountY,
    seatOffsetZ: meta.seatOffsetZ,
    hasBuiltInDriver: !meta.openCockpit,
  };
}

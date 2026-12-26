import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const MODEL_URLS: Record<string, string> = {
  'kart-oobi': '/models/kart-oobi.glb',
  'kart-oodi': '/models/kart-oodi.glb',
  'kart-ooli': '/models/kart-ooli.glb',
  'kart-oopi': '/models/kart-oopi.glb',
  'kart-oozi': '/models/kart-oozi.glb',
  'race': '/models/race.glb',
  'debris-tire': '/models/debris-tire.glb',
  'debris-bumper': '/models/debris-bumper.glb',
  'debris-spoiler': '/models/debris-spoiler-a.glb',
  'cone': '/models/cone.glb',
  'character': '/models/character.glb',
  'flag': '/models/flag.glb',
  'cloud': '/models/cloud.glb',
  'forest': '/models/decoration-forest.glb',
  'tents': '/models/decoration-tents.glb',
};

const MODEL_ATLAS_OVERRIDE: Record<string, string> = {
  forest: '/models/Textures/colormap-racing.png',
  tents: '/models/Textures/colormap-racing.png',
  character: '/models/Textures/colormap-platformer.png',
  flag: '/models/Textures/colormap-platformer.png',
  cloud: '/models/Textures/colormap-platformer.png',
};

const cache = new Map<string, THREE.Group>();
const atlasCache = new Map<string, THREE.Texture>();
const failed = new Set<string>();
let preloadPromise: Promise<void> | null = null;

function loadAtlasTexture(texLoader: THREE.TextureLoader, url: string): Promise<THREE.Texture | null> {
  if (atlasCache.has(url)) return Promise.resolve(atlasCache.get(url)!);
  return new Promise((resolve) => {
    texLoader.load(
      url,
      (tex) => {
        tex.flipY = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        atlasCache.set(url, tex);
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

export function preloadAssets(): Promise<void> {
  if (preloadPromise) return preloadPromise;
  const loader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();

  const atlasUrls = Array.from(new Set(Object.values(MODEL_ATLAS_OVERRIDE)));
  preloadPromise = Promise.all(atlasUrls.map((u) => loadAtlasTexture(texLoader, u))).then(() =>
    Promise.all(
      Object.entries(MODEL_URLS).map(
        ([key, url]) =>
          new Promise<void>((resolve) => {
            const overrideUrl = MODEL_ATLAS_OVERRIDE[key];
            const overrideTex = overrideUrl ? atlasCache.get(overrideUrl) ?? null : null;
            loader.load(
              url,
              (gltf) => {
                gltf.scene.traverse((obj) => {
                  if (obj instanceof THREE.Mesh) {
                    obj.castShadow = true;
                    obj.receiveShadow = true;
                    if (overrideTex && obj.material instanceof THREE.MeshStandardMaterial) {
                      obj.material = obj.material.clone();
                      obj.material.map = overrideTex;
                      obj.material.color.setHex(0xffffff);
                      obj.material.needsUpdate = true;
                    }
                  }
                });
                cache.set(key, gltf.scene);
                resolve();
              },
              undefined,
              () => {
                failed.add(key);
                resolve();
              }
            );
          })
      )
    )
  ).then(() => undefined);
  return preloadPromise;
}

export function hasModel(key: string): boolean {
  return cache.has(key);
}

export function getAssetStats(): { loaded: number; failed: number; keys: string[] } {
  return {
    loaded: cache.size,
    failed: failed.size,
    keys: Array.from(cache.keys()),
  };
}

/**
 * Clones a loaded GLB model with independent materials so paint tinting never mutates cached originals.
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
 * Clones a GLB arena prop, aligns its bottom cleanly at y=0, scales uniformly,
 * and upgrades mapped materials to preserve Kenney's colormap atlas crisply.
 */
export function buildImportedProp(key: string, targetHeight: number): THREE.Group | null {
  const raw = cloneModel(key);
  if (!raw) return null;
  raw.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(raw);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const h = Math.max(size.y, 0.001);
  const scale = targetHeight / h;
  raw.scale.setScalar(scale);
  raw.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  raw.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const m = obj.material;
      if (m instanceof THREE.MeshStandardMaterial) {
        if (m.map) {
          m.color.setHex(0xffffff);
        }
        m.roughness = key === 'flag' || key === 'tents' ? 0.72 : 0.62;
        m.envMapIntensity = 0.35;
      }
    }
  });
  const wrapper = new THREE.Group();
  wrapper.add(raw);
  return wrapper;
}

/**
 * Normalizes an imported Kenney kart GLB: aligns bottom at y=0, scales target length,
 * upgrades body materials to glossy clearcoat PBR tinted by paintHex, and returns wheel handles.
 */
export interface PreparedKartModel {
  root: THREE.Group;
  frontWheels: THREE.Object3D[];
  allWheels: THREE.Object3D[];
  bodyTopY: number;
  seatOffsetZ: number;
  hasBuiltInDriver: boolean;
}

export function buildImportedKartMesh(key: string, paintHex: string): PreparedKartModel | null {
  if (!key) return null;
  const raw = cloneModel(key);
  if (!raw) return null;

  raw.rotation.y = Math.PI;
  raw.updateMatrixWorld(true);

  const box0 = new THREE.Box3().setFromObject(raw);
  const size0 = new THREE.Vector3();
  const center0 = new THREE.Vector3();
  box0.getSize(size0);
  box0.getCenter(center0);

  const maxHoriz = Math.max(size0.x, size0.z, 0.001);
  const targetLen = key === 'race' ? 3.55 : 3.15;
  const scale = targetLen / maxHoriz;
  raw.scale.setScalar(scale);
  raw.position.set(-center0.x * scale, -box0.min.y * scale, -center0.z * scale);

  const wrapper = new THREE.Group();
  wrapper.add(raw);
  wrapper.updateMatrixWorld(true);

  const tint = new THREE.Color(paintHex);
  const frontWheels: THREE.Object3D[] = [];
  const allWheels: THREE.Object3D[] = [];
  const seenWheels = new Set<THREE.Object3D>();
  const hasBuiltInDriver = key.startsWith('kart-oo');

  raw.traverse((obj) => {
    const nm = obj.name.toLowerCase();
    if (nm.includes('wheel') && !seenWheels.has(obj)) {
      seenWheels.add(obj);
      allWheels.push(obj);
      if (nm.includes('front')) frontWheels.push(obj);
    }

    if (obj instanceof THREE.Mesh) {
      const m = obj.material;
      if (m instanceof THREE.MeshStandardMaterial) {
        if (m.map) {
          // CRITICAL: Kenney Car Kit uses a single multi-color texture atlas (colormap.png).
          // Keep color WHITE so tires stay black, helmets stay crisp, and stripes never wash pink!
          obj.material = new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            map: m.map,
            roughness: nm.includes('wheel') ? 0.86 : 0.28,
            metalness: nm.includes('wheel') ? 0.04 : 0.16,
            clearcoat: nm.includes('wheel') ? 0.0 : 0.85,
            clearcoatRoughness: 0.07,
            envMapIntensity: nm.includes('wheel') ? 0.35 : 1.15,
          });
        } else {
          // Untextured material slot: safe to apply glossy clearcoat + user tint
          const mName = (m.name || '').toLowerCase();
          const isTire = nm.includes('wheel') || nm.includes('tire') || mName.includes('dark');
          obj.material = new THREE.MeshPhysicalMaterial({
            color: isTire ? m.color.clone() : tint.clone().lerp(m.color, 0.25),
            roughness: isTire ? 0.86 : 0.26,
            metalness: isTire ? 0.04 : 0.2,
            clearcoat: isTire ? 0.0 : 0.9,
            clearcoatRoughness: 0.06,
            envMapIntensity: isTire ? 0.35 : 1.25,
          });
        }
      }
    }
  });

  const finalBox = new THREE.Box3().setFromObject(wrapper);
  const bodyTopY = Math.min(1.5, Math.max(0.7, finalBox.max.y * (key === 'race' ? 0.5 : 0.7)));
  return {
    root: wrapper,
    frontWheels,
    allWheels,
    bodyTopY,
    seatOffsetZ: key === 'race' ? -0.18 : -0.18,
    hasBuiltInDriver,
  };
}

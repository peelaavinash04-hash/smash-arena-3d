import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const MODELS_DIR = path.join(ROOT, 'public', 'models');
const DRACO_DIR = path.join(ROOT, 'public', 'draco');
const THREE_DRACO_SRC = path.join(ROOT, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'draco', 'gltf');

fs.mkdirSync(MODELS_DIR, { recursive: true });
fs.mkdirSync(DRACO_DIR, { recursive: true });

// 1. Copy local Draco decoder so Draco-compressed GLBs work 100% offline with zero CDN dependency
for (const file of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']) {
  const src = path.join(THREE_DRACO_SRC, file);
  const dst = path.join(DRACO_DIR, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dst);
    console.log(`[DRACO] Copied ${file} (${fs.statSync(dst).size} B)`);
  } else {
    console.warn(`[DRACO] Missing ${src}`);
  }
}

// 2. Remove old unused low-poly Kenney models (keep debris-*.glb, cone.glb, Textures/colormap.png)
const removeList = [
  'kart-oobi.glb',
  'kart-oodi.glb',
  'kart-ooli.glb',
  'kart-oopi.glb',
  'kart-oozi.glb',
  'race.glb',
  'character.glb',
  'cloud.glb',
  'flag.glb',
  'decoration-forest.glb',
  'decoration-tents.glb',
  'Textures/colormap-racing.png',
  'Textures/colormap-platformer.png',
];
for (const rel of removeList) {
  const full = path.join(MODELS_DIR, rel);
  if (fs.existsSync(full)) {
    fs.unlinkSync(full);
    console.log(`[CLEAN] Removed ${rel}`);
  }
}

const KAYKIT_BASE =
  'https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/main/addons/kaykit_dungeon_remastered/Assets/gltf';
const STADIUM_BASE =
  'https://raw.githubusercontent.com/builtbyhand/mario-kart/main/app/src/main/assets/game/models/environment';

const MAX_BYTES = 1_500_000;

/** @type {Array<{ file: string; urls: string[]; maxBytes?: number; credit: string }>} */
const ASSETS = [
  // Karts & Vehicles (6 playable chassis in Garage)
  {
    file: 'kart-turbo.glb',
    urls: [
      'https://raw.githubusercontent.com/mustache-dev/Mario-Kart-3.js/main/public/kart-transformed.glb',
      'https://raw.githubusercontent.com/mustache-dev/Mario-Kart-3.js/main/public/models/kart.glb',
    ],
    credit: 'Mario-Kart-3.js community kart (GitHub)',
  },
  {
    file: 'kart-arcade.glb',
    urls: ['https://static.poly.pizza/b8d00b75-bdc5-4d05-9ce4-22358da13982.glb'],
    credit: 'Go kart by Poly by Google (CC-BY 3.0)',
  },
  {
    file: 'kart-sportster.glb',
    urls: ['https://static.poly.pizza/79e131da-1624-4ec1-b655-86ab3d9b166d.glb'],
    credit: 'Sportster by Chris Tarello (CC-BY 3.0)',
  },
  {
    file: 'kart-coupe.glb',
    urls: ['https://static.poly.pizza/34db1344-31cc-49ac-bc46-c055f68e39ca.glb'],
    credit: 'Sports Car by Quaternius (CC0)',
  },
  {
    file: 'kart-banana.glb',
    urls: ['https://static.poly.pizza/834b3d40-b61f-411b-b63b-2adf51bc15c9.glb'],
    credit: 'Cartoon Banana Car by Felipe Lujan-Bear (CC-BY 3.0)',
  },
  {
    file: 'kart-supercar.glb',
    urls: [
      'https://static.poly.pizza/f89a22bb-46b5-4740-88cb-f014b52c7ca4.glb',
      'https://static.poly.pizza/c0e96faa-80e9-422f-a783-b1d7326b7c9b.glb',
    ],
    credit: 'Supercar (F40 / Dominus Body) via Poly.pizza (CC-BY 3.0)',
  },

  // Weapons, Pickups & Mode Objectives
  {
    file: 'wpn-missile.glb',
    urls: ['https://static.poly.pizza/bae77cff-57c6-4cb4-8ccf-7bc61a9b1d20.glb'],
    credit: 'Missile by Jarlan Perez (CC-BY 3.0)',
  },
  {
    file: 'wpn-bomb.glb',
    urls: ['https://static.poly.pizza/104c956e-64cb-4f68-b0d7-eb4c64b42c4c.glb'],
    credit: 'Bomb by Quaternius (CC0)',
  },
  {
    file: 'wpn-grenade.glb',
    urls: ['https://static.poly.pizza/8f850e54-8b99-4ddf-851e-48abfc49887f.glb'],
    credit: 'Frag Grenade by Pichuliru (CC0)',
  },
  {
    file: 'wpn-mine.glb',
    urls: ['https://static.poly.pizza/aa52f306-d47d-4872-8967-10f6682b6d68.glb'],
    credit: 'Spike Mine by Aaron Clifford (CC-BY 3.0)',
  },
  {
    file: 'wpn-minigun.glb',
    urls: ['https://static.poly.pizza/7fece226-4204-46f3-b7ab-c7299a3cc8ec.glb'],
    credit: 'Gun Turret Minigun by Thardoc (CC-BY 3.0)',
  },
  {
    file: 'wpn-cannon.glb',
    urls: ['https://static.poly.pizza/9dfd7454-b74c-4fa8-ba18-1bfe280f4446.glb'],
    credit: 'Cannon by Poly by Google (CC-BY 3.0)',
  },
  {
    file: 'prop-crate.glb',
    urls: ['https://static.poly.pizza/11ede42b-11d5-445f-a145-9c9f89ae9b3f.glb'],
    credit: 'Pickup Crate by Quaternius (CC0)',
  },
  {
    file: 'prop-crown.glb',
    urls: ['https://static.poly.pizza/91ea8a96-88d1-4ccf-b4b7-3c9012c220b5.glb'],
    credit: 'Crown by Poly by Google (CC-BY 3.0)',
  },

  // Environment Sets Across All 4 Arenas
  {
    file: 'env-castle.glb',
    urls: [
      'https://static.poly.pizza/18456966-20f7-4d3c-ac6f-bf512bfbda81.glb',
      'https://static.poly.pizza/f34a83cb-53bd-46be-8b33-22fdc3f41f16.glb',
    ],
    credit: 'Castle by jeremy / Poly by Google (CC-BY 3.0)',
  },
  {
    file: 'env-tree-lush.glb',
    urls: ['https://static.poly.pizza/2ee1f9a2-b660-4748-ba7d-328055677b00.glb'],
    credit: 'Tree by Jarlan Perez (CC-BY 3.0)',
  },
  {
    file: 'env-tree-autumn.glb',
    urls: ['https://static.poly.pizza/653f3101-2c31-4d15-9e54-3d81aeca345a.glb'],
    credit: 'Autumn Tree by Quaternius (CC0)',
  },
  {
    file: 'env-pine-snow.glb',
    urls: ['https://static.poly.pizza/1e077c40-f8df-4322-9faf-964faecc5860.glb'],
    credit: 'Pine Tree with Snow by Quaternius (CC0)',
  },
  {
    file: 'env-cabin.glb',
    urls: [
      'https://static.poly.pizza/d45419a5-7d90-4eed-80bf-5b2b86cf824b.glb',
      'https://static.poly.pizza/a10b57b6-1926-47ea-8513-b971cc3a2a59.glb',
    ],
    credit: 'Alpine Cabin by Jakers_H / Poly by Google (CC-BY 3.0)',
  },
  {
    file: 'env-rock.glb',
    urls: ['https://static.poly.pizza/0ffcfce1-6983-4cb1-b055-77f71d50f3f1.glb'],
    credit: 'Rock by Quaternius (CC0)',
  },

  // KayKit Dungeon Remastered CC0 Props
  {
    file: 'env-banner-red.glb',
    urls: [`${KAYKIT_BASE}/banner_shield_red.gltf.glb`],
    credit: 'KayKit Dungeon Remastered (CC0)',
  },
  {
    file: 'env-banner-blue.glb',
    urls: [`${KAYKIT_BASE}/banner_shield_blue.gltf.glb`],
    credit: 'KayKit Dungeon Remastered (CC0)',
  },
  {
    file: 'env-banner-gold.glb',
    urls: [`${KAYKIT_BASE}/banner_shield_yellow.gltf.glb`],
    credit: 'KayKit Dungeon Remastered (CC0)',
  },
  {
    file: 'env-barrel.glb',
    urls: [`${KAYKIT_BASE}/barrel_large_decorated.gltf.glb`],
    credit: 'KayKit Dungeon Remastered (CC0)',
  },
  {
    file: 'env-crates.glb',
    urls: [`${KAYKIT_BASE}/crates_stacked.gltf.glb`],
    credit: 'KayKit Dungeon Remastered (CC0)',
  },
  {
    file: 'env-pillar.glb',
    urls: [`${KAYKIT_BASE}/pillar_decorated.gltf.glb`],
    credit: 'KayKit Dungeon Remastered (CC0)',
  },
  {
    file: 'env-chest.glb',
    urls: [`${KAYKIT_BASE}/chest_gold.gltf.glb`, `${KAYKIT_BASE}/chest_gold.glb`],
    credit: 'KayKit Dungeon Remastered (CC0)',
  },

  // Non-IP Speedway Stadium GLBs
  {
    file: 'env-grandstand.glb',
    urls: [`${STADIUM_BASE}/grandStandCovered.glb`],
    credit: 'builtbyhand/mario-kart stadium props (GitHub)',
  },
  {
    file: 'env-grandstand-round.glb',
    urls: [`${STADIUM_BASE}/grandStandRound.glb`],
    credit: 'builtbyhand/mario-kart stadium props (GitHub)',
  },
  {
    file: 'env-gantry.glb',
    urls: [`${STADIUM_BASE}/overheadLights.glb`],
    credit: 'builtbyhand/mario-kart stadium props (GitHub)',
  },
  {
    file: 'env-pits.glb',
    urls: [`${STADIUM_BASE}/pitsGarage.glb`],
    credit: 'builtbyhand/mario-kart stadium props (GitHub)',
  },
  {
    file: 'env-banner-tower.glb',
    urls: [`${STADIUM_BASE}/bannerTowerRed.glb`],
    credit: 'builtbyhand/mario-kart stadium props (GitHub)',
  },
  {
    file: 'env-flag-checkers.glb',
    urls: [`${STADIUM_BASE}/flagCheckers.glb`],
    credit: 'builtbyhand/mario-kart stadium props (GitHub)',
  },
  {
    file: 'env-lightpost.glb',
    urls: [`${STADIUM_BASE}/lightPostModern.glb`],
    credit: 'builtbyhand/mario-kart stadium props (GitHub)',
  },
];

function checkGlb(buf) {
  if (buf.length < 20) return { ok: false, reason: 'too small' };
  const magic = buf.subarray(0, 4).toString('ascii');
  if (magic !== 'glTF') return { ok: false, reason: `bad magic=${magic}` };
  const jsonLen = buf.readUInt32LE(12);
  const jsonStr = buf.subarray(20, Math.min(buf.length, 20 + jsonLen)).toString('utf8');
  const draco = jsonStr.includes('KHR_draco_mesh_compression');
  const hasTex = jsonStr.includes('"images"');
  const hasMat = jsonStr.includes('"materials"');
  const extUri = jsonStr.includes('Textures/') || jsonStr.includes('.png"');
  return { ok: true, draco, hasTex, hasMat, extUri };
}

async function downloadWithRetry(url) {
  let lastErr;
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(url, { redirect: 'follow' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const ab = await res.arrayBuffer();
      return Buffer.from(ab);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

const report = [];
for (const asset of ASSETS) {
  const dest = path.join(MODELS_DIR, asset.file);
  const cap = asset.maxBytes ?? MAX_BYTES;
  let saved = false;
  let lastNote = '';
  for (const url of asset.urls) {
    try {
      const buf = await downloadWithRetry(url);
      if (buf.length > cap) {
        lastNote = `skipped (${Math.round(buf.length / 1024)} KB > ${Math.round(cap / 1024)} KB cap)`;
        console.log(`[SKIP] ${asset.file} from ${url}: ${lastNote}`);
        continue;
      }
      const info = checkGlb(buf);
      if (!info.ok) {
        lastNote = info.reason;
        console.log(`[BAD] ${asset.file} from ${url}: ${info.reason}`);
        continue;
      }
      fs.writeFileSync(dest, buf);
      console.log(
        `[OK] ${asset.file.padEnd(26)} ${(buf.length / 1024).toFixed(1).padStart(7)} KB | draco=${info.draco} tex=${info.hasTex} mat=${info.hasMat} extUri=${info.extUri}`
      );
      report.push({ file: asset.file, bytes: buf.length, url, ...info });
      saved = true;
      break;
    } catch (err) {
      lastNote = String(err.message || err);
      console.log(`[ERR] ${asset.file} from ${url}: ${lastNote}`);
    }
  }
  if (!saved) {
    console.error(`[FAIL] ${asset.file}: ${lastNote}`);
    report.push({ file: asset.file, failed: true, note: lastNote });
  }
}

const failed = report.filter((r) => r.failed);
const totalBytes = report.reduce((s, r) => s + (r.bytes || 0), 0);
console.log(`\nSummary: ${report.length - failed.length}/${report.length} saved, total=${(totalBytes / 1024 / 1024).toFixed(2)} MB, failed=${failed.length}`);
if (failed.length > 0) {
  console.log('Failed list:', failed.map((f) => `${f.file} (${f.note})`).join(', '));
  process.exitCode = 1;
}

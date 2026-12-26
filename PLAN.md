# Smash Arena 3D — Complete Blueprint (v4: High-Detail 3D GLB Overhaul, Mounted Weapons & Live Cloudflare Deploy)

An original, joyful, sunlit 3D multiplayer kart-battle arena game inspired by *Smash Karts*' arcade philosophy — 38 verified real 3D `.glb` assets (vehicles, weapons, pickups, castles, stadium grandstands, cabins, trees, banners, pillars, crates, barrels), volumetric GLSL fireballs & smoke blasts, manual-activation `Star` / `Spiky` powers, hold-to-charge `Grenuke` catapult, subtle Rocket homing, procedural Web Audio SFX, full PWA, mobile corner arrows, and live deployment on Cloudflare Workers + SQLite Durable Objects at **`https://smashkarts.avinashpeela.in`**.

## v4 Asset & Gameplay Overhaul
1. **Local Draco Decoder (`public/draco/`) & 38 Real 3D `.glb` Models (`scripts/fetch-v4-models.mjs`):**
   - **6 Playable 3D Vehicles:** `Turbo Kart` (`kart-turbo.glb`, Draco-compressed + embedded textures), `Arcade Go-Kart` (`kart-arcade.glb`), `Sportster` (`kart-sportster.glb`), `Street Coupe` (`kart-coupe.glb`), `Banana Kart` (`kart-banana.glb`), `GT Supercar` (`kart-supercar.glb`) + procedural beveled `Classic Kart` fallback. Automatic `localStorage` migration in `ProfileStore.ts` swaps legacy v3 chassis IDs cleanly to `turbo`.
   - **3D Weapons, Pickups & Mode Objectives:** `wpn-missile.glb`, `wpn-bomb.glb`, `wpn-grenade.glb`, `wpn-mine.glb` (with matte blast-zone ring), `wpn-minigun.glb` (with muzzle flash), `wpn-cannon.glb` (roof-mounted catapult), `prop-crate.glb` (with `?` plates), and `prop-crown.glb` (golden royal crown).
   - **All 4 Arenas Overhauled:**
     - **Sunny Fort:** Monumental `env-castle.glb` corner fortresses, `env-pillar.glb` keep columns, grounded KayKit shield banners (`red`/`blue`/`gold`), `env-crates.glb`, `env-barrel.glb`, `env-chest.glb`, `env-tree-lush.glb`, `env-tree-autumn.glb`, `env-rock.glb`, `cone.glb`.
     - **Speedway Circuit:** `env-grandstand.glb`, `env-grandstand-round.glb`, `env-gantry.glb` overhead start lights, `env-pits.glb` pit garages, `env-banner-tower.glb`, `env-flag-checkers.glb`, `env-lightpost.glb`, `env-tree-lush.glb`, `cone.glb`.
     - **Snowpark:** Real 3D `env-cabin.glb` alpine lodges with decks/stairs fitted to collision footprints, `env-pine-snow.glb` forest ring, grounded shield banners, cones, crates, barrels, rocks around the glossy frozen ice pond.
     - **Sky Arena:** Floating grass islands with `env-pillar.glb` atop corner pedestals, grounded shield banners, stacked crates with clay pottery, lush trees, rocks, and cones over a sunlit cloud sea.
2. **Powers & Weapons Rework:**
   - Manual activation for **`Star Power`** and **`Spiky-Go-Round`** (`READY`/`USE` state, triggered by Space/Fire, floating preview emblem above kart, synced via WebSocket `fire` event).
   - Real 3D **mounted weapon rigs** on every kart before firing.
   - Subtle forward-cone **Rocket homing**, **Minigun muzzle flash**, **Mega Nuke rising mushroom column**, **Grenuke quick-tap + hold-to-charge catapult** with 3D parabolic arc & bullseye landing ring, multiplayer `vy` sync, and `sharedGeo` disposal guards across `GameEngine`, `CombatSystem`, and `ModeManager`.
3. **Full Credits, PWA v5 & Mobile Arrows:** Credited all Poly.pizza CC-BY/CC0 authors, KayKit, Quaternius, and open-source contributors inside the Credits modal. `sw.js` bumped to `smash-arena-3d-v5`.

## Verification & Deployment
- **Build:** `npm run build` (`tsc --noEmit && vite build`) — `0` errors.
- **Playwright `.webm` Video & Visual QA (`scripts/qa-suite.mjs`):** `38/38` GLB assets loaded, `0` failed, `0` console/page errors; manual `Spiky-Go-Round` verified (`armedBefore: true -> armedAfter: false, spikyLeftAfter: 9`); all 4 modes pass (`ffa`/`ctf`/`hat`/`gems`); 2-browser room-code multiplayer verified.
- **GitHub & Live Cloudflare:** Pushed on `main` to `https://github.com/peelaavinash04-hash/smash-arena-3d` and deployed live via Cloudflare Workers Static Assets + SQLite Durable Objects (`MatchRoom`) to **`https://smashkarts.avinashpeela.in`**.

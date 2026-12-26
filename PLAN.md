# Smash Arena 3D — Complete Blueprint (v3 Overhaul: CC0 GLB Models, Volumetric VFX, PWA & Mobile Arrows)

An original, joyful, sunlit 3D multiplayer kart-battle arena game inspired by *Smash Karts*' arcade philosophy — 100% original code, CC0 Kenney 3D `.glb` models with external colormap atlases, volumetric GLSL fireball/smoke blasts, procedural Web Audio SFX, full PWA installability, mobile corner-arrow controls, zero paid dependencies, built for desktop and mobile browsers, and deployed on free Cloudflare Workers + SQLite Durable Objects (`https://smashkarts.avinashpeela.in`).

> Built cleanly from public gameplay documentation, Three.js arcade patterns, and CC0 1.0 Public Domain Kenney.nl assets — never inspecting, decompiling, or reusing any proprietary APK binaries or assets.

---

## Strict Art & Anti-Slop Guardrails
- **Modern Stylized Daylight PBR:** Outdoor sunlit `PMREMGenerator` sky/cloud/ground environment reflections (`scene.environmentIntensity = 0.78`), atmospheric Rayleigh sky dome shader with sun disc, crisp player-following texel-snapped `2048×2048` directional sun shadows (`PCFSoftShadowMap`, intensity `2.1`).
- **CC0 3D GLB Models + Sculpted Fallback:** 15 verified `.glb` models in `public/models/` (`race.glb` Formula Pro default, `kart-oobi/oodi/ooli/oopi/oozi.glb`, `debris-tire/bumper/spoiler-a.glb`, `cone.glb`, `flag.glb`, `decoration-forest.glb`, `decoration-tents.glb`, `character.glb`, `cloud.glb`) plus 3 per-kit `Textures/colormap*.png` atlases mapped cleanly in `src/game/AssetLoader.ts` with `sharedGeo` disposal safety and clearcoat PBR upgrades. Procedural beveled `Classic Kart` fallback remains selectable in the Garage.
- **Hard Bans (Zero Exceptions):** No eyebrow text/kickers above headings, no animated pulsing/blinking status dots, no dark-navy/cyan/purple neon or retro pixel/synthwave styling.

---

## v3 Overhaul Features
1. **Volumetric Blasts & Wreck Debris (`VolumetricVFX.ts`):** Custom GLSL displaced 3D fireball cores, soft Fresnel-feathered curling smoke clouds, dynamic blast flash `PointLight`, rocket/nuke/grenuke smoke trails, and flying GLB tire/bumper/spoiler debris on every smash.
2. **Hold-to-Charge Catapult (`Lob-Grenuke`):** Progressive variable-power launch (`chargeRatio`), 3D parabolic dotted trajectory arc + pulsing red landing ring, and hollow outer conic-gradient charge gauge ring around the HUD weapon slot.
3. **Progressive Speed Curve & Closer Chase Camera:** Smooth low-to-mid-to-high acceleration torque curve (`topSpeed: 25.5`, `boostSpeed: 35.5`), ramp side-rail collisions, corner camera banking, obstacle sightline pullback, and snug chase framing (`dist: 10.6, height: 6.2`).
4. **Full PWA & Smash Karts Mobile Controls:** `manifest.webmanifest`, `sw.js` (`v4`, bypasses `/ws/` & `/api/`), `192`/`512`/SVG icons, `beforeinstallprompt` Install App button, and landscape mobile touch controls (`◄` / `►` corner steering arrows, `BRAKE`, `DRIFT`, `FIRE/HOLD`, `Auto Gas` toggle, switchable to `Stick` joystick) cleanly stacked without overlapping the timer bar.
5. **4 Spacious Arenas & 4 Game Modes:** `Sunny Fort` (`168×168`), `Speedway Circuit` (`184×144`), `Snowpark` (`172×172`, glossy ice pond & cabins), and `Sky Arena` (`164×164`, floating islands & void Ring-Outs) playable across **Free-For-All**, **Capture the Flag**, **Hat Holder**, and **Gem Collector**, plus Garage `Kart` tab & Credits modal.

---

## Verification & Free Cloud Deployment
- Automated multi-case **Playwright + Chrome `.webm` video QA** (`scripts/qa-suite.mjs`) using native `MediaRecorder` VP8 across desktop Lobby/Garage (`Formula Pro` & `Oobi`), Sunny Fort driving/charge-catapult/volumetric blasts, Snowpark ice drift, Sky Arena ring-out kill-cam, mobile landscape `844×390` + PWA, all 4 modes, and 2-tab room-code multiplayer.
- Clean project-scoped Git repository pushed to GitHub (`https://github.com/peelaavinash04-hash/smash-arena-3d`).
- **Cloudflare Workers Static Assets + SQLite Durable Objects (`MatchRoom`)** configured for **`smashkarts.avinashpeela.in`** (`wrangler.jsonc`, verified `wrangler deploy --dry-run`; run `npx wrangler login; npx wrangler deploy` to publish live).

# Smash Arena 3D — Complete Blueprint (v2 Overhaul + Phase 2 & Phase 3)

An original, joyful, sunlit 3D multiplayer kart-battle arena game inspired by *Smash Karts*' arcade philosophy — 100% original code, sculpted PBR low-poly/beveled 3D art, procedural Web Audio SFX, zero paid dependencies, built for desktop and mobile browsers, and deployed on free Cloudflare Workers + SQLite Durable Objects.

> Built cleanly from public gameplay documentation and Three.js arcade patterns — never inspecting, decompiling, or reusing any proprietary APK binaries or assets.

---

## Strict Art & Anti-Slop Guardrails
- **Modern Stylized Daylight PBR:** `RoomEnvironment` + `PMREMGenerator` reflections balanced (`scene.environmentIntensity = 0.65`, terrain `envMapIntensity = 0.25`, kart/chrome/crown `envMapIntensity = 1.15`), crisp player-following texel-snapped `2048×2048` directional sun shadows (`PCFSoftShadowMap`, intensity `2.05`).
- **Sculpted Curved Geometry (no cuboid karts):** Beveled `ExtrudeGeometry` aerodynamic chassis and curved sidepods, `LatheGeometry` rounded balloon tires/flared exhausts/rockets/nukes, `TubeGeometry` chrome rollbar/bumpers/viking horns, `TorusGeometry` stacked tire barriers, curved bucket seat, dashboard with rotating steering wheel and gloved hands.
- **Hard Bans (Zero Exceptions):** No eyebrow text/kickers above headings, no animated pulsing/blinking status dots, no dark-navy/cyan/purple neon or retro pixel/synthwave styling.

---

## v2 Overhaul + Phase 2 Features
1. **Crisp Dynamic Shadows & Balanced Pacing:** Texel-snapped player-following shadow frustum (`±64`), top speed `26`, boost `36`, AI bot throttle capped (`0.76–0.85`) with corner slowdown and aim-lock delay.
2. **4 Spacious Handcrafted Arenas:**
   - **Sunny Fort** (`168×168`): Central stone keep, 4 railed wooden ramps, brick cover bastions, leafy multi-puff hedges, corner castle towers.
   - **Speedway Circuit** (`184×144`): Wide asphalt oval, red/white apex curbs, checkered gantry, central jump diamond, stacked `TorusGeometry` rubber tire chicanes, grandstands.
   - **Snowpark** (`172×172`): Alpine village with A-frame cabins, snow-tipped pines, ski ramps, and a glossy central **frozen ice pond** with slippery low-grip ice drifts.
   - **Sky Arena** (`164×164`): Floating sky islands above a sunlit cloud sea with 4 wide bridges and true open-air void edges triggering **Ring-Out** smashes!
3. **4 Full Game Modes:**
   - **Free-For-All** (`ffa`): Classic 3:00 smash deathmatch.
   - **Capture the Flag** (`ctf`): Red vs. Blue teams, animated 3D team flags, friendly fire off, carrying flag locks weapons, first to 3 captures or highest at 3:00 wins.
   - **Hat Holder** (`hat`): Claim the oversized metallic-gold Royal Crown at center to earn +1 pt/sec; smashing the holder pops it loose!
   - **Gem Collector** (`gems`): Collect 12 sparkling crystal gems; getting smashed bursts half your gems onto the ground with bounce physics!
4. **Death Experience, Kill-Cam & Skill Medals:**
   - Break-apart tumbling kart wreck + 4 flying wheels + shockwave ring + smoke/confetti on every smash.
   - 2.4s **Kill-Cam** panning toward your killer with weapon SVG icon & playful quip card.
   - Weapon-specific kill feed verbs (`blasted`, `shredded`, `nuked`, `lobbed`, `spiked`, `bulldozed`, `mined`, `ringed out`) + bouncy skill medals (`FIRST SMASH!`, `SPIKY SHRED!`, `NUKE WIPE!`, `MINE TRAP!`, `RING OUT!`, `AIR SMASH!`, `REVENGE!`, `DOUBLE SMASH!`, `TRIPLE SMASH!`, `UNSTOPPABLE!`).
5. **Animations & Smooth Collision Physics:**
   - Ramp surface slope pitch & ground sampling (`sampleGround`), 2-substep collision resolution (zero wall tunneling), driver head lean/turn, steering wheel spin, exhaust puffs, landing dust rings, drift skid decals, speed-reactive FOV, and camera wall/ground clamping.

---

## Phase 3 — Verification Video QA & Free Cloud Deployment
- Automated multi-agent QA including **real `.webm` gameplay video recording** (`window.__qaRecorder` + `window.__qaState()` telemetry), direct frame-by-frame video review, multi-mode & 2-tab multiplayer checks, and code audit.
- Clean project-scoped Git repository pushed to GitHub (`gh repo create`).
- Live deployment to free **Cloudflare Workers Static Assets + SQLite Durable Objects (`MatchRoom`)**, verified live in browser across 2 tabs!

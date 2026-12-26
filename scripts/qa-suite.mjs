import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.QA_URL || 'http://localhost:5173';
const OUT_DIR = process.env.QA_OUT || 'C:/Users/Dr Kkrao/.gemini/antigravity/brain/5292f53c-b704-4698-acd1-e4c5d955d477/scratch';
fs.mkdirSync(OUT_DIR, { recursive: true });

const CHROME_PATH = fs.existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  : 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

function log(msg) {
  console.log(`[QA] ${msg}`);
}

async function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function startWebmRec(page) {
  return page.evaluate(() => {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return false;
    try {
      const stream = canvas.captureStream(16);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
        ? 'video/webm;codecs=vp8'
        : 'video/webm';
      const chunks = [];
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1_800_000 });
      rec.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
      rec.start(200);
      window.__pwRec = { rec, chunks, mime };
      return true;
    } catch {
      return false;
    }
  });
}

async function stopAndSaveWebm(page, destName) {
  const b64 = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const ctx = window.__pwRec;
        if (!ctx || ctx.rec.state !== 'recording') {
          resolve('');
          return;
        }
        ctx.rec.onstop = () => {
          const blob = new Blob(ctx.chunks, { type: ctx.mime });
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(blob);
        };
        ctx.rec.stop();
      })
  );
  if (!b64 || !b64.includes(',')) {
    log(`Warning: empty recording for ${destName}`);
    return null;
  }
  const buf = Buffer.from(b64.split(',')[1], 'base64');
  const dest = path.join(OUT_DIR, destName);
  fs.writeFileSync(dest, buf);
  log(`Saved real video ${destName} (${Math.round(buf.length / 1024)} KB)`);
  return { dest, size: buf.length };
}

const ONLY = process.env.QA_ONLY || 'all';
const runCase = (id) => ONLY === 'all' || ONLY.split(',').includes(id);

async function run() {
  const results = {};
  const errors = [];

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      '--headless=new',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--enable-unsafe-swiftshader',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });

  const attachErrors = (page, tag) => {
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.log(`[CONSOLE ERROR ${tag}] ${msg.text()}`);
        errors.push(`[${tag} console.error] ${msg.text()}`);
      }
    });
    page.on('pageerror', (err) => {
      console.log(`[PAGE ERROR ${tag}] ${err.message}`);
      errors.push(`[${tag} pageerror] ${err.message}`);
    });
  };

  try {
    // ── CASE 1: Desktop Lobby GLB + Sunny Fort (Progressive Speed, Charge Grenuke, Volumetric Blast, Smash Debris)
    if (runCase('1')) {
    log('Case 1: Desktop Lobby GLB + Sunny Fort video');
    const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const p1 = await ctx1.newPage();
    attachErrors(p1, 'case1');
    await p1.goto(BASE_URL, { waitUntil: 'networkidle' });
    await p1.waitForSelector('#btn-solo', { timeout: 25000 });
    await wait(1400);

    const assets = await p1.evaluate(() => window.__qaAssetStats?.());
    log(`Loaded GLB assets: ${assets?.loaded ?? 0} failed: ${assets?.failed ?? 0} (${(assets?.keys || []).join(', ')})`);
    results.glbAssets = assets;
    await p1.screenshot({ path: path.join(OUT_DIR, 'lobby-glb.png') });

    // Garage Kart chassis tab screenshots: default Formula Pro (race.glb) + Oobi Kart (kart-oobi.glb)
    await p1.click('#btn-garage');
    await wait(950);
    await p1.screenshot({ path: path.join(OUT_DIR, 'garage-glb.png') });
    await p1.locator('button[data-cosmetic="oobi"]').click();
    await wait(700);
    await p1.screenshot({ path: path.join(OUT_DIR, 'garage-oobi-glb.png') });
    // Switch back to Formula Pro for gameplay video
    await p1.locator('button[data-cosmetic="race"]').click();
    await wait(350);
    await p1.click('#close-garage');
    await wait(300);

    // Start Sunny Fort FFA
    await p1.click('#btn-solo');
    await wait(800);
    const rec1Ok = await startWebmRec(p1);
    log(`Recorder 1 started: ${rec1Ok}`);

    await p1.click('#game-canvas', { position: { x: 640, y: 360 } });
    await p1.keyboard.down('KeyW');
    await wait(600);
    const s1 = await p1.evaluate(() => window.__qaState?.());
    await wait(1200);
    const s2 = await p1.evaluate(() => window.__qaState?.());
    await wait(1400);
    const s3 = await p1.evaluate(() => window.__qaState?.());
    results.progressiveSpeed = { t06: s1?.mySpeedKmh, t18: s2?.mySpeedKmh, t32: s3?.mySpeedKmh, fps: s3?.fps };
    log(`Progressive speed km/h: ${s1?.mySpeedKmh} -> ${s2?.mySpeedKmh} -> ${s3?.mySpeedKmh} (fps=${s3?.fps})`);
    await p1.screenshot({ path: path.join(OUT_DIR, 'sunny-fort-chase.png') });

    // Drift turn right
    await p1.keyboard.down('KeyD');
    await p1.keyboard.down('ShiftLeft');
    await wait(1400);
    await p1.keyboard.up('ShiftLeft');
    await p1.keyboard.up('KeyD');
    await p1.keyboard.up('KeyW');

    // Hold-to-charge Lob-Grenuke catapult arc! Poll until charge >= 0.45 under SwiftShader
    await p1.evaluate(() => window.__qaGrantWeapon?.('grenuke'));
    await wait(250);
    await p1.keyboard.down('Space');
    const chargeDeadline = Date.now() + 3500;
    let charging = await p1.evaluate(() => window.__qaState?.());
    while ((charging?.myChargeRatio ?? 0) < 0.35 && Date.now() < chargeDeadline) {
      await wait(160);
      charging = await p1.evaluate(() => window.__qaState?.());
    }
    await p1.screenshot({ path: path.join(OUT_DIR, 'grenuke-charge-arc.png') });
    await p1.keyboard.up('Space');
    results.grenukeCharge = charging?.myChargeRatio;
    log(`Grenuke charge ratio at release: ${charging?.myChargeRatio}`);

    // Wait for lob flight + volumetric fireball & soft smoke blast!
    await wait(1100);
    await p1.screenshot({ path: path.join(OUT_DIR, 'volumetric-blast.png') });

    // Trigger bot smash to capture real GLB debris + medal popup!
    await p1.evaluate(() => window.__qaTriggerSmash?.());
    await wait(450);
    await p1.screenshot({ path: path.join(OUT_DIR, 'smash-wreck.png') });
    await wait(600);

    await stopAndSaveWebm(p1, 'desktop-sunny-fort.webm');
    await ctx1.close();
    }

    // ── CASE 2: Snowpark Ice Pond Drift
    if (runCase('2')) {
    log('Case 2: Desktop Snowpark video');
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const p2 = await ctx2.newPage();
    attachErrors(p2, 'case2');
    await p2.goto(BASE_URL, { waitUntil: 'networkidle' });
    await p2.waitForSelector('[data-arena="snowpark"]', { timeout: 25000 });
    await p2.click('[data-arena="snowpark"]');
    await wait(700);
    await p2.click('#btn-solo');
    await wait(1000);
    await startWebmRec(p2);
    await p2.keyboard.down('KeyW');
    await wait(2600);
    await p2.keyboard.down('KeyA');
    await wait(1100);
    await p2.keyboard.up('KeyA');
    await p2.keyboard.up('KeyW');
    results.snowpark = await p2.evaluate(() => window.__qaState?.());
    await p2.screenshot({ path: path.join(OUT_DIR, 'snowpark-play.png') });
    await stopAndSaveWebm(p2, 'desktop-snowpark.webm');
    await ctx2.close();
    }

    // ── CASE 3: Sky Arena + Ring-Out Kill-Cam + Respawn
    if (runCase('3')) {
    log('Case 3: Desktop Sky Arena + Ring-Out Kill-Cam video');
    const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const p3 = await ctx3.newPage();
    attachErrors(p3, 'case3');
    await p3.goto(BASE_URL, { waitUntil: 'networkidle' });
    await p3.waitForSelector('[data-arena="sky-arena"]', { timeout: 25000 });
    await p3.click('[data-arena="sky-arena"]');
    await wait(700);
    await p3.click('#btn-solo');
    await wait(1000);
    await startWebmRec(p3);
    await p3.keyboard.down('KeyW');
    await wait(1400);
    await p3.keyboard.up('KeyW');
    await p3.evaluate(() => window.__qaTriggerRingOut?.());
    await p3.waitForSelector('#hud-death', { state: 'visible', timeout: 6000 }).catch(() => {});
    await wait(300);
    const deadState = await p3.evaluate(() => window.__qaState?.());
    await p3.screenshot({ path: path.join(OUT_DIR, 'sky-killcam.png') });
    const respawnDeadline = Date.now() + 5500;
    let respawned = await p3.evaluate(() => window.__qaState?.());
    while (!respawned?.myAlive && Date.now() < respawnDeadline) {
      await wait(300);
      respawned = await p3.evaluate(() => window.__qaState?.());
    }
    results.skyRingOut = { deadAlive: deadState?.myAlive, deaths: deadState?.myDeaths, respawnAlive: respawned?.myAlive };
    await stopAndSaveWebm(p3, 'desktop-sky-arena.webm');
    await ctx3.close();
    }

    // ── CASE 4: Mobile Landscape (844x390, hasTouch) + PWA + Arrows/Brake/Drift/Fire
    if (runCase('4')) {
    log('Case 4: Mobile landscape + PWA + Arrow controls');
    const ctx4 = await browser.newContext({
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: true,
    });
    const p4 = await ctx4.newPage();
    attachErrors(p4, 'case4');
    await p4.goto(BASE_URL, { waitUntil: 'networkidle' });
    await p4.waitForSelector('#btn-solo', { timeout: 25000 });

    const pwa = await p4.evaluate(async () => {
      const manRes = await fetch('/manifest.webmanifest');
      const manJson = await manRes.json();
      const iconRes = await fetch('/icons/icon-192.png');
      const swRegs = 'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : -1;
      return {
        manifestOk: manRes.ok && Boolean(manJson.name),
        display: manJson.display,
        iconOk: iconRes.ok,
        swRegistrations: swRegs,
      };
    });
    results.pwa = pwa;
    log(`PWA check: ${JSON.stringify(pwa)}`);

    await p4.click('#btn-solo');
    await wait(1400);
    await startWebmRec(p4);
    const hasArrows = (await p4.locator('#touch-left').isVisible()) && (await p4.locator('#touch-right').isVisible());
    const hasBrake = await p4.locator('#touch-brake').isVisible();
    const hasDrift = await p4.locator('#touch-drift').isVisible();
    const hasFire = await p4.locator('#touch-fire').isVisible();
    results.mobileControls = { hasArrows, hasBrake, hasDrift, hasFire };
    await p4.screenshot({ path: path.join(OUT_DIR, 'mobile-arrows.png') });

    const mStateBefore = await p4.evaluate(() => window.__qaState?.());
    await p4.dispatchEvent('#touch-right', 'pointerdown');
    await wait(1100);
    await p4.dispatchEvent('#touch-right', 'pointerup');
    await p4.dispatchEvent('#touch-brake', 'pointerdown');
    await wait(800);
    await p4.dispatchEvent('#touch-brake', 'pointerup');
    const mStateAfter = await p4.evaluate(() => window.__qaState?.());
    results.mobileDrive = { before: mStateBefore?.mySpeedKmh, after: mStateAfter?.mySpeedKmh };
    await stopAndSaveWebm(p4, 'mobile-controls.webm');
    await ctx4.close();
    }

    // ── CASE 5: All 4 Modes Smoke Check
    if (runCase('5')) {
    log('Case 5: 4 Game Modes check');
    const ctx5 = await browser.newContext({ viewport: { width: 1024, height: 640 } });
    const p5 = await ctx5.newPage();
    attachErrors(p5, 'case5');
    await p5.goto(BASE_URL, { waitUntil: 'networkidle' });
    await p5.waitForSelector('#btn-solo', { timeout: 25000 });
    const modesCheck = {};
    for (const m of ['ffa', 'ctf', 'hat', 'gems']) {
      await p5.click(`[data-mode="${m}"]`);
      await wait(150);
      await p5.click('#btn-solo');
      await wait(550);
      const st = await p5.evaluate(() => window.__qaState?.());
      modesCheck[m] = st?.screen === 'playing' && st?.mode === m;
      await p5.click('#hud-exit');
      await wait(250);
    }
    results.modes = modesCheck;
    log(`Modes check: ${JSON.stringify(modesCheck)}`);
    await ctx5.close();
    }

    // ── CASE 6: 2-Tab Room-Code Multiplayer (separate Chromium process so SwiftShader GPU doesn't deadlock)
    if (runCase('6')) {
    log('Case 6: 2-Browser Room-Code Multiplayer');
    const browserB = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: [
        '--headless=new',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--enable-unsafe-swiftshader',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--ignore-gpu-blocklist',
      ],
    });
    const ctxA = await browser.newContext({ viewport: { width: 960, height: 600 } });
    const ctxB = await browserB.newContext({ viewport: { width: 960, height: 600 } });
    const pA = await ctxA.newPage();
    const pB = await ctxB.newPage();
    attachErrors(pA, 'mpA');
    attachErrors(pB, 'mpB');
    try {
      await Promise.all([
        pA.goto(BASE_URL, { waitUntil: 'domcontentloaded' }),
        pB.goto(BASE_URL, { waitUntil: 'domcontentloaded' }),
      ]);
      await Promise.all([
        pA.waitForFunction(() => Boolean(document.querySelector('#btn-mp')), undefined, { timeout: 45000, polling: 250 }),
        pB.waitForFunction(() => Boolean(document.querySelector('#btn-mp')), undefined, { timeout: 45000, polling: 250 }),
      ]);
      await pA.evaluate(() => {
        const inp = document.querySelector('#player-name');
        if (inp) { inp.value = 'HostAce'; inp.dispatchEvent(new Event('change')); }
      });
      await pB.evaluate(() => {
        const inp = document.querySelector('#player-name');
        if (inp) { inp.value = 'GuestTwo'; inp.dispatchEvent(new Event('change')); }
      });

      await pA.evaluate(() => document.querySelector('#btn-mp')?.click());
      await pA.evaluate(() => document.querySelector('#create-room-btn')?.click());
      await pA.waitForFunction(() => Boolean(document.querySelector('.room-code-value')?.textContent?.trim()), undefined, { timeout: 30000, polling: 250 });
      const code = await pA.evaluate(() => document.querySelector('.room-code-value')?.textContent?.trim() || '');
      log(`Host created room: ${code}`);
      await pA.evaluate(() => document.querySelector('[data-room-mode="ctf"]')?.click());
      await pB.evaluate(() => document.querySelector('#btn-mp')?.click());
      await pB.evaluate((c) => {
        const inp = document.querySelector('#join-code-input');
        if (inp) { inp.value = c; inp.dispatchEvent(new Event('input')); }
        document.querySelector('#join-room-btn')?.click();
      }, code);
      await pB.waitForFunction(() => Boolean(document.querySelector('.room-code-value')?.textContent?.trim()), undefined, { timeout: 30000, polling: 250 });
      await pA.waitForFunction(() => document.querySelectorAll('.member-row').length === 2, undefined, { timeout: 25000, polling: 250 });
      const membersA = await pA.evaluate(() => document.querySelectorAll('.member-row').length);
      const membersB = await pB.evaluate(() => document.querySelectorAll('.member-row').length);
      await pA.evaluate(() => document.querySelector('#start-room-btn')?.click());
      await Promise.all([
        pA.waitForFunction(() => window.__qaState?.()?.screen === 'playing', undefined, { timeout: 35000, polling: 250 }),
        pB.waitForFunction(() => window.__qaState?.()?.screen === 'playing', undefined, { timeout: 35000, polling: 250 }),
      ]);
      const stA = await pA.evaluate(() => window.__qaState?.());
      const stB = await pB.evaluate(() => window.__qaState?.());
      results.multiplayer = { code, membersA, membersB, aPlaying: stA?.screen === 'playing', bPlaying: stB?.screen === 'playing', modeA: stA?.mode, modeB: stB?.mode };
      log(`Multiplayer check: ${JSON.stringify(results.multiplayer)}`);
    } finally {
      await ctxA.close();
      await ctxB.close();
      await browserB.close();
    }
    }
  } finally {
    await browser.close();
  }

  results.errors = errors;
  fs.writeFileSync(path.join(OUT_DIR, 'qa-report.json'), JSON.stringify(results, null, 2));
  console.log('\n=== QA SUMMARY ===');
  console.log(JSON.stringify(results, null, 2));
  if (errors.length > 0) process.exitCode = 1;
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.QA_URL || 'http://localhost:5173';
const OUT_DIR = process.env.QA_OUT || 'C:/Users/Dr Kkrao/.gemini/antigravity/brain/5292f53c-b704-4698-acd1-e4c5d955d477/scratch';
fs.mkdirSync(OUT_DIR, { recursive: true });

const CHROME_PATH = fs.existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  : 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const ONLY = process.env.QA_ONLY || 'all';
const runCase = (id) => ONLY === 'all' || ONLY.split(',').includes(id);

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

function launchArgs() {
  return [
    '--headless=new',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--ignore-gpu-blocklist',
  ];
}

async function run() {
  const results = {};
  const errors = [];

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: launchArgs(),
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
    // ── CASE 1: Lobby GLB + Garage Vehicle Orientation Audit + Sunny Fort Gameplay/Powers Video
    if (runCase('1')) {
      log('Case 1: Lobby + Garage vehicle audit + Sunny Fort gameplay & powers');
      const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const p1 = await ctx1.newPage();
      attachErrors(p1, 'case1');
      await p1.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
      await p1.waitForFunction(() => Boolean(document.querySelector('#btn-solo')), undefined, { timeout: 60000, polling: 250 });
      await wait(1600);

      const assets = await p1.evaluate(() => window.__qaAssetStats?.());
      log(`Loaded GLB assets: ${assets?.loaded ?? 0} failed: ${assets?.failed ?? 0} failedKeys=${JSON.stringify(assets?.failedKeys || [])}`);
      results.glbAssets = assets;
      await p1.screenshot({ path: path.join(OUT_DIR, 'lobby-v4.png') });

      // Garage audit for 4 starter GLB vehicles (inspect facing direction, textures, driver seating!)
      await p1.click('#btn-garage');
      await wait(950);
      await p1.screenshot({ path: path.join(OUT_DIR, 'garage-turbo.png') });
      for (const ch of ['arcade', 'sportster', 'coupe']) {
        await p1.locator(`button[data-cosmetic="${ch}"]`).click();
        await wait(850);
        await p1.screenshot({ path: path.join(OUT_DIR, `garage-${ch}.png`) });
      }
      await p1.locator('button[data-cosmetic="turbo"]').click();
      await wait(350);
      await p1.click('#close-garage');
      await wait(350);

      // Start Sunny Fort FFA
      await p1.click('#btn-solo');
      await wait(1200);
      const rec1Ok = await startWebmRec(p1);
      log(`Recorder 1 started: ${rec1Ok}`);

      // Test manual Spiky-Go-Round activation (must stay ARMED until Space pressed!)
      await p1.evaluate(() => window.__qaGrantWeapon?.('spiky'));
      await wait(450);
      const beforeSpiky = await p1.evaluate(() => window.__qaState?.());
      await p1.keyboard.down('Space');
      const spDeadline = Date.now() + 4500;
      let afterSpiky = await p1.evaluate(() => window.__qaState?.());
      while ((afterSpiky?.mySpikyLeft ?? 0) <= 0 && Date.now() < spDeadline) {
        await wait(160);
        afterSpiky = await p1.evaluate(() => window.__qaState?.());
      }
      await p1.keyboard.up('Space');
      results.spikyManualActivation = {
        armedBefore: beforeSpiky?.myWeaponArmed,
        spikyLeftBefore: beforeSpiky?.mySpikyLeft,
        armedAfter: afterSpiky?.myWeaponArmed,
        spikyLeftAfter: afterSpiky?.mySpikyLeft,
      };
      log(`Spiky manual activation: ${JSON.stringify(results.spikyManualActivation)}`);
      await p1.screenshot({ path: path.join(OUT_DIR, 'sunny-fort-spiky.png') });

      // Drive forward + mount twin 3D rockets!
      await p1.evaluate(() => window.__qaGrantWeapon?.('rockets'));
      await p1.keyboard.down('KeyW');
      await wait(1800);
      await p1.screenshot({ path: path.join(OUT_DIR, 'sunny-fort-rockets.png') });
      await p1.keyboard.up('KeyW');

      // Charge Lob-Grenuke catapult arc
      await p1.evaluate(() => window.__qaGrantWeapon?.('grenuke'));
      await wait(250);
      await p1.keyboard.down('Space');
      const chargeDeadline = Date.now() + 3600;
      let charging = await p1.evaluate(() => window.__qaState?.());
      while ((charging?.myChargeRatio ?? 0) < 0.35 && Date.now() < chargeDeadline) {
        await wait(160);
        charging = await p1.evaluate(() => window.__qaState?.());
      }
      await p1.screenshot({ path: path.join(OUT_DIR, 'grenuke-charge-v4.png') });
      await p1.keyboard.up('Space');
      results.grenukeCharge = charging?.myChargeRatio;
      await wait(1200);
      await p1.evaluate(() => window.__qaTriggerSmash?.());
      await wait(450);
      await p1.screenshot({ path: path.join(OUT_DIR, 'smash-wreck-v4.png') });

      await stopAndSaveWebm(p1, 'desktop-sunny-fort-v4.webm');
      await ctx1.close();
    }

    // ── CASE 2: Speedway Circuit (Grandstands, Pit Garages, Gantry, Checkered Flags)
    if (runCase('2')) {
      log('Case 2: Speedway Circuit GLB stadium');
      const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const p2 = await ctx2.newPage();
      attachErrors(p2, 'case2');
      await p2.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
      await p2.waitForFunction(() => Boolean(document.querySelector('[data-arena="speedway"]')), undefined, { timeout: 60000, polling: 250 });
      await p2.click('[data-arena="speedway"]');
      await wait(900);
      await p2.click('#btn-solo');
      await wait(1500);
      await p2.screenshot({ path: path.join(OUT_DIR, 'speedway-v4.png') });
      await ctx2.close();
    }

    // ── CASE 3: Snowpark (3D Cabins, Snow Pines, Ice Pond) + Sky Arena (Pillars, Banners, Kill-Cam)
    if (runCase('3')) {
      log('Case 3: Snowpark & Sky Arena GLB environments');
      const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const p3 = await ctx3.newPage();
      attachErrors(p3, 'case3');
      await p3.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
      await p3.waitForFunction(() => Boolean(document.querySelector('[data-arena="snowpark"]')), undefined, { timeout: 60000, polling: 250 });
      await p3.click('[data-arena="snowpark"]');
      await wait(800);
      await p3.click('#btn-solo');
      await wait(1400);
      await p3.screenshot({ path: path.join(OUT_DIR, 'snowpark-v4.png') });
      await p3.click('#hud-exit');
      await wait(500);

      await p3.click('[data-arena="sky-arena"]');
      await wait(800);
      await p3.click('#btn-solo');
      await wait(1400);
      await p3.screenshot({ path: path.join(OUT_DIR, 'sky-v4.png') });
      await p3.evaluate(() => window.__qaTriggerRingOut?.());
      await p3.waitForFunction(() => {
        const el = document.querySelector('#hud-death');
        return Boolean(el && getComputedStyle(el).display !== 'none');
      }, undefined, { timeout: 8000, polling: 200 }).catch(() => {});
      await wait(250);
      await p3.screenshot({ path: path.join(OUT_DIR, 'sky-killcam-v4.png') });
      await ctx3.close();
    }

    // ── CASE 4: Mobile Landscape + PWA + Arrow Controls
    if (runCase('4')) {
      log('Case 4: Mobile landscape + PWA + Arrow controls');
      const ctx4 = await browser.newContext({
        viewport: { width: 844, height: 390 },
        hasTouch: true,
        isMobile: true,
      });
      const p4 = await ctx4.newPage();
      attachErrors(p4, 'case4');
      await p4.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
      await p4.waitForFunction(() => Boolean(document.querySelector('#btn-solo')), undefined, { timeout: 60000, polling: 250 });

      const pwa = await p4.evaluate(async () => {
        const manRes = await fetch('/manifest.webmanifest');
        const manJson = await manRes.json();
        const iconRes = await fetch('/icons/icon-192.png');
        const swRegs = 'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : -1;
        return { manifestOk: manRes.ok && Boolean(manJson.name), display: manJson.display, iconOk: iconRes.ok, swRegistrations: swRegs };
      });
      results.pwa = pwa;
      log(`PWA check: ${JSON.stringify(pwa)}`);

      await p4.click('#btn-solo');
      await wait(1400);
      await p4.screenshot({ path: path.join(OUT_DIR, 'mobile-v4.png') });
      await ctx4.close();
    }

    // ── CASE 5: All 4 Game Modes
    if (runCase('5')) {
      log('Case 5: 4 Game Modes check');
      const ctx5 = await browser.newContext({ viewport: { width: 1024, height: 640 } });
      const p5 = await ctx5.newPage();
      attachErrors(p5, 'case5');
      await p5.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
      await p5.waitForFunction(() => Boolean(document.querySelector('#btn-solo')), undefined, { timeout: 60000, polling: 250 });
      const modesCheck = {};
      for (const m of ['ffa', 'ctf', 'hat', 'gems']) {
        await p5.click(`[data-mode="${m}"]`);
        await wait(150);
        await p5.click('#btn-solo');
        await wait(700);
        const st = await p5.evaluate(() => window.__qaState?.());
        modesCheck[m] = st?.screen === 'playing' && st?.mode === m;
        await p5.click('#hud-exit');
        await wait(300);
      }
      results.modes = modesCheck;
      log(`Modes check: ${JSON.stringify(modesCheck)}`);
      await ctx5.close();
    }

    // ── CASE 6: 2-Browser Room-Code Multiplayer
    if (runCase('6')) {
      log('Case 6: 2-Browser Room-Code Multiplayer');
      const browserB = await chromium.launch({
        executablePath: CHROME_PATH,
        headless: true,
        args: launchArgs(),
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
          pA.waitForFunction(() => Boolean(document.querySelector('#btn-mp')), undefined, { timeout: 60000, polling: 250 }),
          pB.waitForFunction(() => Boolean(document.querySelector('#btn-mp')), undefined, { timeout: 60000, polling: 250 }),
        ]);
        await pA.evaluate(() => { const i = document.querySelector('#player-name'); if (i) { i.value = 'HostAce'; i.dispatchEvent(new Event('change')); } });
        await pB.evaluate(() => { const i = document.querySelector('#player-name'); if (i) { i.value = 'GuestTwo'; i.dispatchEvent(new Event('change')); } });
        await pA.evaluate(() => document.querySelector('#btn-mp')?.click());
        await pA.evaluate(() => document.querySelector('#create-room-btn')?.click());
        await pA.waitForFunction(() => Boolean(document.querySelector('.room-code-value')?.textContent?.trim()), undefined, { timeout: 30000, polling: 250 });
        const code = await pA.evaluate(() => document.querySelector('.room-code-value')?.textContent?.trim() || '');
        await pA.evaluate(() => document.querySelector('[data-room-mode="ctf"]')?.click());
        await pB.evaluate(() => document.querySelector('#btn-mp')?.click());
        await pB.evaluate((c) => {
          const i = document.querySelector('#join-code-input');
          if (i) { i.value = c; i.dispatchEvent(new Event('input')); }
          document.querySelector('#join-room-btn')?.click();
        }, code);
        await pB.waitForFunction(() => Boolean(document.querySelector('.room-code-value')?.textContent?.trim()), undefined, { timeout: 30000, polling: 250 });
        await pA.waitForFunction(() => document.querySelectorAll('.member-row').length === 2, undefined, { timeout: 25000, polling: 250 });
        await pA.evaluate(() => document.querySelector('#start-room-btn')?.click());
        await Promise.all([
          pA.waitForFunction(() => window.__qaState?.()?.screen === 'playing', undefined, { timeout: 35000, polling: 250 }),
          pB.waitForFunction(() => window.__qaState?.()?.screen === 'playing', undefined, { timeout: 35000, polling: 250 }),
        ]);
        const stA = await pA.evaluate(() => window.__qaState?.());
        const stB = await pB.evaluate(() => window.__qaState?.());
        results.multiplayer = { code, aPlaying: stA?.screen === 'playing', bPlaying: stB?.screen === 'playing', modeA: stA?.mode, modeB: stB?.mode };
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
  fs.writeFileSync(path.join(OUT_DIR, 'qa-report-v4.json'), JSON.stringify(results, null, 2));
  console.log('\n=== QA SUMMARY V4 ===');
  console.log(JSON.stringify(results, null, 2));
  if (errors.length > 0) process.exitCode = 1;
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

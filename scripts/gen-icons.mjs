import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcBuf), 0);
  return Buffer.concat([len, t, data, crc]);
}

function roundedBoxDist(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  const ax = Math.max(dx, 0);
  const ay = Math.max(dy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(dx, dy), 0) - r;
}

function renderIcon(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const s = size / 512;

  for (let y = 0; y < size; y++) {
    const rowOff = y * (size * 4 + 1);
    raw[rowOff] = 0; // filter None
    const py = y / s;

    for (let x = 0; x < size; x++) {
      const px = x / s;
      // Sky background with subtle sunlit vertical gradient
      const gradT = Math.min(1, py / 512);
      let r = Math.round(77 + gradT * 58);
      let g = Math.round(169 + gradT * 42);
      let b = Math.round(240 + gradT * 12);

      // Sun disc
      const dSun = Math.hypot(px - 384, py - 126);
      if (dSun <= 58) {
        if (dSun >= 46) {
          r = 27; g = 36; b = 50;
        } else {
          r = 247; g = 190; b = 38;
        }
      }

      // Grass horizon arc at bottom
      if (py > 382 + Math.sin(px * 0.014) * 14) {
        r = 75; g = 178; b = 68;
      }

      // Tires
      for (const tx of [144, 368]) {
        const dt = roundedBoxDist(px, py, tx, 332, 34, 54, 18);
        if (dt <= 0) {
          if (dt >= -12) { r = 27; g = 36; b = 50; }
          else { r = 42; g = 49; b = 62; }
        }
      }

      // Kart hull
      const dh = roundedBoxDist(px, py, 256, 312, 114, 58, 36);
      if (dh <= 0) {
        if (dh >= -13) { r = 27; g = 36; b = 50; }
        else if (Math.abs(px - 256) < 26) { r = 255; g = 251; b = 242; }
        else { r = 236; g = 70; b = 70; }
      }

      // Chrome front bumper
      const db = roundedBoxDist(px, py, 256, 364, 96, 16, 12);
      if (db <= 0) {
        if (db >= -9) { r = 27; g = 36; b = 50; }
        else { r = 230; g = 236; b = 245; }
      }

      // Headlights
      for (const lx of [192, 320]) {
        const dl = Math.hypot(px - lx, py - 310);
        if (dl <= 22) {
          if (dl >= 14) { r = 27; g = 36; b = 50; }
          else { r = 255; g = 246; b = 196; }
        }
      }

      // Driver helmet
      const dd = Math.hypot(px - 256, py - 208);
      if (dd <= 68) {
        if (dd >= 54) { r = 27; g = 36; b = 50; }
        else if (py < 194) { r = 247; g = 190; b = 38; }
        else if (py < 224 && Math.abs(px - 256) < 38) { r = 27; g = 36; b = 50; }
        else { r = 255; g = 251; b = 242; }
      }

      // Rounded frame border
      const outer = roundedBoxDist(px, py, 256, 256, 240, 240, 72);
      const a = outer > 0 ? 0 : 255;
      if (outer <= 0 && outer >= -16) {
        r = 27; g = 36; b = 50;
      }

      const off = rowOff + 1 + x * 4;
      raw[off] = r;
      raw[off + 1] = g;
      raw[off + 2] = b;
      raw[off + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve('public/icons');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderIcon(192));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderIcon(512));
console.log('Generated icon-192.png and icon-512.png');

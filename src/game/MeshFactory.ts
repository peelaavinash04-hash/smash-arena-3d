import * as THREE from 'three';
import { getPaintHex } from '../data/cosmetics.ts';
import type { ArenaDef, CosmeticLoadout, DriverId, HatId, TeamId, WeaponId, WheelId } from '../types.ts';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTex(c: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

class ProceduralTextures {
  grassDiff: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  sandDiff: THREE.CanvasTexture;
  stoneDiff: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  brickDiff: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  woodDiff: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  asphaltDiff: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  snowDiff: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  iceDiff: THREE.CanvasTexture;
  checkerDiff: THREE.CanvasTexture;
  curbDiff: THREE.CanvasTexture;
  boxDiff: THREE.CanvasTexture;
  boostDiff: THREE.CanvasTexture;

  constructor() {
    this.grassDiff = this.buildGrass(false);
    this.grassBump = this.buildGrass(true);
    this.sandDiff = this.buildSand();
    this.stoneDiff = this.buildStone(false);
    this.stoneBump = this.buildStone(true);
    this.brickDiff = this.buildBrick(false);
    this.brickBump = this.buildBrick(true);
    this.woodDiff = this.buildWood(false);
    this.woodBump = this.buildWood(true);
    this.asphaltDiff = this.buildAsphalt(false);
    this.asphaltBump = this.buildAsphalt(true);
    this.snowDiff = this.buildSnow(false);
    this.snowBump = this.buildSnow(true);
    this.iceDiff = this.buildIce();
    this.checkerDiff = this.buildChecker();
    this.curbDiff = this.buildCurb();
    this.boxDiff = this.buildLootBox();
    this.boostDiff = this.buildBoostPad();
  }

  private buildGrass(bump: boolean): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(256, 256);
    const rand = seededRand(bump ? 11 : 12);
    ctx.fillStyle = bump ? '#808080' : '#4BA842';
    ctx.fillRect(0, 0, 256, 256);
    if (!bump) {
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(104, 198, 72, 0.24)' : 'rgba(38, 122, 34, 0.18)';
        ctx.beginPath();
        ctx.arc(rand() * 256, rand() * 256, 18 + rand() * 30, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let i = 0; i < 700; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      ctx.fillStyle = bump
        ? rand() > 0.5 ? 'rgba(198,198,198,0.28)' : 'rgba(62,62,62,0.26)'
        : rand() > 0.45 ? 'rgba(36, 114, 30, 0.22)' : 'rgba(142, 214, 92, 0.2)';
      ctx.fillRect(x, y, 2 + rand() * 2.5, 4 + rand() * 5);
    }
    return finalizeTex(c, 16, 16, !bump);
  }

  private buildSand(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(256, 256);
    const rand = seededRand(23);
    ctx.fillStyle = '#D9B97E';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 52; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(186, 148, 86, 0.2)' : 'rgba(240, 218, 174, 0.22)';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 18 + rand() * 32, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(168, 134, 80, 0.24)' : 'rgba(246, 232, 198, 0.26)';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 1.2 + rand() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    return finalizeTex(c, 12, 12, true);
  }

  private buildStone(bump: boolean): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = bump ? '#3E3E3E' : '#C8B9A0';
    ctx.fillRect(0, 0, 256, 256);
    const rows = 4;
    const cols = 4;
    const rw = 256 / cols;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (rw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const s = ((r * 7 + col * 13) & 3) * 8;
        ctx.fillStyle = bump
          ? `rgb(${182 + s},${182 + s},${182 + s})`
          : `rgb(${228 - s},${216 - s},${194 - s})`;
        ctx.fillRect(col * rw + offset + 3, r * rh + 3, rw - 6, rh - 6);
      }
    }
    return finalizeTex(c, 3.5, 3.5, !bump);
  }

  private buildBrick(bump: boolean): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = bump ? '#484848' : '#E8D9C2';
    ctx.fillRect(0, 0, 256, 256);
    const rows = 6;
    const cols = 4;
    const bw = 256 / cols;
    const bh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (bw / 2);
      for (let col = -1; col <= cols; col++) {
        const v = ((r * 5 + col * 11) % 3) * 10;
        ctx.fillStyle = bump
          ? `rgb(${186 + v},${186 + v},${186 + v})`
          : `rgb(${206 - v},${94 - v * 0.4},${70 - v * 0.3})`;
        ctx.fillRect(col * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }
    return finalizeTex(c, 2.5, 1.0, !bump);
  }

  private buildWood(bump: boolean): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = bump ? '#808080' : '#BF7936';
    ctx.fillRect(0, 0, 256, 256);
    const planks = 6;
    const ph = 256 / planks;
    for (let p = 0; p < planks; p++) {
      const d = ((p * 17) % 3) * 11;
      ctx.fillStyle = bump
        ? `rgb(${176 + d},${176 + d},${176 + d})`
        : `rgb(${194 - d},${124 - d * 0.6},${58 - d * 0.4})`;
      ctx.fillRect(0, p * ph + 2, 256, ph - 4);
      ctx.fillStyle = bump ? '#282828' : '#754418';
      ctx.fillRect(0, p * ph, 256, 3);
      ctx.fillStyle = bump ? 'rgba(110,110,110,0.35)' : 'rgba(84,46,16,0.16)';
      for (let g = 0; g < 4; g++) ctx.fillRect(0, p * ph + 9 + g * 8, 256, 2);
      ctx.fillStyle = bump ? '#e0e0e0' : '#4E4134';
      ctx.beginPath();
      ctx.arc(16, p * ph + ph / 2, 3.5, 0, Math.PI * 2);
      ctx.arc(240, p * ph + ph / 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return finalizeTex(c, 1, 2, !bump);
  }

  private buildAsphalt(bump: boolean): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(256, 256);
    const rand = seededRand(bump ? 31 : 32);
    ctx.fillStyle = bump ? '#808080' : '#3C4454';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2000; i++) {
      const g = bump ? 92 + Math.floor(rand() * 76) : 44 + Math.floor(rand() * 38);
      ctx.fillStyle = bump ? `rgba(${g},${g},${g},0.42)` : `rgba(${g},${g + 7},${g + 16},0.35)`;
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    return finalizeTex(c, 14, 14, !bump);
  }

  private buildSnow(bump: boolean): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(256, 256);
    const rand = seededRand(bump ? 41 : 42);
    ctx.fillStyle = bump ? '#808080' : '#EFF5FC';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = bump ? 'rgba(200,200,200,0.2)' : 'rgba(206, 224, 244, 0.35)';
      ctx.beginPath();
      ctx.ellipse(rand() * 256, rand() * 256, 24 + rand() * 36, 10 + rand() * 14, rand() * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    return finalizeTex(c, 10, 10, !bump);
  }

  private buildIce(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(256, 256);
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 128);
    grad.addColorStop(0, '#B2E4FA');
    grad.addColorStop(0.7, '#7AC8EE');
    grad.addColorStop(1, '#63B3DF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(45, 70);
    ctx.lineTo(120, 110);
    ctx.lineTo(175, 86);
    ctx.moveTo(120, 110);
    ctx.lineTo(148, 185);
    ctx.moveTo(64, 175);
    ctx.lineTo(118, 152);
    ctx.stroke();
    return finalizeTex(c, 1, 1, true);
  }

  private buildChecker(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(128, 128);
    const sz = 16;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#FFFFFF' : '#1E2433';
        ctx.fillRect(x * sz, y * sz, sz, sz);
      }
    }
    return finalizeTex(c, 2, 1, true);
  }

  private buildCurb(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(128, 64);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#E64646' : '#FAFBFD';
      ctx.fillRect(i * 32, 0, 32, 64);
    }
    return finalizeTex(c, 10, 1, true);
  }

  private buildLootBox(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(256, 256);
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#3BB6FF');
    grad.addColorStop(1, '#1A74DF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#FFD34A';
    ctx.lineWidth = 24;
    ctx.strokeRect(12, 12, 232, 232);
    ctx.strokeStyle = '#1E2842';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 208, 208);
    ctx.fillStyle = '#FFFDF5';
    ctx.font = '900 156px Fredoka, Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#1A397A';
    ctx.strokeText('?', 128, 136);
    ctx.fillText('?', 128, 136);
    return finalizeTex(c, 1, 1, true);
  }

  private buildBoostPad(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(256, 128);
    ctx.fillStyle = '#245896';
    ctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 3; i++) {
      const ox = i * 84 + 14;
      ctx.fillStyle = i % 2 === 0 ? '#FFCE32' : '#FFE875';
      ctx.beginPath();
      ctx.moveTo(ox, 12);
      ctx.lineTo(ox + 44, 64);
      ctx.lineTo(ox, 116);
      ctx.lineTo(ox + 28, 116);
      ctx.lineTo(ox + 72, 64);
      ctx.lineTo(ox + 28, 12);
      ctx.closePath();
      ctx.fill();
    }
    return finalizeTex(c, 1, 1, true);
  }
}

let cachedTextures: ProceduralTextures | null = null;
function getTextures(): ProceduralTextures {
  if (!cachedTextures) cachedTextures = new ProceduralTextures();
  return cachedTextures;
}

function roundRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function roundRectCtx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export interface KartRig {
  root: THREE.Group;
  body: THREE.Group;
  driverHead: THREE.Group;
  steeringWheel: THREE.Mesh;
  frontPivots: THREE.Group[];
  wheels: THREE.Mesh[];
  propeller: THREE.Group | null;
  starAura: THREE.Mesh;
  spikyGroup: THREE.Group;
  teamRing: THREE.Mesh;
  carriedFlagGroup: THREE.Group;
  carriedFlagCloth: THREE.Mesh;
  kingCrownGroup: THREE.Group;
  nameSprite: THREE.Sprite;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  setHpBar: (ratio: number) => void;
  setTeamRing: (team: TeamId | null) => void;
  setCarriedFlag: (team: TeamId | null) => void;
}

function makeNameSprite(text: string, isBot: boolean, isMe: boolean, team: TeamId | null): THREE.Sprite {
  const [c, ctx] = makeCanvas(256, 64);
  if (!isMe) {
    ctx.font = '800 26px Nunito, Fredoka, Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = Math.min(242, ctx.measureText(text).width + 32);
    ctx.fillStyle =
      team === 'red'
        ? '#D93B3B'
        : team === 'blue'
        ? '#2678DB'
        : isBot
        ? 'rgba(27,36,50,0.76)'
        : 'rgba(255,251,242,0.94)';
    ctx.strokeStyle = '#1B2432';
    ctx.lineWidth = 4;
    roundRectCtx(ctx, 128 - w / 2, 12, w, 40, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isBot || team ? '#FFFDF7' : '#1B2432';
    ctx.fillText(text.slice(0, 12), 128, 33);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.1, 1.02, 1);
  sprite.position.set(0, 4.35, 0);
  sprite.renderOrder = 20;
  return sprite;
}

function buildBalloonWheel(style: WheelId, radius: number, width: number): THREE.Mesh {
  // Lathe profile for rounded arcade balloon rubber tire!
  const hw = width * 0.5;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(radius * 0.45, -hw * 0.85),
    new THREE.Vector2(radius * 0.84, -hw),
    new THREE.Vector2(radius * 0.98, -hw * 0.72),
    new THREE.Vector2(radius * 1.02, 0),
    new THREE.Vector2(radius * 0.98, hw * 0.72),
    new THREE.Vector2(radius * 0.84, hw),
    new THREE.Vector2(radius * 0.45, hw * 0.85),
  ];
  const rScale = style === 'chunky' ? 1.12 : 1.0;
  const wScale = style === 'chunky' ? 1.16 : 1.0;

  const tireGeo = new THREE.LatheGeometry(pts, 20);
  tireGeo.rotateZ(Math.PI / 2);
  tireGeo.scale(wScale, rScale, rScale);

  const tire = new THREE.Mesh(
    tireGeo,
    new THREE.MeshStandardMaterial({ color: 0x20252e, roughness: 0.86, metalness: 0.04, envMapIntensity: 0.5 })
  );
  tire.castShadow = true;
  tire.receiveShadow = true;

  const rimColors: Record<WheelId, { color: number; metalness: number; roughness: number }> = {
    classic: { color: 0xe3eaf3, metalness: 0.8, roughness: 0.2 },
    chunky: { color: 0xd9802b, metalness: 0.25, roughness: 0.45 },
    gold: { color: 0xf4be26, metalness: 0.92, roughness: 0.16 },
    turbo: { color: 0x2d95ee, metalness: 0.7, roughness: 0.2 },
  };
  const rc = rimColors[style];
  const rimMat = new THREE.MeshStandardMaterial({
    color: rc.color,
    metalness: rc.metalness,
    roughness: rc.roughness,
    envMapIntensity: 1.25,
  });

  const rimDish = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.58 * rScale, radius * 0.58 * rScale, width * wScale * 0.88, 16),
    rimMat
  );
  rimDish.rotation.z = Math.PI / 2;
  tire.add(rimDish);

  // 5 sculpted spokes clearly visible on both outer & inner faces!
  const spokeMat = new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.42, metalness: 0.35 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.14 * rScale, width * wScale * 0.96, radius * 0.96 * rScale),
      spokeMat
    );
    bar.rotation.y = a;
    rimDish.add(bar);
  }

  // Glossy hubcap dome protruding slightly on axle ends
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.24 * rScale, radius * 0.24 * rScale, width * wScale * 1.02, 12),
    rimMat
  );
  rimDish.add(hub);

  return tire;
}

function buildDriverHead(driver: DriverId): THREE.Group {
  const head = new THREE.Group();
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x161c28, roughness: 0.2, metalness: 0.1 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const addEyes = (y = 0.08, z = 0.52, sep = 0.22, size = 0.1) => {
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 12), eyeMat);
      eye.position.set(s * sep, y, z);
      head.add(eye);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(size * 0.36, 8, 8), shineMat);
      gl.position.set(s * sep + 0.025, y + 0.03, z + size * 0.8);
      head.add(gl);
    }
  };

  if (driver === 'toaster') {
    const chrome = new THREE.MeshPhysicalMaterial({
      color: 0xdce4ef,
      metalness: 0.84,
      roughness: 0.18,
      clearcoat: 0.6,
      envMapIntensity: 1.3,
    });
    const tGeo = new THREE.ExtrudeGeometry(roundRectShape(0.86, 0.72, 0.18), {
      depth: 0.56,
      bevelEnabled: true,
      bevelThickness: 0.11,
      bevelSize: 0.1,
      bevelSegments: 4,
    });
    tGeo.center();
    const body = new THREE.Mesh(tGeo, chrome);
    body.castShadow = true;
    head.add(body);

    const toastGeo = new THREE.ExtrudeGeometry(roundRectShape(0.66, 0.38, 0.12), {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
    toastGeo.center();
    const toast = new THREE.Mesh(toastGeo, new THREE.MeshStandardMaterial({ color: 0xd99244, roughness: 0.88 }));
    toast.position.set(0, 0.56, -0.06);
    head.add(toast);
    const lever = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.065, 0.12, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x262d3d, roughness: 0.45 })
    );
    lever.rotation.z = Math.PI / 2;
    lever.position.set(0.56, 0.05, 0);
    head.add(lever);
    addEyes(0.07, 0.38, 0.22, 0.09);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 12, Math.PI), eyeMat);
    smile.position.set(0, -0.1, 0.39);
    smile.rotation.z = Math.PI;
    head.add(smile);
    return head;
  }

  const skinMap: Record<Exclude<DriverId, 'toaster'>, { main: number; accent: number }> = {
    shiba: { main: 0xe39f49, accent: 0xfff0d2 },
    cat: { main: 0x8d9fb5, accent: 0xf4f7fb },
    bear: { main: 0x996238, accent: 0xe7c39a },
    alien: { main: 0x5ad45e, accent: 0xd9f9dc },
    ninja: { main: 0x2b3347, accent: 0xe64a46 },
  };
  const colors = skinMap[driver];
  const baseMat = new THREE.MeshStandardMaterial({ color: colors.main, roughness: 0.48, metalness: 0.04 });
  const accentMat = new THREE.MeshStandardMaterial({ color: colors.accent, roughness: 0.56, metalness: 0.02 });

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.6, 22, 18), baseMat);
  skull.scale.set(1.04, 0.96, 1.0);
  skull.castShadow = true;
  head.add(skull);

  if (driver === 'shiba' || driver === 'cat' || driver === 'bear') {
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 12), accentMat);
    muzzle.scale.set(1.26, 0.82, 0.85);
    muzzle.position.set(0, -0.12, 0.43);
    head.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), eyeMat);
    nose.scale.set(1.2, 0.85, 0.9);
    nose.position.set(0, -0.05, 0.64);
    head.add(nose);

    for (const s of [-1, 1]) {
      if (driver === 'bear') {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), baseMat);
        ear.position.set(s * 0.42, 0.46, -0.02);
        const inner = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), accentMat);
        inner.position.set(s * 0.42, 0.46, 0.13);
        ear.castShadow = true;
        head.add(ear, inner);
      } else {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.42, 14), baseMat);
        ear.position.set(s * 0.4, 0.46, -0.02);
        ear.rotation.z = -s * 0.34;
        ear.castShadow = true;
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.25, 10), accentMat);
        inner.position.set(s * 0.39, 0.45, 0.1);
        inner.rotation.z = -s * 0.34;
        head.add(ear, inner);
      }
      // Subtle rosy cheeks
      const blush = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xf48c92, roughness: 0.7 })
      );
      blush.scale.set(1.2, 0.7, 0.3);
      blush.position.set(s * 0.36, -0.04, 0.46);
      head.add(blush);
    }
    addEyes(0.1, 0.5, 0.21, 0.088);
  } else if (driver === 'alien') {
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.18, 0.5, 0),
        new THREE.Vector3(s * 0.28, 0.72, 0.05),
        new THREE.Vector3(s * 0.36, 0.88, -0.02),
      ]);
      const stalk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.048, 8, false), baseMat);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), accentMat);
      tip.position.set(s * 0.36, 0.88, -0.02);
      head.add(stalk, tip);
    }
    addEyes(0.08, 0.51, 0.24, 0.13);
  } else if (driver === 'ninja') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.075, 10, 24), accentMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.18, 0);
    head.add(band);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.18, -0.58),
      new THREE.Vector3(0.22, 0.22, -0.82),
      new THREE.Vector3(0.36, 0.1, -1.06),
    ]);
    const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 10, 0.055, 8, false), accentMat);
    head.add(tail);
    const faceSlot = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.13, 0.42, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xf4cfa9, roughness: 0.65 })
    );
    faceSlot.rotation.z = Math.PI / 2;
    faceSlot.position.set(0, 0.04, 0.49);
    head.add(faceSlot);
    addEyes(0.05, 0.6, 0.18, 0.075);
  }
  return head;
}

function buildHat(hat: HatId): { group: THREE.Group; propeller: THREE.Group | null } {
  const group = new THREE.Group();
  let propeller: THREE.Group | null = null;
  if (hat === 'none') return { group, propeller };

  if (hat === 'crown') {
    const gold = new THREE.MeshStandardMaterial({
      color: 0xf5be26,
      metalness: 0.9,
      roughness: 0.18,
      envMapIntensity: 1.4,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.35, 0.24, 16), gold);
    base.position.y = 0.12;
    group.add(base);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 8), gold);
      spike.position.set(Math.sin(a) * 0.33, 0.34, Math.cos(a) * 0.33);
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), gold);
      pearl.position.set(Math.sin(a) * 0.33, 0.48, Math.cos(a) * 0.33);
      group.add(spike, pearl);
    }
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshPhysicalMaterial({ color: 0xe84040, roughness: 0.12, clearcoat: 1.0 })
    );
    gem.position.set(0, 0.14, 0.4);
    group.add(gem);
  } else if (hat === 'helmet') {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.64, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshPhysicalMaterial({
        color: 0xf7f9fc,
        roughness: 0.2,
        clearcoat: 0.95,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.15,
      })
    );
    shell.position.y = -0.35;
    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.065, 8, 22, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xe54444, roughness: 0.28 })
    );
    stripe.rotation.y = Math.PI / 2;
    stripe.position.set(0, -0.35, 0);
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 18, 10, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.38, Math.PI * 0.2),
      new THREE.MeshPhysicalMaterial({ color: 0x202938, roughness: 0.08, metalness: 0.65, envMapIntensity: 1.3 })
    );
    visor.position.set(0, -0.1, 0.12);
    group.add(shell, stripe, visor);
  } else if (hat === 'viking') {
    const steel = new THREE.MeshStandardMaterial({ color: 0x7b8799, metalness: 0.78, roughness: 0.26 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.54, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54), steel);
    dome.position.y = -0.2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.055, 8, 22), steel);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.2;
    group.add(dome, rim);
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.48 });
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.48, -0.05, 0),
        new THREE.Vector3(s * 0.78, 0.12, 0.06),
        new THREE.Vector3(s * 0.72, 0.46, 0.14),
      ]);
      const horn = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.085, 10, false), hornMat);
      horn.castShadow = true;
      group.add(horn);
    }
  } else if (hat === 'propeller') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.49, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: 0x288ce8, roughness: 0.42 })
    );
    cap.position.y = -0.15;
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: 0xf4c42b, metalness: 0.6, roughness: 0.28 })
    );
    pin.position.y = 0.36;
    propeller = new THREE.Group();
    propeller.position.y = 0.48;
    const b1 = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.76, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xf5c828, roughness: 0.38 })
    );
    b1.rotation.z = Math.PI / 2;
    b1.scale.set(0.35, 1, 1);
    const b2 = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.76, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xe84848, roughness: 0.38 })
    );
    b2.rotation.x = Math.PI / 2;
    b2.scale.set(1, 1, 0.35);
    propeller.add(b1, b2);
    group.add(cap, pin, propeller);
  } else if (hat === 'cone') {
    const orange = new THREE.MeshStandardMaterial({ color: 0xf27022, roughness: 0.5 });
    const white = new THREE.MeshStandardMaterial({ color: 0xfafbfd, roughness: 0.4 });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.78, 18), orange);
    cone.position.y = 0.38;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.28, 0.16, 18), white);
    band.position.y = 0.27;
    const baseGeo = new THREE.ExtrudeGeometry(roundRectShape(0.76, 0.76, 0.12), {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    baseGeo.rotateX(Math.PI / 2);
    baseGeo.center();
    const base = new THREE.Mesh(baseGeo, orange);
    base.position.y = 0.03;
    group.add(cone, band, base);
  }
  return { group, propeller };
}

export function buildKingCrown(): THREE.Group {
  const crown = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({
    color: 0xf7c226,
    metalness: 0.92,
    roughness: 0.16,
    envMapIntensity: 1.5,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.58, 0.42, 18), gold);
  base.castShadow = true;
  crown.add(base);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 8), gold);
    spike.position.set(Math.sin(a) * 0.56, 0.38, Math.cos(a) * 0.56);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), gold);
    orb.position.set(Math.sin(a) * 0.56, 0.64, Math.cos(a) * 0.56);
    crown.add(spike, orb);
  }
  const gemColors = [0xe84040, 0x2a8ae6, 0x3ac44e];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const g = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshPhysicalMaterial({ color: gemColors[i % 3], roughness: 0.1, clearcoat: 1.0 })
    );
    g.position.set(Math.sin(a) * 0.66, 0.02, Math.cos(a) * 0.66);
    crown.add(g);
  }
  return crown;
}

export function buildFlagStand(team: TeamId): { group: THREE.Group; flagCloth: THREE.Mesh } {
  const group = new THREE.Group();
  const color = team === 'red' ? 0xe54242 : 0x2986eb;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(4.4, 0.25, 10, 32),
    new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.15 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 28),
    new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.26, roughness: 0.7 })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.04;
  group.add(disc);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 6.2, 12),
    new THREE.MeshStandardMaterial({ color: 0xdfe6f0, metalness: 0.85, roughness: 0.2 })
  );
  pole.position.y = 3.1;
  pole.castShadow = true;
  group.add(pole);

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xf4be26, metalness: 0.9, roughness: 0.18 })
  );
  finial.position.y = 6.3;
  group.add(finial);

  const clothGeo = new THREE.BoxGeometry(2.8, 1.65, 0.14, 6, 1, 1);
  clothGeo.translate(1.4, 0, 0);
  const flagCloth = new THREE.Mesh(
    clothGeo,
    new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide })
  );
  flagCloth.position.set(0, 5.2, 0);
  flagCloth.castShadow = true;
  group.add(flagCloth);

  return { group, flagCloth };
}

export function buildGemMesh(color: number): THREE.Mesh {
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.1,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.45,
  });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.88, 0), mat);
  gem.scale.set(0.85, 1.32, 0.85);
  gem.castShadow = true;
  return gem;
}

export function buildKartRig(
  cosmetics: CosmeticLoadout,
  name: string,
  isBot: boolean,
  isMe: boolean,
  team: TeamId | null = null
): KartRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const paintColor = new THREE.Color(getPaintHex(cosmetics.paint));
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    roughness: 0.28,
    metalness: 0.22,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.18,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x262f3e, roughness: 0.56, metalness: 0.22 });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xeaf0f8,
    metalness: 0.9,
    roughness: 0.18,
    envMapIntensity: 1.35,
  });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfbf8f0, roughness: 0.36, metalness: 0.05 });

  // Ground contact shadow disc (reinforces dynamic sun shadow!)
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.78, 22),
    new THREE.MeshBasicMaterial({ color: 0x16221c, transparent: true, opacity: 0.2, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  root.add(shadowDisc);

  // Team ring underneath kart (visible in CTF)
  const teamRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.22, 0.22, 10, 32),
    new THREE.MeshBasicMaterial({ color: team === 'red' ? 0xe54242 : 0x2986eb })
  );
  teamRing.rotation.x = Math.PI / 2;
  teamRing.position.y = 0.14;
  teamRing.visible = team !== null;
  root.add(teamRing);

  // Sculpted beveled aerodynamic lower chassis floorpan
  const floorGeo = new THREE.ExtrudeGeometry(roundRectShape(1.88, 2.72, 0.44), {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.09,
    bevelSegments: 3,
  });
  floorGeo.rotateX(Math.PI / 2);
  floorGeo.center();
  const floor = new THREE.Mesh(floorGeo, trimMat);
  floor.position.set(0, 0.52, 0);
  floor.castShadow = true;
  floor.receiveShadow = true;
  body.add(floor);

  // Sculpted curved tapered body shell (ExtrudeGeometry with rounded bevels!)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.82, -1.05);
  hullShape.quadraticCurveTo(-0.92, -0.35, -0.84, 0.45);
  hullShape.quadraticCurveTo(-0.74, 1.15, -0.42, 1.38);
  hullShape.quadraticCurveTo(0, 1.5, 0.42, 1.38);
  hullShape.quadraticCurveTo(0.74, 1.15, 0.84, 0.45);
  hullShape.quadraticCurveTo(0.92, -0.35, 0.82, -1.05);
  hullShape.quadraticCurveTo(0, -1.24, -0.82, -1.05);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 4,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.center();
  const mainBody = new THREE.Mesh(hullGeo, paintMat);
  mainBody.position.set(0, 0.82, 0.06);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  body.add(mainBody);

  // Rounded front cowl + racing stripe
  const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 2.25, 6, 12), creamMat);
  stripe.rotation.x = Math.PI / 2;
  stripe.scale.set(1.0, 1.0, 0.28);
  stripe.position.set(0, 1.12, 0.08);
  body.add(stripe);

  // Sculpted rounded capsule sidepods
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.12, 6, 12), paintMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(s * 0.94, 0.68, -0.02);
    pod.castShadow = true;
    body.add(pod);
  }

  // Tubular curved chrome front & rear bumpers
  const frontCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.96, 0.56, 1.32),
    new THREE.Vector3(-0.56, 0.58, 1.66),
    new THREE.Vector3(0.56, 0.58, 1.66),
    new THREE.Vector3(0.96, 0.56, 1.32),
  ]);
  const frontBar = new THREE.Mesh(new THREE.TubeGeometry(frontCurve, 18, 0.11, 10, false), chromeMat);
  frontBar.castShadow = true;

  const rearCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.0, 0.62, -1.28),
    new THREE.Vector3(-0.62, 0.64, -1.56),
    new THREE.Vector3(0.62, 0.64, -1.56),
    new THREE.Vector3(1.0, 0.62, -1.28),
  ]);
  const rearBar = new THREE.Mesh(new THREE.TubeGeometry(rearCurve, 18, 0.12, 10, false), chromeMat);
  rearBar.castShadow = true;
  body.add(frontBar, rearBar);

  // Round dome headlights with chrome bezel rings
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff8d6,
    roughness: 0.1,
    clearcoat: 1.0,
    emissive: 0xfff1a8,
    emissiveIntensity: 0.2,
  });
  for (const s of [-1, 1]) {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 16), chromeMat);
    bezel.position.set(s * 0.54, 0.94, 1.36);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), lensMat);
    lens.scale.set(1, 1, 0.55);
    lens.position.set(s * 0.54, 0.94, 1.38);
    body.add(bezel, lens);
  }

  // Swept rounded rear spoiler wing + curved chrome rollbar
  const wingGeo = new THREE.ExtrudeGeometry(roundRectShape(1.86, 0.42, 0.12), {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  wingGeo.rotateX(Math.PI / 2);
  wingGeo.center();
  const wing = new THREE.Mesh(wingGeo, paintMat);
  wing.position.set(0, 1.54, -1.16);
  wing.rotation.x = 0.14;
  wing.castShadow = true;
  body.add(wing);

  const rollCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 1.02, -0.78),
    new THREE.Vector3(-0.56, 1.72, -0.84),
    new THREE.Vector3(0, 1.88, -0.88),
    new THREE.Vector3(0.56, 1.72, -0.84),
    new THREE.Vector3(0.62, 1.02, -0.78),
  ]);
  const rollbar = new THREE.Mesh(new THREE.TubeGeometry(rollCurve, 18, 0.075, 10, false), chromeMat);
  rollbar.castShadow = true;
  body.add(rollbar);

  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.42, 4, 8), trimMat);
    strut.position.set(s * 0.58, 1.26, -1.14);
    body.add(strut);

    // Flared lathe exhaust pipe with dark hollow tip!
    const exPts = [
      new THREE.Vector2(0.09, -0.32),
      new THREE.Vector2(0.11, 0.16),
      new THREE.Vector2(0.17, 0.34),
      new THREE.Vector2(0.13, 0.36),
    ];
    const exGeo = new THREE.LatheGeometry(exPts, 14);
    const pipe = new THREE.Mesh(exGeo, chromeMat);
    pipe.position.set(s * 0.42, 1.12, -1.36);
    pipe.rotation.x = -Math.PI * 0.36;
    pipe.castShadow = true;
    const bore = new THREE.Mesh(
      new THREE.CircleGeometry(0.125, 12),
      new THREE.MeshBasicMaterial({ color: 0x161920 })
    );
    bore.rotation.x = -Math.PI / 2;
    bore.position.y = 0.35;
    pipe.add(bore);
    body.add(pipe);
  }

  // Curved bucket seat + dashboard + rotating steering wheel
  const seatGeo = new THREE.ExtrudeGeometry(roundRectShape(0.96, 0.62, 0.24), {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  seatGeo.center();
  const seat = new THREE.Mesh(seatGeo, new THREE.MeshStandardMaterial({ color: 0x2e3645, roughness: 0.72 }));
  seat.position.set(0, 1.22, -0.58);
  seat.rotation.x = -0.26;
  body.add(seat);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.052, 10, 18), trimMat);
  steeringWheel.position.set(0, 1.28, 0.64);
  steeringWheel.rotation.x = -0.52;
  body.add(steeringWheel);

  // Driver torso + gloved hands gripping wheel
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.34, 8, 14), paintMat);
  torso.position.set(0, 1.25, -0.14);
  torso.castShadow = true;
  body.add(torso);
  for (const s of [-1, 1]) {
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), creamMat);
    glove.position.set(s * 0.22, 1.32, 0.56);
    body.add(glove);
  }

  // Articulated Driver Head (leans & turns into corners!)
  const driverHead = buildDriverHead(cosmetics.driver);
  driverHead.position.set(0, 1.88, -0.1);
  body.add(driverHead);

  const { group: hatGroup, propeller } = buildHat(cosmetics.hat);
  hatGroup.position.set(0, 0.45, 0);
  driverHead.add(hatGroup);

  // Carried CTF Flag attachment (hidden unless carrying enemy flag!)
  const carriedFlagGroup = new THREE.Group();
  carriedFlagGroup.position.set(0, 1.4, -1.25);
  const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.9, 8), chromeMat);
  fPole.position.y = 1.45;
  const fClothGeo = new THREE.BoxGeometry(1.75, 1.05, 0.08);
  fClothGeo.translate(0.88, 0, 0);
  const carriedFlagCloth = new THREE.Mesh(
    fClothGeo,
    new THREE.MeshStandardMaterial({ color: 0xe54242, roughness: 0.6 })
  );
  carriedFlagCloth.position.set(0, 2.35, 0);
  carriedFlagGroup.add(fPole, carriedFlagCloth);
  carriedFlagGroup.visible = false;
  body.add(carriedFlagGroup);

  // Oversized King Crown attachment for Hat Holder mode
  const kingCrownGroup = buildKingCrown();
  kingCrownGroup.position.set(0, 2.95, -0.08);
  kingCrownGroup.scale.setScalar(0.85);
  kingCrownGroup.visible = false;
  body.add(kingCrownGroup);

  // Balloon rubber wheels
  const frontPivots: THREE.Group[] = [];
  const wheels: THREE.Mesh[] = [];
  const wheelCoords: Array<{ x: number; y: number; z: number; front: boolean; r: number; w: number }> = [
    { x: -1.16, y: 0.45, z: 0.94, front: true, r: 0.46, w: 0.42 },
    { x: 1.16, y: 0.45, z: 0.94, front: true, r: 0.46, w: 0.42 },
    { x: -1.22, y: 0.54, z: -0.9, front: false, r: 0.55, w: 0.56 },
    { x: 1.22, y: 0.54, z: -0.9, front: false, r: 0.55, w: 0.56 },
  ];

  for (const wc of wheelCoords) {
    const mesh = buildBalloonWheel(cosmetics.wheels, wc.r, wc.w);
    if (wc.front) {
      const pivot = new THREE.Group();
      pivot.position.set(wc.x, wc.y, wc.z);
      pivot.add(mesh);
      body.add(pivot);
      frontPivots.push(pivot);
    } else {
      mesh.position.set(wc.x, wc.y, wc.z);
      body.add(mesh);
    }
    wheels.push(mesh);
  }

  // Translucent glossy shield bubble (used for Star power + soft spawn protection)
  const starAura = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 22, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0xffd54a,
      transparent: true,
      opacity: 0.3,
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 1.0,
    })
  );
  starAura.position.y = 1.25;
  starAura.visible = false;
  root.add(starAura);

  // Orbiting Spiky-Go-Round
  const spikyGroup = new THREE.Group();
  spikyGroup.position.y = 1.18;
  const spikeBallMat = new THREE.MeshStandardMaterial({ color: 0x3d4657, metalness: 0.82, roughness: 0.24 });
  const spikeTipMat = new THREE.MeshStandardMaterial({ color: 0xe6483e, roughness: 0.4 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * 3.4, 0, Math.sin(a) * 3.4);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 12), spikeBallMat);
    ball.castShadow = true;
    holder.add(ball);
    for (let s = 0; s < 6; s++) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.58, 8), spikeTipMat);
      if (s === 0) tip.position.y = 0.65;
      else if (s === 1) {
        tip.position.y = -0.65;
        tip.rotation.x = Math.PI;
      } else {
        const ba = ((s - 2) / 4) * Math.PI * 2;
        tip.position.set(Math.cos(ba) * 0.65, 0, Math.sin(ba) * 0.65);
        tip.rotation.z = -Math.cos(ba) * Math.PI * 0.5;
        tip.rotation.x = Math.sin(ba) * Math.PI * 0.5;
      }
      holder.add(tip);
    }
    spikyGroup.add(holder);
  }
  spikyGroup.visible = false;
  root.add(spikyGroup);

  const nameSprite = makeNameSprite(name, isBot, isMe, team);
  root.add(nameSprite);

  const hpBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 0.34),
    new THREE.MeshBasicMaterial({ color: 0x1b2432, side: THREE.DoubleSide })
  );
  hpBarBg.position.set(0, 3.45, 0);
  hpBarBg.visible = !isMe;
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(2.14, 0.2),
    new THREE.MeshBasicMaterial({ color: 0x45cc52, side: THREE.DoubleSide })
  );
  hpBarFill.position.set(0, 0, 0.02);
  hpBarBg.add(hpBarFill);
  root.add(hpBarBg);

  const setHpBar = (ratio: number) => {
    const r = Math.max(0.01, Math.min(1, ratio));
    hpBarFill.scale.x = r;
    hpBarFill.position.x = -(1 - r) * 1.07;
    (hpBarFill.material as THREE.MeshBasicMaterial).color.setHex(
      r > 0.55 ? 0x45cc52 : r > 0.28 ? 0xf5be26 : 0xe84444
    );
  };

  const setTeamRing = (t: TeamId | null) => {
    teamRing.visible = t !== null;
    if (t) {
      (teamRing.material as THREE.MeshBasicMaterial).color.setHex(t === 'red' ? 0xe54242 : 0x2986eb);
    }
  };

  const setCarriedFlag = (t: TeamId | null) => {
    carriedFlagGroup.visible = t !== null;
    if (t) {
      (carriedFlagCloth.material as THREE.MeshStandardMaterial).color.setHex(t === 'red' ? 0xe54242 : 0x2986eb);
    }
  };

  return {
    root,
    body,
    driverHead,
    steeringWheel,
    frontPivots,
    wheels,
    propeller,
    starAura,
    spikyGroup,
    teamRing,
    carriedFlagGroup,
    carriedFlagCloth,
    kingCrownGroup,
    nameSprite,
    hpBarBg,
    hpBarFill,
    shadowDisc,
    setHpBar,
    setTeamRing,
    setCarriedFlag,
  };
}

export function buildSkyDome(topHex: string, horizonHex: string): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(topHex) },
      horizonColor: { value: new THREE.Color(horizonHex) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t = clamp(pow(max(h, 0.0), 0.55), 0.0, 1.0);
        vec3 col = mix(horizonColor, topColor, t);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(320, 24, 16), mat);
}

function addCloudCluster(parent: THREE.Group, x: number, y: number, z: number, scale: number): void {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfdfeff,
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.2,
  });
  const c = new THREE.Group();
  for (const p of [
    { px: 0, py: 0, pz: 0, r: 4.8 },
    { px: 4.5, py: -0.6, pz: 0.4, r: 3.6 },
    { px: -4.4, py: -0.5, pz: -0.3, r: 3.8 },
    { px: 1.4, py: 1.5, pz: -1.1, r: 3.0 },
  ]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 12, 10), mat);
    m.position.set(p.px, p.py, p.pz);
    m.scale.set(1.22, 0.68, 1.0);
    c.add(m);
  }
  c.position.set(x, y, z);
  c.scale.setScalar(scale);
  parent.add(c);
}

function addTree(parent: THREE.Group, x: number, z: number, scale = 1, pine = true, snow = false): void {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.7, 3.4, 10),
    new THREE.MeshStandardMaterial({ color: 0x7b4b2a, roughness: 0.92, envMapIntensity: 0.15 })
  );
  trunk.position.y = 1.7;
  trunk.castShadow = true;
  g.add(trunk);

  const leafColor = snow ? 0x2f7d4c : pine ? 0x35963e : 0x4db844;
  const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.84, envMapIntensity: 0.2 });
  if (pine) {
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.8 - i * 0.56, 3.4, 10), leafMat);
      cone.position.y = 3.8 + i * 1.95;
      cone.castShadow = true;
      g.add(cone);
      if (snow) {
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(1.7 - i * 0.3, 1.4, 10),
          new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.88, envMapIntensity: 0.2 })
        );
        cap.position.y = 4.9 + i * 1.95;
        g.add(cap);
      }
    }
  } else {
    for (const [px, py, pz, r] of [
      [0, 4.8, 0, 2.5],
      [1.4, 4.2, 0.8, 1.7],
      [-1.3, 4.3, -0.7, 1.8],
    ]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), leafMat);
      puff.position.set(px, py, pz);
      puff.castShadow = true;
      g.add(puff);
    }
  }
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  parent.add(g);
}

export interface ArenaBuildResult {
  group: THREE.Group;
  clouds: THREE.Group;
  boostTextures: THREE.CanvasTexture[];
  flags: THREE.Mesh[];
}

export function buildArenaWorld(arena: ArenaDef): ArenaBuildResult {
  const tex = getTextures();
  const group = new THREE.Group();
  const flags: THREE.Mesh[] = [];
  const boostTextures: THREE.CanvasTexture[] = [];

  group.add(buildSkyDome(arena.skyTop, arena.skyHorizon));

  if (arena.theme === 'sky') {
    // Wide sunlit sea of clouds below the floating islands!
    const cloudSea = new THREE.Group();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const dist = (i % 3) * 42 + 24;
      addCloudCluster(cloudSea, Math.cos(a) * dist, -18 - (i % 2) * 5, Math.sin(a) * dist, 2.2 + (i % 3) * 0.6);
    }
    group.add(cloudSea);

    // Floating islands & connecting bridges generated directly from floorRects
    const grassMat = new THREE.MeshStandardMaterial({
      map: tex.grassDiff,
      bumpMap: tex.grassBump,
      bumpScale: 0.14,
      roughness: 0.9,
      envMapIntensity: 0.2,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: tex.stoneDiff,
      bumpMap: tex.stoneBump,
      bumpScale: 0.2,
      roughness: 0.82,
      envMapIntensity: 0.22,
    });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8f7e68, roughness: 0.92, envMapIntensity: 0.18 });
    for (const rect of arena.floorRects ?? []) {
      const topSlab = new THREE.Mesh(new THREE.BoxGeometry(rect.w, 1.4, rect.d), grassMat);
      topSlab.position.set(rect.x, -0.7, rect.z);
      topSlab.receiveShadow = true;
      topSlab.castShadow = true;
      group.add(topSlab);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(rect.w + 0.8, 0.8, rect.d + 0.8), stoneMat);
      trim.position.set(rect.x, -1.6, rect.z);
      trim.receiveShadow = true;
      group.add(trim);

      // Tapered rocky underside on main islands
      if (rect.w > 22 || rect.d > 22) {
        const under = new THREE.Mesh(
          new THREE.ConeGeometry(Math.min(rect.w, rect.d) * 0.56, 12, 8),
          rockMat
        );
        under.rotation.x = Math.PI;
        under.position.set(rect.x, -7.8, rect.z);
        group.add(under);
      }
    }
  } else {
    // Distant meadow / snowfield floor
    const outerMat =
      arena.theme === 'snowpark'
        ? new THREE.MeshStandardMaterial({
            map: tex.snowDiff,
            bumpMap: tex.snowBump,
            bumpScale: 0.15,
            roughness: 0.86,
            envMapIntensity: 0.24,
          })
        : new THREE.MeshStandardMaterial({
            map: tex.grassDiff,
            bumpMap: tex.grassBump,
            bumpScale: 0.14,
            roughness: 0.92,
            envMapIntensity: 0.2,
          });
    const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), outerMat);
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.18;
    outerGround.receiveShadow = true;
    group.add(outerGround);

    if (arena.theme === 'fort') {
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(arena.halfW * 2, arena.halfD * 2),
        new THREE.MeshStandardMaterial({
          map: tex.sandDiff,
          roughness: 0.9,
          metalness: 0.0,
          envMapIntensity: 0.18,
        })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      group.add(floor);

      for (const [cx, cz] of [
        [-44, -44],
        [44, -44],
        [-44, 44],
        [44, 44],
      ]) {
        const lt = tex.grassDiff.clone();
        lt.repeat.set(3.2, 3.2);
        lt.needsUpdate = true;
        const lawn = new THREE.Mesh(
          new THREE.PlaneGeometry(34, 34),
          new THREE.MeshStandardMaterial({ map: lt, roughness: 0.92, envMapIntensity: 0.18 })
        );
        lawn.rotation.x = -Math.PI / 2;
        lawn.position.set(cx, 0.025, cz);
        lawn.receiveShadow = true;
        group.add(lawn);
      }
    } else if (arena.theme === 'speedway') {
      const asphalt = new THREE.Mesh(
        new THREE.PlaneGeometry(arena.halfW * 2, arena.halfD * 2),
        new THREE.MeshStandardMaterial({
          map: tex.asphaltDiff,
          bumpMap: tex.asphaltBump,
          bumpScale: 0.14,
          roughness: 0.84,
          metalness: 0.05,
          envMapIntensity: 0.25,
        })
      );
      asphalt.rotation.x = -Math.PI / 2;
      asphalt.receiveShadow = true;
      group.add(asphalt);

      const infield = new THREE.Mesh(
        new THREE.BoxGeometry(92, 0.08, 62),
        new THREE.MeshStandardMaterial({ map: tex.grassDiff, roughness: 0.92, envMapIntensity: 0.18 })
      );
      infield.position.set(0, 0.01, 0);
      infield.receiveShadow = true;
      group.add(infield);

      const curbMat = new THREE.MeshStandardMaterial({ map: tex.curbDiff, roughness: 0.65, envMapIntensity: 0.22 });
      for (const s of [-1, 1]) {
        const cNS = new THREE.Mesh(new THREE.BoxGeometry(94, 0.18, 2.2), curbMat);
        cNS.position.set(0, 0.06, s * 32);
        cNS.receiveShadow = true;
        group.add(cNS);
        const cEW = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 65), curbMat);
        cEW.position.set(s * 47, 0.06, 0);
        cEW.receiveShadow = true;
        group.add(cEW);
      }

      const dashMat = new THREE.MeshBasicMaterial({ color: 0xf6f8fc });
      for (let x = -66; x <= 66; x += 14) {
        for (const s of [-1, 1]) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 0.65), dashMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(x, 0.04, s * 52);
          group.add(dash);
        }
      }

      const startLine = new THREE.Mesh(
        new THREE.PlaneGeometry(5.0, 32),
        new THREE.MeshStandardMaterial({ map: tex.checkerDiff, roughness: 0.72, envMapIntensity: 0.2 })
      );
      startLine.rotation.x = -Math.PI / 2;
      startLine.position.set(0, 0.05, -52);
      startLine.receiveShadow = true;
      group.add(startLine);

      const gantryMat = new THREE.MeshStandardMaterial({ color: 0x2c3648, metalness: 0.6, roughness: 0.32 });
      for (const sz of [-36, -68]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 13, 12), gantryMat);
        post.position.set(0, 6.5, sz);
        post.castShadow = true;
        group.add(post);
      }
      const crossBar = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 2.4, 34),
        new THREE.MeshStandardMaterial({ color: 0xe64a46, roughness: 0.42 })
      );
      crossBar.position.set(0, 12, -52);
      crossBar.castShadow = true;
      group.add(crossBar);
      const bc = new THREE.Mesh(
        new THREE.BoxGeometry(2.55, 1.3, 28),
        new THREE.MeshStandardMaterial({ map: tex.checkerDiff, roughness: 0.6 })
      );
      bc.position.set(0, 12, -52);
      group.add(bc);
    } else if (arena.theme === 'snowpark') {
      const snowFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(arena.halfW * 2, arena.halfD * 2),
        new THREE.MeshStandardMaterial({
          map: tex.snowDiff,
          bumpMap: tex.snowBump,
          bumpScale: 0.16,
          roughness: 0.85,
          envMapIntensity: 0.25,
        })
      );
      snowFloor.rotation.x = -Math.PI / 2;
      snowFloor.receiveShadow = true;
      group.add(snowFloor);

      // Glossy clearcoat frozen ice pond(s) for slippery drifting!
      for (const iz of arena.iceZones ?? []) {
        const iceRim = new THREE.Mesh(
          new THREE.TorusGeometry(iz.radius, 1.3, 10, 48),
          new THREE.MeshStandardMaterial({ color: 0xdbeaf7, roughness: 0.78, envMapIntensity: 0.28 })
        );
        iceRim.rotation.x = Math.PI / 2;
        iceRim.position.set(iz.x, 0.08, iz.z);
        group.add(iceRim);

        const iceDisc = new THREE.Mesh(
          new THREE.CircleGeometry(iz.radius, 48),
          new THREE.MeshPhysicalMaterial({
            map: tex.iceDiff,
            roughness: 0.12,
            metalness: 0.08,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            envMapIntensity: 1.3,
          })
        );
        iceDisc.rotation.x = -Math.PI / 2;
        iceDisc.position.set(iz.x, 0.04, iz.z);
        iceDisc.receiveShadow = true;
        group.add(iceDisc);
      }
    }
  }

  // Perimeter Walls (omitted on open-void Sky Arena!)
  if (arena.wallHeight > 0) {
    const wallMat =
      arena.theme === 'fort'
        ? new THREE.MeshStandardMaterial({
            map: tex.brickDiff,
            bumpMap: tex.brickBump,
            bumpScale: 0.22,
            roughness: 0.86,
            envMapIntensity: 0.2,
          })
        : arena.theme === 'snowpark'
        ? new THREE.MeshStandardMaterial({ color: 0xc2d4e6, roughness: 0.82, envMapIntensity: 0.24 })
        : new THREE.MeshStandardMaterial({ color: 0xecf1f8, roughness: 0.56, envMapIntensity: 0.25 });
    const capMat =
      arena.theme === 'fort'
        ? new THREE.MeshStandardMaterial({ color: 0xf2e7d2, roughness: 0.8, envMapIntensity: 0.2 })
        : arena.theme === 'snowpark'
        ? new THREE.MeshStandardMaterial({ color: 0xf6faff, roughness: 0.85, envMapIntensity: 0.2 })
        : new THREE.MeshStandardMaterial({ map: tex.curbDiff, roughness: 0.55, envMapIntensity: 0.22 });

    const wt = 3.6;
    const wh = arena.wallHeight;
    for (const w of [
      { x: 0, z: -arena.halfD - wt / 2, w: arena.halfW * 2 + wt * 2, d: wt },
      { x: 0, z: arena.halfD + wt / 2, w: arena.halfW * 2 + wt * 2, d: wt },
      { x: -arena.halfW - wt / 2, z: 0, w: wt, d: arena.halfD * 2 },
      { x: arena.halfW + wt / 2, z: 0, w: wt, d: arena.halfD * 2 },
    ]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w.w, wh, w.d), wallMat);
      m.position.set(w.x, wh / 2, w.z);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w.w + 0.5, 0.78, w.d + 0.5), capMat);
      cap.position.set(w.x, wh + 0.38, w.z);
      cap.castShadow = true;
      cap.receiveShadow = true;
      group.add(cap);
    }
  }

  // Interior Sculpted Obstacles
  for (const b of arena.boxes) {
    if (b.kind === 'tire') {
      // Real stacked TorusGeometry rubber tires!
      const darkRubber = new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.88, envMapIntensity: 0.3 });
      const redTire = new THREE.MeshStandardMaterial({ color: 0xd94444, roughness: 0.68, envMapIntensity: 0.3 });
      const whiteTire = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.68, envMapIntensity: 0.3 });
      const nx = Math.max(1, Math.round(b.w / 3.4));
      const nz = Math.max(1, Math.round(b.d / 3.4));
      for (let ix = 0; ix < nx; ix++) {
        for (let iz = 0; iz < nz; iz++) {
          const tx = b.x - b.w / 2 + (ix + 0.5) * (b.w / nx);
          const tz = b.z - b.d / 2 + (iz + 0.5) * (b.d / nz);
          for (let row = 0; row < 3; row++) {
            const mat =
              b.color === 0xd84646 ? (row === 1 ? whiteTire : redTire) : row === 1 ? redTire : darkRubber;
            const torus = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.44, 10, 18), mat);
            torus.rotation.x = Math.PI / 2;
            torus.position.set(tx, 0.44 + row * 0.8, tz);
            torus.castShadow = true;
            torus.receiveShadow = true;
            group.add(torus);
          }
        }
      }
      continue;
    }

    if (b.kind === 'cabin') {
      // Cozy alpine wooden cabin with pitched snowy roof!
      const logMat = new THREE.MeshStandardMaterial({
        map: tex.woodDiff,
        bumpMap: tex.woodBump,
        bumpScale: 0.2,
        color: 0x9b6840,
        roughness: 0.85,
        envMapIntensity: 0.2,
      });
      const walls = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h * 0.72, b.d), logMat);
      walls.position.set(b.x, b.h * 0.36, b.z);
      walls.castShadow = true;
      walls.receiveShadow = true;
      group.add(walls);

      const roofShape = new THREE.Shape();
      roofShape.moveTo(-b.w * 0.62, 0);
      roofShape.lineTo(0, b.h * 0.58);
      roofShape.lineTo(b.w * 0.62, 0);
      roofShape.closePath();
      const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
        depth: b.d + 2.2,
        bevelEnabled: true,
        bevelThickness: 0.2,
        bevelSize: 0.15,
        bevelSegments: 2,
      });
      roofGeo.translate(0, 0, -(b.d + 2.2) / 2);
      const roof = new THREE.Mesh(
        roofGeo,
        new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.84, envMapIntensity: 0.24 })
      );
      roof.position.set(b.x, b.h * 0.68, b.z);
      roof.castShadow = true;
      group.add(roof);

      // Cozy framed wooden door, warm painted windows & stone chimney
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x4f3018, roughness: 0.8 });
      const winMat = new THREE.MeshStandardMaterial({ color: 0xffdf7a, roughness: 0.35, metalness: 0.08 });
      const faceZ = b.z < 0 ? b.z + b.d / 2 + 0.08 : b.z - b.d / 2 - 0.08;
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.0, 0.22), frameMat);
      door.position.set(b.x, 1.5, faceZ);
      group.add(door);
      for (const sx of [-4.2, 4.2]) {
        const wFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.0, 0.2), frameMat);
        wFrame.position.set(b.x + sx, 2.6, faceZ);
        const wGlass = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.45, 0.24), winMat);
        wGlass.position.set(b.x + sx, 2.6, faceZ);
        group.add(wFrame, wGlass);
      }
      const chimney = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 3.2, 1.8),
        new THREE.MeshStandardMaterial({ map: tex.brickDiff, roughness: 0.86 })
      );
      chimney.position.set(b.x + b.w * 0.26, b.h * 1.15, b.z - b.d * 0.15);
      chimney.castShadow = true;
      group.add(chimney);
      continue;
    }

    let mat: THREE.MeshStandardMaterial;
    if (b.kind === 'platform') {
      mat = new THREE.MeshStandardMaterial({
        map: tex.stoneDiff,
        bumpMap: tex.stoneBump,
        bumpScale: 0.2,
        color: b.color,
        roughness: 0.8,
        envMapIntensity: 0.2,
      });
    } else if (b.kind === 'wall' || b.kind === 'pillar') {
      mat =
        arena.theme === 'sky'
          ? new THREE.MeshStandardMaterial({
              map: tex.stoneDiff,
              bumpMap: tex.stoneBump,
              bumpScale: 0.18,
              color: b.color,
              roughness: 0.78,
              envMapIntensity: 0.24,
            })
          : new THREE.MeshStandardMaterial({
              map: tex.brickDiff,
              bumpMap: tex.brickBump,
              bumpScale: 0.22,
              roughness: 0.84,
              envMapIntensity: 0.2,
            });
    } else {
      const hTex = tex.grassDiff.clone();
      hTex.repeat.set(2, 1);
      hTex.needsUpdate = true;
      mat = new THREE.MeshStandardMaterial({
        map: hTex,
        bumpMap: tex.grassBump,
        bumpScale: 0.18,
        color: 0x3b9f3c,
        roughness: 0.9,
        envMapIntensity: 0.18,
      });
    }

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
    mesh.position.set(b.x, b.h / 2, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    if (b.kind === 'wall' || b.kind === 'pillar') {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(b.w + 0.5, 0.52, b.d + 0.5),
        new THREE.MeshStandardMaterial({ color: 0xf2e7d2, roughness: 0.78, envMapIntensity: 0.2 })
      );
      cap.position.set(b.x, b.h + 0.24, b.z);
      cap.castShadow = true;
      group.add(cap);
    }
    if (b.kind === 'hedge') {
      const bushMat = new THREE.MeshStandardMaterial({ color: 0x45b443, roughness: 0.84, envMapIntensity: 0.2 });
      const count = Math.max(4, Math.floor(Math.max(b.w, b.d) / 3.2));
      for (let i = 0; i < count; i++) {
        const t = (i / Math.max(1, count - 1) - 0.5) * (Math.max(b.w, b.d) - 2.6);
        const puff = new THREE.Mesh(new THREE.SphereGeometry(2.05, 10, 8), bushMat);
        puff.position.set(b.x + (b.w > b.d ? t : 0), b.h + 0.15, b.z + (b.d >= b.w ? t : 0));
        puff.scale.set(1.05, 0.68, 1.05);
        puff.castShadow = true;
        group.add(puff);
      }
    }
  }

  // Sloped Wooden / Steel Ramps with sculpted side rails!
  for (const r of arena.ramps) {
    const length = r.dir === 'e' || r.dir === 'w' ? r.w : r.d;
    const width = r.dir === 'e' || r.dir === 'w' ? r.d : r.w;
    const shape = new THREE.Shape();
    shape.moveTo(-length / 2, r.lowY);
    shape.lineTo(length / 2, r.lowY);
    shape.lineTo(length / 2, r.highY);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
    geo.translate(0, 0, -width / 2);

    const rampMat =
      arena.theme === 'fort'
        ? new THREE.MeshStandardMaterial({
            map: tex.woodDiff,
            bumpMap: tex.woodBump,
            bumpScale: 0.22,
            roughness: 0.8,
            envMapIntensity: 0.2,
          })
        : new THREE.MeshStandardMaterial({ color: r.color, roughness: 0.56, metalness: 0.18, envMapIntensity: 0.45 });

    const rHolder = new THREE.Group();
    rHolder.position.set(r.x, 0, r.z);
    if (r.dir === 'e') rHolder.rotation.y = 0;
    else if (r.dir === 'w') rHolder.rotation.y = Math.PI;
    else if (r.dir === 'n') rHolder.rotation.y = Math.PI / 2;
    else if (r.dir === 's') rHolder.rotation.y = -Math.PI / 2;

    const mesh = new THREE.Mesh(geo, rampMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    rHolder.add(mesh);

    // Side safety rails along slope edges
    const railMat = new THREE.MeshStandardMaterial({ color: 0xf4ead4, roughness: 0.65 });
    for (const sz of [-width / 2 + 0.35, width / 2 - 0.35]) {
      const curve = new THREE.LineCurve3(
        new THREE.Vector3(-length / 2 + 0.5, r.lowY + 0.55, sz),
        new THREE.Vector3(length / 2 - 0.5, r.highY + 0.55, sz)
      );
      const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 2, 0.22, 8, false), railMat);
      rail.castShadow = true;
      rHolder.add(rail);
    }
    group.add(rHolder);
  }

  // Crisp Boost Pads
  for (const bp of arena.boostPads) {
    const tClone = tex.boostDiff.clone();
    tClone.needsUpdate = true;
    boostTextures.push(tClone);
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(bp.w, bp.d), Math.min(bp.w, bp.d)),
      new THREE.MeshStandardMaterial({ map: tClone, roughness: 0.36, metalness: 0.16, envMapIntensity: 0.45 })
    );
    pad.rotation.order = 'YXZ';
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.y = Math.atan2(bp.dirX, bp.dirZ) - Math.PI / 2;
    pad.position.set(bp.x, bp.y + 0.03, bp.z);
    pad.receiveShadow = true;
    group.add(pad);
  }

  // Outer Scenic Props
  if (arena.theme === 'fort') {
    const towerMat = new THREE.MeshStandardMaterial({
      map: tex.brickDiff,
      bumpMap: tex.brickBump,
      bumpScale: 0.2,
      roughness: 0.84,
      envMapIntensity: 0.2,
    });
    const roofColors = [0x2a8ae6, 0xe84c3d, 0xf2b824, 0x3eb858];
    const corners: Array<[number, number]> = [
      [-arena.halfW - 4, -arena.halfD - 4],
      [arena.halfW + 4, -arena.halfD - 4],
      [-arena.halfW - 4, arena.halfD + 4],
      [arena.halfW + 4, arena.halfD + 4],
    ];
    corners.forEach(([tx, tz], i) => {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.4, 20, 18), towerMat);
      tower.position.set(tx, 10, tz);
      tower.castShadow = true;
      group.add(tower);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(8.5, 11.5, 18),
        new THREE.MeshStandardMaterial({ color: roofColors[i], roughness: 0.56, envMapIntensity: 0.3 })
      );
      roof.position.set(tx, 25.5, tz);
      roof.castShadow = true;
      group.add(roof);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 5, 8),
        new THREE.MeshStandardMaterial({ color: 0xf4ead4, roughness: 0.5 })
      );
      pole.position.set(tx, 33, tz);
      group.add(pole);
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 2.1, 0.14),
        new THREE.MeshStandardMaterial({ color: roofColors[(i + 1) % 4], roughness: 0.72 })
      );
      flag.position.set(tx + 1.9, 34.4, tz);
      group.add(flag);
      flags.push(flag);
    });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      addTree(group, Math.cos(a) * (104 + (i % 3) * 14), Math.sin(a) * (104 + (i % 3) * 14), 1.35 + (i % 3) * 0.25, i % 2 === 0);
    }
  } else if (arena.theme === 'speedway') {
    const standMat = new THREE.MeshStandardMaterial({ color: 0xe6edf6, roughness: 0.65, envMapIntensity: 0.2 });
    const seatColors = [0xe84848, 0x2b8ae8, 0xf2bc26, 0x45ba4c];
    for (const sz of [-arena.halfD - 16, arena.halfD + 16]) {
      for (const sx of [-36, 36]) {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(46, 11, 14), standMat);
        stand.position.set(sx, 5.5, sz);
        stand.castShadow = true;
        group.add(stand);
        for (let r = 0; r < 3; r++) {
          const bench = new THREE.Mesh(
            new THREE.BoxGeometry(44, 1.4, 2.5),
            new THREE.MeshStandardMaterial({ color: seatColors[(r + (sx > 0 ? 1 : 0)) % 4], roughness: 0.65 })
          );
          bench.position.set(sx, 2.8 + r * 2.6, sz + (sz < 0 ? 6.5 - r * 0.9 : -6.5 + r * 0.9));
          group.add(bench);
        }
      }
    }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      addTree(group, Math.cos(a) * 116, Math.sin(a) * 96, 1.3, i % 2 === 0);
    }
  } else if (arena.theme === 'snowpark') {
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      addTree(group, Math.cos(a) * (104 + (i % 3) * 12), Math.sin(a) * (104 + (i % 3) * 12), 1.4 + (i % 3) * 0.25, true, true);
    }
  }

  // Sunlit puffy sky clouds overhead
  const clouds = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rad = 96 + (i % 3) * 32;
    addCloudCluster(clouds, Math.cos(a) * rad, 44 + (i % 4) * 5, Math.sin(a) * rad, 1.2 + (i % 3) * 0.35);
  }
  group.add(clouds);

  return { group, clouds, boostTextures, flags };
}

export function buildLootBoxMesh(): THREE.Group {
  const g = new THREE.Group();
  const tex = getTextures();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.2, 2.2),
    new THREE.MeshPhysicalMaterial({
      map: tex.boxDiff,
      roughness: 0.3,
      metalness: 0.1,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.9,
    })
  );
  box.castShadow = true;
  g.add(box);
  return g;
}

export function buildProjectileMesh(weapon: WeaponId): THREE.Group {
  const g = new THREE.Group();
  if (weapon === 'rockets') {
    const pts = [
      new THREE.Vector2(0.01, -0.82),
      new THREE.Vector2(0.28, -0.78),
      new THREE.Vector2(0.32, 0.35),
      new THREE.Vector2(0.18, 0.85),
      new THREE.Vector2(0.01, 1.15),
    ];
    const rGeo = new THREE.LatheGeometry(pts, 14);
    rGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(
      rGeo,
      new THREE.MeshPhysicalMaterial({ color: 0xe8443c, roughness: 0.28, clearcoat: 0.75 })
    );
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.31, 0.06, 8, 14),
      new THREE.MeshStandardMaterial({ color: 0xf6f8fc, roughness: 0.3 })
    );
    collar.position.z = 0.22;
    g.add(body, collar);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.42, 0.48),
        new THREE.MeshStandardMaterial({ color: 0xf5c228, roughness: 0.35 })
      );
      fin.rotation.z = a;
      fin.position.set(Math.sin(a) * 0.38, Math.cos(a) * 0.38, -0.58);
      g.add(fin);
    }
  } else if (weapon === 'mg') {
    const slug = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.16, 0.36, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xf5be26, metalness: 0.78, roughness: 0.2 })
    );
    slug.rotation.x = Math.PI / 2;
    g.add(slug);
  } else if (weapon === 'nuke') {
    const pts = [
      new THREE.Vector2(0.01, -1.55),
      new THREE.Vector2(0.55, -1.45),
      new THREE.Vector2(1.02, -0.55),
      new THREE.Vector2(1.08, 0.45),
      new THREE.Vector2(0.75, 1.25),
      new THREE.Vector2(0.01, 1.65),
    ];
    const nGeo = new THREE.LatheGeometry(pts, 18);
    nGeo.rotateX(Math.PI / 2);
    const warhead = new THREE.Mesh(
      nGeo,
      new THREE.MeshPhysicalMaterial({ color: 0x3b4454, metalness: 0.68, roughness: 0.26, clearcoat: 0.6 })
    );
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.14, 10, 20),
      new THREE.MeshStandardMaterial({ color: 0xf5be26, roughness: 0.3 })
    );
    g.add(warhead, band);
  } else if (weapon === 'grenuke') {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 16, 14),
      new THREE.MeshPhysicalMaterial({ color: 0x4eab45, roughness: 0.32, clearcoat: 0.6 })
    );
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.32, 0.28, 12),
      new THREE.MeshStandardMaterial({ color: 0x384252, metalness: 0.65, roughness: 0.28 })
    );
    cap.position.y = 0.64;
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.08, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xf5c828, roughness: 0.38 })
    );
    g.add(ball, cap, band);
  } else if (weapon === 'mines') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: 0x363f4e, metalness: 0.66, roughness: 0.38 })
    );
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.96, 0.12, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.6 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.06;
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xe8423e, roughness: 0.25, emissive: 0xd93830, emissiveIntensity: 0.3 })
    );
    beacon.position.y = 0.92;
    g.add(dome, rim, beacon);
  }
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return g;
}

export function buildShowcasePedestal(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(5.1, 5.8, 0.9, 32),
    new THREE.MeshPhysicalMaterial({ color: 0xfffaf0, roughness: 0.42, clearcoat: 0.35 })
  );
  base.position.y = -0.45;
  base.receiveShadow = true;
  const trim = new THREE.Mesh(
    new THREE.TorusGeometry(5.15, 0.18, 12, 36),
    new THREE.MeshStandardMaterial({ color: 0xf4be26, metalness: 0.9, roughness: 0.18, envMapIntensity: 1.4 })
  );
  trim.rotation.x = Math.PI / 2;
  trim.position.y = -0.02;
  g.add(base, trim);
  return g;
}

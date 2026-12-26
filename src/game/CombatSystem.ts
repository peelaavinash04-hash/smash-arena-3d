import * as THREE from 'three';
import { getPaintHex } from '../data/cosmetics.ts';
import { getCauseInfo, rollRandomWeapon, WEAPONS } from '../data/weapons.ts';
import type { ArenaDef, KillCause, SmashFeedEntry, Vec3, WeaponId } from '../types.ts';
import { cloneModel } from './AssetLoader.ts';
import type { AudioManager } from './AudioManager.ts';
import { KART_CONSTANTS, type KartEntity } from './KartEntity.ts';
import { buildLootBoxMesh, buildProjectileMesh } from './MeshFactory.ts';
import { pointHitsSolid, sampleGround } from './Physics.ts';
import { VolumetricVFX } from './VolumetricVFX.ts';

interface LootBox {
  index: number;
  pos: Vec3;
  mesh: THREE.Group;
  active: boolean;
  respawnTimer: number;
}

interface ActiveProjectile {
  id: number;
  ownerId: string;
  weapon: WeaponId;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  bounces: number;
  armed: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rvx: number;
  rvy: number;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  gravity: number;
  ring?: boolean;
}

const MAX_PARTICLES = 165;
const MAX_SKIDS = 75;

export class CombatSystem {
  private scene: THREE.Scene;
  private arena: ArenaDef;
  private audio: AudioManager;
  private boxes: LootBox[] = [];
  private projectiles: ActiveProjectile[] = [];
  private particles: Particle[] = [];
  private skidDecals: THREE.Mesh[] = [];
  private volumetric: VolumetricVFX;
  private chargeArcGroup: THREE.Group;
  private chargeDots: THREE.Mesh[] = [];
  private chargeRing: THREE.Mesh;
  private trailTimer = 0;
  private projSeq = 1;
  private feedSeq = 1;
  private firstSmashClaimed = false;

  private smokeGeo = new THREE.SphereGeometry(0.65, 8, 7);
  private sparkGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  private wheelDebrisGeo = new THREE.TorusGeometry(0.42, 0.16, 8, 12);
  private ringGeo = new THREE.TorusGeometry(1.0, 0.14, 8, 28);
  private skidGeo = new THREE.PlaneGeometry(0.44, 1.3);

  onLocalSmash?: (attackerId: string, victimId: string, weapon: KillCause) => void;
  onBoxPickup?: (boxIndex: number, pickerId: string) => void;
  onFireBroadcast?: (
    ownerId: string,
    weapon: WeaponId,
    x: number,
    y: number,
    z: number,
    yaw: number,
    speed: number,
    seq: number,
    vy?: number
  ) => void;
  onHitBroadcast?: (
    victimId: string,
    attackerId: string,
    damage: number,
    weapon: KillCause,
    kx: number,
    ky: number,
    kz: number
  ) => void;
  onFeed?: (entry: SmashFeedEntry, medal?: { title: string; sub: string; tone: 'smash' | 'streak' | 'medal' }) => void;
  onKartSmashed?: (victim: KartEntity, attacker: KartEntity | null, cause: KillCause) => void;
  onShake?: (amount: number) => void;
  onHitFlash?: () => void;

  constructor(scene: THREE.Scene, arena: ArenaDef, audio: AudioManager) {
    this.scene = scene;
    this.arena = arena;
    this.audio = audio;
    this.volumetric = new VolumetricVFX(scene);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.ringGeo.rotateX(Math.PI / 2);

    // 3D Parabolic Catapult Trajectory Arc + Target Ring for Hold-to-Charge Lob-Grenuke
    this.chargeArcGroup = new THREE.Group();
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xf7be26 });
    const dotGeo = new THREE.SphereGeometry(0.36, 10, 8);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(dotGeo, dotMat);
      this.chargeArcGroup.add(m);
      this.chargeDots.push(m);
    }
    this.chargeRing = new THREE.Mesh(
      new THREE.TorusGeometry(WEAPONS.grenuke.splashRadius * 0.65, 0.28, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xf04e4e })
    );
    this.chargeRing.rotation.x = Math.PI / 2;
    const innerCross = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: 0xf7be26, side: THREE.DoubleSide })
    );
    this.chargeRing.add(innerCross);
    this.chargeArcGroup.add(this.chargeRing);
    this.chargeArcGroup.visible = false;
    this.scene.add(this.chargeArcGroup);

    this.spawnLootBoxes();
  }

  updateChargeArc(kart: KartEntity | null, chargeRatio: number): void {
    if (!kart || !kart.alive || kart.weapon !== 'grenuke' || chargeRatio <= 0.02) {
      this.chargeArcGroup.visible = false;
      return;
    }
    this.chargeArcGroup.visible = true;
    const speed = 18 + chargeRatio * 24;
    const vy0 = 11.5 + chargeRatio * 9.5;
    const sx = kart.x + Math.sin(kart.yaw) * 2.6;
    const sy = kart.y + 1.25;
    const sz = kart.z + Math.cos(kart.yaw) * 2.6;
    const vx = Math.sin(kart.yaw) * speed;
    const vz = Math.cos(kart.yaw) * speed;
    const g = 30;
    const flightT = Math.max(0.4, (vy0 + Math.sqrt(Math.max(0, vy0 * vy0 + 2 * g * 0.8))) / g);

    for (let i = 0; i < this.chargeDots.length; i++) {
      const t = ((i + 1) / this.chargeDots.length) * flightT;
      const px = sx + vx * t;
      const py = sy + vy0 * t - 0.5 * g * t * t;
      const pz = sz + vz * t;
      this.chargeDots[i].position.set(px, Math.max(0.2, py), pz);
      this.chargeDots[i].scale.setScalar(0.85 + 0.35 * (1 - i / this.chargeDots.length));
    }
    const lx = sx + vx * flightT;
    const lz = sz + vz * flightT;
    const ly = Math.max(0.14, sampleGround(this.arena, lx, lz, sy + 6).y + 0.14);
    this.chargeRing.position.set(lx, ly, lz);
    this.chargeRing.scale.setScalar(1.0 + Math.sin(performance.now() * 0.012) * 0.08);
  }

  private spawnLootBoxes(): void {
    this.arena.lootSpawns.forEach((pos, idx) => {
      const mesh = buildLootBoxMesh();
      mesh.position.set(pos.x, pos.y + 1.55, pos.z);
      this.scene.add(mesh);
      this.boxes.push({ index: idx, pos, mesh, active: true, respawnTimer: 0 });
    });
  }

  getAvailableBoxPositions(): Vec3[] {
    return this.boxes.filter((b) => b.active).map((b) => b.pos);
  }

  markBoxPicked(boxIndex: number): void {
    const b = this.boxes[boxIndex];
    if (!b) return;
    b.active = false;
    b.respawnTimer = 6.0;
    b.mesh.visible = false;
  }

  spawnProjectile(
    ownerId: string,
    weapon: WeaponId,
    x: number,
    y: number,
    z: number,
    yaw: number,
    overrideSpeed?: number,
    fromNetwork = false,
    overrideVy?: number
  ): void {
    const def = WEAPONS[weapon];
    if (def.kind === 'buff' || def.kind === 'orbit') return;
    const mesh = buildProjectileMesh(weapon);
    const speed = overrideSpeed ?? def.speed;
    let vx = Math.sin(yaw) * speed;
    let vz = Math.cos(yaw) * speed;
    let vy = 0;

    if (def.kind === 'straight') {
      if (weapon === 'mg') {
        const spread = (Math.random() - 0.5) * 0.08;
        vx = Math.sin(yaw + spread) * speed;
        vz = Math.cos(yaw + spread) * speed;
      }
      mesh.rotation.y = yaw;
    } else if (def.kind === 'lob') {
      vy = overrideVy ?? 16.5;
    } else if (def.kind === 'mine') {
      vx = 0;
      vz = 0;
      vy = 0;
    }

    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    const seq = this.projSeq++;
    this.projectiles.push({
      id: seq,
      ownerId,
      weapon,
      mesh,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      age: 0,
      bounces: 0,
      armed: weapon !== 'mines',
    });

    if (!fromNetwork) {
      this.onFireBroadcast?.(ownerId, weapon, x, y, z, yaw, speed, seq, def.kind === 'lob' ? vy : undefined);
    }
  }

  fireFromKart(kart: KartEntity, isAuthority: boolean, chargeRatio = 0): boolean {
    if (!kart.alive || !kart.weapon || kart.carryingFlag !== null) return false;
    const w = kart.weapon;
    const def = WEAPONS[w];

    // Manual activation for Star Power & Spiky-Go-Round!
    if (def.kind === 'buff' || def.kind === 'orbit') {
      if (!kart.activateBuffWeapon()) return false;
      this.audio.playBoost();
      this.spawnRing(kart.x, kart.y + 0.3, kart.z, w === 'star' ? 0xf7be26 : 0xe84a3c, 0.55, 0.9, 6.2);
      const burstCol = w === 'star' ? 0xf7be26 : 0xd0d8e4;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        this.spawnParticle(
          kart.x, kart.y + 1.2, kart.z,
          Math.cos(a) * 9, 4 + Math.random() * 5, Math.sin(a) * 9,
          burstCol, 0.55, 0.45, 0.1, 12
        );
      }
      if (isAuthority) {
        this.onFireBroadcast?.(kart.id, w, kart.x, kart.y, kart.z, kart.yaw, 0, this.projSeq++);
      }
      return true;
    }

    if (!kart.consumeShot()) return false;

    const fx = Math.sin(kart.yaw);
    const fz = Math.cos(kart.yaw);
    const sx = w === 'mines' ? kart.x - fx * 2.5 : kart.x + fx * 2.6;
    const sz = w === 'mines' ? kart.z - fz * 2.5 : kart.z + fz * 2.6;
    const sy = w === 'mines' ? kart.y + 0.05 : kart.y + 1.25;

    if (w === 'mg') {
      kart.muzzleFlashTimer = 0.08;
      this.audio.playMg();
    } else if (w === 'mines') {
      this.audio.playBoost();
    } else {
      this.audio.playRocket();
    }

    const c = Math.max(0.08, Math.min(1, chargeRatio));
    const spd = w === 'grenuke' ? 18 + c * 24 : def.speed;
    const vy0 = w === 'grenuke' ? 11.5 + c * 9.5 : undefined;
    this.spawnProjectile(kart.id, w, sx, sy, sz, kart.yaw, spd, !isAuthority, vy0);
    return true;
  }

  emitExhaustPuff(kart: KartEntity): void {
    const backX = kart.x - Math.sin(kart.yaw) * 1.5;
    const backZ = kart.z - Math.cos(kart.yaw) * 1.5;
    this.spawnParticle(
      backX + (Math.random() - 0.5) * 0.6,
      kart.y + 0.85,
      backZ + (Math.random() - 0.5) * 0.6,
      -Math.sin(kart.yaw) * 2.5 + (Math.random() - 0.5) * 1.5,
      1.8 + Math.random() * 1.2,
      -Math.cos(kart.yaw) * 2.5 + (Math.random() - 0.5) * 1.5,
      0xf4f6f9,
      0.32,
      0.26,
      0.72,
      -2
    );
  }

  emitLandingDust(x: number, y: number, z: number): void {
    this.spawnRing(x, y + 0.14, z, 0xf2ead6, 0.45, 0.9, 3.8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this.spawnParticle(x, y + 0.25, z, Math.cos(a) * 5, 2.2, Math.sin(a) * 5, 0xe8dfd0, 0.38, 0.35, 0.85, 6);
    }
  }

  emitDriftSparks(kart: KartEntity): void {
    if (kart.driftLevel > 0) {
      const color = kart.driftLevel === 2 ? 0xff8b24 : 0x39a8ff;
      const backX = kart.x - Math.sin(kart.yaw) * 1.1;
      const backZ = kart.z - Math.cos(kart.yaw) * 1.1;
      this.spawnParticle(
        backX + (Math.random() - 0.5) * 1.5,
        kart.y + 0.3,
        backZ + (Math.random() - 0.5) * 1.5,
        (Math.random() - 0.5) * 6,
        2.5 + Math.random() * 4,
        (Math.random() - 0.5) * 6,
        color,
        0.26,
        0.9,
        0.1,
        12
      );
    }
    if (kart.grounded && !kart.onIce) {
      this.addSkidDecal(kart.x, kart.y + 0.06, kart.z, kart.yaw);
    }
  }

  emitIceSpray(kart: KartEntity): void {
    const backX = kart.x - Math.sin(kart.yaw) * 1.0;
    const backZ = kart.z - Math.cos(kart.yaw) * 1.0;
    this.spawnParticle(
      backX + (Math.random() - 0.5) * 1.6,
      kart.y + 0.25,
      backZ + (Math.random() - 0.5) * 1.6,
      (Math.random() - 0.5) * 6,
      2 + Math.random() * 3.5,
      (Math.random() - 0.5) * 6,
      0xe8f6ff,
      0.34,
      0.42,
      0.1,
      10
    );
  }

  private addSkidDecal(x: number, y: number, z: number, yaw: number): void {
    if (this.skidDecals.length >= MAX_SKIDS) {
      const old = this.skidDecals.shift()!;
      this.scene.remove(old);
      (old.material as THREE.Material).dispose();
    }
    const mat = new THREE.MeshBasicMaterial({
      color: 0x20252d,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.skidGeo, mat);
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    this.scene.add(m);
    this.skidDecals.push(m);
  }

  emitExplosion(x: number, y: number, z: number, big: boolean, nuke = false): void {
    this.volumetric.spawnExplosion(x, y, z, big, nuke);
    this.spawnRing(x, y + 0.35, z, big ? 0xf7be26 : 0xfff1c4, big ? 0.65 : 0.42, 0.9, big ? 13.5 : 5.8);
    const count = big ? 16 : 8;
    const colors = [0xf5c228, 0xf27124, 0xe84238, 0xfff5d6];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (big ? 16 : 9) * (0.4 + Math.random() * 0.8);
      this.spawnParticle(
        x + (Math.random() - 0.5) * 1.0,
        y + 0.5 + Math.random() * 0.8,
        z + (Math.random() - 0.5) * 1.0,
        Math.cos(a) * spd,
        4 + Math.random() * (big ? 14 : 9),
        Math.sin(a) * spd,
        colors[i % colors.length],
        big ? 0.72 : 0.42,
        big ? 0.55 : 0.36,
        0.08,
        18
      );
    }
    this.audio.playExplosion(big);
    this.onShake?.(big ? 1.55 : 0.5);
  }

  emitKartWreck(victim: KartEntity): void {
    const paintHex = new THREE.Color(getPaintHex(victim.cosmetics.paint)).getHex();
    // Real GLB debris pieces (tire, bumper, spoiler!) launched through the volumetric blast smoke!
    const glbDebris: Array<[string, number]> = [
      ['debris-tire', 1.4],
      ['debris-tire', 1.4],
      ['debris-bumper', 1.5],
      ['debris-spoiler', 1.6],
    ];
    glbDebris.forEach(([key, sc], i) => {
      const m = cloneModel(key);
      const a = (i / glbDebris.length) * Math.PI * 2 + 0.35;
      if (m) {
        m.position.set(victim.x, victim.y + 0.9, victim.z);
        m.scale.setScalar(sc);
        this.scene.add(m);
        // Track as temporary rotating debris group via smoke particle wrapper
        this.particles.push({
          mesh: m as unknown as THREE.Mesh,
          vx: Math.cos(a) * (7 + Math.random() * 6),
          vy: 11 + Math.random() * 6,
          vz: Math.sin(a) * (7 + Math.random() * 6),
          rvx: (Math.random() - 0.5) * 13,
          rvy: (Math.random() - 0.5) * 13,
          age: 0,
          maxAge: 1.55,
          startScale: sc,
          endScale: sc * 0.25,
          gravity: 26,
        });
      } else {
        this.spawnMeshDebris(
          this.wheelDebrisGeo,
          0x222730,
          victim.x,
          victim.y + 0.8,
          victim.z,
          Math.cos(a) * (8 + Math.random() * 5),
          10 + Math.random() * 6,
          Math.sin(a) * (8 + Math.random() * 5),
          1.15
        );
      }
    });
    for (let i = 0; i < 2; i++) {
      const a = i * Math.PI;
      this.spawnMeshDebris(
        this.sparkGeo,
        paintHex,
        victim.x,
        victim.y + 1.1,
        victim.z,
        Math.cos(a) * 8,
        13,
        Math.sin(a) * 8,
        1.15,
        2.0
      );
    }
    const colors = [0xe84848, 0x2b8ae8, 0xf5c228, 0x45ba4c, 0xeb5ca4];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.spawnParticle(
        victim.x,
        victim.y + 1.2,
        victim.z,
        Math.cos(a) * (7 + Math.random() * 7),
        9 + Math.random() * 8,
        Math.sin(a) * (7 + Math.random() * 7),
        colors[i % colors.length],
        0.75,
        0.65,
        0.15,
        24
      );
    }
  }

  private spawnRing(x: number, y: number, z: number, color: number, maxAge: number, s0: number, s1: number): void {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, depthWrite: false });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(s0);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vx: 0,
      vy: 0,
      vz: 0,
      rvx: 0,
      rvy: 0,
      age: 0,
      maxAge,
      startScale: s0,
      endScale: s1,
      gravity: 0,
      ring: true,
    });
  }

  private spawnMeshDebris(
    geo: THREE.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxAge: number,
    scale = 1.0
  ): void {
    if (this.particles.length >= MAX_PARTICLES) {
      const old = this.particles.shift()!;
      this.scene.remove(old.mesh);
      (old.mesh.material as THREE.Material).dispose();
    }
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.52, metalness: 0.15 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale);
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vx,
      vy,
      vz,
      rvx: (Math.random() - 0.5) * 14,
      rvy: (Math.random() - 0.5) * 14,
      age: 0,
      maxAge,
      startScale: scale,
      endScale: scale * 0.2,
      gravity: 28,
    });
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: number,
    maxAge: number,
    startScale: number,
    endScale: number,
    gravity: number
  ): void {
    if (this.particles.length >= MAX_PARTICLES) {
      const old = this.particles.shift()!;
      this.scene.remove(old.mesh);
      (old.mesh.material as THREE.Material).dispose();
    }
    const geo = startScale > 0.65 ? this.smokeGeo : this.sparkGeo;
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.05 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(startScale);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vx,
      vy,
      vz,
      rvx: 4,
      rvy: 5,
      age: 0,
      maxAge,
      startScale,
      endScale,
      gravity,
    });
  }

  triggerRingOut(victim: KartEntity, allKarts: KartEntity[], nowSec: number): void {
    if (!victim.alive) return;
    let attacker: KartEntity | null = null;
    if (victim.lastAttackerId && nowSec - victim.lastHitTime <= 4.5) {
      attacker = allKarts.find((k) => k.id === victim.lastAttackerId) ?? null;
    }
    this.killKart(victim, attacker, 'ringout', false);
  }

  applyDamage(
    victim: KartEntity,
    attacker: KartEntity | null,
    damage: number,
    cause: KillCause,
    kx: number,
    ky: number,
    kz: number,
    nowSec: number,
    fromNetwork = false
  ): void {
    if (!victim.alive || victim.invulnTimer > 0 || victim.starLeft > 0) return;
    // Friendly fire disabled in team modes (Capture the Flag)
    if (attacker && victim.team && attacker.team === victim.team && attacker.id !== victim.id) return;

    victim.hp = Math.max(0, victim.hp - damage);
    victim.vx += kx;
    victim.vy += ky;
    victim.vz += kz;
    victim.squash = 0.74;
    victim.rig.setHpBar(victim.hp / KART_CONSTANTS.maxHp);
    if (attacker && attacker.id !== victim.id) {
      victim.lastAttackerId = attacker.id;
      victim.lastAttackerWeapon = cause;
      victim.lastHitTime = nowSec;
    }

    if (victim.isMe) {
      this.onHitFlash?.();
      this.onShake?.(0.65);
    }

    if (!fromNetwork && attacker) {
      this.onHitBroadcast?.(victim.id, attacker.id, damage, cause, kx, ky, kz);
    }

    if (victim.hp <= 0) {
      this.killKart(victim, attacker, cause, fromNetwork);
    }
  }

  private killKart(
    victim: KartEntity,
    attacker: KartEntity | null,
    cause: KillCause,
    fromNetwork: boolean
  ): void {
    victim.alive = false;
    victim.deaths += 1;
    victim.streak = 0;
    victim.respawnTimer = KART_CONSTANTS.respawnTime;
    victim.lastKillerId = attacker?.id ?? null;
    victim.lastKillerWeapon = cause;
    victim.clearWeapon();
    victim.rig.root.visible = false;

    this.emitExplosion(victim.x, Math.max(-4, victim.y) + 0.8, victim.z, cause === 'nuke');
    this.emitKartWreck(victim);
    this.onKartSmashed?.(victim, attacker, cause);

    const info = getCauseInfo(cause);
    if (attacker && attacker.id !== victim.id) {
      attacker.smashes += 1;
      attacker.streak += 1;
      if (attacker.isMe) this.audio.playSmash();

      let medal: { title: string; sub: string; tone: 'smash' | 'streak' | 'medal' } | undefined;
      if (attacker.isMe) {
        if (!this.firstSmashClaimed) {
          this.firstSmashClaimed = true;
          medal = { title: 'FIRST SMASH!', sub: `${info.verb} ${victim.name} · ${info.label}`, tone: 'medal' };
        } else if (attacker.streak >= 4) {
          medal = { title: 'UNSTOPPABLE!', sub: `${attacker.streak}x streak · ${info.label}`, tone: 'streak' };
        } else if (attacker.streak === 3) {
          medal = { title: 'TRIPLE SMASH!', sub: `${info.medalName}`, tone: 'streak' };
        } else if (attacker.streak === 2) {
          medal = { title: 'DOUBLE SMASH!', sub: `${info.medalName}`, tone: 'streak' };
        } else if (attacker.lastKillerId === victim.id) {
          attacker.lastKillerId = null;
          medal = { title: 'REVENGE!', sub: `Paid back ${victim.name} with ${info.label}`, tone: 'medal' };
        } else if (!victim.grounded && cause !== 'ringout') {
          medal = { title: 'AIR SMASH!', sub: `Caught ${victim.name} mid-air!`, tone: 'medal' };
        } else {
          medal = { title: info.medalName, sub: `You ${info.verb} ${victim.name}`, tone: 'smash' };
        }
      }

      this.onFeed?.(
        {
          id: this.feedSeq++,
          killerName: attacker.name,
          victimName: victim.name,
          weapon: cause,
          verb: info.verb,
          timestamp: Date.now(),
        },
        medal
      );
      if (!fromNetwork) this.onLocalSmash?.(attacker.id, victim.id, cause);
    } else if (cause === 'ringout') {
      this.onFeed?.({
        id: this.feedSeq++,
        killerName: victim.name,
        victimName: 'the clouds',
        weapon: 'ringout',
        verb: 'fell into',
        timestamp: Date.now(),
      });
    }
  }

  update(dt: number, time: number, karts: KartEntity[], canDecideHits: boolean): void {
    this.volumetric.update(dt);
    this.trailTimer += dt;
    const emitTrail = this.trailTimer >= 0.045;
    if (emitTrail) this.trailTimer = 0;
    const kartById = new Map<string, KartEntity>();
    for (const k of karts) kartById.set(k.id, k);

    for (const b of this.boxes) {
      if (!b.active) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          b.active = true;
          b.mesh.visible = true;
        }
        continue;
      }
      b.mesh.rotation.y += dt * 1.9;
      b.mesh.position.y = b.pos.y + 1.55 + Math.sin(time * 3.2 + b.index) * 0.36;

      for (const k of karts) {
        if (!k.alive || k.weapon !== null || k.carryingFlag !== null || k.isRemote) continue;
        const d = Math.hypot(k.x - b.pos.x, k.z - b.pos.z);
        if (d < 2.75 && Math.abs(k.y - b.pos.y) < 2.8) {
          const w = rollRandomWeapon();
          k.equipWeapon(w);
          this.markBoxPicked(b.index);
          if (k.isMe) this.audio.playPickup();
          this.onBoxPickup?.(b.index, k.id);
          break;
        }
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const def = WEAPONS[p.weapon];
      p.age += dt;
      let explode = false;
      let remove = false;

      if (p.weapon === 'mines') {
        if (p.age > 0.55) p.armed = true;
        if (p.age > 30) remove = true;
        const gy = sampleGround(this.arena, p.x, p.z, p.y).y;
        if (p.y > gy + 0.05) {
          p.vy -= 28 * dt;
          p.y = Math.max(gy + 0.05, p.y + p.vy * dt);
        } else {
          p.vy = 0;
        }
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.y += dt * 1.2;
        if (p.armed) {
          for (const k of karts) {
            if (!k.alive || k.invulnTimer > 0 || (k.id === p.ownerId && p.age < 1.8)) continue;
            const owner = kartById.get(p.ownerId);
            if (owner?.team && k.team === owner.team && k.id !== p.ownerId) continue;
            if (Math.hypot(k.x - p.x, k.z - p.z) < 2.85 && Math.abs(k.y - p.y) < 2.2) {
              explode = true;
              break;
            }
          }
        }
      } else {
        // Subtle arcade forward-cone homing for Rockets!
        if (p.weapon === 'rockets') {
          const owner = kartById.get(p.ownerId);
          const curYaw = Math.atan2(p.vx, p.vz);
          const curSpd = Math.hypot(p.vx, p.vz);
          let bestAngle = 0;
          let bestDist = 46;
          let found = false;
          for (const k of karts) {
            if (!k.alive || k.id === p.ownerId) continue;
            if (owner?.team && k.team === owner.team) continue;
            const dx = k.x - p.x;
            const dz = k.z - p.z;
            const d = Math.hypot(dx, dz);
            if (d < 2.2 || d > bestDist) continue;
            let da = Math.atan2(dx, dz) - curYaw;
            while (da > Math.PI) da -= Math.PI * 2;
            while (da < -Math.PI) da += Math.PI * 2;
            if (Math.cos(da) > 0.82) {
              bestDist = d;
              bestAngle = da;
              found = true;
            }
          }
          if (found) {
            const maxTurn = 2.1 * dt;
            const turn = Math.max(-maxTurn, Math.min(maxTurn, bestAngle));
            const nextYaw = curYaw + turn;
            p.vx = Math.sin(nextYaw) * curSpd;
            p.vz = Math.cos(nextYaw) * curSpd;
            p.mesh.rotation.y = nextYaw;
          }
        }

        if (def.kind === 'lob') p.vy -= 30 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        const gy = sampleGround(this.arena, p.x, p.z, p.y).y;
        if (def.kind === 'lob' && p.y <= gy + 0.55) {
          p.y = gy + 0.55;
          if (p.bounces < 1) {
            p.vy = 11.5;
            p.vx *= 0.72;
            p.vz *= 0.72;
            p.bounces += 1;
          } else {
            explode = true;
          }
        }

        if (pointHitsSolid(this.arena, p.x, p.y, p.z, 0.35)) {
          if (def.kind === 'lob' && p.bounces < 1) {
            p.vx = -p.vx * 0.55;
            p.vz = -p.vz * 0.55;
            p.bounces += 1;
          } else {
            explode = true;
          }
        }

        p.mesh.position.set(p.x, p.y, p.z);
        if (emitTrail && (p.weapon === 'rockets' || p.weapon === 'nuke' || p.weapon === 'grenuke')) {
          this.volumetric.spawnSmokeTrail(p.x, p.y, p.z, p.weapon === 'nuke');
        }
        if (def.kind === 'lob') {
          p.mesh.rotation.x += dt * 7;
          p.mesh.rotation.z += dt * 4;
        }

        const owner = kartById.get(p.ownerId);
        for (const k of karts) {
          if (!k.alive || k.id === p.ownerId) continue;
          if (owner?.team && k.team === owner.team) continue;
          const hitRadius = p.weapon === 'nuke' ? 2.5 : 2.05;
          if (Math.hypot(k.x - p.x, k.z - p.z) < hitRadius && Math.abs(k.y + 1.1 - p.y) < 2.2) {
            explode = true;
            break;
          }
        }

        if (p.age > (p.weapon === 'mg' ? 1.2 : 4.5)) remove = true;
      }

      if (explode) {
        this.emitExplosion(p.x, p.y, p.z, p.weapon === 'nuke', p.weapon === 'nuke');
        if (canDecideHits) {
          const attacker = kartById.get(p.ownerId) ?? null;
          for (const k of karts) {
            if (!k.alive) continue;
            if (p.weapon !== 'mines' && k.id === p.ownerId) continue;
            const d = Math.hypot(k.x - p.x, k.z - p.z);
            if (d <= def.splashRadius && Math.abs(k.y - p.y) < (p.weapon === 'nuke' ? 9 : 4.8)) {
              const nx = d > 0.1 ? (k.x - p.x) / d : 0;
              const nz = d > 0.1 ? (k.z - p.z) / d : 1;
              const force = p.weapon === 'nuke' ? 28 : p.weapon === 'mg' ? 3.5 : 15;
              this.applyDamage(
                k,
                attacker,
                def.damage * (p.weapon === 'mg' ? 1 : Math.max(0.55, 1 - d / (def.splashRadius * 1.4))),
                p.weapon,
                nx * force,
                p.weapon === 'nuke' ? 17 : p.weapon === 'mg' ? 0 : 8.5,
                nz * force,
                time
              );
            }
          }
        }
        remove = true;
      }

      if (remove) {
        p.mesh.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            if (!o.userData.sharedGeo) o.geometry?.dispose();
            const m = o.material;
            if (Array.isArray(m)) m.forEach((x) => x.dispose());
            else m.dispose();
          }
        });
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Kart-vs-Kart bumper bumps + Spiky / Star instant smash
    for (let i = 0; i < karts.length; i++) {
      const a = karts[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < karts.length; j++) {
        const b = karts[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (Math.abs(a.y - b.y) > 2.3) continue;

        if (canDecideHits && a.spikyLeft > 0 && dist < 4.1 && b.starLeft <= 0) {
          this.applyDamage(b, a, 120, 'spiky', (dx / (dist || 1)) * 18, 11, (dz / (dist || 1)) * 18, time);
        } else if (canDecideHits && b.spikyLeft > 0 && dist < 4.1 && a.starLeft <= 0) {
          this.applyDamage(a, b, 120, 'spiky', (-dx / (dist || 1)) * 18, 11, (-dz / (dist || 1)) * 18, time);
        }

        const minDist = KART_CONSTANTS.radius * 2;
        if (dist < minDist && dist > 0.001) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (minDist - dist) * 0.5;
          if (!a.isRemote) {
            a.x -= nx * overlap;
            a.z -= nz * overlap;
          }
          if (!b.isRemote) {
            b.x += nx * overlap;
            b.z += nz * overlap;
          }

          if (canDecideHits && a.starLeft > 0 && b.starLeft <= 0) {
            this.applyDamage(b, a, 140, 'star', nx * 24, 14, nz * 24, time);
          } else if (canDecideHits && b.starLeft > 0 && a.starLeft <= 0) {
            this.applyDamage(a, b, 140, 'star', -nx * 24, 14, -nz * 24, time);
          } else {
            const push = 6.5;
            if (!a.isRemote) {
              a.vx -= nx * push;
              a.vz -= nz * push;
              a.lastAttackerId = b.id;
              a.lastAttackerWeapon = 'ram';
              a.lastHitTime = time;
            }
            if (!b.isRemote) {
              b.vx += nx * push;
              b.vz += nz * push;
              b.lastAttackerId = a.id;
              b.lastAttackerWeapon = 'ram';
              b.lastHitTime = time;
            }
          }
        }
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      if (pt.age >= pt.maxAge) {
        this.scene.remove(pt.mesh);
        if (pt.mesh.material && !Array.isArray(pt.mesh.material)) {
          (pt.mesh.material as THREE.Material).dispose();
        } else {
          pt.mesh.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              if (!o.userData.sharedGeo) o.geometry?.dispose();
              const m = o.material;
              if (Array.isArray(m)) m.forEach((x) => x.dispose());
              else m.dispose();
            }
          });
        }
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      const t = pt.age / pt.maxAge;
      pt.mesh.scale.setScalar(pt.startScale + (pt.endScale - pt.startScale) * t);
      if (pt.ring) {
        (pt.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.72;
      } else {
        pt.mesh.rotation.x += pt.rvx * dt;
        pt.mesh.rotation.y += pt.rvy * dt;
      }
    }
  }

  clear(): void {
    this.volumetric.clear();
    this.chargeArcGroup.visible = false;
    for (const b of this.boxes) this.scene.remove(b.mesh);
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    for (const pt of this.particles) {
      this.scene.remove(pt.mesh);
      if (pt.mesh.material && !Array.isArray(pt.mesh.material)) {
        (pt.mesh.material as THREE.Material).dispose();
      }
    }
    for (const s of this.skidDecals) {
      this.scene.remove(s);
      (s.material as THREE.Material).dispose();
    }
    this.boxes = [];
    this.projectiles = [];
    this.particles = [];
    this.skidDecals = [];
  }
}

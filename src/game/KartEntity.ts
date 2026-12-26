import type * as THREE from 'three';
import { WEAPONS } from '../data/weapons.ts';
import type { ArenaDef, CosmeticLoadout, KartSyncState, KillCause, TeamId, WeaponId } from '../types.ts';
import { buildKartRig, type KartRig } from './MeshFactory.ts';
import { findBoostPad, resolveMovedPosition, sampleGround } from './Physics.ts';

export interface KartInput {
  throttle: number;
  steer: number;
  drift: boolean;
  fire: boolean;
}

export const KART_CONSTANTS = {
  radius: 1.55,
  maxHp: 100,
  topSpeed: 25.5,
  starSpeedMult: 1.2,
  boostSpeed: 35.5,
  reverseSpeed: 13.5,
  accel: 30,
  brakeDecel: 38,
  friction: 18,
  turnSpeed: 2.45,
  driftTurnMult: 1.36,
  gravity: 40,
  respawnTime: 2.4,
  spawnInvuln: 1.6,
};

export class KartEntity {
  id: string;
  name: string;
  isMe: boolean;
  isBot: boolean;
  isRemote: boolean;
  team: TeamId | null;
  cosmetics: CosmeticLoadout;
  rig: KartRig;

  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  yaw = 0;
  steer = 0;
  speed = 0;
  grounded = true;
  onIce = false;
  slopePitch = 0;
  targetSlopePitch = 0;

  driftDir = 0;
  driftTimer = 0;
  driftLevel: 0 | 1 | 2 = 0;
  boostTimer = 0;
  boostCooldown = 0;

  hp = KART_CONSTANTS.maxHp;
  alive = true;
  respawnTimer = 0;
  invulnTimer = 0;

  weapon: WeaponId | null = null;
  ammo = 0;
  weaponCooldown = 0;
  weaponTimeLeft = 0;
  weaponMaxTime = 0;
  starLeft = 0;
  spikyLeft = 0;
  weaponArmed = false;
  muzzleFlashTimer = 0;

  carryingFlag: TeamId | null = null;
  hasCrown = false;
  gems = 0;
  modeScore = 0;

  smashes = 0;
  deaths = 0;
  streak = 0;

  lastAttackerId: string | null = null;
  lastAttackerWeapon: KillCause = 'ram';
  lastHitTime = -999;
  lastKillerId: string | null = null;
  lastKillerWeapon: KillCause = 'ram';

  squash = 1;
  squashVel = 0;
  spinAngle = 0;
  wheelSpin = 0;
  idlePhase = Math.random() * Math.PI * 2;
  stuckTimer = 0;
  botThrottleCap = 1;

  targetX = 0;
  targetY = 0;
  targetZ = 0;
  targetYaw = 0;

  constructor(
    id: string,
    name: string,
    cosmetics: CosmeticLoadout,
    options: { isMe: boolean; isBot: boolean; isRemote: boolean; team?: TeamId | null }
  ) {
    this.id = id;
    this.name = name;
    this.cosmetics = { ...cosmetics };
    this.isMe = options.isMe;
    this.isBot = options.isBot;
    this.isRemote = options.isRemote;
    this.team = options.team ?? null;
    this.rig = buildKartRig(this.cosmetics, name, options.isBot, options.isMe, this.team);
    if (options.isBot) {
      this.botThrottleCap = 0.68 + Math.random() * 0.1;
    }
  }

  spawnAt(x: number, y: number, z: number, yaw: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = yaw;
    this.speed = 0;
    this.slopePitch = 0;
    this.targetSlopePitch = 0;
    this.grounded = true;
    this.onIce = false;
    this.hp = KART_CONSTANTS.maxHp;
    this.alive = true;
    this.respawnTimer = 0;
    this.invulnTimer = KART_CONSTANTS.spawnInvuln;
    this.weapon = null;
    this.ammo = 0;
    this.weaponCooldown = 0;
    this.weaponTimeLeft = 0;
    this.weaponMaxTime = 0;
    this.weaponArmed = false;
    this.muzzleFlashTimer = 0;
    this.starLeft = 0;
    this.spikyLeft = 0;
    this.driftDir = 0;
    this.driftTimer = 0;
    this.driftLevel = 0;
    this.boostTimer = 0;
    this.carryingFlag = null;
    this.hasCrown = false;
    this.lastAttackerId = null;
    this.targetX = x;
    this.targetY = y;
    this.targetZ = z;
    this.targetYaw = yaw;
    this.rig.root.visible = true;
    this.rig.setCarriedFlag(null);
    this.rig.kingCrownGroup.visible = false;
    this.rig.setHpBar(1);
    this.syncMesh(0);
  }

  equipWeapon(w: WeaponId): void {
    if (this.carryingFlag !== null) return; // CTF rule: carrying flag locks weapons!
    const def = WEAPONS[w];
    this.weapon = w;
    this.weaponCooldown = 0.08;
    if (w === 'star' || w === 'spiky') {
      // Manual activation: player presses Space / Fire to trigger Star Power or Spiky-Go-Round!
      this.ammo = 1;
      this.weaponArmed = true;
      this.starLeft = 0;
      this.spikyLeft = 0;
      this.weaponTimeLeft = 0;
      this.weaponMaxTime = def.duration;
    } else {
      this.ammo = def.ammo;
      this.weaponArmed = false;
      this.weaponTimeLeft = 0;
      this.weaponMaxTime = 0;
    }
    this.rig.setMountedWeapon?.(w, false);
  }

  activateBuffWeapon(): boolean {
    if (!this.weaponArmed || !this.weapon || this.carryingFlag !== null) return false;
    const def = WEAPONS[this.weapon];
    if (this.weapon === 'star') {
      this.starLeft = def.duration;
      this.weaponTimeLeft = def.duration;
      this.weaponMaxTime = def.duration;
    } else if (this.weapon === 'spiky') {
      this.spikyLeft = def.duration;
      this.weaponTimeLeft = def.duration;
      this.weaponMaxTime = def.duration;
    } else {
      return false;
    }
    this.weaponArmed = false;
    this.ammo = 0;
    this.squash = 1.18;
    this.rig.setMountedWeapon?.(this.weapon, true);
    return true;
  }

  clearWeapon(): void {
    this.weapon = null;
    this.ammo = 0;
    this.weaponArmed = false;
    this.starLeft = 0;
    this.spikyLeft = 0;
    this.weaponTimeLeft = 0;
    this.weaponMaxTime = 0;
    this.rig.setMountedWeapon?.(null, false);
  }

  consumeShot(): boolean {
    if (this.carryingFlag !== null || !this.weapon || this.weaponCooldown > 0) return false;
    const def = WEAPONS[this.weapon];
    if (def.kind === 'buff' || def.kind === 'orbit') return false;
    this.weaponCooldown = def.cooldown;
    this.ammo -= 1;
    if (this.ammo <= 0) {
      this.weapon = null;
      this.ammo = 0;
      this.rig.setMountedWeapon?.(null, false);
    }
    return true;
  }

  applyBoost(duration: number, dirX?: number, dirZ?: number): void {
    this.boostTimer = Math.max(this.boostTimer, duration);
    const fx = dirX ?? Math.sin(this.yaw);
    const fz = dirZ ?? Math.cos(this.yaw);
    const boostSpd = this.isBot ? KART_CONSTANTS.boostSpeed * 0.9 : KART_CONSTANTS.boostSpeed;
    this.vx = fx * boostSpd;
    this.vz = fz * boostSpd;
    this.speed = boostSpd;
    this.squash = 0.85;
  }

  stepPhysics(dt: number, input: KartInput, arena: ArenaDef): {
    justBoosted: boolean;
    justHitWall: boolean;
    justLanded: boolean;
    driftSparks: boolean;
    iceSpray: boolean;
    fellIntoVoid: boolean;
  } {
    let justBoosted = false;
    let justHitWall = false;
    let justLanded = false;
    let driftSparks = false;
    let iceSpray = false;
    let fellIntoVoid = false;

    if (this.weaponCooldown > 0) this.weaponCooldown -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.boostTimer > 0) this.boostTimer -= dt;
    if (this.boostCooldown > 0) this.boostCooldown -= dt;

    if (this.starLeft > 0) {
      this.starLeft = Math.max(0, this.starLeft - dt);
      if (this.weapon === 'star') this.weaponTimeLeft = this.starLeft;
      if (this.starLeft === 0 && this.weapon === 'star') this.weapon = null;
    }
    if (this.spikyLeft > 0) {
      this.spikyLeft = Math.max(0, this.spikyLeft - dt);
      if (this.weapon === 'spiky') this.weaponTimeLeft = this.spikyLeft;
      if (this.spikyLeft === 0 && this.weapon === 'spiky') this.weapon = null;
    }

    if (!this.alive) {
      this.respawnTimer -= dt;
      return { justBoosted, justHitWall, justLanded, driftSparks, iceSpray, fellIntoVoid };
    }

    const targetSteer = Math.max(-1, Math.min(1, input.steer));
    this.steer += (targetSteer - this.steer) * Math.min(1, dt * 10);

    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let forwardVel = this.vx * fwdX + this.vz * fwdZ;
    let sideVel = this.vx * rightX + this.vz * rightZ;

    // Drifting state (forward only; ice makes drifting wilder!)
    const canDrift = this.grounded && input.drift && forwardVel > 8.5;
    if (canDrift) {
      if (this.driftDir === 0 && Math.abs(targetSteer) > 0.15) {
        this.driftDir = Math.sign(targetSteer);
        this.driftTimer = 0;
        this.driftLevel = 0;
      }
      if (this.driftDir !== 0) {
        this.driftTimer += dt;
        driftSparks = true;
        if (this.driftTimer >= 1.2) this.driftLevel = 2;
        else if (this.driftTimer >= 0.48) this.driftLevel = 1;
      }
    } else if (this.driftDir !== 0) {
      if (this.driftLevel > 0) {
        this.boostTimer = Math.max(this.boostTimer, this.driftLevel === 2 ? 0.9 : 0.56);
        forwardVel = Math.max(forwardVel, this.driftLevel === 2 ? 35 : 32);
        this.squash = 0.85;
        justBoosted = true;
      }
      this.driftDir = 0;
      this.driftTimer = 0;
      this.driftLevel = 0;
    }

    const speedFactor = Math.min(1, Math.abs(forwardVel) / 8.5);
    const revSign = forwardVel < -1.5 ? -1 : 1;
    let turnInput = -this.steer * revSign;
    let turnMult = 1;
    if (this.driftDir !== 0) {
      turnInput = -this.driftDir * (0.72 + Math.max(-0.4, Math.min(0.6, this.steer * this.driftDir * 0.6)));
      turnMult = KART_CONSTANTS.driftTurnMult;
    }
    this.yaw += turnInput * KART_CONSTANTS.turnSpeed * turnMult * speedFactor * dt;

    const maxFwd =
      KART_CONSTANTS.topSpeed *
      (this.isBot ? this.botThrottleCap : 1) *
      (this.starLeft > 0 ? KART_CONSTANTS.starSpeedMult : 1) *
      (this.boostTimer > 0 ? 1.3 : 1);

    const effectiveThrottle = this.isBot ? input.throttle * this.botThrottleCap : input.throttle;
    if (effectiveThrottle > 0.04) {
      // Progressive torque curve: gentle launch -> punchy mid-range -> smooth top-end climb
      const u = Math.max(0, Math.min(1, forwardVel / Math.max(1, maxFwd)));
      const torqueMult = u < 0.35 ? 0.65 + u * 0.95 : u < 0.8 ? 1.0 : 0.56;
      forwardVel += KART_CONSTANTS.accel * torqueMult * effectiveThrottle * (this.boostTimer > 0 ? 1.45 : 1) * dt;
    } else if (effectiveThrottle < -0.04) {
      if (forwardVel > 1.5) forwardVel -= KART_CONSTANTS.brakeDecel * dt;
      else forwardVel += KART_CONSTANTS.accel * 0.68 * effectiveThrottle * dt;
    } else {
      const decel = (this.onIce ? KART_CONSTANTS.friction * 0.35 : KART_CONSTANTS.friction) * dt;
      if (Math.abs(forwardVel) <= decel) forwardVel = 0;
      else forwardVel -= Math.sign(forwardVel) * decel;
    }

    if (forwardVel > maxFwd) forwardVel -= Math.min(forwardVel - maxFwd, 26 * dt);
    if (forwardVel < -KART_CONSTANTS.reverseSpeed) forwardVel = -KART_CONSTANTS.reverseSpeed;

    // Lateral grip (slippery frozen ice in Snowpark!)
    const grip = this.onIce ? 2.4 : this.driftDir !== 0 ? 3.1 : 10.5;
    sideVel -= sideVel * Math.min(1, grip * dt);
    if (this.onIce && Math.abs(sideVel) > 2.2 && this.grounded) {
      iceSpray = true;
    }

    const nfx = Math.sin(this.yaw);
    const nfz = Math.cos(this.yaw);
    const nrx = Math.cos(this.yaw);
    const nrz = -Math.sin(this.yaw);
    this.vx = nfx * forwardVel + nrx * sideVel;
    this.vz = nfz * forwardVel + nrz * sideVel;
    this.speed = forwardVel;

    // Sub-stepped anti-tunneling horizontal movement & collision
    const prevY = this.y;
    const res = resolveMovedPosition(
      arena,
      this.x,
      this.y,
      this.z,
      KART_CONSTANTS.radius,
      this.vx,
      this.vz,
      dt,
      0.32
    );
    this.x = res.x;
    this.z = res.z;
    this.vx = res.vx;
    this.vz = res.vz;
    justHitWall = res.hitWall;

    // Ground height, ramp pitch slope, ice detection & open-void falling
    const gInfo = sampleGround(arena, this.x, this.z, prevY);
    this.onIce = gInfo.onIce;
    const wasGrounded = this.grounded;

    if (!gInfo.hasFloor) {
      this.grounded = false;
      this.vy -= KART_CONSTANTS.gravity * dt;
      this.y += this.vy * dt;
      this.targetSlopePitch = 0.25;
      if (this.y < -11.5) {
        fellIntoVoid = true;
      }
    } else if (this.y > gInfo.y + 0.1 || this.vy > 0.25) {
      this.vy -= KART_CONSTANTS.gravity * dt;
      this.y += this.vy * dt;
      this.targetSlopePitch = -Math.max(-0.34, Math.min(0.34, this.vy * 0.025));
      if (this.y <= gInfo.y) {
        if (!wasGrounded && this.vy < -7.5) {
          this.squash = 0.78;
          justLanded = true;
        }
        this.y = gInfo.y;
        this.vy = 0;
        this.grounded = true;
      } else {
        this.grounded = false;
      }
    } else {
      const forwardSlopeNow = gInfo.slopeX * nfx + gInfo.slopeZ * nfz;
      if (gInfo.y < prevY - 0.45 && Math.hypot(this.vx, this.vz) > 13 && forwardSlopeNow >= -0.02) {
        this.vy = Math.min(11.5, Math.hypot(this.vx, this.vz) * 0.25);
        this.grounded = false;
      } else {
        this.y = gInfo.y;
        this.vy = 0;
        this.grounded = true;
        this.targetSlopePitch = -Math.atan(forwardSlopeNow);
      }
    }

    // Boost pads (gently align heading instead of hard snapping sideways)
    const pad = findBoostPad(arena, this.x, this.y, this.z);
    if (pad && this.boostCooldown <= 0 && this.grounded) {
      this.applyBoost(0.75, pad.dirX, pad.dirZ);
      const targetPadYaw = Math.atan2(pad.dirX, pad.dirZ);
      let dYaw = targetPadYaw - this.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.yaw += dYaw * 0.5;
      this.boostCooldown = 0.75;
      justBoosted = true;
    }

    if (Math.abs(input.throttle) > 0.35 && Math.hypot(this.vx, this.vz) < 2.2) {
      this.stuckTimer += dt;
    } else {
      this.stuckTimer = 0;
    }

    return { justBoosted, justHitWall, justLanded, driftSparks, iceSpray, fellIntoVoid };
  }

  applyRemoteInterpolation(dt: number): void {
    const dist = Math.hypot(this.targetX - this.x, this.targetZ - this.z);
    if (dist > 18) {
      // Snap immediately on respawn / teleport instead of sliding across the map
      this.x = this.targetX;
      this.y = this.targetY;
      this.z = this.targetZ;
      this.yaw = this.targetYaw;
      return;
    }
    const t = Math.min(1, dt * 13);
    this.x += (this.targetX - this.x) * t;
    this.y += (this.targetY - this.y) * t;
    this.z += (this.targetZ - this.z) * t;
    let dyaw = this.targetYaw - this.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    this.yaw += dyaw * t;
    this.speed = Math.hypot(this.vx, this.vz);
  }

  syncMesh(dt: number): void {
    this.rig.root.visible = this.alive;
    if (!this.alive) return;

    this.idlePhase += dt * 11;
    this.rig.root.position.set(this.x, this.y, this.z);
    this.rig.root.rotation.y = this.yaw;

    // Squash-and-stretch spring
    const springF = (1 - this.squash) * 185;
    this.squashVel = (this.squashVel + springF * dt) * Math.max(0, 1 - 12 * dt);
    this.squash = Math.max(0.68, Math.min(1.22, this.squash + this.squashVel * dt));

    // Smooth ramp pitch + engine idle rumble + corner body roll
    this.slopePitch += (this.targetSlopePitch - this.slopePitch) * Math.min(1, dt * 11);
    const idleBounce = this.grounded ? Math.sin(this.idlePhase) * (Math.abs(this.speed) < 1 ? 0.015 : 0.025) : 0;
    const slipAngle = this.driftDir !== 0 ? -this.driftDir * 0.24 : 0;

    this.rig.body.position.y = idleBounce;
    this.rig.body.rotation.y = slipAngle;
    this.rig.body.rotation.z = this.steer * 0.075 * Math.min(1, Math.abs(this.speed) / 18);
    this.rig.body.rotation.x = this.slopePitch + (this.boostTimer > 0 ? -0.06 : 0);
    this.rig.body.scale.set(1 / Math.sqrt(this.squash), this.squash, 1 / Math.sqrt(this.squash));

    // Articulated steering wheel & driver head leaning into turn!
    this.rig.steeringWheel.rotation.z = -this.steer * 0.65;
    this.rig.driverHead.rotation.y = -this.steer * 0.34;
    this.rig.driverHead.rotation.z = -this.steer * 0.14;

    // Wheels (supports both imported Kenney GLB wheel nodes & procedural fallback!)
    for (const p of this.rig.frontPivots) p.rotation.y = -this.steer * 0.44;
    for (const fw of this.rig.importedFrontWheels) fw.rotation.y = -this.steer * 0.42;
    this.wheelSpin += this.speed * dt * 1.4;
    for (const w of this.rig.wheels) w.rotation.x = this.wheelSpin;
    for (const iw of this.rig.importedAllWheels) iw.rotation.x = this.wheelSpin;

    // Propeller hat
    if (this.rig.propeller) this.rig.propeller.rotation.y += dt * (4 + Math.abs(this.speed) * 0.45);

    // Carried flag ripple & king crown hover
    this.rig.setCarriedFlag(this.carryingFlag);
    if (this.carryingFlag) {
      this.rig.carriedFlagCloth.rotation.y = Math.sin(this.idlePhase * 0.85) * 0.24;
    }
    this.rig.kingCrownGroup.visible = this.hasCrown;
    if (this.hasCrown) {
      this.rig.kingCrownGroup.rotation.y += dt * 2.2;
    }

    // Star / Spawn Shield bubble (NEVER hides kart mesh!)
    this.rig.body.visible = true;
    if (this.starLeft > 0) {
      this.rig.starAura.visible = true;
      this.spinAngle += dt * 5;
      const mat = this.rig.starAura.material as THREE.MeshPhysicalMaterial;
      mat.color.setHSL((this.spinAngle * 0.35) % 1, 0.85, 0.62);
      mat.opacity = 0.32;
    } else if (this.invulnTimer > 0) {
      this.rig.starAura.visible = true;
      const mat = this.rig.starAura.material as THREE.MeshPhysicalMaterial;
      mat.color.setHex(0xffffff);
      mat.opacity = 0.2 + Math.sin(this.invulnTimer * 18) * 0.08;
    } else {
      this.rig.starAura.visible = false;
    }

    this.rig.spikyGroup.visible = this.spikyLeft > 0;
    if (this.spikyLeft > 0) this.rig.spikyGroup.rotation.y += dt * 4.4;

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    }
    if (this.rig.muzzleFlash) {
      this.rig.muzzleFlash.visible = this.muzzleFlashTimer > 0;
    }
    this.rig.setMountedWeapon?.(this.weapon, this.starLeft > 0 || this.spikyLeft > 0);
  }

  toSyncState(): KartSyncState {
    return {
      id: this.id,
      name: this.name,
      isBot: this.isBot,
      team: this.team,
      cosmetics: this.cosmetics,
      x: this.x,
      y: this.y,
      z: this.z,
      vx: this.vx,
      vy: this.vy,
      vz: this.vz,
      yaw: this.yaw,
      steer: this.steer,
      driftDir: this.driftDir,
      driftLevel: this.driftLevel,
      hp: this.hp,
      alive: this.alive,
      weapon: this.weapon,
      starLeft: this.starLeft,
      spikyLeft: this.spikyLeft,
      invulnLeft: this.invulnTimer,
      smashes: this.smashes,
      deaths: this.deaths,
      modeScore: this.modeScore,
      carryingFlag: this.carryingFlag,
      hasCrown: this.hasCrown,
      gems: this.gems,
    };
  }

  applySyncState(s: KartSyncState, preserveAuthoritativeMeta = false): void {
    this.targetX = s.x;
    this.targetY = s.y;
    this.targetZ = s.z;
    this.vx = s.vx;
    this.vy = s.vy;
    this.vz = s.vz;
    this.targetYaw = s.yaw;
    this.steer = s.steer;
    this.driftDir = s.driftDir;
    this.driftLevel = s.driftLevel;
    this.hp = s.hp;
    this.alive = s.alive;
    this.weapon = s.weapon;
    this.starLeft = s.starLeft;
    this.spikyLeft = s.spikyLeft;
    this.invulnTimer = s.invulnLeft;
    if (!preserveAuthoritativeMeta) {
      this.team = s.team;
      this.smashes = s.smashes;
      this.deaths = s.deaths;
      this.modeScore = s.modeScore;
      this.carryingFlag = s.carryingFlag;
      this.hasCrown = s.hasCrown;
      this.gems = s.gems;
      this.rig.setTeamRing(s.team);
    }
    this.rig.setHpBar(s.hp / KART_CONSTANTS.maxHp);
  }
}

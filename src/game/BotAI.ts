import { WEAPONS } from '../data/weapons.ts';
import type { ArenaDef, Vec3 } from '../types.ts';
import type { KartEntity, KartInput } from './KartEntity.ts';
import { isInsideFloorRects, pointHitsSolid } from './Physics.ts';

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

export class BotAI {
  private reverseTimer = 0;
  private strafeBias = 1;
  private changeTimer = 2;
  private lockTimer = 0;
  private lastSteer = 0;

  computeInput(
    dt: number,
    bot: KartEntity,
    allKarts: KartEntity[],
    availableBoxes: Vec3[],
    arena: ArenaDef,
    objectiveTarget?: Vec3 | null
  ): KartInput {
    this.changeTimer -= dt;
    if (this.changeTimer <= 0) {
      this.changeTimer = 2.0 + Math.random() * 2.4;
      this.strafeBias = Math.random() < 0.5 ? -1 : 1;
    }

    if (bot.stuckTimer > 0.7 && this.reverseTimer <= 0) {
      this.reverseTimer = 0.65;
      bot.stuckTimer = 0;
    }
    if (this.reverseTimer > 0) {
      this.reverseTimer -= dt;
      return { throttle: -0.9, steer: this.strafeBias * 0.85, drift: false, fire: false };
    }

    let nearestEnemy: KartEntity | null = null;
    let nearestEnemyDist = Infinity;
    for (const k of allKarts) {
      if (k.id === bot.id || !k.alive) continue;
      if (bot.team && k.team === bot.team) continue;
      const d = Math.hypot(k.x - bot.x, k.z - bot.z);
      if (d < nearestEnemyDist) {
        nearestEnemyDist = d;
        nearestEnemy = k;
      }
    }

    let nearestBox: Vec3 | null = null;
    let nearestBoxDist = Infinity;
    if (bot.carryingFlag === null) {
      for (const b of availableBoxes) {
        const d = Math.hypot(b.x - bot.x, b.z - bot.z);
        if (d < nearestBoxDist) {
          nearestBoxDist = d;
          nearestBox = b;
        }
      }
    }

    let targetX = 0;
    let targetZ = 0;
    let wantFire = false;

    if (objectiveTarget) {
      targetX = objectiveTarget.x;
      targetZ = objectiveTarget.z;
    } else if (!bot.weapon && nearestBox) {
      targetX = nearestBox.x;
      targetZ = nearestBox.z;
    } else if (nearestEnemy) {
      const lead = bot.weapon === 'mg' ? 0.16 : 0.25;
      targetX = nearestEnemy.x + nearestEnemy.vx * lead;
      targetZ = nearestEnemy.z + nearestEnemy.vz * lead;
    } else if (nearestBox) {
      targetX = nearestBox.x;
      targetZ = nearestBox.z;
    }

    // Fire or activate buff/orbit powers opportunistically!
    if (bot.carryingFlag === null && bot.weapon && nearestEnemy) {
      const def = WEAPONS[bot.weapon];
      if (bot.weaponArmed && (def.kind === 'buff' || def.kind === 'orbit')) {
        if (nearestEnemyDist < 34) wantFire = true;
      } else {
        const ang = Math.abs(normalizeAngle(Math.atan2(nearestEnemy.x - bot.x, nearestEnemy.z - bot.z) - bot.yaw));
        const inSight =
          (def.kind === 'mine' && nearestEnemyDist < 18) ||
          (def.kind === 'lob' && nearestEnemyDist < 40 && ang < 0.34) ||
          (def.kind === 'straight' && nearestEnemyDist < 50 && ang < 0.24);

        if (inSight) {
          this.lockTimer += dt;
          if (this.lockTimer >= 0.65 && bot.weaponCooldown <= 0) {
            wantFire = def.kind === 'mine' ? Math.random() < 0.06 : true;
          }
        } else {
          this.lockTimer = 0;
        }
      }
    } else {
      this.lockTimer = 0;
    }

    const desiredYaw = Math.atan2(targetX - bot.x, targetZ - bot.z);
    const diff = normalizeAngle(desiredYaw - bot.yaw);

    // Obstacle + Sky-Arena void-gap feelers (ignore drivable platforms so bots climb ramps!)
    const ahead = arena.openVoid ? 6.5 : 8.5;
    const checkDanger = (yawOffset: number) => {
      const px = bot.x + Math.sin(bot.yaw + yawOffset) * ahead;
      const pz = bot.z + Math.cos(bot.yaw + yawOffset) * ahead;
      if (pointHitsSolid(arena, px, bot.y + 0.8, pz, 1.4, true)) return true;
      if (arena.openVoid && !isInsideFloorRects(arena, px, pz)) return true;
      return false;
    };

    const cDanger = checkDanger(0);
    const lDanger = checkDanger(arena.openVoid ? 0.38 : 0.58);
    const rDanger = checkDanger(arena.openVoid ? -0.38 : -0.58);

    let desiredSteer = -diff * 1.25;
    if (cDanger || lDanger || rDanger) {
      if (lDanger && !rDanger) desiredSteer = 0.9;
      else if (rDanger && !lDanger) desiredSteer = -0.9;
      else desiredSteer = this.strafeBias * 0.9;
    }
    desiredSteer = Math.max(-1, Math.min(1, desiredSteer));
    this.lastSteer += (desiredSteer - this.lastSteer) * Math.min(1, dt * 6.5);

    const sharpTurn = Math.abs(diff) > 0.72;
    const throttle = cDanger && lDanger && rDanger ? -0.4 : sharpTurn ? 0.56 : 0.82;
    const drift = Math.abs(diff) > 1.15 && bot.speed > 17 && !cDanger && !arena.openVoid;

    return { throttle, steer: this.lastSteer, drift, fire: wantFire };
  }
}

import type { ArenaDef, BoostPadDef, RampDef } from '../types.ts';

export interface GroundInfo {
  y: number;
  slopeX: number;
  slopeZ: number;
  onIce: boolean;
  hasFloor: boolean;
}

function sampleRamp(r: RampDef, x: number, z: number): { y: number; slopeX: number; slopeZ: number } | null {
  const minX = r.x - r.w / 2;
  const maxX = r.x + r.w / 2;
  const minZ = r.z - r.d / 2;
  const maxZ = r.z + r.d / 2;
  if (x < minX || x > maxX || z < minZ || z > maxZ) return null;

  const dh = r.highY - r.lowY;
  let t = 0;
  let slopeX = 0;
  let slopeZ = 0;
  if (r.dir === 'e') {
    t = (x - minX) / r.w;
    slopeX = dh / r.w;
  } else if (r.dir === 'w') {
    t = (maxX - x) / r.w;
    slopeX = -dh / r.w;
  } else if (r.dir === 's') {
    t = (z - minZ) / r.d;
    slopeZ = dh / r.d;
  } else {
    t = (maxZ - z) / r.d;
    slopeZ = -dh / r.d;
  }

  t = Math.max(0, Math.min(1, t));
  return { y: r.lowY + dh * t, slopeX, slopeZ };
}

export function isInsideFloorRects(arena: ArenaDef, x: number, z: number): boolean {
  if (!arena.floorRects || arena.floorRects.length === 0) return true;
  for (const r of arena.floorRects) {
    if (Math.abs(x - r.x) <= r.w / 2 && Math.abs(z - r.z) <= r.d / 2) {
      return true;
    }
  }
  return false;
}

export function sampleGround(arena: ArenaDef, x: number, z: number, currentY: number): GroundInfo {
  // Only snap onto base floor if kart hasn't already fallen below the floating island deck
  const baseFloor = isInsideFloorRects(arena, x, z) && (!arena.openVoid || currentY >= -1.2);
  let bestY = baseFloor ? 0 : -120;
  let slopeX = 0;
  let slopeZ = 0;
  let hasFloor = baseFloor;

  for (const r of arena.ramps) {
    const sr = sampleRamp(r, x, z);
    if (sr !== null && sr.y <= currentY + 1.85 && sr.y > bestY) {
      bestY = sr.y;
      slopeX = sr.slopeX;
      slopeZ = sr.slopeZ;
      hasFloor = true;
    }
  }

  for (const b of arena.boxes) {
    if (!b.drivable) continue;
    const minX = b.x - b.w / 2;
    const maxX = b.x + b.w / 2;
    const minZ = b.z - b.d / 2;
    const maxZ = b.z + b.d / 2;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) {
      if (b.h <= currentY + 1.45 && b.h > bestY) {
        bestY = b.h;
        slopeX = 0;
        slopeZ = 0;
        hasFloor = true;
      }
    }
  }

  let onIce = false;
  if (hasFloor && bestY < 0.6 && arena.iceZones) {
    for (const iz of arena.iceZones) {
      if (Math.hypot(x - iz.x, z - iz.z) <= iz.radius) {
        onIce = true;
        break;
      }
    }
  }

  return { y: bestY, slopeX, slopeZ, onIce, hasFloor };
}

export function getGroundHeight(arena: ArenaDef, x: number, z: number, currentY: number): number {
  return sampleGround(arena, x, z, currentY).y;
}

export interface WallResolveResult {
  x: number;
  z: number;
  vx: number;
  vz: number;
  hitWall: boolean;
}

export function resolveArenaCollisions(
  arena: ArenaDef,
  x: number,
  y: number,
  z: number,
  radius: number,
  vx: number,
  vz: number,
  bounce = 0.28
): WallResolveResult {
  let hitWall = false;

  if (!arena.openVoid) {
    const maxW = arena.halfW - radius;
    const maxD = arena.halfD - radius;
    if (x < -maxW) {
      x = -maxW;
      if (vx < 0) vx = -vx * bounce;
      hitWall = true;
    } else if (x > maxW) {
      x = maxW;
      if (vx > 0) vx = -vx * bounce;
      hitWall = true;
    }
    if (z < -maxD) {
      z = -maxD;
      if (vz < 0) vz = -vz * bounce;
      hitWall = true;
    } else if (z > maxD) {
      z = maxD;
      if (vz > 0) vz = -vz * bounce;
      hitWall = true;
    }
  } else {
    // Hard safety edge well past the floating islands
    const maxEdgeW = arena.halfW + 18;
    const maxEdgeD = arena.halfD + 18;
    x = Math.max(-maxEdgeW, Math.min(maxEdgeW, x));
    z = Math.max(-maxEdgeD, Math.min(maxEdgeD, z));
  }

  for (const b of arena.boxes) {
    if (b.drivable && y >= b.h - 1.45) continue;
    if (y >= b.h - 0.15) continue;

    const minX = b.x - b.w / 2;
    const maxX = b.x + b.w / 2;
    const minZ = b.z - b.d / 2;
    const maxZ = b.z + b.d / 2;

    const closestX = Math.max(minX, Math.min(x, maxX));
    const closestZ = Math.max(minZ, Math.min(z, maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      hitWall = true;
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const push = radius - dist;
        x += nx * push;
        z += nz * push;
        const vn = vx * nx + vz * nz;
        if (vn < 0) {
          vx -= (1 + bounce) * vn * nx;
          vz -= (1 + bounce) * vn * nz;
        }
      } else {
        const penLeft = Math.abs(x - minX);
        const penRight = Math.abs(maxX - x);
        const penTop = Math.abs(z - minZ);
        const penBottom = Math.abs(maxZ - z);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) {
          x = minX - radius;
          if (vx > 0) vx = -vx * bounce;
        } else if (minPen === penRight) {
          x = maxX + radius;
          if (vx < 0) vx = -vx * bounce;
        } else if (minPen === penTop) {
          z = minZ - radius;
          if (vz > 0) vz = -vz * bounce;
        } else {
          z = maxZ + radius;
          if (vz < 0) vz = -vz * bounce;
        }
      }
    }
  }

  // Side-wall collision on ramps so karts cannot drive sideways through wooden side rails
  for (const r of arena.ramps) {
    const minX = r.x - r.w / 2;
    const maxX = r.x + r.w / 2;
    const minZ = r.z - r.d / 2;
    const maxZ = r.z + r.d / 2;
    const sr = sampleRamp(r, x, z);
    if (sr && y < sr.y - 1.35) {
      // Approaching from underneath or outside ramp side rail
      if (r.dir === 'e' || r.dir === 'w') {
        if (Math.abs(z - minZ) < Math.abs(maxZ - z)) {
          z = minZ - radius;
          if (vz > 0) vz = -vz * bounce;
        } else {
          z = maxZ + radius;
          if (vz < 0) vz = -vz * bounce;
        }
      } else {
        if (Math.abs(x - minX) < Math.abs(maxX - x)) {
          x = minX - radius;
          if (vx > 0) vx = -vx * bounce;
        } else {
          x = maxX + radius;
          if (vx < 0) vx = -vx * bounce;
        }
      }
      hitWall = true;
    }
  }

  return { x, z, vx, vz, hitWall };
}

export function resolveMovedPosition(
  arena: ArenaDef,
  x: number,
  y: number,
  z: number,
  radius: number,
  vx: number,
  vz: number,
  dt: number,
  bounce = 0.28
): WallResolveResult {
  const spd = Math.hypot(vx, vz);
  const steps = spd * dt > 0.65 ? 2 : 1;
  const sdt = dt / steps;
  let cx = x;
  let cz = z;
  let cvx = vx;
  let cvz = vz;
  let hitAny = false;
  for (let i = 0; i < steps; i++) {
    const res = resolveArenaCollisions(arena, cx + cvx * sdt, y, cz + cvz * sdt, radius, cvx, cvz, bounce);
    cx = res.x;
    cz = res.z;
    cvx = res.vx;
    cvz = res.vz;
    if (res.hitWall) hitAny = true;
  }
  return { x: cx, z: cz, vx: cvx, vz: cvz, hitWall: hitAny };
}

export function pointHitsSolid(
  arena: ArenaDef,
  x: number,
  y: number,
  z: number,
  radius = 0.4,
  ignoreDrivable = false
): boolean {
  if (!arena.openVoid && (Math.abs(x) > arena.halfW - radius || Math.abs(z) > arena.halfD - radius)) {
    return true;
  }
  for (const b of arena.boxes) {
    if (ignoreDrivable && b.drivable) continue;
    if (y > b.h + radius) continue;
    const minX = b.x - b.w / 2 - radius;
    const maxX = b.x + b.w / 2 + radius;
    const minZ = b.z - b.d / 2 - radius;
    const maxZ = b.z + b.d / 2 + radius;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) return true;
  }
  return false;
}

export function findBoostPad(arena: ArenaDef, x: number, y: number, z: number): BoostPadDef | null {
  for (const pad of arena.boostPads) {
    if (Math.abs(y - pad.y) > 1.25) continue;
    if (Math.abs(x - pad.x) <= pad.w / 2 + 0.9 && Math.abs(z - pad.z) <= pad.d / 2 + 0.9) {
      return pad;
    }
  }
  return null;
}

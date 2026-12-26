import * as THREE from 'three';
import type { ArenaDef, GameMode, ModeSyncPayload, TeamId, Vec3 } from '../types.ts';
import type { AudioManager } from './AudioManager.ts';
import type { KartEntity } from './KartEntity.ts';
import { buildFlagStand, buildGemMesh, buildKingCrown } from './MeshFactory.ts';
import { resolveArenaCollisions, sampleGround } from './Physics.ts';

interface FlagState {
  team: TeamId;
  base: Vec3;
  x: number;
  y: number;
  z: number;
  carrierId: string | null;
  atBase: boolean;
  mesh: THREE.Group;
  cloth: THREE.Mesh;
}

interface GemEntity {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: number;
  active: boolean;
  isDropped: boolean;
  mesh: THREE.Mesh;
  respawnTimer: number;
}

const GEM_COLORS = [0x36a3f7, 0xf05288, 0x43c94e, 0xf5be26];

export class ModeManager {
  readonly mode: GameMode;
  private scene: THREE.Scene;
  private arena: ArenaDef;
  private audio: AudioManager;

  redScore = 0;
  blueScore = 0;
  private redFlag: FlagState | null = null;
  private blueFlag: FlagState | null = null;

  private crownMesh: THREE.Group | null = null;
  private crownPos: Vec3 = { x: 0, y: 0, z: 0 };
  private crownHolderId: string | null = null;
  private crownScoreTick = 0;

  private gems: GemEntity[] = [];
  private gemSeq = 1;

  onModeBanner?: (title: string, sub: string) => void;
  onEarlyWin?: () => void;

  constructor(scene: THREE.Scene, arena: ArenaDef, mode: GameMode, audio: AudioManager) {
    this.scene = scene;
    this.arena = arena;
    this.mode = mode;
    this.audio = audio;

    if (mode === 'ctf') this.setupCtf();
    else if (mode === 'hat') this.setupHat();
    else if (mode === 'gems') this.setupGems();
  }

  private setupCtf(): void {
    const r = this.arena.ctfBases.red;
    const b = this.arena.ctfBases.blue;
    const rf = buildFlagStand('red');
    rf.group.position.set(r.x, r.y, r.z);
    this.scene.add(rf.group);
    this.redFlag = {
      team: 'red',
      base: { ...r },
      x: r.x,
      y: r.y,
      z: r.z,
      carrierId: null,
      atBase: true,
      mesh: rf.group,
      cloth: rf.flagCloth,
    };

    const bf = buildFlagStand('blue');
    bf.group.position.set(b.x, b.y, b.z);
    this.scene.add(bf.group);
    this.blueFlag = {
      team: 'blue',
      base: { ...b },
      x: b.x,
      y: b.y,
      z: b.z,
      carrierId: null,
      atBase: true,
      mesh: bf.group,
      cloth: bf.flagCloth,
    };
  }

  private setupHat(): void {
    const cy = Math.max(0, sampleGround(this.arena, 0, 0, 12).y);
    this.crownPos = { x: 0, y: cy + 1.8, z: 0 };
    this.crownMesh = buildKingCrown();
    this.crownMesh.position.set(0, cy + 1.8, 0);
    this.scene.add(this.crownMesh);
  }

  private setupGems(): void {
    const total = Math.min(12, Math.max(8, this.arena.lootSpawns.length));
    for (let i = 0; i < total; i++) {
      const sp = this.arena.lootSpawns[i % this.arena.lootSpawns.length];
      const col = GEM_COLORS[i % GEM_COLORS.length];
      const ox = (i >= this.arena.lootSpawns.length ? 4 : 0) + Math.cos(i * 1.7) * 5;
      const oz = Math.sin(i * 1.7) * 5;
      const gy = Math.max(0, sampleGround(this.arena, sp.x + ox, sp.z + oz, sp.y + 4).y);
      const mesh = buildGemMesh(col);
      mesh.position.set(sp.x + ox, gy + 1.35, sp.z + oz);
      this.scene.add(mesh);
      this.gems.push({
        id: this.gemSeq++,
        x: sp.x + ox,
        y: gy + 1.35,
        z: sp.z + oz,
        vx: 0,
        vy: 0,
        vz: 0,
        color: col,
        active: true,
        isDropped: false,
        mesh,
        respawnTimer: 0,
      });
    }
  }

  onKartSmashed(victim: KartEntity): void {
    if (this.mode === 'ctf' && victim.carryingFlag) {
      const dropped = victim.carryingFlag === 'red' ? this.redFlag : this.blueFlag;
      if (dropped) {
        dropped.carrierId = null;
        const g = sampleGround(this.arena, victim.x, victim.z, Math.max(0, victim.y) + 3);
        if (!g.hasFloor) {
          dropped.atBase = true;
          dropped.x = dropped.base.x;
          dropped.y = dropped.base.y;
          dropped.z = dropped.base.z;
          this.onModeBanner?.(`${dropped.team.toUpperCase()} FLAG RESET!`, 'Returned to base');
        } else {
          dropped.atBase = false;
          dropped.x = victim.x;
          dropped.z = victim.z;
          dropped.y = Math.max(0, g.y);
          this.onModeBanner?.(`${dropped.team.toUpperCase()} FLAG DROPPED!`, 'Grab or return it');
        }
        dropped.cloth.visible = true;
        dropped.mesh.position.set(dropped.x, dropped.y, dropped.z);
      }
      victim.carryingFlag = null;
      victim.rig.setCarriedFlag(null);
    }

    if (this.mode === 'hat' && this.crownHolderId === victim.id) {
      this.crownHolderId = null;
      victim.hasCrown = false;
      const g = sampleGround(this.arena, victim.x, victim.z, Math.max(0, victim.y) + 3);
      if (!g.hasFloor) {
        const cy = Math.max(0, sampleGround(this.arena, 0, 0, 12).y);
        this.crownPos = { x: 0, y: cy + 1.8, z: 0 };
      } else {
        this.crownPos = { x: victim.x, y: Math.max(0, g.y) + 1.8, z: victim.z };
      }
      if (this.crownMesh) {
        this.crownMesh.visible = true;
        this.crownMesh.position.set(this.crownPos.x, this.crownPos.y, this.crownPos.z);
      }
      this.onModeBanner?.('CROWN DROPPED!', 'Claim the golden crown');
    }

    if (this.mode === 'gems' && victim.gems > 0) {
      const dropCount = Math.min(5, Math.max(1, Math.ceil(victim.gems / 2)));
      victim.gems = Math.max(0, victim.gems - dropCount);
      victim.modeScore = victim.gems;
      const gCheck = sampleGround(this.arena, victim.x, victim.z, Math.max(0, victim.y) + 3);
      if (gCheck.hasFloor && this.gems.length < 24) {
        for (let i = 0; i < dropCount; i++) {
          const a = (i / dropCount) * Math.PI * 2;
          const col = GEM_COLORS[i % GEM_COLORS.length];
          const mesh = buildGemMesh(col);
          mesh.position.set(victim.x, Math.max(0, victim.y) + 1.8, victim.z);
          this.scene.add(mesh);
          this.gems.push({
            id: this.gemSeq++,
            x: victim.x,
            y: Math.max(0, victim.y) + 1.8,
            z: victim.z,
            vx: Math.cos(a) * 10,
            vy: 9.5,
            vz: Math.sin(a) * 10,
            color: col,
            active: true,
            isDropped: true,
            mesh,
            respawnTimer: 0,
          });
        }
      }
    }
  }

  getBotObjective(bot: KartEntity, karts: KartEntity[]): Vec3 | null {
    if (this.mode === 'ctf' && bot.team && this.redFlag && this.blueFlag) {
      const myBase = bot.team === 'red' ? this.redFlag.base : this.blueFlag.base;
      const enemyFlag = bot.team === 'red' ? this.blueFlag : this.redFlag;
      const myFlag = bot.team === 'red' ? this.redFlag : this.blueFlag;
      if (bot.carryingFlag) return myBase;
      if (!myFlag.atBase && !myFlag.carrierId) return { x: myFlag.x, y: myFlag.y, z: myFlag.z };
      if (!enemyFlag.carrierId) return { x: enemyFlag.x, y: enemyFlag.y, z: enemyFlag.z };
      return null;
    }

    if (this.mode === 'hat') {
      if (bot.hasCrown) return null; // Keep moving & dodging!
      if (this.crownHolderId) {
        const h = karts.find((k) => k.id === this.crownHolderId && k.alive);
        if (h) return { x: h.x, y: h.y, z: h.z };
      }
      return this.crownPos;
    }

    if (this.mode === 'gems') {
      let best: GemEntity | null = null;
      let bd = Infinity;
      for (const g of this.gems) {
        if (!g.active) continue;
        const d = Math.hypot(g.x - bot.x, g.z - bot.z);
        if (d < bd) {
          bd = d;
          best = g;
        }
      }
      return best ? { x: best.x, y: best.y, z: best.z } : null;
    }

    return null;
  }

  update(dt: number, time: number, karts: KartEntity[], isAuthority: boolean): void {
    if (this.mode === 'ctf' && this.redFlag && this.blueFlag) {
      for (const flag of [this.redFlag, this.blueFlag]) {
        // Recover flag if carrier vanished or died unexpectedly
        if (isAuthority && flag.carrierId) {
          const holder = karts.find((k) => k.id === flag.carrierId && k.alive);
          if (!holder) {
            flag.carrierId = null;
            flag.atBase = true;
            flag.x = flag.base.x;
            flag.y = flag.base.y;
            flag.z = flag.base.z;
          }
        }
        flag.cloth.rotation.y = Math.sin(time * 4 + (flag.team === 'red' ? 0 : 1.5)) * 0.25;
        if (!flag.carrierId) {
          flag.cloth.visible = true;
          flag.mesh.position.set(flag.x, flag.y, flag.z);
        } else {
          flag.cloth.visible = false;
        }
      }

      if (!isAuthority) return;

      for (const k of karts) {
        if (!k.alive || !k.team) continue;
        const enemyFlag = k.team === 'red' ? this.blueFlag : this.redFlag;
        const myFlag = k.team === 'red' ? this.redFlag : this.blueFlag;

        // Pickup enemy flag
        if (!k.carryingFlag && !enemyFlag.carrierId) {
          if (Math.hypot(k.x - enemyFlag.x, k.z - enemyFlag.z) < 4.4 && Math.abs(k.y - enemyFlag.y) < 3.2) {
            enemyFlag.carrierId = k.id;
            enemyFlag.atBase = false;
            k.carryingFlag = enemyFlag.team;
            k.clearWeapon(); // Classic Smash Karts: carrying flag disables weapons!
            k.rig.setCarriedFlag(enemyFlag.team);
            this.audio.playPickup();
            this.onModeBanner?.(`${k.name.toUpperCase()} GRABBED ${enemyFlag.team.toUpperCase()} FLAG!`, 'Return to base · Weapons locked');
          }
        }

        // Return dropped own flag
        if (!myFlag.atBase && !myFlag.carrierId) {
          if (Math.hypot(k.x - myFlag.x, k.z - myFlag.z) < 4.4 && Math.abs(k.y - myFlag.y) < 3.4) {
            myFlag.x = myFlag.base.x;
            myFlag.y = myFlag.base.y;
            myFlag.z = myFlag.base.z;
            myFlag.atBase = true;
            this.audio.playBoost();
            this.onModeBanner?.(`${myFlag.team.toUpperCase()} FLAG RETURNED!`, k.name);
          }
        }

        // Capture!
        if (k.carryingFlag && Math.hypot(k.x - myFlag.base.x, k.z - myFlag.base.z) < 5.0 && Math.abs(k.y - myFlag.base.y) < 3.4) {
          k.carryingFlag = null;
          k.rig.setCarriedFlag(null);
          enemyFlag.carrierId = null;
          enemyFlag.atBase = true;
          enemyFlag.x = enemyFlag.base.x;
          enemyFlag.y = enemyFlag.base.y;
          enemyFlag.z = enemyFlag.base.z;
          if (k.team === 'red') this.redScore += 1;
          else this.blueScore += 1;
          k.modeScore += 1;
          this.audio.playSmash();
          this.onModeBanner?.(`${k.team.toUpperCase()} TEAM SCORED!`, `${this.redScore} - ${this.blueScore}`);
          if (this.redScore >= 3 || this.blueScore >= 3) {
            this.onEarlyWin?.();
          }
        }
      }
    } else if (this.mode === 'hat' && this.crownMesh) {
      if (!this.crownHolderId) {
        this.crownMesh.visible = true;
        this.crownMesh.rotation.y += dt * 2.2;
        this.crownMesh.position.set(this.crownPos.x, this.crownPos.y + Math.sin(time * 3.6) * 0.35, this.crownPos.z);
        if (isAuthority) {
          for (const k of karts) {
            if (!k.alive) continue;
            if (Math.hypot(k.x - this.crownPos.x, k.z - this.crownPos.z) < 3.4 && Math.abs(k.y + 1 - this.crownPos.y) < 3.0) {
              this.crownHolderId = k.id;
              k.hasCrown = true;
              this.crownMesh.visible = false;
              this.audio.playPickup();
              this.onModeBanner?.(`${k.name.toUpperCase()} HAS THE CROWN!`, 'Hold it to earn points');
              break;
            }
          }
        }
      } else {
        this.crownMesh.visible = false;
        const holder = karts.find((k) => k.id === this.crownHolderId && k.alive);
        if (!holder && isAuthority) {
          this.crownHolderId = null;
          this.crownPos = { x: 0, y: Math.max(0, sampleGround(this.arena, 0, 0, 12).y) + 1.8, z: 0 };
        } else if (holder && isAuthority) {
          this.crownScoreTick += dt;
          if (this.crownScoreTick >= 1.0) {
            this.crownScoreTick -= 1.0;
            holder.modeScore += 1;
          }
        }
      }
    } else if (this.mode === 'gems') {
      for (let i = this.gems.length - 1; i >= 0; i--) {
        const g = this.gems[i];
        if (!g.active) {
          g.respawnTimer -= dt;
          if (g.respawnTimer <= 0 && isAuthority) {
            g.active = true;
            g.mesh.visible = true;
          }
          continue;
        }
        if (Math.hypot(g.vx, g.vz) > 0.2 || g.vy !== 0) {
          const res = resolveArenaCollisions(this.arena, g.x + g.vx * dt, g.y, g.z + g.vz * dt, 0.9, g.vx, g.vz, 0.5);
          g.x = res.x;
          g.z = res.z;
          g.vx = res.vx;
          g.vz = res.vz;
          g.vy -= 26 * dt;
          g.y += g.vy * dt;
          const gy = Math.max(0, sampleGround(this.arena, g.x, g.z, g.y).y) + 1.2;
          if (g.y <= gy) {
            g.y = gy;
            g.vy = Math.abs(g.vy) > 3 ? Math.abs(g.vy) * 0.45 : 0;
            g.vx *= 0.65;
            g.vz *= 0.65;
          }
        }
        g.mesh.rotation.y += dt * 2.5;
        g.mesh.position.set(g.x, g.y + Math.sin(time * 3.5 + g.id) * 0.24, g.z);

        if (isAuthority) {
          let picked = false;
          for (const k of karts) {
            if (!k.alive) continue;
            if (Math.hypot(k.x - g.x, k.z - g.z) < 2.9 && Math.abs(k.y + 1 - g.y) < 3.0) {
              k.gems += 1;
              k.modeScore = k.gems;
              if (k.isMe) this.audio.playPickup();
              if (g.isDropped) {
                this.scene.remove(g.mesh);
                g.mesh.geometry.dispose();
                (g.mesh.material as THREE.Material).dispose();
                this.gems.splice(i, 1);
              } else {
                g.active = false;
                g.respawnTimer = 8.0;
                g.mesh.visible = false;
              }
              picked = true;
              break;
            }
          }
          if (picked) continue;
        }
      }
    }
  }

  getCrownHolderName(karts: KartEntity[]): string | null {
    if (!this.crownHolderId) return null;
    return karts.find((k) => k.id === this.crownHolderId)?.name ?? null;
  }

  toSyncPayload(karts: KartEntity[]): ModeSyncPayload {
    return {
      mode: this.mode,
      redScore: this.redScore,
      blueScore: this.blueScore,
      redFlag: this.redFlag
        ? { x: this.redFlag.x, y: this.redFlag.y, z: this.redFlag.z, carrierId: this.redFlag.carrierId, atBase: this.redFlag.atBase }
        : undefined,
      blueFlag: this.blueFlag
        ? { x: this.blueFlag.x, y: this.blueFlag.y, z: this.blueFlag.z, carrierId: this.blueFlag.carrierId, atBase: this.blueFlag.atBase }
        : undefined,
      crown: this.crownMesh
        ? { x: this.crownPos.x, y: this.crownPos.y, z: this.crownPos.z, holderId: this.crownHolderId }
        : undefined,
      gems: this.gems.slice(0, 24).map((g) => ({ id: g.id, x: g.x, y: g.y, z: g.z, color: g.color, active: g.active })),
      playersMeta: karts.map((k) => ({
        id: k.id,
        smashes: k.smashes,
        deaths: k.deaths,
        modeScore: k.modeScore,
        carryingFlag: k.carryingFlag,
        hasCrown: k.hasCrown,
        gems: k.gems,
      })),
    };
  }

  applySyncPayload(p: ModeSyncPayload, karts: KartEntity[]): void {
    this.redScore = p.redScore;
    this.blueScore = p.blueScore;
    if (this.redFlag && p.redFlag) {
      this.redFlag.x = p.redFlag.x;
      this.redFlag.y = p.redFlag.y;
      this.redFlag.z = p.redFlag.z;
      this.redFlag.carrierId = p.redFlag.carrierId;
      this.redFlag.atBase = p.redFlag.atBase;
    }
    if (this.blueFlag && p.blueFlag) {
      this.blueFlag.x = p.blueFlag.x;
      this.blueFlag.y = p.blueFlag.y;
      this.blueFlag.z = p.blueFlag.z;
      this.blueFlag.carrierId = p.blueFlag.carrierId;
      this.blueFlag.atBase = p.blueFlag.atBase;
    }
    if (p.crown) {
      this.crownPos = { x: p.crown.x, y: p.crown.y, z: p.crown.z };
      this.crownHolderId = p.crown.holderId;
    }
    if (p.gems && this.mode === 'gems') {
      const seen = new Set<number>();
      for (const sg of p.gems) {
        seen.add(sg.id);
        const existing = this.gems.find((g) => g.id === sg.id);
        if (existing) {
          existing.x = sg.x;
          existing.y = sg.y;
          existing.z = sg.z;
          existing.active = sg.active;
          existing.mesh.visible = sg.active;
        } else {
          const mesh = buildGemMesh(sg.color);
          mesh.position.set(sg.x, sg.y, sg.z);
          mesh.visible = sg.active;
          this.scene.add(mesh);
          this.gems.push({ ...sg, vx: 0, vy: 0, vz: 0, isDropped: true, mesh, respawnTimer: 0 });
        }
      }
      for (let i = this.gems.length - 1; i >= 0; i--) {
        if (!seen.has(this.gems[i].id)) {
          this.scene.remove(this.gems[i].mesh);
          this.gems[i].mesh.geometry.dispose();
          (this.gems[i].mesh.material as THREE.Material).dispose();
          this.gems.splice(i, 1);
        }
      }
    }
    if (p.playersMeta) {
      for (const meta of p.playersMeta) {
        const k = karts.find((item) => item.id === meta.id);
        if (!k) continue;
        k.smashes = meta.smashes;
        k.deaths = meta.deaths;
        k.modeScore = meta.modeScore;
        k.carryingFlag = meta.carryingFlag;
        if (meta.carryingFlag) k.clearWeapon();
        k.hasCrown = meta.hasCrown;
        k.gems = meta.gems;
      }
    }
  }

  getObjectiveMinimapMarkers(karts: KartEntity[]): Array<{ x: number; z: number; color: string; kind: 'flag' | 'crown' | 'gem' }> {
    const out: Array<{ x: number; z: number; color: string; kind: 'flag' | 'crown' | 'gem' }> = [];
    for (const flag of [this.redFlag, this.blueFlag]) {
      if (!flag) continue;
      if (flag.carrierId) {
        const c = karts.find((k) => k.id === flag.carrierId);
        if (c) out.push({ x: c.x, z: c.z, color: flag.team === 'red' ? '#e54242' : '#2986eb', kind: 'flag' });
      } else {
        out.push({ x: flag.x, z: flag.z, color: flag.team === 'red' ? '#e54242' : '#2986eb', kind: 'flag' });
      }
    }
    if (this.mode === 'hat' && !this.crownHolderId) {
      out.push({ x: this.crownPos.x, z: this.crownPos.z, color: '#f7be26', kind: 'crown' });
    }
    if (this.mode === 'gems') {
      for (const g of this.gems) {
        if (g.active) out.push({ x: g.x, z: g.z, color: '#eb5ca4', kind: 'gem' });
      }
    }
    return out;
  }

  clear(): void {
    const disposeGroup = (g: THREE.Object3D) => {
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          if (!o.userData.sharedGeo) o.geometry?.dispose();
          const m = o.material;
          if (Array.isArray(m)) m.forEach((x) => x.dispose());
          else m.dispose();
        }
      });
      this.scene.remove(g);
    };
    if (this.redFlag) disposeGroup(this.redFlag.mesh);
    if (this.blueFlag) disposeGroup(this.blueFlag.mesh);
    if (this.crownMesh) disposeGroup(this.crownMesh);
    for (const g of this.gems) disposeGroup(g.mesh);
    this.redFlag = null;
    this.blueFlag = null;
    this.crownMesh = null;
    this.gems = [];
  }
}

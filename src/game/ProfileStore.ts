import {
  CHASSIS_LIST,
  DEFAULT_LOADOUT,
  DRIVERS,
  DUPLICATE_COIN_REFUND,
  HATS,
  PAINTS,
  PRIZE_COST,
  WHEELS,
} from '../data/cosmetics.ts';
import type { CosmeticItem, CosmeticLoadout, PlayerProfile } from '../types.ts';

const STORAGE_KEY = 'smash_arena_3d_profile_v1';

export function xpForNextLevel(level: number): number {
  return 100 + (level - 1) * 50;
}

function createDefaultProfile(): PlayerProfile {
  return {
    name: `Racer${Math.floor(100 + Math.random() * 899)}`,
    xp: 0,
    level: 1,
    coins: 220, // Enough for 2 Prize Machine spins right away to test & enjoy
    totalSmashes: 0,
    totalDeaths: 0,
    matchesPlayed: 0,
    wins: 0,
    unlocked: {
      driver: DRIVERS.filter((i) => i.starter).map((i) => i.id),
      hat: HATS.filter((i) => i.starter).map((i) => i.id),
      paint: PAINTS.filter((i) => i.starter).map((i) => i.id),
      wheels: WHEELS.filter((i) => i.starter).map((i) => i.id),
      chassis: CHASSIS_LIST.filter((i) => i.starter).map((i) => i.id),
    },
    equipped: { ...DEFAULT_LOADOUT },
    muted: false,
    touchControls: 'auto',
    mobileControlStyle: 'arrows',
    mobileAutoGas: true,
  };
}

export class ProfileStore {
  private profile: PlayerProfile;

  constructor() {
    this.profile = this.load();
  }

  get(): PlayerProfile {
    return this.profile;
  }

  private load(): PlayerProfile {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultProfile();
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      const base = createDefaultProfile();
      const validChassis = new Set<string>(CHASSIS_LIST.map((c) => c.id));
      const starterChassis = base.unlocked.chassis;
      const mergedChassis = Array.from(
        new Set([...(parsed.unlocked?.chassis ?? []).filter((c) => validChassis.has(c)), ...starterChassis])
      );
      const rawChassis = parsed.equipped?.chassis;
      const equippedChassis =
        rawChassis && validChassis.has(rawChassis) ? rawChassis : base.equipped.chassis;
      return {
        ...base,
        ...parsed,
        unlocked: {
          driver: parsed.unlocked?.driver?.length ? parsed.unlocked.driver : base.unlocked.driver,
          hat: parsed.unlocked?.hat?.length ? parsed.unlocked.hat : base.unlocked.hat,
          paint: parsed.unlocked?.paint?.length ? parsed.unlocked.paint : base.unlocked.paint,
          wheels: parsed.unlocked?.wheels?.length ? parsed.unlocked.wheels : base.unlocked.wheels,
          chassis: mergedChassis,
        },
        equipped: {
          ...base.equipped,
          ...parsed.equipped,
          chassis: equippedChassis,
        },
      };
    } catch {
      return createDefaultProfile();
    }
  }

  save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts
    }
  }

  setName(name: string): void {
    const clean = name.trim().slice(0, 14);
    if (clean.length > 0) {
      this.profile.name = clean;
      this.save();
    }
  }

  setMuted(muted: boolean): void {
    this.profile.muted = muted;
    this.save();
  }

  setTouchControls(mode: 'auto' | 'on' | 'off'): void {
    this.profile.touchControls = mode;
    this.save();
  }

  setMobileControlStyle(style: 'arrows' | 'joystick'): void {
    this.profile.mobileControlStyle = style;
    this.save();
  }

  setMobileAutoGas(on: boolean): void {
    this.profile.mobileAutoGas = on;
    this.save();
  }

  equip<K extends keyof CosmeticLoadout>(slot: K, id: CosmeticLoadout[K]): boolean {
    if (!id) return false;
    const list = this.profile.unlocked[slot] as string[];
    if (!list.includes(id)) return false;
    this.profile.equipped[slot] = id;
    this.save();
    return true;
  }

  isUnlocked<K extends keyof CosmeticLoadout>(slot: K, id: CosmeticLoadout[K]): boolean {
    if (!id) return false;
    return (this.profile.unlocked[slot] as string[]).includes(id);
  }

  recordMatch(rank: number, smashes: number, deaths: number): {
    xpEarned: number;
    coinsEarned: number;
    leveledUp: boolean;
  } {
    const xpEarned = 45 + smashes * 22 + (rank === 1 ? 60 : rank <= 3 ? 30 : 10);
    const coinsEarned = 35 + smashes * 14 + (rank === 1 ? 55 : rank <= 3 ? 25 : 5);

    this.profile.xp += xpEarned;
    this.profile.coins += coinsEarned;
    this.profile.totalSmashes += smashes;
    this.profile.totalDeaths += deaths;
    this.profile.matchesPlayed += 1;
    if (rank === 1) this.profile.wins += 1;

    let leveledUp = false;
    while (this.profile.xp >= xpForNextLevel(this.profile.level)) {
      this.profile.xp -= xpForNextLevel(this.profile.level);
      this.profile.level += 1;
      this.profile.coins += 40;
      leveledUp = true;
    }
    this.save();
    return { xpEarned, coinsEarned, leveledUp };
  }

  spinPrizeMachine(): {
    ok: boolean;
    reason?: string;
    item?: CosmeticItem;
    duplicate?: boolean;
    coinsRefunded?: number;
  } {
    if (this.profile.coins < PRIZE_COST) {
      return { ok: false, reason: `Need ${PRIZE_COST} coins to spin.` };
    }
    this.profile.coins -= PRIZE_COST;

    const lockedPool: CosmeticItem[] = [];
    for (const item of DRIVERS) if (!this.profile.unlocked.driver.includes(item.id)) lockedPool.push(item);
    for (const item of HATS) if (!this.profile.unlocked.hat.includes(item.id)) lockedPool.push(item);
    for (const item of PAINTS) if (!this.profile.unlocked.paint.includes(item.id)) lockedPool.push(item);
    for (const item of WHEELS) if (!this.profile.unlocked.wheels.includes(item.id)) lockedPool.push(item);
    for (const item of CHASSIS_LIST) if (!this.profile.unlocked.chassis.includes(item.id)) lockedPool.push(item);

    if (lockedPool.length === 0) {
      this.profile.coins += DUPLICATE_COIN_REFUND;
      this.save();
      return { ok: true, duplicate: true, coinsRefunded: DUPLICATE_COIN_REFUND };
    }

    const won = lockedPool[Math.floor(Math.random() * lockedPool.length)];
    (this.profile.unlocked[won.slot] as string[]).push(won.id);
    this.save();
    return { ok: true, item: won, duplicate: false };
  }
}

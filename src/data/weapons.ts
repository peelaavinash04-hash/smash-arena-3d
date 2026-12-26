import type { KillCause, WeaponDef, WeaponId } from '../types.ts';

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  rockets: {
    id: 'rockets',
    name: 'Triple Rockets',
    shortName: 'ROCKETS',
    ammo: 3,
    duration: 0,
    cooldown: 0.42,
    color: '#E84A3C',
    accent: '#FFD466',
    kind: 'straight',
    speed: 58,
    damage: 100,
    splashRadius: 5.8,
    weight: 28,
    verb: 'blasted',
    medalName: 'ROCKET SMASH!',
    deathQuip: 'Blasted sky-high by a direct Rocket!',
  },
  mg: {
    id: 'mg',
    name: 'Machine Gun',
    shortName: 'MINIGUN',
    ammo: 18,
    duration: 0,
    cooldown: 0.11,
    color: '#F2B124',
    accent: '#FFF2B8',
    kind: 'straight',
    speed: 82,
    damage: 22,
    splashRadius: 1.9,
    weight: 22,
    verb: 'peppered',
    medalName: 'BULLET STORM!',
    deathQuip: 'Peppered to pieces by the Machine Gun!',
  },
  nuke: {
    id: 'nuke',
    name: 'Mega Nuke',
    shortName: 'NUKE',
    ammo: 1,
    duration: 0,
    cooldown: 0.6,
    color: '#465466',
    accent: '#F2B824',
    kind: 'straight',
    speed: 40,
    damage: 140,
    splashRadius: 14.5,
    weight: 8,
    verb: 'nuked',
    medalName: 'NUKE WIPE!',
    deathQuip: 'Launched into orbit by a Mega Nuke!',
  },
  grenuke: {
    id: 'grenuke',
    name: 'Lob-Grenuke',
    shortName: 'GRENUKE',
    ammo: 2,
    duration: 0,
    cooldown: 0.56,
    color: '#57AD46',
    accent: '#F6E066',
    kind: 'lob',
    speed: 28,
    damage: 100,
    splashRadius: 7.4,
    weight: 16,
    verb: 'lobbed',
    medalName: 'GRENUKE LOB!',
    deathQuip: 'Caught bouncing under a Lob-Grenuke!',
  },
  spiky: {
    id: 'spiky',
    name: 'Spiky-Go-Round',
    shortName: 'SPIKY',
    ammo: 0,
    duration: 9.0,
    cooldown: 0,
    color: '#5A677A',
    accent: '#F05A4A',
    kind: 'orbit',
    speed: 0,
    damage: 100,
    splashRadius: 3.6,
    weight: 12,
    verb: 'shredded',
    medalName: 'SPIKY SHRED!',
    deathQuip: 'Shredded up close by Spiky-Go-Round!',
  },
  star: {
    id: 'star',
    name: 'Star Power',
    shortName: 'STAR',
    ammo: 0,
    duration: 7.5,
    cooldown: 0,
    color: '#F5C228',
    accent: '#FFF7CE',
    kind: 'buff',
    speed: 0,
    damage: 100,
    splashRadius: 2.9,
    weight: 8,
    verb: 'bulldozed',
    medalName: 'STAR BULLDOZER!',
    deathQuip: 'Bulldozed flat by Star Invincibility!',
  },
  mines: {
    id: 'mines',
    name: 'Land Mines',
    shortName: 'MINES',
    ammo: 3,
    duration: 0,
    cooldown: 0.46,
    color: '#D9433E',
    accent: '#3A4352',
    kind: 'mine',
    speed: 0,
    damage: 100,
    splashRadius: 4.8,
    weight: 16,
    verb: 'trapped',
    medalName: 'MINE TRAP!',
    deathQuip: 'Boom! Rolled right over a Land Mine!',
  },
};

export const WEAPON_LIST: WeaponDef[] = Object.values(WEAPONS);

export function rollRandomWeapon(): WeaponId {
  const total = WEAPON_LIST.reduce((sum, w) => sum + w.weight, 0);
  let r = Math.random() * total;
  for (const w of WEAPON_LIST) {
    r -= w.weight;
    if (r <= 0) return w.id;
  }
  return 'rockets';
}

export function getCauseInfo(cause: KillCause): { verb: string; medalName: string; deathQuip: string; label: string } {
  if (cause === 'ringout') {
    return {
      verb: 'knocked off',
      medalName: 'RING OUT!',
      deathQuip: 'Tumbled straight off into the clouds!',
      label: 'Ring Out',
    };
  }
  if (cause === 'ram') {
    return {
      verb: 'rammed',
      medalName: 'BUMPER SMASH!',
      deathQuip: 'Shoved straight off the line!',
      label: 'Bumper',
    };
  }
  const w = WEAPONS[cause];
  return {
    verb: w.verb,
    medalName: w.medalName,
    deathQuip: w.deathQuip,
    label: w.name,
  };
}

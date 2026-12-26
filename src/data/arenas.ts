import type { ArenaDef, ArenaId, GameMode } from '../types.ts';

export const GAME_MODES: Array<{ id: GameMode; name: string; short: string; desc: string }> = [
  { id: 'ffa', name: 'Free-For-All', short: 'FFA', desc: 'Most smashes in 3:00 wins' },
  { id: 'ctf', name: 'Capture the Flag', short: 'CTF', desc: 'Red vs Blue · First to 3 flags' },
  { id: 'hat', name: 'Hat Holder', short: 'HAT', desc: 'Wear the gold crown to score' },
  { id: 'gems', name: 'Gem Collector', short: 'GEMS', desc: 'Collect & hold crystal gems' },
];

export const SUNNY_FORT: ArenaDef = {
  id: 'sunny-fort',
  name: 'Sunny Fort',
  subtitle: 'Large sunlit keep with 4 wide railed ramps',
  halfW: 84,
  halfD: 84,
  wallHeight: 5.8,
  skyTop: '#4DA9F0',
  skyHorizon: '#C0E7FF',
  fogColor: '#C5E8FF',
  theme: 'fort',
  boxes: [
    // Expansive central stone fortress deck (drivable!)
    { id: 'center-deck', x: 0, z: 0, w: 34, d: 34, h: 4.8, color: 0xe6d6bc, kind: 'platform', drivable: true },

    // Four spacious L-shaped terracotta bastions
    { id: 'cover-nw-a', x: -46, z: -38, w: 15, d: 3.8, h: 3.2, color: 0xd8664e, kind: 'wall' },
    { id: 'cover-nw-b', x: -38, z: -46, w: 3.8, d: 15, h: 3.2, color: 0xd8664e, kind: 'wall' },

    { id: 'cover-ne-a', x: 46, z: -38, w: 15, d: 3.8, h: 3.2, color: 0xd8664e, kind: 'wall' },
    { id: 'cover-ne-b', x: 38, z: -46, w: 3.8, d: 15, h: 3.2, color: 0xd8664e, kind: 'wall' },

    { id: 'cover-sw-a', x: -46, z: 38, w: 15, d: 3.8, h: 3.2, color: 0xd8664e, kind: 'wall' },
    { id: 'cover-sw-b', x: -38, z: 46, w: 3.8, d: 15, h: 3.2, color: 0xd8664e, kind: 'wall' },

    { id: 'cover-se-a', x: 46, z: 38, w: 15, d: 3.8, h: 3.2, color: 0xd8664e, kind: 'wall' },
    { id: 'cover-se-b', x: 38, z: 46, w: 3.8, d: 15, h: 3.2, color: 0xd8664e, kind: 'wall' },

    // Corner pillars atop the keep
    { id: 'fort-p1', x: -13.5, z: -13.5, w: 3.6, d: 3.6, h: 7.0, color: 0xd05c44, kind: 'pillar' },
    { id: 'fort-p2', x: 13.5, z: -13.5, w: 3.6, d: 3.6, h: 7.0, color: 0xd05c44, kind: 'pillar' },
    { id: 'fort-p3', x: -13.5, z: 13.5, w: 3.6, d: 3.6, h: 7.0, color: 0xd05c44, kind: 'pillar' },
    { id: 'fort-p4', x: 13.5, z: 13.5, w: 3.6, d: 3.6, h: 7.0, color: 0xd05c44, kind: 'pillar' },

    // Leafy hedges framing outer speedway lanes
    { id: 'hedge-w', x: -64, z: 0, w: 4.2, d: 18, h: 2.6, color: 0x3b9d3b, kind: 'hedge' },
    { id: 'hedge-e', x: 64, z: 0, w: 4.2, d: 18, h: 2.6, color: 0x3b9d3b, kind: 'hedge' },
    { id: 'hedge-n', x: 0, z: -64, w: 18, d: 4.2, h: 2.6, color: 0x3b9d3b, kind: 'hedge' },
    { id: 'hedge-s', x: 0, z: 64, w: 18, d: 4.2, h: 2.6, color: 0x3b9d3b, kind: 'hedge' },
  ],
  ramps: [
    { id: 'ramp-s', x: 0, z: 25, w: 14, d: 16, dir: 'n', lowY: 0, highY: 4.8, color: 0xc27c38 },
    { id: 'ramp-n', x: 0, z: -25, w: 14, d: 16, dir: 's', lowY: 0, highY: 4.8, color: 0xc27c38 },
    { id: 'ramp-w', x: -25, z: 0, w: 16, d: 14, dir: 'e', lowY: 0, highY: 4.8, color: 0xc27c38 },
    { id: 'ramp-e', x: 25, z: 0, w: 16, d: 14, dir: 'w', lowY: 0, highY: 4.8, color: 0xc27c38 },
  ],
  boostPads: [
    { x: 0, y: 0.06, z: 54, w: 10, d: 5.5, dirX: 1, dirZ: 0 },
    { x: 0, y: 0.06, z: -54, w: 10, d: 5.5, dirX: -1, dirZ: 0 },
    { x: 54, y: 0.06, z: 0, w: 5.5, d: 10, dirX: 0, dirZ: -1 },
    { x: -54, y: 0.06, z: 0, w: 5.5, d: 10, dirX: 0, dirZ: 1 },
  ],
  lootSpawns: [
    { x: -6, y: 4.8, z: -6 },
    { x: 6, y: 4.8, z: 6 },
    { x: -23, y: 0, z: -23 },
    { x: 23, y: 0, z: -23 },
    { x: -23, y: 0, z: 23 },
    { x: 23, y: 0, z: 23 },
    { x: 0, y: 0, z: -48 },
    { x: 0, y: 0, z: 48 },
    { x: -58, y: 0, z: -58 },
    { x: 58, y: 0, z: 58 },
    { x: -58, y: 0, z: 58 },
    { x: 58, y: 0, z: -58 },
  ],
  spawns: [
    { x: -54, y: 0, z: 24, yaw: Math.PI * 0.72 },
    { x: 54, y: 0, z: -24, yaw: -Math.PI * 0.28 },
    { x: -24, y: 0, z: -58, yaw: Math.PI * 0.1 },
    { x: 24, y: 0, z: 58, yaw: Math.PI * 0.9 },
    { x: -62, y: 0, z: -36, yaw: Math.PI * 0.45 },
    { x: 62, y: 0, z: 36, yaw: -Math.PI * 0.55 },
    { x: 24, y: 0, z: -58, yaw: -Math.PI * 0.12 },
    { x: -24, y: 0, z: 58, yaw: -Math.PI * 0.9 },
  ],
  ctfBases: {
    red: { x: -70, y: 0, z: 0 },
    blue: { x: 70, y: 0, z: 0 },
  },
};

export const SPEEDWAY: ArenaDef = {
  id: 'speedway',
  name: 'Speedway Circuit',
  subtitle: 'Wide asphalt oval with rubber tire chicanes',
  halfW: 92,
  halfD: 72,
  wallHeight: 4.8,
  skyTop: '#429CE8',
  skyHorizon: '#CBEAFF',
  fogColor: '#C5E6FF',
  theme: 'speedway',
  boxes: [
    { id: 'sw-center', x: 0, z: 0, w: 24, d: 20, h: 3.8, color: 0xdce4ef, kind: 'platform', drivable: true },
    { id: 'sw-tire-w', x: -50, z: 0, w: 6.5, d: 24, h: 2.5, color: 0x313640, kind: 'tire' },
    { id: 'sw-tire-e', x: 50, z: 0, w: 6.5, d: 24, h: 2.5, color: 0x313640, kind: 'tire' },
    { id: 'sw-apex-nw', x: -62, z: -38, w: 7, d: 7, h: 2.4, color: 0xd84646, kind: 'tire' },
    { id: 'sw-apex-ne', x: 62, z: -38, w: 7, d: 7, h: 2.4, color: 0xd84646, kind: 'tire' },
    { id: 'sw-apex-sw', x: -62, z: 38, w: 7, d: 7, h: 2.4, color: 0xd84646, kind: 'tire' },
    { id: 'sw-apex-se', x: 62, z: 38, w: 7, d: 7, h: 2.4, color: 0xd84646, kind: 'tire' },
  ],
  ramps: [
    { id: 'sw-r-w', x: -20, z: 0, w: 16, d: 13, dir: 'e', lowY: 0, highY: 3.8, color: 0xe69f28 },
    { id: 'sw-r-e', x: 20, z: 0, w: 16, d: 13, dir: 'w', lowY: 0, highY: 3.8, color: 0xe69f28 },
    { id: 'sw-r-n', x: 0, z: -18, w: 13, d: 16, dir: 's', lowY: 0, highY: 3.8, color: 0xe69f28 },
    { id: 'sw-r-s', x: 0, z: 18, w: 13, d: 16, dir: 'n', lowY: 0, highY: 3.8, color: 0xe69f28 },
  ],
  boostPads: [
    { x: -24, y: 0.06, z: -52, w: 10, d: 6, dirX: 1, dirZ: 0 },
    { x: 24, y: 0.06, z: -52, w: 10, d: 6, dirX: 1, dirZ: 0 },
    { x: 24, y: 0.06, z: 52, w: 10, d: 6, dirX: -1, dirZ: 0 },
    { x: -24, y: 0.06, z: 52, w: 10, d: 6, dirX: -1, dirZ: 0 },
    { x: 74, y: 0.06, z: 0, w: 6, d: 10, dirX: 0, dirZ: 1 },
    { x: -74, y: 0.06, z: 0, w: 6, d: 10, dirX: 0, dirZ: -1 },
  ],
  lootSpawns: [
    { x: 0, y: 3.8, z: 0 },
    { x: -34, y: 0, z: -28 },
    { x: 34, y: 0, z: -28 },
    { x: -34, y: 0, z: 28 },
    { x: 34, y: 0, z: 28 },
    { x: 0, y: 0, z: -52 },
    { x: 0, y: 0, z: 52 },
    { x: -72, y: 0, z: -22 },
    { x: 72, y: 0, z: 22 },
    { x: -38, y: 0, z: 52 },
    { x: 38, y: 0, z: -52 },
  ],
  spawns: [
    { x: -46, y: 0, z: -52, yaw: Math.PI * 0.5 },
    { x: 46, y: 0, z: 52, yaw: -Math.PI * 0.5 },
    { x: 46, y: 0, z: -52, yaw: -Math.PI * 0.3 },
    { x: -46, y: 0, z: 52, yaw: Math.PI * 0.7 },
    { x: -70, y: 0, z: 24, yaw: Math.PI * 0.9 },
    { x: 70, y: 0, z: -24, yaw: -Math.PI * 0.1 },
    { x: -30, y: 0, z: -18, yaw: Math.PI * 0.3 },
    { x: 30, y: 0, z: 18, yaw: -Math.PI * 0.7 },
  ],
  ctfBases: {
    red: { x: -74, y: 0, z: 0 },
    blue: { x: 74, y: 0, z: 0 },
  },
};

export const SNOWPARK: ArenaDef = {
  id: 'snowpark',
  name: 'Snowpark',
  subtitle: 'Alpine cabins & slippery frozen ice drift lake',
  halfW: 86,
  halfD: 86,
  wallHeight: 5.2,
  skyTop: '#59A6E6',
  skyHorizon: '#E4F3FF',
  fogColor: '#DEEFFC',
  theme: 'snowpark',
  boxes: [
    // Alpine wooden cabins providing fun sightline cover
    { id: 'sn-cab-nw', x: -46, z: -42, w: 16, d: 14, h: 6.2, color: 0x8f5d38, kind: 'cabin' },
    { id: 'sn-cab-ne', x: 46, z: -42, w: 16, d: 14, h: 6.2, color: 0x8f5d38, kind: 'cabin' },
    { id: 'sn-cab-sw', x: -46, z: 42, w: 16, d: 14, h: 6.2, color: 0x8f5d38, kind: 'cabin' },
    { id: 'sn-cab-se', x: 46, z: 42, w: 16, d: 14, h: 6.2, color: 0x8f5d38, kind: 'cabin' },
    // Snow banks for ski-jump ambush
    { id: 'sn-bank-n', x: 0, z: -56, w: 22, d: 8, h: 3.6, color: 0xeef5fc, kind: 'platform', drivable: true },
    { id: 'sn-bank-s', x: 0, z: 56, w: 22, d: 8, h: 3.6, color: 0xeef5fc, kind: 'platform', drivable: true },
  ],
  ramps: [
    { id: 'sn-r-n1', x: -17, z: -56, w: 12, d: 8, dir: 'e', lowY: 0, highY: 3.6, color: 0x62a8e2 },
    { id: 'sn-r-n2', x: 17, z: -56, w: 12, d: 8, dir: 'w', lowY: 0, highY: 3.6, color: 0x62a8e2 },
    { id: 'sn-r-s1', x: -17, z: 56, w: 12, d: 8, dir: 'e', lowY: 0, highY: 3.6, color: 0x62a8e2 },
    { id: 'sn-r-s2', x: 17, z: 56, w: 12, d: 8, dir: 'w', lowY: 0, highY: 3.6, color: 0x62a8e2 },
  ],
  iceZones: [{ x: 0, z: 0, radius: 34 }],
  boostPads: [
    { x: 0, y: 0.06, z: -38, w: 10, d: 5.5, dirX: 1, dirZ: 0 },
    { x: 0, y: 0.06, z: 38, w: 10, d: 5.5, dirX: -1, dirZ: 0 },
    { x: 48, y: 0.06, z: 0, w: 5.5, d: 10, dirX: 0, dirZ: -1 },
    { x: -48, y: 0.06, z: 0, w: 5.5, d: 10, dirX: 0, dirZ: 1 },
  ],
  lootSpawns: [
    { x: 0, y: 0, z: 0 },
    { x: -20, y: 0, z: -20 },
    { x: 20, y: 0, z: -20 },
    { x: -20, y: 0, z: 20 },
    { x: 20, y: 0, z: 20 },
    { x: 0, y: 3.6, z: -56 },
    { x: 0, y: 3.6, z: 56 },
    { x: -64, y: 0, z: 0 },
    { x: 64, y: 0, z: 0 },
    { x: -64, y: 0, z: -64 },
    { x: 64, y: 0, z: 64 },
  ],
  spawns: [
    { x: -62, y: 0, z: -18, yaw: Math.PI * 0.5 },
    { x: 62, y: 0, z: 18, yaw: -Math.PI * 0.5 },
    { x: -22, y: 0, z: -68, yaw: Math.PI * 0.05 },
    { x: 22, y: 0, z: 68, yaw: Math.PI * 0.95 },
    { x: -66, y: 0, z: 30, yaw: Math.PI * 0.65 },
    { x: 66, y: 0, z: -30, yaw: -Math.PI * 0.35 },
    { x: 26, y: 0, z: -68, yaw: -Math.PI * 0.1 },
    { x: -26, y: 0, z: 68, yaw: -Math.PI * 0.9 },
  ],
  ctfBases: {
    red: { x: -72, y: 0, z: 0 },
    blue: { x: 72, y: 0, z: 0 },
  },
};

export const SKY_ARENA: ArenaDef = {
  id: 'sky-arena',
  name: 'Sky Arena',
  subtitle: 'Floating cloud islands — ring out rivals over the edge!',
  halfW: 82,
  halfD: 82,
  wallHeight: 0,
  skyTop: '#3A94E8',
  skyHorizon: '#C9EBFF',
  fogColor: '#C9EBFF',
  theme: 'sky',
  openVoid: true,
  floorRects: [
    // Central grand sky plaza
    { x: 0, z: 0, w: 48, d: 48 },
    // 4 wide connecting cloud bridges
    { x: 0, z: -36, w: 18, d: 28 },
    { x: 0, z: 36, w: 18, d: 28 },
    { x: -36, z: 0, w: 28, d: 18 },
    { x: 36, z: 0, w: 28, d: 18 },
    // 4 outer floating islands
    { x: 0, z: -62, w: 44, d: 28 },
    { x: 0, z: 62, w: 44, d: 28 },
    { x: -62, z: 0, w: 28, d: 44 },
    { x: 62, z: 0, w: 28, d: 44 },
  ],
  boxes: [
    { id: 'sky-p1', x: -16, z: -16, w: 5, d: 5, h: 3.4, color: 0xf1e8d6, kind: 'pillar' },
    { id: 'sky-p2', x: 16, z: -16, w: 5, d: 5, h: 3.4, color: 0xf1e8d6, kind: 'pillar' },
    { id: 'sky-p3', x: -16, z: 16, w: 5, d: 5, h: 3.4, color: 0xf1e8d6, kind: 'pillar' },
    { id: 'sky-p4', x: 16, z: 16, w: 5, d: 5, h: 3.4, color: 0xf1e8d6, kind: 'pillar' },
    { id: 'sky-plat', x: 0, z: 0, w: 16, d: 16, h: 2.8, color: 0xffe0a3, kind: 'platform', drivable: true },
  ],
  ramps: [
    { id: 'sky-r-s', x: 0, z: 13, w: 10, d: 10, dir: 'n', lowY: 0, highY: 2.8, color: 0xe69e32 },
    { id: 'sky-r-n', x: 0, z: -13, w: 10, d: 10, dir: 's', lowY: 0, highY: 2.8, color: 0xe69e32 },
  ],
  boostPads: [
    { x: 0, y: 0.06, z: -36, w: 6, d: 10, dirX: 0, dirZ: 1 },
    { x: 0, y: 0.06, z: 36, w: 6, d: 10, dirX: 0, dirZ: -1 },
    { x: -36, y: 0.06, z: 0, w: 10, d: 6, dirX: 1, dirZ: 0 },
    { x: 36, y: 0.06, z: 0, w: 10, d: 6, dirX: -1, dirZ: 0 },
  ],
  lootSpawns: [
    { x: 0, y: 2.8, z: 0 },
    { x: -12, y: 0, z: 0 },
    { x: 12, y: 0, z: 0 },
    { x: 0, y: 0, z: -60 },
    { x: 0, y: 0, z: 60 },
    { x: -60, y: 0, z: 0 },
    { x: 60, y: 0, z: 0 },
    { x: -16, y: 0, z: -62 },
    { x: 16, y: 0, z: 62 },
  ],
  spawns: [
    { x: -62, y: 0, z: -10, yaw: Math.PI * 0.5 },
    { x: 62, y: 0, z: 10, yaw: -Math.PI * 0.5 },
    { x: -10, y: 0, z: -62, yaw: 0 },
    { x: 10, y: 0, z: 62, yaw: Math.PI },
    { x: -62, y: 0, z: 10, yaw: Math.PI * 0.5 },
    { x: 62, y: 0, z: -10, yaw: -Math.PI * 0.5 },
    { x: 10, y: 0, z: -62, yaw: 0 },
    { x: -10, y: 0, z: 62, yaw: Math.PI },
  ],
  ctfBases: {
    red: { x: -64, y: 0, z: 0 },
    blue: { x: 64, y: 0, z: 0 },
  },
};

export const ARENAS: Record<ArenaId, ArenaDef> = {
  'sunny-fort': SUNNY_FORT,
  speedway: SPEEDWAY,
  snowpark: SNOWPARK,
  'sky-arena': SKY_ARENA,
};

export const ARENA_LIST: ArenaDef[] = [SUNNY_FORT, SPEEDWAY, SNOWPARK, SKY_ARENA];

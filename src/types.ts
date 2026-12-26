export type DriverId = 'shiba' | 'cat' | 'alien' | 'ninja' | 'bear' | 'toaster';
export type HatId = 'none' | 'crown' | 'helmet' | 'viking' | 'propeller' | 'cone';
export type PaintId = 'cherry' | 'cobalt' | 'lime' | 'sunshine' | 'bubblegum' | 'tangerine';
export type WheelId = 'classic' | 'gold' | 'chunky' | 'turbo';
export type ChassisId = 'turbo' | 'arcade' | 'sportster' | 'coupe' | 'banana' | 'supercar' | 'classic';
export type WeaponId = 'rockets' | 'mg' | 'nuke' | 'grenuke' | 'spiky' | 'star' | 'mines';
export type ArenaId = 'sunny-fort' | 'speedway' | 'snowpark' | 'sky-arena';
export type GameMode = 'ffa' | 'ctf' | 'hat' | 'gems';
export type TeamId = 'red' | 'blue';
export type AppScreen = 'lobby' | 'room-wait' | 'playing' | 'results';

export interface CosmeticLoadout {
  driver: DriverId;
  hat: HatId;
  paint: PaintId;
  wheels: WheelId;
  chassis?: ChassisId;
}

export interface CosmeticItem<T extends string = string> {
  id: T;
  name: string;
  slot: 'driver' | 'hat' | 'paint' | 'wheels' | 'chassis';
  starter: boolean;
  swatch?: string;
  accent?: string;
}

export interface PlayerProfile {
  name: string;
  xp: number;
  level: number;
  coins: number;
  totalSmashes: number;
  totalDeaths: number;
  matchesPlayed: number;
  wins: number;
  unlocked: {
    driver: DriverId[];
    hat: HatId[];
    paint: PaintId[];
    wheels: WheelId[];
    chassis: ChassisId[];
  };
  equipped: CosmeticLoadout;
  muted: boolean;
  touchControls: 'auto' | 'on' | 'off';
  mobileControlStyle: 'arrows' | 'joystick';
  mobileAutoGas: boolean;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  ammo: number;
  duration: number;
  cooldown: number;
  color: string;
  accent: string;
  kind: 'straight' | 'lob' | 'orbit' | 'buff' | 'mine';
  speed: number;
  damage: number;
  splashRadius: number;
  weight: number;
  verb: string;
  medalName: string;
  deathQuip: string;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SolidBox {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color: number;
  kind: 'wall' | 'platform' | 'pillar' | 'tire' | 'hedge' | 'cabin';
  drivable?: boolean;
}

export interface RampDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  dir: 'n' | 's' | 'e' | 'w';
  lowY: number;
  highY: number;
  color: number;
}

export interface BoostPadDef {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  dirX: number;
  dirZ: number;
}

export interface IceZoneDef {
  x: number;
  z: number;
  radius: number;
}

export interface FloorRectDef {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface ArenaDef {
  id: ArenaId;
  name: string;
  subtitle: string;
  halfW: number;
  halfD: number;
  wallHeight: number;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  theme: 'fort' | 'speedway' | 'snowpark' | 'sky';
  boxes: SolidBox[];
  ramps: RampDef[];
  boostPads: BoostPadDef[];
  lootSpawns: Vec3[];
  spawns: Array<{ x: number; y: number; z: number; yaw: number }>;
  ctfBases: { red: Vec3; blue: Vec3 };
  iceZones?: IceZoneDef[];
  floorRects?: FloorRectDef[];
  openVoid?: boolean;
}

export interface MatchStanding {
  id: string;
  name: string;
  smashes: number;
  deaths: number;
  modeScore: number;
  team: TeamId | null;
  isPlayer: boolean;
  isBot: boolean;
  color: string;
  driver: DriverId;
}

export type KillCause = WeaponId | 'ram' | 'ringout';

export interface SmashFeedEntry {
  id: number;
  killerName: string;
  victimName: string;
  weapon: KillCause;
  verb: string;
  timestamp: number;
}

export interface DeathOverlayInfo {
  killerName: string;
  weapon: KillCause;
  quip: string;
  respawnLeft: number;
  respawnTotal: number;
}

export interface ModeHudState {
  mode: GameMode;
  redScore: number;
  blueScore: number;
  carryingFlag: TeamId | null;
  crownHolderName: string | null;
  myTeam: TeamId | null;
  myScore: number;
  scoreLabel: string;
}

export interface HudSnapshot {
  timeRemaining: number;
  myHp: number;
  myMaxHp: number;
  mySmashes: number;
  myDeaths: number;
  myWeapon: WeaponId | null;
  myWeaponArmed: boolean;
  myAmmo: number;
  myWeaponTimeLeft: number;
  myWeaponMaxTime: number;
  myChargeRatio: number;
  driftLevel: 0 | 1 | 2;
  onIce: boolean;
  respawnLeft: number;
  speedKmh: number;
  standings: MatchStanding[];
  feed: SmashFeedEntry[];
  bannerText: string | null;
  bannerSub: string | null;
  bannerTone: 'smash' | 'streak' | 'medal' | 'info';
  hitFlash: number;
  roomCode: string | null;
  playerCount: number;
  deathOverlay: DeathOverlayInfo | null;
  modeHud: ModeHudState;
}

export interface RoomMemberInfo {
  id: string;
  name: string;
  cosmetics: CosmeticLoadout;
  isHost: boolean;
}

export interface RoomStatePayload {
  code: string;
  hostId: string;
  arenaId: ArenaId;
  mode: GameMode;
  fillBots: boolean;
  phase: 'waiting' | 'playing';
  members: RoomMemberInfo[];
  startedAt?: number;
}

export interface KartSyncState {
  id: string;
  name: string;
  isBot: boolean;
  team: TeamId | null;
  cosmetics: CosmeticLoadout;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  steer: number;
  driftDir: number;
  driftLevel: 0 | 1 | 2;
  hp: number;
  alive: boolean;
  weapon: WeaponId | null;
  starLeft: number;
  spikyLeft: number;
  invulnLeft: number;
  smashes: number;
  deaths: number;
  modeScore: number;
  carryingFlag: TeamId | null;
  hasCrown: boolean;
  gems: number;
}

export interface ModeSyncPayload {
  mode: GameMode;
  redScore: number;
  blueScore: number;
  redFlag?: { x: number; y: number; z: number; carrierId: string | null; atBase: boolean };
  blueFlag?: { x: number; y: number; z: number; carrierId: string | null; atBase: boolean };
  crown?: { x: number; y: number; z: number; holderId: string | null };
  gems?: Array<{ id: number; x: number; y: number; z: number; color: number; active: boolean }>;
  playersMeta?: Array<{
    id: string;
    smashes: number;
    deaths: number;
    modeScore: number;
    carryingFlag: TeamId | null;
    hasCrown: boolean;
    gems: number;
  }>;
}

export type NetClientMessage =
  | { type: 'join'; name: string; cosmetics: CosmeticLoadout; arenaId?: ArenaId; mode?: GameMode }
  | { type: 'update-settings'; arenaId?: ArenaId; mode?: GameMode; fillBots?: boolean }
  | { type: 'update-cosmetics'; name: string; cosmetics: CosmeticLoadout }
  | { type: 'start-match'; arenaId: ArenaId; mode: GameMode; fillBots: boolean }
  | { type: 'return-lobby' }
  | { type: 'state'; state: KartSyncState }
  | { type: 'bots-state'; bots: KartSyncState[]; timeRemaining: number }
  | { type: 'mode-state'; payload: ModeSyncPayload }
  | { type: 'fire'; ownerId: string; weapon: WeaponId; x: number; y: number; z: number; yaw: number; speed: number; seq: number; vy?: number }
  | { type: 'hit'; victimId: string; attackerId: string; damage: number; weapon: KillCause; kx: number; ky: number; kz: number }
  | { type: 'smash'; victimId: string; attackerId: string; weapon: KillCause }
  | { type: 'box-pickup'; boxIndex: number; pickerId: string }
  | { type: 'match-end'; standings: MatchStanding[] };

export type NetServerMessage =
  | { type: 'welcome'; yourId: string; room: RoomStatePayload }
  | { type: 'room-state'; room: RoomStatePayload }
  | { type: 'match-started'; room: RoomStatePayload; startTime: number }
  | { type: 'error'; message: string }
  | { type: 'player-left'; id: string }
  | { type: 'state'; state: KartSyncState }
  | { type: 'bots-state'; bots: KartSyncState[]; timeRemaining: number }
  | { type: 'mode-state'; payload: ModeSyncPayload }
  | { type: 'fire'; ownerId: string; weapon: WeaponId; x: number; y: number; z: number; yaw: number; speed: number; seq: number; vy?: number }
  | { type: 'hit'; victimId: string; attackerId: string; damage: number; weapon: KillCause; kx: number; ky: number; kz: number }
  | { type: 'smash'; victimId: string; attackerId: string; weapon: KillCause }
  | { type: 'box-pickup'; boxIndex: number; pickerId: string }
  | { type: 'match-end'; standings: MatchStanding[] };

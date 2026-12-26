import type {
  ChassisId,
  CosmeticItem,
  CosmeticLoadout,
  DriverId,
  HatId,
  PaintId,
  WheelId,
} from '../types.ts';

export const CHASSIS_LIST: CosmeticItem<ChassisId>[] = [
  { id: 'turbo', name: 'Turbo Kart', slot: 'chassis', starter: true, swatch: '#DF3D3D' },
  { id: 'arcade', name: 'Arcade Go-Kart', slot: 'chassis', starter: true, swatch: '#2896F0' },
  { id: 'sportster', name: 'Sportster', slot: 'chassis', starter: true, swatch: '#E86A42' },
  { id: 'coupe', name: 'Street Coupe', slot: 'chassis', starter: true, swatch: '#47BA45' },
  { id: 'classic', name: 'Classic Kart', slot: 'chassis', starter: true, swatch: '#5B6B82' },
  { id: 'banana', name: 'Banana Kart', slot: 'chassis', starter: false, swatch: '#F0B821' },
  { id: 'supercar', name: 'GT Supercar', slot: 'chassis', starter: false, swatch: '#E63B3B' },
];

export const CHASSIS_MODEL_KEY: Record<ChassisId, string> = {
  turbo: 'kart-turbo',
  arcade: 'kart-arcade',
  sportster: 'kart-sportster',
  coupe: 'kart-coupe',
  banana: 'kart-banana',
  supercar: 'kart-supercar',
  classic: '',
};

export const DRIVERS: CosmeticItem<DriverId>[] = [
  { id: 'shiba', name: 'Shiba Pup', slot: 'driver', starter: true, swatch: '#E29E48', accent: '#FFF1D4' },
  { id: 'cat', name: 'Astro Cat', slot: 'driver', starter: true, swatch: '#8D9FB5', accent: '#F8FAFC' },
  { id: 'bear', name: 'Captain Bear', slot: 'driver', starter: true, swatch: '#9A633A', accent: '#E7C19A' },
  { id: 'alien', name: 'Gloop Alien', slot: 'driver', starter: false, swatch: '#5EDB64', accent: '#DDFBE0' },
  { id: 'ninja', name: 'Shadow Cub', slot: 'driver', starter: false, swatch: '#2C3448', accent: '#E64B4B' },
  { id: 'toaster', name: 'Toasty', slot: 'driver', starter: false, swatch: '#D5DCE5', accent: '#F59E0B' },
];

export const HATS: CosmeticItem<HatId>[] = [
  { id: 'none', name: 'No Hat', slot: 'hat', starter: true, swatch: '#E2E8F0' },
  { id: 'helmet', name: 'Racer Helmet', slot: 'hat', starter: true, swatch: '#F6F8FC', accent: '#E54848' },
  { id: 'cone', name: 'Traffic Cone', slot: 'hat', starter: true, swatch: '#F57A25', accent: '#FFFFFF' },
  { id: 'crown', name: 'Gold Crown', slot: 'hat', starter: false, swatch: '#F4BE2A', accent: '#E54545' },
  { id: 'viking', name: 'Viking Horns', slot: 'hat', starter: false, swatch: '#7B879B', accent: '#F4EBD7' },
  { id: 'propeller', name: 'Propeller Cap', slot: 'hat', starter: false, swatch: '#2D8CEB', accent: '#F4C42B' },
];

export const PAINTS: CosmeticItem<PaintId>[] = [
  { id: 'cherry', name: 'Cherry Red', slot: 'paint', starter: true, swatch: '#DF3D3D', accent: '#FDE8E8' },
  { id: 'cobalt', name: 'Cobalt Blue', slot: 'paint', starter: true, swatch: '#277FE8', accent: '#E3F0FF' },
  { id: 'lime', name: 'Track Lime', slot: 'paint', starter: true, swatch: '#47BA45', accent: '#E4F9E3' },
  { id: 'sunshine', name: 'Sunshine', slot: 'paint', starter: false, swatch: '#F0B821', accent: '#FFF7D6' },
  { id: 'bubblegum', name: 'Bubblegum', slot: 'paint', starter: false, swatch: '#E9569E', accent: '#FFE3F1' },
  { id: 'tangerine', name: 'Tangerine', slot: 'paint', starter: false, swatch: '#EC7126', accent: '#FFECE0' },
];

export const WHEELS: CosmeticItem<WheelId>[] = [
  { id: 'classic', name: 'Classic Grip', slot: 'wheels', starter: true, swatch: '#2E3440', accent: '#DCE3EE' },
  { id: 'chunky', name: 'Chunky Offroad', slot: 'wheels', starter: true, swatch: '#252B36', accent: '#D67F30' },
  { id: 'gold', name: 'Gold Spoke', slot: 'wheels', starter: false, swatch: '#2A303C', accent: '#F4BD26' },
  { id: 'turbo', name: 'Turbo Dish', slot: 'wheels', starter: false, swatch: '#242A36', accent: '#36A3F7' },
];

export const PAINT_HEX: Record<PaintId, string> = {
  cherry: '#DF3D3D',
  cobalt: '#277FE8',
  lime: '#47BA45',
  sunshine: '#F0B821',
  bubblegum: '#E9569E',
  tangerine: '#EC7126',
};

export const DEFAULT_LOADOUT: CosmeticLoadout = {
  driver: 'shiba',
  hat: 'helmet',
  paint: 'cobalt',
  wheels: 'classic',
  chassis: 'turbo',
};

export const PRIZE_COST = 100;
export const DUPLICATE_COIN_REFUND = 50;

export function getAllCosmeticItems(): CosmeticItem[] {
  return [...DRIVERS, ...HATS, ...PAINTS, ...WHEELS, ...CHASSIS_LIST];
}

export function getPaintHex(paint: PaintId): string {
  return PAINT_HEX[paint] ?? '#DF3D3D';
}

export function randomBotCosmetics(seed: number): CosmeticLoadout {
  const drivers = DRIVERS.map((d) => d.id);
  const hats = HATS.map((h) => h.id);
  const paints = PAINTS.map((p) => p.id);
  const wheels = WHEELS.map((w) => w.id);
  const botChassis: ChassisId[] = ['turbo', 'arcade', 'sportster', 'coupe', 'banana', 'supercar', 'turbo'];
  return {
    driver: drivers[seed % drivers.length],
    hat: hats[(seed * 3 + 1) % hats.length],
    paint: paints[(seed * 5 + 2) % paints.length],
    wheels: wheels[(seed * 2 + 1) % wheels.length],
    chassis: botChassis[seed % botChassis.length],
  };
}

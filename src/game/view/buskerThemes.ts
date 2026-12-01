import type { PersonLook } from './Person';

// The street musician of each city (see Busker.ts and buskerArt.ts): who they are, what they play and the colour of
// their notes. Instrument points are relative to the busker's feet (up is negative); `angle` is in degrees.

export type BuskerId = 'istanbul' | 'rome' | 'paris' | 'cairo' | 'mumbai' | 'bangkok' | 'tokyo' | 'rio' | 'mexicoCity' | 'newYork';

export interface BuskerSpec {
  id: BuskerId;
  look: PersonLook;
  // The colour of the notes and of the glow around them.
  note: number;
  // The colour of the velvet in the open case on the ground.
  lining: number;
  // Where the instrument is held, and how it moves in time with the music.
  hold: { x: number; y: number; angle: number; scale: number };
  // 'strum' bobs the instrument, 'squeeze' stretches it (accordion), 'blow' tilts it up and down (wind instruments).
  motion: 'strum' | 'squeeze' | 'blow';
}

const BASE = { hairStyle: 'short' as const, female: false };

export const BUSKERS: Record<BuskerId, BuskerSpec> = {
  istanbul: {
    id: 'istanbul',
    look: { ...BASE, skin: 0xd9a27a, hair: 0x262626, shirt: 0xf3ead8, pants: 0x34343f, outfit: { body: 'vest', head: 'fez' } },
    note: 0xff6a3d,
    lining: 0x8a2a2a,
    hold: { x: -4, y: -62, angle: -32, scale: 0.95 },
    motion: 'strum',
  },
  rome: {
    id: 'rome',
    look: { ...BASE, skin: 0xf3c29b, hair: 0x3a2a1e, shirt: 0xffffff, pants: 0x6b5a48, outfit: { body: 'vest', head: 'fedora' } },
    note: 0xf2b632,
    lining: 0x2f6a3a,
    hold: { x: -2, y: -62, angle: -30, scale: 0.9 },
    motion: 'strum',
  },
  paris: {
    id: 'paris',
    look: { ...BASE, skin: 0xffdcbf, hair: 0x6b4630, shirt: 0x2f5fb0, pants: 0x34343f, outfit: { head: 'beretBlack' } },
    note: 0x4aa3ff,
    lining: 0x24346a,
    hold: { x: 0, y: -56, angle: 0, scale: 0.95 },
    motion: 'squeeze',
  },
  cairo: {
    id: 'cairo',
    look: { ...BASE, skin: 0xb07a52, hair: 0x262626, shirt: 0xf2e6c8, pants: 0xe6d9b8, outfit: { head: 'turban' } },
    note: 0xe8a020,
    lining: 0x6a2a5a,
    hold: { x: -4, y: -62, angle: -30, scale: 1 },
    motion: 'strum',
  },
  mumbai: {
    id: 'mumbai',
    look: { ...BASE, skin: 0xd9a27a, hair: 0x262626, shirt: 0xf08a2a, pants: 0xf4efe2, outfit: { head: 'turbanOrange' } },
    note: 0xff4fa0,
    lining: 0xb3560f,
    hold: { x: 8, y: -92, angle: 14, scale: 0.9 },
    motion: 'blow',
  },
  bangkok: {
    id: 'bangkok',
    look: { skin: 0xf3c29b, hair: 0x262626, hairStyle: 'bun', female: true, shirt: 0x8a4fc0, pants: 0x2e4a6e, outfit: {} },
    note: 0x3fd08a,
    lining: 0x1f6a4a,
    hold: { x: 6, y: -74, angle: 12, scale: 0.9 },
    motion: 'blow',
  },
  tokyo: {
    id: 'tokyo',
    look: { ...BASE, skin: 0xffdcbf, hair: 0x262626, shirt: 0x24346a, pants: 0x1c2540, outfit: { head: 'headband' } },
    note: 0xff5577,
    lining: 0x7a1f2f,
    hold: { x: -2, y: -62, angle: -26, scale: 0.95 },
    motion: 'strum',
  },
  rio: {
    id: 'rio',
    look: { ...BASE, skin: 0x82573a, hair: 0x262626, shirt: 0xffd43a, pants: 0xf4f4f4, outfit: { head: 'boater' } },
    note: 0x30d070,
    lining: 0x1f6a3a,
    hold: { x: -2, y: -60, angle: -28, scale: 0.8 },
    motion: 'strum',
  },
  mexicoCity: {
    id: 'mexicoCity',
    look: { ...BASE, skin: 0xd9a27a, hair: 0x262626, shirt: 0xffffff, sleeves: 0x2a2a36, pants: 0x2a2a36, outfit: { body: 'tailcoat', head: 'sombrero' } },
    note: 0xff8a1a,
    lining: 0x8a1f2a,
    hold: { x: 10, y: -90, angle: -22, scale: 0.9 },
    motion: 'blow',
  },
  newYork: {
    id: 'newYork',
    look: { ...BASE, skin: 0x82573a, hair: 0x3a2a1e, shirt: 0xc9cfd6, pants: 0x34343f, outfit: { body: 'vest', head: 'flatCap' } },
    note: 0xa070ff,
    lining: 0x3a2a6a,
    hold: { x: 14, y: -62, angle: 6, scale: 0.9 },
    motion: 'blow',
  },
};

// Where the busker sets up (on the pavement near the curb, between the lamps and the zebra) and where listeners stand
// around them (offsets from the busker, facing the busker).
export const BUSKER_SPOT = { x: 700, y: 1304 } as const;
export const LISTENER_OFFSETS = [
  { x: -96, y: 10 },
  { x: 104, y: 12 },
  { x: -140, y: -4 },
  { x: 150, y: -2 },
  { x: 24, y: -34 },
] as const;

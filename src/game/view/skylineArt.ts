import { type Ctx, css, ellipse, hGradient, radial, rgba, seeded, shade, vGradient } from './paint';
import { WORLD } from './layout';
import type { CityTheme } from './themes';

// The panorama behind and beside the building, painted like a hand-crafted illustration: layers of
// rooftops and greenery that step down toward the viewer, each a little darker and warmer than the one
// behind, so the whole width reads as one city. It is planned once (`planCity`) as a list of lots, then painted
// in strips by lot (`paintPanorama`) and, for the lit windows, as soft glows (`paintWindowGlow`).
// Coordinates are world coordinates.

export const PANORAMA = { x0: WORLD.left - 380, x1: WORLD.right + 400, top: -480, bottom: 272 } as const;
// The terrace's landmark stands here on the horizon; the rows behind it stay low so it is the hero.
const CLEARING = { left: 470, right: 810 } as const;

export type TreeKind = 'round' | 'palm' | 'cypress' | 'pine' | 'cherry';
type Kind =
  | 'flat'
  | 'pitched'
  | 'mansard'
  | 'dome'
  | 'clock'
  | 'mosque'
  | 'pagoda'
  | 'spire'
  | 'prang'
  | 'pyramid'
  | 'tower'
  | 'tree'
  | 'park';

export interface Profile {
  roofs: Kind[];
  trees: TreeKind[];
  // Landmark-like lots placed on purpose, as many as listed, spread over the width.
  heroes: Kind[];
  roof: number;
  // Wall colours (empty: a darker shade of the city's tile colour, like the roof's near buildings).
  walls: number[];
  sea: boolean;
  hills: number | null;
  tall: number;
  bird: 'gull' | 'pigeon';
  extra: 'ferry' | 'balloon' | 'plane' | 'none';
}

const PROFILES: Record<string, Profile> = {
  istanbul: { roofs: ['flat', 'pitched', 'flat', 'dome'], trees: ['cypress', 'round', 'pine'], heroes: ['mosque', 'mosque', 'mosque', 'mosque'], roof: 0xb4553a, walls: [0xd8b690, 0xc9a07a, 0xe6c8a0, 0xd9a0a0, 0xa9b8c8, 0xe9d8b8], sea: true, hills: 0x8798b8, tall: 1, bird: 'gull', extra: 'ferry' },
  rome: { roofs: ['pitched', 'pitched', 'flat', 'dome'], trees: ['pine', 'pine', 'cypress', 'round'], heroes: ['dome', 'clock', 'dome'], roof: 0xc0643a, walls: [0xd9b48a, 0xc99a6b, 0xe3c9a2], sea: false, hills: 0x9fb08c, tall: 1, bird: 'pigeon', extra: 'balloon' },
  paris: { roofs: ['mansard', 'mansard', 'flat', 'mansard'], trees: ['round', 'round', 'cypress'], heroes: ['spire', 'dome', 'spire'], roof: 0x6f7f92, walls: [0xe6dcc8, 0xd8ccb4, 0xcfc4ae], sea: false, hills: null, tall: 1, bird: 'pigeon', extra: 'balloon' },
  cairo: { roofs: ['flat', 'flat', 'dome', 'flat'], trees: ['palm', 'palm', 'round'], heroes: ['mosque', 'mosque', 'mosque'], roof: 0xb88a5a, walls: [0xd8b27a, 0xc9a26a, 0xe0c490], sea: false, hills: 0xd7b27c, tall: 1, bird: 'pigeon', extra: 'none' },
  mumbai: { roofs: ['flat', 'flat', 'pitched', 'tower'], trees: ['palm', 'round', 'palm'], heroes: ['spire', 'tower'], roof: 0xc0392b, walls: [0xe38a6a, 0xf0b25a, 0xd8627a, 0x4ab0a8, 0xe9c46a], sea: true, hills: null, tall: 1.15, bird: 'gull', extra: 'none' },
  bangkok: { roofs: ['flat', 'tower', 'flat', 'pitched'], trees: ['palm', 'round', 'palm'], heroes: ['prang', 'prang', 'tower'], roof: 0xc9a227, walls: [0xb55a48, 0xd8a24a, 0x8a4a3a], sea: false, hills: null, tall: 1.3, bird: 'pigeon', extra: 'plane' },
  tokyo: { roofs: ['flat', 'tower', 'flat', 'tower'], trees: ['cherry', 'cherry', 'pine', 'round'], heroes: ['pagoda', 'pagoda'], roof: 0x3f4a63, walls: [0xdcd8d0, 0x8a96b0, 0xc8ccd8, 0x5a6890], sea: true, hills: 0x9aa8c8, tall: 1.3, bird: 'pigeon', extra: 'plane' },
  rio: { roofs: ['flat', 'flat', 'pitched', 'flat'], trees: ['palm', 'palm', 'round'], heroes: ['tower', 'spire'], roof: 0xc0643a, walls: [0xf2c84a, 0xe8744a, 0x58b4c8, 0xe8a0b0, 0x8ac868], sea: true, hills: 0x6f9a7a, tall: 1, bird: 'gull', extra: 'balloon' },
  mexicoCity: { roofs: ['flat', 'flat', 'pitched', 'flat'], trees: ['round', 'cypress', 'round'], heroes: ['pyramid', 'dome', 'spire'], roof: 0xc86b3c, walls: [0xe8a04a, 0xd35d8a, 0x58b4c8, 0xf2c84a, 0xc86b3c], sea: false, hills: 0x8a8aa8, tall: 1.1, bird: 'pigeon', extra: 'balloon' },
  newYork: { roofs: ['flat', 'tower', 'flat', 'tower'], trees: ['round', 'round', 'cypress'], heroes: [], roof: 0x6a6f78, walls: [0x8a6a5a, 0x7a8088, 0xa08a70], sea: true, hills: null, tall: 1.45, bird: 'pigeon', extra: 'plane' },
};

export function profileOf(cityId: string): Profile {
  return PROFILES[cityId] ?? PROFILES.istanbul;
}

export interface Lot {
  row: number;
  kind: Kind;
  x: number;
  w: number;
  // World y of the roof line (the top of the body) and of the foot (hidden behind the row in front).
  top: number;
  base: number;
  seed: number;
  wall: number;
  tree?: TreeKind;
}

interface Row {
  top: [number, number];
  // How much of the haze colour is mixed into the row (far rows are hazier).
  haze: number;
  // Share of the width that is empty (the row behind shows through) and share of lots that are trees.
  gap: number;
  trees: number;
  width: [number, number];
}

const ROWS: Row[] = [
  { top: [-330, -276], haze: 0.74, gap: 0, trees: 0, width: [70, 150] },
  { top: [-312, -236], haze: 0.54, gap: 0.46, trees: 0.2, width: [60, 120] },
  { top: [-236, -140], haze: 0.34, gap: 0.3, trees: 0.4, width: [64, 130] },
  { top: [-160, -40], haze: 0.16, gap: 0.24, trees: 0.46, width: [70, 140] },
  { top: [-30, 100], haze: 0.04, gap: 0.14, trees: 0.5, width: [80, 160] },
];

export interface Plan {
  lots: Lot[];
  profile: Profile;
  // Chimneys, flat roofs where pigeons sit, and the water line, for the animations.
  chimneys: { x: number; y: number }[];
  roofs: { x: number; y: number }[];
  water: { top: number; bottom: number } | null;
}

function mixColor(a: number, b: number, t: number): number {
  const channel = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

export function planCity(theme: CityTheme, cityId: string): Plan {
  const profile = profileOf(cityId);
  const random = seeded(theme.wall + 4711);
  const dark = shade(theme.tileA, -0.34);
  const lots: Lot[] = [];
  const chimneys: { x: number; y: number }[] = [];
  const roofs: { x: number; y: number }[] = [];
  const water = profile.sea ? { top: -300, bottom: -176 } : null;
  // A strait of open water above the right plot: the rows in front of the far shore leave it free.
  const channel = profile.sea ? { left: 1200, right: 1760 } : null;
  const heroSlots = profile.heroes.map((_, i) => PANORAMA.x0 + 200 + ((i + 0.5) / profile.heroes.length) * (PANORAMA.x1 - PANORAMA.x0 - 400));
  ROWS.forEach((row, r) => {
    let x = PANORAMA.x0 - 30;
    while (x < PANORAMA.x1) {
      const w = row.width[0] + random() * (row.width[1] - row.width[0]);
      const roll = random();
      const tone = (random() - 0.5) * 0.16;
      const wallBase = profile.walls.length > 0 && random() < 0.8 ? profile.walls[Math.floor(random() * profile.walls.length)] : dark;
      const wall = shade(mixColor(wallBase, theme.sky, row.haze), tone);
      const inClearing = x + w > CLEARING.left && x < CLEARING.right;
      let top = row.top[0] + random() * (row.top[1] - row.top[0]);
      if (r === 0 || r === 1) top -= random() < 0.14 ? 26 * profile.tall : 0;
      if (profile.tall > 1.2 && random() < 0.2 && r < 3) top -= 36 * (profile.tall - 1);
      if (inClearing && r > 0 && r < 3) top = Math.max(top, r === 1 ? -220 : -150);
      if (channel && r >= 1 && r <= 2 && x + w > channel.left && x < channel.right) {
        x += w * 0.7;
        continue;
      }
      top = Math.max(top, -380);
      // Gaps and trees.
      if (r > 0 && roll < row.gap && !(r === 1 && water && random() < 0.5)) {
        x += w * 0.7;
        continue;
      }
      const hero = r >= 1 && r <= 3 && heroSlots.some((hx, i) => profile.heroes[i] && Math.abs(hx - (x + w / 2)) < w * 0.5 + 40 && !lots.some((l) => l.kind === profile.heroes[i] && Math.abs(l.x - x) < 300));
      const slot = hero ? heroSlots.findIndex((hx) => Math.abs(hx - (x + w / 2)) < w * 0.5 + 40) : -1;
      if (!hero && r > 0 && roll > 1 - row.trees) {
        const tree = profile.trees[Math.floor(random() * profile.trees.length)];
        lots.push({ row: r, kind: r === 4 && random() < 0.35 ? 'park' : 'tree', x, w: w * 0.8, top: top + 40, base: PANORAMA.bottom, seed: Math.floor(random() * 1e6), wall, tree });
        x += w * 0.7;
        continue;
      }
      let kind: Kind = hero && slot >= 0 ? profile.heroes[slot] : profile.roofs[Math.floor(random() * profile.roofs.length)];
      if (r === 0) kind = random() < 0.2 ? 'dome' : 'flat';
      lots.push({ row: r, kind, x, w, top, base: PANORAMA.bottom, seed: Math.floor(random() * 1e6), wall });
      if (kind === 'flat' || kind === 'pitched' || kind === 'mansard') {
        if (random() < 0.32 && r >= 2) chimneys.push({ x: x + w * (0.2 + random() * 0.5), y: top - (kind === 'flat' ? 6 : 22) });
        if (random() < 0.3 && r >= 3 && kind === 'flat') roofs.push({ x: x + w * (0.25 + random() * 0.5), y: top });
      }
      x += w * (0.86 + random() * 0.1);
    }
  });
  return { lots, profile, chimneys, roofs, water };
}

// --- Painting ------------------------------------------------------------------------------

const LEAF: Record<TreeKind, number> = { round: 0x4f8a3c, palm: 0x4a8a3a, cypress: 0x2f6a3a, pine: 0x3f6e34, cherry: 0xf0b4c8 };

// The windows of a lot as a grid, each lit or dark, from the lot's own seed (so the glow layer finds the same ones).
interface Window {
  x: number;
  y: number;
  lit: boolean;
  floor: number;
  col: number;
}

function windows(lot: Lot, lit: number): Window[] {
  const random = seeded(lot.seed + 7);
  const result: Window[] = [];
  const step = 16 + (lot.seed % 6);
  const rowStep = 21 + (lot.seed % 5);
  const bottom = Math.min(lot.base, lot.top + 220 + (lot.row === 4 ? 0 : 160));
  for (let y = lot.top + 18, floor = 0; y < bottom - 12; y += rowStep, floor++) {
    for (let x = lot.x + 9, col = 0; x < lot.x + lot.w - 12; x += step, col++) result.push({ x, y, lit: random() < lit, floor, col });
  }
  return result;
}

function litShare(lot: Lot): number {
  // The far rows show fewer lit windows (they are hazy); nearer ones a third.
  return lot.row <= 1 ? 0.14 : 0.26;
}

function drawBody(ctx: Ctx, lot: Lot, haze: number, sky: number): void {
  const { x, w, top, base, wall } = lot;
  ctx.fillStyle = vGradient(ctx, top, top + 360, [
    [0, css(wall, 0.1)],
    [1, css(wall, -0.2)],
  ]);
  ctx.fillRect(x, top, w, base - top);
  // Shade on the right side, a lit edge on the left (light from the upper left).
  ctx.fillStyle = hGradient(ctx, x, x + w, [
    [0, 'rgba(255,255,255,0.1)'],
    [0.2, 'rgba(255,255,255,0)'],
    [0.8, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.16)'],
  ]);
  ctx.fillRect(x, top, w, base - top);
  // Windows: dark glass with a few lit ones.
  const glass = css(shade(wall, -0.55), 0, 0.85);
  const warm = rgba(mixColor(0xffd98c, sky, haze * 0.6), 0.92);
  windows(lot, litShare(lot)).forEach((win) => {
    ctx.fillStyle = win.lit ? warm : glass;
    ctx.fillRect(win.x, win.y, 5, 8);
  });
  void haze;
}

function drawTree(ctx: Ctx, x: number, baseY: number, size: number, kind: TreeKind, haze: number, sky: number, seed: number, blossom = false): void {
  const random = seeded(seed);
  const leaf = mixColor(LEAF[kind], sky, haze * 0.7);
  // Trunk.
  ctx.fillStyle = css(mixColor(0x6b4a2c, sky, haze * 0.7), -0.1);
  if (kind === 'palm') {
    ctx.strokeStyle = css(mixColor(0x8a6a44, sky, haze * 0.7));
    ctx.lineWidth = 4 + size * 0.04;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + size * 0.12, baseY - size * 0.5, x + size * 0.02, baseY - size);
    ctx.stroke();
    ctx.strokeStyle = css(leaf, -0.05);
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * (0.05 + i * 0.15);
      ctx.beginPath();
      ctx.moveTo(x + size * 0.02, baseY - size);
      ctx.quadraticCurveTo(x + Math.cos(a) * size * 0.35, baseY - size - Math.sin(-a) * size * 0.25 - 8, x + Math.cos(a) * size * 0.55, baseY - size + 14 + Math.abs(Math.cos(a)) * 8);
      ctx.stroke();
    }
    return;
  }
  if (kind === 'cypress') {
    ctx.fillStyle = vGradient(ctx, baseY - size, baseY, [
      [0, css(leaf, 0.12)],
      [1, css(leaf, -0.25)],
    ]);
    ctx.beginPath();
    ctx.ellipse(x, baseY - size * 0.5, size * 0.17, size * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillRect(x - 2.5, baseY - size * 0.45, 5, size * 0.45);
  const crown = kind === 'pine' ? size * 0.46 : size * 0.4;
  const cy = baseY - size * 0.62;
  const blobs = kind === 'pine' ? 3 : 5;
  for (let i = 0; i < blobs; i++) {
    const bx = x + (i - (blobs - 1) / 2) * crown * (kind === 'pine' ? 0.7 : 0.5) + (random() - 0.5) * 6;
    const by = cy + (random() - 0.5) * crown * 0.5 - (kind === 'pine' ? 0 : Math.abs(i - 2) * -3);
    const r = crown * (kind === 'pine' ? 0.62 : 0.52 + random() * 0.15);
    const color = kind === 'cherry' || blossom ? mixColor(0xf2b4c8, sky, haze * 0.6) : leaf;
    ctx.fillStyle = radial(ctx, bx, by, 1, r * 1.1, [
      [0, css(color, 0.2)],
      [0.6, css(color, -0.04)],
      [1, css(color, -0.28)],
    ], bx - r * 0.3, by - r * 0.35);
    ellipse(ctx, bx, by, r * (kind === 'pine' ? 1.25 : 1.08), r * (kind === 'pine' ? 0.62 : 0.9));
    ctx.fill();
  }
}

function drawRoof(ctx: Ctx, lot: Lot, plan: Plan, sky: number, haze: number): void {
  const { x, w, top, wall } = lot;
  const roofColor = mixColor(plan.profile.roof, sky, haze * 0.7);
  const random = seeded(lot.seed + 31);
  switch (lot.kind) {
    case 'flat': {
      // A coping line, and what stands on the roof: a water tank, a garden with string lights, or nothing.
      ctx.fillStyle = css(wall, 0.28);
      ctx.fillRect(x - 1, top - 4, w + 2, 5);
      const roll = random();
      if (roll < 0.25 && lot.row >= 2) {
        ctx.fillStyle = vGradient(ctx, top - 24, top, [[0, '#a8764a'], [1, '#6e4a2c']]);
        ctx.fillRect(x + w * 0.3, top - 24, 20, 20);
        ctx.fillStyle = '#4a3220';
        ctx.fillRect(x + w * 0.3 + 3, top - 4, 3, 5);
        ctx.fillRect(x + w * 0.3 + 14, top - 4, 3, 5);
        ctx.fillStyle = css(roofColor, -0.2);
        ctx.beginPath();
        ctx.moveTo(x + w * 0.3 - 2, top - 24);
        ctx.lineTo(x + w * 0.3 + 10, top - 32);
        ctx.lineTo(x + w * 0.3 + 22, top - 24);
        ctx.closePath();
        ctx.fill();
      } else if (roll < 0.5 && lot.row >= 3) {
        // Rooftop garden: round shrubs and a string of lights.
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = css(mixColor(0x4f8a3c, sky, haze * 0.6), (random() - 0.5) * 0.3);
          ellipse(ctx, x + 10 + i * (w - 20) / 3, top - 6, 9, 8);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,224,150,0.9)';
        for (let i = 0; i < 7; i++) ellipse(ctx, x + 6 + (i * (w - 12)) / 6, top - 14 + Math.sin(i) * 2, 1.8, 1.8), ctx.fill();
      } else if (roll < 0.7 && lot.row >= 2) {
        ctx.strokeStyle = css(wall, -0.3);
        ctx.lineWidth = 1.6;
        const ax = x + w * 0.6;
        ctx.beginPath();
        ctx.moveTo(ax, top - 4);
        ctx.lineTo(ax, top - 26);
        ctx.moveTo(ax - 7, top - 20);
        ctx.lineTo(ax + 7, top - 20);
        ctx.stroke();
      }
      break;
    }
    case 'pitched':
    case 'mansard': {
      const mansard = lot.kind === 'mansard';
      const h = mansard ? 34 : 30 + random() * 14;
      ctx.fillStyle = vGradient(ctx, top - h, top, [
        [0, css(roofColor, 0.18)],
        [1, css(roofColor, -0.25)],
      ]);
      ctx.beginPath();
      if (mansard) {
        ctx.moveTo(x - 3, top);
        ctx.lineTo(x + 8, top - h);
        ctx.lineTo(x + w - 8, top - h);
        ctx.lineTo(x + w + 3, top);
      } else {
        ctx.moveTo(x - 4, top);
        ctx.lineTo(x + w / 2, top - h);
        ctx.lineTo(x + w + 4, top);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      for (let i = 1; i < 4; i++) ctx.fillRect(x, top - (h * i) / 4, w, 1.4);
      if (mansard) {
        // Dormers: small windows in the roof.
        ctx.fillStyle = css(shade(wall, -0.5), 0, 0.9);
        for (let dx = x + 16; dx < x + w - 18; dx += 26) ctx.fillRect(dx, top - h * 0.7, 8, 11);
      }
      break;
    }
    case 'dome':
    case 'mosque': {
      const r = Math.min(w * 0.42, 34);
      const cx = x + w / 2;
      ctx.fillStyle = vGradient(ctx, top - r, top, [
        [0, css(mixColor(0x7d8fb3, sky, haze * 0.7), 0.2)],
        [1, css(mixColor(0x7d8fb3, sky, haze * 0.7), -0.25)],
      ]);
      ctx.beginPath();
      ctx.arc(cx, top, r, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = css(wall, 0.3);
      ctx.fillRect(cx - 1.4, top - r - 12, 2.8, 14);
      if (lot.kind === 'mosque') {
        // Half domes and two minarets with caps.
        [-1, 1].forEach((d) => {
          const mx = cx + d * (w * 0.5 + 8);
          ctx.fillStyle = vGradient(ctx, top - 96, top, [[0, css(wall, 0.35)], [1, css(wall, 0.05)]]);
          ctx.fillRect(mx - 4, top - 96, 8, 96);
          ctx.fillStyle = css(wall, 0.5);
          ctx.fillRect(mx - 6, top - 68, 12, 4);
          ctx.fillStyle = css(mixColor(0x7d8fb3, sky, haze * 0.7), -0.1);
          ctx.beginPath();
          ctx.moveTo(mx - 6, top - 96);
          ctx.lineTo(mx + 6, top - 96);
          ctx.lineTo(mx, top - 118);
          ctx.closePath();
          ctx.fill();
        });
        ctx.fillStyle = css(mixColor(0x7d8fb3, sky, haze * 0.7), 0.05);
        [-1, 1].forEach((d) => {
          ctx.beginPath();
          ctx.arc(cx + d * r * 0.95, top + 2, r * 0.5, Math.PI, 0);
          ctx.fill();
        });
      }
      break;
    }
    case 'clock': {
      // A tower with a pyramid cap and a clock face.
      const cx = x + w / 2;
      ctx.fillStyle = css(roofColor, -0.1);
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.3, top);
      ctx.lineTo(cx, top - 46);
      ctx.lineTo(cx + w * 0.3, top);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(wall, 0.45);
      ellipse(ctx, cx, top + 24, 9, 9);
      ctx.fill();
      ctx.strokeStyle = '#3a2a1a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, top + 24);
      ctx.lineTo(cx, top + 18);
      ctx.moveTo(cx, top + 24);
      ctx.lineTo(cx + 5, top + 26);
      ctx.stroke();
      break;
    }
    case 'pagoda': {
      // Stacked roofs with upturned eaves, narrowing upward, and a finial.
      const cx = x + w / 2;
      for (let i = 0; i < 4; i++) {
        const lw = w * (0.62 - i * 0.1) + 24;
        const y = top - i * 22;
        ctx.fillStyle = css(roofColor, 0.05 - i * 0.04);
        ctx.beginPath();
        ctx.moveTo(cx - lw / 2 - 10, y + 4);
        ctx.quadraticCurveTo(cx - lw / 2, y - 2, cx - lw / 2 + 8, y - 8);
        ctx.lineTo(cx + lw / 2 - 8, y - 8);
        ctx.quadraticCurveTo(cx + lw / 2, y - 2, cx + lw / 2 + 10, y + 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = css(mixColor(0xb8402a, sky, haze * 0.7), -0.1);
        ctx.fillRect(cx - lw * 0.3, y + 4, lw * 0.6, 14);
      }
      ctx.fillStyle = css(roofColor, -0.2);
      ctx.fillRect(cx - 1.4, top - 100, 2.8, 22);
      break;
    }
    case 'spire':
    case 'prang': {
      const cx = x + w / 2;
      const gold = mixColor(plan.profile.roof === 0xc9a227 ? 0xe8c14a : 0x9aa0a8, sky, haze * 0.6);
      ctx.fillStyle = css(gold, -0.05);
      if (lot.kind === 'prang') {
        // A tiered tower tapering to a point.
        for (let i = 0; i < 4; i++) {
          const lw = w * (0.46 - i * 0.09);
          ctx.fillRect(cx - lw / 2, top - 22 - i * 24, lw, 24);
          ctx.fillStyle = css(gold, 0.2 - i * 0.05);
        }
        ctx.fillStyle = css(gold, 0.1);
        ctx.beginPath();
        ctx.moveTo(cx - 6, top - 118);
        ctx.lineTo(cx, top - 148);
        ctx.lineTo(cx + 6, top - 118);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(cx - 7, top - 62, 14, 62);
        ctx.beginPath();
        ctx.moveTo(cx - 9, top - 62);
        ctx.lineTo(cx, top - 110);
        ctx.lineTo(cx + 9, top - 62);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = css(gold, 0.3);
        ctx.fillRect(cx - 1, top - 124, 2, 16);
      }
      break;
    }
    case 'pyramid': {
      // A stepped temple pyramid.
      const cx = x + w / 2;
      for (let i = 0; i < 5; i++) {
        const lw = w * (1.1 - i * 0.2);
        ctx.fillStyle = css(mixColor(0xb8a88a, sky, haze * 0.7), 0.1 - i * 0.06);
        ctx.fillRect(cx - lw / 2, top - (i + 1) * 14, lw, 15);
      }
      break;
    }
    case 'tower': {
      // A taller block with a crown, an antenna and a lit sign band.
      const cx = x + w / 2;
      ctx.fillStyle = css(wall, 0.25);
      ctx.fillRect(x - 1, top - 5, w + 2, 6);
      ctx.fillRect(cx - w * 0.22, top - 16, w * 0.44, 12);
      ctx.strokeStyle = css(wall, -0.2);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, top - 16);
      ctx.lineTo(cx, top - 44);
      ctx.stroke();
      ctx.fillStyle = '#ff5a48';
      ellipse(ctx, cx, top - 45, 2.2, 2.2);
      ctx.fill();
      break;
    }
    default:
      break;
  }
}

// Paints every lot that touches [left, right] (the strip being painted), row by row, with the water between the
// far shore and the nearer rows for coastal cities.
// One row's lots (bodies, roofs, trees) in their own colours, without the haze between the rows.
function paintRow(ctx: Ctx, plan: Plan, theme: CityTheme, r: number, left: number, right: number): void {
  const sky = theme.sky;
  const haze = ROWS[r].haze;
  plan.lots
    .filter((lot) => lot.row === r && lot.x + lot.w + 140 > left && lot.x - 140 < right)
    .forEach((lot) => {
      if (lot.kind === 'tree' || lot.kind === 'park') {
        paintGreen(ctx, lot, haze, sky);
        return;
      }
      drawBody(ctx, { ...lot, base: footOf(lot, plan) }, haze, sky);
      drawRoof(ctx, lot, plan, sky, haze);
    });
}

// Far rows end at the water line, so the sea reads as lying in front of the far shore.
function footOf(lot: Lot, plan: Plan): number {
  return lot.row === 0 && plan.water ? plan.water.top + 2 : lot.base;
}

// Paints every lot that touches [left, right] (the strip being painted), row by row, with the water between the
// far shore and the nearer rows for coastal cities.
export function paintPanorama(ctx: Ctx, plan: Plan, theme: CityTheme, left: number, right: number): void {
  const sky = theme.sky;
  const hills = plan.profile.hills;
  if (hills !== null) paintHills(ctx, hills, sky, left, right, theme.wall);
  [0, 1, 2, 3, 4].forEach((r) => {
    paintRow(ctx, plan, theme, r, left, right);
    if (r === 0 && plan.water) paintWater(ctx, plan.water, sky, left, right);
    // Haze between the rows: a soft veil, thicker toward the back.
    ctx.fillStyle = vGradient(ctx, ROWS[r].top[0] - 40, ROWS[r].top[1] + 120, [
      [0, rgba(sky, 0)],
      [1, rgba(sky, 0.12 * (1 - r / 5))],
    ]);
    ctx.fillRect(left, ROWS[r].top[0] - 40, right - left, ROWS[r].top[1] - ROWS[r].top[0] + 160);
  });
}

function paintGreen(ctx: Ctx, lot: Lot, haze: number, sky: number): void {
  const tree = lot.tree ?? 'round';
  const size = 70 + (lot.seed % 40);
  const baseY = lot.top + size + 30;
  if (lot.kind === 'park') {
    // A green rise with round trees on it.
    ctx.fillStyle = vGradient(ctx, lot.top, lot.top + 90, [
      [0, css(mixColor(0x6aa04a, sky, haze), 0.1)],
      [1, css(mixColor(0x4a7a36, sky, haze), -0.1)],
    ]);
    ctx.beginPath();
    ctx.moveTo(lot.x - 30, lot.base);
    ctx.quadraticCurveTo(lot.x + lot.w / 2, lot.top - 10, lot.x + lot.w + 30, lot.base);
    ctx.fill();
    for (let i = 0; i < 3; i++) drawTree(ctx, lot.x + 10 + i * (lot.w / 2.4), lot.top + 50 + (i % 2) * 8, 54 + i * 6, tree, haze, sky, lot.seed + i);
    return;
  }
  // A grove: a hump of green with a couple of taller trees standing on it.
  ctx.fillStyle = css(mixColor(LEAF[tree], sky, haze * 0.7), -0.2);
  ctx.beginPath();
  ctx.moveTo(lot.x - 6, lot.base);
  ctx.lineTo(lot.x - 6, baseY);
  ctx.lineTo(lot.x + lot.w + 6, baseY);
  ctx.lineTo(lot.x + lot.w + 6, lot.base);
  ctx.fill();
  const count = tree === 'palm' || tree === 'cypress' ? 2 : 1 + (lot.seed % 2);
  for (let i = 0; i < count; i++) drawTree(ctx, lot.x + lot.w * ((i + 0.5) / count), baseY + 6, size * (0.85 + (i % 2) * 0.25), tree, haze, sky, lot.seed + i * 9);
}

function paintHills(ctx: Ctx, color: number, sky: number, left: number, right: number, seed: number): void {
  const random = seeded(seed + 17);
  const tone = mixColor(color, sky, 0.55);
  ctx.fillStyle = vGradient(ctx, -470, -300, [
    [0, css(tone, 0.12)],
    [1, css(tone, -0.05)],
  ]);
  ctx.beginPath();
  ctx.moveTo(left, -250);
  for (let x = PANORAMA.x0; x <= PANORAMA.x1; x += 40) {
    if (x < left - 80 || x > right + 80) continue;
    const mound = Math.sin(x / 260 + seed) * 26 + Math.sin(x / 97 + seed * 2) * 10 + Math.max(0, Math.sin(x / 620 + seed * 0.3)) * 60;
    ctx.lineTo(x, -342 - mound + (random() - 0.5) * 2);
  }
  ctx.lineTo(right, -250);
  ctx.closePath();
  ctx.fill();
}

function paintWater(ctx: Ctx, water: { top: number; bottom: number }, sky: number, left: number, right: number): void {
  ctx.fillStyle = vGradient(ctx, water.top, water.bottom, [
    [0, css(mixColor(0x6fb4d8, sky, 0.35), 0.1)],
    [1, css(mixColor(0x4a90b8, sky, 0.15), -0.12)],
  ]);
  ctx.fillRect(left, water.top, right - left, water.bottom - water.top);
  // Sparkles and long soft wave lines.
  const random = seeded(Math.round(left) + 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < Math.ceil((right - left) / 22); i++) {
    const x = left + random() * (right - left);
    const y = water.top + 6 + random() * (water.bottom - water.top - 10);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 10 + random() * 16, y);
    ctx.stroke();
  }
  ctx.fillStyle = vGradient(ctx, water.top, water.top + 12, [
    [0, 'rgba(0,0,0,0.18)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(left, water.top, right - left, 12);
}

// How lit a floor of a building is at night: some floors dark, some fully lit, others with a share of rooms lit; a few
// rooms have the cool blue of a television. Decided per floor from the building's own seed.
function nightFloor(lot: Lot, floor: number): { share: number; cool: number } {
  const random = seeded(lot.seed * 31 + floor * 977 + 5);
  const roll = random();
  if (roll < 0.3) return { share: 0, cool: 0 };
  if (roll < 0.55) return { share: 1, cool: 0.1 };
  return { share: 0.25 + random() * 0.45, cool: 0.14 };
}

// The lit windows of the city at night, as a layer of their own (transparent where nothing is lit). Painted from the
// same windows as the daytime buildings, clipped to each building's own face, and hidden wherever a nearer row's
// building, roof or tree stands in front (the nearer rows are painted as masks and erase what lies behind them),
// so no light ever shows in the sky, over the water or on a tree.
export function paintNightWindows(ctx: Ctx, plan: Plan, theme: CityTheme, left: number, right: number): void {
  const mask = document.createElement('canvas');
  mask.width = ctx.canvas.width;
  mask.height = ctx.canvas.height;
  const maskCtx = mask.getContext('2d') as Ctx;
  // The farthest row (hazy, nearly the colour of the sky at night) has no lit windows: they would seem to float.
  const brightness = [0, 0.62, 0.8, 0.95, 1];
  [0, 1, 2, 3, 4].forEach((r) => {
    if (r > 0) {
      // Erase the windows of the rows behind wherever this row's buildings, roofs and trees are.
      maskCtx.setTransform(1, 0, 0, 1, 0, 0);
      maskCtx.clearRect(0, 0, mask.width, mask.height);
      maskCtx.setTransform(ctx.getTransform());
      paintRow(maskCtx, plan, theme, r, left, right);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(mask, 0, 0);
      ctx.restore();
    }
    plan.lots
      .filter((lot) => r > 0 && lot.row === r && lot.kind !== 'tree' && lot.kind !== 'park' && lot.x + lot.w > left - 20 && lot.x < right + 20)
      .forEach((lot) => {
        const foot = footOf(lot, plan);
        // The next building in the row stands in front of the edge of this one.
        const next = plan.lots.find((other) => other.row === r && other.x > lot.x);
        const width = next ? Math.min(lot.w, next.x - lot.x) : lot.w;
        ctx.save();
        ctx.beginPath();
        ctx.rect(lot.x, lot.top, width, foot - lot.top);
        ctx.clip();
        const grid = windows(lot, 0);
        const floors = new Map<number, { share: number; cool: number }>();
        grid.forEach((win) => {
          // The lights only show where the layer lies above everything else: above the terrace's parapet beside and
          // behind the building, and above the plots' roofs elsewhere.
          const besideBuilding = win.x > -60 && win.x < 1140;
          if (besideBuilding ? win.y > -304 : win.y > 70) return;
          if (!floors.has(win.floor)) floors.set(win.floor, nightFloor(lot, win.floor));
          const floor = floors.get(win.floor)!;
          const random = seeded(lot.seed + win.floor * 131 + win.col * 17 + 3);
          if (random() >= floor.share) return;
          const cool = random() < floor.cool;
          const alpha = brightness[r];
          ctx.fillStyle = cool ? `rgba(150,196,255,${0.2 * alpha})` : `rgba(255,200,120,${0.22 * alpha})`;
          ctx.fillRect(win.x - 1.5, win.y - 1.5, 8, 11);
          ctx.fillStyle = cool ? `rgba(176,214,255,${0.95 * alpha})` : `rgba(255,226,160,${0.95 * alpha})`;
          ctx.fillRect(win.x, win.y, 5, 8);
        });
        ctx.restore();
      });
  });
}

// A tree for the swaying sprites: painted with a light veil of haze, standing on (x, baseY).
export function drawSkylineTree(ctx: Ctx, x: number, baseY: number, size: number, kind: TreeKind, sky: number): void {
  drawTree(ctx, x, baseY, size, kind, 0.12, sky, 7, kind === 'cherry');
}

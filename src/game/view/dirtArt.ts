import Phaser from 'phaser';
import { DISHPIT, KITCHEN, TABLES, TERRACE_TABLES, type Point } from './layout';
import { paintTexture, radial, rgba, roundRect, seeded, vGradient, type Ctx } from './paint';

// The mess a busy restaurant collects during the day (GDD 6h): small painted spots spread over the
// room, the kitchen, the dish pit, the cashier desk and the terrace. The staff cleans them at night.

export type DirtRole = 'waiters' | 'chefs' | 'dishwasher' | 'cashier';

export type DirtKind =
  | 'stain'
  | 'stain2'
  | 'footprints'
  | 'spill'
  | 'napkinFloor'
  | 'crumbsFloor'
  | 'cup'
  | 'napkin'
  | 'crumbsTable'
  | 'grease'
  | 'scraps'
  | 'puddle'
  | 'receipts';

export interface DirtSpotDef {
  kind: DirtKind;
  x: number;
  y: number;
  role: DirtRole;
  // Floor spots are mopped (and lie under everything); the rest are wiped.
  floor: boolean;
  depth: number;
  // The table the spot sits on (index into TABLES or TERRACE_TABLES) and whether it is a terrace one.
  table?: number;
  terrace: boolean;
}

// Floor stains lie above the floors' paint (the deck is at -985) and under every person and piece of furniture.
const FLOOR_DEPTH = -900;

function def(kind: DirtKind, role: DirtRole, x: number, y: number, depth: number, extra: Partial<DirtSpotDef> = {}): DirtSpotDef {
  return { kind, role, x, y, depth, floor: false, terrace: false, ...extra };
}

const floorSpot = (kind: DirtKind, role: DirtRole, x: number, y: number, terrace = false) => def(kind, role, x, y, FLOOR_DEPTH, { floor: true, terrace });

// Where the dirt goes. The table items sit just above the cloth and under the plates (depth y + 1.5).
export function dirtSpotDefs(): DirtSpotDef[] {
  const list: DirtSpotDef[] = [
    // Dining floor and the lanes between the tables.
    floorSpot('stain', 'waiters', 550, 735),
    floorSpot('footprints', 'waiters', 300, 985),
    floorSpot('spill', 'waiters', 770, 760),
    floorSpot('napkinFloor', 'waiters', 990, 735),
    floorSpot('crumbsFloor', 'waiters', 550, 960),
    floorSpot('stain2', 'waiters', 880, 965),
    floorSpot('footprints', 'waiters', 345, 880),
    floorSpot('spill', 'waiters', 665, 982),
    floorSpot('crumbsFloor', 'waiters', 770, 865),
    floorSpot('napkinFloor', 'waiters', 440, 985),
    floorSpot('stain', 'waiters', 700, 560),
    floorSpot('footprints', 'waiters', 255, 745),
    floorSpot('spill', 'waiters', 1000, 905),
    floorSpot('crumbsFloor', 'waiters', 410, 562),
  ];
  TABLES.forEach((t, i) => {
    const first: DirtKind = i % 2 === 0 ? 'cup' : 'crumbsTable';
    const second: DirtKind = i % 2 === 0 ? 'napkin' : 'cup';
    list.push(def(first, 'waiters', t.x - 34, t.y - 8, t.y + 1.5, { table: i }));
    list.push(def(second, 'waiters', t.x + 30, t.y - 4, t.y + 1.5, { table: i }));
  });
  // Kitchen: grease on the counter in front of the stoves.
  [610, 725, 840, 930, 1010].forEach((x, i) => list.push(def(i % 2 === 0 ? 'grease' : 'scraps', 'chefs', x, KITCHEN.counterY - 4 + (i % 2) * 4, KITCHEN.counterY + 3)));
  // Dish pit: puddles on the floor in front of it, scraps and splashes on the sink counter.
  list.push(floorSpot('puddle', 'dishwasher', 70, DISHPIT.counterY + 52));
  list.push(floorSpot('puddle', 'dishwasher', 190, DISHPIT.counterY + 62));
  list.push(def('scraps', 'dishwasher', 60, DISHPIT.counterY - 20, DISHPIT.counterY + 3));
  list.push(def('puddle', 'dishwasher', 195, DISHPIT.counterY - 14, DISHPIT.counterY + 3));
  // Cashier desk.
  list.push(def('receipts', 'cashier', 118, 650, 692));
  list.push(def('receipts', 'cashier', 214, 646, 692));
  list.push(def('cup', 'cashier', 236, 662, 692));
  // Terrace deck and tables (only while the terrace is open).
  [
    ['stain', 270, -60],
    ['crumbsFloor', 520, -150],
    ['spill', 780, -30],
    ['napkinFloor', 250, 95],
    ['footprints', 560, 110],
  ].forEach(([kind, x, y]) => list.push(floorSpot(kind as DirtKind, 'waiters', x as number, y as number, true)));
  TERRACE_TABLES.forEach((t, i) => {
    list.push(def(i % 2 === 0 ? 'cup' : 'crumbsTable', 'waiters', t.x - 30, t.y - 8, t.y + 1.5, { table: i, terrace: true }));
    if (i % 2 === 0) list.push(def('napkin', 'waiters', t.x + 28, t.y - 4, t.y + 1.5, { table: i, terrace: true }));
  });
  return list;
}

// The order the spots appear in over the open hours: a seeded shuffle, spread evenly over 0.03-0.95.
export function dirtThresholds(count: number): number[] {
  const random = seeded(20261120);
  const order = Phaser.Utils.Array.NumberArray(0, count - 1) as number[];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.map((rank) => 0.03 + (0.92 * rank) / Math.max(1, count - 1));
}

// --- Painting -----------------------------------------------------------------------------

interface ArtSpec {
  w: number;
  h: number;
  // Anchor inside the texture.
  ox: number;
  oy: number;
  paint: (ctx: Ctx) => void;
}

function blob(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: number, alpha: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = radial(ctx, 0, 0, 0, rx, [
    [0, rgba(color, alpha)],
    [0.65, rgba(color, alpha * 0.75)],
    [1, rgba(color, 0)],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function dots(ctx: Ctx, seed: number, cx: number, cy: number, spreadX: number, spreadY: number, count: number, colors: number[], size: number): void {
  const random = seeded(seed);
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random());
    const x = cx + Math.cos(a) * r * spreadX;
    const y = cy + Math.sin(a) * r * spreadY;
    const s = size * (0.6 + random() * 0.8);
    ctx.fillStyle = rgba(colors[i % colors.length], 0.95);
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.75, random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintStain(ctx: Ctx, variant: number): void {
  const random = seeded(11 + variant);
  blob(ctx, 28, 15, 24, 11, 0x4a2d18, 0.3);
  for (let i = 0; i < 4; i++) blob(ctx, 14 + random() * 28, 8 + random() * 14, 8 + random() * 7, 4 + random() * 3, 0x3d2212, 0.28);
  dots(ctx, 5 + variant, 28, 15, 24, 11, 6, [0x3d2212], 1.4);
}

function paintFootprints(ctx: Ctx): void {
  const print = (x: number, y: number, angle: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = rgba(0x35200f, 0.3);
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-8, 0, 3.6, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  print(12, 20, -0.25);
  print(26, 12, -0.15);
  print(40, 20, -0.3);
}

function paintSpill(ctx: Ctx): void {
  blob(ctx, 25, 15, 22, 10, 0xb26a1c, 0.5);
  blob(ctx, 30, 13, 14, 6, 0xd99a3d, 0.5);
  ctx.fillStyle = rgba(0xffffff, 0.45);
  ctx.beginPath();
  ctx.ellipse(20, 11, 7, 2.2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  dots(ctx, 9, 25, 15, 24, 10, 4, [0xb26a1c], 1.5);
}

function crumpled(ctx: Ctx, cx: number, cy: number, size: number, seed: number): void {
  const random = seeded(seed);
  const points: Point[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const r = size * (0.65 + random() * 0.4);
    points.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.6 });
  }
  ctx.fillStyle = rgba(0x000000, 0.18);
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x + 1.5, p.y + 2) : ctx.lineTo(p.x + 1.5, p.y + 2)));
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, cy - size, cy + size, [
    [0, '#ffffff'],
    [1, '#dcd6c8'],
  ]);
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(0x9a9282, 0.6);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + (random() - 0.5) * size, cy + (random() - 0.5) * size * 0.5);
    ctx.lineTo(cx + (random() - 0.5) * size * 1.2, cy + (random() - 0.5) * size * 0.6);
    ctx.stroke();
  }
}

function paintCup(ctx: Ctx): void {
  // Ring stain, saucer, cup with coffee and a handle.
  blob(ctx, 17, 22, 12, 4, 0x6b3f1d, 0.25);
  ctx.fillStyle = rgba(0x000000, 0.2);
  ctx.beginPath();
  ctx.ellipse(18, 24, 13, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4efe4';
  ctx.beginPath();
  ctx.ellipse(17, 22, 12.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#bdb3a0';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  const body = ctx.createLinearGradient(8, 0, 26, 0);
  body.addColorStop(0, '#d9d2c3');
  body.addColorStop(0.4, '#ffffff');
  body.addColorStop(1, '#cfc7b6');
  ctx.fillStyle = body;
  roundRect(ctx, 9, 9, 16, 12, [2, 2, 7, 7]);
  ctx.fill();
  ctx.strokeStyle = '#d9d2c3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(26, 14.5, 3.6, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.fillStyle = '#e8e0d0';
  ctx.beginPath();
  ctx.ellipse(17, 9, 8, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a2a14';
  ctx.beginPath();
  ctx.ellipse(17, 9.4, 6.4, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();
}

function paintNapkin(ctx: Ctx): void {
  crumpled(ctx, 14, 10, 9, 21);
}

function paintCrumbsTable(ctx: Ctx): void {
  dots(ctx, 31, 18, 12, 14, 5, 9, [0xc99a5b, 0x9a6b35, 0xe2bd82], 1.5);
  ctx.fillStyle = rgba(0xc99a5b, 1);
  roundRect(ctx, 20, 10, 6, 4, 1.5);
  ctx.fill();
}

function paintGrease(ctx: Ctx): void {
  blob(ctx, 25, 14, 20, 8, 0xb9852a, 0.55);
  blob(ctx, 20, 12, 10, 5, 0x8a5a17, 0.45);
  dots(ctx, 41, 25, 14, 22, 9, 8, [0x7a4d12, 0xc8932f], 1.6);
}

function paintScraps(ctx: Ctx): void {
  dots(ctx, 52, 18, 11, 14, 5, 3, [0xc0392b], 2.4);
  dots(ctx, 53, 18, 11, 14, 5, 3, [0x5b8a3a], 2.2);
  dots(ctx, 54, 18, 11, 14, 5, 2, [0xe08a2e], 2.2);
  dots(ctx, 55, 18, 11, 14, 5, 5, [0xd9c8a0], 1.2);
}

function paintPuddle(ctx: Ctx): void {
  blob(ctx, 28, 15, 25, 11, 0x5aa0c8, 0.55);
  blob(ctx, 30, 14, 15, 6, 0x9bd1ea, 0.6);
  ctx.strokeStyle = rgba(0xffffff, 0.75);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(24, 12, 9, 3, -0.1, Math.PI * 1.05, Math.PI * 1.85);
  ctx.stroke();
  ctx.fillStyle = rgba(0xffffff, 0.8);
  [[40, 17, 2.2], [14, 18, 1.6]].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
}

function paintReceipts(ctx: Ctx): void {
  const paper = (x: number, y: number, angle: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = rgba(0x000000, 0.18);
    ctx.fillRect(-9 + 1.5, -5 + 2, 18, 11);
    ctx.fillStyle = '#fbf8ef';
    ctx.fillRect(-9, -5, 18, 11);
    ctx.fillStyle = '#b3aa98';
    for (let i = 0; i < 3; i++) ctx.fillRect(-6, -3 + i * 3, 10 - i * 2, 1);
    ctx.restore();
  };
  paper(14, 12, -0.25);
  paper(26, 10, 0.2);
  [[38, 14], [42, 10]].forEach(([x, y]) => {
    ctx.fillStyle = '#c9962c';
    ctx.beginPath();
    ctx.ellipse(x, y, 3.8, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2cf6b';
    ctx.beginPath();
    ctx.ellipse(x, y - 0.7, 3, 1.9, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

function paintMop(ctx: Ctx): void {
  // Handle from the grip (14, 8) down to the head, then a band and rope strands.
  const grad = ctx.createLinearGradient(12, 0, 17, 0);
  grad.addColorStop(0, '#b9854d');
  grad.addColorStop(1, '#8a5c30');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(14, 8);
  ctx.lineTo(30, 86);
  ctx.stroke();
  ctx.fillStyle = '#6f7f8c';
  roundRect(ctx, 20, 82, 22, 7, 2);
  ctx.fill();
  ctx.strokeStyle = '#d8d2c4';
  ctx.lineWidth = 2.2;
  const random = seeded(7);
  for (let i = 0; i < 9; i++) {
    const x = 22 + i * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, 88);
    ctx.quadraticCurveTo(x + (random() - 0.5) * 6, 98, x + (i - 4) * 1.6, 106);
    ctx.stroke();
  }
}

function paintCloth(ctx: Ctx): void {
  ctx.fillStyle = rgba(0x000000, 0.2);
  roundRect(ctx, 3, 5, 24, 14, 3);
  ctx.fill();
  ctx.fillStyle = '#5aa5d6';
  roundRect(ctx, 2, 3, 24, 14, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 4; i++) ctx.fillRect(5 + i * 6, 3, 3, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(2, 3, 24, 3);
}

function paintCone(ctx: Ctx): void {
  ctx.fillStyle = rgba(0x000000, 0.25);
  ctx.beginPath();
  ctx.ellipse(16, 44, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e0a21b';
  roundRect(ctx, 2, 39, 28, 5, 2);
  ctx.fill();
  const g = ctx.createLinearGradient(6, 0, 26, 0);
  g.addColorStop(0, '#f6c332');
  g.addColorStop(1, '#d99a14');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(12, 4);
  ctx.lineTo(20, 4);
  ctx.lineTo(27, 40);
  ctx.lineTo(5, 40);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fffdf4';
  ctx.beginPath();
  ctx.moveTo(10.6, 14);
  ctx.lineTo(21.4, 14);
  ctx.lineTo(22.6, 21);
  ctx.lineTo(9.4, 21);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(7.8, 28);
  ctx.lineTo(24.2, 28);
  ctx.lineTo(25.4, 34);
  ctx.lineTo(6.6, 34);
  ctx.closePath();
  ctx.fill();
}

function paintSheen(ctx: Ctx): void {
  blob(ctx, 40, 16, 36, 13, 0xffffff, 0.55);
  ctx.fillStyle = rgba(0xffffff, 0.5);
  ctx.beginPath();
  ctx.ellipse(32, 12, 14, 2.5, -0.15, 0, Math.PI * 2);
  ctx.fill();
}

export const DIRT_ART: Record<DirtKind | 'mop' | 'cloth' | 'cone' | 'sheen', ArtSpec> = {
  stain: { w: 56, h: 30, ox: 28, oy: 15, paint: (c) => paintStain(c, 0) },
  stain2: { w: 56, h: 30, ox: 28, oy: 15, paint: (c) => paintStain(c, 1) },
  footprints: { w: 54, h: 30, ox: 27, oy: 15, paint: paintFootprints },
  spill: { w: 50, h: 30, ox: 25, oy: 15, paint: paintSpill },
  napkinFloor: { w: 28, h: 20, ox: 14, oy: 10, paint: paintNapkin },
  crumbsFloor: { w: 40, h: 24, ox: 20, oy: 12, paint: paintCrumbsTable },
  cup: { w: 36, h: 28, ox: 17, oy: 22, paint: paintCup },
  napkin: { w: 28, h: 20, ox: 14, oy: 10, paint: paintNapkin },
  crumbsTable: { w: 36, h: 24, ox: 18, oy: 12, paint: paintCrumbsTable },
  grease: { w: 50, h: 28, ox: 25, oy: 14, paint: paintGrease },
  scraps: { w: 36, h: 22, ox: 18, oy: 11, paint: paintScraps },
  puddle: { w: 56, h: 30, ox: 28, oy: 15, paint: paintPuddle },
  receipts: { w: 50, h: 26, ox: 25, oy: 13, paint: paintReceipts },
  mop: { w: 52, h: 112, ox: 14, oy: 8, paint: paintMop },
  cloth: { w: 30, h: 22, ox: 15, oy: 10, paint: paintCloth },
  cone: { w: 32, h: 48, ox: 16, oy: 44, paint: paintCone },
  sheen: { w: 80, h: 32, ox: 40, oy: 16, paint: paintSheen },
};

export function dirtTexture(scene: Phaser.Scene, kind: keyof typeof DIRT_ART): string {
  const spec = DIRT_ART[kind];
  return paintTexture(scene, `dirt-${kind}`, spec.w, spec.h, spec.paint);
}

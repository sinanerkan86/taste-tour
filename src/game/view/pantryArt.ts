import { type Ctx, ellipse, floorShadow, hGradient, paintTexture, radial, roundRect, vGradient } from './paint';
import type Phaser from 'phaser';

// Art of the pantry: a wooden shelf unit against the kitchen's back wall whose crates follow the
// stock (see PANTRY_CRATES), and the crate a delivery worker carries in. Drawn as real objects
// seen from a little above: shelf boards with a lit top face and a dark front edge, crates with
// slats and a rim, produce as shaded balls.

// Crate slots on the shelf: two per board, three boards (the bottom one fills first).
export const PANTRY_CRATES = 6;
// The shelf's size in world units, and its origin (bottom middle, on the floor).
export const SHELF = { width: 92, height: 160, boardYs: [60, 104, 148] } as const;

// Produce on the crates: the colour of each kind (tomato, carrot, aubergine, greens, pepper, lemon).
const PRODUCE: [string, string][] = [
  ['#ff7a6b', '#b8261f'],
  ['#ffb34d', '#d9680f'],
  ['#9a6bd0', '#5a2f8f'],
  ['#8fdc62', '#3f8f2e'],
  ['#ffd84d', '#d19a00'],
  ['#ffd0a0', '#e0a040'],
];

// A crate standing on a board at (cx, base): slatted box with a rim, filled with produce or empty.
function crate(ctx: Ctx, cx: number, base: number, kind: number, filled: boolean): void {
  const w = 34;
  const h = 22;
  const x = cx - w / 2;
  const top = base - h;
  floorShadow(ctx, cx + 2, base, w * 0.6, 5, 0.3);
  if (filled) {
    // Produce heaped above the rim.
    const [light, dark] = PRODUCE[kind % PRODUCE.length];
    for (const [px, py, r] of [[-10, -3, 6.5], [0, -6, 7.5], [10, -3, 6.5], [-4, -1, 6], [6, -1, 6]] as const) {
      ctx.fillStyle = radial(ctx, cx + px, top + py, 0, r, [
        [0, light],
        [1, dark],
      ], cx + px - r * 0.3, top + py - r * 0.35);
      ellipse(ctx, cx + px, top + py, r, r * 0.95);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,20,5,0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    if (kind % PRODUCE.length === 3 || kind % PRODUCE.length === 1) {
      // Leafy tops.
      ctx.fillStyle = '#4f9f3a';
      for (const lx of [-8, 0, 8]) {
        ctx.beginPath();
        ctx.ellipse(cx + lx, top - 9, 2.6, 7, lx * 0.04, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // The empty crate's dark inside, seen from above.
    ctx.fillStyle = '#4a2c14';
    roundRect(ctx, x + 2, top - 3, w - 4, 8, 3);
    ctx.fill();
  }
  // Box front with a lit top rim.
  ctx.fillStyle = hGradient(ctx, x, x + w, [
    [0, '#e0ac70'],
    [1, '#a8723a'],
  ]);
  roundRect(ctx, x, top + 3, w, h - 3, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,35,15,0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(70,40,15,0.5)';
  ctx.fillRect(x + 1, top + 10, w - 2, 1.6);
  ctx.fillRect(x + 1, top + 16, w - 2, 1.6);
  ctx.fillStyle = 'rgba(255,240,210,0.65)';
  ctx.fillRect(x + 1, top + 3, w - 2, 2.4);
}

// The shelf unit with `count` (0..PANTRY_CRATES) crates on it.
export function pantryShelfTexture(scene: Phaser.Scene, count: number): string {
  const pad = 14;
  return paintTexture(scene, `pantry-shelf-${count}`, SHELF.width + pad * 2, SHELF.height + pad, (ctx) => {
    ctx.translate(pad, 0);
    const { width, height, boardYs } = SHELF;
    floorShadow(ctx, width / 2 + 4, height + 2, width * 0.62, 9, 0.35);
    // Back board in the shadow between the posts.
    ctx.fillStyle = vGradient(ctx, 4, height, [
      [0, '#7a5a3c'],
      [1, '#5a3f28'],
    ]);
    roundRect(ctx, 4, 6, width - 8, height - 8, 3);
    ctx.fill();
    // Posts: lit left, shaded right, with a cap.
    for (const px of [0, width - 9]) {
      ctx.fillStyle = hGradient(ctx, px, px + 9, [
        [0, '#d9a56a'],
        [0.6, '#a8723a'],
        [1, '#7d5028'],
      ]);
      ctx.fillRect(px, 2, 9, height - 2);
      ctx.strokeStyle = 'rgba(50,28,10,0.6)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px, 2, 9, height - 2);
      ctx.fillStyle = 'rgba(255,235,200,0.6)';
      ctx.fillRect(px + 1, 2, 9 - 2, 2.4);
    }
    // Boards: the top face shows (seen from above), then the front edge.
    boardYs.forEach((by) => {
      ctx.fillStyle = vGradient(ctx, by - 9, by, [
        [0, '#e8bd86'],
        [1, '#c8935a'],
      ]);
      ctx.beginPath();
      ctx.moveTo(2, by - 9);
      ctx.lineTo(width - 2, by - 9);
      ctx.lineTo(width, by);
      ctx.lineTo(0, by);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = hGradient(ctx, 0, width, [
        [0, '#a8723a'],
        [1, '#7d5028'],
      ]);
      ctx.fillRect(0, by, width, 6);
      ctx.strokeStyle = 'rgba(50,28,10,0.65)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(0, by, width, 6);
    });
    // Crates: the bottom board first, left to right. With an empty pantry one empty crate stays.
    const ordered = [...Array(PANTRY_CRATES).keys()].map((i) => ({
      cx: i % 2 === 0 ? width * 0.3 : width * 0.7,
      base: boardYs[2 - Math.floor(i / 2)] - 1,
    }));
    // Back to front: the upper boards first so lower crates overlap them correctly.
    const toDraw = [...ordered].map((s, i) => ({ ...s, i })).sort((a, b) => a.base - b.base);
    for (const s of toDraw) {
      if (s.i < count) crate(ctx, s.cx, s.base, s.i, true);
      else if (count === 0 && s.i === 0) crate(ctx, s.cx, s.base, 0, false);
    }
  });
}

// The crate a delivery worker carries (empty-handed hands hold it in front of the chest).
export function carriedCrateTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'pantry-carried-crate', 56, 52, (ctx) => {
    ctx.translate(28, 46);
    crate(ctx, 0, 0, 3, true);
  });
}

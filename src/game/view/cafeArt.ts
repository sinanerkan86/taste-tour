import { FONT } from '../config';
import { type Ctx, ellipse, floorShadow, hGradient, paintTexture, radial, roundRect, seeded, vGradient, css } from './paint';
import { BAKERY_WINDOW, CREAM, GOLD, HOUSE_HEIGHT, SHOP_TOP, TERRACOTTA } from './plotArt';
import type Phaser from 'phaser';

// Art of the sidewalk cafe on the left plot (see Cafe.ts): the shop's ground floor (open, or rented-out with
// its shutter down), the coffee bar's counter with the espresso machine and the pastry case, string lights,
// planters, the chalkboard, the bubbles and the latte heart. The upper floors are the bakery's house
// (paintBakery with a cup on the medallions). Everything is painted in the shop's local coordinates unless a
// comment says otherwise: x from the house's left edge, y from HOUSE_TOP.

const ESPRESSO = 0x3b2418;
const RED = 0xd8342a;
const MILK = 0xf6e7c8;
export const CAFE_WIN = BAKERY_WINDOW;
// The counter's top edge inside the window, and where the barista's feet stand (behind the counter).
export const COUNTER_TOP = CAFE_WIN.y + 84;
export const BARISTA_FEET_Y = CAFE_WIN.y + 112;
const W = 440;
const PLINTH = HOUSE_HEIGHT - 28;
const DOOR = { x: 296, w: 100, top: SHOP_TOP + 120 };

// --- The ground floor ----------------------------------------------------------------------

// A coffee cup medallion in relief, on the upper floors (the bakery's has wheat).
export function paintCupMedallion(ctx: Ctx, cx: number, cy: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ellipse(ctx, cx + 3, cy + 4, 40, 40);
  ctx.fill();
  ctx.fillStyle = radial(ctx, cx, cy, 2, 42, [[0, css(GOLD, 0.35)], [1, css(GOLD, -0.3)]], cx - 12, cy - 14);
  ellipse(ctx, cx, cy, 40, 40);
  ctx.fill();
  ctx.fillStyle = css(ESPRESSO, 0.05);
  ellipse(ctx, cx, cy, 31, 31);
  ctx.fill();
  paintCup(ctx, cx, cy + 6, 1.15, css(GOLD, 0.25));
}

// A cup with a saucer and three wisps of steam, drawn around (cx, cy) (the cup's middle).
function paintCup(ctx: Ctx, cx: number, cy: number, scale: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-13, -8);
  ctx.lineTo(13, -8);
  ctx.quadraticCurveTo(12, 10, 0, 10);
  ctx.quadraticCurveTo(-12, 10, -13, -8);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(14, -1, 6, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.fillRect(-17, 12, 34, 2.4);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  [-6, 0, 6].forEach((x, i) => {
    ctx.beginPath();
    ctx.moveTo(x, -13);
    ctx.quadraticCurveTo(x + 3, -18 - i, x, -23 - (i % 2) * 2);
    ctx.stroke();
  });
  ctx.restore();
}

// The fascia board over the shop: dark wood, a cream border, the cup emblem and the name.
function paintFascia(ctx: Ctx, faded: boolean): void {
  const top = SHOP_TOP;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(8, top + 4, W - 16, 62);
  ctx.fillStyle = vGradient(ctx, top, top + 60, [[0, css(ESPRESSO, 0.2)], [1, css(ESPRESSO, -0.2)]]);
  roundRect(ctx, 6, top, W - 12, 60, 5);
  ctx.fill();
  ctx.strokeStyle = faded ? css(MILK, -0.3) : css(MILK, -0.02);
  ctx.lineWidth = 2.4;
  roundRect(ctx, 12, top + 6, W - 24, 48, 3);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(8, top + 1, W - 16, 1.5);
  if (faded) {
    // The old sign's ghost: pale letters where the name was taken down.
    ctx.fillStyle = 'rgba(246,231,200,0.16)';
    for (let i = 0; i < 5; i++) roundRect(ctx, W / 2 - 100 + i * 42, top + 18, 30, 24, 4), ctx.fill();
    return;
  }
  paintCup(ctx, W / 2 - 92, top + 32, 0.9, css(GOLD, 0.15));
  paintCup(ctx, W / 2 + 92, top + 32, 0.9, css(GOLD, 0.15));
  ctx.font = `bold 40px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText('CAFÉ', W / 2, top + 33);
  ctx.fillStyle = vGradient(ctx, top + 14, top + 52, [[0, '#fff6d8'], [1, '#f0c870']]);
  ctx.fillText('CAFÉ', W / 2, top + 33);
  // Little lamps over the fascia (their glow is added at night, see Cafe).
  [60, W - 60].forEach((lx) => {
    ctx.fillStyle = '#2a2018';
    ctx.fillRect(lx - 1.5, top - 12, 3, 12);
    ctx.fillStyle = vGradient(ctx, top - 22, top - 10, [[0, '#3d3026'], [1, '#1c140e']]);
    roundRect(ctx, lx - 14, top - 22, 28, 12, [8, 8, 2, 2]);
    ctx.fill();
  });
}

// A striped awning in the restaurant's red and cream over the window and the door, with a scalloped valance.
function paintAwning(ctx: Ctx): void {
  const awnTop = SHOP_TOP + 66;
  const awnBottom = awnTop + 52;
  const stripes = 11;
  const stripe = (W - 24) / stripes;
  for (let i = 0; i < stripes; i++) {
    const x0 = 12 + i * stripe;
    const color = i % 2 === 0 ? RED : MILK;
    ctx.fillStyle = vGradient(ctx, awnTop, awnBottom - 14, [[0, css(color, -0.22)], [1, css(color, 0.06)]]);
    ctx.beginPath();
    ctx.moveTo(x0 + 3 + (i - 5) * 0.6, awnTop);
    ctx.lineTo(x0 + stripe - 3 + (i - 5) * 0.6, awnTop);
    ctx.lineTo(x0 + stripe, awnBottom - 14);
    ctx.lineTo(x0, awnBottom - 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, awnBottom - 14, awnBottom + 14, [[0, css(color, 0.08)], [1, css(color, -0.22)]]);
    ctx.beginPath();
    ctx.moveTo(x0, awnBottom - 14);
    ctx.lineTo(x0 + stripe, awnBottom - 14);
    ctx.lineTo(x0 + stripe, awnBottom + 4);
    ctx.quadraticCurveTo(x0 + stripe / 2, awnBottom + 22, x0, awnBottom + 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(12, awnBottom - 15, W - 24, 1.6);
  ctx.fillStyle = vGradient(ctx, awnBottom + 8, awnBottom + 54, [[0, 'rgba(10,5,0,0.5)'], [1, 'rgba(10,5,0,0)']]);
  ctx.fillRect(12, awnBottom + 8, W - 24, 46);
}

// The window's frame, the warm interior (back wall with shelves of cups and jars, a chalk menu, pendant lamps
// and a hanging plant) and the door. The counter and its machines are a separate layer (cafeFrontTexture).
function paintOpenShop(ctx: Ctx, random: () => number): void {
  paintFascia(ctx, false);
  const win = CAFE_WIN;
  ctx.fillStyle = css(ESPRESSO, -0.25);
  roundRect(ctx, win.x - 8, win.y - 8, win.w + 16, win.h + 16, 6);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, win.y, win.y + win.h, [[0, '#ffe2ae'], [1, '#e2a867']]);
  ctx.fillRect(win.x, win.y, win.w, win.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(win.x, win.y, win.w, win.h);
  ctx.clip();
  // Subway tiles on the back wall.
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  for (let ty = win.y; ty < win.y + win.h; ty += 14) {
    for (let tx = win.x + (Math.floor((ty - win.y) / 14) % 2) * 11; tx < win.x + win.w; tx += 22) ctx.fillRect(tx + 1, ty + 1, 20, 12);
  }
  // Two shelves of cups and jars on the right half, a chalk menu board on the left half.
  [0.2, 0.46].forEach((f, row) => {
    const sy = win.y + win.h * f;
    ctx.fillStyle = vGradient(ctx, sy, sy + 6, [[0, '#7a4e2a'], [1, '#4a2e18']]);
    ctx.fillRect(win.x + 120, sy, win.w - 126, 6);
    for (let i = 0; i < 6; i++) {
      const bx = win.x + 134 + i * 19 + (random() - 0.5) * 3;
      if ((i + row) % 3 === 2) {
        // A jar of beans.
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        roundRect(ctx, bx - 6, sy - 17, 12, 17, 3);
        ctx.fill();
        ctx.fillStyle = '#5a3418';
        roundRect(ctx, bx - 5, sy - 12, 10, 11, 2);
        ctx.fill();
        ctx.fillStyle = '#c0392b';
        ctx.fillRect(bx - 6, sy - 19, 12, 3);
      } else {
        ctx.fillStyle = row === 0 ? '#f7f0e0' : css(RED, 0.05);
        ctx.beginPath();
        ctx.moveTo(bx - 6, sy - 11);
        ctx.lineTo(bx + 6, sy - 11);
        ctx.quadraticCurveTo(bx + 5, sy, bx, sy);
        ctx.quadraticCurveTo(bx - 5, sy, bx - 6, sy - 11);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(bx - 6, sy - 11, 12, 2);
      }
    }
  });
  // The chalk menu: a dark board with a wooden frame and a few lines of "writing" and a doodled cup.
  ctx.fillStyle = '#5a3a20';
  roundRect(ctx, win.x + 10, win.y + 10, 100, 62, 4);
  ctx.fill();
  ctx.fillStyle = '#26332f';
  ctx.fillRect(win.x + 14, win.y + 14, 92, 54);
  ctx.strokeStyle = 'rgba(245,245,235,0.8)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  [0, 1, 2, 3].forEach((i) => {
    ctx.beginPath();
    ctx.moveTo(win.x + 20, win.y + 26 + i * 11);
    ctx.lineTo(win.x + 20 + 34 + (i % 2) * 12, win.y + 26 + i * 11);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(win.x + 84, win.y + 26 + i * 11);
    ctx.lineTo(win.x + 98, win.y + 26 + i * 11);
    ctx.stroke();
  });
  ctx.strokeStyle = 'rgba(255,214,120,0.9)';
  ctx.beginPath();
  ctx.moveTo(win.x + 20, win.y + 20);
  ctx.lineTo(win.x + 58, win.y + 20);
  ctx.stroke();
  // Pendant lamps with warm shades and a soft pool of light under each.
  [win.x + 70, win.x + 170, win.x + 226].forEach((lx, i) => {
    const drop = i === 0 ? 18 : 12;
    ctx.fillStyle = radial(ctx, lx, win.y + drop + 22, 2, 48, [[0, 'rgba(255,236,170,0.65)'], [1, 'rgba(255,236,170,0)']]);
    ctx.fillRect(lx - 50, win.y + drop - 10, 100, 100);
    ctx.strokeStyle = '#3a2a1c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx, win.y);
    ctx.lineTo(lx, win.y + drop);
    ctx.stroke();
    ctx.fillStyle = vGradient(ctx, win.y + drop, win.y + drop + 14, [[0, '#d9a441'], [1, '#8a5a1e']]);
    ctx.beginPath();
    ctx.moveTo(lx - 5, win.y + drop);
    ctx.lineTo(lx + 5, win.y + drop);
    ctx.lineTo(lx + 11, win.y + drop + 13);
    ctx.lineTo(lx - 11, win.y + drop + 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3c2';
    ellipse(ctx, lx, win.y + drop + 14, 7, 2.4);
    ctx.fill();
  });
  // A hanging plant in the left corner.
  ctx.strokeStyle = '#3a2a1c';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(win.x + 120, win.y);
  ctx.lineTo(win.x + 120, win.y + 14);
  ctx.stroke();
  ctx.fillStyle = css(TERRACOTTA, 0.05);
  roundRect(ctx, win.x + 112, win.y + 14, 16, 12, 3);
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = random() < 0.5 ? '#4f8a3c' : '#6aa24a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(win.x + 116 + random() * 8, win.y + 18);
    ctx.quadraticCurveTo(win.x + 112 + random() * 16, win.y + 34, win.x + 112 + random() * 16, win.y + 38 + random() * 16);
    ctx.stroke();
  }
  ctx.restore();
  // Sill, stone apron under the window and a lit glass front over the door's inner side.
  ctx.fillStyle = vGradient(ctx, win.y + win.h + 8, PLINTH, [[0, css(ESPRESSO, 0.12)], [1, css(ESPRESSO, -0.3)]]);
  ctx.fillRect(win.x - 8, win.y + win.h + 8, win.w + 16, PLINTH - (win.y + win.h + 8));
  for (let tx = win.x - 8; tx < win.x + win.w + 8; tx += 22) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(tx, win.y + win.h + 8, 10, PLINTH - (win.y + win.h + 8));
  }
  ctx.fillStyle = css(CREAM, 0.3);
  ctx.fillRect(win.x - 12, win.y + win.h + 4, win.w + 24, 8);
  paintAwning(ctx);
  paintDoor(ctx, true);
}

// The glass door with a brass handle; open: warm light and an "open" sign, closed: dark glass.
function paintDoor(ctx: Ctx, lit: boolean): void {
  const dx = DOOR.x;
  const dTop = DOOR.top;
  const dw = DOOR.w;
  ctx.fillStyle = css(ESPRESSO, -0.28);
  roundRect(ctx, dx - 8, dTop - 8, dw + 16, PLINTH - dTop + 8, [dw / 2 + 8, dw / 2 + 8, 0, 0]);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, dTop, PLINTH, [[0, css(RED, -0.1)], [1, css(RED, -0.4)]]);
  roundRect(ctx, dx, dTop, dw, PLINTH - dTop, [dw / 2, dw / 2, 0, 0]);
  ctx.fill();
  ctx.fillStyle = lit ? vGradient(ctx, dTop + 12, dTop + 150, [[0, '#ffe8b8'], [1, '#e0aa66']]) : vGradient(ctx, dTop + 12, dTop + 150, [[0, '#3a4a54'], [1, '#1f2b33']]);
  roundRect(ctx, dx + 12, dTop + 12, dw - 24, 142, [dw / 2 - 12, dw / 2 - 12, 4, 4]);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(dx + 16, dTop + 150);
  ctx.lineTo(dx + 40, dTop + 20);
  ctx.lineTo(dx + 54, dTop + 20);
  ctx.lineTo(dx + 30, dTop + 150);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = css(RED, -0.35);
  ctx.fillRect(dx + dw / 2 - 1.5, dTop + 12, 3, 142);
  ctx.fillStyle = vGradient(ctx, dTop + 168, dTop + 184, [[0, '#f6d27a'], [1, '#a8782a']]);
  roundRect(ctx, dx + dw - 24, dTop + 160, 6, 34, 3);
  ctx.fill();
  if (lit) {
    ctx.fillStyle = css(RED, 0.1);
    roundRect(ctx, dx + dw / 2 - 20, dTop + 64, 40, 24, 4);
    ctx.fill();
    ctx.fillStyle = '#f7f0e0';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OPEN', dx + dw / 2, dTop + 77);
  }
  ctx.fillStyle = vGradient(ctx, PLINTH - 6, PLINTH + 4, [[0, css(CREAM, 0.1)], [1, css(CREAM, -0.3)]]);
  ctx.fillRect(dx - 12, PLINTH - 6, dw + 24, 10);
}

// A corrugated roller shutter over the whole shop front, down to the plinth (the shop is closed or rented out).
export const SHUTTER = { x: 10, top: SHOP_TOP + 62, w: W - 20, h: PLINTH - (SHOP_TOP + 62) };
// The same shutter over the door alone, which comes down at closing time (the window stays lit for the cleaning).
export const DOOR_SHUTTER = { x: DOOR.x - 12, top: DOOR.top - 14, w: DOOR.w + 24, h: PLINTH - (DOOR.top - 14) };
function paintShutter(ctx: Ctx, rect: { x: number; top: number; w: number; h: number } = SHUTTER, rolled = 1): void {
  const { x, top, w, h } = rect;
  const down = h * rolled;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, top, w, down);
  ctx.clip();
  ctx.fillStyle = hGradient(ctx, x, x + w, [[0, '#80878c'], [0.5, '#a3abb0'], [1, '#6d747a']]);
  ctx.fillRect(x, top, w, h);
  // Horizontal slats: each a lit top edge and a dark underside.
  for (let y = top; y < top + h; y += 9) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x, y, w, 1.6);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x, y + 6.4, w, 2.6);
  }
  // Guide rails and a handle plate.
  ctx.fillStyle = '#4a5157';
  ctx.fillRect(x, top, 7, h);
  ctx.fillRect(x + w - 7, top, 7, h);
  ctx.restore();
  ctx.fillStyle = vGradient(ctx, top + down - 8, top + down + 2, [[0, '#9aa2a8'], [1, '#4a5157']]);
  ctx.fillRect(x, top + down - 8, w, 10);
  ctx.fillStyle = '#e8b730';
  ctx.fillRect(x + w / 2 - 30, top + down - 6, 60, 4);
}

// A shop for rent: the old sign's ghost, the shutter down with a splash of graffiti and curling flyers, a pot of
// something that has gone wild on the step. The FOR RENT board hangs in front (a separate object, see Cafe).
function paintRentedShop(ctx: Ctx, random: () => number): void {
  paintFascia(ctx, true);
  paintShutter(ctx);
  // A rolled-up awning box under the fascia.
  ctx.fillStyle = vGradient(ctx, SHOP_TOP + 62, SHOP_TOP + 80, [[0, '#5a4a40'], [1, '#2e241e']]);
  roundRect(ctx, 14, SHOP_TOP + 60, W - 28, 18, 8);
  ctx.fill();
  // Graffiti heart and a sun, in friendly colours, on the shutter.
  ctx.save();
  ctx.translate(120, SHOP_TOP + 140);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#ff5a8a';
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(-30, -8, -14, -34, 0, -16);
  ctx.bezierCurveTo(14, -34, 30, -8, 0, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(318, SHOP_TOP + 150);
  ctx.strokeStyle = '#ffd24a';
  ctx.fillStyle = '#ffd24a';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ellipse(ctx, 0, 0, 13, 13);
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 19, Math.sin(a) * 19);
    ctx.lineTo(Math.cos(a) * 28, Math.sin(a) * 28);
    ctx.stroke();
  }
  ctx.restore();
  // Flyers taped to the wall beside the shutter and one curling at a corner.
  ['#f7f0e0', '#ffe9a8', '#cfe8f2'].forEach((c, i) => {
    ctx.save();
    ctx.translate(26 + i * 4, SHOP_TOP + 190 + i * 14);
    ctx.rotate((random() - 0.5) * 0.3);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(2, 2, 24, 30);
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 24, 30);
    ctx.fillStyle = 'rgba(40,40,40,0.5)';
    ctx.fillRect(4, 6, 16, 2);
    ctx.fillRect(4, 12, 12, 2);
    ctx.restore();
  });
}

// The shop house's ground floor: the open cafe, or the rented-out shopfront.
export function paintCafeShop(open: boolean): (ctx: Ctx, random: () => number) => void {
  return open ? paintOpenShop : paintRentedShop;
}

// --- The counter layer (in front of the barista) ---------------------------------------------

// The coffee bar seen through the window: a wooden counter with a tiled front, an espresso machine at its left,
// a pastry case at its right, stacked cups, and a few diagonals of glass shine over the whole window.
// Origin: the window's top-left corner (CAFE_WIN.x, CAFE_WIN.y).
export function cafeFrontTexture(scene: Phaser.Scene): string {
  const win = CAFE_WIN;
  return paintTexture(scene, 'cafe-front2', win.w, win.h, (ctx) => {
    const top = COUNTER_TOP - win.y;
    const random = seeded(7);
    // The counter: a lit wooden top and a front of green-grey tiles with a copper rail.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, top + 2, win.w, 8);
    ctx.fillStyle = vGradient(ctx, top - 4, top + 8, [[0, '#d9a066'], [1, '#8f5a2c']]);
    ctx.fillRect(0, top - 4, win.w, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(0, top - 4, win.w, 1.4);
    ctx.fillStyle = vGradient(ctx, top + 8, win.h, [[0, '#4b7f78'], [1, '#2c524d']]);
    ctx.fillRect(0, top + 8, win.w, win.h - top - 8);
    for (let ty = top + 8; ty < win.h; ty += 12) {
      for (let tx = (Math.floor((ty - top) / 12) % 2) * 9; tx < win.w; tx += 18) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(tx + 1, ty + 1, 16, 10);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(tx + 1, ty + 9, 16, 2);
      }
    }
    ctx.fillStyle = vGradient(ctx, win.h - 8, win.h, [[0, '#d99a58'], [1, '#8a5a2a']]);
    ctx.fillRect(0, win.h - 8, win.w, 8);
    // Espresso machine on the left half of the counter: a chrome body with a red stripe, two group heads, gauges,
    // a drip tray and two cups under the spouts. Its steam wand is on the right (the steam itself is animated).
    const mx = 18;
    const mw = 74;
    const mh = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(ctx, mx + mw / 2 + 3, top - 2, mw / 2 + 4, 4);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, mx, mx + mw, [[0, '#8f979d'], [0.3, '#f2f5f7'], [0.7, '#c5ccd1'], [1, '#7b838a']]);
    roundRect(ctx, mx, top - mh, mw, mh - 4, 5);
    ctx.fill();
    ctx.fillStyle = css(RED, 0);
    ctx.fillRect(mx + 2, top - mh + 11, mw - 4, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(mx + 2, top - mh + 11, mw - 4, 1.4);
    [mx + 14, mx + 30].forEach((gx) => {
      ctx.fillStyle = '#fff6e0';
      ellipse(ctx, gx, top - mh + 28, 5, 5);
      ctx.fill();
      ctx.strokeStyle = '#4a5157';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gx, top - mh + 28);
      ctx.lineTo(gx + 2.5, top - mh + 25);
      ctx.stroke();
    });
    [mx + 44, mx + 62].forEach((gx) => {
      ctx.fillStyle = '#3a3f44';
      roundRect(ctx, gx - 5, top - 17, 10, 8, 2);
      ctx.fill();
      ctx.fillStyle = '#9aa2a8';
      ctx.fillRect(gx - 1.5, top - 9, 3, 4);
      ctx.fillStyle = '#fff';
      roundRect(ctx, gx - 6, top - 4.5, 12, 6, 2);
      ctx.fill();
    });
    ctx.fillStyle = '#2b2f33';
    ctx.fillRect(mx + 38, top - 6, 32, 3);
    // Cups stacked beside the machine and a row of take-away cups.
    [0, 1, 2].forEach((i) => {
      ctx.fillStyle = i % 2 === 0 ? '#f7f0e0' : css(RED, 0.1);
      roundRect(ctx, mx + 84, top - 7 - i * 6, 14, 7, 2);
      ctx.fill();
    });
    // Pastry case on the right half: a glass box with two shelves of croissants, tarts and a little cake.
    const cx = 138;
    const cw = 104;
    const ch = 52;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(ctx, cx + cw / 2 + 3, top - 2, cw / 2 + 4, 4);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, top - ch, top, [[0, '#fff3da'], [1, '#e4b878']]);
    roundRect(ctx, cx + 3, top - ch + 3, cw - 6, ch - 3, 3);
    ctx.fill();
    [0.45, 0.78].forEach((f, row) => {
      const sy = top - ch + ch * f;
      ctx.fillStyle = 'rgba(120,80,40,0.5)';
      ctx.fillRect(cx + 4, sy, cw - 8, 2);
      for (let i = 0; i < 5; i++) {
        const px = cx + 14 + i * 19;
        const kind = (i + row) % 3;
        if (kind === 0) {
          ctx.fillStyle = '#d99a48';
          ctx.beginPath();
          ctx.ellipse(px, sy - 5, 8, 4.5, -0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(120,70,20,0.5)';
          ctx.lineWidth = 1;
          for (let k = -1; k <= 1; k++) {
            ctx.beginPath();
            ctx.moveTo(px + k * 3 - 1, sy - 9);
            ctx.lineTo(px + k * 3 + 1, sy - 1);
            ctx.stroke();
          }
        } else if (kind === 1) {
          ctx.fillStyle = '#e8c070';
          roundRect(ctx, px - 7, sy - 6, 14, 6, 2);
          ctx.fill();
          ctx.fillStyle = random() < 0.5 ? '#d9467a' : '#c0392b';
          ellipse(ctx, px, sy - 7, 4.4, 2.6);
          ctx.fill();
        } else {
          ctx.fillStyle = '#fbe6ef';
          roundRect(ctx, px - 6, sy - 10, 12, 10, 2);
          ctx.fill();
          ctx.fillStyle = '#e85a7a';
          ctx.fillRect(px - 6, sy - 10, 12, 3);
          ctx.fillStyle = '#c0392b';
          ellipse(ctx, px, sy - 11, 2.2, 2.2);
          ctx.fill();
        }
      }
    });
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(cx + 8, top);
    ctx.lineTo(cx + 24, top - ch);
    ctx.lineTo(cx + 40, top - ch);
    ctx.lineTo(cx + 24, top);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, cx + 3, top - ch + 3, cw - 6, ch - 3, 3);
    ctx.stroke();
    // Diagonal glass shine over the whole window.
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    [[30, 70], [150, 40]].forEach(([x, w]) => {
      ctx.beginPath();
      ctx.moveTo(x, win.h);
      ctx.lineTo(x + w * 0.9, 0);
      ctx.lineTo(x + w * 0.9 + 14, 0);
      ctx.lineTo(x + 14, win.h);
      ctx.closePath();
      ctx.fill();
    });
  });
}

// --- Pavement furniture ----------------------------------------------------------------------

// A string of warm bulbs swagged across the shop front. Origin: the left end's anchor (0, 0); width 440.
export function cafeLightsTexture(scene: Phaser.Scene, glow: boolean): string {
  return paintTexture(scene, `cafe-lights-${glow ? 'glow' : 'wire'}`, W, 56, (ctx) => {
    const swags = 3;
    const per = W / swags;
    for (let s = 0; s < swags; s++) {
      const x0 = s * per + 6;
      const x1 = (s + 1) * per - 6;
      const sag = 22;
      if (!glow) {
        ctx.strokeStyle = '#2a2018';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x0, 4);
        ctx.quadraticCurveTo((x0 + x1) / 2, 4 + sag * 2, x1, 4);
        ctx.stroke();
      }
      for (let i = 0; i <= 6; i++) {
        const f = i / 6;
        const x = x0 + (x1 - x0) * f;
        const y = 4 + sag * 2 * f * (1 - f) * 1;
        if (glow) {
          ctx.fillStyle = radial(ctx, x, y + 4, 0, 17, [[0, 'rgba(255,225,150,0.95)'], [0.4, 'rgba(255,200,110,0.4)'], [1, 'rgba(255,190,100,0)']]);
          ctx.fillRect(x - 17, y - 13, 34, 34);
        } else {
          ctx.fillStyle = '#3a2a1c';
          ctx.fillRect(x - 1, y, 2, 3);
          ctx.fillStyle = vGradient(ctx, y + 2, y + 9, [[0, '#fff2c0'], [1, '#e8b84a']]);
          ellipse(ctx, x, y + 6, 2.8, 3.6);
          ctx.fill();
        }
      }
    }
  });
}

// An A-frame chalkboard with the day's coffee on it and a little doodled cup. Origin: its foot (45, 134).
export function cafeBoardTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'cafe-board', 90, 140, (ctx) => {
    ctx.translate(45, 134);
    floorShadow(ctx, 6, 2, 38, 6, 0.35);
    ctx.fillStyle = '#5a3a20';
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(-28, -112);
    ctx.lineTo(28, -112);
    ctx.lineTo(34, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a3833';
    ctx.beginPath();
    ctx.moveTo(-28, -6);
    ctx.lineTo(-23, -106);
    ctx.lineTo(23, -106);
    ctx.lineTo(28, -6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,245,235,0.9)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, -94);
    ctx.lineTo(14, -94);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,214,120,0.95)';
    paintCup(ctx, 0, -62, 1.1, 'rgba(255,214,120,0.95)');
    ctx.strokeStyle = 'rgba(245,245,235,0.8)';
    [-30, -20, -10].forEach((y, i) => {
      ctx.beginPath();
      ctx.moveTo(-17, y + 2);
      ctx.lineTo(-17 + 22 + (i % 2) * 8, y + 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(12, y + 2);
      ctx.lineTo(19, y + 2);
      ctx.stroke();
    });
  });
}

// A long terracotta planter with herbs and a few flowers. Origin: bottom middle (70, 54).
export function cafePlanterTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'cafe-planter', 140, 70, (ctx) => {
    ctx.translate(70, 54);
    const random = seeded(19);
    floorShadow(ctx, 4, 0, 62, 7, 0.34);
    for (let i = 0; i < 44; i++) {
      ctx.fillStyle = ['#4f8a3c', '#6aa24a', '#3f7a34'][Math.floor(random() * 3)];
      ellipse(ctx, -56 + random() * 112, -34 + random() * 14, 7 + random() * 5, 4 + random() * 3);
      ctx.fill();
    }
    ['#ff8a3d', '#ffd24a', '#f7f0e0', '#e85a7a'].forEach((c, k) => {
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = c;
        ellipse(ctx, -50 + random() * 100, -40 + random() * 12, 3.2, 2.8);
        ctx.fill();
        void k;
      }
    });
    ctx.fillStyle = vGradient(ctx, -30, 0, [[0, css(TERRACOTTA, 0.15)], [1, css(TERRACOTTA, -0.3)]]);
    ctx.beginPath();
    ctx.moveTo(-66, -28);
    ctx.lineTo(66, -28);
    ctx.lineTo(60, 0);
    ctx.lineTo(-60, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = css(TERRACOTTA, 0.3);
    roundRect(ctx, -68, -32, 136, 8, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(-66, -32, 132, 1.4);
  });
}

// A small cup on a saucer for the tables, seen from above and a little in front. Origin: its middle (12, 12).
export function cafeCupTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'cafe-cup', 24, 20, (ctx) => {
    ctx.translate(12, 12);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(ctx, 1.5, 3, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#fbf6ea';
    ellipse(ctx, 0, 2, 10, 4);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, -4, 3, [[0, '#ffffff'], [1, '#ddd2bc']]);
    roundRect(ctx, -6, -4, 12, 8, [2, 2, 6, 6]);
    ctx.fill();
    ctx.fillStyle = '#6a3f1e';
    ellipse(ctx, 0, -3.4, 5.4, 1.8);
    ctx.fill();
    ctx.strokeStyle = '#f2e8d0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(7, 0, 3, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  });
}

// --- Bubbles and the latte heart -----------------------------------------------------------

export function bubbleBase(ctx: Ctx, w: number, h: number, fill: [string, string], stroke: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, 4, 6, w - 8, h - 22, 18);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, 0, h - 16, [[0, fill[0]], [1, fill[1]]]);
  roundRect(ctx, 2, 2, w - 4, h - 20, 18);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3;
  roundRect(ctx, 2, 2, w - 4, h - 20, 18);
  ctx.stroke();
  ctx.fillStyle = fill[1];
  ctx.beginPath();
  ctx.moveTo(w / 2 - 9, h - 19);
  ctx.lineTo(w / 2, h - 4);
  ctx.lineTo(w / 2 + 9, h - 19);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 9, h - 19);
  ctx.lineTo(w / 2, h - 4);
  ctx.lineTo(w / 2 + 9, h - 19);
  ctx.stroke();
  ctx.fillStyle = fill[1];
  ctx.fillRect(w / 2 - 8, h - 22, 16, 5);
}

// A small bubble over a guest's head after the barista served them: a cup, or a pastry bag. Origin: the tip (28, 52).
export function cafeServedBubbleTexture(scene: Phaser.Scene, kind: 'cup' | 'bag'): string {
  return paintTexture(scene, `cafe-served-${kind}`, 56, 56, (ctx) => {
    bubbleBase(ctx, 56, 56, ['#ffffff', '#fdf3dc'], '#c98a4a');
    if (kind === 'cup') {
      paintCup(ctx, 28, 22, 0.9, css(ESPRESSO, 0.15));
    } else {
      ctx.fillStyle = '#e8c070';
      ctx.beginPath();
      ctx.moveTo(17, 36);
      ctx.lineTo(39, 36);
      ctx.lineTo(36, 12);
      ctx.lineTo(20, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(RED, 0.05);
      ctx.fillRect(18, 11, 20, 5);
      ctx.fillStyle = '#fff6e0';
      ellipse(ctx, 28, 26, 4, 4);
      ctx.fill();
    }
  });
}

// The big bubble that floats over the cafe when a Barista's special waits: a golden bubble with a latte cup seen
// from above (a foam heart in the middle). Origin: the tip (45, 86).
export function baristaBubbleTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'cafe-special-bubble', 90, 92, (ctx) => {
    bubbleBase(ctx, 90, 92, ['#fff3c4', '#ffd45a'], '#b8741a');
    paintLatteCup(ctx, 45, 36, 0.52);
  });
}

// A latte cup from above: a saucer, the cup's rim, brown coffee and a white foam heart. Centre at (cx, cy); the
// saucer's radius is 52 * scale.
export function paintLatteCup(ctx: Ctx, cx: number, cy: number, scale: number, heart = true): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 4, 6, 54, 52);
  ctx.fill();
  ctx.fillStyle = radial(ctx, -10, -14, 2, 60, [[0, '#ffffff'], [1, '#d9cdb4']]);
  ellipse(ctx, 0, 0, 52, 52);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ellipse(ctx, 0, 0, 40, 40);
  ctx.fill();
  ctx.fillStyle = radial(ctx, -8, -10, 2, 44, [[0, '#ffffff'], [1, '#e8dcc4']]);
  ellipse(ctx, 0, 0, 38, 38);
  ctx.fill();
  // Handle.
  ctx.strokeStyle = '#efe5d0';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(34, -6);
  ctx.quadraticCurveTo(58, -6, 56, 14);
  ctx.stroke();
  ctx.fillStyle = radial(ctx, -6, -8, 2, 34, [[0, '#a06a3a'], [1, '#5a3418']]);
  ellipse(ctx, 0, 0, 31, 31);
  ctx.fill();
  if (heart) paintFoamHeart(ctx, 0, 2, 1);
  ctx.restore();
}

// A white foam heart with a rosetta line down its middle, about 44 wide.
export function paintFoamHeart(ctx: Ctx, cx: number, cy: number, scale: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#fff8ec';
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.bezierCurveTo(-30, 0, -20, -22, 0, -9);
  ctx.bezierCurveTo(20, -22, 30, 0, 0, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,106,58,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(0, 15);
  ctx.stroke();
  [-5, 1, 7].forEach((y, i) => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(-8 + i, y - 4, -12 + i * 1.5, y - 1);
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(8 - i, y - 4, 12 - i * 1.5, y - 1);
    ctx.stroke();
  });
  ctx.restore();
}

// The latte cup in one picture (for the dialog and the serving animation). Origin: the middle (75, 70).
export function latteCupTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'cafe-latte-cup', 150, 140, (ctx) => paintLatteCup(ctx, 75, 70, 1.15, false));
}

// The foam heart alone, which pops out of the cup. Origin: the middle (40, 36).
export function foamHeartTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'cafe-foam-heart', 80, 72, (ctx) => paintFoamHeart(ctx, 40, 36, 1.5));
}

// A soft gold glow behind the special's bubble. Origin: the middle (90, 90).
export function baristaGlowTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'cafe-special-glow', 180, 180, (ctx) => {
    ctx.fillStyle = radial(ctx, 90, 90, 0, 90, [[0, 'rgba(255,222,120,0.8)'], [0.5, 'rgba(255,200,90,0.3)'], [1, 'rgba(255,190,80,0)']]);
    ctx.fillRect(0, 0, 180, 180);
  });
}

// The door's shutter as an overlay that comes down at closing time. Origin: its top-left corner (DOOR_SHUTTER.x, DOOR_SHUTTER.top).
export function doorShutterTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'cafe-door-shutter', DOOR_SHUTTER.w, DOOR_SHUTTER.h + 12, (ctx) => {
    ctx.translate(-DOOR_SHUTTER.x, -DOOR_SHUTTER.top);
    paintShutter(ctx, DOOR_SHUTTER);
  });
}

// The hanging "for rent" board: a bracket from the wall, a cream board with a brown border and a ribbon.
// Origin: the board's top-centre where the bracket meets the wall (100, 0). The words are text objects.
export const RENT_BOARD = { w: 200, h: 118 };
export function rentBoardTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'cafe-rent-board', RENT_BOARD.w, RENT_BOARD.h + 30, (ctx) => {
    const { w, h } = RENT_BOARD;
    ctx.strokeStyle = '#2a2018';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 70, 24);
    ctx.lineTo(w / 2 - 70, 2);
    ctx.lineTo(w / 2 + 70, 2);
    ctx.lineTo(w / 2 + 70, 24);
    ctx.stroke();
    [-70, 70].forEach((dx) => {
      ctx.strokeStyle = '#4a3a2c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(w / 2 + dx, 24);
      ctx.lineTo(w / 2 + dx, 34);
      ctx.stroke();
    });
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, 6, 36, w - 8, h, 12);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 30, 30 + h, [[0, '#2c7c76'], [1, '#143c3c']]);
    roundRect(ctx, 2, 30, w - 4, h, 12);
    ctx.fill();
    ctx.strokeStyle = vGradient(ctx, 30, 30 + h, [[0, '#ffe08a'], [1, '#b8862a']]);
    ctx.lineWidth = 5;
    roundRect(ctx, 9, 37, w - 18, h - 14, 8);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, 14, 41, w - 28, 18, 6);
    ctx.fill();
    // Ribbon.
    const ry = 30 + h - 38;
    ctx.fillStyle = vGradient(ctx, ry, ry + 28, [[0, '#ffd45a'], [1, '#e8a31e']]);
    ctx.fillRect(-4, ry, w + 8, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(-4, ry, w + 8, 1.6);
  });
}

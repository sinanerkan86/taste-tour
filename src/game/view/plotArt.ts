import { CAFE_HOUSE, FRONT, HUB, ROOF } from './layout';
import { type Ctx, css, ellipse, floorShadow, hGradient, radial, roundRect, seeded, vGradient } from './paint';
import type { StreetTheme } from './streetThemes';
import { SLAB_DROP } from './terraceArt';

// Art of the two plots beside the restaurant: the left one is a charming neighbour (a bakery, until
// the sidewalk cafe takes the plot), the right one is a plot for sale behind a construction fence
// until the courier hub is bought. Everything is painted in world coordinates of its own texture (x from
// the plot's left edge, y from the texture top named in each comment).

// Neighbouring houses reach down from the slab line to the pavement.
export const HOUSE_TOP = ROOF.edgeBottom + SLAB_DROP;
export const FACE_BOTTOM = FRONT.faceBottom + 6;
export const HOUSE_HEIGHT = FACE_BOTTOM - HOUSE_TOP;

// --- The bakery ----------------------------------------------------------------------------

// The bakery stands one plot further out now, past the sidewalk cafe (CAFE_HOUSE, same size).
export const BAKERY = { left: CAFE_HOUSE.left - 440, right: CAFE_HOUSE.left, width: 440 } as const;
// Local y of the shop's parts (from HOUSE_TOP).
export const SHOP_TOP = HOUSE_HEIGHT - 318;
export const BAKERY_WINDOW = { x: 24, y: SHOP_TOP + 126, w: 250, h: 140 } as const;
// Lit rectangles at night in world coordinates: the shop window, the door glass and two upper windows.
// Lit rectangles at night of a shop house whose left edge is at `left`: the upper windows, and with `ground` the
// shop window and the door glass (the cafe lights its own ground floor, see Cafe).
export function shopLights(left: number, ground = true): { x: number; y: number; w: number; h: number }[] {
  return [
    ...(ground
      ? [
          { x: left + BAKERY_WINDOW.x, y: HOUSE_TOP + BAKERY_WINDOW.y, w: BAKERY_WINDOW.w, h: BAKERY_WINDOW.h },
          { x: left + 302, y: HOUSE_TOP + SHOP_TOP + 120, w: 86, h: 150 },
        ]
      : []),
    { x: left + 75, y: HOUSE_TOP + 330, w: 70, h: 180 },
    { x: left + 295, y: HOUSE_TOP + 70, w: 70, h: 180 },
  ];
}
export const BAKERY_LIGHTS = shopLights(BAKERY.left);
export const CAFE_LIGHTS = shopLights(CAFE_HOUSE.left, false);

export const CREAM = 0xf3e2c4;
export const TERRACOTTA = 0xb9583a;
const MINT = 0x5fb9a3;
const TEAL = 0x1f5b56;
export const GOLD = 0xe8b64a;

// A shop house: plaster front with two upper floors and a ground floor drawn by `shop` (the bakery's own by
// default; the sidewalk cafe passes its own, with a cup on the medallions).
export function paintBakery(ctx: Ctx, street: StreetTheme, shop: (ctx: Ctx, random: () => number) => void = paintShop, medallion: (ctx: Ctx, cx: number, cy: number) => void = paintMedallion): void {
  const w = BAKERY.width;
  const h = HOUSE_HEIGHT;
  const random = seeded(street.facadeColor + 5);
  // Plaster in a warm cream with fine grain, a little darker toward the top (the slab's shadow).
  ctx.fillStyle = vGradient(ctx, 0, h, [
    [0, css(CREAM, -0.3)],
    [0.2, css(CREAM, -0.12)],
    [1, css(CREAM, -0.02)],
  ]);
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(80,40,10,0.08)';
    ctx.fillRect(random() * w, random() * h, 2.5, 1.6);
  }
  // Corner stones (quoins) down both edges.
  for (let y = 18; y < SHOP_TOP - 10; y += 44) {
    [0, w - 30].forEach((x, k) => {
      const inset = (y / 44) % 2 === 0 ? 0 : 6;
      ctx.fillStyle = vGradient(ctx, y, y + 36, [
        [0, css(CREAM, 0.12)],
        [1, css(CREAM, -0.14)],
      ]);
      roundRect(ctx, x + (k === 0 ? 0 : -inset), y, 30 + inset, 36, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(x + (k === 0 ? 0 : -inset) + 2, y + 1, 26 + inset, 1.4);
    });
  }
  // Terracotta cornice with dentils under the slab.
  ctx.fillStyle = vGradient(ctx, 0, 30, [
    [0, css(TERRACOTTA, -0.4)],
    [1, css(TERRACOTTA, -0.1)],
  ]);
  ctx.fillRect(0, 0, w, 30);
  ctx.fillStyle = css(TERRACOTTA, 0.2);
  for (let x = 4; x < w; x += 14) ctx.fillRect(x, 20, 8, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(0, 30, w, 4);
  ctx.fillStyle = vGradient(ctx, 30, 90, [
    [0, 'rgba(10,5,0,0.35)'],
    [1, 'rgba(10,5,0,0)'],
  ]);
  ctx.fillRect(0, 30, w, 60);

  // Two upper floors with a window on each side and a medallion between them.
  [70, 330].forEach((top) => {
    paintFlatWindow(ctx, 110, top, 70, 180, random);
    paintFlatWindow(ctx, 330, top, 70, 180, random);
  });
  medallion(ctx, 220, 188);
  medallion(ctx, 220, 448);
  // A string of little flags between the two upper windows of the middle floor.
  paintBunting(ctx, 110, 330 + 196, 330, 330 + 196);
  // Floor line between the two upper floors and above the shop.
  [(70 + 180 + 330) / 2 + 22, SHOP_TOP - 30].forEach((y) => {
    ctx.fillStyle = vGradient(ctx, y, y + 16, [
      [0, css(CREAM, 0.14)],
      [1, css(CREAM, -0.18)],
    ]);
    ctx.fillRect(0, y, w, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(0, y, w, 1.5);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, y + 16, w, 3);
  });

  shop(ctx, random);

  // Plinth where the building meets the pavement.
  ctx.fillStyle = vGradient(ctx, h - 28, h, [
    [0, css(street.trim, -0.35)],
    [1, css(street.trim, -0.6)],
  ]);
  ctx.fillRect(0, h - 28, w, 28);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(0, h - 28, w, 1.5);
  // The restaurant's wall shades the bakery next to it.
  ctx.fillStyle = hGradient(ctx, w - 70, w, [
    [0, 'rgba(10,5,0,0)'],
    [1, 'rgba(10,5,0,0.42)'],
  ]);
  ctx.fillRect(w - 70, 0, 70, h);
}

function paintFlatWindow(ctx: Ctx, cx: number, top: number, w: number, h: number, random: () => number): void {
  const x = cx - w / 2;
  // Stone surround with a lit top edge and a shadowed reveal.
  ctx.fillStyle = css(CREAM, 0.22);
  roundRect(ctx, x - 12, top - 14, w + 24, h + 34, [w / 2 + 12, w / 2 + 12, 3, 3]);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(x - 12, top + h / 2 - 10, 1.5, h / 2 + 10);
  ctx.fillStyle = 'rgba(20,10,0,0.6)';
  roundRect(ctx, x - 4, top - 4, w + 8, h + 8, [w / 2 + 4, w / 2 + 4, 2, 2]);
  ctx.fill();
  // Glass: sky reflected above, a dim room below, with curtains.
  ctx.save();
  roundRect(ctx, x, top, w, h, [w / 2, w / 2, 1, 1]);
  ctx.clip();
  ctx.fillStyle = vGradient(ctx, top, top + h, [
    [0, 'rgba(175,205,222,0.95)'],
    [0.5, 'rgba(95,120,138,0.95)'],
    [1, 'rgba(45,52,66,0.98)'],
  ]);
  ctx.fillRect(x, top, w, h);
  if (random() < 0.5) {
    ctx.fillStyle = 'rgba(255,236,190,0.35)';
    ctx.fillRect(x + 6, top + 70, w - 12, h - 76);
  }
  // Curtains pulled to the sides.
  ctx.fillStyle = css(MINT, 0.1, 0.9);
  ctx.beginPath();
  ctx.moveTo(x, top + 30);
  ctx.quadraticCurveTo(x + 22, top + 80, x + 10, top + h);
  ctx.lineTo(x, top + h);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + w, top + 30);
  ctx.quadraticCurveTo(x + w - 22, top + 80, x + w - 10, top + h);
  ctx.lineTo(x + w, top + h);
  ctx.closePath();
  ctx.fill();
  // Glass shine.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(x + 12, top + h);
  ctx.lineTo(x + 34, top + 18);
  ctx.lineTo(x + 46, top + 18);
  ctx.lineTo(x + 24, top + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Mullions.
  ctx.fillStyle = css(CREAM, 0.4);
  ctx.fillRect(cx - 2, top, 4, h);
  ctx.fillRect(x, top + h * 0.45, w, 4);
  // Sill and a flower box with trailing blooms.
  ctx.fillStyle = css(CREAM, 0.3);
  ctx.fillRect(x - 10, top + h, w + 20, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(x - 10, top + h + 8, w + 20, 4);
  paintFlowerBox(ctx, x - 6, top + h - 22, w + 12);
}

function paintFlowerBox(ctx: Ctx, x: number, y: number, w: number): void {
  const random = seeded(Math.round(x * 7 + y));
  // Foliage and blooms behind the box's front, lit from the upper left.
  for (let i = 0; i < 34; i++) {
    const fx = x + 4 + random() * (w - 8);
    const fy = y + random() * 12;
    ctx.fillStyle = random() < 0.5 ? '#4f8a3c' : '#6aa24a';
    ellipse(ctx, fx, fy, 6 + random() * 4, 4 + random() * 3);
    ctx.fill();
  }
  const blooms = ['#e85a7a', '#f4b400', '#ffffff', '#d9467a', '#ff8a3d'];
  for (let i = 0; i < 18; i++) {
    const fx = x + 5 + random() * (w - 10);
    const fy = y - 2 + random() * 12;
    ctx.fillStyle = blooms[Math.floor(random() * blooms.length)];
    ellipse(ctx, fx, fy, 3.4, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ellipse(ctx, fx - 1, fy - 1, 1.2, 1);
    ctx.fill();
  }
  // Trailing vines over the front.
  ctx.strokeStyle = '#4f8a3c';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const vx = x + 8 + random() * (w - 16);
    ctx.beginPath();
    ctx.moveTo(vx, y + 14);
    ctx.quadraticCurveTo(vx + (random() - 0.5) * 8, y + 28, vx + (random() - 0.5) * 10, y + 38 + random() * 14);
    ctx.stroke();
  }
  // The box: terracotta with a lit top edge.
  ctx.fillStyle = vGradient(ctx, y + 10, y + 26, [
    [0, css(TERRACOTTA, 0.15)],
    [1, css(TERRACOTTA, -0.3)],
  ]);
  roundRect(ctx, x, y + 10, w, 16, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(x + 2, y + 10, w - 4, 1.5);
}

// A round plaque with a wheat ear, the bakery's emblem in relief.
function paintMedallion(ctx: Ctx, cx: number, cy: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ellipse(ctx, cx + 3, cy + 4, 40, 40);
  ctx.fill();
  ctx.fillStyle = radial(ctx, cx, cy, 2, 42, [
    [0, css(GOLD, 0.35)],
    [1, css(GOLD, -0.3)],
  ], cx - 12, cy - 14);
  ellipse(ctx, cx, cy, 40, 40);
  ctx.fill();
  ctx.fillStyle = css(TEAL);
  ellipse(ctx, cx, cy, 31, 31);
  ctx.fill();
  paintWheat(ctx, cx, cy + 4, 1.1, css(GOLD, 0.2));
}

export function paintWheat(ctx: Ctx, cx: number, cy: number, scale: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, 20);
  ctx.lineTo(0, -14);
  ctx.stroke();
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    [-1, 1].forEach((d) => {
      ctx.save();
      ctx.translate(d * 3, 10 - i * 7);
      ctx.rotate(d * 0.7);
      ellipse(ctx, 0, 0, 3, 7);
      ctx.fill();
      ctx.restore();
    });
  }
  ellipse(ctx, 0, -17, 3, 7);
  ctx.fill();
  ctx.restore();
}

function paintBunting(ctx: Ctx, x0: number, y0: number, x1: number, y1: number): void {
  const colors = [MINT, GOLD, TERRACOTTA, 0xf7f0e0];
  ctx.strokeStyle = 'rgba(60,40,20,0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, y0 + 26, x1, y1);
  ctx.stroke();
  for (let i = 1; i < 10; i++) {
    const t = i / 10;
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + 26) + t * t * y1;
    ctx.fillStyle = css(colors[i % colors.length], 0.05);
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.lineTo(x + 8, y);
    ctx.lineTo(x, y + 17);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.moveTo(x + 1, y);
    ctx.lineTo(x + 8, y);
    ctx.lineTo(x, y + 17);
    ctx.closePath();
    ctx.fill();
  }
}

// The ground floor: fascia with the emblem, a striped awning, the display window and the door.
function paintShop(ctx: Ctx, random: () => number): void {
  const w = BAKERY.width;
  const h = HOUSE_HEIGHT;
  // Fascia board.
  const fasciaTop = SHOP_TOP;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(8, fasciaTop + 4, w - 16, 62);
  ctx.fillStyle = vGradient(ctx, fasciaTop, fasciaTop + 60, [
    [0, css(TEAL, 0.18)],
    [1, css(TEAL, -0.25)],
  ]);
  roundRect(ctx, 6, fasciaTop, w - 12, 60, 5);
  ctx.fill();
  ctx.strokeStyle = css(GOLD, 0.1);
  ctx.lineWidth = 2.4;
  roundRect(ctx, 12, fasciaTop + 6, w - 24, 48, 3);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(8, fasciaTop + 1, w - 16, 1.5);
  // Emblem in the middle: wheat ears either side of a loaf.
  paintWheat(ctx, w / 2 - 56, fasciaTop + 32, 1.05, css(GOLD, 0.15));
  ctx.save();
  ctx.translate(w / 2 + 56, 0);
  ctx.scale(-1, 1);
  paintWheat(ctx, 0, fasciaTop + 32, 1.05, css(GOLD, 0.15));
  ctx.restore();
  paintLoaf(ctx, w / 2, fasciaTop + 34, 1.15);
  // Little lamps over the fascia (their glow is added at night).
  [60, w - 60].forEach((lx) => {
    ctx.fillStyle = '#2a2018';
    ctx.fillRect(lx - 1.5, fasciaTop - 12, 3, 12);
    ctx.fillStyle = vGradient(ctx, fasciaTop - 22, fasciaTop - 10, [
      [0, '#3d3026'],
      [1, '#1c140e'],
    ]);
    roundRect(ctx, lx - 14, fasciaTop - 22, 28, 12, [8, 8, 2, 2]);
    ctx.fill();
  });

  // Awning: its sloped top face (lit stripes) and the scalloped valance, over the window.
  const awnTop = fasciaTop + 66;
  const awnBottom = awnTop + 52;
  const stripe = (w - 24) / 10;
  for (let i = 0; i < 10; i++) {
    const x0 = 12 + i * stripe;
    const color = i % 2 === 0 ? MINT : 0xf7f0e0;
    // Top face narrows toward the wall a little.
    ctx.fillStyle = vGradient(ctx, awnTop, awnBottom - 14, [
      [0, css(color, -0.2)],
      [1, css(color, 0.06)],
    ]);
    ctx.beginPath();
    ctx.moveTo(x0 + 3 + (i - 5) * 0.6, awnTop);
    ctx.lineTo(x0 + stripe - 3 + (i - 5) * 0.6, awnTop);
    ctx.lineTo(x0 + stripe, awnBottom - 14);
    ctx.lineTo(x0, awnBottom - 14);
    ctx.closePath();
    ctx.fill();
    // Valance with a scalloped hem.
    ctx.fillStyle = vGradient(ctx, awnBottom - 14, awnBottom + 14, [
      [0, css(color, 0.08)],
      [1, css(color, -0.2)],
    ]);
    ctx.beginPath();
    ctx.moveTo(x0, awnBottom - 14);
    ctx.lineTo(x0 + stripe, awnBottom - 14);
    ctx.lineTo(x0 + stripe, awnBottom + 4);
    ctx.quadraticCurveTo(x0 + stripe / 2, awnBottom + 22, x0, awnBottom + 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(12, awnBottom - 15, w - 24, 1.6);
  // The awning's shadow on the shop window.
  ctx.fillStyle = vGradient(ctx, awnBottom + 8, awnBottom + 54, [
    [0, 'rgba(10,5,0,0.5)'],
    [1, 'rgba(10,5,0,0)'],
  ]);
  ctx.fillRect(12, awnBottom + 8, w - 24, 46);

  // Display window: wooden frame, warm lit interior with shelves of bread, cakes and croissants.
  const win = BAKERY_WINDOW;
  ctx.fillStyle = css(TERRACOTTA, -0.25);
  roundRect(ctx, win.x - 8, win.y - 8, win.w + 16, win.h + 16, 6);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, win.y, win.y + win.h, [
    [0, '#ffe8b8'],
    [1, '#e9b872'],
  ]);
  ctx.fillRect(win.x, win.y, win.w, win.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(win.x, win.y, win.w, win.h);
  ctx.clip();
  // Back wall tiles.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let ty = win.y; ty < win.y + win.h; ty += 16) {
    for (let tx = win.x + (Math.floor((ty - win.y) / 16) % 2) * 12; tx < win.x + win.w; tx += 24) ctx.fillRect(tx + 1, ty + 1, 22, 14);
  }
  [0.33, 0.68].forEach((f) => {
    const sy = win.y + win.h * f;
    ctx.fillStyle = vGradient(ctx, sy, sy + 8, [
      [0, '#8a5a34'],
      [1, '#5a3a22'],
    ]);
    ctx.fillRect(win.x, sy, win.w, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(win.x, sy, win.w, 1.4);
    for (let i = 0; i < 6; i++) {
      const bx = win.x + 22 + i * 38 + (random() - 0.5) * 8;
      paintBread(ctx, bx, sy, i + (f > 0.5 ? 3 : 0), random);
    }
  });
  // A tiered cake on the lowest shelf and a hanging lamp.
  paintCake(ctx, win.x + win.w - 36, win.y + win.h - 4);
  // Floor of the display.
  ctx.fillStyle = vGradient(ctx, win.y + win.h - 16, win.y + win.h, [
    [0, 'rgba(120,70,30,0)'],
    [1, 'rgba(120,70,30,0.7)'],
  ]);
  ctx.fillRect(win.x, win.y + win.h - 16, win.w, 16);
  ctx.restore();
  // Glass shine over the display.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(win.x + 30, win.y + win.h);
  ctx.lineTo(win.x + 80, win.y);
  ctx.lineTo(win.x + 110, win.y);
  ctx.lineTo(win.x + 60, win.y + win.h);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(win.x + 140, win.y + win.h);
  ctx.lineTo(win.x + 170, win.y);
  ctx.lineTo(win.x + 180, win.y);
  ctx.lineTo(win.x + 150, win.y + win.h);
  ctx.closePath();
  ctx.fill();
  // Sill under the window and a stone apron.
  ctx.fillStyle = vGradient(ctx, win.y + win.h + 8, h - 28, [
    [0, css(TERRACOTTA, 0.05)],
    [1, css(TERRACOTTA, -0.3)],
  ]);
  ctx.fillRect(win.x - 8, win.y + win.h + 8, win.w + 16, h - 28 - (win.y + win.h + 8));
  for (let tx = win.x - 8; tx < win.x + win.w + 8; tx += 26) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(tx, win.y + win.h + 8, 1.6, h - 28 - (win.y + win.h + 8));
  }
  ctx.fillStyle = css(CREAM, 0.3);
  ctx.fillRect(win.x - 12, win.y + win.h + 4, win.w + 24, 8);

  // Door with a rounded top, glass and a brass handle.
  const dx = 296;
  const dTop = fasciaTop + 120;
  const dw = 100;
  ctx.fillStyle = css(TERRACOTTA, -0.28);
  roundRect(ctx, dx - 8, dTop - 8, dw + 16, h - 28 - dTop + 8, [dw / 2 + 8, dw / 2 + 8, 0, 0]);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, dTop, h - 28, [
    [0, css(TEAL, 0.1)],
    [1, css(TEAL, -0.3)],
  ]);
  roundRect(ctx, dx, dTop, dw, h - 28 - dTop, [dw / 2, dw / 2, 0, 0]);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, dTop + 12, dTop + 150, [
    [0, '#ffe8b8'],
    [1, '#e0aa66'],
  ]);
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
  ctx.fillStyle = css(TEAL, -0.1);
  ctx.fillRect(dx + dw / 2 - 1.5, dTop + 12, 3, 142);
  ctx.fillStyle = vGradient(ctx, dTop + 168, dTop + 184, [
    [0, '#f6d27a'],
    [1, '#a8782a'],
  ]);
  roundRect(ctx, dx + dw - 24, dTop + 160, 6, 34, 3);
  ctx.fill();
  // A little "open" sign hanging in the door glass.
  ctx.fillStyle = css(TERRACOTTA, 0.1);
  roundRect(ctx, dx + dw / 2 - 18, dTop + 66, 36, 22, 4);
  ctx.fill();
  ctx.fillStyle = '#f7f0e0';
  ctx.fillRect(dx + dw / 2 - 12, dTop + 74, 24, 3);
  ctx.fillRect(dx + dw / 2 - 8, dTop + 80, 16, 3);
  // Door step.
  ctx.fillStyle = vGradient(ctx, h - 34, h - 24, [
    [0, css(CREAM, 0.1)],
    [1, css(CREAM, -0.3)],
  ]);
  ctx.fillRect(dx - 12, h - 34, dw + 24, 10);
  void random;
}

// A loaf of bread with scored top, seen from the front. (cx, cy) is the loaf's centre.
export function paintLoaf(ctx: Ctx, cx: number, cy: number, scale: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, 2, 10, 24, 5);
  ctx.fill();
  ctx.fillStyle = radial(ctx, 0, 0, 2, 28, [
    [0, '#f2b968'],
    [0.6, '#cf8a40'],
    [1, '#8f5424'],
  ], -8, -8);
  roundRect(ctx, -24, -12, 48, 24, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,170,0.85)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  [-12, 0, 12].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x - 4, -3);
    ctx.lineTo(x + 3, 3);
    ctx.stroke();
  });
  ctx.restore();
}

export function paintBread(ctx: Ctx, x: number, shelfY: number, kind: number, random: () => number): void {
  const k = kind % 4;
  ctx.save();
  ctx.translate(x, shelfY);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 2, 0, 14, 3);
  ctx.fill();
  if (k === 0) {
    // Round boule.
    ctx.fillStyle = radial(ctx, 0, -12, 2, 18, [[0, '#f0b562'], [1, '#9a5c28']], -5, -16);
    ellipse(ctx, 0, -11, 15, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,235,190,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, -15);
    ctx.lineTo(6, -8);
    ctx.moveTo(-2, -18);
    ctx.lineTo(8, -12);
    ctx.stroke();
  } else if (k === 1) {
    // Croissant: a stack of curved segments.
    ctx.fillStyle = radial(ctx, 0, -8, 1, 18, [[0, '#f6c276'], [1, '#a2622a']], -4, -12);
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.quadraticCurveTo(-14, -20, 0, -20);
    ctx.quadraticCurveTo(14, -20, 16, -2);
    ctx.quadraticCurveTo(8, -9, 0, -8);
    ctx.quadraticCurveTo(-8, -9, -16, -2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,25,0.5)';
    ctx.lineWidth = 1.2;
    [-8, 0, 8].forEach((sx) => {
      ctx.beginPath();
      ctx.moveTo(sx, -19);
      ctx.lineTo(sx * 0.9, -9);
      ctx.stroke();
    });
  } else if (k === 2) {
    // Baguettes in a basket.
    ctx.fillStyle = vGradient(ctx, -12, 0, [[0, '#b98a4e'], [1, '#6e4a26']]);
    roundRect(ctx, -16, -12, 32, 12, 3);
    ctx.fill();
    [-8, 0, 8].forEach((bx, i) => {
      ctx.save();
      ctx.translate(bx, -10);
      ctx.rotate(-0.12 + i * 0.12);
      ctx.fillStyle = vGradient(ctx, -26, 0, [[0, '#f0b562'], [1, '#b8742f']]);
      roundRect(ctx, -3.4, -28, 6.8, 30, 3.4);
      ctx.fill();
      ctx.restore();
    });
  } else {
    // A cupcake with a swirl of pink icing.
    ctx.fillStyle = vGradient(ctx, -10, 0, [[0, '#e8c58c'], [1, '#a2763e']]);
    ctx.beginPath();
    ctx.moveTo(-9, -10);
    ctx.lineTo(9, -10);
    ctx.lineTo(6, 0);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = radial(ctx, 0, -18, 1, 14, [[0, '#ffc9d9'], [1, '#e0709a']], -3, -22);
    ellipse(ctx, 0, -14, 11, 6);
    ctx.fill();
    ellipse(ctx, 0, -20, 7, 5);
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    ellipse(ctx, 0, -26, 2.6, 2.6);
    ctx.fill();
  }
  void random;
  ctx.restore();
}

function paintCake(ctx: Ctx, x: number, y: number): void {
  const tiers = [
    [56, 18, '#fbe3ec'],
    [42, 16, '#f6b9cf'],
    [28, 14, '#fbe3ec'],
  ] as const;
  let top = y;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, x + 2, y, 32, 5);
  ctx.fill();
  tiers.forEach(([tw, th, color]) => {
    ctx.fillStyle = vGradient(ctx, top - th, top, [
      [0, color],
      [1, css(0xe098b4, -0.1)],
    ]);
    roundRect(ctx, x - tw / 2, top - th, tw, th, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(x - tw / 2 + 3, top - th + 1, tw - 6, 1.6);
    top -= th;
  });
  ctx.fillStyle = '#d63a50';
  ellipse(ctx, x, top - 4, 4, 4);
  ctx.fill();
}

// --- The plot for sale --------------------------------------------------------------------

// Local y of the plot texture: from the hoarding's top down to the pavement.
export const ROOFLINE_HEIGHT = 80;
export const PLOT_TOP = HOUSE_TOP - ROOFLINE_HEIGHT;
export const PLOT_BOTTOM = FACE_BOTTOM;
export const PLOT_WIDTH = HUB.plotRight - HUB.plotLeft;
// The "for sale" board: its foot on the gravel, centre x, and size.
export const SALE_BOARD = { x: HUB.plotLeft + 318, base: 930, width: 380, height: 230 } as const;

// Gravel behind a construction fence: the hoarding at the back with posters, the gravel with
// tracks, puddles, sand, pallets and barrels, and the mesh fence with a hazard gate at the front.
export function paintPlot(ctx: Ctx): void {
  const w = PLOT_WIDTH;
  const random = seeded(917);
  ctx.translate(0, -PLOT_TOP);
  paintRoofline(ctx, 0, w, 917);
  const back = 520;
  // The hoarding: plywood panels on posts, 220 tall, with hazard stripes along the top.
  const hoardTop = 392;
  // The blank side wall of the house behind the plot, in the street's plaster, with a faded ghost sign.
  ctx.fillStyle = vGradient(ctx, HOUSE_TOP, hoardTop, [
    [0, '#8e8470'],
    [0.2, '#b2a68c'],
    [1, '#a89c82'],
  ]);
  ctx.fillRect(0, HOUSE_TOP, w, hoardTop - HOUSE_TOP);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(60,40,20,0.1)';
    ctx.fillRect(random() * w, HOUSE_TOP + random() * (hoardTop - HOUSE_TOP), 3, 1.6);
  }
  // Stains running down from the slab, and the shadow of the slab itself.
  for (let i = 0; i < 9; i++) {
    const sx = 30 + random() * (w - 60);
    ctx.fillStyle = vGradient(ctx, HOUSE_TOP, HOUSE_TOP + 90 + random() * 60, [
      [0, 'rgba(60,45,30,0.28)'],
      [1, 'rgba(60,45,30,0)'],
    ]);
    ctx.fillRect(sx, HOUSE_TOP, 6 + random() * 10, 150);
  }
  ctx.fillStyle = vGradient(ctx, HOUSE_TOP, HOUSE_TOP + 40, [
    [0, 'rgba(10,5,0,0.5)'],
    [1, 'rgba(10,5,0,0)'],
  ]);
  ctx.fillRect(0, HOUSE_TOP, w, 40);
  // Ghost sign: a faded painted wheel of bread on the wall, from the shop that stood here once.
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, w * 0.5 - 90, HOUSE_TOP + 62, 180, 60, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,70,40,0.18)';
  ctx.fillRect(w * 0.5 - 70, HOUSE_TOP + 78, 140, 8);
  ctx.fillRect(w * 0.5 - 50, HOUSE_TOP + 96, 100, 8);
  ctx.fillStyle = vGradient(ctx, hoardTop, back, [
    [0, '#58646b'],
    [1, '#3d484e'],
  ]);
  ctx.fillRect(0, hoardTop, w, back - hoardTop);
  for (let x = 0; x < w; x += 84) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x, hoardTop, 2.4, back - hoardTop);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 2.4, hoardTop, 1.2, back - hoardTop);
  }
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.1)';
    ctx.fillRect(random() * w, hoardTop + random() * (back - hoardTop), 3, 1.4);
  }
  // Hazard stripes along the top edge, and the cap rail.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, hoardTop, w, 16);
  ctx.clip();
  ctx.fillStyle = '#e8b730';
  ctx.fillRect(0, hoardTop, w, 16);
  ctx.fillStyle = '#26292c';
  for (let x = -20; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, hoardTop + 16);
    ctx.lineTo(x + 16, hoardTop);
    ctx.lineTo(x + 32, hoardTop);
    ctx.lineTo(x + 16, hoardTop + 16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(0, hoardTop - 1, w, 1.6);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(0, hoardTop + 16, w, 3);
  // Posters on the hoarding: scooters and delivery boxes in the restaurant's colours.
  [70, 262, 454, 560].forEach((px, i) => paintPoster(ctx, px, hoardTop + 28, i === 1 ? 118 : 84, 70, i));
  // The shadow where the hoarding meets the gravel.
  ctx.fillStyle = vGradient(ctx, back - 2, back + 34, [
    [0, 'rgba(0,0,0,0.5)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(0, back - 2, w, 36);

  // Gravel ground.
  const front = FRONT.floorEnd;
  ctx.fillStyle = vGradient(ctx, back, FACE_BOTTOM, [
    [0, '#8e8574'],
    [0.5, '#a69c88'],
    [1, '#b6ac96'],
  ]);
  ctx.fillRect(0, back, w, FACE_BOTTOM - back);
  for (let i = 0; i < 5200; i++) {
    const tone = random();
    ctx.fillStyle = tone < 0.4 ? 'rgba(70,60,48,0.28)' : tone < 0.8 ? 'rgba(255,250,232,0.26)' : 'rgba(120,108,92,0.4)';
    ellipse(ctx, random() * w, back + random() * (FACE_BOTTOM - back), 1.5 + random() * 2.6, 1 + random() * 1.5);
    ctx.fill();
  }
  // Tyre tracks from the gate to the middle, and puddles that catch the sky.
  ctx.strokeStyle = 'rgba(60,50,38,0.28)';
  ctx.lineWidth = 9;
  [-1, 1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(w * 0.55 + side * 26, FACE_BOTTOM);
    ctx.bezierCurveTo(w * 0.55 + side * 30, front - 120, w * 0.4 + side * 26, front - 260, w * 0.46 + side * 24, back + 40);
    ctx.stroke();
  });
  [[150, 760, 70], [520, 650, 56], [330, 870, 44]].forEach(([px, py, pr]) => {
    ctx.fillStyle = radial(ctx, px, py, 0, pr, [
      [0, 'rgba(140,165,182,0.7)'],
      [0.8, 'rgba(120,140,155,0.45)'],
      [1, 'rgba(120,140,155,0)'],
    ]);
    ellipse(ctx, px, py, pr, pr * 0.24);
    ctx.fill();
  });
  // Weeds pushing through the gravel.
  for (let i = 0; i < 30; i++) {
    const x = random() * w;
    const y = back + 30 + random() * (front - back - 80);
    ctx.strokeStyle = random() < 0.5 ? '#5d7f3a' : '#76954a';
    ctx.lineWidth = 2;
    for (let b = 0; b < 6; b++) {
      ctx.beginPath();
      ctx.moveTo(x + b * 2, y);
      ctx.quadraticCurveTo(x + b * 2 + (random() - 0.5) * 10, y - 10, x + b * 3 - 6 + random() * 6, y - 14 - random() * 10);
      ctx.stroke();
    }
  }

  paintSandPile(ctx, 560, 700, 1);
  paintPallets(ctx, 70, 640);
  paintBarrels(ctx, 130, 810);
  paintCementBags(ctx, 592, 842);

  // Mesh fence with concrete feet along the front, and a hazard gate in the middle.
  paintMeshFence(ctx, w, FACE_BOTTOM - 36);
}

function paintPoster(ctx: Ctx, x: number, y: number, w: number, h: number, kind: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(x + 3, y + 4, w, h);
  ctx.fillStyle = kind % 2 === 0 ? '#f7f0e0' : '#c0392b';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x, y, w, 2);
  // A speeding scooter silhouette and speed lines.
  const ink = kind % 2 === 0 ? '#c0392b' : '#f7f0e0';
  ctx.fillStyle = ink;
  ellipse(ctx, x + w * 0.28, y + h * 0.7, 9, 9);
  ctx.fill();
  ellipse(ctx, x + w * 0.72, y + h * 0.7, 9, 9);
  ctx.fill();
  roundRect(ctx, x + w * 0.3, y + h * 0.38, w * 0.4, h * 0.22, 5);
  ctx.fill();
  roundRect(ctx, x + w * 0.58, y + h * 0.2, 6, h * 0.46, 3);
  ctx.fill();
  roundRect(ctx, x + w * 0.2, y + h * 0.22, w * 0.18, h * 0.16, 3);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  [0.3, 0.46, 0.62].forEach((f) => {
    ctx.beginPath();
    ctx.moveTo(x + 4, y + h * f);
    ctx.lineTo(x + w * 0.16, y + h * f);
    ctx.stroke();
  });
  // Torn corner.
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.moveTo(x + w, y + h);
  ctx.lineTo(x + w - 16, y + h);
  ctx.lineTo(x + w, y + h - 18);
  ctx.closePath();
  ctx.fill();
}

function paintSandPile(ctx: Ctx, x: number, y: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  floorShadow(ctx, 14, 6, 100, 24, 0.35);
  ctx.fillStyle = radial(ctx, 0, -30, 4, 90, [
    [0, '#e8d09a'],
    [0.6, '#c9a96a'],
    [1, '#8f7544'],
  ], -22, -44);
  ctx.beginPath();
  ctx.moveTo(-96, 4);
  ctx.quadraticCurveTo(-52, -6, -34, -48);
  ctx.quadraticCurveTo(-4, -84, 26, -48);
  ctx.quadraticCurveTo(54, -6, 96, 4);
  ctx.quadraticCurveTo(0, 22, -96, 4);
  ctx.fill();
  const random = seeded(3);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,245,210,0.4)' : 'rgba(90,70,38,0.3)';
    ctx.fillRect(-70 + random() * 140, -60 + random() * 60, 2.4, 1.6);
  }
  // A shovel stuck in the pile.
  ctx.strokeStyle = '#6e4a26';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(30, -40);
  ctx.lineTo(62, -88);
  ctx.stroke();
  ctx.fillStyle = vGradient(ctx, -52, -26, [[0, '#9aa4ab'], [1, '#5c666d']]);
  roundRect(ctx, 16, -52, 22, 26, 5);
  ctx.fill();
  ctx.restore();
}

function paintPallets(ctx: Ctx, x: number, y: number): void {
  floorShadow(ctx, x + 56, y + 18, 90, 14, 0.3);
  for (let i = 0; i < 3; i++) {
    const py = y - i * 18;
    ctx.fillStyle = vGradient(ctx, py, py + 18, [
      [0, '#d6ac72'],
      [1, '#8e6636'],
    ]);
    ctx.fillRect(x, py, 112, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x, py, 112, 1.4);
    ctx.fillStyle = '#6a4a26';
    [0, 46, 98].forEach((bx) => ctx.fillRect(x + bx, py + 8, 14, 10));
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x, py + 8, 112, 2);
  }
  // Bricks stacked on the top.
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4 - (r % 2); c++) {
      ctx.fillStyle = vGradient(ctx, y - 70 - r * 12, y - 58 - r * 12, [
        [0, '#c9704f'],
        [1, '#8a3e28'],
      ]);
      ctx.fillRect(x + 6 + c * 25 + (r % 2) * 12, y - 70 - r * 12 + 6, 23, 11);
      ctx.fillStyle = 'rgba(255,230,200,0.4)';
      ctx.fillRect(x + 6 + c * 25 + (r % 2) * 12, y - 70 - r * 12 + 6, 23, 1.2);
    }
  }
}

function paintBarrels(ctx: Ctx, x: number, y: number): void {
  [
    [0, 0, '#e8742a'],
    [44, 8, '#2f6fc4'],
  ].forEach(([dx, dy, color]) => {
    const bx = x + (dx as number);
    const by = y + (dy as number);
    floorShadow(ctx, bx + 6, by + 6, 28, 8, 0.4);
    ctx.fillStyle = hGradient(ctx, bx - 20, bx + 20, [
      [0, css(parseInt((color as string).slice(1), 16), 0.25)],
      [0.55, color as string],
      [1, css(parseInt((color as string).slice(1), 16), -0.4)],
    ]);
    roundRect(ctx, bx - 20, by - 52, 40, 54, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    [-36, -18].forEach((ry) => ctx.fillRect(bx - 20, by + ry, 40, 2.4));
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(bx - 20, by - 52, 40, 1.6);
    ctx.fillStyle = vGradient(ctx, by - 56, by - 48, [[0, '#d8d8d8'], [1, '#7c7c7c']]);
    ellipse(ctx, bx, by - 52, 20, 5);
    ctx.fill();
  });
}

function paintCementBags(ctx: Ctx, x: number, y: number): void {
  floorShadow(ctx, x + 40, y + 10, 70, 12, 0.35);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3 - r; c++) {
      const bx = x + c * 46 + r * 23;
      const by = y - r * 20;
      ctx.fillStyle = vGradient(ctx, by - 22, by + 4, [
        [0, '#e8e4da'],
        [1, '#a9a498'],
      ]);
      roundRect(ctx, bx, by - 22, 44, 26, 8);
      ctx.fill();
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(bx + 10, by - 15, 24, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(bx + 6, by - 22, 32, 1.6);
    }
  }
}

// Mesh panels on concrete feet along the front of the plot.
function paintMeshFence(ctx: Ctx, w: number, base: number): void {
  const height = 84;
  for (let x = 6; x < w; x += 118) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ellipse(ctx, x + 59, base + 4, 64, 6);
    ctx.fill();
    ctx.strokeStyle = '#b9bec4';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 2, base - height, 114, height - 6);
    ctx.strokeStyle = 'rgba(200,205,210,0.55)';
    ctx.lineWidth = 1;
    for (let gx = x + 10; gx < x + 116; gx += 10) {
      ctx.beginPath();
      ctx.moveTo(gx, base - height);
      ctx.lineTo(gx, base - 6);
      ctx.stroke();
    }
    for (let gy = base - height + 10; gy < base - 6; gy += 10) {
      ctx.beginPath();
      ctx.moveTo(x + 2, gy);
      ctx.lineTo(x + 116, gy);
      ctx.stroke();
    }
    ctx.fillStyle = vGradient(ctx, base - 10, base + 2, [
      [0, '#cfcac0'],
      [1, '#8f8a81'],
    ]);
    roundRect(ctx, x - 8, base - 10, 22, 12, 3);
    ctx.fill();
  }
}

// The top of a house seen from the front and above: a flat roof with a parapet and what stands on it (air
// conditioners, a chimney, an antenna, a water tank). Painted in the band ROOFLINE_HEIGHT above HOUSE_TOP, in
// world y and local x from x0.
export function paintRoofline(ctx: Ctx, x0: number, width: number, seed: number): void {
  const random = seeded(seed);
  const bottom = HOUSE_TOP;
  const top = bottom - ROOFLINE_HEIGHT;
  const capTop = bottom - 16;
  const deckTop = bottom - 46;
  // The roof deck behind the parapet: tar membrane with seams.
  ctx.fillStyle = vGradient(ctx, deckTop, capTop, [
    [0, '#5f5d59'],
    [1, '#7c7972'],
  ]);
  ctx.fillRect(x0, deckTop, width, capTop - deckTop);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = x0 + 40; x < x0 + width; x += 90) ctx.fillRect(x, deckTop, 1.6, capTop - deckTop);
  // The back parapet, a lit coping and its shaded face.
  ctx.fillStyle = vGradient(ctx, deckTop - 14, deckTop, [
    [0, '#e9e3d6'],
    [1, '#b7b0a2'],
  ]);
  ctx.fillRect(x0, deckTop - 14, width, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(x0, deckTop - 14, width, 1.6);
  // Things on the roof: stacks, units and an antenna, spaced along it.
  for (let x = x0 + 30; x < x0 + width - 40; x += 90 + random() * 120) {
    const kind = Math.floor(random() * 4);
    const base = capTop - 10;
    floorShadow(ctx, x + 18, base + 2, 30, 5, 0.3);
    if (kind === 0) {
      // Air conditioner.
      ctx.fillStyle = vGradient(ctx, base - 34, base, [[0, '#e8ecee'], [1, '#98a2a8']]);
      ctx.fillRect(x, base - 34, 54, 34);
      ctx.fillStyle = '#3a4147';
      ellipse(ctx, x + 27, base - 17, 13, 13);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(x, base - 34, 54, 1.6);
    } else if (kind === 1) {
      // Brick chimney with a cap.
      ctx.fillStyle = vGradient(ctx, base - 52, base, [[0, '#b0604a'], [1, '#7c3a28']]);
      ctx.fillRect(x + 8, base - 52, 26, 52);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let y = base - 46; y < base; y += 9) ctx.fillRect(x + 8, y, 26, 1.4);
      ctx.fillStyle = '#d8d2c4';
      ctx.fillRect(x + 4, base - 58, 34, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(x + 4, base - 58, 34, 1.4);
    } else if (kind === 2) {
      // Antenna mast with cross bars.
      ctx.strokeStyle = '#4a545a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 20, base);
      ctx.lineTo(x + 20, base - 66);
      ctx.moveTo(x + 6, base - 50);
      ctx.lineTo(x + 34, base - 50);
      ctx.moveTo(x + 10, base - 60);
      ctx.lineTo(x + 30, base - 60);
      ctx.stroke();
    } else {
      // A small water tank on legs.
      ctx.fillStyle = vGradient(ctx, base - 44, base - 14, [[0, '#a8764a'], [1, '#6e4a2c']]);
      ctx.fillRect(x + 4, base - 44, 34, 30);
      ctx.strokeStyle = 'rgba(30,15,5,0.5)';
      ctx.lineWidth = 1.4;
      for (let y = base - 38; y < base - 14; y += 8) {
        ctx.beginPath();
        ctx.moveTo(x + 4, y);
        ctx.lineTo(x + 38, y);
        ctx.stroke();
      }
      ctx.fillStyle = '#4a3220';
      ctx.fillRect(x + 8, base - 14, 4, 14);
      ctx.fillRect(x + 30, base - 14, 4, 14);
    }
  }
  // The front parapet: coping, face and its shadow on the deck.
  ctx.fillStyle = vGradient(ctx, capTop - 6, capTop, [
    [0, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.3)'],
  ]);
  ctx.fillRect(x0, capTop - 6, width, 6);
  ctx.fillStyle = vGradient(ctx, capTop, capTop + 8, [
    [0, '#f1ece0'],
    [1, '#cfc8ba'],
  ]);
  ctx.fillRect(x0, capTop, width, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(x0, capTop, width, 1.4);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x0, capTop + 8, width, 8);
  void top;
}

// The bakery's roof: terracotta tiles on a sloped front, a chimney and a small dormer window.
export function paintBakeryRoof(ctx: Ctx): void {
  const w = BAKERY.width;
  const h = ROOFLINE_HEIGHT;
  // Ridge to eaves: the sloped tile face.
  ctx.fillStyle = vGradient(ctx, 10, h, [
    [0, css(TERRACOTTA, 0.1)],
    [1, css(TERRACOTTA, -0.35)],
  ]);
  ctx.beginPath();
  ctx.moveTo(14, h);
  ctx.lineTo(44, 14);
  ctx.lineTo(w - 44, 14);
  ctx.lineTo(w - 14, h);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  const random = seeded(51);
  for (let row = 0; row < 6; row++) {
    const y = 14 + row * 11;
    for (let x = row % 2 === 0 ? 0 : -9; x < w; x += 18) {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(x, y + 9, 18, 1.6);
      ctx.fillStyle = random() < 0.5 ? 'rgba(255,200,160,0.12)' : 'rgba(40,10,0,0.1)';
      ctx.fillRect(x + 1, y, 16, 9);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x + 17, y, 1.2, 10);
    }
  }
  ctx.restore();
  // Ridge cap and the lit upper edge.
  ctx.fillStyle = css(TERRACOTTA, 0.3);
  roundRect(ctx, 38, 8, w - 76, 9, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(42, 9, w - 84, 1.6);
  // Chimney.
  ctx.fillStyle = vGradient(ctx, -4, 40, [[0, '#b0604a'], [1, '#7c3a28']]);
  ctx.fillRect(90, -6, 30, 50);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 0; y < 44; y += 9) ctx.fillRect(90, y, 30, 1.4);
  ctx.fillStyle = '#d8d2c4';
  ctx.fillRect(86, -12, 38, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(86, -12, 38, 1.4);
  // Dormer: a little window in the roof.
  ctx.fillStyle = css(CREAM, 0.15);
  ctx.beginPath();
  ctx.moveTo(300, h - 8);
  ctx.lineTo(300, 34);
  ctx.lineTo(330, 20);
  ctx.lineTo(360, 34);
  ctx.lineTo(360, h - 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(20,10,0,0.6)';
  ctx.fillRect(309, 40, 42, h - 54);
  ctx.fillStyle = 'rgba(160,195,215,0.9)';
  ctx.fillRect(312, 43, 36, h - 60);
  ctx.fillStyle = css(CREAM, 0.4);
  ctx.fillRect(329, 43, 2, h - 60);
}

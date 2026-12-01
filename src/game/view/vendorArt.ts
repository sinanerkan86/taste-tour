import type Phaser from 'phaser';
import { bubbleBase } from './cafeArt';
import { type Ctx, css, ellipse, floorShadow, hGradient, paintTexture, radial, roundRect, seeded, vGradient } from './paint';
import { VENDOR_FOOT, VENDOR_SIZE, type VendorId } from './vendorThemes';

// Art of the street-food carts (see StreetVendor.ts): one painter per city. Every cart is drawn in a 240 x 290 texture
// with the ground between its wheels at VENDOR_FOOT. Three layers: `back` (shadow, back panels, the umbrella's pole;
// the vendor stands in front of it), `front` (the counter, props and anything that hides the vendor's legs) and `top`
// (the umbrella or canopy, which sways a little around its pivot at SWAY_Y). Wheels are seen edge-on.

const G = VENDOR_FOOT.y;
const CX = VENDOR_FOOT.x;
// The top of the counter, where the vendor's hands are, and the pivot of the swaying top.
const COUNTER = G - 80;
export const SWAY_Y = 100;
const TAU = Math.PI * 2;

interface CartPainter {
  back: (ctx: Ctx) => void;
  front: (ctx: Ctx) => void;
  top?: (ctx: Ctx) => void;
}

// --- Small building blocks -------------------------------------------------------------------

// A volumetric box: side shading, a lit top edge, a soft dark bottom and a thin outline.
function body(ctx: Ctx, x: number, y: number, w: number, h: number, color: number, r = 5): void {
  ctx.fillStyle = hGradient(ctx, x, x + w, [[0, css(color, -0.2)], [0.22, css(color, 0.14)], [0.6, css(color, 0)], [1, css(color, -0.3)]]);
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, y, y + h, [[0, 'rgba(255,255,255,0.22)'], [0.18, 'rgba(255,255,255,0)'], [0.7, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.3)']]);
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + r, y + 1.2);
  ctx.lineTo(x + w - r, y + 1.2);
  ctx.stroke();
  ctx.strokeStyle = css(color, -0.55, 0.85);
  ctx.lineWidth = 1.2;
  roundRect(ctx, x, y, w, h, r);
  ctx.stroke();
}

// Brass or steel trim: a thin horizontal strip with a bright middle.
function strip(ctx: Ctx, x: number, y: number, w: number, h: number, color: number): void {
  ctx.fillStyle = vGradient(ctx, y, y + h, [[0, css(color, 0.4)], [0.45, css(color, 0.05)], [1, css(color, -0.4)]]);
  ctx.fillRect(x, y, w, h);
}

const BRASS = 0xd9a93a;
const STEEL = 0xcfd5db;

function metalGradient(ctx: Ctx, x0: number, x1: number, color: number): CanvasGradient {
  return hGradient(ctx, x0, x1, [[0, css(color, -0.35)], [0.25, css(color, 0.3)], [0.5, css(color, 0.05)], [1, css(color, -0.4)]]);
}

// A wheel seen edge-on: a dark tyre, a lighter rim and a hub.
function wheel(ctx: Ctx, cx: number, r: number, rim: number, tyre = 0x26262a): void {
  const cy = G - r;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, cx + 3, G - 2, r * 0.5, 4);
  ctx.fill();
  ctx.fillStyle = hGradient(ctx, cx - r * 0.42, cx + r * 0.42, [[0, css(tyre, 0.25)], [0.4, css(tyre, 0)], [1, css(tyre, -0.3)]]);
  ellipse(ctx, cx, cy, r * 0.42, r);
  ctx.fill();
  ctx.fillStyle = metalGradient(ctx, cx - r * 0.25, cx + r * 0.25, rim);
  ellipse(ctx, cx, cy, r * 0.26, r * 0.62);
  ctx.fill();
  ctx.fillStyle = css(rim, -0.45);
  ellipse(ctx, cx, cy, r * 0.1, r * 0.14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.4, r * 0.97, 0, Math.PI * 1.15, Math.PI * 1.55);
  ctx.stroke();
}

function pole(ctx: Ctx, x: number, y0: number, y1: number, w: number, color: number): void {
  ctx.fillStyle = hGradient(ctx, x - w / 2, x + w / 2, [[0, css(color, -0.35)], [0.35, css(color, 0.3)], [1, css(color, -0.4)]]);
  ctx.fillRect(x - w / 2, y0, w, y1 - y0);
}

function sphere(ctx: Ctx, x: number, y: number, r: number, color: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ellipse(ctx, x + 1.5, y + r * 0.85, r * 0.8, r * 0.28);
  ctx.fill();
  ctx.fillStyle = radial(ctx, x, y, 0, r * 1.1, [[0, css(color, 0.35)], [0.55, css(color, 0)], [1, css(color, -0.4)]], x - r * 0.35, y - r * 0.4);
  ellipse(ctx, x, y, r, r);
  ctx.fill();
}

// A striped dome seen from the front with a scalloped edge: umbrellas and parasols. rimY is where the edge hangs.
function dome(ctx: Ctx, cx: number, rimY: number, rx: number, rise: number, colors: number[], n = 8): void {
  const top = rimY - rise;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(cx - rx, rimY);
    ctx.bezierCurveTo(cx - rx, top + rise * 0.12, cx - rx * 0.5, top, cx, top);
    ctx.bezierCurveTo(cx + rx * 0.5, top, cx + rx, top + rise * 0.12, cx + rx, rimY);
    const step = (rx * 2) / n;
    for (let k = n - 1; k >= 0; k--) ctx.quadraticCurveTo(cx - rx + step * (k + 0.5), rimY + 11, cx - rx + step * k, rimY);
    ctx.closePath();
  };
  ctx.save();
  path();
  ctx.clip();
  // Wedges run from the apex past the rim (the clip rounds them into a dome).
  const fan = Math.min(1.45, Math.atan2(rx, rimY - top + 6) * 1.6);
  const ray = (k: number): [number, number] => {
    const angle = -fan + (fan * 2 * k) / n;
    return [cx + Math.sin(angle) * 500, top - 6 + Math.cos(angle) * 500];
  };
  for (let k = 0; k < n; k++) {
    ctx.fillStyle = css(colors[k % colors.length]);
    ctx.beginPath();
    ctx.moveTo(cx, top - 6);
    ctx.lineTo(...ray(k));
    ctx.lineTo(...ray(k + 1));
    ctx.closePath();
    ctx.fill();
  }
  // Volume: dark edges, a bright shoulder, a darker lip under the rim and thin ribs.
  ctx.fillStyle = hGradient(ctx, cx - rx, cx + rx, [[0, 'rgba(10,5,0,0.38)'], [0.3, 'rgba(255,255,255,0.1)'], [0.42, 'rgba(255,255,255,0.28)'], [0.6, 'rgba(0,0,0,0)'], [1, 'rgba(10,5,0,0.42)']]);
  ctx.fillRect(cx - rx, top - 8, rx * 2, rise + 30);
  ctx.fillStyle = vGradient(ctx, top, rimY + 10, [[0, 'rgba(255,255,255,0.18)'], [0.5, 'rgba(255,255,255,0)'], [0.85, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.3)']]);
  ctx.fillRect(cx - rx, top - 8, rx * 2, rise + 30);
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 1;
  for (let k = 1; k < n; k++) {
    ctx.beginPath();
    ctx.moveTo(cx, top - 2);
    ctx.lineTo(...ray(k));
    ctx.stroke();
  }
  ctx.restore();
  path();
  ctx.strokeStyle = 'rgba(30,15,5,0.55)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  // Rim light along the top and a golden finial.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.78, top + rise * 0.3);
  ctx.bezierCurveTo(cx - rx * 0.5, top + 2, cx - rx * 0.25, top + 1, cx - 4, top + 1);
  ctx.stroke();
  sphere(ctx, cx, top - 5, 4.5, BRASS);
}

// A flat striped awning with a scalloped hem, between two edges.
function awning(ctx: Ctx, x: number, y: number, w: number, h: number, colors: number[], n: number, slope = 8): void {
  const step = w / n;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  roundRect(ctx, x + 3, y + 6, w, h + 2, 4);
  ctx.fill();
  for (let k = 0; k < n; k++) {
    const x0 = x + step * k;
    ctx.fillStyle = css(colors[k % colors.length]);
    ctx.beginPath();
    ctx.moveTo(x0 + slope * (k / n - 0.5) * 0.2, y);
    ctx.lineTo(x0 + step, y);
    ctx.lineTo(x0 + step, y + h - 6);
    ctx.quadraticCurveTo(x0 + step / 2, y + h + 9, x0, y + h - 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = hGradient(ctx, x, x + w, [[0, 'rgba(10,5,0,0.3)'], [0.3, 'rgba(255,255,255,0.14)'], [0.7, 'rgba(0,0,0,0)'], [1, 'rgba(10,5,0,0.34)']]);
  ctx.fillRect(x, y, w, h + 4);
  ctx.fillStyle = vGradient(ctx, y, y + h, [[0, 'rgba(255,255,255,0.3)'], [0.3, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.25)']]);
  ctx.fillRect(x, y, w, h + 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 1);
  ctx.lineTo(x + w - 2, y + 1);
  ctx.stroke();
}

function glass(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = vGradient(ctx, y, y + h, [[0, 'rgba(220,240,255,0.34)'], [1, 'rgba(170,205,230,0.16)']]);
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.12, y + 2);
  ctx.lineTo(x + w * 0.3, y + 2);
  ctx.lineTo(x + w * 0.16, y + h - 2);
  ctx.lineTo(x + 2, y + h - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 4);
  ctx.stroke();
}

function counterSlab(ctx: Ctx, x: number, w: number, color: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, x + 2, COUNTER + 2, w, 8, 3);
  ctx.fill();
  strip(ctx, x, COUNTER - 4, w, 9, color);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(x + 3, COUNTER - 4, w - 6, 1.4);
}

function planks(ctx: Ctx, x: number, y: number, w: number, h: number, color: number, n: number, seed: number): void {
  const random = seeded(seed);
  const step = w / n;
  for (let k = 0; k < n; k++) {
    const tone = (random() - 0.5) * 0.18;
    ctx.fillStyle = vGradient(ctx, y, y + h, [[0, css(color, tone + 0.08)], [1, css(color, tone - 0.14)]]);
    ctx.fillRect(x + step * k, y, step - 1, h);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + step * k, y, 1.2, h);
    ctx.strokeStyle = css(color, -0.5, 0.22);
    ctx.lineWidth = 0.8;
    for (let g = 0; g < 2; g++) {
      const gx = x + step * k + step * (0.3 + 0.4 * random());
      ctx.beginPath();
      ctx.moveTo(gx, y + 4);
      ctx.lineTo(gx + (random() - 0.5) * 3, y + h - 4);
      ctx.stroke();
    }
  }
  ctx.fillStyle = hGradient(ctx, x, x + w, [[0, 'rgba(0,0,0,0.28)'], [0.2, 'rgba(0,0,0,0)'], [0.8, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.34)']]);
  ctx.fillRect(x, y, w, h);
}

function chalk(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, x + 2, y + 3, w, h, 3);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, y, y + h, [[0, '#35453f'], [1, '#222d29']]);
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.strokeStyle = '#a77a45';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 3);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + h - 8);
  ctx.lineTo(x + w - 14, y + 8);
  ctx.stroke();
}

// --- The carts -------------------------------------------------------------------------------

const baseShadow = (ctx: Ctx): void => floorShadow(ctx, CX, G - 4, 108, 15, 0.4);

// A hanging simit ring (a bagel with sesame) from the front, for the cart and the bubble.
function simit(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, hole: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ellipse(ctx, cx + 1.5, cy + 2.5, rx, ry);
  ctx.fill();
  ctx.fillStyle = radial(ctx, cx, cy, 0, rx * 1.2, [[0, '#f0b45e'], [0.6, '#c9792c'], [1, '#8a4a18']], cx - rx * 0.3, cy - ry * 0.4);
  ellipse(ctx, cx, cy, rx, ry);
  ctx.fill();
  ctx.fillStyle = hole;
  ellipse(ctx, cx, cy, rx * 0.36, ry * 0.34);
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,40,10,0.5)';
  ctx.lineWidth = 0.9;
  ellipse(ctx, cx, cy, rx * 0.36, ry * 0.34);
  ctx.stroke();
  const random = seeded(Math.round(cx * 7 + cy * 13));
  ctx.fillStyle = '#fff1cf';
  for (let i = 0; i < 9; i++) {
    const a = random() * TAU;
    const d = 0.55 + random() * 0.38;
    ellipse(ctx, cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 1.3, 0.8);
    ctx.fill();
  }
}

const istanbul: CartPainter = {
  back: (ctx) => {
    baseShadow(ctx);
    body(ctx, 58, 72, 124, 118, 0x6e2a1e, 4);
    ctx.fillStyle = 'rgba(120,60,20,0.16)';
    ctx.fillRect(66, 84, 108, 96);
    strip(ctx, 58, 126, 124, 5, BRASS);
    pole(ctx, 58, 44, 190, 5, BRASS);
    pole(ctx, 182, 44, 190, 5, BRASS);
  },
  front: (ctx) => {
    wheel(ctx, 66, 20, BRASS);
    wheel(ctx, 174, 20, BRASS);
    body(ctx, 46, COUNTER, 148, 58, 0xc4251c, 5);
    // white band with brass lines, an ornate medallion in the middle
    ctx.fillStyle = vGradient(ctx, COUNTER + 20, COUNTER + 34, [[0, '#fffaf0'], [1, '#e8dcc4']]);
    ctx.fillRect(48, COUNTER + 20, 144, 14);
    strip(ctx, 48, COUNTER + 18, 144, 3, BRASS);
    strip(ctx, 48, COUNTER + 34, 144, 3, BRASS);
    ctx.fillStyle = radial(ctx, CX, COUNTER + 27, 1, 17, [[0, css(BRASS, 0.5)], [1, css(BRASS, -0.35)]], CX - 5, COUNTER + 22);
    ellipse(ctx, CX, COUNTER + 27, 15, 15);
    ctx.fill();
    ctx.fillStyle = '#b3261c';
    ellipse(ctx, CX, COUNTER + 27, 10, 10);
    ctx.fill();
    simit(ctx, CX, COUNTER + 27, 7, 6, '#b3261c');
    counterSlab(ctx, 44, 152, BRASS);
    // glass case with simit stacked on a rack
    const random = seeded(4);
    for (let row = 0; row < 2; row++) {
      for (let k = 0; k < 6; k++) simit(ctx, 74 + k * 18 + (row % 2) * 8 + random() * 2, COUNTER - 7 - row * 9, 10, 7.5, '#7a4a22');
    }
    glass(ctx, 58, COUNTER - 26, 124, 22);
    strip(ctx, 56, COUNTER - 29, 128, 5, BRASS);
    // the tall rack of rings on poles at the left end
    pole(ctx, 31, 80, COUNTER, 5, BRASS);
    strip(ctx, 20, COUNTER - 4, 24, 6, BRASS);
    for (let k = 0; k < 7; k++) simit(ctx, 31, 98 + k * 12, 14, 8.5, '#6a3c18');
    sphere(ctx, 31, 76, 4, BRASS);
    // the red-and-white awning above
    awning(ctx, 46, 38, 148, 26, [0xc4251c, 0xfff6e6], 10);
  },
};

const rome: CartPainter = {
  back: (ctx) => {
    baseShadow(ctx);
    pole(ctx, CX, 104, COUNTER, 5, 0xdadde0);
  },
  front: (ctx) => {
    wheel(ctx, 66, 20, 0xeadfd0);
    wheel(ctx, 174, 20, 0xeadfd0);
    body(ctx, 52, COUNTER - 6, 136, 64, 0xa9e1cf, 7);
    // scalloped cream trim along the top and a cone painted on the front
    ctx.fillStyle = '#fff6e4';
    for (let k = 0; k < 10; k++) {
      ellipse(ctx, 62 + k * 13.5, COUNTER + 4, 7.5, 7);
      ctx.fill();
    }
    ctx.fillStyle = vGradient(ctx, COUNTER + 14, COUNTER + 52, [[0, '#f0c27a'], [1, '#c98f46']]);
    ctx.beginPath();
    ctx.moveTo(CX - 11, COUNTER + 22);
    ctx.lineTo(CX + 11, COUNTER + 22);
    ctx.lineTo(CX, COUNTER + 52);
    ctx.closePath();
    ctx.fill();
    sphere(ctx, CX, COUNTER + 14, 11, 0xff8fb3);
    sphere(ctx, CX - 2, COUNTER + 5, 8.5, 0xf6f0c0);
    sphere(ctx, CX + 2, COUNTER - 2, 3.5, 0xd8242a);
    // the tubs: gelato in rounded mounds with a swirl
    [[76, 0xff8fb3], [104, 0x8fd9a8], [136, 0xf7e07a], [164, 0x8a5a3a]].forEach(([x, color], i) => {
      ctx.fillStyle = vGradient(ctx, COUNTER - 20, COUNTER - 4, [[0, '#f4f6f8'], [1, '#b8bfc6']]);
      ellipse(ctx, x, COUNTER - 8, 19, 7);
      ctx.fill();
      ctx.fillStyle = radial(ctx, x - 5, COUNTER - 22, 1, 24, [[0, css(color, 0.3)], [1, css(color, -0.2)]]);
      ctx.beginPath();
      ctx.ellipse(x, COUNTER - 12, 16, 11, 0, Math.PI, TAU);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = css(color, 0.4, 0.8);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, COUNTER - 16, 8, Math.PI * (1.1 + i * 0.1), Math.PI * 1.9);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(56, COUNTER - 8);
    ctx.lineTo(184, COUNTER - 8);
    ctx.stroke();
  },
  top: (ctx) => dome(ctx, CX, SWAY_Y, 104, 54, [0xff9ec0, 0xfffaf0], 8),
};

const paris: CartPainter = {
  back: (ctx) => {
    baseShadow(ctx);
    planks(ctx, 54, 70, 132, 120, 0x8a5a34, 9, 11);
    // a shelf with jars and a copper pan
    strip(ctx, 54, 116, 132, 5, 0x6b4426);
    [[72, 0xe8b04a], [88, 0xc0392b], [104, 0x7ab36a]].forEach(([x, color]) => {
      ctx.fillStyle = vGradient(ctx, 96, 116, [[0, css(color, 0.2)], [1, css(color, -0.3)]]);
      roundRect(ctx, x - 6, 98, 13, 18, 3);
      ctx.fill();
      ctx.fillStyle = '#f2e6cc';
      ctx.fillRect(x - 5, 95, 11, 4);
    });
    ctx.fillStyle = metalGradient(ctx, 150, 176, 0xc77b3d);
    ellipse(ctx, 164, 108, 14, 8);
    ctx.fill();
    pole(ctx, 50, 44, 190, 6, 0x6b4426);
    pole(ctx, 190, 44, 190, 6, 0x6b4426);
  },
  front: (ctx) => {
    // spoked wooden wheels
    [66, 174].forEach((x) => wheel(ctx, x, 20, 0xb98a55, 0x3a2a1c));
    body(ctx, 46, COUNTER, 148, 58, 0xa8693a, 4);
    planks(ctx, 48, COUNTER + 2, 144, 54, 0xa8693a, 8, 5);
    counterSlab(ctx, 44, 152, 0x6b4426);
    // the chalk sign: a folded crepe with a strawberry, as a pictogram
    chalk(ctx, 60, COUNTER + 10, 58, 40);
    ctx.fillStyle = '#f4efe2';
    ctx.beginPath();
    ctx.moveTo(74, COUNTER + 40);
    ctx.lineTo(104, COUNTER + 40);
    ctx.lineTo(89, COUNTER + 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e8b0b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(89, COUNTER + 18);
    ctx.lineTo(89, COUNTER + 40);
    ctx.stroke();
    ctx.fillStyle = '#f2a3b0';
    ellipse(ctx, 106, COUNTER + 22, 4.5, 5.5);
    ctx.fill();
    ctx.fillStyle = '#9ccf8a';
    ctx.fillRect(104, COUNTER + 15, 4, 3);
    // the round griddle with a crepe being spread
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ellipse(ctx, 158, COUNTER + 3, 33, 8);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, COUNTER - 16, COUNTER + 2, [[0, '#55565c'], [1, '#202226']]);
    ellipse(ctx, 156, COUNTER - 6, 32, 9);
    ctx.fill();
    ctx.fillStyle = radial(ctx, 150, COUNTER - 9, 1, 28, [[0, '#f4d28a'], [1, '#d49a4a']]);
    ellipse(ctx, 156, COUNTER - 7, 24, 6.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(156, COUNTER - 7, 31, 8.4, 0, Math.PI * 1.05, Math.PI * 1.6);
    ctx.stroke();
    ctx.strokeStyle = '#7a4a26';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(140, COUNTER - 10);
    ctx.lineTo(176, COUNTER - 7);
    ctx.stroke();
    // blue-and-white awning
    awning(ctx, 44, 38, 152, 30, [0x2a4f9c, 0xfffaf0], 12);
  },
};

const cairo: CartPainter = {
  back: (ctx) => {
    baseShadow(ctx);
    body(ctx, 60, 60, 120, 130, 0x8c1f2e, 4);
    // a keyhole arch painted with gold
    ctx.strokeStyle = css(BRASS, 0.1);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(72, 188);
    ctx.lineTo(72, 100);
    ctx.quadraticCurveTo(72, 70, 120, 66);
    ctx.quadraticCurveTo(168, 70, 168, 100);
    ctx.lineTo(168, 188);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.moveTo(76, 188);
    ctx.lineTo(76, 100);
    ctx.quadraticCurveTo(76, 76, 120, 72);
    ctx.quadraticCurveTo(164, 76, 164, 100);
    ctx.lineTo(164, 188);
    ctx.fill();
  },
  front: (ctx) => {
    [66, 174].forEach((x) => wheel(ctx, x, 22, BRASS, 0x4a2e1c));
    body(ctx, 46, COUNTER, 148, 58, 0x1f8a8a, 5);
    // gold ornament: a row of diamonds and arches
    ctx.strokeStyle = css(BRASS, 0.2);
    ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      const x = 62 + k * 29;
      ctx.beginPath();
      ctx.moveTo(x, COUNTER + 30);
      ctx.lineTo(x + 12, COUNTER + 14);
      ctx.lineTo(x + 24, COUNTER + 30);
      ctx.lineTo(x + 12, COUNTER + 46);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = k % 2 ? '#e8493a' : '#f2c14e';
      ellipse(ctx, x + 12, COUNTER + 30, 3.6, 3.6);
      ctx.fill();
    }
    strip(ctx, 46, COUNTER + 2, 148, 4, BRASS);
    strip(ctx, 46, COUNTER + 52, 148, 4, BRASS);
    counterSlab(ctx, 44, 152, BRASS);
    // the qidra: a big brass pot with a lid and two handles
    const px = 92;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ellipse(ctx, px + 4, COUNTER + 2, 36, 7);
    ctx.fill();
    ctx.fillStyle = metalGradient(ctx, px - 36, px + 36, 0xd9a03a);
    ctx.beginPath();
    ctx.moveTo(px - 26, COUNTER - 52);
    ctx.bezierCurveTo(px - 46, COUNTER - 36, px - 40, COUNTER - 4, px - 24, COUNTER);
    ctx.lineTo(px + 24, COUNTER);
    ctx.bezierCurveTo(px + 40, COUNTER - 4, px + 46, COUNTER - 36, px + 26, COUNTER - 52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,5,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    strip(ctx, px - 30, COUNTER - 54, 60, 7, 0xe6b64a);
    ctx.fillStyle = metalGradient(ctx, px - 26, px + 26, 0xe6b64a);
    ctx.beginPath();
    ctx.ellipse(px, COUNTER - 55, 26, 12, 0, Math.PI, TAU);
    ctx.fill();
    sphere(ctx, px, COUNTER - 72, 5, 0xf0c25a);
    ctx.strokeStyle = css(0xb87a1c, -0.2);
    ctx.lineWidth = 3;
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.arc(px + s * 40, COUNTER - 30, 8, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : -Math.PI / 2);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - 28, COUNTER - 40);
    ctx.quadraticCurveTo(px - 34, COUNTER - 22, px - 24, COUNTER - 8);
    ctx.stroke();
    // a tray of baladi bread
    ctx.fillStyle = metalGradient(ctx, 130, 190, 0xc9a35a);
    ellipse(ctx, 160, COUNTER - 2, 28, 6);
    ctx.fill();
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = radial(ctx, 154, COUNTER - 10 - k * 6, 1, 26, [[0, '#f3d596'], [1, '#c98f4a']]);
      ellipse(ctx, 160 + (k % 2 ? 3 : -3), COUNTER - 6 - k * 5, 24, 6.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,70,20,0.4)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  },
};

const mumbai: CartPainter = {
  back: (ctx) => {
    baseShadow(ctx);
    pole(ctx, 52, 96, COUNTER, 5, 0x6c4a2a);
    pole(ctx, 188, 96, COUNTER, 5, 0x6c4a2a);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(56, 100, 132, 88);
  },
  front: (ctx) => {
    [66, 174].forEach((x) => wheel(ctx, x, 20, 0xd9d9d9));
    body(ctx, 46, COUNTER, 148, 58, 0xe8338b, 5);
    // yellow band and a row of dots, like the city's taxis' painted trim
    ctx.fillStyle = vGradient(ctx, COUNTER + 22, COUNTER + 36, [[0, '#ffd23a'], [1, '#e8a812']]);
    ctx.fillRect(48, COUNTER + 22, 144, 14);
    ctx.fillStyle = '#e8338b';
    for (let k = 0; k < 14; k++) {
      ellipse(ctx, 56 + k * 10.2, COUNTER + 29, 2.2, 2.2);
      ctx.fill();
    }
    ctx.fillStyle = '#1fb5b0';
    ctx.fillRect(48, COUNTER + 46, 144, 6);
    counterSlab(ctx, 44, 152, 0x9aa3ab);
    // the steel kettle on a stove with a little flame
    const kx = 90;
    ctx.fillStyle = '#2f3438';
    roundRect(ctx, kx - 28, COUNTER - 12, 56, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.moveTo(kx - 10, COUNTER - 8);
    ctx.quadraticCurveTo(kx - 6, COUNTER - 22, kx - 3, COUNTER - 8);
    ctx.quadraticCurveTo(kx + 2, COUNTER - 24, kx + 6, COUNTER - 8);
    ctx.fill();
    ctx.fillStyle = metalGradient(ctx, kx - 24, kx + 24, STEEL);
    ctx.beginPath();
    ctx.moveTo(kx - 14, COUNTER - 62);
    ctx.lineTo(kx + 14, COUNTER - 62);
    ctx.bezierCurveTo(kx + 30, COUNTER - 48, kx + 30, COUNTER - 22, kx + 22, COUNTER - 16);
    ctx.lineTo(kx - 22, COUNTER - 16);
    ctx.bezierCurveTo(kx - 30, COUNTER - 22, kx - 30, COUNTER - 48, kx - 14, COUNTER - 62);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,60,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = metalGradient(ctx, kx - 14, kx + 14, STEEL);
    ellipse(ctx, kx, COUNTER - 63, 14, 4);
    ctx.fill();
    sphere(ctx, kx, COUNTER - 70, 4, 0x8e9aa4);
    // spout, handle
    ctx.strokeStyle = css(STEEL, -0.15);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(kx - 22, COUNTER - 28);
    ctx.quadraticCurveTo(kx - 38, COUNTER - 40, kx - 40, COUNTER - 56);
    ctx.stroke();
    ctx.strokeStyle = '#3a2a1e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(kx + 18, COUNTER - 58);
    ctx.bezierCurveTo(kx + 44, COUNTER - 66, kx + 44, COUNTER - 28, kx + 24, COUNTER - 26);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(kx - 18, COUNTER - 54);
    ctx.quadraticCurveTo(kx - 24, COUNTER - 38, kx - 18, COUNTER - 22);
    ctx.stroke();
    // a tray of small tea glasses
    ctx.fillStyle = metalGradient(ctx, 132, 186, STEEL);
    ellipse(ctx, 160, COUNTER - 3, 28, 5);
    ctx.fill();
    for (let k = 0; k < 4; k++) {
      const gx = 140 + k * 13;
      ctx.fillStyle = 'rgba(235,245,250,0.75)';
      ctx.beginPath();
      ctx.moveTo(gx - 5, COUNTER - 22);
      ctx.lineTo(gx + 5, COUNTER - 22);
      ctx.lineTo(gx + 3.5, COUNTER - 4);
      ctx.lineTo(gx - 3.5, COUNTER - 4);
      ctx.fill();
      ctx.fillStyle = vGradient(ctx, COUNTER - 19, COUNTER - 4, [[0, '#d98a2a'], [1, '#8a4a14']]);
      ctx.beginPath();
      ctx.moveTo(gx - 4.5, COUNTER - 18);
      ctx.lineTo(gx + 4.5, COUNTER - 18);
      ctx.lineTo(gx + 3.3, COUNTER - 4.5);
      ctx.lineTo(gx - 3.3, COUNTER - 4.5);
      ctx.fill();
    }
    // a marigold garland draped along the front
    const random = seeded(8);
    for (let k = 0; k < 17; k++) {
      const x = 50 + k * 8.6;
      const y = COUNTER + 8 + Math.sin((k / 16) * Math.PI) * 5;
      sphere(ctx, x, y, 4.2, k % 3 === 0 ? 0xff8a1a : random() < 0.5 ? 0xffb21a : 0xff6a1a);
    }
  },
  top: (ctx) => {
    // a striped canopy tilted slightly, with a fringe of tassels
    awning(ctx, 28, 62, 184, 34, [0xff7a1a, 0x1fb5b0, 0xe8338b, 0xffd23a], 12, 22);
    for (let k = 0; k < 13; k++) {
      const x = 30 + k * 15.2;
      ctx.fillStyle = css([0xff7a1a, 0x1fb5b0, 0xe8338b, 0xffd23a][k % 4]);
      ellipse(ctx, x, 104 + (k % 2) * 2, 2.6, 3.6);
      ctx.fill();
    }
  },
};

const bangkok: CartPainter = {
  back: (ctx) => {
    baseShadow(ctx);
    pole(ctx, CX, 104, COUNTER, 5, 0xc3c8cd);
    // hanging plastic bags and a rack at the back
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(56, 120, 128, 68);
  },
  front: (ctx) => {
    [66, 174].forEach((x) => wheel(ctx, x, 19, 0xcfd5db));
    body(ctx, 46, COUNTER, 148, 58, 0x1f9aa8, 5);
    ctx.fillStyle = '#ffd23a';
    ctx.fillRect(48, COUNTER + 14, 144, 5);
    // a skewer pictogram on the front panel
    ctx.strokeStyle = '#6b4426';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(CX + 36, COUNTER + 46);
    ctx.lineTo(CX + 66, COUNTER + 26);
    ctx.stroke();
    [[0, 0x9a4a22], [10, 0xb15a28], [20, 0x9a4a22]].forEach(([d, color]) => sphere(ctx, CX + 42 + d, COUNTER + 42 - d * 0.66, 5.5, color));
    // a stack of banana-leaf wrapped boxes on the right
    [0, 1].forEach((k) => body(ctx, 140, COUNTER - 12 - k * 14, 40, 14, k ? 0x7bbf5a : 0xe5ecd6, 3));
    counterSlab(ctx, 44, 152, STEEL);
    // the grill: a dark box with glowing coals and skewers lying across
    body(ctx, 54, COUNTER - 14, 76, 16, 0x2b2b2e, 3);
    ctx.fillStyle = vGradient(ctx, COUNTER - 12, COUNTER - 4, [[0, '#ff8a30'], [1, '#c93a10']]);
    roundRect(ctx, 58, COUNTER - 11, 68, 6, 2);
    ctx.fill();
    for (let k = 0; k < 4; k++) {
      const x = 62 + k * 16;
      ctx.strokeStyle = '#8a5a30';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 8, COUNTER - 8 + k * 0.5);
      ctx.lineTo(x + 18, COUNTER - 16 - k * 0.5);
      ctx.stroke();
      [0, 6, 12].forEach((d) => sphere(ctx, x + d, COUNTER - 11 - d * 0.3 - k * 0.4, 3.6, d === 6 ? 0x6a2f18 : 0x8a4220));
    }
  },
  top: (ctx) => dome(ctx, CX, SWAY_Y, 108, 56, [0xe63b2e, 0xffe9a8], 8),
};

const tokyo: CartPainter = {
  back: (ctx) => {
    baseShadow(ctx);
    planks(ctx, 54, 76, 132, 114, 0x5c3b22, 10, 21);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(54, 76, 132, 114);
  },
  front: (ctx) => {
    [62, 178].forEach((x) => wheel(ctx, x, 22, 0x8a5a34, 0x2a2018));
    // the dark posts and the tiled roof edge
    pole(ctx, 48, 44, COUNTER + 4, 8, 0x3a2414);
    pole(ctx, 192, 44, COUNTER + 4, 8, 0x3a2414);
    body(ctx, 46, COUNTER, 148, 58, 0xc79a62, 4);
    planks(ctx, 48, COUNTER + 2, 144, 54, 0xc79a62, 9, 3);
    ctx.fillStyle = '#2a1a10';
    ctx.fillRect(46, COUNTER + 24, 148, 3);
    counterSlab(ctx, 42, 156, 0x3a2414);
    // the roof
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.moveTo(36, 66);
    ctx.lineTo(204, 66);
    ctx.lineTo(194, 84);
    ctx.lineTo(46, 84);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 40, 66, [[0, '#4a4f58'], [1, '#22262c']]);
    ctx.beginPath();
    ctx.moveTo(52, 40);
    ctx.lineTo(188, 40);
    ctx.lineTo(206, 66);
    ctx.lineTo(34, 66);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 8; k++) {
      ctx.beginPath();
      ctx.moveTo(60 + k * 17, 41);
      ctx.lineTo(48 + k * 20, 66);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(52, 41);
    ctx.lineTo(188, 41);
    ctx.stroke();
    strip(ctx, 34, 64, 172, 4, 0x1a1c20);
    // the noren curtains: indigo cloth with a white mark and a slit
    for (let k = 0; k < 3; k++) {
      const x = 62 + k * 46;
      for (const half of [0, 1]) {
        ctx.fillStyle = hGradient(ctx, x + half * 20, x + half * 20 + 21, [[0, '#1f3358'], [0.5, '#2b4678'], [1, '#18284a']]);
        ctx.beginPath();
        ctx.moveTo(x + half * 21, 68);
        ctx.lineTo(x + half * 21 + 20, 68);
        ctx.lineTo(x + half * 21 + 19 - half * 2, 112 + half * 3);
        ctx.lineTo(x + half * 21 + 1, 111 - half * 2);
        ctx.fill();
      }
      // a white steaming bowl
      ctx.fillStyle = '#f4efe2';
      ctx.beginPath();
      ctx.moveTo(x + 11, 89);
      ctx.lineTo(x + 30, 89);
      ctx.quadraticCurveTo(x + 28, 99, x + 20.5, 99);
      ctx.quadraticCurveTo(x + 13, 99, x + 11, 89);
      ctx.fill();
      ctx.strokeStyle = '#f4efe2';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x + 16, 85);
      ctx.quadraticCurveTo(x + 13, 80, x + 16, 76);
      ctx.moveTo(x + 21, 85);
      ctx.quadraticCurveTo(x + 18, 80, x + 21, 74);
      ctx.moveTo(x + 26, 85);
      ctx.quadraticCurveTo(x + 23, 80, x + 26, 76);
      ctx.stroke();
    }
    // two bowls of ramen on the counter
    [96, 142].forEach((x) => {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ellipse(ctx, x + 2, COUNTER - 1, 18, 4);
      ctx.fill();
      ctx.fillStyle = vGradient(ctx, COUNTER - 16, COUNTER - 2, [[0, '#e8e0d0'], [1, '#2a2a2e']]);
      ctx.beginPath();
      ctx.moveTo(x - 17, COUNTER - 14);
      ctx.lineTo(x + 17, COUNTER - 14);
      ctx.quadraticCurveTo(x + 14, COUNTER - 2, x, COUNTER - 2);
      ctx.quadraticCurveTo(x - 14, COUNTER - 2, x - 17, COUNTER - 14);
      ctx.fill();
      ctx.fillStyle = radial(ctx, x - 4, COUNTER - 16, 1, 18, [[0, '#f3c98a'], [1, '#b87a3a']]);
      ellipse(ctx, x, COUNTER - 14, 16, 4.5);
      ctx.fill();
      ctx.fillStyle = '#fff6e0';
      ellipse(ctx, x - 5, COUNTER - 15, 4, 2.4);
      ctx.fill();
      ctx.fillStyle = '#7ab36a';
      ctx.fillRect(x + 4, COUNTER - 17, 7, 2);
    });
    // the red paper lantern hanging from the left post
    const lx = 34;
    const ly = 128;
    ctx.strokeStyle = '#2a1a10';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(lx, 70);
    ctx.lineTo(lx, ly - 24);
    ctx.stroke();
    ctx.fillStyle = radial(ctx, lx - 5, ly - 6, 1, 28, [[0, '#ff7a5a'], [0.5, '#e02b1f'], [1, '#8f1410']]);
    ellipse(ctx, lx, ly, 17, 23);
    ctx.fill();
    ctx.strokeStyle = 'rgba(100,10,8,0.5)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.moveTo(lx - 17 + 0.5, ly - 3 + (k - 2) * 8 * 0.5);
      ctx.quadraticCurveTo(lx, ly - 3 + (k - 2) * 8 * 0.5 + 3, lx + 17 - 0.5, ly - 3 + (k - 2) * 8 * 0.5);
      ctx.stroke();
    }
    strip(ctx, lx - 8, ly - 25, 16, 5, 0x1a1a1a);
    strip(ctx, lx - 8, ly + 21, 16, 5, 0x1a1a1a);
    ctx.fillStyle = '#f2d27a';
    ctx.fillRect(lx - 1, ly - 8, 2, 14);
    ctx.strokeStyle = '#f2d27a';
    ctx.beginPath();
    ctx.moveTo(lx, ly + 26);
    ctx.lineTo(lx, ly + 38);
    ctx.stroke();
  },
};

const rio: CartPainter = {
  back: (ctx) => {
    baseShadow(ctx);
    pole(ctx, CX, 104, COUNTER, 5, 0xe0d2a8);
  },
  front: (ctx) => {
    [66, 174].forEach((x) => wheel(ctx, x, 20, 0xe8e0c8));
    body(ctx, 46, COUNTER, 148, 58, 0x2fa84f, 6);
    // lighter palm leaves painted on the panel
    ctx.save();
    ctx.beginPath();
    ctx.rect(48, COUNTER + 3, 144, 54);
    ctx.clip();
    ctx.fillStyle = 'rgba(190,255,170,0.3)';
    [[78, 1], [CX, -1], [162, 1]].forEach(([x, s]) => {
      for (let k = -3; k <= 3; k++) {
        ctx.beginPath();
        ctx.ellipse(x + k * 8 * s, COUNTER + 40 - Math.abs(k) * 3, 4, 20, k * 0.28, 0, TAU);
        ctx.fill();
      }
    });
    ctx.restore();
    ctx.fillStyle = '#ffe14a';
    ctx.fillRect(48, COUNTER + 4, 144, 5);
    // sign: a coconut with a straw
    ctx.fillStyle = '#fff6df';
    ellipse(ctx, CX, COUNTER + 34, 15, 15);
    ctx.fill();
    sphere(ctx, CX, COUNTER + 36, 10, 0x6fbf4a);
    ctx.strokeStyle = '#e8403a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(CX + 2, COUNTER + 30);
    ctx.lineTo(CX + 8, COUNTER + 18);
    ctx.stroke();
    counterSlab(ctx, 44, 152, 0xe8e0c8);
    // the pyramid of green coconuts
    [[68, 0], [88, 0], [108, 0], [78, -1], [98, -1], [88, -2]].forEach(([x, row], i) => {
      sphere(ctx, x as number, COUNTER - 12 + (row as number) * 17, 11.5, i % 2 ? 0x7fc24a : 0x5fae3c);
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    // the cool box with a few coconuts being served
    body(ctx, 132, COUNTER - 28, 52, 28, 0xf4f6f8, 4);
    body(ctx, 130, COUNTER - 34, 56, 9, 0x2f7fc9, 3);
    sphere(ctx, 150, COUNTER - 44, 10, 0x6fbf4a);
    ctx.strokeStyle = '#e8403a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(153, COUNTER - 48);
    ctx.lineTo(161, COUNTER - 66);
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.stroke();
  },
  top: (ctx) => dome(ctx, CX, SWAY_Y, 106, 52, [0x1fb5c4, 0xfffdf4, 0xffd23a, 0xfffdf4], 8),
};

const mexicoCity: CartPainter = {
  back: (ctx) => {
    baseShadow(ctx);
    pole(ctx, CX, 104, COUNTER, 5, 0xd6c8a0);
  },
  front: (ctx) => {
    [66, 174].forEach((x) => wheel(ctx, x, 20, 0xf2c14e));
    body(ctx, 46, COUNTER, 148, 58, 0x1fb5b0, 5);
    ctx.fillStyle = '#e0359a';
    ctx.fillRect(48, COUNTER + 28, 144, 22);
    // a white zig-zag and dots
    ctx.strokeStyle = '#fff6e0';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let k = 0; k <= 16; k++) ctx.lineTo(50 + k * 8.8, COUNTER + 34 + (k % 2) * 10);
    ctx.stroke();
    ctx.fillStyle = '#ffd23a';
    for (let k = 0; k < 9; k++) {
      ellipse(ctx, 58 + k * 16.5, COUNTER + 14, 3, 3);
      ctx.fill();
    }
    counterSlab(ctx, 44, 152, 0xf2c14e);
    // the steamer: a big pot with a lid and two handles
    const px = 86;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ellipse(ctx, px + 3, COUNTER + 1, 34, 6);
    ctx.fill();
    ctx.fillStyle = metalGradient(ctx, px - 32, px + 32, STEEL);
    roundRect(ctx, px - 30, COUNTER - 46, 60, 46, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,60,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = metalGradient(ctx, px - 32, px + 32, 0xe2e7ec);
    ctx.beginPath();
    ctx.moveTo(px - 33, COUNTER - 46);
    ctx.lineTo(px + 33, COUNTER - 46);
    ctx.quadraticCurveTo(px + 28, COUNTER - 64, px, COUNTER - 66);
    ctx.quadraticCurveTo(px - 28, COUNTER - 64, px - 33, COUNTER - 46);
    ctx.fill();
    ctx.stroke();
    sphere(ctx, px, COUNTER - 70, 4.5, 0x30363c);
    ctx.fillStyle = '#30363c';
    [-1, 1].forEach((s) => roundRect(ctx, px + s * 34 - 4, COUNTER - 32, 8, 6, 2));
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(px - 24, COUNTER - 42, 4, 34);
    // a basket of corn cobs
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(ctx, 160, COUNTER + 1, 28, 5);
    ctx.fill();
    for (let k = 0; k < 5; k++) {
      const x = 140 + k * 10;
      ctx.fillStyle = vGradient(ctx, COUNTER - 48, COUNTER - 14, [[0, '#ffe27a'], [1, '#e8a812']]);
      roundRect(ctx, x - 4.4, COUNTER - 44 + (k % 2) * 4, 9, 30, 4.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(160,100,10,0.35)';
      for (let r = 0; r < 5; r++) ctx.fillRect(x - 3, COUNTER - 40 + (k % 2) * 4 + r * 5, 6, 1);
      ctx.fillStyle = '#6fae3c';
      ctx.beginPath();
      ctx.moveTo(x - 6, COUNTER - 12);
      ctx.quadraticCurveTo(x - 6, COUNTER - 30, x, COUNTER - 28);
      ctx.quadraticCurveTo(x + 6, COUNTER - 30, x + 6, COUNTER - 12);
      ctx.fill();
    }
    ctx.fillStyle = vGradient(ctx, COUNTER - 16, COUNTER, [[0, '#d9b070'], [1, '#9a6a30']]);
    roundRect(ctx, 134, COUNTER - 16, 52, 16, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(80,40,10,0.35)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 6; k++) {
      ctx.beginPath();
      ctx.moveTo(138 + k * 8, COUNTER - 15);
      ctx.lineTo(138 + k * 8, COUNTER - 1);
      ctx.stroke();
    }
    // papel picado: little flags on a string between the poles
    ctx.strokeStyle = 'rgba(60,40,20,0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(44, 92);
    ctx.quadraticCurveTo(CX, 112, 196, 92);
    ctx.stroke();
    ['#e0359a', '#ffd23a', '#1fb5b0', '#f08a24', '#7ab33c'].forEach((color, i) => {
      const t = (i + 0.7) / 5.4;
      const x = 44 + t * 152;
      const y = 92 + Math.sin(t * Math.PI) * 14;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - 9, y);
      ctx.lineTo(x + 9, y);
      ctx.lineTo(x + 9, y + 14);
      ctx.lineTo(x + 4.5, y + 18);
      ctx.lineTo(x, y + 14);
      ctx.lineTo(x - 4.5, y + 18);
      ctx.lineTo(x - 9, y + 14);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ellipse(ctx, x, y + 8, 2.4, 2.4);
      ctx.fill();
    });
  },
  top: (ctx) => dome(ctx, CX, SWAY_Y - 6, 106, 50, [0xf08a24, 0x2fa84f, 0xe0359a], 6),
};

const newYork: CartPainter = {
  back: (ctx) => {
    baseShadow(ctx);
    pole(ctx, CX, 104, COUNTER, 5, 0xc3c8cd);
  },
  front: (ctx) => {
    [64, 176].forEach((x) => wheel(ctx, x, 18, 0xcfd5db));
    body(ctx, 46, COUNTER, 148, 58, 0xcdd3d9, 5);
    ctx.fillStyle = '#1f4fa3';
    ctx.fillRect(48, COUNTER + 14, 144, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(48, COUNTER + 15, 144, 2);
    // the sign: a hot dog on a yellow plate
    ctx.fillStyle = '#ffd23a';
    ellipse(ctx, CX, COUNTER + 40, 24, 13);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,80,0,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#e0a860';
    roundRect(ctx, CX - 19, COUNTER + 34, 38, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#b8342a';
    roundRect(ctx, CX - 20, COUNTER + 37, 40, 6, 3);
    ctx.fill();
    ctx.strokeStyle = '#f2c212';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) ctx.lineTo(CX - 16 + k * 4, COUNTER + 39.5 + (k % 2) * 2);
    ctx.stroke();
    counterSlab(ctx, 44, 152, STEEL);
    // steamer lids (stainless domes with handles)
    [[72, 36], [112, 34]].forEach(([x, w]) => {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ellipse(ctx, x + 2, COUNTER + 1, w / 2 + 3, 5);
      ctx.fill();
      ctx.fillStyle = metalGradient(ctx, x - w / 2, x + w / 2, 0xdfe4e8);
      ctx.beginPath();
      ctx.moveTo(x - w / 2, COUNTER);
      ctx.lineTo(x - w / 2, COUNTER - 12);
      ctx.quadraticCurveTo(x, COUNTER - 36, x + w / 2, COUNTER - 12);
      ctx.lineTo(x + w / 2, COUNTER);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,50,60,0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = '#30363c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 5, COUNTER - 30);
      ctx.lineTo(x + 5, COUNTER - 30);
      ctx.stroke();
    });
    // mustard and ketchup bottles, a stack of buns
    [[152, 0xf2c212], [164, 0xd8242a]].forEach(([x, color]) => {
      ctx.fillStyle = vGradient(ctx, COUNTER - 28, COUNTER, [[0, css(color, 0.25)], [1, css(color, -0.25)]]);
      roundRect(ctx, x - 5, COUNTER - 26, 10, 26, 4);
      ctx.fill();
      ctx.fillStyle = css(color, 0.1);
      ctx.beginPath();
      ctx.moveTo(x - 2, COUNTER - 26);
      ctx.lineTo(x + 2, COUNTER - 26);
      ctx.lineTo(x, COUNTER - 34);
      ctx.fill();
    });
    ctx.fillStyle = vGradient(ctx, COUNTER - 14, COUNTER, [[0, '#f0c27a'], [1, '#c68a42']]);
    ellipse(ctx, 182, COUNTER - 6, 11, 6);
    ctx.fill();
    ellipse(ctx, 182, COUNTER - 12, 10, 5.5);
    ctx.fill();
  },
  top: (ctx) => dome(ctx, CX, SWAY_Y, 108, 54, [0x1f4fa3, 0xffd23a], 8),
};

const CARTS: Record<VendorId, CartPainter> = { istanbul, rome, paris, cairo, mumbai, bangkok, tokyo, rio, mexicoCity, newYork };

export interface CartTextures {
  back: string;
  front: string;
  top: string | null;
}

export function cartTextures(scene: Phaser.Scene, id: VendorId): CartTextures {
  const painter = CARTS[id];
  const make = (layer: string, draw: (ctx: Ctx) => void) => paintTexture(scene, `vendor-${id}-${layer}`, VENDOR_SIZE.w, VENDOR_SIZE.h, draw);
  return { back: make('back', painter.back), front: make('front', painter.front), top: painter.top ? make('top', painter.top) : null };
}

// --- Snacks and bubbles ----------------------------------------------------------------------

// The snack of each city painted around (cx, cy), about 40 wide; `fill` is the bubble's colour (for holes).
function paintSnack(ctx: Ctx, id: VendorId, cx: number, cy: number): void {
  switch (id) {
    case 'istanbul':
      simit(ctx, cx, cy, 19, 15, '#fdf3dc');
      break;
    case 'rome': {
      ctx.fillStyle = vGradient(ctx, cy, cy + 22, [[0, '#f0c27a'], [1, '#c98f46']]);
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy + 2);
      ctx.lineTo(cx + 9, cy + 2);
      ctx.lineTo(cx, cy + 22);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,70,20,0.4)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy + 3);
      ctx.lineTo(cx + 2, cy + 18);
      ctx.moveTo(cx + 5, cy + 3);
      ctx.lineTo(cx - 2, cy + 18);
      ctx.stroke();
      sphere(ctx, cx, cy - 1, 10, 0xff8fb3);
      sphere(ctx, cx, cy - 11, 8, 0x8fd9a8);
      sphere(ctx, cx + 1, cy - 19, 3, 0xd8242a);
      break;
    }
    case 'paris':
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.moveTo(cx - 17, cy + 15);
      ctx.lineTo(cx + 19, cy + 17);
      ctx.lineTo(cx + 1, cy - 13);
      ctx.fill();
      ctx.fillStyle = vGradient(ctx, cy - 14, cy + 16, [[0, '#f6dc9a'], [1, '#d9a050']]);
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy + 13);
      ctx.lineTo(cx + 18, cy + 13);
      ctx.lineTo(cx, cy - 15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b8782e';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.strokeStyle = '#c2303a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy + 6);
      ctx.quadraticCurveTo(cx, cy + 2, cx + 9, cy + 6);
      ctx.moveTo(cx - 5, cy - 1);
      ctx.quadraticCurveTo(cx, cy - 4, cx + 5, cy - 1);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      [[-4, 10], [5, 9], [0, 3]].forEach(([dx, dy]) => {
        ellipse(ctx, cx + dx, cy + dy, 1.4, 1.4);
        ctx.fill();
      });
      break;
    case 'cairo': {
      ctx.fillStyle = vGradient(ctx, cy - 2, cy + 18, [[0, '#d9a03a'], [1, '#8a5a18']]);
      ctx.beginPath();
      ctx.moveTo(cx - 17, cy);
      ctx.lineTo(cx + 17, cy);
      ctx.quadraticCurveTo(cx + 14, cy + 18, cx, cy + 18);
      ctx.quadraticCurveTo(cx - 14, cy + 18, cx - 17, cy);
      ctx.fill();
      ctx.fillStyle = radial(ctx, cx, cy - 2, 1, 18, [[0, '#9a5a2a'], [1, '#5a3014']]);
      ellipse(ctx, cx, cy, 16, 5);
      ctx.fill();
      ctx.fillStyle = '#c98a4a';
      [[-8, -1], [-1, 1], [7, -1], [3, -3], [-5, 2]].forEach(([dx, dy]) => {
        ellipse(ctx, cx + dx, cy + dy, 2.2, 1.6);
        ctx.fill();
      });
      ctx.fillStyle = '#7ab36a';
      ellipse(ctx, cx + 4, cy - 3, 3, 1.8);
      ctx.fill();
      ctx.fillStyle = '#f3d596';
      ctx.beginPath();
      ctx.ellipse(cx + 12, cy - 9, 8, 4, -0.3, 0, TAU);
      ctx.fill();
      break;
    }
    case 'mumbai':
      ctx.fillStyle = '#f2e6cc';
      ellipse(ctx, cx, cy + 15, 15, 3.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(235,245,250,0.9)';
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 10);
      ctx.lineTo(cx + 9, cy - 10);
      ctx.lineTo(cx + 6, cy + 14);
      ctx.lineTo(cx - 6, cy + 14);
      ctx.fill();
      ctx.fillStyle = vGradient(ctx, cy - 5, cy + 14, [[0, '#d98a2a'], [1, '#8a4a14']]);
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 5);
      ctx.lineTo(cx + 8, cy - 5);
      ctx.lineTo(cx + 5.5, cy + 13);
      ctx.lineTo(cx - 5.5, cy + 13);
      ctx.fill();
      ctx.strokeStyle = '#9a7a4a';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 10);
      ctx.lineTo(cx - 6, cy + 14);
      ctx.lineTo(cx + 6, cy + 14);
      ctx.lineTo(cx + 9, cy - 10);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(180,170,160,0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 3, cy - 14);
      ctx.quadraticCurveTo(cx - 7, cy - 19, cx - 2, cy - 22);
      ctx.moveTo(cx + 4, cy - 14);
      ctx.quadraticCurveTo(cx + 1, cy - 19, cx + 6, cy - 22);
      ctx.stroke();
      break;
    case 'bangkok':
      ctx.strokeStyle = '#8a5a30';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 19, cy + 15);
      ctx.lineTo(cx + 19, cy - 15);
      ctx.stroke();
      [[-10, 9], [0, 0], [10, -9]].forEach(([dx, dy], i) => sphere(ctx, cx + dx, cy + dy, 7, i === 1 ? 0xa85a2a : 0x8a4220));
      break;
    case 'tokyo': {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ellipse(ctx, cx + 1, cy + 15, 18, 4);
      ctx.fill();
      ctx.fillStyle = vGradient(ctx, cy, cy + 17, [[0, '#d83a2e'], [1, '#7a1a14']]);
      ctx.beginPath();
      ctx.moveTo(cx - 19, cy);
      ctx.lineTo(cx + 19, cy);
      ctx.quadraticCurveTo(cx + 15, cy + 17, cx, cy + 17);
      ctx.quadraticCurveTo(cx - 15, cy + 17, cx - 19, cy);
      ctx.fill();
      ctx.fillStyle = radial(ctx, cx - 5, cy - 2, 1, 22, [[0, '#f6d89a'], [1, '#c98a3a']]);
      ellipse(ctx, cx, cy, 18, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,90,20,0.5)';
      ctx.lineWidth = 0.9;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, 14 - k * 4, 4.4 - k * 1.2, 0, 0.2, Math.PI * 1.6);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff6e0';
      ellipse(ctx, cx - 6, cy - 1, 4.5, 3);
      ctx.fill();
      ctx.fillStyle = '#f2b04a';
      ellipse(ctx, cx - 6, cy - 1, 1.8, 1.4);
      ctx.fill();
      ctx.fillStyle = '#f2a0b0';
      ellipse(ctx, cx + 7, cy - 1, 3.4, 2.8);
      ctx.fill();
      ctx.strokeStyle = '#6a3a1e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx + 6, cy - 16);
      ctx.lineTo(cx + 15, cy + 1);
      ctx.moveTo(cx + 11, cy - 17);
      ctx.lineTo(cx + 19, cy);
      ctx.stroke();
      break;
    }
    case 'rio':
      sphere(ctx, cx, cy + 4, 14, 0x6fbf4a);
      ctx.fillStyle = '#fff6df';
      ellipse(ctx, cx, cy - 6, 6, 2.6);
      ctx.fill();
      ctx.strokeStyle = '#e8403a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + 1, cy - 6);
      ctx.lineTo(cx + 9, cy - 22);
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + 1, cy - 6);
      ctx.lineTo(cx + 9, cy - 22);
      ctx.stroke();
      break;
    case 'mexicoCity': {
      ctx.fillStyle = '#6fae3c';
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy + 18);
      ctx.quadraticCurveTo(cx - 17, cy, cx - 6, cy - 4);
      ctx.lineTo(cx + 6, cy + 8);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 8, cy + 18);
      ctx.quadraticCurveTo(cx + 17, cy, cx + 6, cy - 4);
      ctx.lineTo(cx - 6, cy + 8);
      ctx.fill();
      ctx.save();
      ctx.translate(cx, cy - 2);
      ctx.rotate(0.3);
      ctx.fillStyle = vGradient(ctx, -20, 14, [[0, '#ffe27a'], [1, '#e8a812']]);
      roundRect(ctx, -7, -19, 14, 36, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(160,100,10,0.4)';
      for (let r = 0; r < 7; r++) ctx.fillRect(-5.5, -15 + r * 4.6, 11, 1);
      for (let c = -1; c <= 1; c++) ctx.fillRect(c * 3.4 - 0.4, -17, 0.8, 32);
      ctx.restore();
      break;
    }
    case 'newYork':
      ctx.fillStyle = vGradient(ctx, cy - 6, cy + 12, [[0, '#f0c27a'], [1, '#c68a42']]);
      roundRect(ctx, cx - 19, cy - 3, 38, 14, 7);
      ctx.fill();
      ctx.fillStyle = vGradient(ctx, cy - 6, cy + 4, [[0, '#e04a3a'], [1, '#a8241c']]);
      roundRect(ctx, cx - 21, cy - 3, 42, 9, 4.5);
      ctx.fill();
      ctx.strokeStyle = '#f2c212';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let k = 0; k <= 9; k++) ctx.lineTo(cx - 17 + k * 3.8, cy + 0.5 + (k % 2) * 2.4);
      ctx.stroke();
      ctx.fillStyle = vGradient(ctx, cy + 2, cy + 12, [[0, '#e8b46a'], [1, '#b8803a']]);
      roundRect(ctx, cx - 19, cy + 4, 38, 8, 4);
      ctx.fill();
      break;
  }
}

// The bubble over a buyer holding the city's snack. Origin: the tip (32, 60).
export function snackBubbleTexture(scene: Phaser.Scene, id: VendorId): string {
  return paintTexture(scene, `vendor-snack-${id}`, 64, 64, (ctx) => {
    bubbleBase(ctx, 64, 64, ['#ffffff', '#fdf3dc'], '#c98a4a');
    paintSnack(ctx, id, 32, 22);
  });
}

// A soft glow for the night lamps.
export function vendorGlowTexture(scene: Phaser.Scene, color: string): string {
  return paintTexture(scene, `vendor-glow-${color}`, 160, 160, (ctx) => {
    ctx.fillStyle = radial(ctx, 80, 80, 0, 80, [[0, color], [0.55, color.replace(/[\d.]+\)$/, '0.3)')], [1, color.replace(/[\d.]+\)$/, '0)')]]);
    ctx.fillRect(0, 0, 160, 160);
  });
}


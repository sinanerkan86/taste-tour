import Phaser from 'phaser';
import { ICON_COLORS, SIZE as ICON_SIZE, paintForeground } from '../../../tools/icon/paint';
import { bubbleBase, CAFE_WIN, COUNTER_TOP } from './cafeArt';
import { type Ctx, ellipse, paintTexture, radial, roundRect, vGradient } from './paint';
import { paintBread } from './plotArt';

// Art of the bakery partnership (see Bakery.ts): the partner sign and the "PARTNER?" invitation that hang over the
// bakery's door, the delivery tricycle, the baker's tray, the little pastries that fill the cafe's pastry case and
// the bubble over the baker. Painted at 2x like the rest; the signs' words are real text added by Bakery so they
// follow the language.

export const PARTNER_SIGN = { w: 196, h: 92 } as const;
export const ASK_SIGN = { w: 150, h: 76 } as const;
export const TRIKE = { w: 180, h: 112, ox: 90, oy: 102 } as const;
export const TRAY = { w: 76, h: 40, ox: 38, oy: 32 } as const;

function chains(ctx: Ctx, w: number, dx: number, length: number): void {
  ctx.strokeStyle = '#2a2018';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(w / 2 - dx, length);
  ctx.lineTo(w / 2 - dx, 2);
  ctx.lineTo(w / 2 + dx, 2);
  ctx.lineTo(w / 2 + dx, length);
  ctx.stroke();
}

// The hanging partner sign: a dark teal board with a gold border, the restaurant's globe-chef medallion at its left
// and room for the words at its right. Origin: top centre.
export function partnerSignTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'bakery-partner-sign', PARTNER_SIGN.w, PARTNER_SIGN.h, (ctx) => {
    const { w, h } = PARTNER_SIGN;
    chains(ctx, w, 74, 24);
    const top = 22;
    const bh = h - top - 4;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, 6, top + 6, w - 8, bh, 12);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, top, top + bh, [[0, '#2c7c76'], [1, '#143c3c']]);
    roundRect(ctx, 2, top, w - 4, bh, 12);
    ctx.fill();
    ctx.strokeStyle = vGradient(ctx, top, top + bh, [[0, '#ffe08a'], [1, '#b8862a']]);
    ctx.lineWidth = 4;
    roundRect(ctx, 8, top + 6, w - 16, bh - 12, 8);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, 12, top + 9, w - 24, 14, 5);
    ctx.fill();
    // The medallion: the app icon's globe on a red disc.
    const ex = 36;
    const ey = top + bh / 2;
    const er = bh / 2 - 7;
    ctx.fillStyle = radial(ctx, ex, ey - er * 0.3, 2, er, [[0, ICON_COLORS.inner], [1, ICON_COLORS.outer]]);
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8c46a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(ex, ey, er - 1, 0, Math.PI * 2);
    ctx.clip();
    const size = er * 2.3;
    ctx.translate(ex - size / 2, ey - size / 2);
    ctx.scale(size / ICON_SIZE, size / ICON_SIZE);
    paintForeground(ctx, 0.85);
    ctx.restore();
  });
}

// The invitation before the partnership: a warm cream board with a croissant, the word added as text. Origin: top centre.
export function askSignTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'bakery-ask-sign', ASK_SIGN.w, ASK_SIGN.h, (ctx) => {
    const { w, h } = ASK_SIGN;
    chains(ctx, w, 52, 20);
    const top = 18;
    const bh = h - top - 4;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, 6, top + 6, w - 8, bh, 12);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, top, top + bh, [[0, '#ffe9a8'], [1, '#e8a31e']]);
    roundRect(ctx, 2, top, w - 4, bh, 12);
    ctx.fill();
    ctx.strokeStyle = '#8a4a14';
    ctx.lineWidth = 3;
    roundRect(ctx, 8, top + 6, w - 16, bh - 12, 8);
    ctx.stroke();
    ctx.save();
    ctx.translate(30, top + bh - 12);
    ctx.scale(0.9, 0.9);
    paintBread(ctx, 0, 0, 1, Math.random);
    ctx.restore();
  });
}

// The bread tricycle that stands where the bike did: a crate of loaves and baguettes over the rear wheels, a front
// wheel and handlebars. Origin (90, 102): where the wheels touch the pavement.
export function trikeTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'bakery-trike', TRIKE.w, TRIKE.h, (ctx) => {
    const ground = TRIKE.oy;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ellipse(ctx, 92, ground + 1, 78, 7);
    ctx.fill();
    const wheel = (x: number, r: number) => {
      ctx.strokeStyle = '#2a2420';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, ground - r, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#c9b48a';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(a) * (r - 3), ground - r - Math.sin(a) * (r - 3));
        ctx.lineTo(x + Math.cos(a) * (r - 3), ground - r + Math.sin(a) * (r - 3));
        ctx.stroke();
      }
      ctx.fillStyle = '#b8862a';
      ctx.beginPath();
      ctx.arc(x, ground - r, 3, 0, Math.PI * 2);
      ctx.fill();
    };
    wheel(30, 20);
    wheel(112, 17);
    wheel(150, 17);
    // Frame from the front wheel to the crate and the handlebars.
    ctx.strokeStyle = '#3f7a74';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(30, ground - 20);
    ctx.lineTo(40, ground - 56);
    ctx.lineTo(64, ground - 56);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(40, ground - 56);
    ctx.lineTo(34, ground - 70);
    ctx.moveTo(26, ground - 72);
    ctx.lineTo(44, ground - 70);
    ctx.stroke();
    // The crate: wooden slats with a teal band.
    ctx.fillStyle = vGradient(ctx, ground - 60, ground - 20, [[0, '#d9a066'], [1, '#8f5a2c']]);
    roundRect(ctx, 62, ground - 62, 106, 42, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,30,10,0.45)';
    ctx.lineWidth = 1.4;
    [ground - 48, ground - 34].forEach((y) => {
      ctx.beginPath();
      ctx.moveTo(63, y);
      ctx.lineTo(167, y);
      ctx.stroke();
    });
    ctx.fillStyle = '#3f7a74';
    ctx.fillRect(62, ground - 62, 106, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(62, ground - 62, 106, 1.4);
    // Bread over the rim.
    [76, 100, 124, 148].forEach((x, i) => paintBread(ctx, x, ground - 58, [2, 0, 1, 2][i], Math.random));
    // A small flag in the restaurant's red.
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(164, ground - 62);
    ctx.lineTo(164, ground - 98);
    ctx.stroke();
    ctx.fillStyle = '#d8342a';
    ctx.beginPath();
    ctx.moveTo(164, ground - 98);
    ctx.lineTo(148, ground - 92);
    ctx.lineTo(164, ground - 86);
    ctx.closePath();
    ctx.fill();
  });
}

// The baker's wooden tray with fresh bread and croissants, carried by the apprentice. Origin (38, 32): the middle of
// the tray's underside.
export function trayTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'bakery-tray', TRAY.w, TRAY.h, (ctx) => {
    const base = TRAY.oy;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(ctx, TRAY.ox + 2, base + 4, 34, 3.5);
    ctx.fill();
    [14, 31, 47, 62].forEach((x, i) => {
      ctx.save();
      ctx.translate(x, base - 3);
      ctx.scale(0.62, 0.62);
      paintBread(ctx, 0, 0, [0, 1, 0, 1][i], Math.random);
      ctx.restore();
    });
    ctx.fillStyle = vGradient(ctx, base - 3, base + 3, [[0, '#d9a066'], [1, '#8f5a2c']]);
    roundRect(ctx, 3, base - 3, TRAY.w - 6, 7, 2.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(4, base - 3, TRAY.w - 8, 1.2);
  });
}

// One little pastry for the cafe's pastry case (0 croissant, 1 boule, 2 cupcake). Origin: bottom centre (12, 17).
export function pastryTexture(scene: Phaser.Scene, kind: number): string {
  return paintTexture(scene, `bakery-pastry-${kind}`, 24, 20, (ctx) => {
    ctx.save();
    ctx.translate(12, 17);
    ctx.scale(0.42, 0.42);
    paintBread(ctx, 0, 0, [1, 0, 3][kind % 3], Math.random);
    ctx.restore();
  });
}

// The cafe's pastry case: its glass front in the window's coordinates (x, y from the house's left edge and HOUSE_TOP).
export const CASE = { x: CAFE_WIN.x + 138 + 3, y: COUNTER_TOP - 52 + 3, w: 104 - 6, h: 52 - 3 } as const;

// The case's empty interior, painted over the cafe's baked-in pastries until the partner's trays fill it again
// (Cafe.setPastries). It repeats the case's gradient and shelves.
export function caseVeilTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'bakery-case-veil', CASE.w, CASE.h, (ctx) => {
    ctx.fillStyle = vGradient(ctx, -3, CASE.h + 3, [[0, '#fff3da'], [1, '#e4b878']]);
    roundRect(ctx, 0, 0, CASE.w, CASE.h, 3);
    ctx.fill();
    [0.45, 0.78].forEach((f) => {
      ctx.fillStyle = 'rgba(120,80,40,0.5)';
      ctx.fillRect(1, 52 * f - 3, CASE.w - 2, 2);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(5, CASE.h);
    ctx.lineTo(21, 0);
    ctx.lineTo(37, 0);
    ctx.lineTo(21, CASE.h);
    ctx.closePath();
    ctx.fill();
  });
}

// Where the pastries stand in the case (the cafe's own positions): two shelves of five.
export const CASE_SLOTS: { x: number; y: number }[] = [0, 1].flatMap((row) =>
  [0, 1, 2, 3, 4].map((i) => ({ x: CAFE_WIN.x + 138 + 14 + i * 19, y: COUNTER_TOP - 52 + 52 * [0.45, 0.78][row] })),
);

// A bubble over the baker when the shop is tapped: a round loaf. Origin: the tip (28, 52).
export function breadBubbleTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'bakery-bread-bubble', 56, 56, (ctx) => {
    bubbleBase(ctx, 56, 56, ['#ffffff', '#fdf3dc'], '#c98a4a');
    ctx.save();
    ctx.translate(28, 36);
    ctx.scale(1.05, 1.05);
    paintBread(ctx, 0, 0, 0, Math.random);
    ctx.restore();
  });
}

// A warm glow for the oven behind the door.
export function ovenGlowTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'bakery-oven-glow', 160, 160, (ctx) => {
    ctx.fillStyle = radial(ctx, 80, 80, 0, 80, [
      [0, 'rgba(255,170,80,0.95)'],
      [0.5, 'rgba(255,140,60,0.4)'],
      [1, 'rgba(255,120,40,0)'],
    ]);
    ctx.fillRect(0, 0, 160, 160);
  });
}

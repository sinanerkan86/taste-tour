import type Phaser from 'phaser';
import { type Ctx, css, ellipse, hGradient, paintTexture, radial, roundRect, vGradient } from './paint';
import type { BuskerId } from './buskerThemes';

// Art of the street musician's instruments (see Busker.ts; the case and the notes are in buskerNotes.ts). Every
// instrument is painted in a 120 x 120 texture around its middle, pointing right unless noted.

export const INSTRUMENT_SIZE = 120;
const C = INSTRUMENT_SIZE / 2;

// --- Small building blocks -------------------------------------------------------------------

// A tube drawn as a stroked path: dark rim, body colour, bright highlight (brass pipes, bamboo, necks).
function tube(ctx: Ctx, path: () => void, width: number, color: number): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path();
  ctx.strokeStyle = css(color, -0.5);
  ctx.lineWidth = width + 2;
  ctx.stroke();
  path();
  ctx.strokeStyle = css(color, 0);
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.save();
  ctx.translate(-width * 0.18, -width * 0.18);
  path();
  ctx.strokeStyle = css(color, 0.5, 0.8);
  ctx.lineWidth = Math.max(1, width * 0.28);
  ctx.stroke();
  ctx.restore();
}

function strings(ctx: Ctx, x0: number, x1: number, y: number, count: number, gap: number): void {
  ctx.strokeStyle = 'rgba(245,240,225,0.85)';
  ctx.lineWidth = 0.7;
  for (let i = 0; i < count; i++) {
    const o = (i - (count - 1) / 2) * gap;
    ctx.beginPath();
    ctx.moveTo(x0, y + o);
    ctx.lineTo(x1, y + o);
    ctx.stroke();
  }
}

function woodBody(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, light: number, dark: number): void {
  ctx.fillStyle = radial(ctx, cx, cy, 0, rx * 1.2, [[0, css(light, 0.25)], [0.6, css(light, 0)], [1, css(dark, -0.2)]], cx - rx * 0.4, cy - ry * 0.4);
  ellipse(ctx, cx, cy, rx, ry);
  ctx.fill();
  ctx.strokeStyle = css(dark, -0.5, 0.9);
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function dot(ctx: Ctx, x: number, y: number, r: number): void {
  ellipse(ctx, x, y, r, r);
  ctx.fill();
}

function pegs(ctx: Ctx, x: number, y: number, n: number, color: number): void {
  ctx.fillStyle = css(color, 0);
  for (let i = 0; i < n; i++) dot(ctx, x + i * 4, y + (i % 2 ? 6 : -6), 2);
}

// --- Instruments -----------------------------------------------------------------------------

type Painter = (ctx: Ctx) => void;

// Istanbul: the baglama, a long-necked lute with a small pear-shaped bowl.
const baglama: Painter = (ctx) => {
  tube(ctx, () => { ctx.beginPath(); ctx.moveTo(52, C); ctx.lineTo(108, C); }, 5, 0x4a2c1a);
  ctx.fillStyle = '#2a1a10';
  roundRect(ctx, 104, C - 5, 12, 10, 2);
  ctx.fill();
  pegs(ctx, 104, C, 3, 0xd9a93a);
  woodBody(ctx, 34, C, 26, 19, 0xb06a32, 0x6a3a1a);
  ctx.fillStyle = '#2a1608';
  dot(ctx, 38, C, 7);
  ctx.strokeStyle = 'rgba(240,210,150,0.6)';
  ctx.lineWidth = 1.2;
  ellipse(ctx, 38, C, 10, 10);
  ctx.stroke();
  strings(ctx, 36, 110, C, 3, 1.8);
};

// Rome: the mandolin, a bright teardrop body with a round sound hole.
const mandolin: Painter = (ctx) => {
  tube(ctx, () => { ctx.beginPath(); ctx.moveTo(52, C); ctx.lineTo(100, C); }, 5, 0x3a2416);
  ctx.fillStyle = '#2a1a10';
  roundRect(ctx, 98, C - 6, 14, 12, 3);
  ctx.fill();
  pegs(ctx, 100, C, 4, 0xd9a93a);
  woodBody(ctx, 32, C, 25, 21, 0xe0a050, 0x8a4a1a);
  ctx.fillStyle = vGradient(ctx, C - 14, C + 14, [[0, 'rgba(255,225,150,0.5)'], [1, 'rgba(120,50,10,0.3)']]);
  ellipse(ctx, 32, C, 16, 14);
  ctx.fill();
  ctx.fillStyle = '#1e1008';
  dot(ctx, 36, C, 6.5);
  ctx.fillStyle = '#2a1a10';
  roundRect(ctx, 18, C + 5, 5, 12, 1);
  ctx.fill();
  strings(ctx, 20, 102, C, 4, 1.4);
};

// Paris: the accordion, seen from the front: two boxes with a pleated bellows between them.
const accordion: Painter = (ctx) => {
  ctx.fillStyle = '#1f1a1c';
  ctx.fillRect(30, 40, 60, 40);
  for (let i = 0; i < 10; i++) {
    const x = 30 + i * 6;
    ctx.fillStyle = hGradient(ctx, x, x + 6, [[0, '#f2eee6'], [0.5, '#c9c1b2'], [1, '#6a6258']]);
    ctx.fillRect(x, 38 + (i % 2) * 2, 6, 44 - (i % 2) * 4);
  }
  const box = (x: number, w: number) => {
    ctx.fillStyle = hGradient(ctx, x, x + w, [[0, '#c8362e'], [0.3, '#ef5a4c'], [1, '#7a1a16']]);
    roundRect(ctx, x, 30, w, 60, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,10,8,0.8)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x + 3, 32, w - 6, 2);
  };
  // Keyboard box on the left (white keys), button box on the right.
  box(8, 24);
  box(88, 24);
  ctx.fillStyle = '#fbf8ee';
  for (let i = 0; i < 6; i++) ctx.fillRect(12, 36 + i * 8, 16, 6);
  ctx.fillStyle = '#e8d8a8';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) dot(ctx, 96 + c * 10, 40 + r * 12, 3.2);
};

// Cairo: the oud, a big pear-shaped lute with a rosette and a bent-back pegbox.
const oud: Painter = (ctx) => {
  tube(ctx, () => { ctx.beginPath(); ctx.moveTo(56, C); ctx.lineTo(90, C); ctx.lineTo(108, C - 12); }, 5.5, 0x4a2c1a);
  pegs(ctx, 96, C - 8, 3, 0xe8e0c8);
  woodBody(ctx, 36, C, 30, 26, 0xd09a58, 0x7a4a1e);
  ctx.fillStyle = '#2a1608';
  dot(ctx, 40, C, 9);
  ctx.strokeStyle = '#f0d9a0';
  ctx.lineWidth = 1.4;
  for (const r of [11, 14]) {
    ellipse(ctx, 40, C, r, r);
    ctx.stroke();
  }
  ctx.fillStyle = '#3a2210';
  roundRect(ctx, 14, C + 8, 6, 13, 1);
  ctx.fill();
  strings(ctx, 18, 92, C, 5, 1.5);
};

// Mumbai: the bansuri, a long bamboo flute with finger holes (held across the face, mouth end at the left).
const bansuri: Painter = (ctx) => {
  tube(ctx, () => { ctx.beginPath(); ctx.moveTo(8, C); ctx.lineTo(112, C); }, 7, 0xd9a550);
  ctx.fillStyle = '#4a2a10';
  for (let i = 0; i < 6; i++) dot(ctx, 50 + i * 10, C, 2.2);
  ctx.fillStyle = '#7a4a1a';
  [20, 38, 98].forEach((x) => ctx.fillRect(x, C - 4, 3, 8));
  ctx.fillStyle = '#c8342a';
  ctx.fillRect(10, C - 4, 3, 8);
};

// Bangkok: the khaen, a bundle of bamboo pipes on a wooden wind chest (vertical; the mouthpiece is the lower end).
const khaen: Painter = (ctx) => {
  const lengths = [84, 96, 104, 104, 96, 84];
  lengths.forEach((len, i) => {
    const x = 28 + i * 13;
    tube(ctx, () => { ctx.beginPath(); ctx.moveTo(x, 104); ctx.lineTo(x, 104 - len + 10); }, 8, 0xe0b45a);
    ctx.fillStyle = 'rgba(70,40,10,0.6)';
    ctx.fillRect(x - 4, 104 - len * 0.55, 8, 1.6);
  });
  ctx.fillStyle = hGradient(ctx, 22, 98, [[0, '#6a3a1a'], [0.4, '#a2622c'], [1, '#4a2410']]);
  roundRect(ctx, 22, 62, 76, 12, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,12,4,0.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = hGradient(ctx, 40, 80, [[0, '#8a4a22'], [0.5, '#c27a3c'], [1, '#5a2e14']]);
  roundRect(ctx, 44, 72, 32, 26, 8);
  ctx.fill();
  ctx.stroke();
};

// Tokyo: the shamisen, a small square drum with a very long thin neck and three strings.
const shamisen: Painter = (ctx) => {
  tube(ctx, () => { ctx.beginPath(); ctx.moveTo(44, C); ctx.lineTo(112, C); }, 4, 0x2a1a12);
  ctx.fillStyle = '#2a1a12';
  roundRect(ctx, 106, C - 6, 8, 12, 2);
  ctx.fill();
  ctx.fillStyle = '#6a3a1a';
  roundRect(ctx, 12, 38, 38, 44, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,12,4,0.9)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = radial(ctx, 31, C, 0, 22, [[0, '#fbf6e6'], [1, '#d8caa8']], 26, C - 6);
  roundRect(ctx, 16, 42, 30, 36, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,60,30,0.5)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = '#e8d8a0';
  roundRect(ctx, 24, C + 6, 14, 5, 1);
  ctx.fill();
  strings(ctx, 30, 108, C, 3, 2);
};

// Rio: the cavaquinho, a small bright guitar with a figure-eight body.
const cavaquinho: Painter = (ctx) => {
  tube(ctx, () => { ctx.beginPath(); ctx.moveTo(50, C); ctx.lineTo(96, C); }, 4.5, 0x4a2c1a);
  ctx.fillStyle = '#2a1a10';
  roundRect(ctx, 94, C - 5, 12, 10, 3);
  ctx.fill();
  woodBody(ctx, 22, C, 17, 17, 0xf0b840, 0xa8661a);
  woodBody(ctx, 38, C, 14, 13, 0xf0b840, 0xa8661a);
  ctx.fillStyle = '#1e1008';
  dot(ctx, 36, C, 5.5);
  ctx.fillStyle = '#3a2210';
  roundRect(ctx, 14, C + 7, 5, 10, 1);
  ctx.fill();
  strings(ctx, 16, 98, C, 4, 1.3);
};

// Mexico City: the trumpet (mouthpiece at the left, bell at the right).
const trumpet: Painter = (ctx) => {
  const brass = 0xe6b83a;
  tube(ctx, () => { ctx.beginPath(); ctx.moveTo(24, C); ctx.lineTo(80, C); }, 5, brass);
  tube(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(36, C + 6);
      ctx.lineTo(36, C + 18);
      ctx.quadraticCurveTo(36, C + 24, 44, C + 24);
      ctx.lineTo(74, C + 24);
      ctx.quadraticCurveTo(82, C + 24, 82, C + 16);
      ctx.lineTo(82, C + 6);
    },
    4,
    brass,
  );
  ctx.fillStyle = vGradient(ctx, C - 20, C + 20, [[0, css(brass, 0.45)], [0.5, css(brass, 0)], [1, css(brass, -0.45)]]);
  ctx.beginPath();
  ctx.moveTo(78, C - 3);
  ctx.quadraticCurveTo(96, C - 5, 108, C - 20);
  ctx.lineTo(112, C + 20);
  ctx.quadraticCurveTo(96, C + 5, 78, C + 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = css(brass, -0.55, 0.9);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#7a4a10';
  ellipse(ctx, 111, C, 3.5, 20);
  ctx.fill();
  // Valves.
  [44, 54, 64].forEach((x) => {
    ctx.fillStyle = '#cfd5db';
    roundRect(ctx, x - 2.5, C - 14, 5, 12, 2);
    ctx.fill();
    ctx.fillStyle = '#f3f6f8';
    ellipse(ctx, x, C - 15, 3.2, 2);
    ctx.fill();
  });
  ctx.fillStyle = '#d8dde2';
  roundRect(ctx, 16, C - 4, 10, 8, 3);
  ctx.fill();
};

// New York: the saxophone (vertical: mouthpiece at the top left, the U bend at the bottom, the bell up at the right).
const saxophone: Painter = (ctx) => {
  const brass = 0xe0a830;
  tube(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(36, 12);
      ctx.quadraticCurveTo(44, 12, 46, 24);
      ctx.lineTo(48, 88);
      ctx.quadraticCurveTo(50, 108, 66, 108);
      ctx.quadraticCurveTo(82, 108, 82, 90);
      ctx.lineTo(82, 70);
    },
    9,
    brass,
  );
  ctx.fillStyle = vGradient(ctx, 46, 82, [[0, css(brass, 0.45)], [0.5, css(brass, 0)], [1, css(brass, -0.45)]]);
  ctx.beginPath();
  ctx.moveTo(77, 74);
  ctx.quadraticCurveTo(76, 58, 66, 46);
  ctx.lineTo(102, 46);
  ctx.quadraticCurveTo(90, 58, 87, 74);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = css(brass, -0.55, 0.9);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#6a3a0c';
  ellipse(ctx, 84, 46, 18, 4);
  ctx.fill();
  ctx.fillStyle = '#f4e6b0';
  [30, 44, 58, 72].forEach((y) => dot(ctx, 47, y, 3.4));
  ctx.fillStyle = '#2a1a10';
  roundRect(ctx, 22, 8, 16, 7, 3);
  ctx.fill();
};

const INSTRUMENTS: Record<BuskerId, Painter> = {
  istanbul: baglama,
  rome: mandolin,
  paris: accordion,
  cairo: oud,
  mumbai: bansuri,
  bangkok: khaen,
  tokyo: shamisen,
  rio: cavaquinho,
  mexicoCity: trumpet,
  newYork: saxophone,
};

export function instrumentTexture(scene: Phaser.Scene, id: BuskerId): string {
  return paintTexture(scene, `busker-instrument-${id}`, INSTRUMENT_SIZE, INSTRUMENT_SIZE, INSTRUMENTS[id]);
}

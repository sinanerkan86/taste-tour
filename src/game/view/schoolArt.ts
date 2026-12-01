import Phaser from 'phaser';
import { ICON_COLORS, SIZE as ICON_SIZE, paintForeground } from '../../../tools/icon/paint';
import { LOT, LOT_RANGE, PAINTED, SCHOOL_DOOR_X, SCHOOL_HOUSE, SCHOOL_WINDOW } from './layout';
import { ART_RES, type Ctx, addArt, addWideArt, css, ellipse, floorShadow, hGradient, paintTexture, radial, roundRect, seeded, vGradient } from './paint';
import { FACE_BOTTOM, HOUSE_HEIGHT, HOUSE_TOP } from './plotArt';
import { streetTreeTexture } from './street';
import type { StreetTheme } from './streetThemes';

// Art of the cooking school (see School.ts): the old two-storey house in the city's colours, the boards over its windows
// until the partnership, the teaching kitchen behind its ground-floor windows, the signs, the stations the students work at,
// the graduation cap bubble, a flying toque, and the little square across the street. Painted at 2x like the rest; the
// signs' words are real text added by School so they follow the language.

const SH = SCHOOL_HOUSE;
const W = SH.width;
// The building's texture starts above the house (roof, parapet and pediment) and runs down to the pavement.
export const BUILDING_TOP = HOUSE_TOP - 110;
export const BUILDING_HEIGHT = FACE_BOTTOM - BUILDING_TOP;
// Local y (from HOUSE_TOP) of the parts: the upper windows, the clock's place, the door's top and the ground floor.
export const UP_WINDOW = { top: 150, bottom: 400, centers: [96, 280, 464], width: 112 } as const;
export const CLOCK_AT = { x: SCHOOL_DOOR_X, y: HOUSE_TOP + 456, r: 36 } as const;
export const DOOR = { left: SCHOOL_DOOR_X - 44, right: SCHOOL_DOOR_X + 44, top: HOUSE_TOP + 610, bottom: FACE_BOTTOM - 58 } as const;
const WIN = SCHOOL_WINDOW;

export const SIGN_ART = { w: 200, h: 100 } as const;
export const ASK_ART = { w: 210, h: 104 } as const;
export const STATION_ART = { w: 60, h: 96, ox: 30, oy: 92 } as const;
export const DEMO_ART = { w: 150, h: 96, ox: 75, oy: 92 } as const;
export const TOQUE_ART = { w: 38, h: 38 } as const;
export const CAP_BUBBLE = { w: 100, h: 118 } as const;

// --- The house -----------------------------------------------------------------------------

function paintWindow(ctx: Ctx, cx: number, top: number, w: number, h: number, arched: boolean): void {
  const left = cx - w / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(left + 4, top + 6, w, h);
  // Frame and the dark opening.
  ctx.fillStyle = '#f0e8d6';
  ctx.beginPath();
  ctx.moveTo(left - 8, top + h + 6);
  ctx.lineTo(left - 8, top + (arched ? w / 2 : 0));
  if (arched) ctx.arc(cx, top + w / 2, w / 2 + 8, Math.PI, 0);
  else ctx.lineTo(left + w + 8, top);
  ctx.lineTo(left + w + 8, top + h + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a2420';
  ctx.beginPath();
  ctx.moveTo(left, top + h);
  ctx.lineTo(left, top + (arched ? w / 2 : 0));
  if (arched) ctx.arc(cx, top + w / 2, w / 2, Math.PI, 0);
  else ctx.lineTo(left + w, top);
  ctx.lineTo(left + w, top + h);
  ctx.closePath();
  ctx.fill();
}

// The classroom and the library behind the upper windows: shelves of books left and right, a blackboard in the middle.
function paintUpperRoom(ctx: Ctx, cx: number, kind: 'books' | 'board', random: () => number): void {
  const w = UP_WINDOW.width;
  const left = cx - w / 2;
  const top = HOUSE_TOP + UP_WINDOW.top;
  const bottom = HOUSE_TOP + UP_WINDOW.bottom;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left, bottom);
  ctx.lineTo(left, top + w / 2);
  ctx.arc(cx, top + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(left + w, bottom);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = vGradient(ctx, top, bottom, [
    [0, '#f4dfae'],
    [1, '#d9b878'],
  ]);
  ctx.fillRect(left, top, w, bottom - top);
  if (kind === 'books') {
    for (let shelf = 0; shelf < 5; shelf++) {
      const y = top + 56 + shelf * 38;
      ctx.fillStyle = '#7a4e2a';
      ctx.fillRect(left, y + 30, w, 5);
      let x = left + 3;
      while (x < left + w - 6) {
        const bw = 6 + random() * 7;
        const bh = 20 + random() * 10;
        ctx.fillStyle = ['#a8302c', '#2f5e9e', '#3f6e4a', '#c8a26a', '#6a4a8a', '#d98a2a'][Math.floor(random() * 6)];
        ctx.fillRect(x, y + 30 - bh, bw, bh);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(x, y + 30 - bh, 1.4, bh);
        x += bw + 0.6;
      }
    }
  } else {
    // A green blackboard with a recipe scribbled on it, and a globe on a stand.
    ctx.fillStyle = '#5a3a1c';
    roundRect(ctx, left + 8, top + 52, w - 16, 104, 4);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, top + 56, top + 152, [
      [0, '#2f5a46'],
      [1, '#1f4034'],
    ]);
    ctx.fillRect(left + 12, top + 56, w - 24, 96);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(left + 20, top + 72 + i * 20);
      ctx.lineTo(left + 20 + 30 + random() * 40, top + 72 + i * 20);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8c46a';
    ellipse(ctx, left + w - 34, top + 120, 9, 9);
    ctx.fill();
    // Desks.
    ctx.fillStyle = '#8a5a2c';
    [0, 1].forEach((i) => ctx.fillRect(left + 12 + i * 54, bottom - 52, 40, 6));
    [0, 1].forEach((i) => ctx.fillRect(left + 16 + i * 54, bottom - 46, 4, 46));
  }
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(left + w * 0.1, bottom);
  ctx.lineTo(left + w * 0.45, top);
  ctx.lineTo(left + w * 0.62, top);
  ctx.lineTo(left + w * 0.27, bottom);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The house in the street's colours: a pediment and parapet on top, a cornice, an upper floor of tall arched windows
// (a library, a classroom, a library), a band for the clock, and a ground floor of two big windows beside the door.
// Origin: (SCHOOL_HOUSE.left, BUILDING_TOP).
export function schoolHouseTexture(scene: Phaser.Scene, street: StreetTheme): string {
  return paintTexture(scene, `school-house-${street.facadeColor.toString(16)}-${street.trim.toString(16)}`, W, BUILDING_HEIGHT, (ctx) => {
    ctx.translate(-SH.left, -BUILDING_TOP);
    const random = seeded(street.facadeColor + 11);
    const left = SH.left;
    const right = SH.right;
    const top = HOUSE_TOP;
    const plaster = street.facadeColor;
    const stone = 0xe8dfca;
    // Plaster in the street's colour with fine grain, a little darker toward the top (the slab's shadow).
    ctx.fillStyle = vGradient(ctx, top, FACE_BOTTOM, [
      [0, css(plaster, 0.05)],
      [0.2, css(plaster, 0.16)],
      [1, css(plaster, 0.26)],
    ]);
    ctx.fillRect(left, top, W, FACE_BOTTOM - top);
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(60,40,20,0.08)';
      ctx.fillRect(left + random() * W, top + random() * (FACE_BOTTOM - top), 2.6, 1.6);
    }
    // The roof: a parapet with balusters, a pediment in the middle, two chimneys.
    const parapetTop = top - 52;
    ctx.fillStyle = vGradient(ctx, parapetTop, top, [
      [0, css(stone, 0.1)],
      [1, css(stone, -0.12)],
    ]);
    ctx.fillRect(left, parapetTop + 14, W, 38);
    for (let x = left + 12; x < right - 8; x += 22) {
      if (Math.abs(x - SCHOOL_DOOR_X) < 130) continue;
      ctx.fillStyle = vGradient(ctx, parapetTop + 18, top - 4, [
        [0, '#fffaf0'],
        [1, '#b8ae98'],
      ]);
      roundRect(ctx, x, parapetTop + 18, 12, 30, 5);
      ctx.fill();
    }
    ctx.fillStyle = css(stone, 0.2);
    ctx.fillRect(left - 4, parapetTop + 8, W + 8, 9);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(left - 4, parapetTop + 17, W + 8, 2);
    // The pediment: a triangle with a round window, in stone with the plaster showing inside.
    const px = SCHOOL_DOOR_X;
    ctx.fillStyle = vGradient(ctx, BUILDING_TOP + 6, top, [
      [0, css(stone, 0.18)],
      [1, css(stone, -0.08)],
    ]);
    ctx.beginPath();
    ctx.moveTo(px - 130, parapetTop + 14);
    ctx.lineTo(px, BUILDING_TOP + 8);
    ctx.lineTo(px + 130, parapetTop + 14);
    ctx.lineTo(px + 130, top);
    ctx.lineTo(px - 130, top);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = css(plaster, 0.22);
    ctx.beginPath();
    ctx.moveTo(px - 112, parapetTop + 18);
    ctx.lineTo(px, BUILDING_TOP + 24);
    ctx.lineTo(px + 112, parapetTop + 18);
    ctx.lineTo(px + 112, top - 4);
    ctx.lineTo(px - 112, top - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f0e8d6';
    ellipse(ctx, px, parapetTop + 44, 24, 24);
    ctx.fill();
    ctx.fillStyle = '#6fb4c8';
    ellipse(ctx, px, parapetTop + 44, 17, 17);
    ctx.fill();
    ctx.strokeStyle = '#f0e8d6';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(px - 17, parapetTop + 44);
    ctx.lineTo(px + 17, parapetTop + 44);
    ctx.moveTo(px, parapetTop + 27);
    ctx.lineTo(px, parapetTop + 61);
    ctx.stroke();
    [left + 60, right - 70].forEach((cx) => {
      ctx.fillStyle = vGradient(ctx, parapetTop - 40, parapetTop + 14, [
        [0, '#b86a4a'],
        [1, '#7a3a26'],
      ]);
      ctx.fillRect(cx, parapetTop - 40, 24, 54);
      ctx.fillStyle = '#d8d0c0';
      ctx.fillRect(cx - 3, parapetTop - 46, 30, 8);
    });
    // The cornice under the roof with its dentils.
    ctx.fillStyle = vGradient(ctx, top, top + 34, [
      [0, css(stone, -0.1)],
      [1, css(stone, 0.1)],
    ]);
    ctx.fillRect(left, top, W, 34);
    ctx.fillStyle = css(stone, -0.22);
    for (let x = left + 4; x < right; x += 14) ctx.fillRect(x, top + 20, 8, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(left, top + 34, W, 4);
    ctx.fillStyle = vGradient(ctx, top + 34, top + 96, [
      [0, 'rgba(10,5,0,0.32)'],
      [1, 'rgba(10,5,0,0)'],
    ]);
    ctx.fillRect(left, top + 34, W, 62);
    // Quoins down both corners.
    for (let y = top + 44; y < FACE_BOTTOM - 70; y += 44) {
      [left, right - 30].forEach((x, k) => {
        const inset = (Math.round((y - top) / 44) % 2) * 6;
        ctx.fillStyle = vGradient(ctx, y, y + 36, [
          [0, css(stone, 0.1)],
          [1, css(stone, -0.14)],
        ]);
        roundRect(ctx, x + (k === 0 ? 0 : -inset), y, 30 + inset, 36, 3);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(x + (k === 0 ? 0 : -inset) + 2, y + 1, 26 + inset, 1.4);
      });
    }
    // The upper floor: three tall arched windows with a library, a classroom and a library behind them.
    UP_WINDOW.centers.forEach((cx, i) => {
      paintWindow(ctx, left + cx, top + UP_WINDOW.top, UP_WINDOW.width, UP_WINDOW.bottom - UP_WINDOW.top - 6, true);
      paintUpperRoom(ctx, left + cx, i === 1 ? 'board' : 'books', random);
      // Mullions.
      ctx.strokeStyle = '#f0e8d6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(left + cx, top + UP_WINDOW.top);
      ctx.lineTo(left + cx, top + UP_WINDOW.bottom - 6);
      ctx.moveTo(left + cx - UP_WINDOW.width / 2, top + UP_WINDOW.top + 120);
      ctx.lineTo(left + cx + UP_WINDOW.width / 2, top + UP_WINDOW.top + 120);
      ctx.stroke();
      // A sill.
      ctx.fillStyle = vGradient(ctx, top + UP_WINDOW.bottom, top + UP_WINDOW.bottom + 14, [
        [0, '#f6f0e0'],
        [1, '#b8ae98'],
      ]);
      roundRect(ctx, left + cx - UP_WINDOW.width / 2 - 12, top + UP_WINDOW.bottom - 4, UP_WINDOW.width + 24, 12, 2);
      ctx.fill();
    });
    // A band across the house with the clock's medallion in the middle.
    const band = top + 520;
    ctx.fillStyle = vGradient(ctx, band, band + 22, [
      [0, css(stone, 0.2)],
      [1, css(stone, -0.14)],
    ]);
    ctx.fillRect(left, band, W, 22);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(left, band + 22, W, 3);
    ctx.fillStyle = vGradient(ctx, top + 424, top + 488, [
      [0, css(stone, 0.2)],
      [1, css(stone, -0.1)],
    ]);
    ellipse(ctx, CLOCK_AT.x, CLOCK_AT.y, CLOCK_AT.r + 12, CLOCK_AT.r + 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Bunting-free flower boxes under the upper windows would crowd the band: a stone string course instead.
    // The ground floor: pilasters, two big windows and the door with its steps.
    const base = FACE_BOTTOM;
    ctx.fillStyle = vGradient(ctx, base - 60, base, [
      [0, css(stone, -0.18)],
      [1, css(stone, -0.4)],
    ]);
    ctx.fillRect(left, base - 58, W, 58);
    for (let x = left; x < right; x += 38) {
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, base - 58);
      ctx.lineTo(x, base);
      ctx.stroke();
    }
    [
      [WIN.left1, WIN.right1],
      [WIN.left2, WIN.right2],
    ].forEach(([a, b]) => {
      const mid = (a + b) / 2;
      paintWindow(ctx, mid, WIN.top, b - a, WIN.bottom - WIN.top, false);
      // A stone sill and a sloping awning-free lintel.
      ctx.fillStyle = vGradient(ctx, WIN.bottom, WIN.bottom + 14, [
        [0, '#f6f0e0'],
        [1, '#a8a088'],
      ]);
      roundRect(ctx, a - 14, WIN.bottom - 2, b - a + 28, 14, 2);
      ctx.fill();
      ctx.fillStyle = css(stone, 0.1);
      roundRect(ctx, a - 14, WIN.top - 24, b - a + 28, 16, 2);
      ctx.fill();
    });
    // The door: double doors in dark green with a fanlight, flanked by pilasters, with two stone steps.
    const dl = DOOR.left;
    const dr = DOOR.right;
    ctx.fillStyle = css(stone, 0.12);
    roundRect(ctx, dl - 18, DOOR.top - 28, dr - dl + 36, 24, 3);
    ctx.fill();
    [dl - 18, dr + 6].forEach((x) => {
      ctx.fillStyle = hGradient(ctx, x, x + 12, [
        [0, css(stone, 0.2)],
        [1, css(stone, -0.18)],
      ]);
      ctx.fillRect(x, DOOR.top - 20, 12, DOOR.bottom - DOOR.top + 20);
    });
    ctx.fillStyle = '#2a2420';
    ctx.fillRect(dl, DOOR.top, dr - dl, DOOR.bottom - DOOR.top);
    [dl, SCHOOL_DOOR_X + 1].forEach((x) => {
      ctx.fillStyle = vGradient(ctx, DOOR.top + 30, DOOR.bottom, [
        [0, '#3f7a5a'],
        [1, '#25503a'],
      ]);
      ctx.fillRect(x + 3, DOOR.top + 30, 40, DOOR.bottom - DOOR.top - 30);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x + 9, DOOR.top + 44, 28, 66);
      ctx.strokeRect(x + 9, DOOR.top + 120, 28, DOOR.bottom - DOOR.top - 134);
    });
    ctx.fillStyle = '#f0e8d6';
    ctx.beginPath();
    ctx.arc(SCHOOL_DOOR_X, DOOR.top + 30, 44, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#6fb4c8';
    ctx.beginPath();
    ctx.arc(SCHOOL_DOOR_X, DOOR.top + 30, 36, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#f0e8d6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let a = 0; a < 5; a++) {
      ctx.moveTo(SCHOOL_DOOR_X, DOOR.top + 30);
      ctx.lineTo(SCHOOL_DOOR_X + Math.cos(Math.PI + (a / 4) * Math.PI) * 36, DOOR.top + 30 + Math.sin(Math.PI + (a / 4) * Math.PI) * 36);
    }
    ctx.stroke();
    ctx.fillStyle = '#d9b24a';
    [SCHOOL_DOOR_X - 8, SCHOOL_DOOR_X + 4].forEach((x) => ctx.fillRect(x, DOOR.top + 130, 4, 18));
    // Steps.
    [0, 1].forEach((i) => {
      ctx.fillStyle = vGradient(ctx, DOOR.bottom + i * 14, DOOR.bottom + i * 14 + 14, [
        [0, '#efe8d8'],
        [1, '#a8a088'],
      ]);
      roundRect(ctx, dl - 24 - i * 8, DOOR.bottom + i * 14, dr - dl + 48 + i * 16, 14, 2);
      ctx.fill();
    });
    // The plinth's shadow on the pavement.
    ctx.fillStyle = vGradient(ctx, base - 6, base + 6, [
      [0, 'rgba(0,0,0,0)'],
      [1, 'rgba(0,0,0,0.25)'],
    ]);
    ctx.fillRect(left, base - 6, W, 6);
    void HOUSE_HEIGHT;
  });
}

// --- The ground-floor windows --------------------------------------------------------------

// The teaching kitchen behind both ground-floor windows: white tiles, a hood and shelves of pots, hanging utensils and, in
// the instructor's window, a chalkboard with a recipe sketch. Origin: (WIN.left1 - 20, WIN.top - 20).
const KITCHEN_BOX = { x: SCHOOL_WINDOW.left1 - 20, y: SCHOOL_WINDOW.top - 20, w: SCHOOL_WINDOW.right2 - SCHOOL_WINDOW.left1 + 40, h: SCHOOL_WINDOW.bottom - SCHOOL_WINDOW.top + 40 } as const;
export const KITCHEN_ORIGIN = { x: KITCHEN_BOX.x, y: KITCHEN_BOX.y } as const;

export function kitchenTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'school-kitchen', KITCHEN_BOX.w, KITCHEN_BOX.h, (ctx) => {
    ctx.translate(-KITCHEN_BOX.x, -KITCHEN_BOX.y);
    const random = seeded(313);
    [
      [WIN.left1, WIN.right1, true],
      [WIN.left2, WIN.right2, false],
    ].forEach(([a, b, board]) => {
      const aa = a as number;
      const bb = b as number;
      ctx.save();
      ctx.beginPath();
      ctx.rect(aa, WIN.top, bb - aa, WIN.bottom - WIN.top);
      ctx.clip();
      // Warm light on white subway tiles.
      ctx.fillStyle = vGradient(ctx, WIN.top, WIN.bottom, [
        [0, '#fff4d8'],
        [1, '#ecd9a8'],
      ]);
      ctx.fillRect(aa, WIN.top, bb - aa, WIN.bottom - WIN.top);
      ctx.strokeStyle = 'rgba(150,120,70,0.25)';
      ctx.lineWidth = 1;
      for (let y = WIN.top + 20, row = 0; y < WIN.bottom; y += 20, row++) {
        ctx.beginPath();
        ctx.moveTo(aa, y);
        ctx.lineTo(bb, y);
        ctx.stroke();
        for (let x = aa + (row % 2) * 20; x < bb; x += 40) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 20);
          ctx.stroke();
        }
      }
      // A steel hood with a pipe.
      ctx.fillStyle = vGradient(ctx, WIN.top, WIN.top + 46, [
        [0, '#c8d0d4'],
        [1, '#7a868c'],
      ]);
      ctx.beginPath();
      ctx.moveTo(aa + 16, WIN.top + 40);
      ctx.lineTo(aa + 34, WIN.top);
      ctx.lineTo(bb - 34, WIN.top);
      ctx.lineTo(bb - 16, WIN.top + 40);
      ctx.closePath();
      ctx.fill();
      // Hanging utensils on a rail.
      ctx.strokeStyle = '#6a6a72';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(aa + 14, WIN.top + 62);
      ctx.lineTo(bb - 14, WIN.top + 62);
      ctx.stroke();
      for (let x = aa + 26; x < bb - 20; x += 24) {
        ctx.strokeStyle = '#8a929a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x, WIN.top + 62);
        ctx.lineTo(x, WIN.top + 84 + random() * 14);
        ctx.stroke();
        ctx.fillStyle = random() < 0.5 ? '#b0b8bc' : '#c8a060';
        ellipse(ctx, x, WIN.top + 92 + random() * 12, 6, 8);
        ctx.fill();
      }
      if (board) {
        // The chalkboard with a recipe sketch: a pot, a flame, steps and a heart.
        const cx = (aa + bb) / 2;
        const by = WIN.top + 112;
        ctx.fillStyle = '#5a3a1c';
        roundRect(ctx, cx - 70, by, 140, 78, 4);
        ctx.fill();
        ctx.fillStyle = vGradient(ctx, by + 4, by + 74, [
          [0, '#2f5a46'],
          [1, '#1f4034'],
        ]);
        ctx.fillRect(cx - 66, by + 4, 132, 70);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - 52, by + 44);
        ctx.lineTo(cx - 52, by + 60);
        ctx.lineTo(cx - 26, by + 60);
        ctx.lineTo(cx - 26, by + 44);
        ctx.moveTo(cx - 56, by + 44);
        ctx.lineTo(cx - 22, by + 44);
        ctx.moveTo(cx - 40, by + 38);
        ctx.quadraticCurveTo(cx - 46, by + 30, cx - 40, by + 24);
        ctx.moveTo(cx - 32, by + 38);
        ctx.quadraticCurveTo(cx - 28, by + 30, cx - 32, by + 24);
        ctx.stroke();
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(cx - 6, by + 24 + i * 16);
          ctx.lineTo(cx + 16 + random() * 36, by + 24 + i * 16);
          ctx.stroke();
        }
        ctx.fillStyle = '#e8c46a';
        ctx.beginPath();
        ctx.arc(cx - 12, by + 24, 2.6, 0, Math.PI * 2);
        ctx.arc(cx - 12, by + 40, 2.6, 0, Math.PI * 2);
        ctx.arc(cx - 12, by + 56, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Shelves of pots and jars behind the stations.
        [WIN.top + 134, WIN.top + 178].forEach((y) => {
          ctx.fillStyle = '#8a5a2c';
          ctx.fillRect(aa + 8, y, bb - aa - 16, 5);
          for (let x = aa + 16; x < bb - 22; x += 26 + random() * 10) {
            const h = 14 + random() * 14;
            ctx.fillStyle = random() < 0.5 ? '#c8d0d4' : '#d8704a';
            roundRect(ctx, x, y - h, 18, h, 3);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            ctx.fillRect(x + 2, y - h + 2, 3, h - 4);
          }
        });
      }
      // The floor line and the shadow under the window's top.
      ctx.fillStyle = vGradient(ctx, WIN.top, WIN.top + 24, [
        [0, 'rgba(60,30,10,0.4)'],
        [1, 'rgba(60,30,10,0)'],
      ]);
      ctx.fillRect(aa, WIN.top, bb - aa, 24);
      ctx.fillStyle = vGradient(ctx, WIN.bottom - 70, WIN.bottom, [
        [0, 'rgba(120,80,40,0)'],
        [1, 'rgba(120,80,40,0.55)'],
      ]);
      ctx.fillRect(aa, WIN.bottom - 70, bb - aa, 70);
      ctx.restore();
      // Window bars over the glass.
      ctx.strokeStyle = '#f0e8d6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo((aa + bb) / 2, WIN.top);
      ctx.lineTo((aa + bb) / 2, WIN.bottom);
      ctx.stroke();
    });
  });
}

// The boards nailed over both windows of the empty school: plywood sheets, crossed planks, a faded poster. Same box as the kitchen.
export function boardsTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'school-boards', KITCHEN_BOX.w, KITCHEN_BOX.h, (ctx) => {
    ctx.translate(-KITCHEN_BOX.x, -KITCHEN_BOX.y);
    const random = seeded(77);
    [
      [WIN.left1, WIN.right1],
      [WIN.left2, WIN.right2],
    ].forEach(([aa, bb]) => {
      ctx.fillStyle = vGradient(ctx, WIN.top, WIN.bottom, [
        [0, '#b8905a'],
        [1, '#8a6638'],
      ]);
      ctx.fillRect(aa, WIN.top, bb - aa, WIN.bottom - WIN.top);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = random() < 0.5 ? 'rgba(255,230,180,0.18)' : 'rgba(40,20,5,0.22)';
        ctx.fillRect(aa + random() * (bb - aa), WIN.top + random() * (WIN.bottom - WIN.top), 10 + random() * 24, 1.2);
      }
      ctx.strokeStyle = 'rgba(40,20,5,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(aa, (WIN.top + WIN.bottom) / 2 + 20);
      ctx.lineTo(bb, (WIN.top + WIN.bottom) / 2 + 20);
      ctx.moveTo((aa + bb) / 2, WIN.top);
      ctx.lineTo((aa + bb) / 2, WIN.bottom);
      ctx.stroke();
      // Crossed planks.
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate((aa + bb) / 2, (WIN.top + WIN.bottom) / 2);
        ctx.rotate(side * 0.62);
        ctx.fillStyle = vGradient(ctx, -9, 9, [
          [0, '#d6b078'],
          [1, '#8f6a3a'],
        ]);
        ctx.fillRect(-170, -9, 340, 18);
        ctx.strokeStyle = 'rgba(40,20,5,0.5)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-170, -9, 340, 18);
        ctx.fillStyle = '#3a3a42';
        [-150, -75, 0, 75, 150].forEach((x) => {
          ctx.beginPath();
          ctx.arc(x, 0, 2.2, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      });
    });
    // A faded poster on the left board.
    ctx.fillStyle = 'rgba(245,235,200,0.85)';
    ctx.save();
    ctx.translate(WIN.left1 + 36, WIN.top + 30);
    ctx.rotate(-0.05);
    ctx.fillRect(0, 0, 64, 84);
    ctx.fillStyle = 'rgba(160,80,60,0.5)';
    ctx.fillRect(8, 8, 48, 6);
    ctx.fillRect(8, 20, 34, 4);
    ctx.restore();
  });
}

// A slight glass shine laid over both ground-floor windows (in front of the students).
export function windowShineTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'school-shine', KITCHEN_BOX.w, KITCHEN_BOX.h, (ctx) => {
    ctx.translate(-KITCHEN_BOX.x, -KITCHEN_BOX.y);
    [
      [WIN.left1, WIN.right1],
      [WIN.left2, WIN.right2],
    ].forEach(([aa, bb]) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(aa, WIN.top, bb - aa, WIN.bottom - WIN.top);
      ctx.clip();
      ctx.fillStyle = hGradient(ctx, aa, bb, [
        [0, 'rgba(255,255,255,0)'],
        [0.5, 'rgba(255,255,255,0.2)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
      ctx.beginPath();
      ctx.moveTo(aa + (bb - aa) * 0.08, WIN.bottom);
      ctx.lineTo(aa + (bb - aa) * 0.44, WIN.top);
      ctx.lineTo(aa + (bb - aa) * 0.66, WIN.top);
      ctx.lineTo(aa + (bb - aa) * 0.3, WIN.bottom);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  });
}

// --- Signs, bubble and small things --------------------------------------------------------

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

// A chef's toque with a mortarboard on top, for the signs and the icon. Drawn around (0, 0).
export function paintToqueCap(ctx: Ctx, scale: number): void {
  ctx.save();
  ctx.scale(scale, scale);
  // The toque.
  ctx.fillStyle = vGradient(ctx, -12, 22, [
    [0, '#ffffff'],
    [1, '#d8d2c4'],
  ]);
  for (let i = -1; i <= 1; i++) {
    ellipse(ctx, i * 12, -4, 11, 12);
    ctx.fill();
  }
  roundRect(ctx, -20, 0, 40, 22, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,70,50,0.55)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, -20, 0, 40, 22, 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-8, 4);
  ctx.lineTo(-8, 20);
  ctx.moveTo(8, 4);
  ctx.lineTo(8, 20);
  ctx.stroke();
  // The mortarboard: a flat dark square seen at an angle, a skull cap and a tassel.
  ctx.fillStyle = '#26262e';
  ctx.beginPath();
  ctx.moveTo(-30, -18);
  ctx.lineTo(0, -30);
  ctx.lineTo(30, -18);
  ctx.lineTo(0, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(-26, -18);
  ctx.lineTo(0, -28);
  ctx.lineTo(4, -26);
  ctx.lineTo(-22, -16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e8c46a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(26, -16);
  ctx.lineTo(26, -4);
  ctx.stroke();
  ctx.fillStyle = '#e8c46a';
  roundRect(ctx, 23, -4, 6, 8, 2);
  ctx.fill();
  ctx.restore();
}

// The sign over the door once the school is a partner: a dark green board with a gold border and the restaurant's
// globe-chef emblem at its left, room for the words at its right. Origin: top centre.
export function schoolSignTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'school-sign', SIGN_ART.w, SIGN_ART.h, (ctx) => {
    const { w, h } = SIGN_ART;
    chains(ctx, w, 74, 24);
    const top = 22;
    const bh = h - top - 4;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, 6, top + 6, w - 8, bh, 12);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, top, top + bh, [
      [0, '#2f7a5a'],
      [1, '#163e30'],
    ]);
    roundRect(ctx, 2, top, w - 4, bh, 12);
    ctx.fill();
    ctx.strokeStyle = vGradient(ctx, top, top + bh, [
      [0, '#ffe08a'],
      [1, '#b8862a'],
    ]);
    ctx.lineWidth = 4;
    roundRect(ctx, 8, top + 6, w - 16, bh - 12, 8);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, 12, top + 9, w - 24, 14, 5);
    ctx.fill();
    const ex = 38;
    const ey = top + bh / 2;
    const er = bh / 2 - 8;
    ctx.fillStyle = radial(ctx, ex, ey - er * 0.3, 2, er, [
      [0, ICON_COLORS.inner],
      [1, ICON_COLORS.outer],
    ]);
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

// The invitation before the partnership: a cream board on chains with a toque and mortarboard. Origin: top centre.
export function schoolAskTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'school-ask-sign', ASK_ART.w, ASK_ART.h, (ctx) => {
    const { w, h } = ASK_ART;
    chains(ctx, w, 62, 22);
    const top = 20;
    const bh = h - top - 4;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, 6, top + 6, w - 8, bh, 12);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, top, top + bh, [
      [0, '#ffe9a8'],
      [1, '#e8a31e'],
    ]);
    roundRect(ctx, 2, top, w - 4, bh, 12);
    ctx.fill();
    ctx.strokeStyle = '#8a4a14';
    ctx.lineWidth = 3;
    roundRect(ctx, 8, top + 6, w - 16, bh - 12, 8);
    ctx.stroke();
    ctx.save();
    ctx.translate(36, top + bh / 2 + 6);
    paintToqueCap(ctx, 0.9);
    ctx.restore();
  });
}

// A student's station: a steel counter with a cutting board, and a pot on a burner. The flame and the steam are added by
// School. Origin: the middle of its foot.
export function stationTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'school-station', STATION_ART.w, STATION_ART.h, (ctx) => {
    const { oy } = STATION_ART;
    floorShadow(ctx, 30, oy + 2, 28, 5, 0.35);
    ctx.fillStyle = vGradient(ctx, oy - 46, oy, [
      [0, '#d8e0e4'],
      [1, '#8a969c'],
    ]);
    roundRect(ctx, 3, oy - 46, 54, 46, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,70,76,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(4, oy - 46, 52, 2.4);
    ctx.strokeStyle = 'rgba(60,70,76,0.45)';
    ctx.strokeRect(10, oy - 36, 40, 28);
    // A pot on the burner and a cutting board with a tomato.
    ctx.fillStyle = vGradient(ctx, oy - 64, oy - 46, [
      [0, '#9aa4a8'],
      [1, '#5e686c'],
    ]);
    roundRect(ctx, 8, oy - 62, 24, 17, 3);
    ctx.fill();
    ctx.fillStyle = '#3a3a42';
    ctx.fillRect(4, oy - 60, 6, 3);
    ctx.fillRect(30, oy - 60, 6, 3);
    ctx.fillStyle = '#d6a468';
    roundRect(ctx, 36, oy - 49, 18, 4, 1);
    ctx.fill();
    ctx.fillStyle = '#e0392b';
    ellipse(ctx, 45, oy - 54, 5, 5);
    ctx.fill();
  });
}

// The instructor's demonstration table: a wide steel counter with a big pan, a bowl and a rolling pin. Origin: foot middle.
export function demoTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'school-demo', DEMO_ART.w, DEMO_ART.h, (ctx) => {
    const { oy } = DEMO_ART;
    floorShadow(ctx, 75, oy + 2, 66, 6, 0.35);
    ctx.fillStyle = vGradient(ctx, oy - 48, oy, [
      [0, '#d8e0e4'],
      [1, '#8a969c'],
    ]);
    roundRect(ctx, 6, oy - 48, 138, 48, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,70,76,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(7, oy - 48, 136, 2.4);
    // A big pan, a bowl of eggs and a rolling pin.
    ctx.fillStyle = vGradient(ctx, oy - 60, oy - 48, [
      [0, '#6a7478'],
      [1, '#3a4448'],
    ]);
    ellipse(ctx, 40, oy - 52, 26, 8);
    ctx.fill();
    ctx.strokeStyle = '#3a4448';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, oy - 52);
    ctx.lineTo(86, oy - 56);
    ctx.stroke();
    ctx.fillStyle = vGradient(ctx, oy - 64, oy - 48, [
      [0, '#fff4d8'],
      [1, '#c8b890'],
    ]);
    ctx.beginPath();
    ctx.arc(110, oy - 52, 13, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#f6efe0';
    ellipse(ctx, 106, oy - 55, 5, 6.6);
    ctx.fill();
    ellipse(ctx, 114, oy - 56, 5, 6.6);
    ctx.fill();
    ctx.fillStyle = '#c8a070';
    roundRect(ctx, 52, oy - 62, 36, 6, 3);
    ctx.fill();
  });
}

// A student's toque thrown in the air, white with soft folds. Origin: the middle.
export function toqueTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'school-toque', TOQUE_ART.w, TOQUE_ART.h, (ctx) => {
    ctx.translate(19, 18);
    ctx.fillStyle = vGradient(ctx, -14, 14, [
      [0, '#ffffff'],
      [1, '#d4cebe'],
    ]);
    for (let i = -1; i <= 1; i++) {
      ellipse(ctx, i * 8, -6, 8, 9);
      ctx.fill();
    }
    roundRect(ctx, -14, -2, 28, 15, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(80,70,50,0.55)';
    ctx.lineWidth = 1.2;
    roundRect(ctx, -14, -2, 28, 15, 3);
    ctx.stroke();
  });
}

// The glowing bubble over the school once a class has graduated: a gold disc with a mortarboard. Origin: the tip (50, 112).
export function capBubbleTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'school-cap-bubble', CAP_BUBBLE.w, CAP_BUBBLE.h, (ctx) => {
    ctx.translate(50, 50);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ellipse(ctx, 3, 6, 44, 44);
    ctx.fill();
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath();
    ctx.moveTo(-10, 40);
    ctx.lineTo(0, 62);
    ctx.lineTo(10, 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = radial(ctx, 0, 0, 2, 46, [
      [0, '#ffffff'],
      [0.6, '#ffe48a'],
      [1, '#f2b320'],
    ], -10, -14);
    ellipse(ctx, 0, 0, 44, 44);
    ctx.fill();
    ctx.strokeStyle = '#b8862a';
    ctx.lineWidth = 3.4;
    ellipse(ctx, 0, 0, 44, 44);
    ctx.stroke();
    // The mortarboard: a flat dark diamond, a cap under it and a tassel.
    ctx.fillStyle = '#2a2a34';
    ctx.beginPath();
    ctx.moveTo(-30, -6);
    ctx.lineTo(0, -22);
    ctx.lineTo(30, -6);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a3a46';
    ctx.beginPath();
    ctx.moveTo(-16, 3);
    ctx.lineTo(-16, 16);
    ctx.quadraticCurveTo(0, 26, 16, 16);
    ctx.lineTo(16, 3);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.moveTo(-24, -6);
    ctx.lineTo(0, -18);
    ctx.lineTo(6, -15);
    ctx.lineTo(-18, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e8c46a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(24, -2);
    ctx.lineTo(24, 14);
    ctx.stroke();
    ctx.fillStyle = '#e8c46a';
    roundRect(ctx, 20, 12, 8, 10, 2);
    ctx.fill();
  });
}

// A flame for a burner (added light). Origin: the bottom middle.
export function flameTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'school-flame', 30, 36, (ctx) => {
    ctx.fillStyle = radial(ctx, 15, 26, 1, 16, [
      [0, 'rgba(255,240,170,0.95)'],
      [0.5, 'rgba(255,150,50,0.7)'],
      [1, 'rgba(255,90,20,0)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(7, 34);
    ctx.quadraticCurveTo(2, 20, 15, 2);
    ctx.quadraticCurveTo(28, 20, 23, 34);
    ctx.closePath();
    ctx.fill();
  });
}

// A warm window glow for the night (added light).
export function windowGlowTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'school-window-glow', 120, 120, (ctx) => {
    ctx.fillStyle = radial(ctx, 60, 60, 0, 60, [
      [0, 'rgba(255,214,140,0.95)'],
      [0.55, 'rgba(255,200,120,0.5)'],
      [1, 'rgba(255,190,110,0)'],
    ]);
    ctx.fillRect(0, 0, 120, 120);
  });
}

// --- Across the street: a little square ----------------------------------------------------

// Under the school the far side of the road is a small paved square instead of the parking lot: slabs in the street's
// paving colours, a planting bed along the wall, a drinking fountain in the middle and a bench; two trees stand on it.
// The multiply layers of the day darken it like the rest of the world.
export function addSchoolSquare(scene: Phaser.Scene, street: StreetTheme): Phaser.GameObjects.Image[] {
  const from = PAINTED.left;
  const to = LOT_RANGE.left - 200;
  const height = LOT.bottom - LOT.top;
  const images = addWideArt(scene, 'school-square', from, to, LOT.top, height, (ctx) => {
    ctx.translate(0, -LOT.top);
    const random = seeded(88);
    // Slabs in two tones in the street's paving colours, in a running bond.
    ctx.fillStyle = vGradient(ctx, LOT.top, LOT.bottom, [
      [0, css(street.pavingA, -0.1)],
      [1, css(street.pavingA, -0.22)],
    ]);
    ctx.fillRect(from, LOT.top, to - from, height);
    for (let row = 0, y = LOT.top + 12; y < LOT.bottom; row++, y += 32) {
      for (let x = from - (row % 2) * 36; x < to; x += 72) {
        ctx.fillStyle = random() < 0.5 ? css(street.pavingB, -0.12, 0.35) : 'rgba(255,255,255,0.05)';
        ctx.fillRect(x + 1.5, y + 1.5, 69, 29);
      }
      ctx.strokeStyle = 'rgba(30,25,15,0.3)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(from, y);
      ctx.lineTo(to, y);
      ctx.stroke();
    }
    // The concrete edge along the far pavement and a kerb where the lot's asphalt begins.
    ctx.fillStyle = vGradient(ctx, LOT.top, LOT.top + 12, [
      [0, '#d8d4cb'],
      [1, '#b2aea5'],
    ]);
    ctx.fillRect(from, LOT.top, to - from, 12);
    ctx.fillStyle = vGradient(ctx, LOT.top + 12, LOT.top + 26, [
      [0, 'rgba(0,0,0,0.3)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(from, LOT.top + 12, to - from, 14);
    ctx.fillStyle = vGradient(ctx, LOT.top, LOT.bottom, [
      [0, '#9a958a'],
      [1, '#7a766c'],
    ]);
    ctx.fillRect(to - 6, LOT.top, 6, height);
    // A planting bed along the wall at the bottom with flowers.
    const bedTop = LOT.slotBottom - 28;
    ctx.fillStyle = vGradient(ctx, bedTop, LOT.slotBottom + 30, [
      [0, '#5a3a22'],
      [1, '#3f2a18'],
    ]);
    ctx.fillRect(from, bedTop, to - from, 58);
    for (let i = 0; i < 260; i++) {
      const fx = from + random() * (to - from);
      const fy = bedTop + 6 + random() * 40;
      ctx.fillStyle = ['#f06a8a', '#ffd84a', '#ffffff', '#c86ae0', '#ff9a3a'][Math.floor(random() * 5)];
      ellipse(ctx, fx, fy, 3, 3);
      ctx.fill();
      ctx.strokeStyle = '#3f7a30';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(fx, fy + 3);
      ctx.lineTo(fx, fy + 9);
      ctx.stroke();
    }
    // The drinking fountain: a round stone basin on a pedestal with a spout and a little bowl.
    const fx = from + 400;
    const fy = LOT.top + 240;
    floorShadow(ctx, fx, fy + 4, 70, 12, 0.4);
    ctx.fillStyle = hGradient(ctx, fx - 58, fx + 58, [
      [0, '#d6d0c0'],
      [0.4, '#f2ede0'],
      [1, '#9a9484'],
    ]);
    ctx.beginPath();
    ctx.ellipse(fx, fy, 58, 16, 0, 0, Math.PI);
    ctx.lineTo(fx + 50, fy - 18);
    ctx.lineTo(fx - 50, fy - 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, fy - 34, fy - 14, [
      [0, '#a8dcec'],
      [1, '#4a9ab8'],
    ]);
    ellipse(ctx, fx, fy - 18, 54, 14);
    ctx.fill();
    ctx.strokeStyle = '#f2ede0';
    ctx.lineWidth = 5;
    ellipse(ctx, fx, fy - 18, 56, 15);
    ctx.stroke();
    ctx.fillStyle = hGradient(ctx, fx - 12, fx + 12, [
      [0, '#bdb7a6'],
      [0.4, '#f2ede0'],
      [1, '#8a8474'],
    ]);
    ctx.fillRect(fx - 11, fy - 78, 22, 62);
    ctx.fillStyle = vGradient(ctx, fy - 92, fy - 76, [
      [0, '#f2ede0'],
      [1, '#a8a290'],
    ]);
    ellipse(ctx, fx, fy - 82, 26, 8);
    ctx.fill();
    // The spout and its arc of water.
    ctx.strokeStyle = 'rgba(170,225,245,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 90);
    ctx.quadraticCurveTo(fx + 8, fy - 112, fx + 22, fy - 84);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ellipse(ctx, fx + 22, fy - 82, 7, 2.4);
    ctx.fill();
    // A bench with a back, facing the road.
    const bx = from + 640;
    const by = LOT.top + 150;
    floorShadow(ctx, bx, by + 4, 58, 8, 0.4);
    ctx.fillStyle = '#4a3a2a';
    [-46, 42].forEach((dx) => ctx.fillRect(bx + dx, by - 22, 5, 26));
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = vGradient(ctx, by - 56 + i * 9, by - 49 + i * 9, [
        [0, '#c8a070'],
        [1, '#8a6238'],
      ]);
      roundRect(ctx, bx - 52, by - 56 + i * 9, 104, 7, 2);
      ctx.fill();
    }
    ctx.fillStyle = vGradient(ctx, by - 24, by - 14, [
      [0, '#d6aa78'],
      [1, '#8a6238'],
    ]);
    roundRect(ctx, bx - 54, by - 24, 108, 10, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(bx - 52, by - 24, 104, 1.4);
  });
  images.forEach((image) => image.setDepth(-994.5));
  // Two trees on the square.
  const tree = streetTreeTexture(scene, street);
  [from + 130, from + 560].forEach((x, i) => {
    const y = LOT.top + 190 + i * 12;
    addArt(scene, x, y, tree, 150, 345).setScale((0.6 + i * 0.04) / ART_RES).setFlipX(i === 1).setDepth(y);
  });
  return images;
}

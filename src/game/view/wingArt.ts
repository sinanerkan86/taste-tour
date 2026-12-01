import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { LOT, WING_RANGE, WING_SLOTS } from './layout';
import { css, ellipse, floorShadow, hGradient, paintTexture, radial, roundRect, seeded, vGradient } from './paint';
import type { StreetTheme } from './streetThemes';

// Art of the two parking wings beside the lot (see ParkingLot): the left one a shaded lot under a row of
// trees with a ticket kiosk, the right one an EV charging corner with chargers, glowing cables and a small
// solar canopy. Locked wings are a fenced plot with a "coming soon" sign (the fence is lot.ts's addLotClosed).

// Lines run toward this point, like the lot's own slot lines.
const VANISH = { x: GAME_WIDTH / 2, y: -700 };
function perspectiveX(x0: number, y0: number, y: number): number {
  return VANISH.x + ((x0 - VANISH.x) * (y - VANISH.y)) / (y0 - VANISH.y);
}
const SLOT_WIDTH = 166;

export const WING_GROUND_TOP = LOT.top + 14;
const GROUND_HEIGHT = LOT.slotBottom + 30 - WING_GROUND_TOP;

// Where things stand: the trees behind the aisle, the kiosk and the lamps, the EV chargers (right of each bay), the canopy.
export const WING_TREES = [-670, -500, -330, -160, -20];
export const WING_TREE_Y = LOT.aisle - 52;
export const KIOSK = { x: -670, y: LOT.slot - 14 };
export const WING_LAMPS = { left: [-700, -60], right: [1115, 1765] } as const;
export const LAMP_Y = LOT.aisle - 44;
export const EV_CHARGERS = WING_SLOTS.right.map((x) => ({ x: x + 84, y: LOT.slot + 2 }));
export const CANOPY = { x: WING_SLOTS.right[2] + 4, y: LOT.slot + 14 };

// The wing's floor decals, painted over the lot's asphalt: the left wing's dappled shade, the right wing's green
// EV bays with lightning bolts. Origin: (range.from, WING_GROUND_TOP).
export function wingGroundTexture(scene: Phaser.Scene, side: 'left' | 'right'): string {
  const range = WING_RANGE[side];
  const width = range.to - range.from;
  return paintTexture(scene, `wing-ground-${side}`, width, GROUND_HEIGHT, (ctx) => {
    ctx.translate(-range.from, -WING_GROUND_TOP);
    const random = seeded(side === 'left' ? 91 : 93);
    if (side === 'left') {
      // Dappled shade: soft dark pools with gaps, under each tree, and small bright flecks between them.
      WING_TREES.forEach((tx, i) => {
        for (let k = 0; k < 14; k++) {
          const x = tx + (random() - 0.5) * 190;
          const y = LOT.aisle - 10 + random() * 170;
          const r = 14 + random() * 26;
          ctx.fillStyle = radial(ctx, x, y, 0, r, [[0, 'rgba(10,30,10,0.26)'], [1, 'rgba(10,30,10,0)']]);
          ellipse(ctx, x, y, r * 1.5, r * 0.7);
          ctx.fill();
        }
        void i;
      });
      for (let k = 0; k < 90; k++) {
        const x = range.from + random() * (range.to - range.from);
        const y = LOT.aisle + random() * 150;
        ctx.fillStyle = 'rgba(255,248,200,0.1)';
        ellipse(ctx, x, y, 3 + random() * 4, 1.4 + random() * 1.5);
        ctx.fill();
      }
      // Fallen leaves.
      for (let k = 0; k < 60; k++) {
        ctx.fillStyle = random() < 0.5 ? 'rgba(120,150,60,0.55)' : 'rgba(190,140,50,0.5)';
        ellipse(ctx, range.from + random() * (range.to - range.from), LOT.aisle + random() * 170, 2.2, 1.2);
        ctx.fill();
      }
      return;
    }
    // EV bays: a translucent green floor in each, a bolt and a thin green outline.
    WING_SLOTS.right.forEach((cx) => {
      const x0 = cx - SLOT_WIDTH / 2 + 3;
      const x1 = cx + SLOT_WIDTH / 2 - 3;
      const top = LOT.slotTop + 4;
      const bottom = LOT.slotBottom - 4;
      ctx.fillStyle = vGradient(ctx, top, bottom, [[0, 'rgba(70,210,140,0.05)'], [1, 'rgba(70,210,140,0.3)']]);
      ctx.beginPath();
      ctx.moveTo(perspectiveX(x0, LOT.slotTop, top), top);
      ctx.lineTo(perspectiveX(x1, LOT.slotTop, top), top);
      ctx.lineTo(perspectiveX(x1, LOT.slotTop, bottom), bottom);
      ctx.lineTo(perspectiveX(x0, LOT.slotTop, bottom), bottom);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,255,180,0.7)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // Bolt painted near the front edge.
      ctx.save();
      ctx.translate(cx, LOT.slotBottom - 18);
      ctx.scale(1, 0.55);
      ctx.fillStyle = 'rgba(210,255,225,0.9)';
      ctx.beginPath();
      ctx.moveTo(6, -22);
      ctx.lineTo(-12, 4);
      ctx.lineTo(-2, 4);
      ctx.lineTo(-7, 22);
      ctx.lineTo(13, -6);
      ctx.lineTo(2, -6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
    // A green guide line along the aisle's edge.
    ctx.fillStyle = 'rgba(110,240,170,0.45)';
    ctx.fillRect(WING_SLOTS.right[0] - SLOT_WIDTH / 2, LOT.slotTop - 7, SLOT_WIDTH * 3, 3);
  });
}

// --- Left wing: the ticket kiosk -------------------------------------------------------------

// A little ticket booth with a green-striped roof, a window with a counter, a "P" disc and a boom barrier arm
// standing raised beside it. Origin: its foot (70, 160).
export const KIOSK_ART = { w: 150, h: 172, ox: 56, oy: 164 };
export function kioskTexture(scene: Phaser.Scene, street: StreetTheme): string {
  return paintTexture(scene, `wing-kiosk-${street.trim.toString(16)}`, KIOSK_ART.w, KIOSK_ART.h, (ctx) => {
    ctx.translate(KIOSK_ART.ox, KIOSK_ART.oy);
    floorShadow(ctx, 6, -2, 54, 8, 0.4);
    // Barrier post and the raised striped arm.
    ctx.fillStyle = vGradient(ctx, -52, 0, [[0, '#e8e8e8'], [1, '#9aa0a6']]);
    roundRect(ctx, 52, -52, 16, 52, 3);
    ctx.fill();
    ctx.save();
    ctx.translate(60, -44);
    ctx.rotate(-1.05);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#d8342a' : '#f7f4ec';
      ctx.fillRect(i * 10, -3.5, 10, 7);
    }
    ctx.restore();
    // Booth: right side (darker), front, window and counter.
    const w = 64;
    const h = 78;
    const x0 = -w / 2 - 6;
    ctx.fillStyle = vGradient(ctx, -h, 0, [[0, '#cdb88f'], [1, '#8f7a58']]);
    ctx.beginPath();
    ctx.moveTo(x0 + w, -h);
    ctx.lineTo(x0 + w + 14, -h - 8);
    ctx.lineTo(x0 + w + 14, -8);
    ctx.lineTo(x0 + w, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, -h, 0, [[0, '#f3e6c8'], [1, '#d3bf94']]);
    ctx.fillRect(x0, -h, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x0, -10, w, 10);
    ctx.fillStyle = '#26332f';
    roundRect(ctx, x0 + 9, -h + 16, w - 18, 34, 3);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, -h + 18, -h + 48, [[0, '#ffe8b0'], [1, '#e0a860']]);
    ctx.fillRect(x0 + 12, -h + 19, w - 24, 28);
    // The attendant's silhouette and a stack of tickets.
    ctx.fillStyle = 'rgba(90,60,30,0.55)';
    ellipse(ctx, x0 + w / 2 - 4, -h + 32, 6, 6);
    ctx.fill();
    roundRect(ctx, x0 + w / 2 - 12, -h + 38, 16, 10, 4);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, -h + 50, -h + 58, [[0, '#d9a066'], [1, '#8f5a2c']]);
    ctx.fillRect(x0 + 4, -h + 49, w - 8, 8);
    // Roof: a hip roof with green and cream stripes and a wide eave, and a "P" disc.
    const roofTop = -h - 32;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#3f7a34' : '#f3ecd8';
      ctx.beginPath();
      ctx.moveTo(x0 + 8 + i * 8, roofTop);
      ctx.lineTo(x0 + 16 + i * 8, roofTop);
      ctx.lineTo(x0 - 6 + (i + 1) * 12.3, -h + 2);
      ctx.lineTo(x0 - 6 + i * 12.3, -h + 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x0 - 6, -h + 2, w + 12, 4);
    ctx.fillStyle = '#2f6fc4';
    ellipse(ctx, x0 + w / 2, roofTop - 8, 11, 11);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', x0 + w / 2, roofTop - 7);
  });
}

// --- Right wing: chargers, cable and the solar canopy ----------------------------------------

// A wall-free charging pedestal: white body, a dark screen with a green bolt, a ring of green light, a holster
// with the cable looped on it. `glow` is only the lights, drawn additively at night. Origin: its foot (30, 112).
export const CHARGER_ART = { w: 60, h: 120, ox: 30, oy: 112 };
export function evChargerTexture(scene: Phaser.Scene, glow: boolean): string {
  return paintTexture(scene, `wing-charger-${glow ? 'glow' : 'body'}`, CHARGER_ART.w, CHARGER_ART.h, (ctx) => {
    ctx.translate(CHARGER_ART.ox, CHARGER_ART.oy);
    if (glow) {
      [[0, -84], [0, -50]].forEach(([x, y], i) => {
        ctx.fillStyle = radial(ctx, x, y, 0, i === 0 ? 30 : 24, [[0, 'rgba(110,255,170,0.9)'], [1, 'rgba(110,255,170,0)']]);
        ctx.fillRect(x - 30, y - 30, 60, 60);
      });
      return;
    }
    floorShadow(ctx, 4, -1, 24, 6, 0.38);
    ctx.fillStyle = vGradient(ctx, -8, 0, [[0, '#8a9096'], [1, '#4a5157']]);
    roundRect(ctx, -17, -9, 34, 9, 3);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -14, 14, [[0, '#cfd6db'], [0.35, '#ffffff'], [1, '#aab3ba']]);
    roundRect(ctx, -13, -102, 26, 94, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,60,0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#1d2a30';
    roundRect(ctx, -9, -96, 18, 26, 3);
    ctx.fill();
    ctx.fillStyle = '#6dffb0';
    ctx.beginPath();
    ctx.moveTo(2, -92);
    ctx.lineTo(-5, -82);
    ctx.lineTo(-1, -82);
    ctx.lineTo(-3, -74);
    ctx.lineTo(5, -85);
    ctx.lineTo(1, -85);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3ce08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -50, 8, 0, Math.PI * 2);
    ctx.stroke();
    // The holster and the cable hanging in a loop to the foot.
    ctx.fillStyle = '#2b3338';
    roundRect(ctx, 11, -62, 9, 16, 3);
    ctx.fill();
    ctx.strokeStyle = '#1b1f22';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(16, -48);
    ctx.bezierCurveTo(28, -34, 24, -8, 10, -6);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });
}

// A charging cable from the pedestal to the car's side: a thick curve ending in a green-lit plug. It runs from
// the right to the left (the car stands left of its charger). Origin: the pedestal end (96, 20).
export function evCableTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'wing-cable', 100, 44, (ctx) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(96, 23);
    ctx.bezierCurveTo(70, 42, 36, 36, 10, 14);
    ctx.stroke();
    ctx.strokeStyle = '#1b1f22';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(96, 20);
    ctx.bezierCurveTo(70, 38, 36, 32, 10, 10);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#3ce08a';
    roundRect(ctx, 3, 4, 10, 12, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(5, 6, 3, 3);
  });
}

// A little solar carport over the third bay: slim posts and a tilted roof of blue cells in an aluminium frame
// with a sun glint and a green lit edge. Origin: the middle of its foot line (100, 176).
export const CANOPY_ART = { w: 200, h: 190, ox: 100, oy: 180 };
export function solarCanopyTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'wing-canopy', CANOPY_ART.w, CANOPY_ART.h, (ctx) => {
    ctx.translate(CANOPY_ART.ox, CANOPY_ART.oy);
    const random = seeded(5);
    // The roof's shade on the asphalt, falling to the lower right.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.moveTo(-84, -34);
    ctx.lineTo(96, -34);
    ctx.lineTo(112, 4);
    ctx.lineTo(-68, 4);
    ctx.closePath();
    ctx.fill();
    // Posts: two at the front corners, two shorter behind the roof.
    const post = (x: number, top: number, bottom: number, w: number) => {
      ctx.fillStyle = hGradient(ctx, x - w, x + w, [[0, '#7d858b'], [0.4, '#e9edf0'], [1, '#5a6066']]);
      ctx.fillRect(x - w / 2, top, w, bottom - top);
    };
    post(-78, -150, -34, 6);
    post(90, -150, -34, 6);
    post(-84, -84, 0, 8);
    post(96, -84, 0, 8);
    // The roof: back edge higher and narrower, front edge lower and wider, with a rim of aluminium thickness.
    const back = { y: -156, x0: -76, x1: 82 };
    const front = { y: -108, x0: -100, x1: 108 };
    ctx.fillStyle = '#8a9298';
    ctx.beginPath();
    ctx.moveTo(front.x0, front.y);
    ctx.lineTo(front.x1, front.y);
    ctx.lineTo(front.x1, front.y + 7);
    ctx.lineTo(front.x0, front.y + 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, back.y, front.y, [[0, '#2a4f8a'], [1, '#3f78c8']]);
    ctx.beginPath();
    ctx.moveTo(back.x0, back.y);
    ctx.lineTo(back.x1, back.y);
    ctx.lineTo(front.x1, front.y);
    ctx.lineTo(front.x0, front.y);
    ctx.closePath();
    ctx.fill();
    // Cells: a grid that follows the trapezoid.
    ctx.strokeStyle = 'rgba(190,215,255,0.55)';
    ctx.lineWidth = 1;
    const cols = 8;
    const rows = 4;
    for (let c = 0; c <= cols; c++) {
      const f = c / cols;
      ctx.beginPath();
      ctx.moveTo(back.x0 + (back.x1 - back.x0) * f, back.y);
      ctx.lineTo(front.x0 + (front.x1 - front.x0) * f, front.y);
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      const f = r / rows;
      const y = back.y + (front.y - back.y) * f;
      const x0 = back.x0 + (front.x0 - back.x0) * f;
      const x1 = back.x1 + (front.x1 - back.x1) * f;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
    }
    // Sun glint and the aluminium frame.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(-40, back.y);
    ctx.lineTo(-10, back.y);
    ctx.lineTo(-34, front.y);
    ctx.lineTo(-70, front.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d3d9de';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(back.x0, back.y);
    ctx.lineTo(back.x1, back.y);
    ctx.lineTo(front.x1, front.y);
    ctx.lineTo(front.x0, front.y);
    ctx.closePath();
    ctx.stroke();
    // A green light strip under the front edge.
    ctx.fillStyle = '#6dffb0';
    ctx.fillRect(front.x0 + 6, front.y + 7, front.x1 - front.x0 - 12, 2.4);
    void random;
  });
}

// A sign on two posts for a locked wing: a teal board with a gold border and a ribbon; the words are text
// objects (wing name and "coming soon"). Origin: its foot (115, 146).
export const WING_SIGN = { w: 230, h: 150, ox: 115, oy: 146 };
export function wingSignTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'wing-sign', WING_SIGN.w, WING_SIGN.h, (ctx) => {
    floorShadow(ctx, 6, 143, 100, 6, 0.3);
    [34, WING_SIGN.w - 34].forEach((px) => {
      ctx.fillStyle = hGradient(ctx, px - 7, px + 7, [[0, '#9a7040'], [1, '#5e4122']]);
      ctx.fillRect(px - 6, 56, 12, 90);
    });
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, 10, 12, WING_SIGN.w - 14, 84, 12);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 4, 90, [[0, '#2c7c76'], [1, '#143c3c']]);
    roundRect(ctx, 6, 6, WING_SIGN.w - 12, 84, 12);
    ctx.fill();
    ctx.strokeStyle = vGradient(ctx, 4, 90, [[0, '#ffe08a'], [1, '#b8862a']]);
    ctx.lineWidth = 4;
    roundRect(ctx, 12, 12, WING_SIGN.w - 24, 72, 8);
    ctx.stroke();
    ctx.fillStyle = vGradient(ctx, 58, 84, [[0, '#ffd45a'], [1, '#e8a31e']]);
    ctx.fillRect(2, 58, WING_SIGN.w - 4, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(2, 58, WING_SIGN.w - 4, 1.6);
  });
}

// A soft light for the lamps at night. Origin: the middle (60, 60).
export function wingLampGlowTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'wing-lamp-glow', 120, 120, (ctx) => {
    ctx.fillStyle = radial(ctx, 60, 60, 0, 60, [[0, 'rgba(255,224,150,0.95)'], [0.5, 'rgba(255,200,110,0.4)'], [1, 'rgba(255,190,100,0)']]);
    ctx.fillRect(0, 0, 120, 120);
  });
}

void css;

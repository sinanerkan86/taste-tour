import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { CROSSWALK, DRIVEWAYS, EDGE, LOT, LOT_RANGE, LOT_SLOTS, PAINTED, WING_DRIVEWAYS, WING_SLOTS } from './layout';
import { type Ctx, addWideArt, css, ellipse, floorShadow, hGradient, paintTexture, radial, roundRect, seeded, vGradient } from './paint';
import type { StreetTheme } from './streetThemes';

// Art of the parking lot across the street (see ParkingLot for the cars and people):
// - the ground: asphalt, the aisle with one-way arrows, the slot lines and wheel stops;
// - before the lot is bought, a fenced plot of gravel over it;
// - furniture: the P sign, cones on slots that are not open yet, the valet stand, and a low wall
//   with shrubs along the front edge.

// The lot's ground and gravel cover the first block of the street (a little past its left end, which was the world's edge);
// plots further out have their own frontage (see farmArt.ts). The wall and its hedges run across the whole painted world.
const X0 = LOT_RANGE.left - EDGE;
const X1 = LOT_RANGE.right;
const WORLD_W = X1 - X0;
const SLOT_WIDTH = LOT_SLOTS[1] - LOT_SLOTS[0];
// Lines run toward this point, like the pavement joints.
const VANISH = { x: GAME_WIDTH / 2, y: -700 };
export const WALL_TOP = LOT.slotBottom + 36;

function perspectiveX(x0: number, y0: number, y: number): number {
  return VANISH.x + ((x0 - VANISH.x) * (y - VANISH.y)) / (y0 - VANISH.y);
}

// direction: the way cars drive along the aisle (+1 to the right).
export function addLotGround(scene: Phaser.Scene, direction: 1 | -1): Phaser.GameObjects.Image[] {
  return addWideArt(scene, `lot-ground-${direction}`, X0, X1, LOT.top, LOT.bottom - LOT.top, (ctx) => {
    ctx.translate(0, -LOT.top);
    paintAsphalt(ctx);
    paintMarkings(ctx, direction);
  }).map((image) => image.setDepth(-995));
}

function paintAsphalt(ctx: Ctx): void {
  const random = seeded(23);
  ctx.fillStyle = vGradient(ctx, LOT.top, LOT.bottom, [
    [0, '#55575b'],
    [0.5, '#5d5f63'],
    [1, '#505256'],
  ]);
  ctx.fillRect(X0, LOT.top, WORLD_W, LOT.bottom - LOT.top);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(random() * WORLD_W + X0, LOT.top + random() * (LOT.bottom - LOT.top), 1.5 + random() * 1.5, 1.2);
  }
  // Oil stains where cars stand.
  LOT_SLOTS.forEach((x) => {
    ctx.save();
    ctx.translate(x + (random() - 0.5) * 30, LOT.slot - 40);
    ctx.scale(1, 0.4);
    const r = 34 + random() * 20;
    ctx.fillStyle = radial(ctx, 0, 0, 0, r, [
      [0, 'rgba(15,15,18,0.2)'],
      [1, 'rgba(15,15,18,0)'],
    ]);
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  });
  // A concrete edge along the far pavement, and a gutter in front of it.
  ctx.fillStyle = vGradient(ctx, LOT.top, LOT.top + 12, [
    [0, '#d8d4cb'],
    [1, '#b2aea5'],
  ]);
  [
    [DRIVEWAYS.left.to, DRIVEWAYS.right.from],
    [X0 - 10, WING_DRIVEWAYS.left.from],
    [WING_DRIVEWAYS.left.to, DRIVEWAYS.left.from],
    [DRIVEWAYS.right.to, WING_DRIVEWAYS.right.from],
    [WING_DRIVEWAYS.right.to, X1 + 10],
  ].forEach(([a, b]) => ctx.fillRect(a, LOT.top, b - a, 12));
  ctx.fillStyle = vGradient(ctx, LOT.top + 12, LOT.top + 26, [
    [0, 'rgba(0,0,0,0.3)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(X0, LOT.top + 12, WORLD_W, 14);
  // Grass verge at the front.
  ctx.fillStyle = vGradient(ctx, WALL_TOP + 20, LOT.bottom, [
    [0, '#5f8f45'],
    [1, '#4a7a36'],
  ]);
  ctx.fillRect(X0, WALL_TOP + 20, WORLD_W, LOT.bottom - WALL_TOP - 20);
}

function paintMarkings(ctx: Ctx, direction: 1 | -1): void {
  const random = seeded(31);
  const paint = (draw: () => void) => {
    ctx.fillStyle = 'rgba(245,245,238,0.9)';
    draw();
  };
  // Mottling and fine cracks over the asphalt of the aisle.
  ctx.strokeStyle = 'rgba(12,12,14,0.4)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) {
    let cx = random() * WORLD_W + X0;
    let cy = LOT.top + 40 + random() * (LOT.slotTop - LOT.top - 60);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let k = 0; k < 6; k++) {
      cx += 8 + random() * 12;
      cy += (random() - 0.5) * 10;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  for (const row of [LOT_SLOTS, WING_SLOTS.left, WING_SLOTS.right]) {
    // Slot lines between and at both ends of the row.
    for (let i = 0; i <= row.length; i++) {
      const x0 = row[0] - SLOT_WIDTH / 2 + i * SLOT_WIDTH;
      paint(() => {
        ctx.beginPath();
        ctx.moveTo(perspectiveX(x0 - 3, LOT.slotTop, LOT.slotTop), LOT.slotTop);
        ctx.lineTo(perspectiveX(x0 + 3, LOT.slotTop, LOT.slotTop), LOT.slotTop);
        ctx.lineTo(perspectiveX(x0 + 3, LOT.slotTop, LOT.slotBottom), LOT.slotBottom);
        ctx.lineTo(perspectiveX(x0 - 3, LOT.slotTop, LOT.slotBottom), LOT.slotBottom);
        ctx.closePath();
        ctx.fill();
      });
    }
    // The line that closes the row toward the aisle.
    paint(() => ctx.fillRect(row[0] - SLOT_WIDTH / 2 - 3, LOT.slotTop - 3, SLOT_WIDTH * row.length + 6, 5));
    // Wheel stops: concrete blocks with a lit top face, a front face, chamfered ends and reflective strips.
    row.forEach((x) => {
      const y = LOT.slotBottom - 8;
      // Shadow thrown to the lower right.
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      roundRect(ctx, x - 38, y + 4, 92, 8, 4);
      ctx.fill();
      // Front face.
      ctx.fillStyle = vGradient(ctx, y, y + 9, [
        [0, '#bdb8ad'],
        [1, '#7e7a71'],
      ]);
      roundRect(ctx, x - 42, y - 1, 84, 10, [1, 1, 4, 4]);
      ctx.fill();
      // Top face, a parallelogram going back with chamfered ends.
      ctx.fillStyle = vGradient(ctx, y - 8, y, [
        [0, '#d9d5cb'],
        [1, '#ece9e1'],
      ]);
      ctx.beginPath();
      ctx.moveTo(x - 42, y);
      ctx.lineTo(x - 36, y - 8);
      ctx.lineTo(x + 36, y - 8);
      ctx.lineTo(x + 42, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(x - 36, y - 8, 72, 1.2);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x - 42, y + 8, 84, 1.4);
      // Reflective strips set into the face.
      ctx.fillStyle = '#e8b730';
      [-26, 14].forEach((dx) => ctx.fillRect(x + dx, y + 1.5, 12, 4));
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      [-26, 14].forEach((dx) => ctx.fillRect(x + dx, y + 1.5, 12, 1));
      // Pitting in the concrete.
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(x - 38 + random() * 76, y - 6 + random() * 13, 2, 1.2);
      }
    });

  }
  // One-way arrows along the aisle, and dashes where people walk to the zebra.
  const arrowY = LOT.aisle - 46;
  for (let x = 220 - 300 * 3; x < X1 - 120; x += 300) {
    if (x > CROSSWALK.left - 80 && x < CROSSWALK.right + 40) continue;
    paint(() => {
      ctx.save();
      ctx.translate(x, arrowY);
      ctx.scale(direction, 0.45);
      ctx.beginPath();
      ctx.moveTo(-50, -8);
      ctx.lineTo(18, -8);
      ctx.lineTo(18, -24);
      ctx.lineTo(50, 0);
      ctx.lineTo(18, 24);
      ctx.lineTo(18, 8);
      ctx.lineTo(-50, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }
  const walkX = (CROSSWALK.left + CROSSWALK.right) / 2;
  for (let y = LOT.top + 30; y < LOT.slotTop - 10; y += 26) {
    paint(() => ctx.fillRect(walkX - 34, y, 68, 12));
  }
  // Wear on the paint.
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = 'rgba(70,70,72,0.3)';
    ctx.fillRect(random() * WORLD_W + X0, LOT.top + random() * (LOT.slotBottom - LOT.top), 2, 1.5);
  }
}

// Before it is bought: a gravel plot behind a builder's fence with a covered P sign.
export const CLOSED_TOP = LOT.top - 60;

// With from/to it fences one parking wing instead of the whole lot (no P banner).
export function addLotClosed(scene: Phaser.Scene, from: number = X0, to: number = X1, name = 'lot-closed'): Phaser.GameObjects.Image[] {
  const top = LOT.top + 12;
  return addWideArt(scene, name, from, to, CLOSED_TOP, WALL_TOP + 24 - CLOSED_TOP, (ctx) => {
    ctx.translate(0, -CLOSED_TOP);
    const random = seeded(41);
    ctx.fillStyle = vGradient(ctx, top, WALL_TOP + 24, [
      [0, '#a49a88'],
      [1, '#b5ab97'],
    ]);
    ctx.fillRect(from, top, to - from, WALL_TOP + 24 - top);
    for (let i = 0; i < 5000; i++) {
      const tone = random();
      ctx.fillStyle = tone < 0.4 ? 'rgba(80,70,55,0.25)' : tone < 0.8 ? 'rgba(255,250,235,0.25)' : 'rgba(120,110,95,0.4)';
      ellipse(ctx, random() * (to - from) + from, top + random() * (WALL_TOP + 24 - top), 1.5 + random() * 2.5, 1 + random() * 1.5);
      ctx.fill();
    }
    // Puddles and weeds.
    for (let i = 0; i < 4; i++) {
      const x = from + 80 + random() * (to - from - 160);
      const y = LOT.aisle + random() * 140;
      ctx.fillStyle = radial(ctx, x, y, 0, 60, [
        [0, 'rgba(120,140,155,0.55)'],
        [1, 'rgba(120,140,155,0)'],
      ]);
      ellipse(ctx, x, y, 60, 14);
      ctx.fill();
    }
    for (let i = 0; i < 26; i++) {
      const x = random() * (to - from) + from;
      const y = top + 70 + random() * (WALL_TOP - top - 60);
      ctx.strokeStyle = random() < 0.5 ? '#5d7f3a' : '#76954a';
      ctx.lineWidth = 2;
      for (let b = 0; b < 6; b++) {
        ctx.beginPath();
        ctx.moveTo(x + b * 2, y);
        ctx.quadraticCurveTo(x + b * 2 + (random() - 0.5) * 10, y - 10, x + b * 3 - 6 + random() * 6, y - 14 - random() * 10);
        ctx.stroke();
      }
    }
    paintFence(ctx, top + 56, from === X0 && to === X1);
  });
}

// Mesh panels on concrete feet along the plot.
function paintFence(ctx: Ctx, base: number, banner = true): void {
  const height = 84;
  for (let x = 6 - 118 * 7; x < X1; x += 118) {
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
  if (!banner) return;
  // Banner on the fence: a big P under construction stripes.
  const bx = GAME_WIDTH / 2 - 120;
  const by = base - height + 8;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, bx + 4, by + 5, 240, 64, 6);
  ctx.fill();
  ctx.fillStyle = '#f7f4ec';
  roundRect(ctx, bx, by, 240, 64, 6);
  ctx.fill();
  ctx.save();
  roundRect(ctx, bx, by + 48, 240, 16, [0, 0, 6, 6]);
  ctx.clip();
  for (let x = bx - 20; x < bx + 260; x += 24) {
    ctx.fillStyle = '#e8b730';
    ctx.beginPath();
    ctx.moveTo(x, by + 64);
    ctx.lineTo(x + 12, by + 48);
    ctx.lineTo(x + 24, by + 48);
    ctx.lineTo(x + 12, by + 64);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#2f6fc4';
  roundRect(ctx, bx + 98, by + 6, 44, 38, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P', bx + 120, by + 26);
}

// A blue P sign on a post. Origin: the foot of the post (40, 160).
export function parkingSignTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'lot-sign', 80, 164, (ctx) => {
    ctx.translate(40, 160);
    floorShadow(ctx, 4, -2, 16, 5, 0.35);
    ctx.fillStyle = hGradient(ctx, -4, 4, [
      [0, '#6b7177'],
      [0.5, '#c9ced3'],
      [1, '#5b6166'],
    ]);
    ctx.fillRect(-3, -90, 6, 90);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, -30, -154, 64, 64, 9);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, -156, -94, [
      [0, '#4f95f0'],
      [1, '#1f5fb8'],
    ]);
    roundRect(ctx, -32, -156, 64, 64, 9);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    roundRect(ctx, -27, -151, 54, 54, 6);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 0, -122);
  });
}

// A traffic cone. Origin: its foot (22, 60).
export function coneTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'lot-cone', 44, 62, (ctx) => {
    ctx.translate(22, 60);
    floorShadow(ctx, 3, -2, 18, 5, 0.35);
    ctx.fillStyle = '#2b2b2b';
    roundRect(ctx, -19, -8, 38, 8, 2);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -14, 14, [
      [0, '#c4401a'],
      [0.4, '#ff7a3a'],
      [1, '#b5361a'],
    ]);
    ctx.beginPath();
    ctx.moveTo(-14, -8);
    ctx.lineTo(-4, -54);
    ctx.lineTo(4, -54);
    ctx.lineTo(14, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4f4f0';
    ctx.beginPath();
    ctx.moveTo(-10.5, -24);
    ctx.lineTo(-7.5, -38);
    ctx.lineTo(7.5, -38);
    ctx.lineTo(10.5, -24);
    ctx.closePath();
    ctx.fill();
  });
}

// The valet stand: a wooden lectern with real thickness and a key board, under a striped umbrella.
// Origin: its foot (90, 230).
export function valetStandTexture(scene: Phaser.Scene, street: StreetTheme): string {
  return paintTexture(scene, `lot-valet3d-${street.trim.toString(16)}`, 180, 234, (ctx) => {
    ctx.translate(90, 230);
    const random = seeded(77);
    // Shadows on the asphalt: a contact pool and the umbrella's shade thrown to the lower right.
    floorShadow(ctx, 0, -2, 60, 9, 0.38);
    floorShadow(ctx, 34, 2, 52, 8, 0.2);
    // --- Umbrella: a steel pole with a weighted base, ribs and a canopy of eight gores.
    const px = 22;
    const canopyY = -196;
    ctx.fillStyle = hGradient(ctx, px - 3, px + 3, [
      [0, '#8d9399'],
      [0.35, '#f1f3f5'],
      [1, '#5a6066'],
    ]);
    ctx.fillRect(px - 2.5, canopyY, 5, 196);
    ctx.fillStyle = vGradient(ctx, -8, 0, [
      [0, '#9aa0a6'],
      [1, '#4b5056'],
    ]);
    ctx.beginPath();
    ctx.ellipse(px, -3, 14, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(px - 3, -4.5, 8, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Underside of the canopy first (darker, seen between the ribs).
    const R = 70;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(px, canopyY + 14, R, 9, 0, 0, Math.PI);
    ctx.fill();
    const gores = 8;
    for (let i = 0; i < gores; i++) {
      const a0 = Math.PI + (i / gores) * Math.PI;
      const a1 = Math.PI + ((i + 1) / gores) * Math.PI;
      const x0 = px + Math.cos(a0) * R;
      const x1 = px + Math.cos(a1) * R;
      const y0 = canopyY + 14 + Math.sin(a0) * 9;
      const y1 = canopyY + 14 + Math.sin(a1) * 9;
      const c = i % 2 === 0 ? 0xc0392b : 0xf7f1e3;
      // Each gore is shaded by its angle to the light (upper left).
      const mid = (a0 + a1) / 2;
      const lit = -Math.cos(mid) * 0.5 + 0.1;
      ctx.fillStyle = vGradient(ctx, canopyY - 22, canopyY + 18, [
        [0, css(c, 0.28 + lit * 0.2)],
        [0.6, css(c, lit * 0.25)],
        [1, css(c, -0.28 + lit * 0.2)],
      ]);
      ctx.beginPath();
      ctx.moveTo(px, canopyY - 20);
      ctx.quadraticCurveTo((px + x0) / 2 - 2, canopyY - 6 + Math.sin(a0) * 4, x0, y0);
      // Scalloped hem between the ribs.
      ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + 7, x1, y1);
      ctx.quadraticCurveTo((px + x1) / 2 + 2, canopyY - 6 + Math.sin(a1) * 4, px, canopyY - 20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(40,20,15,0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= gores; i++) {
      const a = Math.PI + (i / gores) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(px, canopyY - 20);
      ctx.quadraticCurveTo(px + Math.cos(a) * R * 0.5 - 2, canopyY - 6 + Math.sin(a) * 4, px + Math.cos(a) * R, canopyY + 14 + Math.sin(a) * 9);
      ctx.stroke();
    }
    ctx.fillStyle = radial(ctx, px - 1, canopyY - 26, 0, 5, [
      [0, '#ffffff'],
      [1, '#8d9399'],
    ]);
    ctx.beginPath();
    ctx.arc(px, canopyY - 24, 4, 0, Math.PI * 2);
    ctx.fill();
    // --- Lectern: a box with a sloped top, seen from above and from the front, plus its right side.
    const w = 70;
    const h = 90;
    const x0 = -w / 2;
    ctx.fillStyle = vGradient(ctx, -h, 0, [
      [0, '#6a4426'],
      [1, '#3c2412'],
    ]);
    ctx.beginPath();
    ctx.moveTo(x0 + w, -h + 6);
    ctx.lineTo(x0 + w + 12, -h - 6);
    ctx.lineTo(x0 + w + 12, -12);
    ctx.lineTo(x0 + w, 0);
    ctx.closePath();
    ctx.fill();
    // Front face: planks with grain, darker toward the foot.
    ctx.fillStyle = vGradient(ctx, -h, 0, [
      [0, '#9b6a3e'],
      [1, '#5e3d22'],
    ]);
    ctx.fillRect(x0, -h + 4, w, h - 4);
    for (let i = 0; i < 5; i++) {
      const px0 = x0 + (i * w) / 5;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(px0, -h + 4, w / 5, h - 4);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(px0, -h + 4, 1.4, h - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(px0 + 1.4, -h + 4, 1, h - 4);
    }
    ctx.strokeStyle = 'rgba(40,20,8,0.18)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      const gx = x0 + 3 + random() * (w - 6);
      const gy = -h + 8 + random() * (h - 20);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + (random() - 0.5) * 3, gy + 8 + random() * 14);
      ctx.stroke();
    }
    ctx.fillStyle = vGradient(ctx, -58, -50, [
      [0, css(street.trim, 0.12)],
      [1, css(street.trim, -0.25)],
    ]);
    ctx.fillRect(x0, -58, w, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(x0, -58, w, 1.2);
    // Sloped top: its writing surface seen from above, lit, with a raised front lip.
    ctx.fillStyle = vGradient(ctx, -h - 16, -h + 4, [
      [0, '#d19a62'],
      [1, '#b07846'],
    ]);
    ctx.beginPath();
    ctx.moveTo(x0 - 3, -h + 4);
    ctx.lineTo(x0 + 6, -h - 14);
    ctx.lineTo(x0 + w + 6, -h - 14);
    ctx.lineTo(x0 + w + 12, -h - 6);
    ctx.lineTo(x0 + w + 3, -h + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x0 + 6, -h - 14, w, 1.4);
    ctx.fillStyle = vGradient(ctx, -h + 1, -h + 6, [
      [0, '#e8c08a'],
      [1, '#7a4e2c'],
    ]);
    roundRect(ctx, x0 - 3, -h + 1, w + 6, 5, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x0, -h + 4, 1.8, h - 4);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(x0 + w - 2, -h + 4, 2, h - 4);
    // Key board: a dark panel set into the front with brass hooks and colored keys, each with a shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    roundRect(ctx, -19, -48, 40, 32, 3);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, -49, -17, [
      [0, '#3a3a42'],
      [1, '#1f1f25'],
    ]);
    roundRect(ctx, -20, -49, 40, 32, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    roundRect(ctx, -19.5, -48.5, 39, 31, 3);
    ctx.stroke();
    const keyColors = ['#e8b730', '#c94b4b', '#4f95f0', '#5fae4a', '#e8b730', '#c94b4b', '#4f95f0', '#5fae4a'];
    for (let i = 0; i < 8; i++) {
      const kx = -14 + (i % 4) * 9.3;
      const ky = -42 + Math.floor(i / 4) * 14;
      ctx.fillStyle = '#d9b44a';
      ctx.beginPath();
      ctx.arc(kx + 2, ky, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRect(ctx, kx + 0.8, ky + 2.2, 4.4, 8.4, 1.5);
      ctx.fill();
      ctx.fillStyle = keyColors[i];
      roundRect(ctx, kx, ky + 1.5, 4.4, 8.4, 1.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(kx + 0.5, ky + 2, 1, 6);
    }
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(30,15,5,0.6)';
    ctx.fillText('VALET', 0.8, -66.5);
    ctx.fillStyle = '#f4efe2';
    ctx.fillText('VALET', 0, -67.5);
    // Foot: a dark plinth so it sits on the ground.
    ctx.fillStyle = vGradient(ctx, -6, 0, [
      [0, '#3d2814'],
      [1, '#1c1209'],
    ]);
    ctx.fillRect(x0 - 2, -6, w + 4, 6);
  });
}

// A low brick wall with clipped hedges along the front of the lot. Origin: top-left at WALL_TOP - 40.
export function addLotWall(scene: Phaser.Scene, street: StreetTheme): Phaser.GameObjects.Image[] {
  const height = LOT.bottom - WALL_TOP + 40;
  return addWideArt(scene, `lot-wall3d-${street.tree.leaf.toString(16)}`, PAINTED.left, PAINTED.right, WALL_TOP - 40, height, (ctx) => {
    ctx.translate(0, -(WALL_TOP - 40));
    const random = seeded(53);
    const leaf = street.tree.leaf;
    // Hedges behind the wall: several clumps per bush, dark inside, lit on the upper left, with leaf specks.
    for (let x = PAINTED.left + 20; x < PAINTED.right; x += 70 + random() * 30) {
      const r = 30 + random() * 12;
      for (let layer = 0; layer < 2; layer++) {
        for (let i = 0; i < 3; i++) {
          const cx = x + (i - 1) * r * 0.7 + (random() - 0.5) * 8;
          const cy = WALL_TOP - r * (layer === 0 ? 0.55 : 0.28) + (random() - 0.5) * 4;
          const rr = r * (layer === 0 ? 0.8 : 0.68);
          ctx.fillStyle = radial(
            ctx,
            cx,
            cy,
            1,
            rr * 1.2,
            [
              [0, css(leaf, layer === 0 ? 0.08 : 0.3)],
              [0.55, css(leaf, layer === 0 ? -0.12 : 0.02)],
              [1, css(leaf, layer === 0 ? -0.5 : -0.38)],
            ],
            cx - rr * 0.35,
            cy - rr * 0.4,
          );
          ellipse(ctx, cx, cy, rr * 1.1, rr);
          ctx.fill();
          for (let l = 0; l < 7; l++) {
            const lx = cx + (random() - 0.5) * rr * 1.5;
            const ly = cy + (random() - 0.5) * rr * 1.2;
            ctx.fillStyle = random() < 0.5 ? css(leaf, 0.42, 0.8) : css(leaf, -0.4, 0.8);
            ellipse(ctx, lx, ly, 2.8 + random() * 2.4, 1.8 + random() * 1.4);
            ctx.fill();
          }
        }
      }
    }
    // The wall's face: 3 courses of individual bricks in a running bond, mortar between them.
    const faceTop = WALL_TOP + 6;
    const faceH = 36;
    ctx.fillStyle = '#4a2a20';
    ctx.fillRect(PAINTED.left, faceTop, (PAINTED.right - PAINTED.left), faceH);
    const course = 12;
    for (let row = 0; row < 3; row++) {
      const y = faceTop + row * course;
      for (let x = row % 2 === 0 ? PAINTED.left : PAINTED.left - 18; x < PAINTED.right; x += 36) {
        const tone = (random() - 0.5) * 0.22 + (random() < 0.07 ? -0.14 : 0);
        ctx.fillStyle = vGradient(ctx, y, y + course, [
          [0, css(0xb25f42, tone + 0.14)],
          [0.5, css(0xa5543a, tone)],
          [1, css(0x7d3a26, tone - 0.1)],
        ]);
        roundRect(ctx, x + 1.2, y + 1.2, 33.6, course - 2.4, 1.5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,230,200,0.3)';
        ctx.fillRect(x + 2, y + 1.2, 32, 1.2);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x + 2, y + course - 2.6, 32, 1.4);
        if (random() < 0.5) {
          ctx.fillStyle = 'rgba(0,0,0,0.1)';
          ctx.fillRect(x + 4 + random() * 24, y + 4 + random() * 4, 3, 1.6);
        }
      }
    }
    // Piers every so often: a slightly wider column.
    for (let x = PAINTED.left; x < PAINTED.right; x += 270) {
      ctx.fillStyle = vGradient(ctx, faceTop, faceTop + faceH, [
        [0, '#b05c40'],
        [1, '#7a3822'],
      ]);
      ctx.fillRect(x - 14, faceTop - 3, 28, faceH + 3);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(x + 12, faceTop, 2.5, faceH);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(x - 14, faceTop - 3, 2, faceH + 3);
      for (let r = 1; r < 3; r++) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x - 14, faceTop + r * course - 0.8, 28, 1.6);
      }
    }
    // Coping: stone slabs with a lit top face, a rounded front lip and joints.
    ctx.fillStyle = vGradient(ctx, WALL_TOP - 8, WALL_TOP - 1, [
      [0, '#f1ede4'],
      [1, '#d4cfc3'],
    ]);
    ctx.fillRect(PAINTED.left, WALL_TOP - 8, (PAINTED.right - PAINTED.left), 8);
    ctx.fillStyle = vGradient(ctx, WALL_TOP - 1, WALL_TOP + 7, [
      [0, '#cfc9bc'],
      [0.5, '#a39d90'],
      [1, '#6d685e'],
    ]);
    ctx.fillRect(PAINTED.left, WALL_TOP - 1, (PAINTED.right - PAINTED.left), 8);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(PAINTED.left, WALL_TOP - 8, (PAINTED.right - PAINTED.left), 1.2);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(PAINTED.left, WALL_TOP + 7, (PAINTED.right - PAINTED.left), 2);
    for (let x = PAINTED.left + 60; x < PAINTED.right; x += 120) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(x, WALL_TOP - 8, 1.8, 15);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(x + 1.8, WALL_TOP - 8, 1, 8);
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.3)';
      ctx.fillRect(random() * (PAINTED.right - PAINTED.left) + PAINTED.left, WALL_TOP - 7 + random() * 6, 2, 1.2);
    }
    // The wall's shadow on the grass in front.
    ctx.fillStyle = vGradient(ctx, WALL_TOP + 42, WALL_TOP + 62, [
      [0, 'rgba(0,0,0,0.42)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(PAINTED.left, WALL_TOP + 42, (PAINTED.right - PAINTED.left), 20);
    // Grass tufts at the foot.
    for (let i = 0; i < 260; i++) {
      const gx = random() * (PAINTED.right - PAINTED.left) + PAINTED.left;
      const gy = WALL_TOP + 44 + random() * 8;
      ctx.strokeStyle = random() < 0.5 ? '#6f9f4f' : '#3f6c2c';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + (random() - 0.5) * 3, gy - 4 - random() * 5);
      ctx.stroke();
    }
  });
}

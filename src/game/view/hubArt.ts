import { FRONT, HUB, HUB_BOARD, HUB_PARKING, HUB_RAMP_X, PIER, STREET } from './layout';
import { type Ctx, css, ellipse, floorShadow, hGradient, paintTexture, radial, roundRect, seeded, vGradient } from './paint';
import type Phaser from 'phaser';
import { drawLines, fitName, nameKey, signText } from './nameArt';
import type { StreetTheme } from './streetThemes';
import type { CityTheme } from './themes';

// Art of the courier hub, a one-storey garage built like the restaurant: a cut-open room (back wall and
// floor) with a low front wall. World coordinates inside each texture (the origin of the texture is the
// top-left corner named by the matching *_ORIGIN).

type Scene = Phaser.Scene;

const RED = 0xc0392b;
const TEAL = 0x1f7f7a;

// --- Placement -------------------------------------------------------------------------------

// The hub's roof is seen behind the coping: a back parapet, the deck, solar panels and units.
export const HUB_ROOF = { back: 206, deckTop: 224 } as const;
export const ROOM_ORIGIN = { x: HUB.plotLeft, y: HUB_ROOF.back - 14 } as const;
const ROOM_HEIGHT = FRONT.faceBottom + 6 - ROOM_ORIGIN.y;
const ROOM_WIDTH = HUB.plotRight - HUB.plotLeft;
export const FRONT_ORIGIN = { x: HUB.plotLeft, y: FRONT.capTop - 46 } as const;
const FRONT_HEIGHT = FRONT.faceBottom + 6 - FRONT_ORIGIN.y;
export const RAMP_ORIGIN = { x: HUB_RAMP_X - 200, y: FRONT.faceBottom - 6 } as const;
const RAMP_SIZE = { w: 400, h: STREET.curb + 26 - RAMP_ORIGIN.y };
export const ROOF_SIGN = { x: 1500, base: HUB_ROOF.deckTop + 42, w: 300, h: 84 } as const;
// Pieces of the back wall in world coordinates (shared with CourierHub for the lights and the cards).
export const DOOR = { x0: 1388, x1: 1568, top: 352 } as const;
export const RACK = { x0: 1150, x1: 1356, top: 380 } as const;
export const BOARD = { x: HUB_BOARD.x, y: HUB_BOARD.y, w: 220, h: 156 } as const;
export const BOARD_SLOTS: { x: number; y: number }[] = [0, 1, 2, 3, 4, 5].map((i) => ({
  x: BOARD.x - 66 + (i % 3) * 66,
  y: BOARD.y - 2 + Math.floor(i / 3) * 56,
}));
const WALL_TOP = HUB.wallTop;
const WALL_BOTTOM = HUB.wallBottom;
const VANISH = { x: 1464, y: -500 };

function perspectiveX(x0: number, y0: number, y: number): number {
  return VANISH.x + ((x0 - VANISH.x) * (y - VANISH.y)) / (y0 - VANISH.y);
}

// --- The room: back wall, floor and the far wall -------------------------------------------------

export function hubRoomTexture(scene: Scene, theme: CityTheme): string {
  return paintTexture(scene, `hub-room-${theme.wall.toString(16)}`, ROOM_WIDTH, ROOM_HEIGHT, (ctx) => {
    ctx.translate(-ROOM_ORIGIN.x, -ROOM_ORIGIN.y);
    paintWall(ctx, theme);
    paintFloor(ctx);
    paintApron(ctx, theme);
    paintRack(ctx);
    paintRollUpDoor(ctx);
    paintBoardFrame(ctx);
    paintPassCounter(ctx);
    paintFarPier(ctx, theme);
    paintRoof(ctx, theme);
    paintCoping(ctx, theme);
  });
}

function paintWall(ctx: Ctx, theme: CityTheme): void {
  const left = HUB.left;
  const right = HUB.right;
  const random = seeded(theme.wall + 404);
  // Light plaster panels in the restaurant's wall colour, a little greyer so the hub reads as modern.
  ctx.fillStyle = vGradient(ctx, WALL_TOP, WALL_BOTTOM, [
    [0, css(theme.wall, -0.32)],
    [0.5, css(theme.wall, -0.14)],
    [1, css(theme.wall, -0.2)],
  ]);
  ctx.fillRect(left, WALL_TOP, right - left, WALL_BOTTOM - WALL_TOP);
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(40,25,10,0.09)';
    ctx.fillRect(left + random() * (right - left), WALL_TOP + random() * (WALL_BOTTOM - WALL_TOP), 2.4, 1.6);
  }
  // Vertical panel joints with a lit edge.
  for (let x = left + 62; x < right; x += 124) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, WALL_TOP, 2, WALL_BOTTOM - WALL_TOP);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(x + 2, WALL_TOP, 1.2, WALL_BOTTOM - WALL_TOP);
  }
  // A teal band at the height of the doors, and a dark skirting where the wall meets the floor.
  ctx.fillStyle = vGradient(ctx, WALL_TOP + 20, WALL_TOP + 42, [
    [0, css(TEAL, 0.2)],
    [1, css(TEAL, -0.3)],
  ]);
  ctx.fillRect(left, WALL_TOP + 20, right - left, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(left, WALL_TOP + 20, right - left, 1.6);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(left, WALL_TOP + 42, right - left, 3);
  ctx.fillStyle = vGradient(ctx, WALL_BOTTOM - 16, WALL_BOTTOM, [
    [0, '#3d484d'],
    [1, '#252d31'],
  ]);
  ctx.fillRect(left, WALL_BOTTOM - 16, right - left, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(left, WALL_BOTTOM - 16, right - left, 1.4);
  // The side wall (the restaurant's) shades the left end of the back wall.
  ctx.fillStyle = hGradient(ctx, left, left + 90, [
    [0, 'rgba(10,5,0,0.4)'],
    [1, 'rgba(10,5,0,0)'],
  ]);
  ctx.fillRect(left, WALL_TOP, 90, WALL_BOTTOM - WALL_TOP);
}

function paintFloor(ctx: Ctx): void {
  const left = HUB.left;
  const right = HUB.right;
  const bottom = FRONT.floorEnd;
  // Polished concrete with a cool grey-teal tint, darker at the back and a sheen toward the opening.
  ctx.fillStyle = vGradient(ctx, WALL_BOTTOM, bottom, [
    [0, '#566267'],
    [0.5, '#6d7a7f'],
    [1, '#7f8c91'],
  ]);
  ctx.fillRect(left, WALL_BOTTOM, right - left, bottom - WALL_BOTTOM);
  const random = seeded(77);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(left + random() * (right - left), WALL_BOTTOM + random() * (bottom - WALL_BOTTOM), 3, 1.5);
  }
  // Slab joints: level across, running to the vanishing point along the depth.
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = WALL_BOTTOM + 40; y < bottom; y += 40 + (y - WALL_BOTTOM) * 0.08) ctx.fillRect(left, y, right - left, 1.6);
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 1.6;
  for (let x0 = HUB.left - 400; x0 < HUB.right + 400; x0 += 120) {
    ctx.beginPath();
    ctx.moveTo(perspectiveX(x0, WALL_BOTTOM, WALL_BOTTOM), WALL_BOTTOM);
    ctx.lineTo(perspectiveX(x0, WALL_BOTTOM, bottom), bottom);
    ctx.stroke();
  }
  // The wall's shadow on the floor, and a soft pool of light in front of the door.
  ctx.fillStyle = vGradient(ctx, WALL_BOTTOM, WALL_BOTTOM + 46, [
    [0, 'rgba(0,0,0,0.42)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(left, WALL_BOTTOM, right - left, 46);
  ctx.save();
  ctx.translate(DOOR.x0 + 90, WALL_BOTTOM + 70);
  ctx.scale(1, 0.4);
  ctx.fillStyle = radial(ctx, 0, 0, 0, 220, [
    [0, 'rgba(255,236,190,0.35)'],
    [1, 'rgba(255,236,190,0)'],
  ]);
  ctx.fillRect(-220, -220, 440, 440);
  ctx.restore();
  // Parking bays: a white outline and a small scooter mark in each, the first ones over a green charging tile.
  HUB_PARKING.forEach((spot, i) => {
    const charging = spot.x < 1350;
    ctx.save();
    ctx.translate(spot.x, spot.y + 12);
    if (charging) {
      ctx.fillStyle = 'rgba(70,200,140,0.16)';
      roundRect(ctx, -68, -40, 136, 54, 6);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(245,245,238,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-68, 14);
    ctx.lineTo(-68, -40);
    ctx.lineTo(68, -40);
    ctx.lineTo(68, 14);
    ctx.stroke();
    ctx.restore();
    void i;
  });
  // A hazard line across the opening and arrows pointing out.
  ctx.save();
  ctx.beginPath();
  ctx.rect(HUB.doorX - HUB.doorWidth / 2, bottom - 44, HUB.doorWidth, 14);
  ctx.clip();
  ctx.fillStyle = '#e8b730';
  ctx.fillRect(HUB.doorX - HUB.doorWidth / 2, bottom - 44, HUB.doorWidth, 14);
  ctx.fillStyle = '#26292c';
  for (let x = HUB.doorX - HUB.doorWidth / 2 - 20; x < HUB.doorX + HUB.doorWidth / 2; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, bottom - 30);
    ctx.lineTo(x + 14, bottom - 44);
    ctx.lineTo(x + 28, bottom - 44);
    ctx.lineTo(x + 14, bottom - 30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(245,245,238,0.75)';
  [-90, 0, 90].forEach((dx) => {
    ctx.beginPath();
    ctx.moveTo(HUB.doorX + dx - 14, bottom - 130);
    ctx.lineTo(HUB.doorX + dx + 14, bottom - 130);
    ctx.lineTo(HUB.doorX + dx + 14, bottom - 108);
    ctx.lineTo(HUB.doorX + dx + 26, bottom - 108);
    ctx.lineTo(HUB.doorX + dx, bottom - 84);
    ctx.lineTo(HUB.doorX + dx - 26, bottom - 108);
    ctx.lineTo(HUB.doorX + dx - 14, bottom - 108);
    ctx.closePath();
    ctx.fill();
  });
  // Tyre marks from the bays to the opening.
  ctx.strokeStyle = 'rgba(20,24,26,0.18)';
  ctx.lineWidth = 6;
  [[-18, 0], [18, 0], [-44, 40], [44, 40]].forEach(([dx]) => {
    ctx.beginPath();
    ctx.moveTo(HUB.doorX + dx, bottom - 6);
    ctx.bezierCurveTo(HUB.doorX + dx, bottom - 160, HUB.doorX + dx * 3, bottom - 260, HUB.doorX + dx * 4 - 40, WALL_BOTTOM + 120);
    ctx.stroke();
  });
}

// A charging rack: a steel frame with four docks, each with a battery pack, a cable and a status light.
function paintRack(ctx: Ctx): void {
  const { x0, x1, top } = RACK;
  const w = x1 - x0;
  const bottom = WALL_BOTTOM - 4;
  // Shadow on the wall.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x0 + 8, top + 8, w, bottom - top);
  ctx.fillStyle = vGradient(ctx, top, bottom, [
    [0, '#5f6b72'],
    [1, '#363f45'],
  ]);
  ctx.fillRect(x0, top, w, bottom - top);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x0, top, w, 2);
  ctx.fillRect(x0, top, 2, bottom - top);
  // Four docks.
  const dock = w / 4;
  for (let i = 0; i < 4; i++) {
    const dx = x0 + i * dock;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(dx + dock - 2, top, 2, bottom - top);
    // Battery pack: a yellow and black block with a handle.
    const full = i !== 2;
    if (full) {
      ctx.fillStyle = vGradient(ctx, top + 26, top + 86, [
        [0, '#ffd84a'],
        [1, '#c79a10'],
      ]);
      roundRect(ctx, dx + 12, top + 28, dock - 24, 58, 5);
      ctx.fill();
      ctx.fillStyle = '#26292c';
      ctx.fillRect(dx + 12, top + 52, dock - 24, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(dx + 16, top + 30, dock - 32, 1.8);
      ctx.strokeStyle = '#26292c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(dx + dock / 2, top + 28, 9, Math.PI, 0);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRect(ctx, dx + 12, top + 28, dock - 24, 58, 5);
      ctx.fill();
    }
    // Status light and the cable down to the floor.
    ctx.fillStyle = full ? '#46e08a' : '#e8b730';
    ellipse(ctx, dx + dock / 2, top + 100, 4, 4);
    ctx.fill();
    ctx.strokeStyle = '#1b1f22';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(dx + dock / 2, top + 104);
    ctx.bezierCurveTo(dx + dock / 2 + 12, top + 124, dx + dock / 2 - 12, top + 140, dx + dock / 2, bottom - 2);
    ctx.stroke();
  }
  // A cross brace and a header plate with a lightning bolt.
  ctx.fillStyle = vGradient(ctx, top - 22, top, [
    [0, css(TEAL, 0.15)],
    [1, css(TEAL, -0.35)],
  ]);
  roundRect(ctx, x0 - 4, top - 22, w + 8, 22, 4);
  ctx.fill();
  ctx.fillStyle = '#ffd84a';
  ctx.beginPath();
  ctx.moveTo(x0 + w / 2 + 4, top - 19);
  ctx.lineTo(x0 + w / 2 - 6, top - 9);
  ctx.lineTo(x0 + w / 2 - 1, top - 9);
  ctx.lineTo(x0 + w / 2 - 5, top - 2);
  ctx.lineTo(x0 + w / 2 + 6, top - 12);
  ctx.lineTo(x0 + w / 2 + 1, top - 12);
  ctx.closePath();
  ctx.fill();
  // Contact shadow on the floor.
  floorShadow(ctx, (x0 + x1) / 2, WALL_BOTTOM + 6, w * 0.55, 10, 0.4);
}

// The roll-up door half raised: slats above, the dark depth of the store room below with stacked parcels.
function paintRollUpDoor(ctx: Ctx): void {
  const { x0, x1, top } = DOOR;
  const w = x1 - x0;
  const bottom = WALL_BOTTOM - 4;
  // Frame.
  ctx.fillStyle = vGradient(ctx, top - 14, bottom, [
    [0, '#7b868c'],
    [1, '#3c464b'],
  ]);
  ctx.fillRect(x0 - 12, top - 14, w + 24, bottom - top + 14);
  // The opening: a dark store room lit from inside.
  ctx.fillStyle = vGradient(ctx, top, bottom, [
    [0, '#1a2227'],
    [1, '#3a2f22'],
  ]);
  ctx.fillRect(x0, top, w, bottom - top);
  ctx.fillStyle = radial(ctx, x0 + w / 2, bottom - 30, 4, w * 0.7, [
    [0, 'rgba(255,214,140,0.55)'],
    [1, 'rgba(255,214,140,0)'],
  ]);
  ctx.fillRect(x0, top, w, bottom - top);
  // Parcels stacked inside.
  const boxes: [number, number, number, number, string][] = [
    [x0 + 12, bottom - 44, 46, 44, '#c8923f'],
    [x0 + 62, bottom - 32, 38, 32, '#d9a653'],
    [x0 + 22, bottom - 78, 36, 34, '#b57f33'],
    [x0 + 108, bottom - 52, 52, 52, '#c8923f'],
    [x0 + 118, bottom - 90, 34, 38, '#e0b46a'],
  ];
  boxes.forEach(([bx, by, bw, bh, color]) => {
    ctx.fillStyle = vGradient(ctx, by, by + bh, [
      [0, css(parseInt(color.slice(1), 16), 0.15)],
      [1, css(parseInt(color.slice(1), 16), -0.25)],
    ]);
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(bx, by, bw, 1.6);
    ctx.fillStyle = 'rgba(255,240,210,0.7)';
    ctx.fillRect(bx + bw / 2 - 3, by, 6, bh);
  });
  // Slats of the raised part of the door: ribbed steel with a lit lower lip.
  const slatBottom = top + (bottom - top) * 0.42;
  for (let y = top; y < slatBottom; y += 9) {
    ctx.fillStyle = vGradient(ctx, y, y + 9, [
      [0, '#e1e7ea'],
      [0.5, '#aeb9be'],
      [1, '#6f7b81'],
    ]);
    ctx.fillRect(x0, y, w, 9);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x0, y + 8, w, 1.2);
  }
  ctx.fillStyle = '#2f383d';
  ctx.fillRect(x0, slatBottom, w, 5);
  ctx.fillStyle = vGradient(ctx, slatBottom - 4, slatBottom + 14, [
    [0, 'rgba(0,0,0,0.4)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(x0, slatBottom + 5, w, 14);
  // The roller box above and the guide rails.
  ctx.fillStyle = vGradient(ctx, top - 14, top + 4, [
    [0, '#a5b0b6'],
    [1, '#4b565c'],
  ]);
  ctx.fillRect(x0 - 12, top - 14, w + 24, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(x0 - 12, top - 14, w + 24, 1.6);
  ctx.fillStyle = '#e8b730';
  ctx.fillRect(x0 - 12, slatBottom - 2, 12, 6);
  ctx.fillRect(x1, slatBottom - 2, 12, 6);
  // Wall lamps either side of the door.
  [x0 - 34, x1 + 34].forEach((lx) => {
    ctx.fillStyle = '#2a3136';
    ctx.fillRect(lx - 2, top + 20, 4, 14);
    ctx.fillStyle = vGradient(ctx, top + 10, top + 24, [
      [0, '#fff6d6'],
      [1, '#d8b46a'],
    ]);
    roundRect(ctx, lx - 10, top + 8, 20, 14, [8, 8, 3, 3]);
    ctx.fill();
  });
}

// The dispatch board: a dark panel with a header, six slots for order cards and a lit rim.
function paintBoardFrame(ctx: Ctx): void {
  const { x, y, w, h } = BOARD;
  const left = x - w / 2;
  const top = y - h / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, left + 6, top + 8, w, h, 12);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, top, top + h, [
    [0, '#2b3a40'],
    [1, '#18232a'],
  ]);
  roundRect(ctx, left, top, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = vGradient(ctx, top, top + h, [
    [0, '#ffe08a'],
    [1, '#b8862a'],
  ]);
  ctx.lineWidth = 4;
  roundRect(ctx, left + 4, top + 4, w - 8, h - 8, 9);
  ctx.stroke();
  // Header strip.
  ctx.fillStyle = vGradient(ctx, top + 8, top + 36, [
    [0, css(RED, 0.2)],
    [1, css(RED, -0.35)],
  ]);
  roundRect(ctx, left + 10, top + 10, w - 20, 26, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(left + 14, top + 12, w - 28, 2);
  // Slots, each with a faint grid.
  BOARD_SLOTS.forEach((slot) => {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(ctx, slot.x - 29, slot.y - 22, 58, 46, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, slot.x - 29, slot.y - 22, 58, 46, 5);
    ctx.stroke();
  });
  // Pins in the corners.
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  [[left + 14, top + h - 14], [left + w - 14, top + h - 14]].forEach(([px, py]) => {
    ellipse(ctx, px, py, 2.6, 2.6);
    ctx.fill();
  });
}

// The pass-through counter where boxes arrive from the kitchen: stainless top and a stack of parcels.
function paintPassCounter(ctx: Ctx): void {
  const x0 = HUB.left;
  const y = WALL_BOTTOM + 8;
  // Counter top face (lit) and front face.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(x0, y + 74, 78, 8);
  ctx.fillStyle = vGradient(ctx, y, y + 24, [
    [0, '#f0f4f6'],
    [1, '#b9c3c8'],
  ]);
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x0 + 70, y);
  ctx.lineTo(x0 + 78, y + 22);
  ctx.lineTo(x0, y + 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, y + 22, y + 74, [
    [0, '#8e9aa0'],
    [1, '#4d595f'],
  ]);
  ctx.fillRect(x0, y + 22, 78, 52);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(x0, y + 22, 78, 1.6);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x0 + 8, y + 32, 62, 34);
  // Parcels on top.
  [[x0 + 10, y - 22, 34, 24, '#d9a653'], [x0 + 34, y - 36, 28, 30, '#c8923f']].forEach(([bx, by, bw, bh, color]) => {
    const c = parseInt((color as string).slice(1), 16);
    ctx.fillStyle = vGradient(ctx, by as number, (by as number) + (bh as number), [
      [0, css(c, 0.2)],
      [1, css(c, -0.25)],
    ]);
    ctx.fillRect(bx as number, by as number, bw as number, bh as number);
    ctx.fillStyle = 'rgba(255,240,210,0.7)';
    ctx.fillRect((bx as number) + (bw as number) / 2 - 2, by as number, 4, bh as number);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(bx as number, by as number, bw as number, 1.6);
  });
}

// The hub's far (right) outer wall: a cut section like the restaurant's piers.
function paintFarPier(ctx: Ctx, theme: CityTheme): void {
  const x0 = HUB.plotRight - PIER;
  const top = WALL_TOP - 24;
  const bottom = FRONT.capTop;
  const random = seeded(theme.wall + 91);
  ctx.fillStyle = hGradient(ctx, x0, x0 + PIER, [
    [0, '#8d887e'],
    [1, '#6a655c'],
  ]);
  ctx.fillRect(x0, top, PIER, bottom - top);
  for (let i = 0; i < 520; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(30,20,10,0.14)';
    ctx.fillRect(x0 + random() * PIER, top + random() * (bottom - top), 2.2, 1.4);
  }
  ctx.fillStyle = 'rgba(30,25,20,0.35)';
  for (let y = top + 30; y < bottom; y += 44) {
    ellipse(ctx, x0 + 9, y, 1.6, 1.6);
    ctx.fill();
    ellipse(ctx, x0 + PIER - 9, y, 1.6, 1.6);
    ctx.fill();
  }
  // The floor slab runs through the section; the plaster skin on the outside.
  ctx.fillStyle = vGradient(ctx, FRONT.floorEnd - 40, FRONT.floorEnd - 2, [
    [0, '#cfc9bc'],
    [0.25, '#a9a396'],
    [1, '#6c675e'],
  ]);
  ctx.fillRect(x0, FRONT.floorEnd - 40, PIER, 38);
  ctx.fillStyle = css(theme.wall, 0.1);
  ctx.fillRect(x0 + PIER - 10, top, 10, bottom - top);
  ctx.fillStyle = hGradient(ctx, x0 - 26, x0 + 4, [
    [0, 'rgba(10,5,0,0)'],
    [1, 'rgba(10,5,0,0.4)'],
  ]);
  ctx.fillRect(x0 - 26, top, 30, bottom - top);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(x0 + 1, top, 1.5, bottom - top);
}

// The wall's coping, lit on top with a front lip, with air conditioners standing on it.
function paintCoping(ctx: Ctx, theme: CityTheme): void {
  const left = HUB.left - PIER;
  const right = HUB.plotRight;
  const top = WALL_TOP - 24;
  ctx.fillStyle = vGradient(ctx, top, top + 14, [
    [0, '#f6f1e8'],
    [1, '#cfc8ba'],
  ]);
  ctx.fillRect(left, top, right - left, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(left, top, right - left, 1.6);
  ctx.fillStyle = vGradient(ctx, top + 14, top + 24, [
    [0, css(theme.wall, -0.1)],
    [1, css(theme.wall, -0.35)],
  ]);
  ctx.fillRect(left, top + 14, right - left, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(left, top + 24, right - left, 3);
}

// --- The front wall ----------------------------------------------------------------------------

export function hubFrontTexture(scene: Scene, street: StreetTheme): string {
  return paintTexture(scene, `hub-front-${street.facadeColor.toString(16)}-${street.trim.toString(16)}`, ROOM_WIDTH, FRONT_HEIGHT, (ctx) => {
    ctx.translate(-FRONT_ORIGIN.x, -FRONT_ORIGIN.y);
    paintFrontWall(ctx, street);
  });
}

function paintFrontWall(ctx: Ctx, street: StreetTheme): void {
  const left = HUB.left - PIER;
  const right = HUB.plotRight;
  const doorLeft = HUB.doorX - HUB.doorWidth / 2;
  const doorRight = HUB.doorX + HUB.doorWidth / 2;
  const capTop = FRONT.capTop;
  const faceTop = FRONT.faceTop;
  const faceBottom = FRONT.faceBottom;
  const random = seeded(street.facadeColor + 13);
  const segment = (x0: number, x1: number) => {
    // Coping: the top face of the cut wall, then the front face of a modern rendered wall.
    ctx.fillStyle = vGradient(ctx, capTop, faceTop - 8, [
      [0, css(street.trim, 0.1)],
      [1, css(street.trim, -0.12)],
    ]);
    ctx.fillRect(x0, capTop, x1 - x0, faceTop - 8 - capTop);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(x0, capTop, x1 - x0, 1.6);
    ctx.fillStyle = vGradient(ctx, faceTop - 8, faceTop + 4, [
      [0, css(street.trim, -0.25)],
      [1, css(street.trim, -0.4)],
    ]);
    ctx.fillRect(x0, faceTop - 8, x1 - x0, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(x0, faceTop - 8, x1 - x0, 1.6);
    // Face: dark graphite panels with a teal band, so the hub looks like a different, modern building.
    ctx.fillStyle = vGradient(ctx, faceTop + 4, faceBottom, [
      [0, '#46535a'],
      [1, '#2b353b'],
    ]);
    ctx.fillRect(x0, faceTop + 4, x1 - x0, faceBottom - faceTop - 4);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x0 + random() * (x1 - x0), faceTop + 6 + random() * (faceBottom - faceTop - 12), 2.4, 1.4);
    }
    ctx.fillStyle = css(TEAL, 0.05);
    ctx.fillRect(x0, faceTop + 14, x1 - x0, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x0, faceTop + 14, x1 - x0, 1.2);
    // Plinth.
    ctx.fillStyle = vGradient(ctx, faceBottom - 20, faceBottom, [
      [0, css(street.trim, -0.4)],
      [1, css(street.trim, -0.6)],
    ]);
    ctx.fillRect(x0, faceBottom - 20, x1 - x0, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x0, faceBottom - 20, x1 - x0, 1.4);
    // Panel joints.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    for (let x = x0 + 70 - ((x0 + 70) % 140); x < x1; x += 140) if (x > x0 + 4) ctx.fillRect(x, faceTop + 4, 2, faceBottom - faceTop - 24);
  };
  segment(left, doorLeft - 6);
  segment(doorRight + 6, right);
  // Jambs.
  [doorLeft - 6, doorRight].forEach((x, i) => {
    ctx.fillStyle = hGradient(ctx, x, x + 6, i === 0 ? [[0, 'rgba(255,255,255,0.4)'], [1, 'rgba(0,0,0,0.3)']] : [[0, 'rgba(0,0,0,0.3)'], [1, 'rgba(255,255,255,0.2)']]);
    ctx.fillRect(x, capTop - 6, 6, faceBottom - capTop + 4);
  });
  // The brand plate left of the opening: a red board with cream letters.
  paintBrandPlate(ctx, PLATE.x, PLATE.y, PLATE.w, PLATE.h);
  // Delivery pictograms on the right segment: a scooter and a parcel in a teal roundel.
  [doorRight + 52, doorRight + 130].forEach((cx, i) => {
    const cy = faceTop + 46;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ellipse(ctx, cx + 2, cy + 3, 24, 24);
    ctx.fill();
    ctx.fillStyle = radial(ctx, cx, cy, 1, 26, [
      [0, css(TEAL, 0.45)],
      [1, css(TEAL, -0.2)],
    ], cx - 8, cy - 10);
    ellipse(ctx, cx, cy, 24, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ellipse(ctx, cx, cy, 24, 24);
    ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    if (i === 0) {
      ellipse(ctx, cx - 10, cy + 8, 5, 5);
      ctx.fill();
      ellipse(ctx, cx + 10, cy + 8, 5, 5);
      ctx.fill();
      ctx.fillRect(cx - 10, cy - 2, 22, 5);
      ctx.fillRect(cx + 8, cy - 12, 3, 14);
      ctx.fillRect(cx - 14, cy - 12, 10, 10);
    } else {
      ctx.fillRect(cx - 12, cy - 10, 24, 20);
      ctx.fillStyle = css(TEAL, -0.2);
      ctx.fillRect(cx - 2, cy - 10, 4, 20);
      ctx.fillRect(cx - 12, cy - 2, 24, 3);
    }
  });
}

function paintBrandPlate(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x + 3, y + 5, w, h, 8);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, y, y + h, [
    [0, css(RED, 0.25)],
    [1, css(RED, -0.35)],
  ]);
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = css(0xffe08a, 0);
  ctx.lineWidth = 2.4;
  roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(x + 8, y + 6, w - 16, 1.6);
  // The letters come from hubPlateTexture, which carries the restaurant's name.
}

// The brand plate by the hub's door: the restaurant's name over EXPRESS, painted on a transparent texture
// (origin: the plate's top left corner) that lies over the front wall's plate.
export const PLATE = {
  x: HUB.left - PIER + 22,
  y: FRONT.faceTop + 24,
  w: HUB.doorX - HUB.doorWidth / 2 - (HUB.left - PIER) - 52,
  h: 46,
} as const;

export function hubPlateTexture(scene: Scene, name: string | null): string {
  return paintTexture(scene, nameKey('hub-plate', name), PLATE.w, PLATE.h, (ctx) => {
    const { w, h } = PLATE;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    paintHubName(ctx, name, w / 2, h * 0.37, w - 28, 20, 17, 10, (line, x, y) => {
      ctx.fillStyle = '#fff3d6';
      ctx.fillText(line, x, y);
    });
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 14px "Fredoka", sans-serif';
    ctx.fillText('EXPRESS', w / 2, h * 0.7);
  });
}

// The restaurant's name on one line, shrunk to fit and squeezed as a last resort.
function paintHubName(
  ctx: Ctx,
  name: string | null,
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number,
  maxSize: number,
  minSize: number,
  paint: (line: string, x: number, y: number, size: number) => void,
): void {
  const layout = fitName(ctx, signText(name), { weight: 'bold', maxSize, minSize, maxWidth, maxHeight, maxLines: 1 });
  drawLines(ctx, layout, 'bold', x, y, maxWidth, paint);
}

// --- Roof sign ---------------------------------------------------------------------------------

// A sign on the roof: two legs and a red board with a scooter. Origin: bottom centre (the coping line).
// `lit` paints the neon outline in glowing colours (used by the night overlay).
// Both textures share one canvas with room for the glow around the board.
export const ROOF_SIGN_TEXTURE = { w: ROOF_SIGN.w + 240, h: ROOF_SIGN.h + 170, ox: (ROOF_SIGN.w + 240) / 2, oy: ROOF_SIGN.h + 150 } as const;

export function hubRoofSignTexture(scene: Scene, lit: boolean, name: string | null): string {
  const w = ROOF_SIGN.w;
  const h = ROOF_SIGN.h;
  return paintTexture(scene, nameKey(`hub-roof-sign-${lit ? 'lit' : 'day'}`, name), ROOF_SIGN_TEXTURE.w, ROOF_SIGN_TEXTURE.h, (ctx) => {
    ctx.translate(ROOF_SIGN_TEXTURE.ox, ROOF_SIGN_TEXTURE.oy);
    if (lit) {
      paintNeon(ctx, w, h, name);
      return;
    }
    // Legs.
    [-w * 0.32, w * 0.32].forEach((lx) => {
      ctx.fillStyle = hGradient(ctx, lx - 6, lx + 6, [
        [0, '#8a949a'],
        [1, '#4a545a'],
      ]);
      ctx.fillRect(lx - 6, -16, 12, 16);
    });
    // Board.
    const top = -h + 2;
    const bottom = -14;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, -w / 2 + 5, top + 7, w, bottom - top, 12);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, top, bottom, [
      [0, css(RED, 0.3)],
      [0.5, css(RED, 0)],
      [1, css(RED, -0.4)],
    ]);
    roundRect(ctx, -w / 2, top, w, bottom - top, 12);
    ctx.fill();
    ctx.strokeStyle = css(0xffe08a, 0);
    ctx.lineWidth = 3.4;
    roundRect(ctx, -w / 2 + 8, top + 8, w - 16, bottom - top - 16, 8);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, -w / 2 + 14, top + 10, w - 28, 12, 6);
    ctx.fill();
    // Letters and a scooter pictogram.
    ctx.fillStyle = '#fff3d6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    paintHubName(ctx, name, 30, top + 26, 188, 34, 32, 14, (line, x, y) => ctx.fillText(line, x, y));
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 20px "Fredoka", sans-serif';
    ctx.fillText('EXPRESS', 30, top + 52);
    ctx.fillStyle = '#fff3d6';
    const sx = -w / 2 + 44;
    const sy = top + 40;
    ellipse(ctx, sx - 15, sy + 12, 6, 6);
    ctx.fill();
    ellipse(ctx, sx + 14, sy + 12, 6, 6);
    ctx.fill();
    ctx.fillRect(sx - 15, sy, 30, 6);
    ctx.fillRect(sx + 10, sy - 18, 4, 20);
    ctx.fillRect(sx - 8, sy - 14, 12, 10);
  });
}

// --- The ramp ----------------------------------------------------------------------------------

// A concrete ramp from the hub's opening across the pavement to the road, with a dropped curb and
// tactile warning strips. Origin: RAMP_ORIGIN.
export function hubRampTexture(scene: Scene, street: StreetTheme): string {
  return paintTexture(scene, `hub-ramp-${street.pavingA.toString(16)}`, RAMP_SIZE.w, RAMP_SIZE.h, (ctx) => {
    const w = RAMP_SIZE.w;
    const h = RAMP_SIZE.h;
    const cx = w / 2;
    const curbY = STREET.curb - RAMP_ORIGIN.y;
    // The paved path: a little wider at the curb, in perspective.
    ctx.fillStyle = vGradient(ctx, 0, curbY, [
      [0, '#9aa3a8'],
      [1, '#c3c9cc'],
    ]);
    ctx.beginPath();
    ctx.moveTo(cx - 150, 0);
    ctx.lineTo(cx + 150, 0);
    ctx.lineTo(cx + 190, curbY + 20);
    ctx.lineTo(cx - 190, curbY + 20);
    ctx.closePath();
    ctx.fill();
    // Expansion joints running to the road.
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 1.6;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 40, 0);
      ctx.lineTo(cx + i * 50, curbY + 20);
      ctx.stroke();
    }
    for (let y = 30; y < curbY; y += 36) {
      const spread = 150 + (40 * y) / curbY;
      ctx.beginPath();
      ctx.moveTo(cx - spread, y);
      ctx.lineTo(cx + spread, y);
      ctx.stroke();
    }
    // Edges lit on the left and shaded on the right.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 150, 0);
    ctx.lineTo(cx - 190, curbY + 20);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.moveTo(cx + 150, 0);
    ctx.lineTo(cx + 190, curbY + 20);
    ctx.stroke();
    // Tactile strip with studs near the curb.
    ctx.fillStyle = '#e8b730';
    ctx.fillRect(cx - 184, curbY - 28, 368, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = cx - 178; x < cx + 180; x += 12) {
      ellipse(ctx, x, curbY - 20, 2.4, 2.4);
      ctx.fill();
    }
    // The dropped curb: the curb face is sloped away over the ramp.
    ctx.fillStyle = vGradient(ctx, curbY + 4, curbY + 26, [
      [0, '#b9c1c5'],
      [1, '#7e888d'],
    ]);
    ctx.fillRect(cx - 190, curbY + 4, 380, 22);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(cx - 190, curbY + 24, 380, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(cx - 190, curbY + 4, 380, 1.6);
    void h;
  });
}

// --- The dispatch board's order cards ----------------------------------------------------------------

// A paper order card: pinned to the board, with a coloured edge and a scribbled line. kind 0..2 are
// the ordinary orders, 'catering' is the big golden one.
export function orderCardTexture(scene: Scene, kind: number): string {
  const colors = [0xfff3d6, 0xd7f0e6, 0xffe0d6];
  return paintTexture(scene, `hub-card-${kind}`, 62, 50, (ctx) => {
    const color = colors[kind % colors.length];
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, 5, 6, 54, 42, 4);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 2, 44, [
      [0, css(color, 0.2)],
      [1, css(color, -0.12)],
    ]);
    roundRect(ctx, 3, 2, 54, 42, 4);
    ctx.fill();
    ctx.fillStyle = css(kind % 2 === 0 ? RED : TEAL);
    ctx.fillRect(3, 2, 54, 7);
    ctx.fillStyle = 'rgba(60,40,20,0.45)';
    [16, 24, 32].forEach((y, i) => ctx.fillRect(9, y, 38 - i * 6, 2.4));
    ctx.fillStyle = '#d63a50';
    ellipse(ctx, 30, 3, 3.6, 3.6);
    ctx.fill();
  });
}

// The catering order: a bigger golden ticket with a flame-orange header and a scooter convoy mark. The
// flavour name is added on top as text.
export function cateringCardTexture(scene: Scene): string {
  return paintTexture(scene, 'hub-catering-card', 190, 112, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, 10, 14, 172, 92, 12);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 4, 100, [
      [0, '#fff6c8'],
      [1, '#ffd45a'],
    ]);
    roundRect(ctx, 6, 4, 172, 92, 12);
    ctx.fill();
    ctx.strokeStyle = vGradient(ctx, 4, 100, [
      [0, '#ffffff'],
      [1, '#e8a31e'],
    ]);
    ctx.lineWidth = 4;
    roundRect(ctx, 10, 8, 164, 84, 9);
    ctx.stroke();
    ctx.fillStyle = vGradient(ctx, 8, 36, [
      [0, '#ff7a59'],
      [1, '#d8452b'],
    ]);
    roundRect(ctx, 12, 10, 160, 26, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(16, 12, 152, 2);
    // A convoy of three little scooters along the bottom.
    ctx.fillStyle = '#a8680c';
    [0, 1, 2].forEach((i) => {
      const x = 52 + i * 38;
      ellipse(ctx, x - 7, 82, 4, 4);
      ctx.fill();
      ellipse(ctx, x + 7, 82, 4, 4);
      ctx.fill();
      ctx.fillRect(x - 8, 74, 17, 5);
      ctx.fillRect(x + 6, 66, 2.4, 12);
    });
    // Pin.
    ctx.fillStyle = '#d63a50';
    ellipse(ctx, 92, 6, 5, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ellipse(ctx, 90.5, 4.5, 1.6, 1.6);
    ctx.fill();
  });
}

// A round bubble with a parcel, floating over the hub while a catering order waits (and at the screen's
// edge when the hub is out of view). Origin: the bottom tip.
export function cateringBubbleTexture(scene: Scene): string {
  return paintTexture(scene, 'hub-catering-bubble', 96, 112, (ctx) => {
    ctx.translate(48, 48);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ellipse(ctx, 3, 6, 42, 42);
    ctx.fill();
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath();
    ctx.moveTo(-10, 38);
    ctx.lineTo(0, 62);
    ctx.lineTo(10, 38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = radial(ctx, 0, 0, 2, 44, [
      [0, '#ffffff'],
      [0.6, '#ffe48a'],
      [1, '#f2b320'],
    ], -10, -14);
    ellipse(ctx, 0, 0, 42, 42);
    ctx.fill();
    ctx.strokeStyle = '#b8862a';
    ctx.lineWidth = 3.4;
    ellipse(ctx, 0, 0, 42, 42);
    ctx.stroke();
    // A parcel with a ribbon.
    ctx.fillStyle = vGradient(ctx, -20, 18, [
      [0, '#e0a458'],
      [1, '#a8702c'],
    ]);
    roundRect(ctx, -22, -18, 44, 36, 5);
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(-4, -18, 8, 36);
    ctx.fillRect(-22, -4, 44, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(-20, -18, 40, 2);
    // A bow.
    ctx.fillStyle = '#c0392b';
    ellipse(ctx, -7, -22, 7, 4.6);
    ctx.fill();
    ellipse(ctx, 7, -22, 7, 4.6);
    ctx.fill();
  });
}

// A soft pool of warm light on the floor (additive).
export function hubLightTexture(scene: Scene): string {
  return paintTexture(scene, 'hub-light', 300, 160, (ctx) => {
    ctx.save();
    ctx.translate(150, 80);
    ctx.scale(1, 0.5);
    ctx.fillStyle = radial(ctx, 0, 0, 0, 150, [
      [0, 'rgba(255,226,160,0.75)'],
      [0.5, 'rgba(255,210,130,0.28)'],
      [1, 'rgba(255,200,110,0)'],
    ]);
    ctx.fillRect(-150, -150, 300, 300);
    ctx.restore();
  });
}

// The opening's threshold: concrete from the floor's edge to the step down to the apron, between the jambs.
// It belongs to the room's texture so scooters ride in front of it.
function paintApron(ctx: Ctx, theme: CityTheme): void {
  void theme;
  const doorLeft = HUB.doorX - HUB.doorWidth / 2;
  const doorRight = HUB.doorX + HUB.doorWidth / 2;
  const top = FRONT.floorEnd - 8;
  const faceBottom = FRONT.faceBottom;
  ctx.fillStyle = vGradient(ctx, top, faceBottom - 8, [
    [0, '#8a949a'],
    [1, '#b9c1c5'],
  ]);
  ctx.fillRect(doorLeft - 6, top, doorRight - doorLeft + 12, faceBottom - 8 - top);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = doorLeft + 40; x < doorRight; x += 40) ctx.fillRect(x, top, 1.6, faceBottom - 8 - top);
  ctx.fillStyle = vGradient(ctx, faceBottom - 10, faceBottom + 4, [
    [0, '#9aa4a9'],
    [1, '#5f696f'],
  ]);
  ctx.fillRect(doorLeft - 6, faceBottom - 10, doorRight - doorLeft + 12, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(doorLeft - 6, faceBottom - 11, doorRight - doorLeft + 12, 2);
}

// The hub's roof behind the coping: a tar-paper deck with seams, solar panels on racks, air conditioners, a vent
// stack and an antenna mast, closed in the back by a low parapet (the sign stands on it, see ROOF_SIGN).
function paintRoof(ctx: Ctx, theme: CityTheme): void {
  const left = HUB.left - PIER;
  const right = HUB.plotRight;
  const coping = WALL_TOP - 24;
  const random = seeded(theme.wall + 515);
  // The back parapet: lit coping and a shaded face.
  ctx.fillStyle = vGradient(ctx, HUB_ROOF.back, HUB_ROOF.back + 8, [
    [0, '#f1ece0'],
    [1, '#cfc8ba'],
  ]);
  ctx.fillRect(left, HUB_ROOF.back, right - left, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(left, HUB_ROOF.back, right - left, 1.6);
  ctx.fillStyle = vGradient(ctx, HUB_ROOF.back + 8, HUB_ROOF.deckTop, [
    [0, css(theme.wall, -0.1)],
    [1, css(theme.wall, -0.32)],
  ]);
  ctx.fillRect(left, HUB_ROOF.back + 8, right - left, HUB_ROOF.deckTop - HUB_ROOF.back - 8);
  for (let x = left + 40; x < right; x += 130) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, HUB_ROOF.back + 8, 2, HUB_ROOF.deckTop - HUB_ROOF.back - 8);
  }
  // The deck.
  ctx.fillStyle = vGradient(ctx, HUB_ROOF.deckTop, coping, [
    [0, '#5c5a56'],
    [1, '#807d76'],
  ]);
  ctx.fillRect(left, HUB_ROOF.deckTop, right - left, coping - HUB_ROOF.deckTop);
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.1)';
    ctx.fillRect(left + random() * (right - left), HUB_ROOF.deckTop + random() * (coping - HUB_ROOF.deckTop), 2.4, 1.4);
  }
  ctx.strokeStyle = 'rgba(25,24,22,0.35)';
  ctx.lineWidth = 1.6;
  for (let x = left + 50; x < right; x += 130) {
    ctx.beginPath();
    ctx.moveTo(x, HUB_ROOF.deckTop);
    ctx.lineTo(x + (x - 1440) * 0.05, coping);
    ctx.stroke();
  }
  ctx.fillStyle = vGradient(ctx, HUB_ROOF.deckTop, HUB_ROOF.deckTop + 14, [
    [0, 'rgba(0,0,0,0.35)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(left, HUB_ROOF.deckTop, right - left, 14);
  // Solar panels in two rows on tilted racks: a blue cell grid in a silver frame.
  const panel = (px: number, py: number) => {
    const w = 62;
    const h = 22;
    floorShadow(ctx, px + w / 2 + 4, py + h + 5, w * 0.62, 4, 0.35);
    ctx.fillStyle = '#6d777d';
    ctx.fillRect(px + 8, py + h - 2, 3, 8);
    ctx.fillRect(px + w - 11, py + h - 2, 3, 8);
    ctx.fillStyle = vGradient(ctx, py, py + h, [
      [0, '#9ab6d0'],
      [0.35, '#35597d'],
      [1, '#1d3550'],
    ]);
    ctx.beginPath();
    ctx.moveTo(px + 6, py);
    ctx.lineTo(px + w - 6, py);
    ctx.lineTo(px + w, py + h);
    ctx.lineTo(px, py + h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(205,220,235,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 6 + (i / 6) * (w - 12), py);
      ctx.lineTo(px + (i / 6) * w, py + h);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(px + 3, py + h / 2);
    ctx.lineTo(px + w - 3, py + h / 2);
    ctx.stroke();
    ctx.strokeStyle = '#d6dde2';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + 6, py);
    ctx.lineTo(px + w - 6, py);
    ctx.lineTo(px + w, py + h);
    ctx.lineTo(px, py + h);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(px + 8, py + 1.5, 20, 4);
  };
  for (let i = 0; i < 3; i++) {
    panel(1140 + i * 70, 232);
    panel(1140 + i * 70, 258);
  }
  // Air conditioners and a vent stack.
  [[1690, 1]].forEach(([ax, s]) => {
    const w = 52 * s;
    const h = 34 * s;
    const base = 270;
    floorShadow(ctx, ax + w / 2, base + 2, w * 0.7, 4, 0.3);
    ctx.fillStyle = vGradient(ctx, base - h, base, [
      [0, '#e8ecee'],
      [1, '#98a2a8'],
    ]);
    ctx.fillRect(ax, base - h, w, h);
    ctx.fillStyle = '#3a4147';
    ellipse(ctx, ax + w / 2, base - h / 2, h * 0.36, h * 0.36);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(ax, base - h, w, 1.6);
  });
  ctx.fillStyle = vGradient(ctx, 226, 268, [[0, '#c9d0d4'], [1, '#7f898f']]);
  ctx.fillRect(1736, 230, 9, 38);
  ctx.fillStyle = '#4a545a';
  ctx.fillRect(1732, 226, 17, 6);
  // An antenna mast with a small dish.
  ctx.strokeStyle = '#4a545a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(1664, 268);
  ctx.lineTo(1664, 190);
  ctx.moveTo(1652, 214);
  ctx.lineTo(1676, 214);
  ctx.moveTo(1655, 202);
  ctx.lineTo(1673, 202);
  ctx.stroke();
  ctx.fillStyle = '#e4e8ea';
  ctx.beginPath();
  ctx.ellipse(1684, 230, 7, 10, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff3b30';
  ellipse(ctx, 1664, 188, 2.6, 2.6);
  ctx.fill();
}

// The sign at night, painted for additive blending: a red halo around the board, a pool of light spilling onto the
// roof below it and bright neon tubes (a hot white core inside a coloured glow) for the frame, the letters and the
// scooter.
function paintNeon(ctx: Ctx, w: number, h: number, name: string | null): void {
  const top = -h + 2;
  const bottom = -14;
  const cy = (top + bottom) / 2;
  // Halo in the air around the board.
  ctx.save();
  ctx.translate(0, cy);
  ctx.scale(1, 0.55);
  ctx.fillStyle = radial(ctx, 0, 0, 10, w * 0.78, [
    [0, 'rgba(255,70,55,0.7)'],
    [0.45, 'rgba(255,60,50,0.28)'],
    [1, 'rgba(255,60,50,0)'],
  ]);
  ctx.fillRect(-w, -w, w * 2, w * 2);
  ctx.restore();
  // The board itself glows through its red.
  ctx.fillStyle = 'rgba(255,50,40,0.3)';
  roundRect(ctx, -w / 2, top, w, bottom - top, 12);
  ctx.fill();
  // Light spilling onto the roof deck in front of and under the sign.
  ctx.save();
  ctx.translate(0, 14);
  ctx.scale(1, 0.2);
  ctx.fillStyle = radial(ctx, 0, 0, 10, w * 0.7, [
    [0, 'rgba(255,110,90,0.75)'],
    [0.5, 'rgba(255,80,60,0.3)'],
    [1, 'rgba(255,80,60,0)'],
  ]);
  ctx.fillRect(-w, -w, w * 2, w * 2);
  ctx.restore();
  // A tube: wide soft glow, a coloured tube and a hot core.
  const tube = (draw: () => void, width: number) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#ff3b2f';
    ctx.shadowBlur = 26;
    ctx.strokeStyle = 'rgba(255,60,45,0.55)';
    ctx.lineWidth = width + 8;
    draw();
    ctx.stroke();
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#ff5a48';
    ctx.lineWidth = width + 2;
    draw();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff4ee';
    ctx.lineWidth = Math.max(1.6, width - 2);
    draw();
    ctx.stroke();
  };
  tube(() => {
    roundRect(ctx, -w / 2 + 8, top + 8, w - 16, bottom - top - 16, 8);
  }, 3.4);
  // Letters: stroked outlines of the glyphs, as bent tubes.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = (value: string, x: number, y: number, size: number, color: string) => {
    ctx.font = `bold ${size}px "Fredoka", sans-serif`;
    ctx.lineJoin = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur = 28;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
    ctx.fillText(value, x, y);
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#fff6ee';
    ctx.fillText(value, x, y);
    ctx.shadowBlur = 0;
  };
  {
    const maxWidth = 188;
    const layout = fitName(ctx, signText(name), { weight: 'bold', maxSize: 32, minSize: 14, maxWidth, maxHeight: 34, maxLines: 1 });
    drawLines(ctx, layout, 'bold', 30, top + 26, maxWidth, (line, x, y, size) => text(line, x, y, size, '#ff4a3a'));
  }
  text('EXPRESS', 30, top + 52, 20, '#ffc24a');
  // The scooter pictogram as tubes.
  const sx = -w / 2 + 44;
  const sy = top + 40;
  tube(() => {
    ctx.beginPath();
    ctx.moveTo(sx - 15, sy + 2);
    ctx.lineTo(sx + 12, sy + 2);
    ctx.lineTo(sx + 12, sy - 18);
    ctx.moveTo(sx - 8, sy - 12);
    ctx.lineTo(sx + 2, sy - 12);
    ctx.moveTo(sx - 14, sy + 8);
    ctx.arc(sx - 15, sy + 12, 5, 0, Math.PI * 2);
    ctx.moveTo(sx + 20, sy + 12);
    ctx.arc(sx + 14, sy + 12, 5, 0, Math.PI * 2);
  }, 2.6);
}

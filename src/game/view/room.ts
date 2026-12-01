import Phaser from 'phaser';
import { GAME_WIDTH, PALETTE } from '../config';
import { CASHIER_DESK, DISHPIT, DOOR_WIDTH, DOOR_X, FRONT, KITCHEN, POSTER, ROOM, SEAT_OFFSET_X, STOVES, TABLES, depthScale } from './layout';
import {
  type Ctx,
  ART_RES,
  addArt,
  bevelPanel,
  css,
  ellipse,
  floorShadow,
  hairlines,
  hGradient,
  paintTexture,
  radial,
  rgba,
  roundRect,
  seeded,
  vGradient,
} from './paint';
import { ROOM_MARGIN } from './RoomCamera';
import type { CityTheme } from './themes';

export interface RoomArt {
  // One per seat, in seat order: table index * 2, left chair first.
  chairs: Phaser.GameObjects.Image[];
  tables: Phaser.GameObjects.Image[];
}

// The painted background reaches past the room so zooming out shows more wall and floor.
// Dining chairs are shown a little bigger than painted, so the seat is at a seated guest's hips.
const CHAIR_SCALE = 1.3;
const BG_TOP = ROOM.top - ROOM_MARGIN;
const BG_BOTTOM = ROOM.bottom + ROOM_MARGIN;
const TILE = 45;
const TILE_TOP = ROOM.wallBottom - 150;
const BASEBOARD = 16;
const WINDOW = { left: 40, right: 230, top: 222, bottom: 306 } as const;
const SCONCES = [268, 542];
const WARM_LIGHT = 0xffd99a;
// The side walls: narrow strips at both edges of the frame. Their floor lines run toward VANISH,
// so the strip is SIDE_WIDTH wide at the back wall and shrinks to nothing as the line leaves the frame.
const SIDE_WIDTH = 92;
// Warm light from the ceiling falls in pools over each column of tables (the lamps themselves
// are above the frame).
const PENDANTS = [{ x: 440 }, { x: 660 }, { x: 880 }];

// The room is painted once per city: a background texture behind everyone, and furniture as
// separate images whose depth is their floor position, so people walk in front of or behind them.
export function drawRoom(scene: Phaser.Scene, theme: CityTheme): RoomArt {
  const key = themeKey(theme);
  addArt(scene, 0, BG_TOP, paintTexture(scene, `${key}-bg`, GAME_WIDTH, BG_BOTTOM - BG_TOP, (ctx) => paintBackground(ctx, theme)), 0, 0).setDepth(
    -1000,
  );
  // The landmark is vector art drawn by the theme; glass shine goes on top of it.
  const landmark = scene.add.graphics().setDepth(-999);
  landmark.fillStyle(theme.sky, 1);
  theme.landmark(landmark, POSTER.x, POSTER.y);
  addArt(scene, POSTER.x, POSTER.y, paintTexture(scene, 'poster-glass', POSTER.width, POSTER.height, paintGlass), POSTER.width / 2, POSTER.height / 2).setDepth(
    -998,
  );

  const kitchen = paintTexture(scene, 'kitchen-counter', KITCHEN.right - KITCHEN.left + 24, 104, paintKitchenCounter);
  addArt(scene, KITCHEN.left - 12, KITCHEN.counterY - 80, kitchen, 0, 0).setDepth(KITCHEN.counterY);
  const dishpit = paintTexture(scene, 'dishpit-counter', DISHPIT.right - DISHPIT.left + 12, 102, paintDishpitCounter);
  addArt(scene, DISHPIT.left - 6, DISHPIT.counterY - 94, dishpit, 0, 0).setDepth(DISHPIT.counterY);
  const desk = paintTexture(scene, `${key}-desk`, 200, 124, (ctx) => paintCashierDesk(ctx, theme));
  addArt(scene, CASHIER_DESK.x, CASHIER_DESK.y, desk, 100, 64).setDepth(CASHIER_DESK.y + 40);

  const chairKey = paintTexture(scene, 'chair', 64, 92, paintChair);
  const art: RoomArt = { chairs: [], tables: [] };
  TABLES.forEach((t) => {
    // Chairs sit behind the table top; the table itself is above seated customers' legs.
    const scale = depthScale(t.y) / ART_RES;
    // Chairs face the table: the left one looks right, the right one is the same picture flipped.
    [-1, 1].forEach((side) =>
      art.chairs.push(addArt(scene, t.x + side * SEAT_OFFSET_X, t.y, chairKey, 32, 80).setDepth(t.y - 30).setScale(scale * CHAIR_SCALE).setFlipX(side > 0)),
    );
    art.tables.push(addArt(scene, t.x, t.y, tableTexture(scene, theme, t.y, false), TABLE_ART.ox, TABLE_ART.oy).setDepth(t.y + 1).setScale(scale));
  });
  return art;
}

// One table texture per row: farther rows are flatter. The fancy look (section tier 1) paints
// its own pieces over the same top.
export function tableTexture(scene: Phaser.Scene, theme: CityTheme, y: number, fancy: boolean, decorate?: (ctx: Ctx) => void): string {
  const tilt = tableTilt(y);
  const key = `${themeKey(theme)}-table-${fancy ? 'fancy-' : ''}${Math.round(tilt * 100)}`;
  return paintTexture(scene, key, TABLE_ART.w, TABLE_ART.h, (ctx) => {
    paintTable(ctx, fancy ? { ...theme, accent: 0xd4a437 } : theme, tilt);
    decorate?.(ctx);
  });
}

function themeKey(theme: CityTheme): string {
  return `room-${theme.wall.toString(16)}-${theme.floor.toString(16)}-${theme.accent.toString(16)}-${theme.tileA.toString(16)}`;
}

// --- Background ------------------------------------------------------------------------

function paintBackground(ctx: Ctx, theme: CityTheme): void {
  ctx.translate(0, -BG_TOP);
  paintWall(ctx, theme);
  paintWindow(ctx, theme);
  paintPosterFrame(ctx, theme);
  paintKitchenBack(ctx);
  paintFaucet(ctx);
  SCONCES.forEach((x) => paintSconce(ctx, x, POSTER.y - 6));
  paintFloor(ctx, theme);
  paintSideWalls(ctx, theme);
  paintDoor(ctx);
  paintFurnitureShadows(ctx);
  paintAtmosphere(ctx);
  PENDANTS.forEach((lamp) => paintLightPool(ctx, lamp));
}

function paintWall(ctx: Ctx, theme: CityTheme): void {
  const span = ROOM.wallBottom - BG_TOP;
  const at = (y: number) => (y - BG_TOP) / span;
  ctx.fillStyle = vGradient(ctx, BG_TOP, ROOM.wallBottom, [
    [0, css(theme.wall, -0.3)],
    [at(ROOM.top), css(theme.wall, -0.12)],
    [at(ROOM.top + 120), css(theme.wall, 0.04)],
    [1, css(theme.wall, -0.08)],
  ]);
  ctx.fillRect(0, BG_TOP, GAME_WIDTH, span);
  // Faint wallpaper stripes.
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 0; x < GAME_WIDTH; x += 40) ctx.fillRect(x, BG_TOP, 16, TILE_TOP - BG_TOP);

  // Wainscot panels below the tiles.
  const panelTop = TILE_TOP + TILE + 8;
  const panelBottom = ROOM.wallBottom - BASEBOARD;
  ctx.fillStyle = css(theme.wall, -0.14);
  ctx.fillRect(0, panelTop, GAME_WIDTH, panelBottom - panelTop);
  for (let x = 12; x < GAME_WIDTH; x += 118) {
    const w = 100;
    const y = panelTop + 12;
    const h = panelBottom - panelTop - 22;
    ctx.fillStyle = css(theme.wall, -0.08);
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = css(theme.wall, -0.26);
    ctx.fillRect(x, y, w, 3);
    ctx.fillRect(x, y, 3, h);
    ctx.fillStyle = css(theme.wall, 0.12);
    ctx.fillRect(x, y + h - 3, w, 3);
    ctx.fillRect(x + w - 3, y, 3, h);
  }

  // Glazed tiles with a bevel and a glossy corner.
  for (let i = 0, x = 0; x < GAME_WIDTH; i++, x += TILE) {
    const color = i % 2 === 0 ? theme.tileA : theme.tileB;
    ctx.fillStyle = vGradient(ctx, TILE_TOP, TILE_TOP + TILE, [
      [0, css(color, 0.12)],
      [1, css(color, -0.12)],
    ]);
    ctx.fillRect(x, TILE_TOP, TILE, TILE);
    ctx.fillStyle = css(color, 0.3, 0.9);
    ctx.fillRect(x + 1, TILE_TOP + 1, TILE - 2, 3);
    ctx.fillRect(x + 1, TILE_TOP + 1, 3, TILE - 2);
    ctx.fillStyle = css(color, -0.35, 0.9);
    ctx.fillRect(x + 1, TILE_TOP + TILE - 4, TILE - 2, 3);
    ctx.fillRect(x + TILE - 4, TILE_TOP + 1, 3, TILE - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(x + 6, TILE_TOP + 6);
    ctx.lineTo(x + 22, TILE_TOP + 6);
    ctx.lineTo(x + 6, TILE_TOP + 22);
    ctx.fill();
  }
  // Wooden rails above and below the tiles.
  paintRail(ctx, TILE_TOP - 8, 8, theme.floorDark);
  paintRail(ctx, TILE_TOP + TILE, 10, theme.floorDark);
  // Baseboard, with a soft shadow on the wall above it.
  ctx.fillStyle = vGradient(ctx, panelBottom - 14, panelBottom, [
    [0, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.12)'],
  ]);
  ctx.fillRect(0, panelBottom - 14, GAME_WIDTH, 14);
  paintRail(ctx, panelBottom, BASEBOARD, theme.floorDark);
}

function paintRail(ctx: Ctx, y: number, height: number, color: number): void {
  ctx.fillStyle = vGradient(ctx, y, y + height, [
    [0, css(color, 0.25)],
    [0.35, css(color, 0)],
    [1, css(color, -0.35)],
  ]);
  ctx.fillRect(0, y, GAME_WIDTH, height);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, y + height, GAME_WIDTH, 3);
}

// A window over the dish pit with a glimpse of the city sky.
function paintWindow(ctx: Ctx, theme: CityTheme): void {
  const { left, right, top, bottom } = WINDOW;
  const w = right - left;
  const h = bottom - top;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, left - 6, top - 4, w + 14, h + 16, 8);
  ctx.fill();
  ctx.fillStyle = hGradient(ctx, left - 10, right + 10, [
    [0, css(0x7a4a2a, 0.15)],
    [0.5, css(0x7a4a2a, 0)],
    [1, css(0x7a4a2a, -0.25)],
  ]);
  roundRect(ctx, left - 10, top - 10, w + 20, h + 20, 8);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, top, bottom, [
    [0, css(theme.sky, -0.1)],
    [1, css(theme.sky, 0.35)],
  ]);
  ctx.fillRect(left, top, w, h);
  // Clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  [
    [left + 50, top + 30, 18],
    [left + 72, top + 26, 22],
    [left + 96, top + 32, 16],
    [left + 140, top + 56, 12],
    [left + 156, top + 52, 15],
  ].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  // Window bars and glass shine.
  ctx.fillStyle = css(0x7a4a2a, -0.1);
  ctx.fillRect(left + w / 2 - 4, top, 8, h);
  ctx.fillRect(left, top + h / 2 - 3, w, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(left + 14, top);
  ctx.lineTo(left + 40, top);
  ctx.lineTo(left + 10, bottom);
  ctx.lineTo(left - 16 + 14, bottom);
  ctx.closePath();
  ctx.fill();
  // Sill.
  ctx.fillStyle = vGradient(ctx, bottom + 6, bottom + 18, [
    [0, css(0xf3e6d0, 0.3)],
    [1, css(0xf3e6d0, -0.2)],
  ]);
  roundRect(ctx, left - 18, bottom + 6, w + 36, 12, 4);
  ctx.fill();
}

function paintPosterFrame(ctx: Ctx, theme: CityTheme): void {
  const { x, y, width, height } = POSTER;
  const left = x - width / 2;
  const top = y - height / 2;
  ctx.fillStyle = 'rgba(40,20,5,0.25)';
  roundRect(ctx, left + 4, top + 8, width + 4, height + 6, 10);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, top, top + height, [
    [0, css(0x8a5530, 0.15)],
    [1, css(0x5a3218, -0.1)],
  ]);
  roundRect(ctx, left, top, width, height, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,190,0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, left + 2, top + 2, width - 4, height - 4, 7);
  ctx.stroke();
  ctx.fillStyle = vGradient(ctx, top + 10, top + height - 10, [
    [0, css(theme.sky, -0.08)],
    [1, css(theme.sky, 0.25)],
  ]);
  ctx.fillRect(left + 10, top + 10, width - 20, height - 20);
  // Inner shadow where the picture meets the frame.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(left + 11.5, top + 11.5, width - 23, height - 23);
}

function paintGlass(ctx: Ctx): void {
  const { width, height } = POSTER;
  ctx.fillStyle = hGradient(ctx, 10, width - 10, [
    [0, 'rgba(255,255,255,0)'],
    [0.3, 'rgba(255,255,255,0.18)'],
    [0.42, 'rgba(255,255,255,0)'],
    [0.6, 'rgba(255,255,255,0.08)'],
    [0.66, 'rgba(255,255,255,0)'],
  ]);
  ctx.fillRect(10, 10, width - 20, height - 20);
}

function paintSconce(ctx: Ctx, x: number, y: number): void {
  // Warm glow on the wall first, then the fixture.
  ctx.fillStyle = radial(ctx, x, y - 6, 0, 110, [
    [0, rgba(WARM_LIGHT, 0.55)],
    [0.4, rgba(WARM_LIGHT, 0.18)],
    [1, rgba(WARM_LIGHT, 0)],
  ]);
  ctx.fillRect(x - 110, y - 116, 220, 220);
  ctx.fillStyle = css(0xb8862b, 0);
  roundRect(ctx, x - 5, y + 2, 10, 26, 4);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, y - 22, y + 6, [
    [0, '#fff6dc'],
    [1, '#f2c66b'],
  ]);
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 22);
  ctx.lineTo(x + 12, y - 22);
  ctx.lineTo(x + 20, y + 6);
  ctx.lineTo(x - 20, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(x - 9, y - 19, 5, 20);
}

function paintKitchenBack(ctx: Ctx): void {
  const left = KITCHEN.left;
  const right = KITCHEN.right;
  const top = ROOM.top + 16;
  // Glow of the hood light on the tiles below it.
  ctx.fillStyle = radial(ctx, (left + right) / 2, top + 100, 0, 260, [
    [0, 'rgba(255,240,200,0.35)'],
    [1, 'rgba(255,240,200,0)'],
  ]);
  ctx.fillRect(left - 40, top, right - left + 80, 280);
  // Range hood: a brushed steel trapezoid with a lip.
  const steel = hGradient(ctx, left, right, [
    [0, '#8e959c'],
    [0.18, '#e9ecef'],
    [0.45, '#c2c8ce'],
    [0.75, '#eef1f3'],
    [1, '#878e95'],
  ]);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(left + 6, top + 78, right - left - 4, 12);
  ctx.fillStyle = steel;
  ctx.beginPath();
  ctx.moveTo(left + 50, top);
  ctx.lineTo(right - 50, top);
  ctx.lineTo(right, top + 62);
  ctx.lineTo(left, top + 62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = left + 120; x < right - 110; x += 26) ctx.fillRect(x, top + 22, 14, 4);
  ctx.fillStyle = vGradient(ctx, top + 62, top + 80, [
    [0, '#f4f6f8'],
    [1, '#9aa1a8'],
  ]);
  ctx.fillRect(left - 4, top + 62, right - left + 8, 18);
  // Shelf with jars.
  const shelfY = ROOM.top + 150;
  ctx.fillStyle = vGradient(ctx, shelfY + 12, shelfY + 30, [
    [0, 'rgba(0,0,0,0.22)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(left + 20, shelfY + 12, right - left - 40, 18);
  [0xc0392b, 0xf4b400, 0x4a8c3a, 0x1f6f8b, 0xe08e0b].forEach((color, i) => paintJar(ctx, left + 68 + i * 90, shelfY, color));
  ctx.fillStyle = vGradient(ctx, shelfY, shelfY + 12, [
    [0, css(0x9a5530, 0.2)],
    [1, css(0x9a5530, -0.3)],
  ]);
  ctx.fillRect(left + 20, shelfY, right - left - 40, 12);
}

function paintJar(ctx: Ctx, x: number, bottom: number, color: number): void {
  const w = 38;
  const h = 40;
  ctx.fillStyle = hGradient(ctx, x - w / 2, x + w / 2, [
    [0, css(color, -0.3)],
    [0.35, css(color, 0.15)],
    [1, css(color, -0.4)],
  ]);
  roundRect(ctx, x - w / 2, bottom - h, w, h, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  roundRect(ctx, x - w / 2 + 6, bottom - h + 8, 5, h - 16, 3);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, bottom - h - 8, bottom - h + 2, [
    [0, '#8a6b4a'],
    [1, '#5e4630'],
  ]);
  roundRect(ctx, x - w / 2 - 2, bottom - h - 8, w + 4, 10, 3);
  ctx.fill();
}

function paintFaucet(ctx: Ctx): void {
  const metal = (x0: number, x1: number) =>
    hGradient(ctx, x0, x1, [
      [0, '#9aa1a8'],
      [0.4, '#f4f6f8'],
      [1, '#7d848b'],
    ]);
  const x = DISHPIT.left + 140;
  const y = DISHPIT.counterY - 132;
  ctx.fillStyle = metal(x, x + 12);
  roundRect(ctx, x, y, 12, 64, 4);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, y, y + 12, [
    [0, '#f4f6f8'],
    [1, '#8a9198'],
  ]);
  roundRect(ctx, x - 34, y, 46, 12, 5);
  ctx.fill();
}

// Floor boards run toward the viewer and narrow toward a vanishing point above the room, so
// the floor reads as a surface going back into the picture.
const VANISH = { x: GAME_WIDTH / 2, y: -700 };
const BOARD_WIDTH = 96; // at the bottom edge of the painted floor
const BOARD_LENGTH = 150; // at the bottom edge; shorter farther back

function paintFloor(ctx: Ctx, theme: CityTheme): void {
  const random = seeded(7);
  const depth = (y: number) => (y - VANISH.y) / (BG_BOTTOM - VANISH.y);
  // x of a board edge (given by its x at the bottom) at height y.
  const edgeX = (bottomX: number, y: number) => VANISH.x + (bottomX - VANISH.x) * depth(y);
  const top = ROOM.wallBottom;
  for (let i = 0, bx = -1400; bx < GAME_WIDTH + 1400; i++, bx += BOARD_WIDTH) {
    const left = bx;
    const right = bx + BOARD_WIDTH;
    if (edgeX(right, top) < 0 && edgeX(right, BG_BOTTOM) < 0) continue;
    if (edgeX(left, top) > GAME_WIDTH && edgeX(left, BG_BOTTOM) > GAME_WIDTH) continue;
    const base = i % 2 === 0 ? theme.floor : theme.floorDark;
    let y = top - random() * BOARD_LENGTH * depth(top);
    while (y < BG_BOTTOM) {
      const y0 = Math.max(y, top);
      const y1 = Math.min(y + BOARD_LENGTH * depth(y) * (0.8 + random() * 0.6), BG_BOTTOM);
      const tone = (random() - 0.5) * 0.14;
      ctx.fillStyle = hGradient(ctx, edgeX(left, y1), edgeX(right, y1), [
        [0, css(base, tone + 0.07)],
        [1, css(base, tone - 0.05)],
      ]);
      ctx.beginPath();
      ctx.moveTo(edgeX(left, y0), y0);
      ctx.lineTo(edgeX(right, y0), y0);
      ctx.lineTo(edgeX(right, y1), y1);
      ctx.lineTo(edgeX(left, y1), y1);
      ctx.closePath();
      ctx.fill();
      // Grain along the board.
      ctx.strokeStyle = css(base, -0.3, 0.1);
      ctx.lineWidth = 1.2;
      for (let g = 0; g < 2; g++) {
        const f = 0.3 + g * 0.35 + random() * 0.1;
        ctx.beginPath();
        ctx.moveTo(edgeX(left + BOARD_WIDTH * f, y0), y0 + 3);
        ctx.lineTo(edgeX(left + BOARD_WIDTH * (f + 0.04), y1), y1 - 3);
        ctx.stroke();
      }
      // Board end.
      ctx.fillStyle = 'rgba(40,20,8,0.3)';
      ctx.fillRect(edgeX(left, y1), y1 - 1.5, edgeX(right, y1) - edgeX(left, y1), 1.5 + depth(y1));
      y = y1;
    }
    // Seams along the board: a dark gap and a lit edge.
    ctx.strokeStyle = 'rgba(40,20,8,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(edgeX(right, top), top);
    ctx.lineTo(edgeX(right, BG_BOTTOM), BG_BOTTOM);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,220,0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(edgeX(left, top) + 1.5, top);
    ctx.lineTo(edgeX(left, BG_BOTTOM) + 2, BG_BOTTOM);
    ctx.stroke();
  }
  // Far floor is darker, near floor brighter; the wall casts a soft shadow onto it.
  ctx.fillStyle = vGradient(ctx, ROOM.wallBottom, BG_BOTTOM, [
    [0, 'rgba(20,10,0,0.32)'],
    [0.3, 'rgba(20,10,0,0.06)'],
    [0.6, 'rgba(255,240,220,0.05)'],
    [1, 'rgba(20,10,0,0.25)'],
  ]);
  ctx.fillRect(0, ROOM.wallBottom, GAME_WIDTH, BG_BOTTOM - ROOM.wallBottom);
  ctx.fillStyle = vGradient(ctx, ROOM.wallBottom, ROOM.wallBottom + 60, [
    [0, 'rgba(20,10,0,0.4)'],
    [1, 'rgba(20,10,0,0)'],
  ]);
  ctx.fillRect(0, ROOM.wallBottom, GAME_WIDTH, 60);
  // Warm pools of light around the tables, flattened by the perspective.
  TABLES.forEach((t) => {
    ctx.save();
    ctx.translate(t.x, t.y + 20);
    ctx.scale(1, 0.6);
    ctx.fillStyle = radial(ctx, 0, 0, 0, 200, [
      [0, rgba(WARM_LIGHT, 0.26)],
      [1, rgba(WARM_LIGHT, 0)],
    ]);
    ctx.fillRect(-200, -200, 400, 400);
    ctx.restore();
  });
  // Darker edges keep the eye in the middle of the room.
  ctx.fillStyle = hGradient(ctx, 0, GAME_WIDTH, [
    [0, 'rgba(20,10,0,0.25)'],
    [0.15, 'rgba(20,10,0,0)'],
    [0.85, 'rgba(20,10,0,0)'],
    [1, 'rgba(20,10,0,0.25)'],
  ]);
  ctx.fillRect(0, ROOM.wallBottom, GAME_WIDTH, BG_BOTTOM - ROOM.wallBottom);
}

// Daylight from the open front door falls in a soft fan across the floor.
function paintDoor(ctx: Ctx): void {
  const top = FRONT.floorEnd;
  ctx.fillStyle = vGradient(ctx, top - 260, top, [
    [0, 'rgba(255,248,225,0)'],
    [1, 'rgba(255,248,225,0.3)'],
  ]);
  ctx.beginPath();
  ctx.moveTo(DOOR_X - DOOR_WIDTH / 2, top);
  ctx.lineTo(DOOR_X + DOOR_WIDTH / 2, top);
  ctx.lineTo(DOOR_X + DOOR_WIDTH / 2 + 40, top - 260);
  ctx.lineTo(DOOR_X - DOOR_WIDTH / 2 - 70, top - 260);
  ctx.closePath();
  ctx.fill();
}

function paintFurnitureShadows(ctx: Ctx): void {
  // Light comes from the front left, so shadows fall a little to the right and back.
  TABLES.forEach((t) => {
    const k = depthScale(t.y);
    floorShadow(ctx, t.x + 16 * k, t.y + 46 * k, 104 * k, 24 * k, 0.4);
    floorShadow(ctx, t.x + 6 * k, t.y + 48 * k, 44 * k, 9 * k, 0.5);
  });
  floorShadow(ctx, CASHIER_DESK.x + 16, CASHIER_DESK.y + 54, 124, 20, 0.4);
  // Contact shadows in front of the counters.
  [
    [KITCHEN.left - 10, KITCHEN.right + 10],
    [DISHPIT.left - 6, DISHPIT.right + 6],
  ].forEach(([x0, x1]) => {
    ctx.fillStyle = vGradient(ctx, KITCHEN.counterY, KITCHEN.counterY + 44, [
      [0, 'rgba(20,10,0,0.5)'],
      [0.4, 'rgba(20,10,0,0.2)'],
      [1, 'rgba(20,10,0,0)'],
    ]);
    ctx.fillRect(x0, KITCHEN.counterY, x1 - x0, 44);
  });
}

// The two side walls as slanted strips with the same rails and panels as the back wall, so the
// room has corners. The left one is on the shadow side and is darker.
function paintSideWalls(ctx: Ctx, theme: CityTheme): void {
  const vx = VANISH.x;
  const vy = VANISH.y;
  // Maps a point on the back wall's edge (x = SIDE_WIDTH, height y) to where it lies at x on the side wall.
  const at = (x: number, y: number): [number, number] => [x, vy + (y - vy) * ((vx - x) / (vx - SIDE_WIDTH))];
  const band = (y0: number, y1: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(...at(SIDE_WIDTH, y0));
    ctx.lineTo(...at(0, y0));
    ctx.lineTo(...at(0, y1));
    ctx.lineTo(...at(SIDE_WIDTH, y1));
    ctx.closePath();
    ctx.fill();
  };
  const panelTop = TILE_TOP + TILE + 8;
  const panelBottom = ROOM.wallBottom - BASEBOARD;
  const top = ROOM.top + 10;
  [false, true].forEach((right) => {
    ctx.save();
    if (right) {
      ctx.translate(GAME_WIDTH, 0);
      ctx.scale(-1, 1);
    }
    const lit = right ? 0.06 : -0.2;
    const across = (a: string, b: string) =>
      hGradient(ctx, 0, SIDE_WIDTH, [
        [0, a],
        [1, b],
      ]);
    // Plain wall above the tiles, rails, tiles and wainscot below.
    band(top, TILE_TOP - 8, across(css(theme.wall, lit - 0.14), css(theme.wall, lit)));
    band(TILE_TOP - 8, TILE_TOP, css(theme.floorDark, lit));
    band(TILE_TOP, TILE_TOP + TILE, across(css(theme.tileA, lit - 0.12), css(theme.tileA, lit)));
    band(TILE_TOP + TILE, TILE_TOP + TILE + 10, css(theme.floorDark, lit));
    band(panelTop, panelBottom, across(css(theme.wall, lit - 0.3), css(theme.wall, lit - 0.14)));
    band(panelBottom, ROOM.wallBottom, across(css(theme.floorDark, lit - 0.2), css(theme.floorDark, lit)));
    // Tile joints and panel lines converge on the vanishing point.
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i < 3; i++) {
      const x = i * 30;
      ctx.beginPath();
      ctx.moveTo(...at(x, TILE_TOP));
      ctx.lineTo(...at(x, TILE_TOP + TILE));
      ctx.moveTo(...at(x, panelTop + 12));
      ctx.lineTo(...at(x, panelBottom - 10));
      ctx.stroke();
    }
    // The cut end of the building's side wall above it (concrete).
    const t0 = at(SIDE_WIDTH, top);
    const t1 = at(0, top);
    ctx.fillStyle = across('#6f6a62', '#8a847a');
    ctx.beginPath();
    ctx.moveTo(0, ROOM.top - 20);
    ctx.lineTo(SIDE_WIDTH, ROOM.top - 20);
    ctx.lineTo(...t0);
    ctx.lineTo(...t1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(...t0);
    ctx.lineTo(...t1);
    ctx.stroke();
    // Ambient occlusion where the walls meet each other and the floor.
    ctx.fillStyle = hGradient(ctx, SIDE_WIDTH - 4, SIDE_WIDTH + 34, [
      [0, 'rgba(20,10,0,0.3)'],
      [1, 'rgba(20,10,0,0)'],
    ]);
    ctx.fillRect(SIDE_WIDTH - 4, top, 38, ROOM.wallBottom - top);
    const foot = at(0, ROOM.wallBottom);
    [
      [18, 0.1],
      [9, 0.16],
      [3, 0.3],
    ].forEach(([w, a]) => {
      ctx.strokeStyle = `rgba(20,10,0,${a})`;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(SIDE_WIDTH + w / 2, ROOM.wallBottom + 1);
      ctx.lineTo(foot[0] + w / 2, foot[1] + 1);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(255,235,210,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(...at(SIDE_WIDTH, panelBottom));
    ctx.lineTo(...at(0, panelBottom));
    ctx.stroke();
    ctx.restore();
  });
}

// Light and mood over the whole room: far things a little hazy and grey, and a warm vignette.
function paintAtmosphere(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, ROOM.wallBottom, ROOM.wallBottom + 260, [
    [0, 'rgba(110,100,115,0.18)'],
    [1, 'rgba(110,100,115,0)'],
  ]);
  ctx.fillRect(0, ROOM.wallBottom, GAME_WIDTH, 260);
  ctx.fillStyle = radial(ctx, GAME_WIDTH / 2, (ROOM.wallBottom + ROOM.bottom) / 2, 380, 780, [
    [0, 'rgba(40,15,0,0)'],
    [1, 'rgba(40,15,0,0.3)'],
  ]);
  ctx.fillRect(0, ROOM.top, GAME_WIDTH, BG_BOTTOM - ROOM.top);
  // The low front wall darkens the floor right behind it, except where the door lets light in.
  ctx.fillStyle = vGradient(ctx, FRONT.floorEnd - 46, FRONT.floorEnd, [
    [0, 'rgba(20,10,0,0)'],
    [1, 'rgba(20,10,0,0.4)'],
  ]);
  ctx.fillRect(0, FRONT.floorEnd - 46, DOOR_X - DOOR_WIDTH / 2 - 6, 46);
  ctx.fillRect(DOOR_X + DOOR_WIDTH / 2 + 6, FRONT.floorEnd - 46, GAME_WIDTH - DOOR_X - DOOR_WIDTH / 2 - 6, 46);
}

// Warm pool of light on the floor and the tables under a pendant lamp, plus a faint reflection
// in the glossy floor.
function paintLightPool(ctx: Ctx, lamp: { x: number }): void {
  [650, 870].forEach((cy, i) => {
    ctx.save();
    ctx.translate(lamp.x, cy + 10);
    ctx.scale(1, 0.55);
    ctx.fillStyle = radial(ctx, 0, 0, 0, 150, [
      [0, rgba(WARM_LIGHT, i === 0 ? 0.22 : 0.18)],
      [1, rgba(WARM_LIGHT, 0)],
    ]);
    ctx.fillRect(-150, -150, 300, 300);
    ctx.restore();
  });
  ctx.fillStyle = vGradient(ctx, 700, 960, [
    [0, 'rgba(255,240,210,0)'],
    [0.5, 'rgba(255,240,210,0.07)'],
    [1, 'rgba(255,240,210,0)'],
  ]);
  ctx.beginPath();
  ctx.ellipse(lamp.x - 20, 830, 16, 130, 0, 0, Math.PI * 2);
  ctx.fill();
}

// --- Furniture -------------------------------------------------------------------------

// Brushed steel: a soft base gradient, broad blurred reflections and fine horizontal hairlines.
function steelSurface(ctx: Ctx, x: number, y: number, w: number, h: number, top: string, bottom: string, seed: number): void {
  ctx.fillStyle = vGradient(ctx, y, y + h, [
    [0, top],
    [1, bottom],
  ]);
  ctx.fillRect(x, y, w, h);
  for (let bx = x - 20; bx < x + w; bx += 140) {
    ctx.fillStyle = hGradient(ctx, bx, bx + 90, [
      [0, 'rgba(255,255,255,0)'],
      [0.45, 'rgba(255,255,255,0.2)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.fillRect(Math.max(x, bx), y, Math.min(90, x + w - bx), h);
  }
  hairlines(ctx, x, y, w, h, seed, 'rgba(255,255,255,0.28)', Math.round(w / 6));
  hairlines(ctx, x, y, w, h, seed + 7, 'rgba(0,0,0,0.12)', Math.round(w / 9));
}

// A round knob seen from the front: a shadow, a dark skirt and a lit cap.
function paintKnob(ctx: Ctx, x: number, y: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ellipse(ctx, x + 1.5, y + 2.5, 5.5, 4.5);
  ctx.fill();
  ctx.fillStyle = radial(ctx, x, y, 0, 6, [
    [0, '#6d7277'],
    [1, '#1b1d1f'],
  ], x - 2, y - 2.5);
  ellipse(ctx, x, y, 5.5, 5.5);
  ctx.fill();
  ctx.fillStyle = radial(ctx, x, y, 0, 4, [
    [0, '#e8ecef'],
    [1, '#6c7176'],
  ], x - 1.5, y - 1.8);
  ellipse(ctx, x, y - 0.5, 3.6, 3.6);
  ctx.fill();
  ctx.fillStyle = '#16181a';
  ctx.fillRect(x - 0.4, y - 3.6, 0.8, 3);
}

// Texture origin is (KITCHEN.left - 12, counterY - 80) in world units. From the back: the worktop
// seen from above (y-72 to y-58) and its front lip, the cabinet's control rail and doors, and a
// thick marble pass slab (y-15 to y+10) that the plates stand on.
function paintKitchenCounter(ctx: Ctx): void {
  const ox = KITCHEN.left - 12;
  const oy = KITCHEN.counterY - 80;
  ctx.translate(-ox, -oy);
  const left = KITCHEN.left;
  const right = KITCHEN.right;
  const width = right - left;
  const y = KITCHEN.counterY;
  // Cabinet front face in brushed steel.
  steelSurface(ctx, left, y - 53, width, 53, '#aab0b6', '#7a8087', 11);
  // Control rail under the worktop lip: a slightly darker strip that sits in the lip's shadow.
  ctx.fillStyle = vGradient(ctx, y - 53, y - 44, [
    [0, 'rgba(10,12,16,0.5)'],
    [0.5, 'rgba(10,12,16,0.2)'],
    [1, 'rgba(10,12,16,0.1)'],
  ]);
  ctx.fillRect(left, y - 53, width, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(left, y - 44, width, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(left, y - 43, width, 1.2);
  STOVES.forEach((s) => [-34, 34].forEach((dx) => paintKnob(ctx, s.x + dx, y - 48.5)));
  // Doors: a dark gap around each, a bevelled steel panel and a handle with a soft shadow.
  for (let x = left + 10; x < right - 60; x += 125) {
    ctx.fillStyle = 'rgba(8,10,14,0.55)';
    roundRect(ctx, x - 2, y - 42, 114, 28, 3);
    ctx.fill();
    const door = vGradient(ctx, y - 40, y - 16, [
      [0, '#b4babf'],
      [0.5, '#9ca2a8'],
      [1, '#868c92'],
    ]);
    bevelPanel(ctx, x, y - 40, 110, 24, door, 'rgba(255,255,255,0.55)', 'rgba(0,0,0,0.3)', 1.6, 2);
    hairlines(ctx, x + 2, y - 38, 106, 20, x, 'rgba(255,255,255,0.22)', 14);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, x + 96, y - 34, 4, 15, 2);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, x + 93, x + 98, [
      [0, '#6c7278'],
      [0.35, '#f4f6f8'],
      [1, '#7a8086'],
    ]);
    roundRect(ctx, x + 93, y - 35, 4, 15, 2);
    ctx.fill();
  }
  // Open ends: the right end is in shade, the left end catches the light.
  ctx.fillStyle = hGradient(ctx, right - 10, right, [
    [0, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.28)'],
  ]);
  ctx.fillRect(right - 10, y - 53, 10, 53);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(left, y - 53, 1.5, 53);
  // Shadow in the gap above the pass slab.
  ctx.fillStyle = vGradient(ctx, y - 24, y - 14, [
    [0, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.3)'],
  ]);
  ctx.fillRect(left, y - 24, width, 10);
  // Worktop seen from above: steel lit from the front left, with a soft sheen, then burners.
  ctx.fillStyle = vGradient(ctx, y - 72, y - 58, [
    [0, '#9aa1a8'],
    [0.5, '#c9ced3'],
    [1, '#eef1f3'],
  ]);
  ctx.fillRect(left, y - 72, width, 14);
  for (let bx = left - 30; bx < right; bx += 170) {
    ctx.fillStyle = hGradient(ctx, bx, bx + 110, [
      [0, 'rgba(255,255,255,0)'],
      [0.5, 'rgba(255,255,255,0.3)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.fillRect(Math.max(left, bx), y - 72, Math.min(110, right - bx), 14);
  }
  hairlines(ctx, left, y - 72, width, 14, 5, 'rgba(255,255,255,0.35)', 90);
  hairlines(ctx, left, y - 72, width, 14, 6, 'rgba(0,0,0,0.1)', 60);
  // Soft shade at the back edge where the worktop meets the wall.
  ctx.fillStyle = vGradient(ctx, y - 72, y - 66, [
    [0, 'rgba(20,24,30,0.3)'],
    [1, 'rgba(20,24,30,0)'],
  ]);
  ctx.fillRect(left, y - 72, width, 6);
  // Burners: a cast-iron plate with a lit rim, a flame ring, a metal cap and a grate.
  STOVES.forEach((s) =>
    [-34, 34].forEach((dx) => {
      const bx = s.x + dx;
      const by = s.y + 8;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ellipse(ctx, bx + 2, by + 3, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#17181a';
      ellipse(ctx, bx, by + 2, 27, 7.5);
      ctx.fill();
      ctx.fillStyle = radial(ctx, bx, by, 4, 28, [
        [0, '#3a3c40'],
        [0.7, '#27282b'],
        [1, '#161718'],
      ], bx - 8, by - 2);
      ellipse(ctx, bx, by, 27, 7.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(bx, by, 26.4, 7, 0, Math.PI * 1.05, Math.PI * 1.75);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,150,70,0.55)';
      ctx.lineWidth = 2.2;
      ellipse(ctx, bx, by, 14, 3.8);
      ctx.stroke();
      ctx.fillStyle = radial(ctx, bx, by, 0, 9, [
        [0, '#8d9298'],
        [1, '#33363a'],
      ], bx - 3, by - 1);
      ellipse(ctx, bx, by, 8, 2.4);
      ctx.fill();
      // Grate bars: a shadow, then the bar.
      [-0.7, 0, 0.7].forEach((k) => {
        const half = 24 * Math.cos(k * 0.6);
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx - half, by + 1.2 - k * 4);
        ctx.lineTo(bx + half, by + 1.2 + k * 4);
        ctx.stroke();
        ctx.strokeStyle = '#4b4e53';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx - half, by - k * 4);
        ctx.lineTo(bx + half, by + k * 4);
        ctx.stroke();
      });
    }),
  );
  // Worktop front lip: a bright rounded edge on top of a darker underside.
  ctx.fillStyle = vGradient(ctx, y - 58, y - 53, [
    [0, '#f7f9fb'],
    [0.35, '#c4c9ce'],
    [1, '#80868c'],
  ]);
  roundRect(ctx, left - 1, y - 58, width + 2, 5.5, [1.5, 1.5, 2, 2]);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(left, y - 58, width, 1.2);
  // Marble pass slab, thick, projecting in front of the cabinet.
  const slabL = left - 10;
  const slabW = width + 20;
  ctx.fillStyle = 'rgba(15,8,0,0.3)';
  roundRect(ctx, slabL + 4, y + 7, slabW, 8, 4);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, y - 15, y + 1, [
    [0, '#ece6da'],
    [0.5, '#f8f4ec'],
    [1, '#ffffff'],
  ]);
  roundRect(ctx, slabL, y - 15, slabW, 16, [3, 3, 0, 0]);
  ctx.fill();
  ctx.save();
  roundRect(ctx, slabL, y - 15, slabW, 16, [3, 3, 0, 0]);
  ctx.clip();
  // Veins and soft clouds in the stone.
  const random = seeded(21);
  for (let i = 0; i < 70; i++) {
    const cx = slabL + random() * slabW;
    ctx.fillStyle = `rgba(${150 + random() * 40},${150 + random() * 40},${160 + random() * 40},${0.04 + random() * 0.06})`;
    ellipse(ctx, cx, y - 14 + random() * 14, 8 + random() * 24, 1.5 + random() * 3);
    ctx.fill();
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const x0 = slabL + random() * slabW;
    const y0 = y - 15 + random() * 6;
    ctx.strokeStyle = `rgba(${110 + random() * 40},${115 + random() * 40},${130 + random() * 30},${0.12 + random() * 0.2})`;
    ctx.lineWidth = 0.5 + random() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + 14 + random() * 20, y0 + 3 + random() * 4, x0 - 8 + random() * 30, y0 + 8 + random() * 5, x0 + 10 + random() * 40, y0 + 12 + random() * 4);
    ctx.stroke();
  }
  // Back edge in the cabinet's shade and a lit sheen along the front.
  ctx.fillStyle = vGradient(ctx, y - 15, y - 8, [
    [0, 'rgba(70,60,50,0.3)'],
    [1, 'rgba(70,60,50,0)'],
  ]);
  ctx.fillRect(slabL, y - 15, slabW, 7);
  ctx.fillStyle = hGradient(ctx, slabL, slabL + slabW, [
    [0, 'rgba(255,255,255,0.3)'],
    [0.4, 'rgba(255,255,255,0)'],
    [1, 'rgba(60,40,20,0.1)'],
  ]);
  ctx.fillRect(slabL, y - 15, slabW, 16);
  ctx.restore();
  // Front face of the slab: lit top edge, shaded underside.
  ctx.fillStyle = vGradient(ctx, y + 1, y + 10, [
    [0, '#e4dccb'],
    [0.5, '#c4b9a5'],
    [1, '#8f8470'],
  ]);
  roundRect(ctx, slabL, y + 1, slabW, 9, [0, 0, 4, 4]);
  ctx.fill();
  ctx.save();
  roundRect(ctx, slabL, y + 1, slabW, 9, [0, 0, 4, 4]);
  ctx.clip();
  ctx.strokeStyle = 'rgba(100,95,110,0.2)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 12; i++) {
    const x0 = slabL + random() * slabW;
    ctx.beginPath();
    ctx.moveTo(x0, y + 1);
    ctx.lineTo(x0 + 10 + random() * 14, y + 10);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(slabL + 2, y + 0.4, slabW - 4, 1.4);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(slabL + 3, y + 9, slabW - 6, 1.2);
  // The right end of the slab is in shade.
  ctx.fillStyle = hGradient(ctx, slabL + slabW - 12, slabL + slabW, [
    [0, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.18)'],
  ]);
  ctx.fillRect(slabL + slabW - 12, y - 15, 12, 25);
}

// Texture origin is (DISHPIT.left - 6, counterY - 94). A deep steel-blue unit: the top surface
// seen from above (y-80 to y-66, stacks of plates stand near its back edge), a bright front lip,
// a toe-kicked cabinet with two bevelled doors and a sink trough sunk into the top.
function paintDishpitCounter(ctx: Ctx): void {
  ctx.translate(-(DISHPIT.left - 6), -(DISHPIT.counterY - 94));
  const left = DISHPIT.left;
  const width = DISHPIT.right - left;
  const y = DISHPIT.counterY;
  const body = 0x7f98a6;
  // Cabinet face with a recessed toe kick at the bottom.
  ctx.fillStyle = vGradient(ctx, y - 61, y - 9, [
    [0, css(body, -0.12)],
    [1, css(body, -0.42)],
  ]);
  ctx.fillRect(left, y - 61, width, 52);
  hairlines(ctx, left, y - 61, width, 52, 31, 'rgba(255,255,255,0.1)', 40);
  ctx.fillStyle = '#1d2a31';
  ctx.fillRect(left + 3, y - 9, width - 6, 9);
  ctx.fillStyle = vGradient(ctx, y - 9, y, [
    [0, 'rgba(0,0,0,0.5)'],
    [1, 'rgba(0,0,0,0.1)'],
  ]);
  ctx.fillRect(left + 3, y - 9, width - 6, 9);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(left + 3, y - 9, width - 6, 1.5);
  // Doors.
  [left + 8, left + width / 2 + 4].forEach((x) => {
    const w = width / 2 - 12;
    ctx.fillStyle = 'rgba(8,14,20,0.5)';
    roundRect(ctx, x - 1.5, y - 55.5, w + 3, 41, 3);
    ctx.fill();
    const door = vGradient(ctx, y - 54, y - 16, [
      [0, css(body, 0.12)],
      [1, css(body, -0.2)],
    ]);
    bevelPanel(ctx, x, y - 54, w, 38, door, css(body, 0.6, 0.8), 'rgba(0,0,0,0.3)', 1.8, 3);
    // A raised inner panel.
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.2;
    roundRect(ctx, x + 8, y - 46, w - 16, 22, 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, x + 9, y - 45, w - 16, 22, 2);
    ctx.stroke();
  });
  [left + width / 2 - 16, left + width / 2 + 10].forEach((x) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, x + 1, y - 37, 7, 14, 2.5);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, x, x + 6, [
      [0, '#8a949b'],
      [0.35, '#f4f6f8'],
      [1, '#7d878e'],
    ]);
    roundRect(ctx, x, y - 38, 6, 14, 2.5);
    ctx.fill();
  });
  ctx.fillStyle = hGradient(ctx, left, left + 8, [
    [0, 'rgba(255,255,255,0.35)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  ctx.fillRect(left, y - 61, 8, 52);
  ctx.fillStyle = hGradient(ctx, left + width - 12, left + width, [
    [0, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.25)'],
  ]);
  ctx.fillRect(left + width - 12, y - 61, 12, 52);
  // Top surface from above.
  ctx.fillStyle = vGradient(ctx, y - 80, y - 66, [
    [0, css(body, 0.18)],
    [0.6, css(body, 0.5)],
    [1, css(body, 0.65)],
  ]);
  ctx.fillRect(left, y - 80, width, 14);
  ctx.fillStyle = hGradient(ctx, left, left + width, [
    [0, 'rgba(255,255,255,0.25)'],
    [0.35, 'rgba(255,255,255,0)'],
    [0.75, 'rgba(255,255,255,0.12)'],
    [1, 'rgba(0,0,0,0.1)'],
  ]);
  ctx.fillRect(left, y - 80, width, 14);
  hairlines(ctx, left, y - 80, width, 14, 9, 'rgba(255,255,255,0.4)', 60);
  ctx.fillStyle = vGradient(ctx, y - 80, y - 73, [
    [0, 'rgba(15,25,32,0.3)'],
    [1, 'rgba(15,25,32,0)'],
  ]);
  ctx.fillRect(left, y - 80, width, 7);
  // Sink trough sunk into the top: dark far wall, lit near wall, water and a drain.
  const sx = left + 64;
  const sw = 94;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  roundRect(ctx, sx - 2, y - 78, sw + 4, 12.5, 6);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, y - 77, y - 67, [
    [0, css(body, -0.6)],
    [0.45, css(body, -0.3)],
    [1, css(body, 0.1)],
  ]);
  roundRect(ctx, sx, y - 77, sw, 10, 5);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, y - 73, y - 68, [
    [0, 'rgba(160,215,235,0.5)'],
    [1, 'rgba(210,240,250,0.8)'],
  ]);
  roundRect(ctx, sx + 4, y - 73.5, sw - 8, 5.5, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ellipse(ctx, sx + 22, y - 71.5, 9, 1);
  ctx.fill();
  ctx.fillStyle = css(body, -0.6);
  ellipse(ctx, sx + sw * 0.7, y - 70.5, 3.2, 1.2);
  ctx.fill();
  // Front lip: lit top edge over a shaded underside.
  ctx.fillStyle = vGradient(ctx, y - 66, y - 60.5, [
    [0, css(body, 0.8)],
    [0.3, css(body, 0.5)],
    [1, css(body, -0.2)],
  ]);
  roundRect(ctx, left - 1, y - 66, width + 2, 5.5, [1.5, 1.5, 2, 2]);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(left, y - 66, width, 1.2);
  // Shadow under the lip.
  ctx.fillStyle = vGradient(ctx, y - 60.5, y - 52, [
    [0, 'rgba(0,0,0,0.3)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(left, y - 60.5, width, 8.5);
}

// Texture origin is the desk's anchor point (100, 64). A wooden desk: the top is a surface seen
// from above (y-28 to y-9) with a thick rounded edge, an overhang that shades the panel below,
// raised panels and a plinth. The register stands on it.
function paintCashierDesk(ctx: Ctx, theme: CityTheme): void {
  ctx.translate(100, 64);
  const wood = theme.floorDark;
  // Front panel in the city's dark wood, lit from the left.
  ctx.fillStyle = hGradient(ctx, -90, 90, [
    [0, css(wood, 0.05)],
    [0.5, css(wood, -0.08)],
    [1, css(wood, -0.35)],
  ]);
  roundRect(ctx, -90, -2, 180, 54, [0, 0, 6, 6]);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -2, 52, [
    [0, 'rgba(10,5,0,0.3)'],
    [1, 'rgba(10,5,0,0.15)'],
  ]);
  ctx.fillRect(-90, -2, 180, 54);
  hairlines(ctx, -90, -2, 180, 54, 41, 'rgba(255,230,190,0.12)', 50, 3);
  hairlines(ctx, -90, -2, 180, 54, 42, 'rgba(0,0,0,0.18)', 40, 3);
  // Two raised panels with a bevel.
  [-82, 6].forEach((x) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, x - 1, 7, 78, 34, 4);
    ctx.fill();
    const face = vGradient(ctx, 8, 40, [
      [0, css(wood, 0.04)],
      [1, css(wood, -0.2)],
    ]);
    bevelPanel(ctx, x, 8, 76, 32, face, 'rgba(255,225,185,0.4)', 'rgba(0,0,0,0.3)', 1.6, 3);
  });
  // Plinth (toe kick) in shadow.
  ctx.fillStyle = css(wood, -0.6);
  ctx.fillRect(-86, 44, 172, 8);
  ctx.fillStyle = 'rgba(255,225,185,0.15)';
  ctx.fillRect(-86, 44, 172, 1);
  ctx.fillStyle = hGradient(ctx, 70, 90, [
    [0, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.3)'],
  ]);
  ctx.fillRect(70, -2, 20, 54);
  // Shadow of the overhang on the panel.
  ctx.fillStyle = vGradient(ctx, -1, 9, [
    [0, 'rgba(10,5,0,0.55)'],
    [1, 'rgba(10,5,0,0)'],
  ]);
  ctx.fillRect(-90, -1, 180, 10);
  // Top surface (wood grain, brighter than the panel) and its thick rounded front edge.
  const top = 0x7a4a2a;
  ctx.fillStyle = vGradient(ctx, -28, -9, [
    [0, css(top, -0.05)],
    [1, css(top, 0.32)],
  ]);
  roundRect(ctx, -96, -28, 192, 19, [8, 8, 0, 0]);
  ctx.fill();
  ctx.save();
  roundRect(ctx, -96, -28, 192, 19, [8, 8, 0, 0]);
  ctx.clip();
  hairlines(ctx, -96, -28, 192, 19, 43, 'rgba(60,30,10,0.35)', 34, 2.5);
  hairlines(ctx, -96, -28, 192, 19, 44, 'rgba(255,220,170,0.22)', 22, 2.5);
  ctx.fillStyle = hGradient(ctx, -96, 96, [
    [0, 'rgba(255,235,200,0.22)'],
    [0.4, 'rgba(255,235,200,0)'],
    [1, 'rgba(0,0,0,0.14)'],
  ]);
  ctx.fillRect(-96, -28, 192, 19);
  ctx.fillStyle = vGradient(ctx, -28, -20, [
    [0, 'rgba(20,8,0,0.3)'],
    [1, 'rgba(20,8,0,0)'],
  ]);
  ctx.fillRect(-96, -28, 192, 8);
  ctx.restore();
  ctx.fillStyle = vGradient(ctx, -9, -1, [
    [0, css(top, 0.25)],
    [0.5, css(top, -0.05)],
    [1, css(top, -0.4)],
  ]);
  roundRect(ctx, -96, -9, 192, 8, [0, 0, 5, 5]);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,235,200,0.65)';
  ctx.fillRect(-92, -9.5, 184, 1.5);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-90, -2.2, 180, 1.2);
  // Register standing on the top: a trapezoid body with a lit top face, a tilted display and keys.
  ctx.save();
  ctx.translate(0, 4);
  ctx.fillStyle = 'rgba(25,10,0,0.4)';
  ellipse(ctx, 6, -12, 42, 6);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -34, -12, [
    [0, '#6a6f75'],
    [1, '#2a2d31'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-30, -12);
  ctx.lineTo(-27, -33);
  ctx.lineTo(27, -33);
  ctx.lineTo(30, -12);
  ctx.closePath();
  ctx.fill();
  // Key deck is angled toward the viewer.
  ctx.fillStyle = vGradient(ctx, -33, -22, [
    [0, '#8c9298'],
    [1, '#5b6066'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-27, -33);
  ctx.lineTo(27, -33);
  ctx.lineTo(29, -24);
  ctx.lineTo(-29, -24);
  ctx.closePath();
  ctx.fill();
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 6; c++) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-21 + c * 8 + 0.8, -31.5 + r * 4.2 + 1, 6.4, 3);
      ctx.fillStyle = r === 1 && c === 5 ? '#6cc78a' : '#d7dbdf';
      ctx.fillRect(-21 + c * 8, -31.5 + r * 4.2, 6.4, 3);
    }
  // Display on a post, glowing.
  ctx.fillStyle = '#2b2e32';
  ctx.fillRect(-4, -48, 8, 16);
  ctx.fillStyle = vGradient(ctx, -64, -46, [
    [0, '#4d5258'],
    [1, '#202327'],
  ]);
  roundRect(ctx, -26, -64, 52, 20, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(-23, -64, 46, 1.2);
  ctx.fillStyle = radial(ctx, 0, -54, 0, 26, [
    [0, '#c4ffdc'],
    [1, '#4fbf8a'],
  ]);
  roundRect(ctx, -22, -61, 44, 13, 2.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(20,70,45,0.65)';
  ctx.fillRect(-14, -57, 18, 2.2);
  ctx.fillRect(-14, -53.5, 10, 1.5);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(-22, -61);
  ctx.lineTo(-6, -61);
  ctx.lineTo(-14, -48);
  ctx.lineTo(-22, -48);
  ctx.closePath();
  ctx.fill();
  // Receipt tongue.
  ctx.fillStyle = '#f4f1ea';
  ctx.beginPath();
  ctx.moveTo(14, -33);
  ctx.lineTo(22, -33);
  ctx.lineTo(23, -39);
  ctx.lineTo(15, -39);
  ctx.closePath();
  ctx.fill();
  // Edge light on the left of the body and shade on the right.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(-30, -12);
  ctx.lineTo(-27, -24);
  ctx.lineTo(-25.5, -24);
  ctx.lineTo(-28, -12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.moveTo(30, -12);
  ctx.lineTo(29, -24);
  ctx.lineTo(25, -24);
  ctx.lineTo(26, -12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// How flat a table top looks: tables farther back are seen more edge-on, so their tops are flatter.
export function tableTilt(y: number): number {
  const t = Math.min(1, Math.max(0, (y - ROOM.wallBottom) / (ROOM.bottom - ROOM.wallBottom)));
  return 0.33 + 0.15 * t;
}

// Table textures are 180x124 with the origin at the table's middle; the top surface's center sits
// `topY` above it.
export const TABLE_ART = { w: 180, h: 124, ox: 90, oy: 64, rx: 72, topY: -12 } as const;

// The camera looks down at the table: the top is an ellipse with a rolled edge, the cloth hangs
// over it in soft folds down to a doubled hem, and a turned pedestal stands on a round foot.
// Light comes from the front left, so the right side of the cloth is in shade.
export function paintTable(ctx: Ctx, theme: CityTheme, tilt = 0.42): void {
  ctx.translate(TABLE_ART.ox, TABLE_ART.oy);
  const { rx, topY: cy } = TABLE_ART;
  const ry = rx * tilt;
  const hem = 21;
  // Pedestal foot: a thick disc on the floor with a contact shadow, then a flared column.
  const footY = 51;
  const footRy = 30 * tilt * 0.75;
  floorShadow(ctx, 5, footY + 3, 46, 9, 0.5);
  ctx.fillStyle = '#2f1a0b';
  ellipse(ctx, 0, footY + 3.5, 30, footRy);
  ctx.fill();
  ctx.fillStyle = hGradient(ctx, -30, 30, [
    [0, '#6a4020'],
    [0.3, '#9a6038'],
    [0.7, '#52301a'],
    [1, '#2a170a'],
  ]);
  ctx.fillRect(-30, footY, 60, 3.5);
  ctx.fillStyle = radial(ctx, 0, footY, 2, 32, [
    [0, '#a46a40'],
    [0.6, '#7a4828'],
    [1, '#4a2a14'],
  ], -9, footY - 2);
  ellipse(ctx, 0, footY, 30, footRy);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,160,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, footY, 29.4, footRy - 0.4, 0, Math.PI * 1.0, Math.PI * 1.6);
  ctx.stroke();
  // Column: round, so lit on the left with a reflected edge on the right.
  ctx.fillStyle = hGradient(ctx, -11, 11, [
    [0, '#5a3418'],
    [0.28, '#b27646'],
    [0.55, '#7a4a28'],
    [0.9, '#3a200e'],
    [1, '#55331a'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-8, cy + hem);
  ctx.lineTo(8, cy + hem);
  ctx.lineTo(8.5, footY - 8);
  ctx.quadraticCurveTo(13, footY - 3, 20, footY - 1);
  ctx.lineTo(-20, footY - 1);
  ctx.quadraticCurveTo(-13, footY - 3, -8.5, footY - 8);
  ctx.closePath();
  ctx.fill();
  // A turned ring on the column.
  ctx.fillStyle = hGradient(ctx, -11, 11, [
    [0, '#5a3418'],
    [0.3, '#c8895a'],
    [0.7, '#6a4020'],
    [1, '#2f1a0b'],
  ]);
  roundRect(ctx, -10.5, footY - 15, 21, 4, 2);
  ctx.fill();

  // Cloth drape: sliced into narrow strips from the table's rim to the hem. Each strip is lit by
  // its angle (the right side is darker) plus a wave that makes the folds; the hem is scalloped
  // by the same wave and flares out a little.
  const wave = (a: number) => Math.sin(a * 13 + 0.8) * 0.6 + Math.sin(a * 29 + 2) * 0.15;
  const at = (a: number, f: number): [number, number] => [
    rx * (1 + 0.06 * f) * Math.cos(a),
    cy + ry * (1 + 0.06 * f) * Math.sin(a) + f * hem + wave(a) * 3.2 * f * f,
  ];
  const light = (a: number) => -0.14 + 0.2 * (Math.cos(a) * -0.55 + Math.sin(a) * 0.65);
  const SLICES = 110;
  const strip = (a0: number, a1: number, f0: number, f1: number, fill: string | CanvasGradient) => {
    ctx.beginPath();
    ctx.moveTo(...at(a0, f0));
    ctx.lineTo(...at(a1, f0));
    ctx.lineTo(...at(a1, f1));
    ctx.lineTo(...at(a0, f1));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.strokeStyle = fill;
    ctx.lineWidth = 0.8;
    ctx.fill();
    ctx.stroke();
  };
  for (let i = 0; i < SLICES; i++) {
    const a0 = Math.PI - (i / SLICES) * Math.PI;
    const a1 = Math.PI - ((i + 1) / SLICES) * Math.PI;
    const am = (a0 + a1) / 2;
    const fold = wave(am);
    const top = light(am) + fold * 0.05 - 0.05;
    const bottom = light(am) + fold * 0.2;
    const y0 = at(am, 0)[1];
    const y1 = at(am, 1)[1];
    strip(
      a0,
      a1,
      0,
      1,
      vGradient(ctx, y0, y1, [
        [0, css(PALETTE.cream, top)],
        [1, css(PALETTE.cream, bottom)],
      ]),
    );
    // Colored band near the hem, lit like the cloth.
    strip(a0, a1, 0.56, 0.74, css(theme.accent, light(am) + fold * 0.1 + 0.04, 0.96));
    // Doubled hem: a thin darker turn at the bottom with a lit line above it.
    strip(a0, a1, 0.9, 1, css(PALETTE.cream, light(am) + fold * 0.12 - 0.08));
  }
  // Soft darkness under the tabletop's edge, then the creases.
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) ctx.lineTo(...at(Math.PI - (i / 60) * Math.PI, 0));
  for (let i = 60; i >= 0; i--) ctx.lineTo(...at(Math.PI - (i / 60) * Math.PI, 1));
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = vGradient(ctx, cy, cy + hem + ry, [
    [0, 'rgba(40,15,0,0.3)'],
    [0.55, 'rgba(40,15,0,0)'],
  ]);
  ctx.fillRect(-rx - 6, cy, rx * 2 + 12, hem + ry + 8);
  for (let k = 0; k < 14; k++) {
    // A crease follows where the wave is lowest.
    const a = Math.PI - ((k + 0.5) / 14) * Math.PI;
    ctx.strokeStyle = `rgba(70,35,15,${0.09 + 0.1 * (1 - Math.cos(a)) / 2})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(...at(a, 0.05));
    ctx.quadraticCurveTo(...at(a + 0.02, 0.5), ...at(a, 1));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(...at(a - 0.035, 0.08));
    ctx.lineTo(...at(a - 0.035, 0.95));
    ctx.stroke();
  }
  // The hem's own lip: a thin shadow line along the very bottom and a highlight above it.
  ctx.strokeStyle = 'rgba(60,30,10,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= 80; i++) {
    const [x, y] = at(Math.PI - (i / 80) * Math.PI, 1);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 50; i++) {
    const [x, y] = at(Math.PI - (i / 80) * Math.PI, 0.89);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  // The top: the cloth's rolled edge has thickness, then the flat surface with the accent ring.
  ctx.fillStyle = hGradient(ctx, -rx, rx, [
    [0, css(PALETTE.cream, -0.08)],
    [0.5, css(PALETTE.cream, -0.18)],
    [1, css(PALETTE.cream, -0.42)],
  ]);
  ellipse(ctx, 0, cy + 3.2, rx + 1.2, ry + 1);
  ctx.fill();
  ctx.save();
  ctx.translate(0, cy);
  ctx.scale(1, tilt);
  ctx.fillStyle = radial(
    ctx,
    0,
    0,
    0,
    rx,
    [
      [0, '#ffffff'],
      [0.65, css(PALETTE.cream, 0.03)],
      [1, css(PALETTE.cream, -0.13)],
    ],
    -rx * 0.38,
    -rx * 0.12,
  );
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  // Shade toward the right and back of the top, where the pendant light is weaker.
  ctx.fillStyle = radial(ctx, 0, 0, rx * 0.5, rx, [
    [0, 'rgba(60,30,10,0)'],
    [1, 'rgba(60,30,10,0.1)'],
  ], rx * 0.3, -rx * 0.2);
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = css(theme.accent, 0, 0.85);
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, rx - 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(0, 0, rx - 5.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Highlight along the lit rim and a soft specular on the cloth.
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, cy, rx - 0.5, ry - 0.5, 0, Math.PI * 0.82, Math.PI * 1.35);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ellipse(ctx, -30, cy - ry * 0.45, 22, 2.5);
  ctx.fill();
  // Small vase with a flower at the back of the top.
  const vy = cy - ry * 0.25;
  ctx.fillStyle = 'rgba(40,20,5,0.3)';
  ellipse(ctx, 5, vy + 1.5, 10, 2.8);
  ctx.fill();
  ctx.strokeStyle = '#3f7a30';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, vy - 8);
  ctx.quadraticCurveTo(3, vy - 22, 1, vy - 30);
  ctx.stroke();
  ctx.fillStyle = '#4a8c3a';
  ctx.beginPath();
  ctx.ellipse(-4, vy - 17, 4.5, 2, -0.7, 0, Math.PI * 2);
  ctx.fill();
  const petal = (a: number) => {
    ctx.save();
    ctx.translate(1 + Math.cos(a) * 4.2, vy - 32 + Math.sin(a) * 4.2);
    ctx.rotate(a);
    ctx.fillStyle = radial(ctx, 0, 0, 0, 5, [
      [0, css(theme.accent, 0.3)],
      [1, css(theme.accent, -0.2)],
    ], -1, -1);
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  [0, 1, 2, 3, 4].forEach((i) => petal((i / 5) * Math.PI * 2 - 0.5));
  ctx.fillStyle = radial(ctx, 1, vy - 32, 0, 3, [
    [0, '#ffe98a'],
    [1, '#d9a21b'],
  ], 0.2, vy - 33);
  ctx.beginPath();
  ctx.arc(1, vy - 32, 3, 0, Math.PI * 2);
  ctx.fill();
  // Glass vase: a rounded cylinder with water, a lit left edge and a darker right.
  ctx.fillStyle = hGradient(ctx, -7, 7, [
    [0, 'rgba(150,205,225,0.8)'],
    [0.3, 'rgba(250,255,255,0.95)'],
    [0.75, 'rgba(150,200,215,0.8)'],
    [1, 'rgba(90,140,160,0.85)'],
  ]);
  roundRect(ctx, -6, vy - 14, 12, 15, [2, 2, 5, 5]);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,190,215,0.45)';
  roundRect(ctx, -5, vy - 8, 10, 8.5, [0, 0, 4, 4]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(0, vy - 14, 6, 1.5, 0, 0, Math.PI * 2);
  ctx.stroke();
}

// The chair is seen from above and turned a little toward the viewer: the seat is a skewed
// quad, the back rises from its far-left edge and the front legs are the longest. It faces
// right; the chair on the other side of the table is the same picture flipped.
// Origin (32, 80): the floor under the middle of the seat. Points are in that frame.
export const CHAIR_SEAT: [number, number][] = [
  [-24, -24],
  [-2, -31],
  [24, -22],
  [2, -13],
];
export const CHAIR_BACK: [number, number][] = [
  [-24, -24],
  [-2, -31],
  [-2, -76],
  [-24, -69],
];

// Shrinks a polygon toward its center.
export function insetPoly(poly: [number, number][], f: number): [number, number][] {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  return poly.map(([x, y]) => [cx + (x - cx) * f, cy + (y - cy) * f]);
}

export function polyPath(ctx: Ctx, poly: [number, number][], dy = 0): void {
  ctx.beginPath();
  poly.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y + dy) : ctx.lineTo(x, y + dy)));
  ctx.closePath();
}

const WOOD_LIGHT = '#d29a62';
const WOOD_MID = '#a8683a';

// A bistro chair: four tapered legs in perspective, a seat with real thickness, and a backrest
// with posts, a top rail, a lower rail and spindles. Wood is lit from the left.
export function paintChair(ctx: Ctx): void {
  ctx.translate(32, 80);
  const [p1, p2, p3, p4] = CHAIR_SEAT;
  const seatT = 5;
  // Soft cast shadow to the right and back, plus a darker pool right under the seat.
  floorShadow(ctx, 8, 1, 38, 10, 0.34);
  floorShadow(ctx, 2, 2, 22, 6, 0.3);
  // Legs: back ones first (shorter, in the seat's shade), each with its own contact shadow.
  const leg = (x: number, top: number, bottom: number, back: boolean) => {
    ctx.fillStyle = 'rgba(20,10,0,0.45)';
    ellipse(ctx, x + 1, bottom, 4.2, 1.6);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, x - 3, x + 3, [
      [0, '#b87c4a'],
      [0.35, '#d29a62'],
      [0.75, '#8a5028'],
      [1, '#4a2a14'],
    ]);
    ctx.beginPath();
    ctx.moveTo(x - 2.8, top);
    ctx.lineTo(x + 2.8, top);
    ctx.lineTo(x + 1.8, bottom);
    ctx.lineTo(x - 1.8, bottom);
    ctx.closePath();
    ctx.fill();
    // Occlusion under the seat, stronger at the back.
    ctx.fillStyle = vGradient(ctx, top, bottom, [
      [0, `rgba(25,12,0,${back ? 0.6 : 0.5})`],
      [0.5, `rgba(25,12,0,${back ? 0.3 : 0.1})`],
      [1, `rgba(25,12,0,${back ? 0.2 : 0})`],
    ]);
    ctx.fill();
  };
  leg(p2[0] - 2, p2[1] + seatT - 1, p2[1] + 21, true);
  leg(p1[0] + 2, p1[1] + seatT - 1, p1[1] + 23, true);
  leg(p3[0] - 3, p3[1] + seatT - 1, p3[1] + 23, false);
  leg(p4[0], p4[1] + seatT - 1, p4[1] + 25, false);
  // A side stretcher between the left legs and one between the front legs.
  const bar = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    ctx.strokeStyle = 'rgba(20,10,0,0.35)';
    ctx.lineWidth = w + 1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 + 1, y0 + 1);
    ctx.lineTo(x1 + 1, y1 + 1);
    ctx.stroke();
    ctx.strokeStyle = WOOD_MID;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,225,180,0.4)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - w / 2 + 0.5);
    ctx.lineTo(x1, y1 - w / 2 + 0.5);
    ctx.stroke();
  };
  bar(p1[0] + 2, p1[1] + 14, p4[0], p4[1] + 15, 2.6);
  bar(p4[0], p4[1] + 15, p3[0] - 3, p3[1] + 14, 2.6);

  // Backrest in the plane from the seat's back edge: u runs along the edge, v is height.
  const pt = (u: number, v: number): [number, number] => [-24 + 22 * u, -24 - 7 * u - 45 * v];
  const block = (u0: number, u1: number, v0: number, v1: number, dark = 0): void => {
    ctx.beginPath();
    ctx.moveTo(...pt(u0, v0));
    ctx.lineTo(...pt(u1, v0));
    ctx.lineTo(...pt(u1, v1));
    ctx.lineTo(...pt(u0, v1));
    ctx.closePath();
    const [xa] = pt(u0, v0);
    const [xb] = pt(u1, v0);
    ctx.fillStyle = hGradient(ctx, xa, xb, [
      [0, dark ? '#8a5530' : WOOD_LIGHT],
      [0.4, dark ? '#74452a' : '#bb7e4c'],
      [1, dark ? '#4a2a14' : '#7a4528'],
    ]);
    ctx.fill();
  };
  // Dark inside of the back, so the gaps between spindles read as depth.
  ctx.fillStyle = 'rgba(20,10,0,0.3)';
  ctx.beginPath();
  ctx.moveTo(...pt(0.08, 0.2));
  ctx.lineTo(...pt(0.92, 0.2));
  ctx.lineTo(...pt(0.92, 0.84));
  ctx.lineTo(...pt(0.08, 0.84));
  ctx.closePath();
  ctx.fill();
  // Spindles with a lit left edge.
  [0.3, 0.5, 0.7].forEach((u) => {
    block(u - 0.065, u + 0.065, 0.2, 0.86);
    ctx.strokeStyle = 'rgba(255,230,190,0.55)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(...pt(u - 0.06, 0.22));
    ctx.lineTo(...pt(u - 0.06, 0.85));
    ctx.stroke();
  });
  // Lower rail and posts.
  block(0, 1, 0.1, 0.24);
  block(0, 0.14, 0, 1);
  block(0.86, 1, 0, 1);
  // Top rail: thick, with its upper face catching the light.
  block(-0.01, 1.01, 0.84, 1);
  ctx.beginPath();
  ctx.moveTo(...pt(-0.01, 1));
  ctx.lineTo(...pt(1.01, 1));
  ctx.lineTo(pt(1.01, 1)[0] + 3, pt(1.01, 1)[1] - 2);
  ctx.lineTo(pt(-0.01, 1)[0] + 3, pt(-0.01, 1)[1] - 2);
  ctx.closePath();
  ctx.fillStyle = '#e8b987';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,215,0.7)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // Wood grain on the posts and rails (faint, along the length).
  ctx.strokeStyle = 'rgba(60,30,10,0.25)';
  ctx.lineWidth = 0.6;
  [0.05, 0.095, 0.93, 0.96].forEach((u) => {
    ctx.beginPath();
    ctx.moveTo(...pt(u, 0.04));
    ctx.quadraticCurveTo(pt(u + 0.01, 0.5)[0], pt(u + 0.01, 0.5)[1], ...pt(u, 0.96));
    ctx.stroke();
  });
  // Shade where the back meets the seat.
  ctx.fillStyle = vGradient(ctx, -34, -24, [
    [0, 'rgba(20,10,0,0)'],
    [1, 'rgba(20,10,0,0.35)'],
  ]);
  ctx.beginPath();
  ctx.moveTo(...pt(0, 0));
  ctx.lineTo(...pt(1, 0));
  ctx.lineTo(...pt(1, 0.2));
  ctx.lineTo(...pt(0, 0.2));
  ctx.closePath();
  ctx.fill();

  // Seat edge faces (thickness): the left-front face catches the light, the right one is darker.
  const face = (a: [number, number], b: [number, number], c0: string, c1: string) => {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(b[0], b[1] + seatT);
    ctx.lineTo(a[0], a[1] + seatT);
    ctx.closePath();
    ctx.fillStyle = hGradient(ctx, a[0], b[0], [
      [0, c0],
      [1, c1],
    ]);
    ctx.fill();
    ctx.strokeStyle = c1;
    ctx.lineWidth = 0.6;
    ctx.stroke();
  };
  face(p1, p4, '#a8683a', '#8a5028');
  face(p4, p3, '#6e4020', '#3d2210');
  // Underside shade on both faces and a thin dark line at the bottom.
  ctx.fillStyle = 'rgba(20,10,0,0.35)';
  ctx.beginPath();
  ctx.moveTo(p1[0], p1[1] + seatT - 1.5);
  ctx.lineTo(p4[0], p4[1] + seatT - 1.5);
  ctx.lineTo(p3[0], p3[1] + seatT - 1.5);
  ctx.lineTo(p3[0], p3[1] + seatT);
  ctx.lineTo(p4[0], p4[1] + seatT);
  ctx.lineTo(p1[0], p1[1] + seatT);
  ctx.closePath();
  ctx.fill();
  // Seat top with softened corners, lit from the back-left.
  ctx.save();
  polyPath(ctx, CHAIR_SEAT);
  ctx.fillStyle = vGradient(ctx, -31, -13, [
    [0, '#d9a56e'],
    [1, '#b87c4a'],
  ]);
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#c58a56';
  ctx.stroke();
  polyPath(ctx, CHAIR_SEAT);
  ctx.clip();
  // Grain follows the board direction (back edge).
  ctx.strokeStyle = 'rgba(90,48,20,0.3)';
  ctx.lineWidth = 0.6;
  for (let i = 1; i < 9; i++) {
    const f = i / 9;
    ctx.beginPath();
    ctx.moveTo(p1[0] + (p4[0] - p1[0]) * f, p1[1] + (p4[1] - p1[1]) * f);
    ctx.quadraticCurveTo(
      (p1[0] + p4[0]) / 2 + (p2[0] - p1[0]) * 0.5 + (f - 0.5) * 4,
      (p1[1] + p4[1]) / 2 + (p2[1] - p1[1]) * 0.5,
      p2[0] + (p3[0] - p2[0]) * f,
      p2[1] + (p3[1] - p2[1]) * f,
    );
    ctx.stroke();
  }
  // A soft light falloff to the right and front.
  ctx.fillStyle = hGradient(ctx, -24, 24, [
    [0, 'rgba(255,235,200,0.22)'],
    [0.6, 'rgba(255,235,200,0)'],
    [1, 'rgba(40,20,5,0.18)'],
  ]);
  ctx.fillRect(-26, -33, 52, 22);
  ctx.restore();
  // Lit edge along the left and back, thin shadow line along the front edges.
  ctx.strokeStyle = 'rgba(255,240,215,0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(p4[0], p4[1]);
  ctx.lineTo(p1[0], p1[1]);
  ctx.lineTo(p2[0], p2[1]);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60,30,10,0.4)';
  ctx.beginPath();
  ctx.moveTo(p4[0], p4[1]);
  ctx.lineTo(p3[0], p3[1]);
  ctx.stroke();
}

// Texture origin is the bottom middle of the pot (55, 146).
export function paintPlant(ctx: Ctx): void {
  ctx.translate(55, 146);
  const random = seeded(3);
  floorShadow(ctx, 8, 1, 36, 7, 0.4);
  // Leaves, darker at the back; each is lit on its left half and shaded on its right, with a midrib.
  for (let i = 0; i < 16; i++) {
    const angle = -Math.PI / 2 + (random() - 0.5) * 2.4;
    const length = 50 + random() * 40;
    const back = i < 8;
    ctx.save();
    ctx.translate(0, -52);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillStyle = hGradient(ctx, -14, 14, [
      [0, back ? '#4f9040' : '#86d264'],
      [0.5, back ? '#3a7a30' : '#5cae44'],
      [1, back ? '#1f4a1c' : '#2f6a28'],
    ]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(14, -length * 0.55, 0, -length);
    ctx.quadraticCurveTo(-14, -length * 0.55, 0, 0);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, -length, 0, [
      [0, 'rgba(20,50,15,0.25)'],
      [0.5, 'rgba(20,50,15,0)'],
      [1, 'rgba(10,25,8,0.35)'],
    ]);
    ctx.fill();
    ctx.strokeStyle = back ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(0, -length + 6);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,60,15,0.25)';
    ctx.lineWidth = 0.8;
    [0.3, 0.5, 0.7].forEach((f) => {
      ctx.beginPath();
      ctx.moveTo(0, -length * f);
      ctx.lineTo(7 * (1 - f * 0.6), -length * f - 8);
      ctx.moveTo(0, -length * f);
      ctx.lineTo(-7 * (1 - f * 0.6), -length * f - 8);
      ctx.stroke();
    });
    ctx.restore();
  }
  // Soil seen from above inside the rim.
  // Terracotta pot: round, lit on the left, with a thick rim and a dark band under it.
  ctx.fillStyle = hGradient(ctx, -30, 30, [
    [0, '#8a4325'],
    [0.3, '#e0825a'],
    [0.62, '#b85c36'],
    [1, '#5e2c16'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-28, -56);
  ctx.lineTo(28, -56);
  ctx.lineTo(20, -3);
  ctx.quadraticCurveTo(0, 3, -20, -3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -52, -40, [
    [0, 'rgba(30,10,0,0.4)'],
    [1, 'rgba(30,10,0,0)'],
  ]);
  ctx.fillRect(-27, -52, 54, 12);
  ctx.fillStyle = vGradient(ctx, -62, -48, [
    [0, '#f09a6a'],
    [0.5, '#c56a40'],
    [1, '#8a4020'],
  ]);
  roundRect(ctx, -33, -62, 66, 13, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,230,200,0.5)';
  ctx.fillRect(-30, -62, 60, 1.5);
  ctx.fillStyle = hGradient(ctx, 20, 33, [
    [0, 'rgba(0,0,0,0)'],
    [1, 'rgba(30,10,0,0.3)'],
  ]);
  ctx.fillRect(20, -62, 13, 13);
}

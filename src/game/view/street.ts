import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { ICON_COLORS, SIZE as ICON_SIZE, paintForeground } from '../../../tools/icon/paint';
import { CROSSWALK, DOOR_WIDTH, DOOR_X, DRIVEWAYS, FRONT, PAINTED, STREET, WING_DRIVEWAYS } from './layout';
import { type Ctx, addArt, addWideArt, css, ellipse, floorShadow, hGradient, paintTexture, radial, rgba, roundRect, seeded, vGradient } from './paint';
import { drawLines, fitName, nameKey, signText } from './nameArt';
import type { StreetTheme } from './streetThemes';

// The front of the restaurant and the street, painted like the room (2D canvas into textures):
// - the ground: the threshold, the pavement, the curb, the road and the far pavement, behind
//   everyone;
// - the front wall, cut low like a doll's house, in front of people inside and behind people
//   outside (depth = its face);
// - street furniture (lamps, a tree, a planter, a bin, bollards), each sorted by where it stands.

const GROUND_TOP = FRONT.capTop - 6;
// The ground (pavement, road, far pavement) runs across the whole world, wider than the building.
const X0 = PAINTED.left;
const X1 = PAINTED.right;
const WORLD_W = X1 - X0;
const FACADE_TOP = FRONT.capTop - 46;
const DOOR_LEFT = DOOR_X - DOOR_WIDTH / 2;
const DOOR_RIGHT = DOOR_X + DOOR_WIDTH / 2;
const POST = 18;
// The restaurant's sign on the front wall, right of the door.
const SIGN = { left: 455, right: 815, top: FRONT.faceTop + 7, bottom: FRONT.faceBottom - 17 } as const;
const CENTER_LINE = (STREET.roadTop + STREET.roadBottom) / 2;
// The floor's vanishing point (see room.ts): pavement joints run toward it too.
const VANISH = { x: GAME_WIDTH / 2, y: -700 };

// Two lamps in front of the restaurant, one by each plot beside it.
export const LAMPS = [-700, 590, 868, 1600];
export const TREE = { x: 985, y: 1318 } as const;
const PLANTER = { x: 110, y: 1180 } as const;
const BIN = { x: 520, y: 1332 } as const;
// On the far pavement, clear of the driveways and the zebra.
const BOLLARDS = [250, 450, 640, 860];

// Texture key prefix, shared with the surroundings that mirror the pavement and the front wall
// past the world's edges.
export const streetKey = (street: StreetTheme) => `street-${street.facadeColor.toString(16)}-${street.pavingA.toString(16)}-${street.road}`;
export const FACADE_TEXTURE_TOP = FACADE_TOP;

// The street's tree and lamp as textures for other places (the parking wings). Origins: the tree's foot (150, 345),
// the lamp's foot (60, 350).
export function streetTreeTexture(scene: Phaser.Scene, street: StreetTheme): string {
  return paintTexture(scene, `street-tree-${street.tree.kind}-${street.tree.leaf.toString(16)}`, 300, 360, (ctx) => paintTree(ctx, street));
}

export function streetLampTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'street-lamp', 120, 360, paintLamp);
}

// The name board's centre and size in the world, and where the name sits on it (right of the emblem).
export const SIGN_BOARD = { x: (SIGN.left + SIGN.right) / 2, y: (SIGN.top + SIGN.bottom) / 2, left: SIGN.left, top: SIGN.top, width: SIGN.right - SIGN.left, height: SIGN.bottom - SIGN.top };

// The raised gold letters of the restaurant's name, painted in world coordinates (the board's lamps give them their light).
function paintSignName(ctx: Ctx, name: string | null): void {
  const { left, right, top, bottom } = SIGN;
  const ey = (top + bottom) / 2;
  const textX = (left + 62 + right) / 2;
  const maxWidth = right - left - 62 - 26;
  const weight = '600';
  const text = signText(name);
  const layout = fitName(ctx, text, { weight, maxSize: 34, minSize: 15, maxWidth, maxHeight: bottom - top - 12, maxLines: 2 });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawLines(ctx, layout, weight, textX, ey + 1, maxWidth, (line, x, y, size) => {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(line, x + 1.5, y + 2);
    ctx.fillStyle = vGradient(ctx, y - size * 0.45, y + size * 0.45, [
      [0, '#fff1c2'],
      [0.5, '#f0c560'],
      [1, '#b8862b'],
    ]);
    ctx.fillText(line, x, y);
  });
}

// The name on the facade's board, a transparent texture the size of the board (origin: its top left corner).
export function nameBoardTexture(scene: Phaser.Scene, name: string | null): string {
  return paintTexture(scene, nameKey('name-board', name), SIGN.right - SIGN.left, SIGN.bottom - SIGN.top, (ctx) => {
    ctx.translate(-SIGN.left, -SIGN.top);
    paintSignName(ctx, name);
  });
}

// Room around the board in the preview texture, for its shadow and top face.
export const SIGN_PREVIEW_MARGIN = 24;

// The whole board with a name, for the naming dialog's preview; it looks exactly like the facade's sign.
export function signPreviewTexture(scene: Phaser.Scene, name: string | null): string {
  const margin = SIGN_PREVIEW_MARGIN;
  return paintTexture(scene, nameKey('name-preview', name), SIGN.right - SIGN.left + margin * 2, SIGN.bottom - SIGN.top + margin * 2, (ctx) => {
    ctx.translate(margin - SIGN.left, margin - SIGN.top);
    paintSignBoard(ctx);
    paintSignName(ctx, name);
  });
}

export function drawStreet(scene: Phaser.Scene, street: StreetTheme): void {
  const key = streetKey(street);
  const groundHeight = STREET.bottom - GROUND_TOP;
  addWideArt(scene, `${key}-ground`, X0, X1, GROUND_TOP, groundHeight, (ctx) => paintGround(ctx, street)).forEach((image) => image.setDepth(-995));
  const facadeHeight = FRONT.faceBottom + 6 - FACADE_TOP;
  addArt(scene, 0, FACADE_TOP, paintTexture(scene, `${key}-facade`, GAME_WIDTH, facadeHeight, (ctx) => paintFacade(ctx, street)), 0, 0).setDepth(
    FRONT.faceTop,
  );

  const lamp = paintTexture(scene, 'street-lamp', 120, 360, paintLamp);
  LAMPS.forEach((x) => addArt(scene, x, STREET.curb - 8, lamp, 60, 350).setDepth(STREET.curb - 8));
  const tree = paintTexture(scene, `street-tree-${street.tree.kind}-${street.tree.leaf.toString(16)}`, 300, 360, (ctx) => paintTree(ctx, street));
  addArt(scene, TREE.x, TREE.y, tree, 150, 345).setDepth(TREE.y);
  const planter = paintTexture(scene, `street-planter-${street.trim.toString(16)}`, 190, 110, (ctx) => paintPlanter(ctx, street));
  addArt(scene, PLANTER.x, PLANTER.y, planter, 95, 100).setDepth(PLANTER.y);
  addArt(scene, BIN.x, BIN.y, paintTexture(scene, 'street-bin', 60, 90, paintBin), 30, 84).setDepth(BIN.y);
  const bollard = paintTexture(scene, 'street-bollard', 40, 70, paintBollard);
  BOLLARDS.forEach((x) => addArt(scene, x, STREET.bottom - 22, bollard, 20, 64).setDepth(STREET.bottom - 22));
}

// --- Ground ------------------------------------------------------------------------------

function paintGround(ctx: Ctx, street: StreetTheme): void {
  ctx.translate(0, -GROUND_TOP);
  paintThreshold(ctx, street);
  paintPavement(ctx, street, STREET.pavementTop, STREET.curb);
  // The front wall shades the pavement next to it.
  ctx.fillStyle = vGradient(ctx, STREET.pavementTop, STREET.pavementTop + 46, [
    [0, 'rgba(25,15,5,0.42)'],
    [1, 'rgba(25,15,5,0)'],
  ]);
  ctx.fillRect(X0, STREET.pavementTop, WORLD_W, 46);
  paintTreePit(ctx);
  paintCurb(ctx, STREET.curb, true);
  paintRoad(ctx, street);
  paintCurb(ctx, STREET.roadBottom, false);
  paintPavement(ctx, street, STREET.roadBottom + 12, STREET.bottom);
  paintDriveway(ctx, DRIVEWAYS.left.from, DRIVEWAYS.left.to);
  paintDriveway(ctx, DRIVEWAYS.right.from, DRIVEWAYS.right.to);
  paintDriveway(ctx, WING_DRIVEWAYS.left.from, WING_DRIVEWAYS.left.to);
  paintDriveway(ctx, WING_DRIVEWAYS.right.from, WING_DRIVEWAYS.right.to);
}

// A lowered curb and a concrete apron across the far pavement, into the parking lot.
function paintDriveway(ctx: Ctx, from: number, to: number): void {
  const top = STREET.roadBottom;
  const bottom = STREET.bottom;
  ctx.fillStyle = vGradient(ctx, top, bottom, [
    [0, '#bdb9b0'],
    [0.15, '#aaa69d'],
    [1, '#9c988f'],
  ]);
  ctx.fillRect(from, top, to - from, bottom - top);
  // Expansion joints and tyre marks.
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(from, top + 12, to - from, 2);
  for (let x = from + 60; x < to - 20; x += 60) ctx.fillRect(x, top + 12, 2, bottom - top - 12);
  ctx.fillStyle = 'rgba(30,30,30,0.08)';
  [0.3, 0.7].forEach((f) => ctx.fillRect(from + (to - from) * f - 14, top, 28, bottom - top));
  // Ramps down at both ends.
  [from, to].forEach((x, i) => {
    ctx.fillStyle = hGradient(ctx, x - 14, x + 14, i === 0 ? [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.22)']] : [[0, 'rgba(0,0,0,0.22)'], [1, 'rgba(0,0,0,0)']]);
    ctx.fillRect(x - 14, top, 28, bottom - top);
  });
}

// The floor runs out through the door onto a stone sill and a step down to the pavement.
function paintThreshold(ctx: Ctx, street: StreetTheme): void {
  ctx.fillStyle = css(street.pavingA, -0.15);
  ctx.fillRect(0, GROUND_TOP, GAME_WIDTH, STREET.pavementTop - GROUND_TOP);
  const stepTop = FRONT.faceBottom - 30;
  ctx.fillStyle = vGradient(ctx, GROUND_TOP, stepTop, [
    [0, css(street.trim, -0.35)],
    [0.25, css(street.trim, -0.12)],
    [1, css(street.trim, -0.22)],
  ]);
  ctx.fillRect(DOOR_LEFT, GROUND_TOP, DOOR_WIDTH, stepTop - GROUND_TOP);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = DOOR_LEFT + 50; x < DOOR_RIGHT; x += 50) ctx.fillRect(x, GROUND_TOP, 2, stepTop - GROUND_TOP);
  // Step: top surface and a lit front edge.
  ctx.fillStyle = vGradient(ctx, stepTop, FRONT.faceBottom - 8, [
    [0, css(street.trim, -0.12)],
    [1, css(street.trim, 0.05)],
  ]);
  ctx.fillRect(DOOR_LEFT - 6, stepTop, DOOR_WIDTH + 12, FRONT.faceBottom - 8 - stepTop);
  ctx.fillStyle = vGradient(ctx, FRONT.faceBottom - 8, FRONT.faceBottom + 4, [
    [0, css(street.trim, -0.2)],
    [1, css(street.trim, -0.45)],
  ]);
  ctx.fillRect(DOOR_LEFT - 6, FRONT.faceBottom - 8, DOOR_WIDTH + 12, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(DOOR_LEFT - 6, FRONT.faceBottom - 9, DOOR_WIDTH + 12, 2);
  // Door mat on the step.
  ctx.fillStyle = vGradient(ctx, stepTop + 6, stepTop + 20, [
    [0, '#5a4636'],
    [1, '#3e2f24'],
  ]);
  roundRect(ctx, DOOR_X - 50, stepTop + 5, 100, 15, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,190,0.25)';
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1.5;
  roundRect(ctx, DOOR_X - 45, stepTop + 8, 90, 9, 3);
  ctx.stroke();
  ctx.setLineDash([]);
}

// x at height y of a line that crosses the pavement's top edge at x0 (lines run to VANISH).
function perspectiveX(x0: number, y0: number, y: number): number {
  return VANISH.x + ((x0 - VANISH.x) * (y - VANISH.y)) / (y0 - VANISH.y);
}

function paintPavement(ctx: Ctx, street: StreetTheme, top: number, bottom: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(X0, top, WORLD_W, bottom - top);
  ctx.clip();
  const random = seeded(Math.round(top));
  // Everything below is laid over dark joints: each stone is a little proud of them, lit on its
  // upper left and shaded on its lower right, so the paving has real relief.
  ctx.fillStyle = css(street.pavingA, -0.52);
  ctx.fillRect(X0, top, WORLD_W, bottom - top);

  if (street.paving === 'slabs') {
    // Large square slabs; joints along the street are level, the others run to the vanishing point.
    const rowHeight = 46;
    for (let y = top, row = 0; y < bottom; y += rowHeight, row++) {
      const offset = row % 2 === 0 ? 0 : 45;
      for (let x0 = X0 - 540 + offset; x0 < X1 + 540; x0 += 90) {
        const a = perspectiveX(x0, top, y);
        const b = perspectiveX(x0 + 90, top, y);
        const c = perspectiveX(x0 + 90, top, y + rowHeight);
        const d = perspectiveX(x0, top, y + rowHeight);
        if (b < X0 - 10 || a > X1 + 10) continue;
        const tone = (random() - 0.5) * 0.1;
        const color = row % 3 === 1 ? street.pavingB : street.pavingA;
        const quad = (g: number) => {
          ctx.beginPath();
          ctx.moveTo(a + g, y + g);
          ctx.lineTo(b - g, y + g);
          ctx.lineTo(c - g, y + rowHeight - g);
          ctx.lineTo(d + g, y + rowHeight - g);
          ctx.closePath();
        };
        // Shadow in the joint on the lower right.
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.save();
        ctx.translate(1.5, 2);
        quad(2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = vGradient(ctx, y, y + rowHeight, [
          [0, css(color, tone + 0.1)],
          [0.5, css(color, tone + 0.02)],
          [1, css(color, tone - 0.09)],
        ]);
        quad(1.8);
        ctx.fill();
        // Slightly domed: a soft light on the upper left half.
        ctx.save();
        quad(1.8);
        ctx.clip();
        ctx.fillStyle = radial(ctx, a + (b - a) * 0.3, y + rowHeight * 0.3, 2, (b - a) * 0.8, [
          [0, 'rgba(255,255,255,0.12)'],
          [1, 'rgba(255,255,255,0)'],
        ]);
        ctx.fillRect(a - 4, y, b - a + 8, rowHeight);
        ctx.restore();
        // Lit top and left edges, dark bottom and right edges.
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = 'rgba(255,255,255,0.32)';
        ctx.beginPath();
        ctx.moveTo(d + 2.2, y + rowHeight - 2.4);
        ctx.lineTo(a + 2.2, y + 2.2);
        ctx.lineTo(b - 2.4, y + 2.2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.moveTo(b - 2, y + 2.8);
        ctx.lineTo(c - 2.2, y + rowHeight - 2.2);
        ctx.lineTo(d + 2.8, y + rowHeight - 2.2);
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)';
          ellipse(ctx, a + 8 + random() * (b - a - 16), y + 8 + random() * (rowHeight - 16), 2 + random() * 4, 1.5 + random() * 2);
          ctx.fill();
        }
      }
    }
  } else if (street.paving === 'cobbles') {
    // Rounded setts in staggered rows, each domed and lit from above left.
    const rowHeight = 17;
    for (let y = top, row = 0; y < bottom + rowHeight; y += rowHeight, row++) {
      for (let x = row % 2 === 0 ? X0 - 10 : X0 + 2; x < X1 + 20; ) {
        const w = 20 + random() * 8;
        const color = random() < 0.5 ? street.pavingA : street.pavingB;
        const tone = (random() - 0.5) * 0.16;
        // Shadow in the joint, lower right.
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        roundRect(ctx, x + 2.6, y + 3.4, w - 3, rowHeight - 3, 6);
        ctx.fill();
        ctx.fillStyle = radial(
          ctx,
          x + w * 0.5,
          y + rowHeight * 0.55,
          1,
          w * 0.62,
          [
            [0, css(color, tone + 0.3)],
            [0.5, css(color, tone + 0.04)],
            [1, css(color, tone - 0.34)],
          ],
          x + w * 0.36,
          y + rowHeight * 0.3,
        );
        roundRect(ctx, x + 1.2, y + 1.4, w - 3, rowHeight - 3, 6);
        ctx.fill();
        // Bright rim on the upper left edge.
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(x + 7.2, y + 7.6, 5.4, Math.PI, Math.PI * 1.5);
        ctx.lineTo(x + w - 8, y + 2.2);
        ctx.stroke();
        for (let i = 0; i < 2; i++) {
          ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)';
          ellipse(ctx, x + 5 + random() * (w - 10), y + 4 + random() * (rowHeight - 8), 1.5 + random() * 2, 1 + random());
          ctx.fill();
        }
        x += w;
      }
    }
  } else if (street.paving === 'bricks') {
    const rowHeight = 22;
    for (let y = top, row = 0; y < bottom; y += rowHeight, row++) {
      for (let x = row % 2 === 0 ? X0 - 24 : X0; x < X1; x += 48) {
        const color = random() < 0.35 ? street.pavingB : street.pavingA;
        const tone = (random() - 0.5) * 0.1;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        roundRect(ctx, x + 2.5, y + 3, 45, rowHeight - 3, 2);
        ctx.fill();
        ctx.fillStyle = vGradient(ctx, y, y + rowHeight, [
          [0, css(color, tone + 0.14)],
          [0.5, css(color, tone + 0.02)],
          [1, css(color, tone - 0.12)],
        ]);
        roundRect(ctx, x + 1.5, y + 1.5, 45, rowHeight - 3, 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.fillRect(x + 2.5, y + 1.5, 43, 1.4);
        ctx.fillRect(x + 1.5, y + 2.5, 1.4, rowHeight - 5);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(x + 3, y + rowHeight - 3.2, 43, 1.6);
        ctx.fillRect(x + 45, y + 3, 1.6, rowHeight - 5);
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)';
          ctx.fillRect(x + 4 + random() * 38, y + 4 + random() * (rowHeight - 8), 3, 2);
        }
      }
    }
  } else if (street.paving === 'waves') {
    // Black and white stone waves, like a seaside promenade, set in a mosaic of small stones.
    ctx.fillStyle = css(street.pavingA);
    ctx.fillRect(X0, top, WORLD_W, bottom - top);
    ctx.fillStyle = css(street.pavingB);
    for (let band = top - 40; band < bottom + 40; band += 62) {
      ctx.beginPath();
      for (let x = X0; x <= X1; x += 8) {
        const y = band + Math.sin((x / 150) * Math.PI * 2) * 15;
        if (x === X0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = X1; x >= X0; x -= 8) ctx.lineTo(x, band + 24 + Math.sin((x / 150) * Math.PI * 2 + 0.5) * 15);
      ctx.closePath();
      ctx.fill();
    }
    // The tiny stones of the mosaic, each with a lit top and a dark underside.
    for (let i = 0; i < 3400; i++) {
      const sx = (X0 + random() * WORLD_W);
      const sy = top + random() * (bottom - top);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(sx + 1, sy + 1.5, 3.4, 2.4);
      ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)';
      ctx.fillRect(sx, sy, 3.2, 2.2);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(sx, sy, 3.2, 0.8);
    }
    // A fine dark line along every wave edge.
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.6;
    for (let band = top - 40; band < bottom + 40; band += 62) {
      [0, 24].forEach((off, k) => {
        ctx.beginPath();
        for (let x = X0; x <= X1; x += 8) {
          const y = band + off + Math.sin((x / 150) * Math.PI * 2 + k * 0.5) * 15;
          if (x === X0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
    }
  }
  // A soft gradient over everything: darker under the front wall, lighter toward the street.
  ctx.fillStyle = vGradient(ctx, top, bottom, [
    [0, 'rgba(0,0,0,0.06)'],
    [1, 'rgba(255,255,255,0.04)'],
  ]);
  ctx.fillRect(X0, top, WORLD_W, bottom - top);
  ctx.restore();
}

// A tree pit with a cast iron grate set into the stone, lower than the paving around it.
function paintTreePit(ctx: Ctx): void {
  const w = 120;
  const h = 34;
  const x = TREE.x - w / 2;
  const y = TREE.y - h + 6;
  // The stone frame, lit on its upper left.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 7, 5);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, y - 4, y + h + 2, [
    [0, '#cfc9bc'],
    [1, '#8f897d'],
  ]);
  roundRect(ctx, x - 4, y - 4, w + 8, h + 7, 5);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, y, y + h, [
    [0, '#1a1410'],
    [1, '#3a2d22'],
  ]);
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  // The grate bars, each lit on its left and top.
  const bars = 10;
  for (let i = 0; i < bars; i++) {
    const bx = x + 4 + (i * (w - 8)) / bars;
    ctx.fillStyle = hGradient(ctx, bx, bx + 8, [
      [0, '#6b6965'],
      [0.35, '#45433f'],
      [1, '#1e1d1b'],
    ]);
    ctx.fillRect(bx, y + 2, 8.5, h - 4);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(bx, y + 2, 1.4, h - 4);
  }
  ctx.fillStyle = vGradient(ctx, y, y + h, [
    [0, '#5a5854'],
    [1, '#2a2927'],
  ]);
  ctx.fillRect(x + 2, y + h / 2 - 2, w - 4, 4);
  ctx.strokeStyle = '#2c2a28';
  ctx.lineWidth = 3;
  roundRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 3);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(x + 3, y + 1, w - 6, 1.4);
  // Soil in the round opening for the trunk.
  ctx.fillStyle = radial(ctx, TREE.x + 4, y + h / 2, 0, 20, [
    [0, '#4a3624'],
    [1, '#241a12'],
  ]);
  ellipse(ctx, TREE.x + 2, y + h / 2, 18, 9);
  ctx.fill();
}

// A granite curb block: its top, and its vertical face down to the road when it faces the viewer.
function paintCurb(ctx: Ctx, y: number, withFace: boolean): void {
  const topH = 10;
  const faceH = 12;
  const block = 150;
  // Top face: a lit slab, brighter at its outer lip.
  ctx.fillStyle = vGradient(ctx, y, y + topH, [
    [0, '#d4d0c7'],
    [0.5, '#e8e5de'],
    [1, '#f1eee8'],
  ]);
  ctx.fillRect(X0, y, WORLD_W, topH);
  // Fine grain of the granite.
  const random = seeded(Math.round(y));
  for (let i = 0; i < 520; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.18)';
    ctx.fillRect((X0 + random() * WORLD_W), y + random() * (withFace ? topH : topH + 1), 1.6, 1.2);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(X0, y + topH - 1.6, WORLD_W, 1.6);
  if (withFace) {
    // Vertical face: shaded under the lip, darker toward the gutter.
    ctx.fillStyle = vGradient(ctx, y + topH, y + topH + faceH, [
      [0, '#a8a499'],
      [0.35, '#8d897f'],
      [1, '#5d5a53'],
    ]);
    ctx.fillRect(X0, y + topH, WORLD_W, faceH);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(X0, y + topH, WORLD_W, 2);
    // Wear and a few chips.
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.1)';
      ctx.fillRect((X0 + random() * WORLD_W), y + topH + 2 + random() * (faceH - 3), 2, 1.3);
    }
  }
  // Joints between the blocks, with a chamfered lit edge on one side.
  for (let x = 120 + Math.ceil((X0 - 120) / block) * block; x < X1; x += block) {
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(x, y, 2, topH + (withFace ? faceH : 0));
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(x + 2, y, 1.2, topH);
  }
}

// A gutter pan along a curb: a concrete channel lower than the road, with the curb's shadow in it.
function paintGutter(ctx: Ctx, y: number, nearCurb: boolean): void {
  const h = 11;
  ctx.fillStyle = vGradient(ctx, y, y + h, nearCurb ? [[0, '#6b6962'], [1, '#8f8c84']] : [[0, '#8f8c84'], [1, '#6b6962']]);
  ctx.fillRect(X0, y, WORLD_W, h);
  // The lip where the road meets the pan, lit.
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(X0, nearCurb ? y + h - 1.4 : y, WORLD_W, 1.4);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(X0, nearCurb ? y + h : y - 1.4, WORLD_W, 1.4);
  // Joints in the concrete.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let x = X0 + 80; x < X1; x += 150) ctx.fillRect(x, y, 1.6, h);
  // The curb's shadow lies on the pan (light from the upper left, so strongest next to the face).
  if (nearCurb) {
    ctx.fillStyle = vGradient(ctx, y, y + 8, [
      [0, 'rgba(0,0,0,0.45)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(X0, y, WORLD_W, 8);
  }
  // Soft shade on the road beside the pan.
  ctx.fillStyle = vGradient(ctx, nearCurb ? y + h : y - 14, nearCurb ? y + h + 14 : y, nearCurb ? [[0, 'rgba(0,0,0,0.28)'], [1, 'rgba(0,0,0,0)']] : [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.22)']]);
  ctx.fillRect(X0, nearCurb ? y + h : y - 14, WORLD_W, 14);
}

function paintRoad(ctx: Ctx, street: StreetTheme): void {
  const top = STREET.roadTop;
  const bottom = STREET.roadBottom;
  const random = seeded(11);
  const asphalt = street.road !== 'cobbles';
  if (!asphalt) {
    paintPavement(ctx, { ...street, paving: 'cobbles', pavingA: 0x56524e, pavingB: 0x45413d }, top, bottom);
  } else {
    ctx.fillStyle = vGradient(ctx, top, bottom, [
      [0, '#4b4c4f'],
      [0.5, '#56575a'],
      [1, '#4a4b4e'],
    ]);
    ctx.fillRect(X0, top, WORLD_W, bottom - top);
    // Large soft mottling: asphalt is never one even grey.
    for (let i = 0; i < 40; i++) {
      const x = (X0 + random() * WORLD_W);
      const y = top + random() * (bottom - top);
      const r = 40 + random() * 90;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1.8, 0.5);
      ctx.fillStyle = radial(ctx, 0, 0, 0, r, [
        [0, random() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)'],
        [1, 'rgba(0,0,0,0)'],
      ]);
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
    // Aggregate: thousands of tiny light and dark grains, some with a lit top.
    for (let i = 0; i < 11000; i++) {
      const gx = (X0 + random() * WORLD_W);
      const gy = top + random() * (bottom - top);
      const light = random() < 0.5;
      ctx.fillStyle = light ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)';
      ctx.fillRect(gx, gy, 1.5 + random() * 1.8, 1.2);
      if (light && random() < 0.3) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(gx + 0.6, gy + 1.2, 2, 0.8);
      }
    }
    // Patches of newer asphalt: slightly darker, with soft ragged edges.
    [
      [380, top + 40, 190, 52],
      [60, top + 190, 130, 36],
      [880, top + 150, 150, 60],
    ].forEach(([px, py, pw, ph]) => {
      ctx.save();
      ctx.translate(px + pw / 2, py + ph / 2);
      ctx.scale(1, ph / pw);
      ctx.fillStyle = radial(ctx, 0, 0, pw * 0.2, pw / 2, [
        [0, 'rgba(14,14,16,0.16)'],
        [0.8, 'rgba(14,14,16,0.1)'],
        [1, 'rgba(14,14,16,0)'],
      ]);
      ctx.fillRect(-pw / 2, -pw / 2, pw, pw);
      ctx.restore();
    });
    // Soft stains of oil.
    for (let i = 0; i < 7; i++) {
      const x = (X0 + random() * WORLD_W);
      const y = top + 30 + random() * (bottom - top - 60);
      const r = 30 + random() * 50;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.35);
      ctx.fillStyle = radial(ctx, 0, 0, 0, r, [
        [0, 'rgba(15,15,18,0.16)'],
        [1, 'rgba(15,15,18,0)'],
      ]);
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
    // Cracks: a dark line with a light edge beside it, so they read as cuts into the surface.
    for (let i = 0; i < 6; i++) {
      let x = (X0 + random() * WORLD_W);
      let y = top + 30 + random() * (bottom - top - 60);
      const pts: [number, number][] = [[x, y]];
      for (let s = 0; s < 7; s++) {
        x += 8 + random() * 14;
        y += (random() - 0.5) * 11;
        pts.push([x, y]);
      }
      [[1.2, 0, 'rgba(255,255,255,0.12)'], [0, 0, 'rgba(10,10,12,0.5)']].forEach(([dy, , color], k) => {
        ctx.strokeStyle = color as string;
        ctx.lineWidth = k === 0 ? 1 : 1.3;
        ctx.beginPath();
        pts.forEach(([px, py], j) => (j === 0 ? ctx.moveTo(px, py + (dy as number)) : ctx.lineTo(px, py + (dy as number))));
        ctx.stroke();
      });
    }
    // Tar seams: long thin sealed joints across the road.
    [top + 66, bottom - 70].forEach((sy, k) => {
      ctx.strokeStyle = 'rgba(8,8,10,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X0, sy);
      for (let x = X0; x <= X1; x += 40) ctx.lineTo(x, sy + Math.sin(x / 90 + k) * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(X0, sy + 2);
      for (let x = X0; x <= X1; x += 40) ctx.lineTo(x, sy + 2 + Math.sin(x / 90 + k) * 2);
      ctx.stroke();
    });
  }
  // Wheel tracks: each lane is polished and a little darker where the tyres run.
  STREET.lanes.forEach((lane) =>
    [-34, 34].forEach((dy) => {
      ctx.fillStyle = vGradient(ctx, lane + dy - 13, lane + dy + 13, [
        [0, 'rgba(0,0,0,0)'],
        [0.5, 'rgba(0,0,0,0.1)'],
        [1, 'rgba(0,0,0,0)'],
      ]);
      ctx.fillRect(X0, lane + dy - 13, WORLD_W, 26);
      ctx.fillStyle = vGradient(ctx, lane + dy - 4, lane + dy + 4, [
        [0, 'rgba(255,255,255,0)'],
        [0.5, 'rgba(255,255,255,0.03)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
      ctx.fillRect(X0, lane + dy - 4, WORLD_W, 8);
    }),
  );
  // Gutters along both curbs.
  paintGutter(ctx, top - 1, true);
  paintGutter(ctx, bottom - 10, false);
  paintDrain(ctx, 560, top + 0);
  paintManhole(ctx, 260, STREET.lanes[1] - 10);

  // Markings: paint lying on the surface, thin and worn, eroded at the edges and polished by tyres.
  const asphaltFill = ['rgba(78,79,82,0.55)', 'rgba(60,61,64,0.45)'];
  const paint = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = rgba(street.roadLine, 0.86);
    ctx.fillRect(x, y, w, h);
    // A faint shadow line below the top edge: the paint has a little thickness.
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, y + h, w, 1.2);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, y, w, 1);
    // Worn by traffic: asphalt showing through in specks, denser along the edges.
    for (let i = 0; i < (w * h) / 14; i++) {
      ctx.fillStyle = asphaltFill[i % 2];
      ctx.fillRect(x + random() * w, y + random() * h, 1.5 + random() * 2, 1.2 + random());
    }
    for (let i = 0; i < w / 5; i++) {
      ctx.fillStyle = asphaltFill[0];
      ctx.fillRect(x + random() * w, y - 0.5 + (random() < 0.5 ? 0 : h - 1.5), 2 + random() * 3, 1.6);
    }
  };
  if (street.road === 'asphalt') {
    if (street.roadLine === 0xf2f2ee) {
      for (let x = X0 - 20; x < X1; x += 110) if (x + 60 < CROSSWALK.left - 10 || x > CROSSWALK.right + 10) paint(x, CENTER_LINE - 4, 60, 8);
    } else {
      // Double solid center line.
      [CENTER_LINE - 9, CENTER_LINE + 3].forEach((y) => {
        paint(X0, y, CROSSWALK.left - 14, 6);
        paint(CROSSWALK.right + 14, y, X1 - CROSSWALK.right - 14, 6);
      });
    }
  }
  // Zebra crossing: bars along the traffic, across the whole road, painted on the surface.
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(CROSSWALK.left - 4, top + 14, CROSSWALK.right - CROSSWALK.left + 8, bottom - top - 22);
  const random2 = seeded(5);
  for (let y = top + 18; y < bottom - 20; y += 40) {
    const left = perspectiveX(CROSSWALK.left, top, y);
    const right = perspectiveX(CROSSWALK.right, top, y);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(left, y + 22, right - left, 1.5);
    ctx.fillStyle = 'rgba(246,246,240,0.92)';
    ctx.fillRect(left, y, right - left, 22);
    // Polished by tyres: the bar is greyer in the wheel paths.
    [0.18, 0.5, 0.82].forEach((f) => {
      ctx.fillStyle = 'rgba(60,60,64,0.13)';
      ctx.fillRect(left + (right - left) * f - 9, y, 18, 22);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(left, y, right - left, 1);
    // Worn: ragged chips along the edges and specks across.
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = 'rgba(72,73,76,0.28)';
      ctx.fillRect(left + random2() * (right - left), y + random2() * 22, 1.8, 1.2);
    }
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'rgba(80,81,84,0.45)';
      ctx.fillRect(left + random2() * (right - left), y + (random2() < 0.5 ? -0.3 : 20.8), 2 + random2() * 3, 1.4);
    }
  }
}

// A storm drain in the gutter: a cast iron frame with slotted bars over a deep black well.
function paintDrain(ctx: Ctx, x: number, y: number): void {
  const w = 74;
  const h = 15;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x - 2, y - 1, w + 5, h + 4, 3);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, y, y + h, [
    [0, '#5a5c5e'],
    [1, '#2b2c2e'],
  ]);
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.fillStyle = '#050506';
  roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 2);
  ctx.fill();
  // The well's wall, lit at the back.
  ctx.fillStyle = vGradient(ctx, y + 3, y + h - 3, [
    [0, '#2f3033'],
    [1, '#050506'],
  ]);
  ctx.fillRect(x + 3, y + 3, w - 6, 4);
  for (let i = 0; i < 8; i++) {
    const bx = x + 6 + i * 8.6;
    ctx.fillStyle = hGradient(ctx, bx, bx + 4, [
      [0, '#8a8c8f'],
      [0.5, '#4a4c4f'],
      [1, '#26272a'],
    ]);
    ctx.fillRect(bx, y + 2.5, 4.2, h - 5);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(bx, y + 2.5, 1.2, h - 5);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(x + 2, y, w - 4, 1.2);
}

// A cast iron manhole cover set in a frame: a lit rim, concentric ridges and a diamond tread.
function paintManhole(ctx: Ctx, x: number, y: number): void {
  // The gap around the cover, then the frame ring with some thickness below it.
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ellipse(ctx, x + 3, y + 5, 46, 18);
  ctx.fill();
  ctx.fillStyle = '#1d1c1b';
  ellipse(ctx, x, y + 2.5, 45, 17.5);
  ctx.fill();
  ctx.fillStyle = radial(ctx, x, y, 0, 46, [
    [0, '#6a6865'],
    [0.85, '#4a4846'],
    [1, '#2e2c2a'],
  ], x - 14, y - 8);
  ellipse(ctx, x, y, 44, 16.5);
  ctx.fill();
  // The cover itself, a little smaller, with a bright upper-left rim.
  ctx.fillStyle = radial(ctx, x, y, 0, 40, [
    [0, '#625f5c'],
    [1, '#3e3c3a'],
  ], x - 12, y - 5);
  ellipse(ctx, x, y, 38, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y, 38, 14, 0, Math.PI * 0.95, Math.PI * 1.55);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.ellipse(x, y, 38, 14, 0, Math.PI * 1.95, Math.PI * 0.5);
  ctx.stroke();
  // Raised concentric rings: dark groove with a lit edge.
  [28, 17].forEach((r) => {
    ctx.strokeStyle = 'rgba(15,15,15,0.6)';
    ctx.lineWidth = 1.6;
    ellipse(ctx, x, y, r, r * 0.37);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ellipse(ctx, x, y + 1.2, r, r * 0.37);
    ctx.stroke();
  });
  // Diamond tread between the rings.
  ctx.save();
  ellipse(ctx, x, y, 26, 9.6);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1.1;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 7 - 10, y - 10);
    ctx.lineTo(x + i * 7 + 10, y + 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + i * 7 + 10, y - 10);
    ctx.lineTo(x + i * 7 - 10, y + 10);
    ctx.stroke();
  }
  ctx.restore();
  // The lifting slots.
  ctx.fillStyle = '#121110';
  [-1, 1].forEach((s) => {
    roundRect(ctx, x + s * 9 - 4, y - 2, 8, 3.4, 1.5);
    ctx.fill();
  });
}


// --- Front wall ---------------------------------------------------------------------------

function paintFacade(ctx: Ctx, street: StreetTheme): void {
  ctx.translate(0, -FACADE_TOP);
  const faceTop = FRONT.faceTop;
  const faceBottom = FRONT.faceBottom;
  // The outer face in the city's material, then a stone plinth at the foot.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, faceTop, GAME_WIDTH, faceBottom - faceTop);
  ctx.clip();
  paintMaterial(ctx, street, faceTop, faceBottom - 12);
  ctx.restore();
  ctx.fillStyle = vGradient(ctx, faceBottom - 12, faceBottom, [
    [0, css(street.trim, -0.32)],
    [1, css(street.trim, -0.5)],
  ]);
  ctx.fillRect(0, faceBottom - 12, GAME_WIDTH, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(0, faceBottom - 12, GAME_WIDTH, 1.5);
  // The coping overhangs a little and casts a shadow on the face.
  ctx.fillStyle = vGradient(ctx, faceTop, faceTop + 12, [
    [0, 'rgba(15,8,2,0.4)'],
    [1, 'rgba(15,8,2,0)'],
  ]);
  ctx.fillRect(0, faceTop, GAME_WIDTH, 12);
  // Coping: the top of the cut wall and its rounded front edge.
  ctx.fillStyle = vGradient(ctx, FRONT.capTop, faceTop - 8, [
    [0, css(street.trim, 0.1)],
    [1, css(street.trim, 0.22)],
  ]);
  ctx.fillRect(0, FRONT.capTop, GAME_WIDTH, faceTop - 8 - FRONT.capTop);
  ctx.fillStyle = vGradient(ctx, faceTop - 8, faceTop, [
    [0, css(street.trim, 0.25)],
    [1, css(street.trim, -0.3)],
  ]);
  ctx.fillRect(0, faceTop - 8, GAME_WIDTH, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(0, faceTop - 8, GAME_WIDTH, 1.5);
  // Joints in the coping.
  ctx.fillStyle = 'rgba(0,0,0,0.1)';
  for (let x = 90; x < GAME_WIDTH; x += 180) ctx.fillRect(x, FRONT.capTop, 2, faceTop - FRONT.capTop);
  // The wall's top face is the cut of the wall seen from above: it starts a little behind the old
  // cap line, so about 24 px of stone show between the room floor and the front lip. A dark seam
  // and a lit back edge separate it from the floor, joints run across it, and the stone has grain.
  const topBack = FRONT.capTop - 8;
  ctx.fillStyle = vGradient(ctx, topBack, faceTop - 8, [
    [0, css(street.trim, -0.12)],
    [0.25, css(street.trim, 0.12)],
    [1, css(street.trim, 0.26)],
  ]);
  ctx.fillRect(0, topBack, GAME_WIDTH, faceTop - 8 - topBack);
  const grain = seeded(88);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = grain() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(60,40,20,0.14)';
    ctx.fillRect(grain() * GAME_WIDTH, topBack + 3 + grain() * (faceTop - 8 - topBack - 3), 3, 1.2);
  }
  ctx.fillStyle = 'rgba(20,10,2,0.55)';
  ctx.fillRect(0, topBack - 1, GAME_WIDTH, 2.5);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(0, topBack + 2, GAME_WIDTH, 1.2);
  ctx.fillStyle = 'rgba(40,25,10,0.28)';
  for (let x = 90; x < GAME_WIDTH; x += 180) ctx.fillRect(x, topBack + 2, 1.6, faceTop - 8 - topBack - 2);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  for (let x = 90; x < GAME_WIDTH; x += 180) ctx.fillRect(x + 1.6, topBack + 2, 1, faceTop - 8 - topBack - 2);

  // Stone pilasters along the face and a plinth ledge that sticks out of it: the wall is a
  // thick masonry body, not a painted band.
  for (let x = 0; x < GAME_WIDTH; x += 180) {
    const px = x === 0 ? 0 : x - 14;
    ctx.fillStyle = hGradient(ctx, px, px + 28, [
      [0, css(street.trim, 0.12, 0.85)],
      [0.55, css(street.trim, -0.05, 0.7)],
      [1, css(street.trim, -0.4, 0.8)],
    ]);
    ctx.fillRect(px, faceTop, 28, faceBottom - 22 - faceTop);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(px, faceTop, 1.5, faceBottom - 22 - faceTop);
    ctx.fillStyle = 'rgba(15,8,2,0.28)';
    ctx.fillRect(px + 28, faceTop, 7, faceBottom - 22 - faceTop);
  }
  ctx.fillStyle = vGradient(ctx, faceBottom - 22, faceBottom - 12, [
    [0, css(street.trim, 0.2)],
    [1, css(street.trim, -0.12)],
  ]);
  ctx.fillRect(0, faceBottom - 22, GAME_WIDTH, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(0, faceBottom - 22, GAME_WIDTH, 1.5);
  ctx.fillStyle = 'rgba(15,8,2,0.3)';
  ctx.fillRect(0, faceBottom - 12, GAME_WIDTH, 3);

  paintSign(ctx);

  // The doorway: cut out, then framed by two posts. The cut shows the wall's thickness: the
  // left jamb faces the viewer (in shade, the light comes from the left) and the coping ends.
  ctx.clearRect(DOOR_LEFT, FACADE_TOP, DOOR_WIDTH, faceBottom + 10 - FACADE_TOP);
  ctx.fillStyle = hGradient(ctx, DOOR_LEFT, DOOR_LEFT + 12, [
    [0, 'rgba(30,20,12,0.92)'],
    [1, css(street.trim, -0.45, 0.9)],
  ]);
  ctx.fillRect(DOOR_LEFT, FRONT.capTop + 2, 12, faceBottom - FRONT.capTop - 2);
  ctx.fillStyle = css(street.trim, 0.2);
  ctx.fillRect(DOOR_LEFT, FRONT.capTop, 12, faceTop - 8 - FRONT.capTop);
  ctx.fillStyle = hGradient(ctx, DOOR_RIGHT - 5, DOOR_RIGHT, [
    [0, 'rgba(15,8,2,0)'],
    [1, 'rgba(15,8,2,0.35)'],
  ]);
  ctx.fillRect(DOOR_RIGHT - 5, FRONT.capTop + 2, 5, faceBottom - FRONT.capTop - 2);
  [DOOR_LEFT - POST, DOOR_RIGHT].forEach((x) => paintPost(ctx, x, street));
}

function paintMaterial(ctx: Ctx, street: StreetTheme, top: number, bottom: number): void {
  const random = seeded(23);
  const color = street.facadeColor;
  const height = bottom - top;
  ctx.fillStyle = vGradient(ctx, top, bottom, [
    [0, css(color, 0.06)],
    [1, css(color, -0.1)],
  ]);
  ctx.fillRect(0, top, GAME_WIDTH, height);

  switch (street.facade) {
    case 'stone': {
      const course = height / 3;
      for (let r = 0; r < 3; r++) {
        const y = top + r * course;
        for (let x = r % 2 === 0 ? 0 : -50; x < GAME_WIDTH; ) {
          const w = 80 + random() * 50;
          const tone = (random() - 0.5) * 0.14;
          ctx.fillStyle = vGradient(ctx, y, y + course, [
            [0, css(color, tone + 0.1)],
            [1, css(color, tone - 0.1)],
          ]);
          ctx.fillRect(x + 1.5, y + 1.5, w - 3, course - 3);
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(x + 2, y + 2, w - 4, 1.5);
          ctx.fillStyle = 'rgba(0,0,0,0.14)';
          ctx.fillRect(x + 2, y + course - 3.5, w - 4, 1.5);
          for (let i = 0; i < 6; i++) {
            ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)';
            ctx.fillRect(x + random() * w, y + random() * course, 2, 2);
          }
          x += w;
        }
      }
      break;
    }
    case 'brick': {
      const course = 11;
      ctx.fillStyle = css(0xcfc6b8, -0.2);
      ctx.fillRect(0, top, GAME_WIDTH, height);
      for (let y = top, r = 0; y < bottom; y += course, r++) {
        for (let x = r % 2 === 0 ? 0 : -17; x < GAME_WIDTH; x += 34) {
          const tone = (random() - 0.5) * 0.22 + (random() < 0.08 ? -0.15 : 0);
          ctx.fillStyle = vGradient(ctx, y, y + course, [
            [0, css(color, tone + 0.08)],
            [1, css(color, tone - 0.12)],
          ]);
          ctx.fillRect(x + 1, y + 1, 32, course - 2);
        }
      }
      break;
    }
    case 'stucco': {
      // Smooth render with rusticated grooves, like a palazzo's ground floor.
      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
        ctx.fillRect(random() * GAME_WIDTH, top + random() * height, 2, 2);
      }
      for (let y = top + height / 3; y < bottom - 4; y += height / 3) {
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(0, y - 2, GAME_WIDTH, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(0, y + 1, GAME_WIDTH, 1.5);
      }
      break;
    }
    case 'wood': {
      // Painted panelling: raised fields between rails and stiles, with a fine pin line.
      const panel = 120;
      for (let x = 6; x < GAME_WIDTH; x += panel) {
        const y = top + 8;
        const w = panel - 14;
        const h = height - 16;
        ctx.fillStyle = vGradient(ctx, y, y + h, [
          [0, css(color, 0.12)],
          [1, css(color, -0.12)],
        ]);
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x, y, w, 2);
        ctx.fillRect(x, y, 2, h);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(x, y + h - 2, w, 2);
        ctx.fillRect(x + w - 2, y, 2, h);
        ctx.strokeStyle = css(street.trim, 0, 0.55);
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
        // Grain.
        ctx.strokeStyle = 'rgba(0,0,0,0.07)';
        for (let g = 0; g < 4; g++) {
          const gy = y + 10 + random() * (h - 20);
          ctx.beginPath();
          ctx.moveTo(x + 4, gy);
          ctx.bezierCurveTo(x + w * 0.3, gy - 3, x + w * 0.6, gy + 3, x + w - 4, gy);
          ctx.stroke();
        }
      }
      break;
    }
    case 'tiles': {
      // Glazed tiles: white with a painted pattern in the city color.
      const size = height / 3;
      for (let y = top; y < bottom - 1; y += size) {
        for (let x = 0; x < GAME_WIDTH; x += size) {
          ctx.fillStyle = vGradient(ctx, y, y + size, [
            [0, '#fbf8f0'],
            [1, '#e6e1d4'],
          ]);
          ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
          const cx = x + size / 2;
          const cy = y + size / 2;
          ctx.fillStyle = css(color);
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2;
            ctx.moveTo(cx, cy);
            ctx.arc(cx + Math.cos(a) * size * 0.2, cy + Math.sin(a) * size * 0.2, size * 0.16, 0, Math.PI * 2);
          }
          ctx.fill();
          ctx.fillStyle = '#fbf8f0';
          ctx.beginPath();
          ctx.arc(cx, cy, size * 0.09, 0, Math.PI * 2);
          ctx.fill();
          // Quarter circles in the corners join into rings across tiles.
          ctx.strokeStyle = css(color, 0, 0.8);
          ctx.lineWidth = 2;
          [
            [x, y, 0],
            [x + size, y, Math.PI / 2],
            [x + size, y + size, Math.PI],
            [x, y + size, -Math.PI / 2],
          ].forEach(([px, py, a]) => {
            ctx.beginPath();
            ctx.arc(px, py, size * 0.3, a, a + Math.PI / 2);
            ctx.stroke();
          });
          ctx.fillStyle = 'rgba(255,255,255,0.4)';
          ctx.fillRect(x + 3, y + 3, size * 0.4, 1.5);
        }
      }
      break;
    }
  }
}

function paintPost(ctx: Ctx, x: number, street: StreetTheme): void {
  const top = FRONT.capTop - 34;
  const bottom = FRONT.faceBottom;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(x + POST, top + 6, 5, bottom - top - 6);
  ctx.fillStyle = hGradient(ctx, x, x + POST, [
    [0, css(street.trim, -0.25)],
    [0.35, css(street.trim, 0.12)],
    [1, css(street.trim, -0.32)],
  ]);
  ctx.fillRect(x, top, POST, bottom - top);
  // A cap on top and a base at the foot.
  ctx.fillStyle = vGradient(ctx, top - 10, top, [
    [0, css(street.trim, 0.3)],
    [1, css(street.trim, -0.2)],
  ]);
  roundRect(ctx, x - 4, top - 10, POST + 8, 12, 3);
  ctx.fill();
  ctx.fillStyle = css(street.trim, -0.4);
  ctx.fillRect(x - 3, bottom - 14, POST + 6, 14);
}

// The restaurant's name board with the globe-chef emblem, lit by two small lamps on the coping.
function paintSign(ctx: Ctx): void {
  const { left, right, top, bottom } = SIGN;
  const h = bottom - top;
  [left + 70, right - 70].forEach((x) => {
    // Light falling on the board.
    ctx.fillStyle = radial(ctx, x, top + 4, 0, 110, [
      [0, 'rgba(255,236,190,0.45)'],
      [1, 'rgba(255,236,190,0)'],
    ]);
    ctx.fillRect(x - 110, top - 20, 220, h + 40);
  });
  paintSignBoard(ctx);
  // The name itself is a separate texture on top (see nameBoardTexture), so it can change.
  paintSignLamps(ctx);
}

// The board itself: a gold frame around a dark panel with the globe-chef emblem, no name yet.
function paintSignBoard(ctx: Ctx): void {
  const { left, right, top, bottom } = SIGN;
  const h = bottom - top;
  // The board is a box standing proud of the wall: a soft shadow on the wall (down and right,
  // the light comes from the top left), a lit top face, a bevelled gold frame and a recessed panel.
  ctx.save();
  ctx.shadowColor = 'rgba(10,5,0,0.55)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 9;
  ctx.fillStyle = '#7a5a1c';
  roundRect(ctx, left, top, right - left, h, 6);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = vGradient(ctx, top - 8, top, [
    [0, '#f4dc98'],
    [1, '#c79b3a'],
  ]);
  ctx.beginPath();
  ctx.moveTo(left + 8, top - 8);
  ctx.lineTo(right - 4, top - 8);
  ctx.lineTo(right, top);
  ctx.lineTo(left, top);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(left + 8, top - 8, right - left - 12, 1.5);
  ctx.fillStyle = vGradient(ctx, top, bottom, [
    [0, '#e6c36c'],
    [0.5, '#a8812e'],
    [1, '#6a4c14'],
  ]);
  roundRect(ctx, left, top, right - left, h, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,245,200,0.6)';
  ctx.fillRect(left + 3, top + 1, right - left - 6, 1.5);
  ctx.fillRect(left + 1, top + 3, 1.5, h - 6);
  ctx.fillStyle = vGradient(ctx, top + 5, bottom - 5, [
    [0, '#3a2a20'],
    [1, '#22170f'],
  ]);
  roundRect(ctx, left + 5, top + 5, right - left - 10, h - 10, 4);
  ctx.fill();
  // Inset: the frame's lip shades the panel on its top and left sides.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(left + 6, top + 6, right - left - 12, 4);
  ctx.fillRect(left + 6, top + 6, 4, h - 12);
  ctx.fillStyle = 'rgba(255,230,170,0.25)';
  ctx.fillRect(left + 7, bottom - 7, right - left - 14, 1.5);
  // Rivets in the corners.
  [
    [left + 3, top + 3],
    [right - 3, top + 3],
    [left + 3, bottom - 3],
    [right - 3, bottom - 3],
  ].forEach(([rx, ry]) => {
    ctx.fillStyle = radial(ctx, rx - 0.6, ry - 0.6, 0, 2.6, [
      [0, '#fff3c4'],
      [1, '#7a5a1c'],
    ]);
    ctx.beginPath();
    ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });
  // Emblem: the app icon's globe in a red medallion.
  const ex = left + 34;
  const ey = top + h / 2;
  const er = h / 2 - 6;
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
}

function paintSignLamps(ctx: Ctx): void {
  const { left, right } = SIGN;
  // Lamps on goosenecks over the board, as small fixtures: a flange bolted to the coping, a
  // tubular neck, a conical shade (lit on the left) and the bulb glowing in its mouth.
  [left + 70, right - 70].forEach((x) => {
    const baseY = FRONT.capTop + 8;
    const rimX = x + 15;
    const rimY = FRONT.capTop - 9;
    ctx.fillStyle = 'rgba(15,8,2,0.4)';
    ellipse(ctx, x + 7, baseY + 2, 12, 3.5);
    ctx.fill();
    ctx.fillStyle = '#1c1c1e';
    ellipse(ctx, x, baseY + 1.5, 9, 3);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, x - 9, x + 9, [
      [0, '#6a6e74'],
      [0.4, '#3a3d42'],
      [1, '#1c1d20'],
    ]);
    ctx.fillRect(x - 9, baseY - 1, 18, 3);
    ellipse(ctx, x, baseY - 1, 9, 3);
    ctx.fill();
    ctx.fillStyle = '#9aa0a6';
    ellipse(ctx, x - 4, baseY - 1, 1.2, 0.8);
    ctx.fill();
    ellipse(ctx, x + 4, baseY - 1, 1.2, 0.8);
    ctx.fill();
    // Neck: a dark tube with a lit streak.
    const neck = (dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(x + dx, baseY - 2 + dy);
      ctx.lineTo(x + dx, FRONT.capTop - 16 + dy);
      ctx.quadraticCurveTo(x + dx, FRONT.capTop - 30 + dy, rimX + dx, FRONT.capTop - 27 + dy);
    };
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1d1e21';
    ctx.lineWidth = 4;
    neck(0, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(190,196,204,0.8)';
    ctx.lineWidth = 1.2;
    neck(-1, -0.4);
    ctx.stroke();
    ctx.lineCap = 'butt';
    // Shade: a cone, lit on the left and dark on the right, with a cap on top.
    ctx.fillStyle = hGradient(ctx, rimX - 13, rimX + 13, [
      [0, '#7b8088'],
      [0.35, '#3d4046'],
      [1, '#141517'],
    ]);
    ctx.beginPath();
    ctx.moveTo(rimX - 5, FRONT.capTop - 27);
    ctx.lineTo(rimX + 5, FRONT.capTop - 27);
    ctx.lineTo(rimX + 13, rimY);
    ctx.lineTo(rimX - 13, rimY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#26282c';
    ellipse(ctx, rimX, FRONT.capTop - 27, 5, 1.6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(rimX - 8, FRONT.capTop - 24, 1.4, 12);
    // The mouth: warm inside, the bulb bright in the middle.
    ctx.fillStyle = '#4a3a22';
    ellipse(ctx, rimX, rimY, 13, 3.6);
    ctx.fill();
    ctx.fillStyle = radial(ctx, rimX, rimY + 0.5, 0, 11, [
      [0, 'rgba(255,252,230,1)'],
      [0.5, 'rgba(255,226,150,0.95)'],
      [1, 'rgba(255,190,100,0.7)'],
    ]);
    ellipse(ctx, rimX, rimY + 0.4, 11, 2.8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 0.8;
    ellipse(ctx, rimX, rimY, 13, 3.6);
    ctx.stroke();
  });
}

// --- Street furniture ----------------------------------------------------------------------

// A vertical iron cylinder's shading, lit from the upper left: a bright streak left of center, a
// dark core on the right and a faint bounce light at the edge.
function iron(ctx: Ctx, x0: number, x1: number, base = 0x3d4a43): CanvasGradient {
  return hGradient(ctx, x0, x1, [
    [0, css(base, -0.62)],
    [0.18, css(base, 0.05)],
    [0.32, css(base, 0.5)],
    [0.55, css(base, -0.05)],
    [0.88, css(base, -0.55)],
    [1, css(base, -0.3)],
  ]);
}

// The lit top face of a cylinder as an ellipse.
function capTop(ctx: Ctx, x: number, y: number, rx: number, ry: number, base: number): void {
  ctx.fillStyle = radial(ctx, x, y, 0, rx, [
    [0, css(base, 0.55)],
    [1, css(base, 0.05)],
  ], x - rx * 0.35, y - ry * 0.3);
  ellipse(ctx, x, y, rx, ry);
  ctx.fill();
}

// A cylindrical collar or ring: shaded side with a lit top face.
function ring(ctx: Ctx, x: number, y: number, w: number, h: number, base: number): void {
  ctx.fillStyle = iron(ctx, x - w / 2, x + w / 2, base);
  ctx.fillRect(x - w / 2, y, w, h);
  ctx.beginPath();
  ctx.ellipse(x, y + h, w / 2, w * 0.17, 0, 0, Math.PI);
  ctx.fill();
  capTop(ctx, x, y, w / 2, w * 0.17, base);
}

// A cast iron street lamp. Texture origin: the foot of the post (60, 350).
function paintLamp(ctx: Ctx): void {
  ctx.translate(60, 350);
  const base = 0x44534b;
  // Shadows: one soft contact pool and a long one thrown to the lower right, away from the light.
  floorShadow(ctx, 6, -2, 30, 8, 0.4);
  ctx.save();
  ctx.translate(30, 4);
  ctx.rotate(0.12);
  floorShadow(ctx, 0, 0, 46, 5, 0.22);
  ctx.restore();
  // Plinth: a stepped cylindrical block, then the flared foot of the post.
  ring(ctx, 0, -14, 38, 14, 0x3a463f);
  ring(ctx, 0, -24, 30, 10, base);
  // Flared foot: a bell from 28 wide at the bottom to the post's width, shaded as a cylinder.
  ctx.fillStyle = iron(ctx, -14, 14, base);
  ctx.beginPath();
  ctx.moveTo(-14, -24);
  ctx.quadraticCurveTo(-8, -34, -6, -64);
  ctx.lineTo(6, -64);
  ctx.quadraticCurveTo(8, -34, 14, -24);
  ctx.closePath();
  ctx.fill();
  // Decorative leaf mouldings on the foot.
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 3.5, -28);
    ctx.quadraticCurveTo(i * 3.2, -44, i * 1.6, -58);
    ctx.stroke();
  }
  // The post: a long fluted cylinder.
  ctx.fillStyle = iron(ctx, -6.5, 6.5, base);
  ctx.fillRect(-6, -262, 12, 202);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  [-2.5, 0.8, 3.6].forEach((fx) => {
    ctx.beginPath();
    ctx.moveTo(fx, -258);
    ctx.lineTo(fx, -66);
    ctx.stroke();
  });
  // Collars: a lower, a mid and a top ring, each with a lit upper face.
  ring(ctx, 0, -70, 20, 9, base);
  ring(ctx, 0, -126, 16, 8, base);
  ring(ctx, 0, -266, 20, 9, base);
  // A scroll bracket under the lantern.
  ctx.strokeStyle = iron(ctx, -14, 14, base);
  ctx.lineWidth = 3.2;
  [-1, 1].forEach((s) => {
    ctx.beginPath();
    ctx.moveTo(s * 5, -252);
    ctx.quadraticCurveTo(s * 20, -256, s * 17, -270);
    ctx.stroke();
  });

  // Lantern.
  const top = -322;
  // The glow around the bulb.
  ctx.fillStyle = radial(ctx, 0, top + 30, 0, 64, [
    [0, 'rgba(255,226,150,0.5)'],
    [0.5, 'rgba(255,226,150,0.16)'],
    [1, 'rgba(255,226,150,0)'],
  ]);
  ctx.fillRect(-64, top - 30, 128, 130);
  // Cup under the glass: a tapered cylinder with a lit rim.
  ctx.fillStyle = iron(ctx, -12, 12, base);
  ctx.beginPath();
  ctx.moveTo(-5, -262);
  ctx.lineTo(5, -262);
  ctx.lineTo(11, top + 50);
  ctx.lineTo(-11, top + 50);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, top + 50, 13, 3.4, 0, 0, Math.PI);
  ctx.fill();
  // Glass: three facets of a hexagonal lantern (left, front and right), warm and lit from inside.
  const facets: [number, number, string, string][] = [
    [-16, -6, '#e9b85c', '#b7822c'],
    [-6, 6, '#fff6d8', '#f6cf7a'],
    [6, 16, '#f0c36a', '#c98f33'],
  ];
  facets.forEach(([x0, x1, c0, c1]) => {
    ctx.fillStyle = vGradient(ctx, top + 12, top + 48, [
      [0, c0],
      [1, c1],
    ]);
    ctx.beginPath();
    ctx.moveTo(x0 * 0.78 - 1, top + 12);
    ctx.lineTo(x1 * 0.78 + 1, top + 12);
    ctx.lineTo(x1 * 0.62 + 1, top + 48);
    ctx.lineTo(x0 * 0.62 - 1, top + 48);
    ctx.closePath();
    ctx.fill();
  });
  // The bulb glowing in the middle, with a bright core.
  ctx.fillStyle = radial(ctx, 0, top + 30, 0, 14, [
    [0, '#ffffff'],
    [0.4, '#fff3b8'],
    [1, 'rgba(255,225,140,0)'],
  ]);
  ctx.fillRect(-16, top + 14, 32, 32);
  // Frame bars between the facets, and the glass edges.
  ctx.fillStyle = iron(ctx, -2, 2, base);
  [-12.5, -4.7, 4.7, 12.5].forEach((fx, i) => {
    ctx.beginPath();
    ctx.moveTo(fx * 0.98 - 1.3, top + 11);
    ctx.lineTo(fx * 0.98 + 1.3, top + 11);
    ctx.lineTo(fx * 0.8 + 1.3, top + 49);
    ctx.lineTo(fx * 0.8 - 1.3, top + 49);
    ctx.closePath();
    ctx.fill();
    if (i === 3) return;
  });
  // Cap: a pyramid roof with two lit/shaded sides and an overhanging rim, a ball finial on top.
  ctx.fillStyle = iron(ctx, -24, 24, base);
  ctx.beginPath();
  ctx.ellipse(0, top + 10, 24, 5.5, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, top - 14, top + 10, [
    [0, css(base, 0.45)],
    [1, css(base, -0.1)],
  ]);
  ctx.beginPath();
  ctx.moveTo(-23, top + 10);
  ctx.lineTo(-7, top - 12);
  ctx.lineTo(0, top - 14);
  ctx.lineTo(0, top + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, top - 14, top + 10, [
    [0, css(base, -0.15)],
    [1, css(base, -0.55)],
  ]);
  ctx.beginPath();
  ctx.moveTo(23, top + 10);
  ctx.lineTo(7, top - 12);
  ctx.lineTo(0, top - 14);
  ctx.lineTo(0, top + 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-22, top + 9);
  ctx.lineTo(-7, top - 12);
  ctx.stroke();
  ctx.fillStyle = radial(ctx, -1.5, top - 21, 0, 6, [
    [0, '#9bb0a4'],
    [1, '#18201c'],
  ]);
  ctx.beginPath();
  ctx.arc(0, top - 19, 5, 0, Math.PI * 2);
  ctx.fill();
}


// Texture origin: the foot of the trunk (150, 345).
function paintTree(ctx: Ctx, street: StreetTheme): void {
  ctx.translate(150, 345);
  const random = seeded(31);
  const { kind, leaf, blossom } = street.tree;
  floorShadow(ctx, 10, -4, 90, 16, 0.3);
  const bark = (x0: number, x1: number) =>
    hGradient(ctx, x0, x1, [
      [0, '#4a3324'],
      [0.4, '#8a6448'],
      [1, '#3a281c'],
    ]);
  const clump = (x: number, y: number, r: number, color: number) => {
    ctx.fillStyle = radial(ctx, x - r * 0.3, y - r * 0.4, r * 0.1, r * 1.1, [
      [0, css(color, 0.25)],
      [0.6, css(color, 0)],
      [1, css(color, -0.3)],
    ]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  if (kind === 'palm') {
    // A gently curved, ringed trunk.
    ctx.fillStyle = bark(-12, 14);
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(-4, -150, 18, -290);
    ctx.lineTo(28, -288);
    ctx.quadraticCurveTo(10, -150, 12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,25,15,0.4)';
    ctx.lineWidth = 2;
    for (let y = -14; y > -280; y -= 14) {
      const t = -y / 290;
      const x = -12 + 30 * t * t;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 24 - 6 * t, y - 3);
      ctx.stroke();
    }
    const crown = { x: 23, y: -292 };
    for (let i = 0; i < 11; i++) {
      const angle = -Math.PI + (i / 10) * Math.PI + (random() - 0.5) * 0.25;
      const length = 95 + random() * 40;
      const tipX = crown.x + Math.cos(angle) * length;
      const tipY = crown.y + Math.sin(angle) * length * 0.55 + 40;
      ctx.strokeStyle = css(leaf, i % 2 === 0 ? -0.15 : 0.05);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(crown.x, crown.y);
      ctx.quadraticCurveTo((crown.x + tipX) / 2, crown.y - 30, tipX, tipY);
      ctx.stroke();
      // Leaflets along the frond.
      for (let s = 0.15; s < 1; s += 0.08) {
        const px = crown.x + (tipX - crown.x) * s;
        const py = crown.y + (tipY - crown.y) * s - 30 * Math.sin(s * Math.PI);
        ctx.strokeStyle = css(leaf, (random() - 0.5) * 0.2 + (i % 2 === 0 ? -0.1 : 0.08));
        ctx.lineWidth = 2;
        [-1, 1].forEach((side) => {
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + side * 6 + (tipX > crown.x ? 8 : -8), py + 20 * (1 - s * 0.5));
          ctx.stroke();
        });
      }
    }
    ctx.fillStyle = '#6b4a2a';
    ctx.beginPath();
    ctx.arc(crown.x, crown.y + 4, 9, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (kind === 'umbrella') {
    // A stone pine: a tall bare trunk and a wide, flat crown.
    ctx.fillStyle = bark(-10, 12);
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.quadraticCurveTo(-2, -120, 8, -230);
    ctx.lineTo(18, -230);
    ctx.quadraticCurveTo(12, -120, 12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4a3324';
    ctx.lineWidth = 5;
    [
      [10, -200, -50, -250],
      [14, -210, 70, -262],
    ].forEach(([x0, y0, x1, y1]) => {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    });
    for (let i = 0; i < 26; i++) {
      const x = -125 + random() * 270;
      const y = -262 - random() * 42 + Math.abs(x - 10) * 0.12;
      clump(x, y, 22 + random() * 16, shade2(leaf, i < 10 ? -0.15 : 0));
    }
    return;
  }

  // A round street tree with a few branches showing through.
  ctx.fillStyle = bark(-11, 13);
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.lineTo(-7, -150);
  ctx.lineTo(9, -150);
  ctx.lineTo(13, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a3e2a';
  ctx.lineWidth = 6;
  [
    [0, -140, -50, -200],
    [2, -150, 46, -215],
  ].forEach(([x0, y0, x1, y1]) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  });
  // Back clumps darker, front ones lighter: the crown reads as round.
  for (let i = 0; i < 30; i++) {
    const a = random() * Math.PI * 2;
    const r = random() * 82;
    const x = Math.cos(a) * r * 1.15;
    const y = -232 + Math.sin(a) * r * 0.85;
    clump(x, y, 26 + random() * 16, shade2(leaf, i < 12 ? -0.18 : (y + 232) / 300));
  }
  if (blossom !== undefined) {
    for (let i = 0; i < 140; i++) {
      const a = random() * Math.PI * 2;
      const r = random() * 105;
      ctx.fillStyle = css(blossom, (random() - 0.4) * 0.3, 0.9);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 1.1, -232 + Math.sin(a) * r * 0.8, 3 + random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function shade2(color: number, amount: number): number {
  const target = amount > 0 ? 255 : 0;
  const t = Math.min(1, Math.abs(amount));
  const mix = (c: number) => Math.round(c + (target - c) * t);
  return (mix((color >> 16) & 255) << 16) | (mix((color >> 8) & 255) << 8) | mix(color & 255);
}

// A leafy clump: dark underneath, lit on its upper left, with a few bright leaf dabs.
function leafy(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: number, random: () => number): void {
  ctx.fillStyle = radial(
    ctx,
    x,
    y,
    1,
    Math.max(rx, ry) * 1.1,
    [
      [0, css(color, 0.34)],
      [0.5, css(color, 0)],
      [1, css(color, -0.42)],
    ],
    x - rx * 0.35,
    y - ry * 0.4,
  );
  ellipse(ctx, x, y, rx, ry);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = css(color, 0.4 + random() * 0.2, 0.8);
    ellipse(ctx, x - rx * 0.5 + random() * rx * 0.6, y - ry * 0.6 + random() * ry * 0.5, 2.5 + random() * 2.5, 1.5 + random() * 1.5);
    ctx.fill();
  }
}

// A long planter of flowers by the wall: a stone trough with a rim you see the top of, soil and
// a mound of foliage and flowers. Texture origin: bottom middle (95, 100).
function paintPlanter(ctx: Ctx, street: StreetTheme): void {
  ctx.translate(95, 100);
  const random = seeded(41);
  floorShadow(ctx, 14, -2, 98, 10, 0.4);
  ctx.save();
  ctx.translate(40, 2);
  floorShadow(ctx, 40, 0, 70, 6, 0.18);
  ctx.restore();
  // The trough's back wall and soil, seen from above over the front rim.
  ctx.fillStyle = vGradient(ctx, -66, -54, [
    [0, css(street.trim, -0.2)],
    [1, css(street.trim, -0.45)],
  ]);
  roundRect(ctx, -86, -66, 172, 14, 4);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -62, -50, [
    [0, '#3c2c1e'],
    [1, '#241911'],
  ]);
  roundRect(ctx, -82, -62, 164, 10, 3);
  ctx.fill();
  // Greenery mounded over the soil, back to front.
  for (let i = 0; i < 20; i++) {
    const x = -76 + random() * 152;
    leafy(ctx, x, -66 - random() * 16, 13 + random() * 8, 9 + random() * 6, 0x3f7a30, random);
  }
  for (let i = 0; i < 26; i++) {
    const x = -78 + random() * 156;
    leafy(ctx, x, -56 - random() * 14, 11 + random() * 7, 8 + random() * 5, 0x58953f, random);
  }
  const flowers = [0xe8475a, 0xf6c445, 0xf2f2ee, 0xd85aa0];
  for (let i = 0; i < 24; i++) {
    const x = -74 + random() * 148;
    const y = -74 - random() * 20;
    const color = flowers[i % flowers.length];
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(x + 1, y + 2.5, 5.5, 0, Math.PI * 2);
    ctx.fill();
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.fillStyle = radial(ctx, x + Math.cos(a) * 3.6, y + Math.sin(a) * 3.6, 0, 3.6, [
        [0, css(color, 0.3)],
        [1, css(color, -0.2)],
      ]);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 3.6, y + Math.sin(a) * 3.6, 3.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.arc(x, y, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  // The trough's front face: stone panels, lit on the left and shaded to the right and bottom.
  const front = () => roundRect(ctx, -86, -50, 172, 50, [3, 3, 6, 6]);
  ctx.fillStyle = vGradient(ctx, -50, 0, [
    [0, css(street.trim, 0.04)],
    [0.15, css(street.trim, -0.06)],
    [1, css(street.trim, -0.44)],
  ]);
  front();
  ctx.fill();
  ctx.save();
  front();
  ctx.clip();
  ctx.fillStyle = hGradient(ctx, -86, 86, [
    [0, 'rgba(255,255,255,0.2)'],
    [0.5, 'rgba(255,255,255,0)'],
    [1, 'rgba(0,0,0,0.3)'],
  ]);
  ctx.fillRect(-86, -50, 172, 50);
  // Sunk panels: dark top and left edges, lit bottom and right edges.
  [-62, 0, 62].forEach((cx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    roundRect(ctx, cx - 26, -42, 52, 34, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(cx - 26, -42, 52, 1.5);
    ctx.fillRect(cx - 26, -42, 1.5, 34);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(cx - 26, -9.5, 52, 1.5);
    ctx.fillRect(cx + 24.5, -42, 1.5, 34);
  });
  ctx.restore();
  // The rim: a lit top surface running along the front, with a rounded front edge.
  ctx.fillStyle = vGradient(ctx, -60, -48, [
    [0, css(street.trim, 0.32)],
    [0.55, css(street.trim, 0.2)],
    [1, css(street.trim, -0.18)],
  ]);
  roundRect(ctx, -90, -58, 180, 12, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-86, -57.5, 172, 1.4);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-88, -47, 176, 1.6);
}

// A round street bin: a ribbed iron cylinder with an open rim seen from above. Texture origin:
// bottom middle (30, 84).
function paintBin(ctx: Ctx): void {
  ctx.translate(30, 84);
  const base = 0x4d6055;
  floorShadow(ctx, 3, -2, 24, 6, 0.4);
  ctx.save();
  ctx.translate(18, 2);
  floorShadow(ctx, 0, 0, 22, 4, 0.2);
  ctx.restore();
  // Body: a cylinder with the bottom curving round at the foot.
  ctx.fillStyle = iron(ctx, -20, 20, base);
  ctx.beginPath();
  ctx.moveTo(-18.5, -60);
  ctx.lineTo(-16.5, -5);
  ctx.ellipse(0, -5, 16.5, 5.2, 0, Math.PI, 0, true);
  ctx.lineTo(18.5, -60);
  ctx.closePath();
  ctx.fill();
  // Ribs: vertical grooves with a lit side.
  for (let x = -14; x <= 14; x += 5.6) {
    const k = Math.abs(x) / 18.5;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x, -56, 1.5, 49);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x - 1.1, -56, 1.1, 49 * (1 - k * 0.2));
  }
  // Two horizontal bands curving with the cylinder.
  [-45, -14].forEach((y) => {
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, y, 18.5, 5.4, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, y - 1.6, 18.5, 5.4, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
  });
  // Rim: a thick lip with the dark opening and the inner wall seen above it.
  ctx.fillStyle = iron(ctx, -23, 23, 0x667a6e);
  ctx.beginPath();
  ctx.ellipse(0, -62, 23, 7.4, 0, 0, Math.PI);
  ctx.lineTo(-23, -62);
  ctx.lineTo(-23, -68);
  ctx.lineTo(23, -68);
  ctx.lineTo(23, -62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = radial(ctx, 0, -68, 0, 23, [
    [0, css(0x8ea295, 0.12)],
    [1, css(0x5d6e63, -0.1)],
  ], -7, -70);
  ellipse(ctx, 0, -68, 23, 7.4);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -74, -62, [
    [0, '#1b221e'],
    [1, '#050706'],
  ]);
  ellipse(ctx, 0, -68, 18.5, 5.4);
  ctx.fill();
  // The inner wall, lit on the far side.
  ctx.strokeStyle = 'rgba(180,200,185,0.3)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, -68, 18.5, 5.4, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, -68, 22.5, 7, 0, Math.PI * 0.95, Math.PI * 1.5);
  ctx.stroke();
}

// A short iron bollard at the far curb: a cylinder with a domed top and a reflective band.
// Texture origin: bottom middle (20, 64).
function paintBollard(ctx: Ctx): void {
  ctx.translate(20, 64);
  const base = 0x4f565c;
  floorShadow(ctx, 3, -2, 15, 5, 0.4);
  ctx.save();
  ctx.translate(14, 2);
  floorShadow(ctx, 0, 0, 14, 3.2, 0.2);
  ctx.restore();
  // Foot ring.
  ring(ctx, 0, -8, 24, 8, 0x353b40);
  // Shaft.
  ctx.fillStyle = iron(ctx, -9, 9, base);
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(-8, -48);
  ctx.ellipse(0, -48, 8, 3.2, 0, Math.PI, 0);
  ctx.lineTo(8, -8);
  ctx.closePath();
  ctx.fill();
  // Dome: a lit cap at the top.
  ctx.fillStyle = radial(ctx, -2, -52, 0, 9, [
    [0, '#c3ccd2'],
    [0.5, css(base, 0.1)],
    [1, css(base, -0.45)],
  ], -3, -54);
  ctx.beginPath();
  ctx.ellipse(0, -50, 8, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Reflective band curving round the shaft.
  const band = (y: number, h: number) => {
    ctx.fillStyle = hGradient(ctx, -8, 8, [
      [0, '#8a6a1c'],
      [0.3, '#f4d36b'],
      [0.55, '#caa23a'],
      [1, '#6a4f12'],
    ]);
    ctx.beginPath();
    ctx.moveTo(-8, y);
    ctx.ellipse(0, y, 8, 3, 0, Math.PI, 0, true);
    ctx.lineTo(8, y + h);
    ctx.ellipse(0, y + h, 8, 3, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  };
  band(-37, 5);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, -48, 8, 3.2, 0, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();
}

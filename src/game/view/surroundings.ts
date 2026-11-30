import Phaser from 'phaser';
import { t } from '../../i18n';
import { FONT, GAME_WIDTH } from '../config';
import { EDGE, FRONT, HUB, HUB_PASS, LOT, PAINTED, PIER, ROOF, WORLD } from './layout';
import { ART_RES, shade, type Ctx, addArt, css, ellipse, hGradient, paintTexture, rgba, roundRect, seeded, vGradient } from './paint';
import { BAKERY, FACE_BOTTOM, HOUSE_HEIGHT, HOUSE_TOP, PLOT_BOTTOM, PLOT_TOP, PLOT_WIDTH, ROOFLINE_HEIGHT, SALE_BOARD, paintBakery, paintBakeryRoof, paintPlot, paintRoofline, paintWheat } from './plotArt';
import { FACADE_TEXTURE_TOP, streetKey } from './street';
import type { StreetTheme } from './streetThemes';
import { BACKDROP_BOTTOM, SLAB_DROP, roofBackdropTexture, roofHazeTexture } from './terraceArt';
import type { CityTheme } from './themes';

// What the world shows beside the building. The building is a box cut open at the front: its two outer
// walls show as thick cut sections (the piers). Beyond them stand the two plots of the block: on the
// left a neighbour (a bakery for now), on the right a plot for sale behind a construction fence until
// the courier hub is built (see CourierHub). Past the plots stand more houses, fading into the dark.
// The sky, the skyline and the roof line continue as flipped copies of their own textures; the
// pavement, road and lot are painted across the full width (see street.ts and lot.ts).

// The pier's top: the walls of the roof terrace run up to its back parapet.
const PIER_TOP = ROOF.parapetTop;
const FOG = '24,14,8';

type Side = 'left' | 'right';

// Darkens the outer end of a strip into the background so it does not end in a hard edge.
function fade(ctx: Ctx, width: number, side: Side, top: number, bottom: number): void {
  const inner = side === 'left' ? width : 0;
  const outer = side === 'left' ? 0 : width;
  const from = inner + (outer - inner) * 0.55;
  ctx.fillStyle = hGradient(ctx, from, outer, [
    [0, `rgba(${FOG},0)`],
    [1, `rgba(${FOG},0.9)`],
  ]);
  ctx.fillRect(0, top, width, bottom - top);
}

export interface Surroundings {
  // The right plot is for sale behind a fence until the courier hub is bought.
  setHubClosed: (closed: boolean, animate: boolean) => void;
}

export function drawSurroundings(scene: Phaser.Scene, theme: CityTheme, street: StreetTheme): Surroundings {
  const key = `surround-${streetKey(street)}-${theme.sky.toString(16)}-${theme.wall.toString(16)}`;
  // Sky, haze and the far skyline: flipped copies of the terrace's own backdrop run on beside it, and a
  // city of nearer buildings fills the sky down to the plots' roofs (no empty roof slab beside the building).
  const tiles: [string, number, number][] = [
    [roofBackdropTexture(scene, theme), ROOF.top, -1001.3],
    [roofHazeTexture(scene, theme), ROOF.parapetTop - 150, -1001.2],
  ];
  [-1, 1].forEach((k) => {
    tiles.forEach(([texture, y, depth]) => addArt(scene, k * GAME_WIDTH, y, texture, 0, 0).setFlipX(true).setDepth(depth));
    addArt(scene, k * GAME_WIDTH, BACKDROP_BOTTOM, paintTexture(scene, `${key}-city-${k}`, GAME_WIDTH, SKYLINE_BOTTOM - BACKDROP_BOTTOM, (ctx) => paintCity(ctx, theme, k)), 0, 0).setDepth(-1001.1);
  });

  // Further houses past each plot.
  const houses = (side: Side, x0: number, x1: number) =>
    addArt(scene, x0, HOUSE_TOP, paintTexture(scene, `${key}-houses-${side}`, x1 - x0, HOUSE_HEIGHT, (ctx) => paintHouses(ctx, theme, street, x1 - x0, side)), 0, 0).setDepth(-1000.5);
  houses('left', PAINTED.left, BAKERY.left);
  houses('right', WORLD.right, PAINTED.right);
  // Their roofs: flat roofs with parapets, air conditioners and chimneys (also over the plot for sale, which is
  // the side wall of the house behind it, see paintPlot).
  const roofline = (name: string, x0: number, x1: number, seed: number) =>
    addArt(scene, x0, HOUSE_TOP - ROOFLINE_HEIGHT, paintTexture(scene, `${key}-roof-${name}`, x1 - x0, ROOFLINE_HEIGHT, (ctx) => {
      ctx.translate(0, -(HOUSE_TOP - ROOFLINE_HEIGHT));
      paintRoofline(ctx, 0, x1 - x0, seed);
      fadeRoof(ctx, x1 - x0, name === 'left' ? 'left' : 'right');
    }), 0, 0).setDepth(-1000.4);
  roofline('left', PAINTED.left, BAKERY.left, 31);
  roofline('right', WORLD.right, PAINTED.right, 47);
  addArt(scene, BAKERY.left, HOUSE_TOP - ROOFLINE_HEIGHT - 20, paintTexture(scene, `${key}-bakery-roof`, BAKERY.width, ROOFLINE_HEIGHT + 20, (ctx) => {
    ctx.translate(0, 20);
    paintBakeryRoof(ctx);
  }), 0, 0).setDepth(-999.9);

  // The bakery next door, and what stands in front of it on the pavement.
  addArt(scene, BAKERY.left, HOUSE_TOP, paintTexture(scene, `${key}-bakery`, BAKERY.width, HOUSE_HEIGHT, (ctx) => paintBakery(ctx, street)), 0, 0).setDepth(-1000);
  addArt(scene, BAKERY.left + 14, FACE_BOTTOM + 32, paintTexture(scene, 'bakery-pots', 120, 120, paintPots), 0, 110).setDepth(FACE_BOTTOM + 32);
  addArt(scene, BAKERY.left + 296, FACE_BOTTOM + 52, paintTexture(scene, 'bakery-board', 90, 140, paintChalkboard), 45, 134).setDepth(FACE_BOTTOM + 52);
  addArt(scene, BAKERY.left + 410, FACE_BOTTOM + 28, paintTexture(scene, 'bakery-bike', 170, 110, paintBike), 85, 100).setDepth(FACE_BOTTOM + 28);

  // The plot for sale.
  const hubClosed: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[] = [];
  hubClosed.push(addArt(scene, HUB.plotLeft, PLOT_TOP, paintTexture(scene, `${key}-plot`, PLOT_WIDTH, PLOT_BOTTOM - PLOT_TOP, paintPlot), 0, 0).setDepth(-999));
  const boardWidth = SALE_BOARD.width + 40;
  const boardKey = paintTexture(scene, 'plot-board', boardWidth, SALE_BOARD.height + 120, paintSaleBoard);
  hubClosed.push(addArt(scene, SALE_BOARD.x, SALE_BOARD.base, boardKey, boardWidth / 2, SALE_BOARD.height + 112).setDepth(SALE_BOARD.base));
  const boardTop = SALE_BOARD.base - SALE_BOARD.height - 112;
  const label = (y: number, text: string, size: number, color: string, stroke: string, thickness: number) =>
    scene.add
      .text(SALE_BOARD.x, boardTop + y, text, { fontFamily: FONT, fontSize: `${size}px`, color, stroke, strokeThickness: thickness, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(SALE_BOARD.base + 1);
  const title = label(58, t('hub.forSale'), 58, '#fff3d6', '#0b2a2a', 8);
  const ribbon = label(SALE_BOARD.height - 116 + 25 + 0, t('hub.comingSoon'), 34, '#3a2208', '#ffe9a8', 0);
  const hint = label(SALE_BOARD.height - 30, t('hub.courierHub'), 28, '#ffd98a', '#0b2a2a', 5);
  hubClosed.push(title, ribbon, hint);
  // The ribbon breathes gently, so the plot invites a tap.
  scene.tweens.add({ targets: ribbon, scale: { from: 1, to: 1.07 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

  // Strips of fog at the world's far ends.
  const fogHeight = LOT.bottom - ROOF.top;
  [PAINTED.left, WORLD.right].forEach((x, i) =>
    addArt(
      scene,
      x,
      ROOF.top,
      paintTexture(scene, `${key}-fog-${i}`, EDGE, fogHeight, (ctx) => {
        ctx.fillStyle = hGradient(
          ctx,
          0,
          EDGE,
          i === 0
            ? [
                [0, `rgba(${FOG},1)`],
                [1, `rgba(${FOG},0)`],
              ]
            : [
                [0, `rgba(${FOG},0)`],
                [1, `rgba(${FOG},1)`],
              ],
        );
        ctx.fillRect(0, 0, EDGE, fogHeight);
      }),
      0,
      0,
    ).setDepth(5900),
  );

  // The building's own outer walls, cut open at the front. The right one gets a pass-through for the
  // couriers once the hub stands.
  const facade = `${streetKey(street)}-facade`;
  const pier = (side: Side, passThrough: boolean) =>
    addArt(
      scene,
      side === 'left' ? -PIER : GAME_WIDTH,
      PIER_TOP,
      paintTexture(scene, `${key}-pier-${side}${passThrough ? '-hub' : ''}`, PIER, FACE_BOTTOM - PIER_TOP, (ctx) => paintPier(ctx, scene, theme, side, facade, passThrough)),
      0,
      0,
    ).setDepth(-999.5);
  pier('left', false);
  const pierClosed = pier('right', false);
  const pierOpen = pier('right', true).setVisible(false);

  return {
    setHubClosed: (closed, animate) => {
      pierClosed.setVisible(closed);
      pierOpen.setVisible(!closed);
      hubClosed.forEach((item) => {
        scene.tweens.killTweensOf(item);
        if (closed) item.setVisible(true).setAlpha(1);
        else if (animate && item.visible) scene.tweens.add({ targets: item, alpha: 0, duration: 700, onComplete: () => item.setVisible(false) });
        else item.setVisible(false);
      });
    },
  };
}

// --- Things on the pavement in front of the bakery -----------------------------------------

// Two terracotta pots with herbs and a lavender tub. Origin: bottom left.
function paintPots(ctx: Ctx): void {
  const random = seeded(12);
  [
    [34, 100, 26],
    [88, 104, 20],
  ].forEach(([x, y, r]) => {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(ctx, x + 4, y + 2, r + 6, 6);
    ctx.fill();
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = random() < 0.5 ? '#4f8a3c' : '#78ab50';
      ellipse(ctx, x + (random() - 0.5) * r * 1.8, y - 36 - random() * 34, 6, 4);
      ctx.fill();
    }
    ctx.fillStyle = vGradient(ctx, y - 36, y, [
      [0, css(0xb9583a, 0.2)],
      [1, css(0xb9583a, -0.35)],
    ]);
    ctx.beginPath();
    ctx.moveTo(x - r, y - 36);
    ctx.lineTo(x + r, y - 36);
    ctx.lineTo(x + r * 0.7, y);
    ctx.lineTo(x - r * 0.7, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(x - r, y - 38, r * 2, 4);
  });
  const x = 62;
  const y = 90;
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = '#6a8a46';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 10 + i * 2.5, y - 20);
    ctx.lineTo(x - 14 + i * 3.5, y - 60 - random() * 12);
    ctx.stroke();
    ctx.fillStyle = '#9b7ad0';
    ellipse(ctx, x - 14 + i * 3.5, y - 62 - random() * 8, 2.6, 5);
    ctx.fill();
  }
}

// An A-frame chalkboard menu. Origin: the foot at (45, 134).
function paintChalkboard(ctx: Ctx): void {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ellipse(ctx, 48, 134, 38, 6);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, 0, 130, [
    [0, '#8a5a34'],
    [1, '#5a3a22'],
  ]);
  ctx.beginPath();
  ctx.moveTo(12, 130);
  ctx.lineTo(20, 8);
  ctx.lineTo(70, 8);
  ctx.lineTo(78, 130);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#26332f';
  ctx.beginPath();
  ctx.moveTo(19, 120);
  ctx.lineTo(26, 16);
  ctx.lineTo(64, 16);
  ctx.lineTo(71, 120);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  paintWheat(ctx, 45, 52, 0.9, 'rgba(255,240,200,0.9)');
  [76, 88, 100].forEach((y, i) => {
    ctx.beginPath();
    ctx.moveTo(30 + i, y);
    ctx.lineTo(60 - i * 3, y);
    ctx.stroke();
  });
}

// A bicycle with a bread basket. Origin: the ground between the wheels (85, 100).
function paintBike(ctx: Ctx): void {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 88, 100, 70, 7);
  ctx.fill();
  [
    [34, 70],
    [140, 70],
  ].forEach(([x, y]) => {
    ctx.strokeStyle = '#1f2326';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(180,190,195,0.5)';
    ctx.lineWidth = 1;
    for (let a = 0; a < 6; a++) {
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 28, y + Math.sin(a) * 28);
      ctx.lineTo(x - Math.cos(a) * 28, y - Math.sin(a) * 28);
      ctx.stroke();
    }
  });
  ctx.strokeStyle = '#2f9a86';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(34, 70);
  ctx.lineTo(70, 36);
  ctx.lineTo(120, 36);
  ctx.lineTo(140, 70);
  ctx.moveTo(70, 36);
  ctx.lineTo(86, 70);
  ctx.lineTo(34, 70);
  ctx.moveTo(120, 36);
  ctx.lineTo(112, 14);
  ctx.moveTo(100, 14);
  ctx.lineTo(126, 14);
  ctx.stroke();
  ctx.fillStyle = '#3a2a20';
  roundRect(ctx, 56, 28, 28, 8, 4);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, 4, 26, [
    [0, '#c79a5a'],
    [1, '#7a5530'],
  ]);
  roundRect(ctx, 130, 10, 32, 22, 5);
  ctx.fill();
  ctx.fillStyle = '#e0a458';
  [0, 1, 2].forEach((i) => {
    ctx.save();
    ctx.translate(138 + i * 9, 12);
    ctx.rotate(-0.25 + i * 0.12);
    roundRect(ctx, -3, -22, 7, 26, 3);
    ctx.fill();
    ctx.restore();
  });
}

// The "for sale" board on two posts. Origin: bottom centre (the posts' foot). The texts are added on
// top as real text, so they follow the language.
function paintSaleBoard(ctx: Ctx): void {
  const w = SALE_BOARD.width;
  const h = SALE_BOARD.height;
  const ox = 20;
  const foot = h + 112;
  const top = foot - 112 - h;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, ox + w / 2 + 6, foot + 2, w * 0.5, 12);
  ctx.fill();
  // Posts.
  [ox + 60, ox + w - 60].forEach((px) => {
    ctx.fillStyle = hGradient(ctx, px - 8, px + 8, [
      [0, '#9a7040'],
      [1, '#5e4122'],
    ]);
    ctx.fillRect(px - 8, foot - 150, 16, 150);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(px - 8, foot - 150, 2, 150);
  });
  // Board: dark teal body, gold border, a lit top and a gold ribbon.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, ox + 6, top + 8, w, h, 16);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, top, top + h, [
    [0, '#2c7c76'],
    [1, '#143c3c'],
  ]);
  roundRect(ctx, ox, top, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = vGradient(ctx, top, top + h, [
    [0, '#ffe08a'],
    [1, '#b8862a'],
  ]);
  ctx.lineWidth = 6;
  roundRect(ctx, ox + 8, top + 8, w - 16, h - 16, 10);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, ox + 14, top + 12, w - 28, 28, 8);
  ctx.fill();
  // The ribbon behind "coming soon".
  const ribbonTop = top + h - 116;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(ox + 4, ribbonTop + 6, w - 8, 50);
  ctx.fillStyle = vGradient(ctx, ribbonTop, ribbonTop + 50, [
    [0, '#ffd45a'],
    [1, '#e8a31e'],
  ]);
  ctx.fillRect(ox - 8, ribbonTop, w + 16, 50);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(ox - 8, ribbonTop, w + 16, 2);
  ctx.fillStyle = '#a8680c';
  [ox - 8, ox + w - 4].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, ribbonTop + 50);
    ctx.lineTo(x + 12, ribbonTop + 50);
    ctx.lineTo(x + 12, ribbonTop + 62);
    ctx.closePath();
    ctx.fill();
  });
  // Screws in the corners.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  [
    [ox + 22, top + 22],
    [ox + w - 22, top + 22],
    [ox + 22, top + h - 22],
    [ox + w - 22, top + h - 22],
  ].forEach(([x, y]) => {
    ellipse(ctx, x, y, 3, 3);
    ctx.fill();
  });
}

// --- Neighbouring houses -----------------------------------------------------------------

// A plaster front with tall shuttered windows, a cornice and a shop on the ground floor. Local
// coordinates: x from 0 at the far end of the strip, y from HOUSE_TOP. The inner end (next to the
// building's wall) is at SURROUND - PIER for the left side; the right side is painted mirrored.
function paintHouses(ctx: Ctx, theme: CityTheme, street: StreetTheme, strip: number, side: Side): void {
  const width = strip;
  const height = FACE_BOTTOM - HOUSE_TOP;
  ctx.save();
  if (side === 'right') {
    ctx.translate(strip, 0);
    ctx.scale(-1, 1);
  }
  const random = seeded(theme.wall + 31);
  const wall = street.facadeColor;
  // Plaster in the street's own color, a little darker than the front wall.
  ctx.fillStyle = vGradient(ctx, 0, height, [
    [0, css(wall, -0.36)],
    [0.25, css(wall, -0.2)],
    [1, css(wall, -0.1)],
  ]);
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(40,25,10,0.08)';
    ctx.fillRect(random() * width, random() * height, 2.5, 1.6);
  }
  // Houses 190 wide with a pilaster between them.
  const lot = 190;
  for (let hx = width - lot; hx > -lot; hx -= lot) {
    const tone = 0.04 * ((Math.round(hx / lot) % 3) - 1);
    ctx.fillStyle = `rgba(${tone > 0 ? '255,255,255' : '30,15,5'},${Math.abs(tone) * 2})`;
    ctx.fillRect(hx, 0, lot, height);
    ctx.fillStyle = hGradient(ctx, hx - 6, hx + 6, [
      [0, 'rgba(0,0,0,0.25)'],
      [1, 'rgba(255,255,255,0.12)'],
    ]);
    ctx.fillRect(hx - 6, 0, 12, height);
    // Two floors of tall windows: frame, glass reflecting the sky, shutters, sill and lintel.
    [96, 408].forEach((wy) => paintWindow(ctx, hx + lot / 2, wy, 74, 190, wall, random));
    // Shop: dark glass under an awning.
    const shopTop = height - 176;
    ctx.fillStyle = 'rgba(25,20,18,0.9)';
    ctx.fillRect(hx + 26, shopTop + 40, lot - 52, 108);
    ctx.fillStyle = vGradient(ctx, shopTop + 40, shopTop + 148, [
      [0, 'rgba(180,205,220,0.45)'],
      [1, 'rgba(60,80,95,0.1)'],
    ]);
    ctx.fillRect(hx + 30, shopTop + 44, lot - 60, 100);
    ctx.fillStyle = css(theme.accent, -0.1);
    ctx.beginPath();
    ctx.moveTo(hx + 14, shopTop + 4);
    ctx.lineTo(hx + lot - 14, shopTop + 4);
    ctx.lineTo(hx + lot - 4, shopTop + 40);
    ctx.lineTo(hx + 4, shopTop + 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,248,236,0.85)';
    for (let s = 0; s < 6; s += 2) {
      const sw = (lot - 28) / 6;
      ctx.fillRect(hx + 14 + s * sw, shopTop + 4, sw, 36);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(hx + 4, shopTop + 40, lot - 8, 6);
  }
  // Cornice under the slab, with a shadow below it.
  ctx.fillStyle = vGradient(ctx, 0, 40, [
    [0, 'rgba(10,5,0,0.55)'],
    [1, 'rgba(10,5,0,0)'],
  ]);
  ctx.fillRect(0, 0, width, 40);
  // The plinth where the house meets the pavement.
  ctx.fillStyle = vGradient(ctx, height - 24, height, [
    [0, css(street.trim, -0.35)],
    [1, css(street.trim, -0.55)],
  ]);
  ctx.fillRect(0, height - 24, width, 24);
  // The building's wall shades the house next to it.
  ctx.fillStyle = hGradient(ctx, width - 46, width, [
    [0, 'rgba(10,5,0,0)'],
    [1, 'rgba(10,5,0,0.4)'],
  ]);
  ctx.fillRect(width - 46, 0, 46, height);
  ctx.restore();
  fade(ctx, strip, side, 0, height);
}

function paintWindow(ctx: Ctx, cx: number, top: number, w: number, h: number, wall: number, random: () => number): void {
  const x = cx - w / 2;
  // Lintel and the shadow in the reveal.
  ctx.fillStyle = css(wall, 0.12);
  ctx.fillRect(x - 10, top - 14, w + 20, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(x - 10, top - 14, w + 20, 1.5);
  ctx.fillStyle = 'rgba(20,10,0,0.55)';
  ctx.fillRect(x - 3, top - 2, w + 6, h + 4);
  // Glass: the sky above, darker room below, with a mullion cross.
  ctx.fillStyle = vGradient(ctx, top, top + h, [
    [0, 'rgba(170,200,220,0.9)'],
    [0.5, 'rgba(90,115,135,0.9)'],
    [1, 'rgba(45,55,70,0.95)'],
  ]);
  ctx.fillRect(x + 3, top + 2, w - 6, h - 4);
  if (random() < 0.4) {
    ctx.fillStyle = 'rgba(255,248,230,0.5)';
    ctx.fillRect(x + 8, top + 8, w - 16, 70);
  }
  ctx.fillStyle = css(wall, 0.35);
  ctx.fillRect(x + w / 2 - 2, top + 2, 4, h - 4);
  ctx.fillRect(x + 3, top + h * 0.38, w - 6, 4);
  // Open shutters on both sides.
  [-1, 1].forEach((d) => {
    ctx.fillStyle = hGradient(ctx, d < 0 ? x - 26 : x + w, d < 0 ? x : x + w + 26, [
      [0, d < 0 ? 'rgba(80,100,85,1)' : 'rgba(60,80,66,1)'],
      [1, d < 0 ? 'rgba(60,80,66,1)' : 'rgba(80,100,85,1)'],
    ]);
    ctx.fillRect(d < 0 ? x - 26 : x + w, top, 26, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1;
    for (let sy = top + 8; sy < top + h; sy += 8) {
      ctx.beginPath();
      ctx.moveTo(d < 0 ? x - 24 : x + w + 2, sy);
      ctx.lineTo(d < 0 ? x - 2 : x + w + 24, sy);
      ctx.stroke();
    }
  });
  // Sill with a shadow under it.
  ctx.fillStyle = css(wall, 0.3);
  ctx.fillRect(x - 8, top + h, w + 16, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(x - 8, top + h + 8, w + 16, 5);
}

// --- The building's outer wall -----------------------------------------------------------

// The cut face of a side wall: plaster skin on the outside, concrete in the middle (the section),
// the floor slabs running through it, a coping on top, and below the cut the front wall's end.
// Local coordinates: x from the wall's outer face for the left side (mirrored for the right), y
// from PIER_TOP.
function paintPier(ctx: Ctx, scene: Phaser.Scene, theme: CityTheme, side: Side, facadeKey: string, passThrough: boolean): void {
  const random = seeded(theme.wall + 77);
  ctx.save();
  // Light comes from the top left: the left wall's outer face catches it, the right one is shaded.
  if (side === 'right') {
    ctx.translate(PIER, 0);
    ctx.scale(-1, 1);
  }
  const cutBottom = FRONT.capTop - PIER_TOP;
  const skin = 10;
  // Plaster skin and the concrete section.
  ctx.fillStyle = hGradient(ctx, 0, skin, [
    [0, css(theme.wall, 0.25)],
    [1, css(theme.wall, 0.02)],
  ]);
  ctx.fillRect(0, 0, skin, cutBottom);
  ctx.fillStyle = hGradient(ctx, skin, PIER, [
    [0, '#8d887e'],
    [1, '#6a655c'],
  ]);
  ctx.fillRect(skin, 0, PIER - skin, cutBottom);
  for (let i = 0; i < 520; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(30,20,10,0.14)';
    ctx.fillRect(skin + random() * (PIER - skin), random() * cutBottom, 2.2, 1.4);
  }
  // Steel reinforcement dots, as an architect's section shows them.
  ctx.fillStyle = 'rgba(30,25,20,0.35)';
  for (let y = 40; y < cutBottom; y += 44) {
    ellipse(ctx, skin + 9, y, 1.6, 1.6);
    ctx.fill();
    ellipse(ctx, PIER - 9, y, 1.6, 1.6);
    ctx.fill();
  }
  // Floor slabs cut through the wall: the terrace slab and the dining room's floor slab.
  const slabs: [number, number][] = [
    [ROOF.deckBottom - PIER_TOP - 2, ROOF.edgeBottom + SLAB_DROP - ROOF.deckBottom + 2],
    [FRONT.floorEnd - 40 - PIER_TOP, 38],
  ];
  slabs.forEach(([y, h]) => {
    ctx.fillStyle = vGradient(ctx, y, y + h, [
      [0, '#cfc9bc'],
      [0.25, '#a9a396'],
      [1, '#6c675e'],
    ]);
    ctx.fillRect(skin, y, PIER - skin, h);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(skin, y, PIER - skin, 1.5);
    ctx.fillStyle = 'rgba(20,12,5,0.45)';
    ctx.fillRect(skin, y + h - 2, PIER - skin, 2);
    // The plaster skin stops at the slab's edge and wraps it.
    ctx.fillStyle = css(theme.wall, 0.08);
    ctx.fillRect(0, y, skin, h);
  });
  // Lit outer edge and the dark inner edge where the wall meets the room.
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(0, 0, 1.5, cutBottom);
  ctx.fillStyle = hGradient(ctx, PIER - 8, PIER + 14, [
    [0, 'rgba(10,5,0,0.35)'],
    [1, 'rgba(10,5,0,0)'],
  ]);
  ctx.fillRect(PIER - 8, 0, 22, cutBottom);
  if (passThrough) paintPassThrough(ctx, PIER_TOP);
  // Coping: the wall's top face, lit, with a front lip.
  ctx.fillStyle = vGradient(ctx, 0, 12, [
    [0, '#f6f1e8'],
    [1, '#cfc8ba'],
  ]);
  ctx.fillRect(-3, 0, PIER + 3, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(-3, 0, PIER + 3, 1.5);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-3, 12, PIER + 3, 3);
  // Where the cut section meets the lower wall: a drip ledge.
  ctx.fillStyle = rgba(0x000000, 0.25);
  ctx.fillRect(0, cutBottom - 2, PIER, 3);
  ctx.restore();
  // The front wall's end: the facade's outermost strip, mirrored so its coping, face and plinth continue.
  const source = scene.textures.get(facadeKey).getSourceImage() as HTMLCanvasElement;
  const y0 = FRONT.capTop - FACADE_TEXTURE_TOP;
  const h0 = FACE_BOTTOM - FRONT.capTop;
  ctx.save();
  ctx.translate(PIER, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(source, side === 'left' ? 0 : (GAME_WIDTH - PIER) * ART_RES, y0 * ART_RES, PIER * ART_RES, h0 * ART_RES, 0, cutBottom, PIER, h0);
  ctx.restore();
}

// A doorway cut through the wall for the couriers: the concrete is cleared and a stone threshold runs
// from the kitchen's side to the hub, between two jambs. Drawn in the pier's own (possibly mirrored) space.
function paintPassThrough(ctx: Ctx, pierTop: number): void {
  const y0 = HUB_PASS.y0 - pierTop;
  const y1 = HUB_PASS.y1 - pierTop;
  ctx.clearRect(-4, y0, PIER + 20, y1 - y0);
  ctx.fillStyle = vGradient(ctx, y0, y1, [
    [0, '#b9b2a4'],
    [1, '#d2ccbd'],
  ]);
  ctx.fillRect(0, y0, PIER, y1 - y0);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = 12; x < PIER; x += 16) ctx.fillRect(x, y0, 1.6, y1 - y0);
  // Jambs: the cut faces of the wall above and below the opening, lit above and shaded below.
  ctx.fillStyle = vGradient(ctx, y0 - 6, y0 + 8, [
    [0, '#a7a194'],
    [1, '#5f5a50'],
  ]);
  ctx.fillRect(0, y0 - 6, PIER, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(0, y0 - 6, PIER, 1.5);
  ctx.fillStyle = vGradient(ctx, y1 - 4, y1 + 8, [
    [0, '#d8d2c4'],
    [1, '#7c776c'],
  ]);
  ctx.fillRect(0, y1 - 4, PIER, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(0, y1 + 8, PIER, 3);
  // A brushed-steel threshold strip across the middle.
  ctx.fillStyle = vGradient(ctx, 0, 1, [[0, '#8a949a'], [1, '#8a949a']]);
  ctx.fillRect(PIER / 2 - 3, y0 + 8, 6, y1 - y0 - 12);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(PIER / 2 - 3, y0 + 8, 1.4, y1 - y0 - 12);
}

// The far edge of a roof strip fades into the dark like the houses below it.
function fadeRoof(ctx: Ctx, width: number, side: Side): void {
  const from = side === 'left' ? width * 0.45 : width * 0.55;
  const to = side === 'left' ? 0 : width;
  ctx.fillStyle = hGradient(ctx, from, to, [
    [0, `rgba(${FOG},0)`],
    [1, `rgba(${FOG},0.9)`],
  ]);
  ctx.fillRect(0, HOUSE_TOP - ROOFLINE_HEIGHT, width, ROOFLINE_HEIGHT);
}

// --- The city behind the plots -------------------------------------------------------------

// The skyline's buildings stand on this line, just behind the roofs of the plots.
const SKYLINE_BOTTOM = HOUSE_TOP;

// Sky continuing from the terrace's backdrop (same colours at its lower edge) with two rows of hazy buildings,
// a far one and a nearer one with lit windows, standing behind the roofs. y from BACKDROP_BOTTOM to SKYLINE_BOTTOM.
function paintCity(ctx: Ctx, theme: CityTheme, side: number): void {
  const height = SKYLINE_BOTTOM - BACKDROP_BOTTOM;
  const random = seeded(theme.wall + 131 + side * 17);
  // The backdrop's lower edge is its gradient end under a veil of haze: the same blend here, so there is no seam.
  const channel = (a: number, b: number, shift: number) => Math.round((((a >> shift) & 255) * 0.45) + (((b >> shift) & 255) * 0.55));
  const lit = shade(theme.sky, 0.55);
  const seam = (channel(lit, theme.sky, 16) << 16) | (channel(lit, theme.sky, 8) << 8) | channel(lit, theme.sky, 0);
  ctx.fillStyle = vGradient(ctx, 0, height, [
    [0, rgba(seam, 1)],
    [1, css(seam, 0.12)],
  ]);
  ctx.fillRect(0, 0, GAME_WIDTH, height);
  const rows = [
    { color: css(theme.sky, 0.28, 0.9), min: 60, max: 230, window: 'rgba(255,255,255,0.14)', gap: 4 },
    { color: css(theme.tileA, -0.3, 0.96), min: 40, max: 150, window: 'rgba(255,217,140,0.7)', gap: 10 },
  ];
  rows.forEach((row, r) => {
    for (let x = -10; x < GAME_WIDTH; ) {
      const w = 54 + random() * 80;
      const h = row.min + random() * (row.max - row.min);
      const top = height - 30 - h + (r === 0 ? 0 : 20);
      ctx.fillStyle = vGradient(ctx, top, height, [
        [0, row.color],
        [1, css(theme.sky, 0.45, 0.95)],
      ]);
      ctx.fillRect(x, top, w, height - top);
      if (random() < 0.4) {
        ctx.fillRect(x + w / 2 - 1.5, top - 24, 3, 26);
      } else if (random() < 0.3) {
        ctx.beginPath();
        ctx.arc(x + w / 2, top, w * 0.32, Math.PI, 0);
        ctx.fill();
      }
      ctx.fillStyle = row.window;
      for (let wy = top + 12; wy < height - 40; wy += 17) {
        for (let wx = x + 8; wx < x + w - 10; wx += 14) if (random() < 0.5) ctx.fillRect(wx, wy, 5, 8);
      }
      x += w + random() * row.gap;
    }
  });
  // Haze at the foot, so the roofs stand in front of it.
  ctx.fillStyle = vGradient(ctx, height - 90, height, [
    [0, rgba(theme.sky, 0)],
    [1, rgba(theme.sky, 0.5)],
  ]);
  ctx.fillRect(0, height - 90, GAME_WIDTH, 90);
}

import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { FRONT, LOT, ROOF } from './layout';
import { ART_RES, type Ctx, addArt, css, ellipse, hGradient, paintTexture, rgba, seeded, vGradient } from './paint';
import { FACADE_TEXTURE_TOP, streetKey } from './street';
import type { StreetTheme } from './streetThemes';
import { BACKDROP_BOTTOM, BASE_TOP, SLAB_DROP, roofBackdropTexture, roofBaseTexture, roofHazeTexture } from './terraceArt';
import type { CityTheme } from './themes';
import { CLOSED_TOP, lotClosedTexture, lotGroundTexture, lotWallTexture, WALL_TOP } from './lot';

// What the camera shows beside the building when it is zoomed out. The building is a box cut open at
// the front: its two outer walls show as thick cut sections (the piers), and next to them stand
// the neighbouring houses of the street, so there is no empty void. The pavement, the road and the
// lot simply continue by mirroring their own textures.

// Width of the strip drawn left and right of the world.
export const SURROUND = 420;
// Thickness of the building's outer walls, seen as the cut face at the front.
const PIER = 48;
// The pier's top: a low parapet at the terrace's front edge.
const PIER_TOP = ROOF.deckBottom - 96;
const FACE_BOTTOM = FRONT.faceBottom + 6;
// Neighbouring houses reach down from the slab line to the pavement.
const HOUSE_TOP = ROOF.edgeBottom + SLAB_DROP;
const FOG = '24,14,8';

type Side = 'left' | 'right';

// Draws a band of an existing texture, mirrored at the world's edge, so patterns run on seamlessly.
// srcTop is the world y of the source texture's top; the band is world y0..y1.
function mirror(ctx: Ctx, scene: Phaser.Scene, srcKey: string, srcTop: number, side: Side, y0: number, y1: number, destTop: number): void {
  const source = scene.textures.get(srcKey).getSourceImage() as HTMLCanvasElement;
  ctx.save();
  ctx.translate(SURROUND, 0);
  ctx.scale(-1, 1);
  const sx = side === 'left' ? 0 : (GAME_WIDTH - SURROUND) * ART_RES;
  ctx.drawImage(source, sx, (y0 - srcTop) * ART_RES, SURROUND * ART_RES, (y1 - y0) * ART_RES, 0, y0 - destTop, SURROUND, y1 - y0);
  ctx.restore();
}

// Darkens the outer end of a strip into the background so it does not end in a hard edge.
function fade(ctx: Ctx, side: Side, top: number, bottom: number): void {
  const inner = side === 'left' ? SURROUND : 0;
  const outer = side === 'left' ? 0 : SURROUND;
  const from = inner + (outer - inner) * 0.65;
  ctx.fillStyle = hGradient(ctx, from, outer, [
    [0, `rgba(${FOG},0)`],
    [1, `rgba(${FOG},0.9)`],
  ]);
  ctx.fillRect(0, top, SURROUND, bottom - top);
}

export interface Surroundings {
  // The lot's margin follows the lot: a gravel plot behind a fence until it is bought.
  setLotClosed: (closed: boolean, animate: boolean) => void;
}

export function drawSurroundings(scene: Phaser.Scene, theme: CityTheme, street: StreetTheme, direction: 1 | -1): Surroundings {
  const key = `surround-${streetKey(street)}-${theme.sky.toString(16)}-${theme.wall.toString(16)}`;
  const sky = roofBackdropTexture(scene, theme);
  const haze = roofHazeTexture(scene, theme);
  const base = roofBaseTexture(scene, theme);
  const ground = `${streetKey(street)}-ground`;
  const lotGround = lotGroundTexture(scene, direction);
  const lotWall = lotWallTexture(scene, street);
  const facade = `${streetKey(street)}-facade`;
  const lotClosed = lotClosedTexture(scene);
  const closedImages: Phaser.GameObjects.Image[] = [];
  const skyBottom = HOUSE_TOP + 60;
  const lotBottom = LOT.bottom;
  const groundTop = FRONT.capTop - 6;

  (['left', 'right'] as Side[]).forEach((side) => {
    const x = side === 'left' ? -SURROUND : GAME_WIDTH;
    // Neighbouring houses, farthest back.
    addArt(scene, x, HOUSE_TOP, paintTexture(scene, `${key}-houses-${side}`, SURROUND, FACE_BOTTOM - HOUSE_TOP, (ctx) => paintHouses(ctx, theme, street, side)), 0, 0).setDepth(
      -1002,
    );
    // Sky, haze and the roof line (the roof deck, parapet and slab continue as the neighbours' roofs).
    addArt(
      scene,
      x,
      ROOF.top,
      paintTexture(scene, `${key}-sky-${side}`, SURROUND, skyBottom - ROOF.top, (ctx) => {
        mirror(ctx, scene, sky, ROOF.top, side, ROOF.top, BACKDROP_BOTTOM, ROOF.top);
        mirror(ctx, scene, haze, ROOF.parapetTop - 150, side, ROOF.parapetTop - 150, ROOF.parapetTop + 50, ROOF.top);
        mirror(ctx, scene, base, BASE_TOP, side, BASE_TOP, skyBottom, ROOF.top);
        fade(ctx, side, ROOF.top, skyBottom);
      }),
      0,
      0,
    ).setDepth(-1001);
    // Pavement, road and lot.
    addArt(
      scene,
      x,
      groundTop,
      paintTexture(scene, `${key}-ground-${side}`, SURROUND, lotBottom - groundTop, (ctx) => {
        mirror(ctx, scene, ground, groundTop, side, groundTop, LOT.top, groundTop);
        mirror(ctx, scene, lotGround, LOT.top, side, LOT.top, lotBottom, groundTop);
        fade(ctx, side, 0, lotBottom - groundTop);
      }),
      0,
      0,
    ).setDepth(-996);
    // The hedge and low wall along the lot's front stand above the gravel of a lot not yet bought.
    addArt(
      scene,
      x,
      WALL_TOP - 40,
      paintTexture(scene, `${key}-wall-${side}`, SURROUND, lotBottom - WALL_TOP + 40, (ctx) => {
        mirror(ctx, scene, lotWall, WALL_TOP - 40, side, WALL_TOP - 40, lotBottom, WALL_TOP - 40);
        fade(ctx, side, 0, lotBottom - WALL_TOP + 40);
      }),
      0,
      0,
    ).setDepth(WALL_TOP + 10);
    const closedBottom = WALL_TOP + 24;
    closedImages.push(
      addArt(
        scene,
        x,
        CLOSED_TOP,
        paintTexture(scene, `${key}-closed-${side}`, SURROUND, closedBottom - CLOSED_TOP, (ctx) => {
          mirror(ctx, scene, lotClosed, CLOSED_TOP, side, CLOSED_TOP, closedBottom, CLOSED_TOP);
          fade(ctx, side, 0, closedBottom - CLOSED_TOP);
        }),
        0,
        0,
      )
        .setDepth(LOT.top + 14)
        .setVisible(false),
    );
    // The building's own outer wall, cut open at the front.
    const px = side === 'left' ? -PIER : GAME_WIDTH;
    addArt(scene, px, PIER_TOP, paintTexture(scene, `${key}-pier-${side}`, PIER, FACE_BOTTOM - PIER_TOP, (ctx) => paintPier(ctx, scene, theme, side, facade)), 0, 0).setDepth(-999.5);
  });

  return {
    setLotClosed: (closed, animate) =>
      closedImages.forEach((image) => {
        scene.tweens.killTweensOf(image);
        if (closed) image.setVisible(true).setAlpha(1);
        else if (animate && image.visible) scene.tweens.add({ targets: image, alpha: 0, duration: 700, onComplete: () => image.setVisible(false) });
        else image.setVisible(false);
      }),
  };
}

// --- Neighbouring houses -----------------------------------------------------------------

// A plaster front with tall shuttered windows, a cornice and a shop on the ground floor. Local
// coordinates: x from 0 at the far end of the strip, y from HOUSE_TOP. The inner end (next to the
// building's wall) is at SURROUND - PIER for the left side; the right side is painted mirrored.
function paintHouses(ctx: Ctx, theme: CityTheme, street: StreetTheme, side: Side): void {
  const width = SURROUND - PIER;
  const height = FACE_BOTTOM - HOUSE_TOP;
  ctx.save();
  if (side === 'right') {
    ctx.translate(SURROUND, 0);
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
  fade(ctx, side, 0, height);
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
function paintPier(ctx: Ctx, scene: Phaser.Scene, theme: CityTheme, side: Side, facadeKey: string): void {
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

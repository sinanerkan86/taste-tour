import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { ROOF, STAIR_DOOR } from './layout';
import { type Ctx, css, ellipse, floorShadow, hGradient, paintTexture, radial, rgba, roundRect, seeded, vGradient } from './paint';
import type { CityTheme } from './themes';

// Art of the roof terrace: the sky and skyline behind the building, the roof itself, the open-air
// furniture and the stairs (the doorway in the room's back wall and the hatch on the roof).
// Everything is painted in world coordinates or around an origin named in each comment.

const W = GAME_WIDTH;
export const BACKDROP_BOTTOM = ROOF.parapetTop + 50;
export const BASE_TOP = ROOF.parapetTop - 180;
const BASE_BOTTOM = ROOF.edgeBottom + 80;
// How far the floor slab between the terrace and the dining room hangs below the cornice line.
export const SLAB_DROP = 32;
const WARM = 0xffd99a;

const themeKey = (theme: CityTheme) => `${theme.sky.toString(16)}-${theme.wall.toString(16)}-${theme.tileA.toString(16)}-${theme.accent.toString(16)}`;

// --- Sky and skyline ---------------------------------------------------------------------

// Sky gradient with a sun glow, clouds and a hazy row of far buildings. World y from ROOF.top.
export function roofBackdropTexture(scene: Phaser.Scene, theme: CityTheme): string {
  return paintTexture(scene, `roof-backdrop-${themeKey(theme)}`, W, BACKDROP_BOTTOM - ROOF.top, (ctx) => {
    ctx.translate(0, -ROOF.top);
    const random = seeded(theme.wall);
    ctx.fillStyle = vGradient(ctx, ROOF.top, BACKDROP_BOTTOM, [
      [0, css(theme.sky, -0.3)],
      [0.5, css(theme.sky, -0.04)],
      [1, css(theme.sky, 0.55)],
    ]);
    ctx.fillRect(0, ROOF.top, W, BACKDROP_BOTTOM - ROOF.top);
    // Low sun behind the landmark.
    const sunX = 180 + random() * 700;
    ctx.fillStyle = radial(ctx, sunX, ROOF.parapetTop - 110, 0, 300, [
      [0, 'rgba(255,248,225,0.75)'],
      [0.25, 'rgba(255,240,200,0.3)'],
      [1, 'rgba(255,240,200,0)'],
    ]);
    ctx.fillRect(0, ROOF.top, W, BACKDROP_BOTTOM - ROOF.top);
    // Clouds: a few soft puffs.
    for (let i = 0; i < 7; i++) {
      const cx = random() * W;
      const cy = ROOF.top + 40 + random() * 190;
      const size = 0.7 + random() * 0.9;
      for (let p = 0; p < 5; p++) {
        const px = cx + (p - 2) * 34 * size;
        const py = cy + Math.sin(p * 1.7) * 8 * size;
        ctx.fillStyle = radial(ctx, px, py, 0, 40 * size, [
          [0, 'rgba(255,255,255,0.8)'],
          [1, 'rgba(255,255,255,0)'],
        ]);
        ellipse(ctx, px, py, 52 * size, 22 * size);
        ctx.fill();
      }
    }
    // Far buildings, hazy and a little lighter than the sky's lower edge.
    const far = css(theme.sky, -0.22, 0.85);
    for (let x = -20; x < W; ) {
      const w = 46 + random() * 70;
      const h = 40 + random() * 120;
      ctx.fillStyle = vGradient(ctx, BACKDROP_BOTTOM - h, BACKDROP_BOTTOM, [
        [0, far],
        [1, css(theme.sky, -0.1, 0.9)],
      ]);
      ctx.fillRect(x, BACKDROP_BOTTOM - h, w, h);
      if (random() < 0.3) {
        ctx.fillRect(x + w / 2 - 1.5, BACKDROP_BOTTOM - h - 26, 3, 28);
      } else if (random() < 0.3) {
        ctx.beginPath();
        ctx.arc(x + w / 2, BACKDROP_BOTTOM - h, w * 0.35, Math.PI, 0);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      for (let wy = BACKDROP_BOTTOM - h + 10; wy < BACKDROP_BOTTOM - 8; wy += 16) {
        for (let wx = x + 8; wx < x + w - 8; wx += 14) if (random() < 0.55) ctx.fillRect(wx, wy, 5, 7);
      }
      x += w + random() * 6;
    }
  });
}

// A veil of haze that softens the landmark and the far buildings toward the horizon.
export function roofHazeTexture(scene: Phaser.Scene, theme: CityTheme): string {
  return paintTexture(scene, `roof-haze-${theme.sky.toString(16)}`, W, 200, (ctx) => {
    ctx.fillStyle = vGradient(ctx, 0, 200, [
      [0, rgba(theme.sky, 0)],
      [1, rgba(theme.sky, 0.55)],
    ]);
    ctx.fillRect(0, 0, W, 200);
  });
}

// --- The roof ----------------------------------------------------------------------------

// The nearby buildings that frame the roof: x, width, height above the back parapet.
export const NEAR_BUILDINGS: [number, number, number][] = [
  [-10, 92, 150],
  [78, 70, 96],
  [140, 84, 60],
  [880, 80, 70],
  [956, 70, 124],
  [1020, 84, 168],
];

function building(ctx: Ctx, theme: CityTheme, x: number, w: number, top: number, bottom: number, random: () => number): void {
  ctx.fillStyle = hGradient(ctx, x, x + w, [
    [0, css(theme.tileA, -0.18)],
    [1, css(theme.tileA, -0.4)],
  ]);
  ctx.fillRect(x, top, w, bottom - top);
  // Roof edge and little rooftop boxes.
  ctx.fillStyle = css(theme.tileA, -0.5);
  ctx.fillRect(x - 2, top - 5, w + 4, 7);
  if (random() < 0.7) ctx.fillRect(x + 8 + random() * (w - 36), top - 18, 22, 14);
  // Lit and dark windows.
  for (let wy = top + 14; wy < bottom - 10; wy += 22) {
    for (let wx = x + 9; wx < x + w - 14; wx += 19) {
      ctx.fillStyle = random() < 0.35 ? rgba(WARM, 0.85) : 'rgba(20,25,45,0.55)';
      ctx.fillRect(wx, wy, 9, 13);
    }
  }
}

// The roof: nearby buildings framing the view, the back parapet, the tar-paper deck and the
// building's front edge. World y from BASE_TOP; the deck is plain until the terrace is opened.
export function roofBaseTexture(scene: Phaser.Scene, theme: CityTheme): string {
  return paintTexture(scene, `roof-base-${themeKey(theme)}`, W, BASE_BOTTOM - BASE_TOP, (ctx) => {
    ctx.translate(0, -BASE_TOP);
    const random = seeded(theme.tileA + 7);
    // Near buildings on both sides, so the skyline is framed.
    [
      ...NEAR_BUILDINGS,
    ].forEach(([x, w, h]) => building(ctx, theme, x, w, ROOF.parapetTop - h, ROOF.parapetTop + 30, random));

    // Back parapet: coping, wall face with pilasters, and its shadow on the deck.
    const faceTop = ROOF.parapetTop + 14;
    ctx.fillStyle = vGradient(ctx, faceTop, ROOF.deckTop, [
      [0, css(theme.wall, -0.02)],
      [1, css(theme.wall, -0.22)],
    ]);
    ctx.fillRect(0, faceTop, W, ROOF.deckTop - faceTop);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(80,50,30,0.1)';
      ctx.fillRect(random() * W, faceTop + random() * (ROOF.deckTop - faceTop), 2, 1.5);
    }
    for (let x = 0; x <= W; x += 270) {
      ctx.fillStyle = hGradient(ctx, x - 16, x + 16, [
        [0, css(theme.wall, -0.16)],
        [0.45, css(theme.wall, 0.1)],
        [1, css(theme.wall, -0.24)],
      ]);
      ctx.fillRect(x - 16, faceTop, 32, ROOF.deckTop - faceTop);
    }
    ctx.fillStyle = vGradient(ctx, ROOF.parapetTop, faceTop, [
      [0, css(0xf3ece0, 0.12)],
      [1, css(0xf3ece0, -0.18)],
    ]);
    ctx.fillRect(0, ROOF.parapetTop, W, faceTop - ROOF.parapetTop);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(0, ROOF.parapetTop, W, 2.5);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, faceTop, W, 3);

    // Deck: roofing membrane with seams, gravel and stains.
    ctx.fillStyle = vGradient(ctx, ROOF.deckTop, ROOF.deckBottom, [
      [0, '#6b6965'],
      [1, '#8a8780'],
    ]);
    ctx.fillRect(0, ROOF.deckTop, W, ROOF.deckBottom - ROOF.deckTop);
    ctx.strokeStyle = 'rgba(30,28,25,0.35)';
    ctx.lineWidth = 2;
    for (let x = 60; x < W; x += 150) {
      ctx.beginPath();
      ctx.moveTo(x, ROOF.deckTop);
      ctx.lineTo(x + (x - W / 2) * 0.08, ROOF.deckBottom);
      ctx.stroke();
    }
    for (let i = 0; i < 3400; i++) {
      const tone = random();
      ctx.fillStyle = tone < 0.4 ? 'rgba(40,38,34,0.3)' : tone < 0.8 ? 'rgba(230,225,215,0.22)' : 'rgba(120,115,105,0.4)';
      ellipse(ctx, random() * W, ROOF.deckTop + random() * (ROOF.deckBottom - ROOF.deckTop), 1.4 + random() * 2.2, 1 + random() * 1.3);
      ctx.fill();
    }
    for (let i = 0; i < 4; i++) {
      const x = 120 + random() * 840;
      const y = ROOF.deckTop + 70 + random() * 160;
      ctx.fillStyle = radial(ctx, x, y, 0, 70, [
        [0, 'rgba(130,150,165,0.4)'],
        [1, 'rgba(130,150,165,0)'],
      ]);
      ellipse(ctx, x, y, 70, 16);
      ctx.fill();
    }
    ctx.fillStyle = vGradient(ctx, ROOF.deckTop, ROOF.deckTop + 40, [
      [0, 'rgba(20,12,5,0.4)'],
      [1, 'rgba(20,12,5,0)'],
    ]);
    ctx.fillRect(0, ROOF.deckTop, W, 40);

    // The floor slab between the terrace and the dining room, cut open at the front. It is one
    // thick body of board-formed concrete: a strongly lit top edge (the walkway strip the railing
    // stands on), a darker face with horizontal formwork boards, tie holes and panel joints, a
    // chamfered drip edge, beam ends below it and a hard shadow line, then a deep shadow on the
    // room's back wall.
    const copingTop = ROOF.deckBottom - 2;
    const walkway = copingTop + 11;
    const slabBottom = ROOF.edgeBottom + SLAB_DROP;
    // Walkway strip: bright, a little lighter toward the front edge.
    ctx.fillStyle = vGradient(ctx, copingTop, walkway, [
      [0, '#efe9dd'],
      [1, '#fffdf7'],
    ]);
    ctx.fillRect(0, copingTop, W, walkway - copingTop);
    ctx.fillStyle = 'rgba(80,70,55,0.25)';
    for (let x = 90; x < W; x += 180) ctx.fillRect(x, copingTop, 1.5, walkway - copingTop);
    // The nosing: a rounded lit edge where the top turns into the face.
    ctx.fillStyle = vGradient(ctx, walkway, walkway + 5, [
      [0, '#ffffff'],
      [1, '#cfc8ba'],
    ]);
    ctx.fillRect(0, walkway, W, 5);
    // The face: concrete in the city's wall tint, lit at the top and falling dark toward the
    // underside.
    const slabFace = walkway + 5;
    ctx.fillStyle = vGradient(ctx, slabFace, slabBottom, [
      [0, css(theme.wall, -0.05)],
      [0.18, '#9a958a'],
      [0.7, '#6e695f'],
      [1, '#4a463f'],
    ]);
    ctx.fillRect(0, slabFace, W, slabBottom - slabFace);
    for (let i = 0; i < 1100; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(30,20,10,0.16)';
      ctx.fillRect(random() * W, slabFace + random() * (slabBottom - slabFace), 2.5, 1.5);
    }
    // Formwork boards: a thin dark joint with a light edge under it.
    for (let y = slabFace + 14; y < slabBottom - 6; y += 14) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y, W, 1.2);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(0, y + 1.2, W, 1);
    }
    // Panel joints and tie holes.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let x = 90; x < W; x += 180) ctx.fillRect(x, slabFace, 2.2, slabBottom - slabFace);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let x = 90; x < W; x += 180) ctx.fillRect(x + 2.2, slabFace, 1.2, slabBottom - slabFace);
    for (let x = 45; x < W; x += 90) {
      for (const y of [slabFace + 20, slabFace + 48]) {
        ctx.fillStyle = 'rgba(15,10,6,0.55)';
        ellipse(ctx, x, y, 2.4, 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x - 2, y + 2, 4, 0.8);
      }
    }
    // Chamfered drip edge at the bottom, and a hard shadow line under it.
    ctx.fillStyle = vGradient(ctx, slabBottom - 7, slabBottom, [
      [0, 'rgba(20,16,12,0)'],
      [1, 'rgba(20,16,12,0.7)'],
    ]);
    ctx.fillRect(0, slabBottom - 7, W, 7);
    // Beam ends under the slab: lit on the left, dark on the right.
    for (let x = 135; x < W; x += 270) {
      ctx.fillStyle = hGradient(ctx, x - 26, x + 26, [
        [0, '#9b968b'],
        [0.5, '#7f7a70'],
        [1, '#4f4a43'],
      ]);
      ctx.fillRect(x - 26, slabBottom - 2, 52, 13);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x - 26, slabBottom - 2, 52, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(x - 26, slabBottom + 9, 52, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, slabBottom - 1, W, 3);
    // The slab's shadow on the room's back wall: dark right under it, fading with distance.
    ctx.fillStyle = vGradient(ctx, slabBottom + 2, BASE_BOTTOM, [
      [0, 'rgba(20,10,0,0.8)'],
      [0.25, 'rgba(20,10,0,0.4)'],
      [1, 'rgba(20,10,0,0)'],
    ]);
    ctx.fillRect(0, slabBottom + 2, W, BASE_BOTTOM - slabBottom - 2);
  });
}

export const TANK = { w: 110, h: 190, ox: 55, oy: 190 };

// A water tank on a steel frame. Origin: the middle of its feet.
export function waterTankTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'roof-tank', TANK.w, TANK.h, (ctx) => {
    ctx.translate(TANK.ox, TANK.oy);
    floorShadow(ctx, 6, -2, 52, 9, 0.4);
    // Frame: legs and cross braces.
    ctx.strokeStyle = '#4a4f55';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-40, 0);
    ctx.lineTo(-34, -90);
    ctx.moveTo(40, 0);
    ctx.lineTo(34, -90);
    ctx.moveTo(-14, 2);
    ctx.lineTo(-12, -90);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-38, -10);
    ctx.lineTo(36, -80);
    ctx.moveTo(38, -10);
    ctx.lineTo(-36, -80);
    ctx.stroke();
    // Barrel with hoops.
    ctx.fillStyle = hGradient(ctx, -46, 46, [
      [0, '#7a5430'],
      [0.35, '#c08a52'],
      [0.7, '#9a6a3a'],
      [1, '#5e3f22'],
    ]);
    roundRect(ctx, -46, -170, 92, 84, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(60,40,20,0.35)';
    for (let x = -34; x < 46; x += 17) ctx.fillRect(x, -168, 1.5, 80);
    ctx.fillStyle = '#3c4249';
    ctx.fillRect(-47, -156, 94, 6);
    ctx.fillRect(-47, -112, 94, 6);
    ctx.fillStyle = hGradient(ctx, -46, 46, [
      [0, '#4a2f1a'],
      [0.4, '#8a5a30'],
      [1, '#3a2312'],
    ]);
    ctx.beginPath();
    ctx.moveTo(-50, -168);
    ctx.lineTo(0, -194 + 14);
    ctx.lineTo(50, -168);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3c4249';
    ctx.fillRect(-4, -190 + 12, 8, 14);
    // Pipe down the side.
    ctx.strokeStyle = '#5a6068';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(32, -86);
    ctx.lineTo(32, -4);
    ctx.stroke();
  });
}

export const AC = { w: 150, h: 84, ox: 75, oy: 82 };

// Two air-conditioning units with fans. Origin: the middle of their base.
export function airConditionersTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'roof-ac', AC.w, AC.h, (ctx) => {
    ctx.translate(AC.ox, AC.oy);
    floorShadow(ctx, 4, 0, 72, 8, 0.4);
    [
      [-38, 62, 52],
      [34, 52, 40],
    ].forEach(([cx, w, h]) => {
      ctx.fillStyle = vGradient(ctx, -h, 0, [
        [0, '#e8ebee'],
        [1, '#aab0b7'],
      ]);
      roundRect(ctx, cx - w / 2, -h, w, h - 4, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#6b7178';
      ctx.fillRect(cx - w / 2 + 3, -4, 8, 4);
      ctx.fillRect(cx + w / 2 - 11, -4, 8, 4);
      // Fan grille.
      const r = Math.min(w, h) * 0.34;
      ctx.fillStyle = '#4a4f55';
      ctx.beginPath();
      ctx.arc(cx, -h / 2 - 2, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9aa1a9';
      ctx.lineWidth = 1.2;
      for (let k = 1; k <= 3; k++) {
        ctx.beginPath();
        ctx.arc(cx, -h / 2 - 2, (r * k) / 3.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - r, -h / 2 - 2);
      ctx.lineTo(cx + r, -h / 2 - 2);
      ctx.moveTo(cx, -h / 2 - 2 - r);
      ctx.lineTo(cx, -h / 2 - 2 + r);
      ctx.stroke();
    });
    // Pipes between them.
    ctx.strokeStyle = '#d7d2c8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-6, -14);
    ctx.quadraticCurveTo(0, -4, 10, -14);
    ctx.stroke();
  });
}

// --- Closed terrace -----------------------------------------------------------------------

export const BANNER = { w: 380, h: 250, ox: 190, oy: 240 };

// A tarpaulin banner on two poles with a parasol and a padlock, under building-site tape. Origin:
// the middle between the pole feet.
export function roofBannerTexture(scene: Phaser.Scene, theme: CityTheme): string {
  return paintTexture(scene, `roof-banner-${theme.accent.toString(16)}`, BANNER.w, BANNER.h, (ctx) => {
    ctx.translate(BANNER.ox, BANNER.oy);
    floorShadow(ctx, 0, 0, 170, 12, 0.35);
    // Poles with concrete feet.
    [-160, 160].forEach((x) => {
      ctx.fillStyle = vGradient(ctx, -14, 0, [
        [0, '#cfcac0'],
        [1, '#8f8a81'],
      ]);
      roundRect(ctx, x - 20, -14, 40, 14, 3);
      ctx.fill();
      ctx.fillStyle = hGradient(ctx, x - 4, x + 4, [
        [0, '#4a5057'],
        [0.5, '#b9c0c7'],
        [1, '#3e444a'],
      ]);
      ctx.fillRect(x - 4, -220, 8, 208);
    });
    // The tarp, sagging slightly at the bottom.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    roundRect(ctx, -152, -204, 312, 160, 8);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, -212, -52, [
      [0, '#6f8da4'],
      [1, '#4c6a80'],
    ]);
    ctx.beginPath();
    ctx.moveTo(-160, -212);
    ctx.lineTo(160, -212);
    ctx.lineTo(160, -66);
    ctx.quadraticCurveTo(0, -42, -160, -66);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(-150 + k * 100, -212);
      ctx.quadraticCurveTo(-140 + k * 100, -140, -150 + k * 100 + 8, -62);
      ctx.stroke();
    }
    // Grommets.
    ctx.fillStyle = '#d9dde0';
    [-150, -50, 50, 150].forEach((x) => {
      ctx.beginPath();
      ctx.arc(x, -206, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    // A painted parasol over a little table, and a padlock beside it.
    ctx.save();
    ctx.translate(-40, -52);
    ctx.fillStyle = css(theme.accent, 0.05);
    ctx.beginPath();
    ctx.moveTo(-62, -92);
    ctx.quadraticCurveTo(0, -176, 62, -92);
    ctx.quadraticCurveTo(46, -80, 31, -92);
    ctx.quadraticCurveTo(15, -80, 0, -92);
    ctx.quadraticCurveTo(-15, -80, -31, -92);
    ctx.quadraticCurveTo(-46, -80, -62, -92);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -140);
    ctx.lineTo(0, -4);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-34, -34, 68, 6);
    ctx.fillRect(-3, -28, 6, 28);
    ctx.fillRect(-18, -4, 36, 5);
    ctx.restore();
    ctx.save();
    ctx.translate(92, -108);
    ctx.fillStyle = '#f4b400';
    roundRect(ctx, -22, -4, 44, 38, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(80,50,0,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#d6dadd';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, -4, 13, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#5a3a00';
    ctx.beginPath();
    ctx.arc(0, 12, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-2, 12, 4, 12);
    ctx.restore();
    // Hazard tape across the poles.
    ctx.save();
    ctx.translate(0, -172);
    ctx.rotate(-0.025);
    ctx.fillStyle = '#f2c230';
    ctx.fillRect(-190, -9, 380, 18);
    ctx.beginPath();
    ctx.rect(-190, -9, 380, 18);
    ctx.clip();
    ctx.fillStyle = '#2a2a2a';
    for (let x = -210; x < 210; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 9);
      ctx.lineTo(x + 9, -9);
      ctx.lineTo(x + 20, -9);
      ctx.lineTo(x + 11, 9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  });
}

// Mesh fence panels on concrete feet along the front edge. Origin: the base line, left edge.
export const FENCE = { h: 100 };
export function roofFenceTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'roof-fence', W, FENCE.h + 14, (ctx) => {
    const base = FENCE.h + 4;
    for (let x = 6; x < W; x += 118) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ellipse(ctx, x + 59, base + 3, 64, 6);
      ctx.fill();
      ctx.strokeStyle = '#b9bec4';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 2, base - 84, 114, 78);
      ctx.strokeStyle = 'rgba(200,205,210,0.55)';
      ctx.lineWidth = 1;
      for (let gx = x + 10; gx < x + 116; gx += 10) {
        ctx.beginPath();
        ctx.moveTo(gx, base - 84);
        ctx.lineTo(gx, base - 6);
        ctx.stroke();
      }
      for (let gy = base - 74; gy < base - 6; gy += 10) {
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
  });
}

// --- Open terrace -------------------------------------------------------------------------

// The wooden deck over the roof membrane. World y from ROOF.deckTop + 6 to ROOF.deckBottom - 4.
export const DECK = { top: ROOF.deckTop + 6, bottom: ROOF.deckBottom - 2 };

// Timber decking in perspective: the boards near the back are narrow and flat, those near the
// railing wider (rows grow with the distance from the back parapet). Each board has a dark gap
// under it, a lit rounded leading edge, grain, knots, and uneven wear. The front edge ends in a
// bullnose board against the railing's base.
export function deckTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'roof-deck2', W, DECK.bottom - DECK.top, (ctx) => {
    ctx.translate(0, -DECK.top);
    const random = seeded(77);
    const span = DECK.bottom - DECK.top;
    let y = DECK.top;
    let row = 0;
    while (y < DECK.bottom) {
      const t = (y - DECK.top) / span;
      const plank = 14 + t * 16;
      const gap = 1.2 + t * 1.2;
      // Boards run along the width; each row is joined at its own places, joints farther apart
      // (longer boards) toward the front.
      let x = -((row * 137) % 220);
      while (x < W) {
        const len = (150 + random() * 130) * (0.8 + t * 0.4);
        const tone = random();
        const base = tone < 0.33 ? 0xb88652 : tone < 0.66 ? 0xc79560 : 0xad7d4a;
        const h = Math.min(plank, DECK.bottom - y);
        ctx.fillStyle = vGradient(ctx, y, y + plank, [
          [0, css(base, 0.1)],
          [0.8, css(base, -0.06)],
          [1, css(base, -0.2)],
        ]);
        ctx.fillRect(x, y, len, Math.max(0, h - gap));
        // Grain, and a knot now and then.
        ctx.fillStyle = 'rgba(70,40,15,0.14)';
        for (let g = 0; g < 4; g++) ctx.fillRect(x + random() * len, y + 2 + random() * (plank - 6), 18 + random() * 70, 0.8);
        if (random() < 0.12) {
          ctx.strokeStyle = 'rgba(60,30,10,0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(x + random() * len, y + plank / 2, 3.5, plank * 0.2, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Lit rounded leading edge along the front of the board, a dark end joint, and a screw
        // head near each end.
        ctx.fillStyle = 'rgba(255,235,190,0.45)';
        ctx.fillRect(x, y + h - gap - 2, len, 1.5);
        ctx.fillStyle = 'rgba(255,240,205,0.35)';
        ctx.fillRect(x, y, len, 1);
        ctx.fillStyle = 'rgba(40,20,5,0.55)';
        ctx.fillRect(x + len - 1, y, 1.6, h - gap);
        ctx.fillStyle = 'rgba(40,25,10,0.5)';
        [8, len - 10].forEach((sx) => {
          ellipse(ctx, x + sx, y + plank / 2, 1.3, 0.9);
          ctx.fill();
        });
        x += len;
      }
      // The gap between rows: the dark below-deck.
      ctx.fillStyle = 'rgba(25,12,4,0.7)';
      ctx.fillRect(0, y + plank - gap, W, gap);
      y += plank;
      row++;
    }
    // Wear and stains: lighter where people walk, dark patches here and there.
    for (let i = 0; i < 9; i++) {
      const cx = 80 + random() * 920;
      const cy = DECK.top + 30 + random() * (span - 60);
      ctx.fillStyle = radial(ctx, cx, cy, 0, 60, [
        [0, i % 3 === 0 ? 'rgba(60,30,10,0.16)' : 'rgba(255,230,180,0.12)'],
        [1, 'rgba(255,230,180,0)'],
      ]);
      ellipse(ctx, cx, cy, 60, 14);
      ctx.fill();
    }
    // Shade under the back parapet.
    ctx.fillStyle = vGradient(ctx, DECK.top, DECK.top + 50, [
      [0, 'rgba(30,15,5,0.45)'],
      [1, 'rgba(30,15,5,0)'],
    ]);
    ctx.fillRect(0, DECK.top, W, 50);
    // The front edge: a wide bullnose board with a lit top, then the dark joint against the
    // railing's base (the slab's walkway strip begins below).
    ctx.fillStyle = vGradient(ctx, DECK.bottom - 10, DECK.bottom - 1, [
      [0, '#d9a870'],
      [0.6, '#b9854f'],
      [1, '#7a4f2a'],
    ]);
    ctx.fillRect(0, DECK.bottom - 10, W, 9);
    ctx.fillStyle = 'rgba(255,240,205,0.6)';
    ctx.fillRect(0, DECK.bottom - 10, W, 1.5);
    ctx.fillStyle = 'rgba(20,10,2,0.7)';
    ctx.fillRect(0, DECK.bottom - 1.5, W, 1.5);
    ctx.fillStyle = vGradient(ctx, DECK.bottom - 44, DECK.bottom - 10, [
      [0, 'rgba(255,230,180,0)'],
      [1, 'rgba(255,230,180,0.14)'],
    ]);
    ctx.fillRect(0, DECK.bottom - 44, W, 34);
  });
}

export const RAIL = { h: 112 };

// A glass railing standing on the slab's walkway strip: a steel base channel with a lit top,
// glass panels with a visible green edge, tubular posts on base plates and a round handrail.
// Origin: the base line, left edge.
export function glassRailTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'roof-rail', W, RAIL.h + 14, (ctx) => {
    const base = RAIL.h;
    const top = base - 70;
    const channelTop = base - 10;
    // Shadow of the whole railing on the walkway strip (light from the top left: it falls right).
    ctx.fillStyle = 'rgba(40,30,20,0.28)';
    ctx.beginPath();
    ctx.moveTo(0, base - 4);
    ctx.lineTo(W, base - 4);
    ctx.lineTo(W, base + 10);
    ctx.lineTo(10, base + 10);
    ctx.closePath();
    ctx.fill();
    for (let x = 0; x < W; x += 180) {
      // A glass panel between two posts: thin tint, a bright edge on the left, a dark green edge
      // along the bottom and a diagonal reflection.
      ctx.fillStyle = hGradient(ctx, x, x + 180, [
        [0, 'rgba(190,225,240,0.3)'],
        [0.3, 'rgba(235,248,255,0.46)'],
        [0.4, 'rgba(190,225,240,0.2)'],
        [1, 'rgba(160,205,225,0.32)'],
      ]);
      ctx.fillRect(x + 7, top + 6, 166, channelTop - top - 6);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(x + 30, top + 6);
      ctx.lineTo(x + 56, top + 6);
      ctx.lineTo(x + 24, channelTop);
      ctx.lineTo(x + 8, channelTop);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(60,130,120,0.55)';
      ctx.fillRect(x + 7, channelTop - 3, 166, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillRect(x + 7, top + 6, 166, 1.5);
      ctx.fillRect(x + 7, top + 6, 1.5, channelTop - top - 6);
      ctx.fillStyle = 'rgba(40,90,90,0.4)';
      ctx.fillRect(x + 171, top + 6, 2, channelTop - top - 6);
      // Clamps holding the glass to the channel.
      ctx.fillStyle = '#9aa2a9';
      ctx.fillRect(x + 40, channelTop - 8, 6, 8);
      ctx.fillRect(x + 134, channelTop - 8, 6, 8);
    }
    // Base channel: a steel rail with a lit top face and a shaded front.
    ctx.fillStyle = vGradient(ctx, channelTop, base, [
      [0, '#e4e8eb'],
      [0.25, '#aab2b8'],
      [1, '#545b62'],
    ]);
    ctx.fillRect(0, channelTop, W, base - channelTop);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(0, channelTop, W, 1.5);
    for (let x = 0; x <= W; x += 180) {
      // Base plate with two bolts, then the tubular post: lit left, dark right.
      ctx.fillStyle = vGradient(ctx, base - 5, base + 3, [
        [0, '#dfe4e8'],
        [1, '#69717a'],
      ]);
      roundRect(ctx, x - 11, base - 5, 22, 8, 2);
      ctx.fill();
      ctx.fillStyle = '#3c4249';
      ctx.fillRect(x - 8, base - 2, 2, 2);
      ctx.fillRect(x + 6, base - 2, 2, 2);
      ctx.fillStyle = hGradient(ctx, x - 5, x + 5, [
        [0, '#8c949b'],
        [0.3, '#eef1f3'],
        [0.65, '#9aa2a9'],
        [1, '#454b52'],
      ]);
      roundRect(ctx, x - 5, top - 4, 10, base - top, 4);
      ctx.fill();
      // Post cap.
      ctx.fillStyle = '#f4f6f7';
      ellipse(ctx, x, top - 5, 5.5, 2.5);
      ctx.fill();
    }
    // Round handrail: a lit upper half and a dark lower half, with a highlight along the top.
    ctx.fillStyle = vGradient(ctx, top - 8, top + 5, [
      [0, '#f3f5f6'],
      [0.4, '#c3c9ce'],
      [1, '#59616a'],
    ]);
    roundRect(ctx, 0, top - 8, W, 12, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(0, top - 6, W, 1.5);
    // Shadow the handrail throws on the glass.
    ctx.fillStyle = 'rgba(20,50,50,0.18)';
    ctx.fillRect(0, top + 4, W, 3);
  });
}

export const LIGHTS = { top: ROOF.deckTop - 160, bottom: ROOF.deckTop + 8 };

// Wooden posts across the back of the deck with two strings of warm bulbs hanging in catenaries:
// a wire, short drop cords, dark sockets and glass bulbs with a bright filament. The glow layer
// repeats the bulbs as soft halos (shown after dusk). World y from LIGHTS.top.
export function stringLightsTexture(scene: Phaser.Scene, glow: boolean): string {
  return paintTexture(scene, glow ? 'roof-lights-glow2' : 'roof-lights2', W, LIGHTS.bottom - LIGHTS.top + 40, (ctx) => {
    ctx.translate(0, -LIGHTS.top);
    const posts = [24, 540, 1056];
    const topY = LIGHTS.top + 20;
    if (!glow) {
      posts.forEach((x) => {
        // Shadow on the deck (it falls to the right), a base plate, the post and a capped top.
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ellipse(ctx, x + 9, LIGHTS.bottom, 22, 4.5);
        ctx.fill();
        ctx.fillStyle = '#2a2018';
        ctx.fillRect(x - 10, LIGHTS.bottom - 6, 20, 6);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(x - 10, LIGHTS.bottom - 6, 20, 1.5);
        ctx.fillStyle = hGradient(ctx, x - 5.5, x + 5.5, [
          [0, '#5a3a20'],
          [0.35, '#b07c48'],
          [1, '#33200f'],
        ]);
        ctx.fillRect(x - 5, topY, 10, LIGHTS.bottom - topY - 5);
        ctx.fillStyle = 'rgba(40,20,5,0.25)';
        for (let y = topY + 20; y < LIGHTS.bottom - 10; y += 26) ctx.fillRect(x - 5, y, 10, 1);
        ctx.fillStyle = hGradient(ctx, x - 8, x + 8, [
          [0, '#3a2a1c'],
          [0.4, '#6a4a2c'],
          [1, '#241810'],
        ]);
        roundRect(ctx, x - 8, topY - 6, 16, 8, 2);
        ctx.fill();
        // Eye bolt where the wire is fixed.
        ctx.strokeStyle = '#2a2a2a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, topY - 8, 2.5, 0, Math.PI * 2);
        ctx.stroke();
      });
    }
    const strings: [number, number, number][] = [
      [posts[0], posts[1], 34],
      [posts[1], posts[2], 34],
    ];
    const bulbs = 15;
    strings.forEach(([x0, x1, sag]) => {
      const wireY = (t: number) => topY + sag * 4 * t * (1 - t);
      if (!glow) {
        ctx.strokeStyle = '#26262a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x0, topY);
        ctx.quadraticCurveTo((x0 + x1) / 2, topY + sag * 2, x1, topY);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x0, topY - 1);
        ctx.quadraticCurveTo((x0 + x1) / 2, topY + sag * 2 - 1, x1, topY - 1);
        ctx.stroke();
      }
      for (let i = 1; i < bulbs; i++) {
        const t = i / bulbs;
        const x = x0 + (x1 - x0) * t;
        const y = wireY(t);
        if (glow) {
          ctx.fillStyle = radial(ctx, x, y + 11, 0, 38, [
            [0, rgba(WARM, 0.8)],
            [0.4, rgba(WARM, 0.28)],
            [1, rgba(WARM, 0)],
          ]);
          ctx.fillRect(x - 38, y - 27, 76, 76);
        } else {
          // Drop cord, socket and a glass bulb with a bright core and a small highlight.
          ctx.strokeStyle = '#26262a';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 4);
          ctx.stroke();
          ctx.fillStyle = hGradient(ctx, x - 2.5, x + 2.5, [
            [0, '#6a6a6e'],
            [1, '#1c1c1e'],
          ]);
          ctx.fillRect(x - 2.5, y + 3, 5, 5);
          ctx.fillStyle = radial(
            ctx,
            x,
            y + 14,
            0.5,
            6.5,
            [
              [0, '#ffffff'],
              [0.4, '#fff1b8'],
              [1, '#f2c55c'],
            ],
            x - 1.4,
            y + 12,
          );
          ctx.beginPath();
          ctx.ellipse(x, y + 13, 4.6, 6.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(120,80,20,0.35)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath();
          ctx.ellipse(x - 1.6, y + 11, 1.1, 1.8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  });
}

// Outdoor table: a round bistro top with a marble face, an iron rim and a visible edge, on a
// tapered cast-iron pedestal. The canopy's shade lies on the deck next to it.
// Origin: the middle of the top (130, 54).
export const TABLE_ART = { w: 260, h: 120, ox: 130, oy: 54 };
export function terraceTableTexture(scene: Phaser.Scene, theme: CityTheme): string {
  return paintTexture(scene, `terrace-table2-${theme.accent.toString(16)}`, TABLE_ART.w, TABLE_ART.h, (ctx) => {
    ctx.translate(TABLE_ART.ox, TABLE_ART.oy);
    // The parasol's shade: light comes from the top left, so it falls to the lower right.
    ctx.save();
    ctx.translate(30, 46);
    ctx.scale(1, 0.24);
    ctx.fillStyle = radial(ctx, 0, 0, 0, 108, [
      [0, 'rgba(30,15,5,0.3)'],
      [0.8, 'rgba(30,15,5,0.22)'],
      [1, 'rgba(30,15,5,0)'],
    ]);
    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    floorShadow(ctx, 12, 46, 40, 7, 0.5);
    // Pedestal base: a cast-iron disc with a thick rim.
    ctx.fillStyle = '#16181b';
    ellipse(ctx, 0, 46, 31, 7);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -31, 31, [
      [0, '#3c4147'],
      [0.35, '#6b747d'],
      [1, '#1c1f23'],
    ]);
    ctx.fillRect(-31, 42, 62, 4);
    ellipse(ctx, 0, 42, 31, 6.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ellipse(ctx, -8, 41, 14, 2.2);
    ctx.fill();
    // Tapered column with a collar and a flare under the top.
    ctx.fillStyle = hGradient(ctx, -9, 9, [
      [0, '#1c1f23'],
      [0.3, '#7b848d'],
      [0.6, '#3a4046'],
      [1, '#15181b'],
    ]);
    ctx.beginPath();
    ctx.moveTo(-11, 12);
    ctx.lineTo(11, 12);
    ctx.lineTo(4, 22);
    ctx.lineTo(5, 38);
    ctx.lineTo(10, 43);
    ctx.lineTo(-10, 43);
    ctx.lineTo(-5, 38);
    ctx.lineTo(-4, 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -8, 8, [
      [0, '#30353a'],
      [0.35, '#9aa3ab'],
      [1, '#22262a'],
    ]);
    roundRect(ctx, -8, 26, 16, 4, 2);
    ctx.fill();
    // The top's underside shade and its edge (a thick iron rim, lit on the left).
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ellipse(ctx, 3, 12, 62, 15);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -66, 66, [
      [0, '#6a737c'],
      [0.25, '#3c4248'],
      [1, '#16181b'],
    ]);
    ctx.fillRect(-66, -2, 132, 7);
    ellipse(ctx, 0, 5, 66, 17);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, -19, 15, [
      [0, '#8a929a'],
      [1, '#2c3136'],
    ]);
    ellipse(ctx, 0, -2, 66, 17);
    ctx.fill();
    // Marble face with a soft sheen from the upper left.
    ctx.fillStyle = radial(
      ctx,
      0,
      -2,
      4,
      62,
      [
        [0, '#fffdf8'],
        [0.7, '#ece5d6'],
        [1, '#cfc6b4'],
      ],
      -22,
      -8,
    );
    ellipse(ctx, 0, -2, 61, 15);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,110,95,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-40, 2);
    ctx.quadraticCurveTo(-10, -6, 30, -2);
    ctx.moveTo(-20, 6);
    ctx.quadraticCurveTo(10, 2, 46, 4);
    ctx.stroke();
    ctx.strokeStyle = css(theme.accent, 0, 0.9);
    ctx.lineWidth = 3;
    ellipse(ctx, 0, -2, 55, 12.5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ellipse(ctx, -24, -9, 16, 2.4);
    ctx.fill();
    // Parasol pole going up through the middle, and a candle jar with its shadow.
    ctx.fillStyle = '#7a4f2a';
    ctx.fillRect(-2.5, -6, 5, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ellipse(ctx, 32, -2, 9, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,210,230,0.75)';
    roundRect(ctx, 21, -18, 10, 13, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(22.5, -16, 2, 9);
    ctx.fillStyle = '#ffd34d';
    ellipse(ctx, 26, -13, 2.5, 4);
    ctx.fill();
  });
}

// Bistro chair seen from above and turned toward the table (it faces right; the other side of the
// table uses the flipped picture): tubular metal legs in perspective joined by a foot ring, a
// round cushion with a lit top and a visible edge, and a bentwood-style metal back that rises from
// the far edge as a double hoop with a splat. Origin: the floor under the middle of the seat (32, 80).
export function terraceChairTexture(scene: Phaser.Scene, theme: CityTheme): string {
  return paintTexture(scene, `terrace-chair3-${theme.accent.toString(16)}`, 64, 92, (ctx) => {
    ctx.translate(32, 80);
    floorShadow(ctx, 6, 0, 28, 7, 0.38);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // A metal tube: a dark body with a lit streak on its upper-left side.
    const tube = (pts: [number, number][], w: number, dark = '#23272c', lit = 'rgba(190,200,210,0.75)') => {
      const path = (dx = 0, dy = 0) => {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x + dx, y + dy) : ctx.lineTo(x + dx, y + dy)));
      };
      ctx.strokeStyle = dark;
      ctx.lineWidth = w;
      path();
      ctx.stroke();
      ctx.strokeStyle = lit;
      ctx.lineWidth = Math.max(0.8, w * 0.32);
      path(-w * 0.22, -w * 0.1);
      ctx.stroke();
    };
    // Far legs (thinner, darker, standing higher up the floor), then the foot ring, then the
    // near legs in front of it.
    tube(
      [
        [-15, -19],
        [-18, -3],
      ],
      2.8,
      '#16191c',
      'rgba(120,128,136,0.5)',
    );
    tube(
      [
        [13, -22],
        [16, -6],
      ],
      2.8,
      '#16191c',
      'rgba(120,128,136,0.5)',
    );
    ctx.strokeStyle = '#2a2f34';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(1, -7, 21, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(170,180,190,0.6)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0.5, -7.8, 20, 5, 0, Math.PI * 1.05, Math.PI * 1.75);
    ctx.stroke();
    tube(
      [
        [-6, -15],
        [-9, 0],
      ],
      3.6,
    );
    tube(
      [
        [19, -16],
        [22, -1],
      ],
      3.6,
    );
    // Back: a curved woven panel rising from the far edge of the seat (left), framed by a bent
    // metal rim, so the chair clearly has a backrest. Seen from above, the panel is a tall band
    // that bows outward at the top.
    const back = (dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(-27 + dx, -22 + dy);
      ctx.bezierCurveTo(-31 + dx, -40 + dy, -31 + dx, -58 + dy, -24 + dx, -74 + dy);
      ctx.quadraticCurveTo(-14 + dx, -80 + dy, -7 + dx, -72 + dy);
      ctx.bezierCurveTo(-12 + dx, -58 + dy, -12 + dx, -40 + dy, -8 + dx, -24 + dy);
      ctx.closePath();
    };
    // Soft shadow the back casts on the cushion side.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    back(5, 3);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -31, -7, [
      [0, '#e2c78e'],
      [0.5, '#c39a5a'],
      [1, '#8a6434'],
    ]);
    back(0, 0);
    ctx.fill();
    // Weave: diagonal strands clipped to the panel.
    ctx.save();
    back(0, 0);
    ctx.clip();
    ctx.lineWidth = 1;
    for (let i = -80; i < 40; i += 5) {
      ctx.strokeStyle = 'rgba(70,40,10,0.35)';
      ctx.beginPath();
      ctx.moveTo(-34, i);
      ctx.lineTo(-4, i + 30);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,200,0.3)';
      ctx.beginPath();
      ctx.moveTo(-4, i);
      ctx.lineTo(-34, i + 30);
      ctx.stroke();
    }
    ctx.restore();
    // Metal rim around the panel with a lit streak.
    ctx.strokeStyle = '#23272c';
    ctx.lineWidth = 3;
    back(0, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(190,200,210,0.6)';
    ctx.lineWidth = 1;
    back(-0.8, -0.6);
    ctx.stroke();
    // Back posts down to the floor.
    tube(
      [
        [-24, -24],
        [-26, -4],
      ],
      3,
    );
    // Cushion: shaded underside, a thick edge (lit left, dark right), then the top face with a
    // sheen from the upper left, piping and a button.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(1, -14, 27, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -26, 26, [
      [0, css(theme.accent, 0.05)],
      [0.55, css(theme.accent, -0.3)],
      [1, css(theme.accent, -0.55)],
    ]);
    ctx.fillRect(-26, -22, 52, 7);
    ctx.beginPath();
    ctx.ellipse(0, -15, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = radial(
      ctx,
      0,
      -22,
      1,
      28,
      [
        [0, css(theme.accent, 0.5)],
        [0.6, css(theme.accent, 0.08)],
        [1, css(theme.accent, -0.28)],
      ],
      -8,
      -25,
    );
    ctx.beginPath();
    ctx.ellipse(0, -22, 26, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = css(theme.accent, -0.35);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -23, 22, 7, 0, Math.PI * 1.05, Math.PI * 1.7);
    ctx.stroke();
    ctx.fillStyle = css(theme.accent, -0.4);
    ctx.beginPath();
    ctx.ellipse(0, -22, 1.8, 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

export const PARASOL = { w: 190, h: 200, ox: 95, oy: 196 };

// A parasol: a dome of eight fabric gores alternating the city's accent color and cream, each
// shaded by where it faces (lit on the upper left), sewn ribs running to the scalloped rim, a
// shaded underside lip and a turned wooden pole with a finial. Origin: where the pole meets the
// table (the canopy is about 150 above it).
export function parasolTexture(scene: Phaser.Scene, theme: CityTheme): string {
  return paintTexture(scene, `terrace-parasol2-${theme.accent.toString(16)}`, PARASOL.w, PARASOL.h, (ctx) => {
    ctx.translate(PARASOL.ox, PARASOL.oy);
    // Pole.
    ctx.fillStyle = hGradient(ctx, -3.5, 3.5, [
      [0, '#6a4a2a'],
      [0.35, '#e3c597'],
      [1, '#5c3f22'],
    ]);
    ctx.fillRect(-3, -150, 6, 148);
    const rx = 82;
    const edgeY = -124;
    const apexY = -176;
    const gores = 8;
    // Rim points: the front of the canopy hangs lower than its sides.
    const rim = (i: number): [number, number] => {
      const x = -rx + (i * 2 * rx) / gores;
      return [x, edgeY + 12 * Math.sqrt(Math.max(0, 1 - (x / rx) * (x / rx)))];
    };
    // Underside lip: a darker band under the rim, so the canopy has a hollow beneath it.
    ctx.fillStyle = 'rgba(40,15,5,0.5)';
    ctx.beginPath();
    ctx.moveTo(-rx + 2, edgeY + 2);
    ctx.quadraticCurveTo(0, edgeY + 34, rx - 2, edgeY + 2);
    ctx.quadraticCurveTo(0, edgeY + 20, -rx + 2, edgeY + 2);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < gores; i++) {
      const [x0, y0] = rim(i);
      const [x1, y1] = rim(i + 1);
      const mid = (i + 0.5) / gores;
      // Each gore bulges outward a little: the dome.
      const bulgeL = i < gores / 2 ? 14 : 4;
      const bulgeR = i < gores / 2 ? -4 : -14;
      const light = 0.2 - mid * 0.5;
      const base = i % 2 === 0 ? theme.accent : 0xfff6e8;
      ctx.beginPath();
      ctx.moveTo(0, apexY);
      ctx.quadraticCurveTo(x0 * 0.55 - bulgeL, (apexY + y0) / 2 - 10, x0, y0);
      // Scalloped hem between two rim points.
      ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + 15, x1, y1);
      ctx.quadraticCurveTo(x1 * 0.55 - bulgeR, (apexY + y1) / 2 - 10, 0, apexY);
      ctx.closePath();
      ctx.fillStyle = css(base, i % 2 === 0 ? light * 0.8 : light);
      ctx.fill();
      // Fabric shading: darker toward the hem and the right, a sheen near the top.
      ctx.save();
      ctx.clip();
      ctx.fillStyle = vGradient(ctx, apexY, edgeY + 20, [
        [0, 'rgba(255,255,255,0.22)'],
        [0.45, 'rgba(255,255,255,0)'],
        [1, 'rgba(50,15,0,0.3)'],
      ]);
      ctx.fillRect(-rx, apexY, rx * 2, 120);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.moveTo(0, apexY + 4);
      ctx.lineTo(x0 * 0.5 + (x1 - x0) * 0.3, edgeY);
      ctx.lineTo(x0 * 0.5 + (x1 - x0) * 0.5, edgeY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Ribs along the seams and little tips where they meet the rim.
    ctx.strokeStyle = 'rgba(60,25,10,0.4)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i <= gores; i++) {
      const [x, y] = rim(i);
      ctx.beginPath();
      ctx.moveTo(0, apexY);
      ctx.quadraticCurveTo(x * 0.55 - (i < gores / 2 ? 10 : -10), (apexY + y) / 2 - 10, x, y);
      ctx.stroke();
      ctx.fillStyle = '#d9b88a';
      ctx.beginPath();
      ctx.arc(x, y + 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Finial.
    ctx.fillStyle = hGradient(ctx, -4, 4, [
      [0, '#f1d9ae'],
      [1, '#8a6a3c'],
    ]);
    ctx.beginPath();
    ctx.moveTo(-3, apexY + 2);
    ctx.lineTo(3, apexY + 2);
    ctx.lineTo(0, apexY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, apexY - 12, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });
}

// A long wooden planter: a boxed trough on feet with a rim, planks, soil and leafy shrubs with
// flowers. Origin: the middle of its base (60, 100).
export function terracePlanterTexture(scene: Phaser.Scene, theme: CityTheme): string {
  return paintTexture(scene, `terrace-planter2-${theme.accent.toString(16)}`, 120, 112, (ctx) => {
    ctx.translate(60, 100);
    const random = seeded(theme.accent);
    floorShadow(ctx, 8, 0, 58, 8, 0.45);
    // Soil, seen from above the rim.
    ctx.fillStyle = vGradient(ctx, -64, -50, [
      [0, '#3a2616'],
      [1, '#2a1a0e'],
    ]);
    roundRect(ctx, -49, -64, 98, 16, 6);
    ctx.fill();
    // Shrubs: clumps with a lit upper left and a dark core, plus leaf specks.
    for (let i = 0; i < 26; i++) {
      const x = -44 + random() * 88;
      const r = 11 + random() * 13;
      const y = -54 - random() * 26;
      ctx.fillStyle = radial(
        ctx,
        x,
        y,
        1,
        r,
        [
          [0, '#9be06f'],
          [0.55, '#4d9a38'],
          [1, '#235a22'],
        ],
        x - r * 0.35,
        y - r * 0.4,
      );
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      for (let l = 0; l < 3; l++) {
        ctx.fillStyle = random() < 0.5 ? 'rgba(190,255,150,0.6)' : 'rgba(20,70,20,0.6)';
        ellipse(ctx, x + (random() - 0.5) * r * 1.4, y + (random() - 0.5) * r * 1.2, 2.4, 1.5);
        ctx.fill();
      }
    }
    for (let i = 0; i < 9; i++) {
      const x = -44 + random() * 88;
      const y = -54 - random() * 44;
      ctx.fillStyle = radial(ctx, x - 1.5, y - 1.5, 0.5, 6, [
        [0, i % 2 === 0 ? css(theme.accent, 0.5) : '#fff0a0'],
        [1, i % 2 === 0 ? css(theme.accent, -0.1) : '#e8b020'],
      ]);
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Feet.
    ctx.fillStyle = '#3a2412';
    ctx.fillRect(-46, -3, 9, 5);
    ctx.fillRect(37, -3, 9, 5);
    // Front face: planks with dark gaps, lit on the left, shaded on the right.
    ctx.fillStyle = hGradient(ctx, -52, 52, [
      [0, '#c08a52'],
      [0.5, '#a06c38'],
      [1, '#6a4223'],
    ]);
    roundRect(ctx, -52, -52, 104, 50, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(40,20,5,0.4)';
    for (let y = -38; y < -4; y += 12) ctx.fillRect(-52, y, 104, 1.6);
    ctx.fillStyle = 'rgba(255,230,190,0.18)';
    for (let y = -37; y < -4; y += 12) ctx.fillRect(-52, y + 1.6, 104, 1);
    // Corner posts and the rim with a lit top edge and a shadow under it.
    ctx.fillStyle = hGradient(ctx, -53, -45, [
      [0, '#8a5c32'],
      [1, '#c79a63'],
    ]);
    ctx.fillRect(-53, -52, 8, 52);
    ctx.fillStyle = hGradient(ctx, 45, 53, [
      [0, '#6a4223'],
      [1, '#3e2512'],
    ]);
    ctx.fillRect(45, -52, 8, 52);
    ctx.fillStyle = vGradient(ctx, -58, -48, [
      [0, '#d6a66c'],
      [1, '#a26f3b'],
    ]);
    roundRect(ctx, -55, -58, 110, 10, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,210,0.6)';
    ctx.fillRect(-53, -57, 106, 1.5);
    ctx.fillStyle = 'rgba(20,8,0,0.35)';
    ctx.fillRect(-48, -48, 96, 4);
  });
}

export const BAR = { w: 280, h: 250, ox: 140, oy: 234 };

type BottleKind = 'wine' | 'slim' | 'decanter' | 'squat';

// One glass bottle standing on y = baseY: a lit left edge, a dark right edge, a label, a cap and
// a glass highlight. Bottle height includes the neck.
function bottle(ctx: Ctx, x: number, baseY: number, w: number, h: number, color: string, kind: BottleKind, label: string): void {
  const neckH = kind === 'squat' ? h * 0.22 : kind === 'decanter' ? h * 0.38 : h * 0.34;
  const neckW = kind === 'squat' ? w * 0.4 : kind === 'decanter' ? w * 0.34 : w * 0.3;
  const bodyH = h - neckH;
  const top = baseY - h;
  const shoulder = baseY - bodyH;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - w / 2, baseY);
  ctx.lineTo(x - w / 2, shoulder + (kind === 'wine' ? 6 : 3));
  ctx.quadraticCurveTo(x - w / 2, shoulder, x - neckW / 2, shoulder - (kind === 'wine' ? 6 : 2));
  ctx.lineTo(x - neckW / 2, top + 3);
  ctx.lineTo(x + neckW / 2, top + 3);
  ctx.lineTo(x + neckW / 2, shoulder - (kind === 'wine' ? 6 : 2));
  ctx.quadraticCurveTo(x + w / 2, shoulder, x + w / 2, shoulder + (kind === 'wine' ? 6 : 3));
  ctx.lineTo(x + w / 2, baseY);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(x - w / 2, top, w, h);
  // Glass shading: light edge on the left, deep edge on the right, a glow from the shelf light.
  ctx.fillStyle = hGradient(ctx, x - w / 2, x + w / 2, [
    [0, 'rgba(255,255,255,0.35)'],
    [0.3, 'rgba(255,255,255,0)'],
    [0.7, 'rgba(0,0,0,0.05)'],
    [1, 'rgba(0,0,0,0.5)'],
  ]);
  ctx.fillRect(x - w / 2, top, w, h);
  ctx.fillStyle = vGradient(ctx, baseY - h * 0.5, baseY, [
    [0, 'rgba(255,200,120,0)'],
    [1, 'rgba(255,200,120,0.3)'],
  ]);
  ctx.fillRect(x - w / 2, baseY - h * 0.5, w, h * 0.5);
  // Label.
  ctx.fillStyle = 'rgba(245,236,214,0.92)';
  ctx.fillRect(x - w / 2, baseY - bodyH * 0.62, w, bodyH * 0.34);
  ctx.fillStyle = label;
  ctx.fillRect(x - w / 2, baseY - bodyH * 0.5, w, 1.6);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x + w * 0.1, baseY - bodyH * 0.62, w * 0.4, bodyH * 0.34);
  ctx.restore();
  // Highlight streak and specular dot.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(x - w / 2 + 1.6, shoulder + 3, 1.6, Math.max(2, bodyH * 0.28));
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillRect(x - neckW / 2 + 1, top + 5, 1.2, Math.max(2, neckH - 6));
  // Cap or cork.
  ctx.fillStyle = kind === 'decanter' ? '#d8dde2' : label;
  roundRect(ctx, x - neckW / 2 - 0.4, top, neckW + 0.8, 4, 1.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(x - neckW / 2 + 0.6, top + 0.6, neckW * 0.4, 1);
  // Contact shadow on the shelf.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ellipse(ctx, x + 1, baseY + 0.5, w * 0.55, 1.4);
  ctx.fill();
}

// The roof bar is two pictures with the same size and origin so the bartender can stand between
// them: the back (a lit back-bar cabinet with bottles, a striped canopy and bulbs) and the front
// (the counter). Origin: the middle of the counter's foot line.
export function roofBarBackTexture(scene: Phaser.Scene, theme: CityTheme): string {
  return paintTexture(scene, `roof-bar-back2-${theme.accent.toString(16)}`, BAR.w, BAR.h, (ctx) => {
    ctx.translate(BAR.ox, BAR.oy);
    const wood = (amount: number, alpha = 1) => css(0x6a4226, amount, alpha);
    // Soft floor shadow of the cabinet (it stands against the parapet).
    floorShadow(ctx, 4, -34, 118, 8, 0.28);
    // Cabinet carcass: dark stained wood, lit on the left, deep on the right.
    ctx.fillStyle = hGradient(ctx, -112, 112, [
      [0, wood(-0.1)],
      [0.5, wood(-0.4)],
      [1, wood(-0.62)],
    ]);
    roundRect(ctx, -112, -206, 224, 170, 5);
    ctx.fill();
    // The recess: a warm backlit panel with a mirror sheen.
    const rx = -100;
    const rw = 200;
    ctx.fillStyle = vGradient(ctx, -198, -40, [
      [0, '#4a2c18'],
      [0.5, '#3a2112'],
      [1, '#24140a'],
    ]);
    roundRect(ctx, rx, -198, rw, 154, 3);
    ctx.fill();
    ctx.save();
    roundRect(ctx, rx, -198, rw, 154, 3);
    ctx.clip();
    // Backlight glow, strongest behind each shelf.
    ctx.fillStyle = radial(ctx, 0, -120, 0, 130, [
      [0, rgba(WARM, 0.55)],
      [0.6, rgba(WARM, 0.15)],
      [1, rgba(WARM, 0)],
    ]);
    ctx.fillRect(rx, -198, rw, 154);
    // Diagonal mirror glints.
    ctx.fillStyle = 'rgba(255,240,210,0.12)';
    ctx.beginPath();
    ctx.moveTo(-70, -198);
    ctx.lineTo(-48, -198);
    ctx.lineTo(-96, -40);
    ctx.lineTo(-118, -40);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-30, -198);
    ctx.lineTo(-22, -198);
    ctx.lineTo(-70, -40);
    ctx.lineTo(-78, -40);
    ctx.closePath();
    ctx.fill();
    // Shade from the canopy and the left side.
    ctx.fillStyle = vGradient(ctx, -198, -150, [
      [0, 'rgba(0,0,0,0.5)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(rx, -198, rw, 48);
    ctx.fillStyle = hGradient(ctx, rx, rx + 26, [
      [0, 'rgba(0,0,0,0.4)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(rx, -198, 26, 154);
    ctx.restore();

    // Three shelves: a light top face going back, a front edge, and a shadow below.
    const palette = ['#2f8f55', '#d6a21e', '#b5412c', '#7fb8d6', '#3f6fb0', '#8a4ca0', '#c8742c', '#9bbf3a'];
    const labels = ['#7a2a1c', '#1f4a7a', '#2a5a2c', '#6a2a6a'];
    const kinds: BottleKind[] = ['wine', 'slim', 'decanter', 'squat'];
    const shelves = [-168, -128, -94];
    shelves.forEach((shelfY, row) => {
      for (let i = 0; i < 8; i++) {
        const x = -86 + i * 24.5 + (row % 2) * 4;
        const pick = i * 3 + row * 5;
        const kind = kinds[(i + row) % kinds.length];
        const h = (kind === 'squat' ? 19 : kind === 'decanter' ? 26 : kind === 'slim' ? 31 : 28) + ((pick * 7) % 5);
        const w = kind === 'squat' ? 15 : kind === 'decanter' ? 14 : kind === 'slim' ? 9 : 11;
        bottle(ctx, x, shelfY, w, h, palette[pick % palette.length], kind, labels[pick % labels.length]);
      }
      // Shelf board.
      ctx.fillStyle = vGradient(ctx, shelfY, shelfY + 4, [
        [0, '#e0b684'],
        [1, '#b88a58'],
      ]);
      ctx.fillRect(rx - 2, shelfY, rw + 4, 4);
      ctx.fillStyle = hGradient(ctx, rx, rx + rw, [
        [0, '#9a6c3c'],
        [1, '#5a3a1e'],
      ]);
      ctx.fillRect(rx - 2, shelfY + 4, rw + 4, 5);
      ctx.fillStyle = 'rgba(255,240,210,0.6)';
      ctx.fillRect(rx - 2, shelfY, rw + 4, 1);
      ctx.fillStyle = vGradient(ctx, shelfY + 9, shelfY + 17, [
        [0, 'rgba(0,0,0,0.38)'],
        [1, 'rgba(0,0,0,0)'],
      ]);
      ctx.fillRect(rx, shelfY + 9, rw, 8);
    });
    // Cabinet frame: lit left post, shaded right post and a wood cornice.
    ctx.fillStyle = hGradient(ctx, -112, -100, [
      [0, wood(0.08)],
      [1, wood(-0.2)],
    ]);
    ctx.fillRect(-112, -206, 12, 170);
    ctx.fillStyle = hGradient(ctx, 100, 112, [
      [0, wood(-0.5)],
      [1, wood(-0.72)],
    ]);
    ctx.fillRect(100, -206, 12, 170);
    ctx.fillStyle = 'rgba(255,225,180,0.35)';
    ctx.fillRect(-111, -205, 1.5, 168);
    ctx.fillStyle = vGradient(ctx, -208, -196, [
      [0, wood(0.1)],
      [1, wood(-0.35)],
    ]);
    roundRect(ctx, -116, -208, 232, 12, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,225,180,0.5)';
    ctx.fillRect(-114, -207, 228, 1.4);

    // Neon cocktail glass on the right post.
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const neon = css(theme.accent, 0.35);
    ctx.shadowColor = css(theme.accent, 0.3);
    ctx.shadowBlur = 8;
    ctx.strokeStyle = neon;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(86, -186);
    ctx.lineTo(104, -186);
    ctx.lineTo(95, -174);
    ctx.closePath();
    ctx.moveTo(95, -174);
    ctx.lineTo(95, -166);
    ctx.moveTo(90, -166);
    ctx.lineTo(100, -166);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    // Canopy: a slanted top face behind, a striped valance in front with a scalloped lower edge
    // and a shadow under it, standing on two posts.
    [-126, 126].forEach((px) => {
      ctx.fillStyle = hGradient(ctx, px - 3, px + 3, [
        [0, '#c9a062'],
        [0.5, '#8a6230'],
        [1, '#4a3014'],
      ]);
      ctx.fillRect(px - 3, -214, 6, 178);
    });
    ctx.fillStyle = vGradient(ctx, -234, -214, [
      [0, css(theme.accent, 0.45)],
      [1, css(theme.accent, 0.12)],
    ]);
    ctx.beginPath();
    ctx.moveTo(-118, -214);
    ctx.lineTo(118, -214);
    ctx.lineTo(108, -232);
    ctx.lineTo(-108, -232);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-108, -232, 216, 1.4);
    const stripeW = 22;
    const stripes = 12;
    const left = -(stripes * stripeW) / 2;
    for (let i = 0; i < stripes; i++) {
      const x = left + i * stripeW;
      ctx.fillStyle = hGradient(ctx, x, x + stripeW, [
        [0, i % 2 ? '#fbf3e2' : css(theme.accent, 0.12)],
        [1, i % 2 ? '#d8cdb2' : css(theme.accent, -0.22)],
      ]);
      ctx.fillRect(x, -214, stripeW, 16);
      ctx.beginPath();
      ctx.moveTo(x, -198);
      ctx.lineTo(x + stripeW, -198);
      ctx.arc(x + stripeW / 2, -198, stripeW / 2, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(left, -214, stripes * stripeW, 1.4);
    ctx.fillStyle = vGradient(ctx, -214, -198, [
      [0, 'rgba(0,0,0,0)'],
      [1, 'rgba(0,0,0,0.22)'],
    ]);
    ctx.fillRect(left, -214, stripes * stripeW, 16);
    // Shadow under the canopy on the cabinet.
    ctx.fillStyle = vGradient(ctx, -190, -176, [
      [0, 'rgba(0,0,0,0.3)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(-100, -190, 200, 14);
    // String of bulbs along the valance with a warm glow.
    for (let i = 0; i < 9; i++) {
      const x = -104 + i * 26;
      const y = -190 + Math.sin(((i + 0.5) / 9) * Math.PI * 0) + (i % 2 ? 4 : 0);
      ctx.fillStyle = radial(ctx, x, y, 0, 24, [
        [0, rgba(WARM, 0.75)],
        [0.4, rgba(WARM, 0.25)],
        [1, rgba(WARM, 0)],
      ]);
      ctx.fillRect(x - 24, y - 24, 48, 48);
      ctx.strokeStyle = 'rgba(40,30,20,0.7)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x, y - 2);
      ctx.stroke();
      ctx.fillStyle = '#fff6d2';
      ellipse(ctx, x, y, 3, 3.6);
      ctx.fill();
      ctx.fillStyle = '#fffdf0';
      ellipse(ctx, x - 0.8, y - 1, 1, 1.2);
      ctx.fill();
    }
  });
}

// A small tumbler or cocktail glass on the counter, painted around its foot at (x, y).
function counterGlass(ctx: Ctx, x: number, y: number, kind: 'tall' | 'coupe' | 'lowball', tint: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, x + 2, y, 8, 2.2);
  ctx.fill();
  if (kind === 'coupe') {
    ctx.strokeStyle = 'rgba(225,240,248,0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y - 2);
    ctx.lineTo(x, y - 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y, 4.5, 1.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(x - 7, y - 20);
    ctx.lineTo(x + 7, y - 20);
    ctx.quadraticCurveTo(x + 7, y - 11, x, y - 11);
    ctx.quadraticCurveTo(x - 7, y - 11, x - 7, y - 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,245,252,0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(x - 5, y - 19, 1.4, 4);
    return;
  }
  const h = kind === 'tall' ? 24 : 14;
  const wTop = kind === 'tall' ? 6.5 : 8;
  const wBottom = kind === 'tall' ? 5 : 7;
  ctx.fillStyle = 'rgba(205,232,244,0.5)';
  ctx.beginPath();
  ctx.moveTo(x - wTop, y - h);
  ctx.lineTo(x + wTop, y - h);
  ctx.lineTo(x + wBottom, y);
  ctx.lineTo(x - wBottom, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.moveTo(x - wTop + 1, y - h * 0.78);
  ctx.lineTo(x + wTop - 1, y - h * 0.78);
  ctx.lineTo(x + wBottom - 0.6, y - 1);
  ctx.lineTo(x - wBottom + 0.6, y - 1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(235,248,255,0.9)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - wTop, y - h);
  ctx.lineTo(x - wBottom, y);
  ctx.lineTo(x + wBottom, y);
  ctx.lineTo(x + wTop, y - h);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(x - wTop + 1.6, y - h + 3, 1.4, h * 0.5);
  ctx.strokeStyle = 'rgba(240,250,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(x, y - h, wTop, 1.6, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (kind === 'tall') {
    // A straw and a lime wheel on the rim.
    ctx.strokeStyle = '#e8503c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 1, y - 3);
    ctx.lineTo(x + 4, y - h - 8);
    ctx.stroke();
    ctx.fillStyle = '#8cc43c';
    ellipse(ctx, x - wTop + 1, y - h, 3.4, 3.4);
    ctx.fill();
    ctx.fillStyle = '#d4eb8a';
    ellipse(ctx, x - wTop + 1, y - h, 2, 2);
    ctx.fill();
  }
}

export function roofBarFrontTexture(scene: Phaser.Scene, theme: CityTheme): string {
  return paintTexture(scene, `roof-bar-front2-${theme.accent.toString(16)}`, BAR.w, BAR.h, (ctx) => {
    ctx.translate(BAR.ox, BAR.oy);
    floorShadow(ctx, 8, 2, 128, 12, 0.42);
    // Counter body: vertical wood slats in the accent colour, lit from the left, with deep gaps,
    // darker toward the floor, on a dark kick plate.
    const body = { x: -118, y: -62, w: 236, h: 62 };
    ctx.fillStyle = '#140d08';
    roundRect(ctx, body.x, body.y, body.w, body.h, 4);
    ctx.fill();
    const slat = 11;
    for (let x = body.x + 1; x < body.x + body.w - slat + 1; x += slat + 1.5) {
      const t = (x - body.x) / body.w;
      ctx.fillStyle = vGradient(ctx, body.y, body.y + body.h, [
        [0, css(theme.accent, -0.12 - 0.3 * t)],
        [1, css(theme.accent, -0.36 - 0.34 * t)],
      ]);
      ctx.fillRect(x, body.y + 1, slat, body.h - 10);
      // Lit left edge and shaded right edge of each slat, plus grain.
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(x, body.y + 1, 1.6, body.h - 10);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x + slat - 1.8, body.y + 1, 1.8, body.h - 10);
      ctx.fillStyle = 'rgba(0,0,0,0.1)';
      ctx.fillRect(x + slat * 0.45, body.y + 3, 0.8, body.h - 16);
    }
    // Light falling off to the right and a warm bounce near the top.
    ctx.fillStyle = hGradient(ctx, body.x, body.x + body.w, [
      [0, 'rgba(255,230,180,0.12)'],
      [0.5, 'rgba(0,0,0,0)'],
      [1, 'rgba(0,0,0,0.3)'],
    ]);
    ctx.fillRect(body.x, body.y, body.w, body.h - 8);
    // Shadow under the stone lip.
    ctx.fillStyle = vGradient(ctx, body.y, body.y + 12, [
      [0, 'rgba(0,0,0,0.5)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(body.x, body.y, body.w, 12);
    // Kick plate: brushed dark metal.
    ctx.fillStyle = vGradient(ctx, -9, 0, [
      [0, '#3a3e44'],
      [1, '#14161a'],
    ]);
    ctx.fillRect(body.x, -9, body.w, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(body.x, -9, body.w, 1);
    // Brass foot rail with two brackets and a bright top.
    [-96, 0, 96].forEach((bx) => {
      ctx.fillStyle = hGradient(ctx, bx - 2, bx + 2, [
        [0, '#e8cd86'],
        [1, '#7a5a18'],
      ]);
      ctx.fillRect(bx - 2, -22, 4, 14);
    });
    ctx.fillStyle = vGradient(ctx, -26, -18, [
      [0, '#fff0b8'],
      [0.35, '#d9b04a'],
      [0.7, '#8a6416'],
      [1, '#4a3408'],
    ]);
    roundRect(ctx, -124, -26, 248, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(-120, -25, 240, 1.2);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-122, -18, 244, 1.5);

    // Marble top: a lit top face going back, a thick front lip with a bright edge.
    ctx.fillStyle = vGradient(ctx, -90, -70, [
      [0, '#fffdf8'],
      [1, '#ddd6c8'],
    ]);
    ctx.beginPath();
    ctx.moveTo(-112, -90);
    ctx.lineTo(112, -90);
    ctx.lineTo(126, -70);
    ctx.lineTo(-126, -70);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Veins and a soft reflection of the sky.
    ctx.strokeStyle = 'rgba(120,125,135,0.45)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-100, -88);
    ctx.bezierCurveTo(-70, -82, -50, -90, -10, -76);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(30, -90);
    ctx.bezierCurveTo(46, -84, 64, -80, 96, -72);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(140,145,155,0.28)';
    ctx.beginPath();
    ctx.moveTo(-40, -90);
    ctx.bezierCurveTo(-30, -82, -20, -78, -18, -70);
    ctx.stroke();
    ctx.fillStyle = 'rgba(190,225,245,0.3)';
    ctx.beginPath();
    ctx.moveTo(-60, -90);
    ctx.lineTo(-30, -90);
    ctx.lineTo(-48, -70);
    ctx.lineTo(-84, -70);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -126, 126, [
      [0, 'rgba(255,255,255,0.2)'],
      [0.6, 'rgba(0,0,0,0)'],
      [1, 'rgba(0,0,0,0.14)'],
    ]);
    ctx.fillRect(-126, -90, 252, 20);
    ctx.restore();
    ctx.fillStyle = hGradient(ctx, -126, 126, [
      [0, '#eee8da'],
      [0.5, '#c8c0b0'],
      [1, '#8a8274'],
    ]);
    roundRect(ctx, -126, -70, 252, 10, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(-124, -70, 248, 1.6);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(-124, -61, 248, 2.5);

    // Things on the counter, kept off the middle where the bartender stands.
    // Succulent in a pot.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(ctx, -104, -76, 10, 2.4);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -111, -97, [
      [0, '#e2a67a'],
      [1, '#8a4a2a'],
    ]);
    ctx.beginPath();
    ctx.moveTo(-111, -90);
    ctx.lineTo(-97, -90);
    ctx.lineTo(-99, -77);
    ctx.lineTo(-109, -77);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8b890';
    ellipse(ctx, -104, -90, 7.4, 2);
    ctx.fill();
    [-1, 0, 1].forEach((d) => {
      ctx.fillStyle = d === 0 ? '#5aa860' : '#3f8a4c';
      ctx.beginPath();
      ctx.ellipse(-104 + d * 5, -97 + Math.abs(d) * 2, 3, 7.5, d * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.ellipse(-105 + d * 5, -98 + Math.abs(d) * 2, 0.9, 4.5, d * 0.5, 0, Math.PI * 2);
      ctx.fill();
    });
    counterGlass(ctx, -76, -76, 'tall', 'rgba(245,160,60,0.8)');
    counterGlass(ctx, -56, -75, 'coupe', 'rgba(235,90,120,0.85)');
    // Steel shaker with a cap and a strainer top.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ellipse(ctx, 50, -76, 9, 2.3);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, 42, 58, [
      [0, '#f6f8fa'],
      [0.35, '#b8c0c8'],
      [1, '#5a626a'],
    ]);
    ctx.beginPath();
    ctx.moveTo(42, -100);
    ctx.lineTo(58, -100);
    ctx.lineTo(55, -76);
    ctx.lineTo(45, -76);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, 44, 56, [
      [0, '#eef1f4'],
      [1, '#6a727a'],
    ]);
    ctx.beginPath();
    ctx.moveTo(44, -100);
    ctx.lineTo(56, -100);
    ctx.lineTo(54, -108);
    ctx.lineTo(46, -108);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9aa2aa';
    ctx.fillRect(48, -112, 4, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(44.5, -97, 1.4, 18);
    // Bowl of lemons.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(ctx, 86, -76, 15, 3);
    ctx.fill();
    [[-5, -88], [4, -89], [-0.5, -93]].forEach(([dx, dy]) => {
      ctx.fillStyle = radial(ctx, 86 + dx, dy, 0, 6.5, [
        [0, '#fff08a'],
        [1, '#d6a812'],
      ], 86 + dx - 2, dy - 2);
      ellipse(ctx, 86 + dx, dy, 6, 4.6);
      ctx.fill();
    });
    ctx.fillStyle = hGradient(ctx, 72, 100, [
      [0, '#f2f0ea'],
      [0.5, '#c8c4b8'],
      [1, '#7e7a70'],
    ]);
    ctx.beginPath();
    ctx.moveTo(72, -90);
    ctx.lineTo(100, -90);
    ctx.quadraticCurveTo(98, -77, 86, -77);
    ctx.quadraticCurveTo(74, -77, 72, -90);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(72, -90.4, 28, 1.2);
    counterGlass(ctx, 112, -75, 'lowball', 'rgba(210,120,50,0.85)');
  });
}

// A bar stool. Origin: the foot (22, 80).
export function barStoolTexture(scene: Phaser.Scene, theme: CityTheme): string {
  return paintTexture(scene, `roof-stool3-${theme.accent.toString(16)}`, 44, 84, (ctx) => {
    ctx.translate(22, 80);
    floorShadow(ctx, 5, 0, 20, 4, 0.45);
    // Tubular legs: the back pair thinner and darker, the front pair lit on the left.
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1e2226';
    ctx.beginPath();
    ctx.moveTo(-8, -46);
    ctx.lineTo(-11, -4);
    ctx.moveTo(8, -46);
    ctx.lineTo(11, -4);
    ctx.stroke();
    // Foot ring.
    ctx.strokeStyle = '#8a929a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, -20, 14, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#586068';
    ctx.beginPath();
    ctx.moveTo(-13, -46);
    ctx.lineTo(-17, 0);
    ctx.stroke();
    ctx.strokeStyle = '#2f343a';
    ctx.beginPath();
    ctx.moveTo(13, -46);
    ctx.lineTo(17, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-14, -44);
    ctx.lineTo(-18, -2);
    ctx.stroke();
    // Cushion: a thick padded seat with a side face, top highlight and a button.
    ctx.fillStyle = css(theme.accent, -0.4);
    ellipse(ctx, 0, -46, 20, 7);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -20, 20, [
      [0, css(theme.accent, 0.1)],
      [1, css(theme.accent, -0.38)],
    ]);
    ctx.fillRect(-20, -54, 40, 8);
    ellipse(ctx, 0, -46, 20, 7);
    ctx.fill();
    ctx.fillStyle = radial(
      ctx,
      0,
      -54,
      1,
      22,
      [
        [0, css(theme.accent, 0.5)],
        [1, css(theme.accent, 0.02)],
      ],
      -6,
      -56,
    );
    ellipse(ctx, 0, -54, 20, 7.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = css(theme.accent, -0.35);
    ellipse(ctx, 0, -54, 1.8, 0.8);
    ctx.fill();
  });
}

// --- Stairs ---------------------------------------------------------------------------------

export const HATCH = { w: 220, h: 230, ox: 110, oy: 222 };

// The stair head on the roof: a small stairwell house with a flat roof, an open doorway with
// steps going down, a railing on each side and the same sign as the door below.
// Origin: the middle of its foot line.
export function stairHeadTexture(scene: Phaser.Scene, theme: CityTheme): string {
  return paintTexture(scene, `roof-hatch-${themeKey(theme)}`, HATCH.w, HATCH.h, (ctx) => {
    ctx.translate(HATCH.ox, HATCH.oy);
    floorShadow(ctx, 8, 2, 100, 12, 0.4);
    // Side railings.
    [-1, 1].forEach((side) => {
      ctx.strokeStyle = '#d4dade';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(side * 74, -56);
      ctx.lineTo(side * 104, -56);
      ctx.moveTo(side * 98, -56);
      ctx.lineTo(side * 98, 0);
      ctx.moveTo(side * 74, -28);
      ctx.lineTo(side * 98, -28);
      ctx.stroke();
    });
    // The house.
    ctx.fillStyle = vGradient(ctx, -150, 0, [
      [0, css(theme.wall, -0.02)],
      [1, css(theme.wall, -0.24)],
    ]);
    ctx.fillRect(-76, -150, 152, 150);
    // Plaster grain, corner quoins (lit left, shaded right) and a stone plinth.
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.1)' : 'rgba(60,40,20,0.1)';
      ctx.fillRect(-76 + ((i * 37) % 152), -148 + ((i * 53) % 140), 2, 1.5);
    }
    ctx.fillStyle = hGradient(ctx, 52, 76, [
      [0, 'rgba(0,0,0,0.05)'],
      [1, 'rgba(0,0,0,0.3)'],
    ]);
    ctx.fillRect(52, -150, 24, 150);
    for (let y = -146; y < -20; y += 26) {
      ctx.fillStyle = css(theme.wall, 0.12);
      ctx.fillRect(-76, y, 16, 14);
      ctx.fillStyle = css(theme.wall, -0.3);
      ctx.fillRect(60, y + 13, 16, 14);
    }
    ctx.fillStyle = vGradient(ctx, -18, 0, [
      [0, css(theme.wall, -0.12)],
      [1, css(theme.wall, -0.4)],
    ]);
    ctx.fillRect(-80, -18, 160, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-80, -18, 160, 1.5);
    // Flat roof slab with an overhang: a lit top face, a thick fascia with a drip edge, and the
    // shadow it throws on the wall below.
    ctx.fillStyle = vGradient(ctx, -150, -122, [
      [0, 'rgba(20,10,0,0.5)'],
      [1, 'rgba(20,10,0,0)'],
    ]);
    ctx.fillRect(-76, -150, 152, 30);
    ctx.fillStyle = vGradient(ctx, -192, -180, [
      [0, '#fbf7ee'],
      [1, '#d9d2c3'],
    ]);
    ctx.beginPath();
    ctx.moveTo(-82, -192);
    ctx.lineTo(82, -192);
    ctx.lineTo(94, -178);
    ctx.lineTo(-94, -178);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -94, 94, [
      [0, '#e9e3d6'],
      [0.5, '#c4bdae'],
      [1, '#8d8678'],
    ]);
    ctx.fillRect(-94, -178, 188, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(-94, -178, 188, 1.5);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-94, -153, 188, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(-94, -150, 188, 2);
    // The doorway: warm light inside and steps going down.
    const dx = -34;
    const dw = 68;
    ctx.fillStyle = css(theme.floorDark, -0.2);
    roundRect(ctx, dx - 7, -128, dw + 14, 134, [dw / 2 + 7, dw / 2 + 7, 0, 0]);
    ctx.fill();
    ctx.save();
    roundRect(ctx, dx, -121, dw, 121, [dw / 2, dw / 2, 0, 0]);
    ctx.clip();
    ctx.fillStyle = vGradient(ctx, -121, 0, [
      [0, '#3a2a22'],
      [1, '#7a5238'],
    ]);
    ctx.fillRect(dx, -121, dw, 121);
    ctx.fillStyle = radial(ctx, 0, -20, 0, 70, [
      [0, rgba(WARM, 0.8)],
      [1, rgba(WARM, 0)],
    ]);
    ctx.fillRect(dx, -121, dw, 121);
    // Steps descending into the building, the lowest ones in front.
    for (let i = 0; i < 4; i++) {
      const y = -4 - i * 15;
      const inset = i * 5;
      ctx.fillStyle = css(0xd9c3a0, -0.06 * i);
      ctx.fillRect(dx + inset, y - 7, dw - inset * 2, 8);
      ctx.fillStyle = css(0xa88a64, -0.1 * i);
      ctx.fillRect(dx + inset, y + 1, dw - inset * 2, 7);
    }
    ctx.restore();
    // The wall's thickness in the opening: a shaded reveal on the left jamb, a lit one on the
    // right, the arch's soffit and a stone threshold step.
    ctx.fillStyle = hGradient(ctx, dx, dx + 9, [
      [0, 'rgba(15,8,2,0.7)'],
      [1, 'rgba(15,8,2,0)'],
    ]);
    ctx.fillRect(dx, -100, 9, 100);
    ctx.fillStyle = hGradient(ctx, dx + dw - 6, dx + dw, [
      [0, 'rgba(255,235,190,0)'],
      [1, 'rgba(255,235,190,0.3)'],
    ]);
    ctx.fillRect(dx + dw - 6, -100, 6, 100);
    ctx.strokeStyle = 'rgba(15,8,2,0.5)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, -121 + dw / 2, dw / 2 - 2, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = vGradient(ctx, -6, 4, [
      [0, '#efe8da'],
      [1, '#9a937f'],
    ]);
    ctx.fillRect(dx - 12, -6, dw + 24, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(dx - 12, -6, dw + 24, 1.5);
    // Sign above the door: a sun on a plaque.
    paintSign(ctx, 0, -146, 0.62);
  });
}

// A round plaque with an up arrow and a parasol: the stairs to the terrace. Centered on (x, y).
function paintSign(ctx: Ctx, x: number, y: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.arc(2, 4, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = radial(ctx, -8, -10, 2, 36, [
    [0, '#ffe08a'],
    [1, '#e8a317'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();
  // Parasol.
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(-18, -2);
  ctx.quadraticCurveTo(0, -30, 18, -2);
  ctx.quadraticCurveTo(9, 3, 0, -2);
  ctx.quadraticCurveTo(-9, 3, -18, -2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a3218';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(0, 14);
  ctx.stroke();
  // Up arrow below it.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(10, 20);
  ctx.lineTo(4, 20);
  ctx.lineTo(4, 27);
  ctx.lineTo(-4, 27);
  ctx.lineTo(-4, 20);
  ctx.lineTo(-10, 20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export const STAIR_DOOR_ART = { w: 270, top: STAIR_DOOR.top - 62 };

// The stairwell in the room's back wall, over the city poster: a wooden door surround, an arched
// opening with the first steps going up into light, and the stairs sign above. Texture y starts
// at STAIR_DOOR_ART.top and runs down to the floor line; the origin is the middle of the width.
export function stairDoorTexture(scene: Phaser.Scene, theme: CityTheme): string {
  const height = STAIR_DOOR.bottom - STAIR_DOOR_ART.top + 6;
  return paintTexture(scene, `stair-door-${themeKey(theme)}`, STAIR_DOOR_ART.w, height, (ctx) => {
    const cx = STAIR_DOOR_ART.w / 2;
    ctx.translate(cx, -STAIR_DOOR_ART.top);
    const half = STAIR_DOOR.width / 2;
    const archTop = STAIR_DOOR.top;
    const bottom = STAIR_DOOR.bottom;
    const outer = half + 34;
    // Surround: stone-like panel with a drop shadow on the wall.
    ctx.fillStyle = 'rgba(30,15,5,0.28)';
    roundRect(ctx, -outer + 5, STAIR_DOOR_ART.top + 8, outer * 2 + 4, bottom - STAIR_DOOR_ART.top - 2, 10);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -outer, outer, [
      [0, css(theme.floorDark, 0.1)],
      [0.5, css(theme.floorDark, 0.28)],
      [1, css(theme.floorDark, -0.12)],
    ]);
    roundRect(ctx, -outer, STAIR_DOOR_ART.top, outer * 2, bottom - STAIR_DOOR_ART.top, [12, 12, 0, 0]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,190,0.35)';
    ctx.lineWidth = 2;
    roundRect(ctx, -outer + 3, STAIR_DOOR_ART.top + 3, outer * 2 - 6, bottom - STAIR_DOOR_ART.top - 3, [10, 10, 0, 0]);
    ctx.stroke();
    // Inner molding around the opening.
    ctx.fillStyle = css(theme.floorDark, -0.3);
    roundRect(ctx, -half - 9, archTop - 9, half * 2 + 18, bottom - archTop + 9, [half + 9, half + 9, 0, 0]);
    ctx.fill();

    // The opening, clipped to its arch.
    ctx.save();
    roundRect(ctx, -half, archTop, half * 2, bottom - archTop, [half, half, 0, 0]);
    ctx.clip();
    ctx.fillStyle = vGradient(ctx, archTop, bottom, [
      [0, '#fff0c8'],
      [0.35, '#d9a86c'],
      [1, '#4a3022'],
    ]);
    ctx.fillRect(-half, archTop, half * 2, bottom - archTop);
    // Daylight spilling from the roof at the top of the stairs.
    ctx.fillStyle = radial(ctx, 0, archTop + 30, 0, 120, [
      [0, 'rgba(255,255,235,0.95)'],
      [1, 'rgba(255,240,200,0)'],
    ]);
    ctx.fillRect(-half, archTop, half * 2, 160);
    // Steps climbing away from the viewer: each one narrower and farther up.
    const steps = 7;
    const first = bottom - 6;
    for (let i = 0; i < steps; i++) {
      const rise = 25 - i * 1.6;
      const y = first - i * rise;
      const inset = i * 9;
      const light = i * 0.07;
      ctx.fillStyle = css(0xd9c3a0, -0.12 + light);
      ctx.fillRect(-half + inset, y - rise + 5, half * 2 - inset * 2, rise - 5);
      ctx.fillStyle = css(0xe9d7b4, -0.02 + light * 0.5);
      ctx.fillRect(-half + inset, y - rise, half * 2 - inset * 2, 6);
      ctx.fillStyle = 'rgba(40,20,5,0.25)';
      ctx.fillRect(-half + inset, y - rise + 6, half * 2 - inset * 2, 2);
    }
    // Side walls darken toward the front.
    ctx.fillStyle = hGradient(ctx, -half, half, [
      [0, 'rgba(30,15,5,0.45)'],
      [0.2, 'rgba(30,15,5,0)'],
      [0.8, 'rgba(30,15,5,0)'],
      [1, 'rgba(30,15,5,0.45)'],
    ]);
    ctx.fillRect(-half, archTop, half * 2, bottom - archTop);
    // Handrail on the right, rising with the steps.
    ctx.strokeStyle = '#2f343a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(half - 8, bottom - 50);
    ctx.lineTo(half - 8 - 64, archTop + 100);
    ctx.stroke();
    ctx.restore();
    // Sill in front of the first step.
    ctx.fillStyle = vGradient(ctx, bottom - 8, bottom, [
      [0, css(theme.floorDark, 0.2)],
      [1, css(theme.floorDark, -0.3)],
    ]);
    ctx.fillRect(-half - 9, bottom - 8, half * 2 + 18, 8);
    // Sign in the band above the arch.
    paintSign(ctx, 0, archTop - 40, 0.95);
  });
}

// A soft light pool on the deck in front of the stair head and the bar, drawn under people.
export function lightPoolTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'roof-light-pool', 200, 60, (ctx) => {
    ctx.fillStyle = radial(ctx, 100, 30, 0, 100, [
      [0, rgba(WARM, 0.4)],
      [1, rgba(WARM, 0)],
    ]);
    ellipse(ctx, 100, 30, 100, 30);
    ctx.fill();
  });
}


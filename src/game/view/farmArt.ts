import Phaser from 'phaser';
import { ICON_COLORS, SIZE as ICON_SIZE, paintForeground } from '../../../tools/icon/paint';
import { FARM_HOUSE, FARM_DOOR_X, FARM_GATE_X, FARM_PLOT, LOT, LOT_RANGE, PAINTED } from './layout';
import { WALL_TOP } from './lot';
import { ART_RES, type Ctx, addArt, addWideArt, css, ellipse, floorShadow, hGradient, paintTexture, radial, roundRect, seeded, vGradient } from './paint';
import { FACE_BOTTOM, HOUSE_TOP } from './plotArt';
import { streetTreeTexture } from './street';
import type { StreetTheme } from './streetThemes';

// Art of the urban farm (see Farm.ts): the plot's backdrop (hills, a barn, a windmill, the field, the yard), the glass
// greenhouse in layers (interior, glass, frame), the picket fence and gate, the swaying plants, raised beds, crates,
// the farmhand's cart and the two signs. Painted at 2x like the rest; the signs' words are real text added by Farm so
// they follow the language.

export const BACK_TOP = HOUSE_TOP - 60;
const PLOT_W = FARM_PLOT.right - FARM_PLOT.left;
const H = FARM_HOUSE;
const HOUSE_W = H.right - H.left;
// The greenhouse's front glass wall stands on a knee wall of this height; its bays are this wide.
export const KNEE = 40;
export const BAY = 72;

// Where things stand inside the greenhouse: the back beds (tall vines) and the front beds (low plants).
export const INSIDE = { backBed: 912, frontBed: 966 } as const;

export type PlantKind = 'tomato' | 'lettuce' | 'herbs' | 'pepper' | 'carrot' | 'cabbage' | 'pumpkin' | 'sunflower' | 'weeds';
// Size and origin (the base, where the plant stands) of every plant texture, in world units.
export const PLANT_ART: Record<PlantKind, { w: number; h: number; ox: number; oy: number }> = {
  tomato: { w: 70, h: 176, ox: 35, oy: 172 },
  lettuce: { w: 100, h: 44, ox: 50, oy: 40 },
  herbs: { w: 74, h: 50, ox: 37, oy: 46 },
  pepper: { w: 60, h: 72, ox: 30, oy: 68 },
  carrot: { w: 96, h: 50, ox: 48, oy: 46 },
  cabbage: { w: 100, h: 44, ox: 50, oy: 40 },
  pumpkin: { w: 100, h: 60, ox: 50, oy: 56 },
  sunflower: { w: 70, h: 170, ox: 35, oy: 166 },
  weeds: { w: 80, h: 60, ox: 40, oy: 56 },
};
export const BED_ART = { w: 140, h: 62, ox: 70, oy: 56 } as const;
export const CRATES_ART = { w: 130, h: 96, ox: 65, oy: 92 } as const;
export const CART_ART = { w: 150, h: 96, ox: 8, oy: 54 } as const;
export const SIGN_ART = { w: 190, h: 150, ox: 95, oy: 144 } as const;
export const ASK_ART = { w: 150, h: 76 } as const;
export const BARREL_ART = { w: 64, h: 86, ox: 32, oy: 82 } as const;
export const WHEELBARROW_ART = { w: 120, h: 70, ox: 60, oy: 66 } as const;

const GRASS_TOP = 700;

// --- Plants --------------------------------------------------------------------------------

function leaf(ctx: Ctx, x: number, y: number, length: number, angle: number, width: number, light: string, dark: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = hGradient(ctx, -width, width, [
    [0, light],
    [1, dark],
  ]);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(width * 1.3, -length * 0.45, 0, -length);
  ctx.quadraticCurveTo(-width * 1.3, -length * 0.45, 0, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,60,20,0.35)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.lineTo(0, -length * 0.85);
  ctx.stroke();
  ctx.restore();
}

function fruit(ctx: Ctx, x: number, y: number, r: number, color: string, shine = true): void {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, x + 1, y + 1.5, r, r * 0.95);
  ctx.fill();
  ctx.fillStyle = radial(
    ctx,
    x,
    y,
    1,
    r * 1.1,
    [
      [0, 'rgba(255,255,255,0.55)'],
      [0.25, color],
      [1, 'rgba(60,10,5,0.55)'],
    ],
    x - r * 0.35,
    y - r * 0.4,
  );
  ellipse(ctx, x, y, r, r * 0.95);
  ctx.fill();
  if (shine) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ellipse(ctx, x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.14);
    ctx.fill();
  }
}

const PLANT_PAINTERS: Record<PlantKind, (ctx: Ctx, random: () => number) => void> = {
  // A vine on a stake: leaves up the stem, ripening tomatoes, a few flowers at the top.
  tomato: (ctx, random) => {
    const { ox, oy } = PLANT_ART.tomato;
    ctx.strokeStyle = '#8a6a3c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox, 8);
    ctx.stroke();
    ctx.strokeStyle = '#4a8a38';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.bezierCurveTo(ox + 5, oy - 50, ox - 6, oy - 100, ox, 14);
    ctx.stroke();
    for (let i = 0; i < 11; i++) {
      const y = oy - 8 - i * 14.5;
      [-1, 1].forEach((side) => {
        for (let k = 0; k < 2; k++) leaf(ctx, ox + side * 2, y - k * 4, 26 - i * 0.8, side * (0.9 + k * 0.5 + random() * 0.2), 7.5, '#78c05a', '#2f7a30');
      });
    }
    const colours = ['#e0392b', '#e8502f', '#f0b429', '#d63a2a', '#9ac04a'];
    [
      [-13, 122, 0],
      [11, 106, 1],
      [-10, 84, 3],
      [14, 70, 0],
      [-13, 54, 4],
      [9, 40, 2],
    ].forEach(([dx, up, c]) => {
      ctx.strokeStyle = '#3f7a30';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ox, oy - up - 8);
      ctx.lineTo(ox + dx, oy - up);
      ctx.stroke();
      fruit(ctx, ox + dx, oy - up + 6, 7.5, colours[c]);
      ctx.fillStyle = '#2f7a30';
      ellipse(ctx, ox + dx, oy - up - 0.5, 4.5, 1.6);
      ctx.fill();
    });
    ctx.fillStyle = '#ffd84a';
    [[5, 156], [-6, 160], [2, 164]].forEach(([dx, up]) => {
      ellipse(ctx, ox + dx, oy - up, 3.2, 3.2);
      ctx.fill();
    });
  },
  // Three heads in a row, green and red-purple, with ruffled leaves.
  lettuce: (ctx, random) => {
    const { ox, oy } = PLANT_ART.lettuce;
    [-31, 0, 31].forEach((dx, n) => {
      const red = n === 1;
      const light = red ? '#c46a86' : '#9fd470';
      const dark = red ? '#6e2a44' : '#3f8a34';
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI * 0.98 + (i / 8) * Math.PI * 0.96;
        leaf(ctx, ox + dx + Math.cos(a) * 3, oy - 3, 20 + random() * 4, Math.PI / 2 + a + Math.PI / 2 - Math.PI, 8, light, dark);
      }
      ctx.fillStyle = radial(ctx, ox + dx - 3, oy - 20, 1, 15, [
        [0, red ? '#e49ab4' : '#d6f09a'],
        [1, dark],
      ]);
      ellipse(ctx, ox + dx, oy - 12, 13, 11);
      ctx.fill();
    });
  },
  // A bushy tuft of basil and parsley.
  herbs: (ctx, random) => {
    const { ox, oy } = PLANT_ART.herbs;
    for (let i = 0; i < 26; i++) {
      const a = (random() - 0.5) * 2.4;
      leaf(ctx, ox + (random() - 0.5) * 30, oy - 2, 16 + random() * 14, a, 5 + random() * 2.5, random() < 0.5 ? '#78c05a' : '#5aa845', '#2f7a30');
    }
    ctx.fillStyle = '#f4f0e0';
    [[-14, 36], [10, 40], [0, 44]].forEach(([dx, up]) => {
      ellipse(ctx, ox + dx, oy - up, 2.6, 2.6);
      ctx.fill();
    });
  },
  // A short bush with peppers in three colours.
  pepper: (ctx, random) => {
    const { ox, oy } = PLANT_ART.pepper;
    ctx.strokeStyle = '#4a8a38';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox, oy - 34);
    ctx.stroke();
    for (let i = 0; i < 14; i++) leaf(ctx, ox + (random() - 0.5) * 8, oy - 8 - random() * 30, 17 + random() * 7, (random() - 0.5) * 2.6, 6.2, '#78c05a', '#2f7a30');
    [
      [-12, 24, '#d63a2a'],
      [11, 30, '#f0b429'],
      [2, 14, '#ec7a26'],
    ].forEach(([dx, up, color]) => {
      ctx.save();
      ctx.translate(ox + (dx as number), oy - (up as number));
      ctx.fillStyle = color as string;
      ctx.beginPath();
      ctx.moveTo(-4.5, -3);
      ctx.quadraticCurveTo(-5, 12, 0, 15);
      ctx.quadraticCurveTo(5, 12, 4.5, -3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-2.8, 0, 1.6, 8);
      ctx.fillStyle = '#2f7a30';
      ctx.fillRect(-1.6, -6, 3.2, 4);
      ctx.restore();
    });
  },
  // Feathery carrot tops with the orange shoulders showing.
  carrot: (ctx, random) => {
    const { ox, oy } = PLANT_ART.carrot;
    [-32, -16, 0, 16, 32].forEach((dx) => {
      ctx.fillStyle = '#ec8a2a';
      ellipse(ctx, ox + dx, oy - 2, 5, 3.2);
      ctx.fill();
      for (let i = 0; i < 6; i++) leaf(ctx, ox + dx, oy - 3, 24 + random() * 8, (random() - 0.5) * 1.3, 2.6, '#82c85a', '#3f8a34');
    });
  },
  // Big blue-green cabbages with veins and pale hearts.
  cabbage: (ctx) => {
    const { ox, oy } = PLANT_ART.cabbage;
    [-27, 27].forEach((dx) => {
      const x = ox + dx;
      ctx.fillStyle = radial(ctx, x - 5, oy - 18, 2, 24, [
        [0, '#c8e0a0'],
        [0.5, '#7ab070'],
        [1, '#3f7a52'],
      ]);
      ellipse(ctx, x, oy - 16, 24, 17);
      ctx.fill();
      ctx.strokeStyle = 'rgba(230,245,210,0.65)';
      ctx.lineWidth = 1.4;
      for (let v = -2; v <= 2; v++) {
        ctx.beginPath();
        ctx.moveTo(x, oy - 3);
        ctx.quadraticCurveTo(x + v * 9, oy - 18, x + v * 13, oy - 25);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(30,70,40,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x, oy - 16, 24, 17, 0, 0.2, Math.PI - 0.2);
      ctx.stroke();
    });
  },
  // An orange pumpkin on its vine, with big lobed leaves.
  pumpkin: (ctx) => {
    const { ox, oy } = PLANT_ART.pumpkin;
    ctx.strokeStyle = '#4a8a38';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ox - 40, oy - 4);
    ctx.bezierCurveTo(ox - 20, oy - 14, ox - 10, oy + 2, ox + 4, oy - 6);
    ctx.stroke();
    [[-34, 14], [-16, 22], [34, 20]].forEach(([dx, size]) => {
      ctx.fillStyle = hGradient(ctx, ox + dx - size, ox + dx + size, [
        [0, '#78c05a'],
        [1, '#2f7a30'],
      ]);
      ellipse(ctx, ox + dx, oy - 14, size, size * 0.62);
      ctx.fill();
    });
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ellipse(ctx, ox + 4, oy + 1, 30, 7);
    ctx.fill();
    ctx.fillStyle = radial(ctx, ox - 4, oy - 26, 2, 34, [
      [0, '#ffb04a'],
      [0.55, '#ec7a1c'],
      [1, '#a8460e'],
    ]);
    ellipse(ctx, ox + 4, oy - 17, 29, 19);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,50,8,0.45)';
    ctx.lineWidth = 1.6;
    [-18, -9, 0, 9, 18].forEach((dx) => {
      ctx.beginPath();
      ctx.moveTo(ox + 4 + dx * 0.5, oy - 35);
      ctx.quadraticCurveTo(ox + 4 + dx * 1.7, oy - 17, ox + 4 + dx * 0.8, oy);
      ctx.stroke();
    });
    ctx.fillStyle = '#5a7a2c';
    roundRect(ctx, ox + 1, oy - 42, 7, 10, 2);
    ctx.fill();
  },
  // A tall sunflower: a nodding bloom with a ring of petals and a seed face, big leaves.
  sunflower: (ctx) => {
    const { ox, oy } = PLANT_ART.sunflower;
    ctx.strokeStyle = '#4a8a38';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.bezierCurveTo(ox + 2, oy - 60, ox - 3, oy - 100, ox + 2, oy - 128);
    ctx.stroke();
    leaf(ctx, ox, oy - 34, 34, -1.1, 10, '#78c05a', '#2f7a30');
    leaf(ctx, ox, oy - 62, 34, 1.15, 10, '#78c05a', '#2f7a30');
    leaf(ctx, ox, oy - 88, 28, -1.0, 8, '#78c05a', '#2f7a30');
    const cx = ox + 3;
    const cy = oy - 136;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? '#ffd23a' : '#f5b81c';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(8, -22, 0, -31);
      ctx.quadraticCurveTo(-8, -22, 0, -8);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = radial(ctx, cx - 3, cy - 3, 1, 15, [
      [0, '#8a5a2c'],
      [1, '#3a2210'],
    ]);
    ellipse(ctx, cx, cy, 14, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,140,0.3)';
    for (let i = 0; i < 10; i++) {
      ellipse(ctx, cx + Math.cos(i * 2.4) * (i * 1.2), cy + Math.sin(i * 2.4) * (i * 1.2), 1.1, 1.1);
      ctx.fill();
    }
  },
  // Weeds and dry grass of a neglected bed, with a dandelion.
  weeds: (ctx, random) => {
    const { ox, oy } = PLANT_ART.weeds;
    for (let i = 0; i < 34; i++) {
      const x = ox + (random() - 0.5) * 56;
      const lean = (random() - 0.5) * 1.1;
      ctx.strokeStyle = random() < 0.5 ? '#7a9a3c' : random() < 0.5 ? '#a8a04a' : '#5d7f3a';
      ctx.lineWidth = 1.6 + random();
      ctx.beginPath();
      ctx.moveTo(x, oy);
      ctx.quadraticCurveTo(x + lean * 14, oy - 22, x + lean * 26, oy - 24 - random() * 24);
      ctx.stroke();
    }
    ctx.fillStyle = '#f7d83a';
    ellipse(ctx, ox + 16, oy - 36, 3.6, 3.6);
    ctx.fill();
    ctx.fillStyle = '#f4f0e0';
    ellipse(ctx, ox - 20, oy - 30, 3.2, 3.2);
    ctx.fill();
  },
};

export function plantTexture(scene: Phaser.Scene, kind: PlantKind): string {
  const art = PLANT_ART[kind];
  return paintTexture(scene, `farm-plant-${kind}`, art.w, art.h, (ctx) => PLANT_PAINTERS[kind](ctx, seeded(kind.length * 977 + art.w)));
}

// A raised bed: planks with a soil top. Origin: the middle of its foot.
export function bedTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'farm-bed', BED_ART.w, BED_ART.h, (ctx) => {
    const { w, oy } = BED_ART;
    const random = seeded(61);
    floorShadow(ctx, w / 2, oy + 2, 66, 10, 0.4);
    // The soil, a flat parallelogram seen from above the front edge.
    ctx.fillStyle = vGradient(ctx, oy - 40, oy - 20, [
      [0, '#4a2e1c'],
      [1, '#6a4428'],
    ]);
    ctx.beginPath();
    ctx.moveTo(8, oy - 22);
    ctx.lineTo(w - 8, oy - 22);
    ctx.lineTo(w - 14, oy - 38);
    ctx.lineTo(14, oy - 38);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(255,220,170,0.18)' : 'rgba(20,10,0,0.3)';
      ctx.fillRect(14 + random() * (w - 28), oy - 38 + random() * 15, 2.2, 1.4);
    }
    // The front: two courses of planks, a rim on top, corner posts.
    [0, 1].forEach((row) => {
      const y = oy - 22 + row * 12;
      ctx.fillStyle = vGradient(ctx, y, y + 12, [
        [0, '#d6a468'],
        [1, '#9a6a36'],
      ]);
      roundRect(ctx, 6, y, w - 12, 12, 1.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,30,10,0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(80,45,15,0.3)';
      for (let g = 0; g < 4; g++) {
        const gx = 14 + random() * (w - 28);
        ctx.beginPath();
        ctx.moveTo(gx, y + 3 + random() * 6);
        ctx.lineTo(gx + 16 + random() * 14, y + 3 + random() * 6);
        ctx.stroke();
      }
    });
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(7, oy - 22, w - 14, 1.6);
    [4, w - 14].forEach((x) => {
      ctx.fillStyle = vGradient(ctx, oy - 26, oy + 2, [
        [0, '#e0b27a'],
        [1, '#8a5a2c'],
      ]);
      roundRect(ctx, x, oy - 26, 10, 29, 1.5);
      ctx.fill();
    });
  });
}

// A stack of three wooden crates of vegetables. Origin: the middle of the stack's foot.
export function cratesTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'farm-crates', CRATES_ART.w, CRATES_ART.h, (ctx) => {
    const { oy } = CRATES_ART;
    floorShadow(ctx, 65, oy + 2, 62, 9, 0.4);
    const crate = (x: number, y: number, kind: number) => {
      const w = 54;
      const h = 34;
      // Vegetables piled over the rim.
      if (kind === 0) [8, 20, 32, 44].forEach((dx, i) => fruit(ctx, x + dx, y - 3 - (i % 2) * 3, 8, '#e0392b'));
      else if (kind === 1) [12, 27, 42].forEach((dx) => { for (let i = 0; i < 6; i++) leaf(ctx, x + dx, y + 1, 18, -1.1 + i * 0.45, 6, '#9fd470', '#3f8a34'); });
      else [8, 18, 28, 38, 46].forEach((dx, i) => { ctx.fillStyle = '#ec8a2a'; ellipse(ctx, x + dx, y - 1 - (i % 2) * 2, 5, 3.4); ctx.fill(); leaf(ctx, x + dx, y - 3, 16, (i - 2) * 0.28, 2.6, '#82c85a', '#3f8a34'); });
      ctx.fillStyle = vGradient(ctx, y, y + h, [
        [0, '#e0b27a'],
        [1, '#8a5a2c'],
      ]);
      roundRect(ctx, x, y, w, h, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,30,10,0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      [11, 22].forEach((dy) => {
        ctx.beginPath();
        ctx.moveTo(x + 1, y + dy);
        ctx.lineTo(x + w - 1, y + dy);
        ctx.stroke();
      });
      ctx.fillStyle = '#3f7a74';
      ctx.fillRect(x, y, w, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x, y, w, 1.2);
    };
    crate(8, oy - 34, 0);
    crate(68, oy - 34, 1);
    crate(38, oy - 68, 2);
  });
}

// A water barrel with an iron hoop, standing at the greenhouse's corner. Origin: the middle of its foot.
export function barrelTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'farm-barrel', BARREL_ART.w, BARREL_ART.h, (ctx) => {
    const { oy } = BARREL_ART;
    floorShadow(ctx, 32, oy + 2, 30, 6, 0.4);
    ctx.fillStyle = hGradient(ctx, 6, 58, [
      [0, '#a8742f'],
      [0.35, '#d89a4a'],
      [1, '#7a4a1c'],
    ]);
    ctx.beginPath();
    ctx.moveTo(8, oy);
    ctx.quadraticCurveTo(2, oy - 36, 8, oy - 70);
    ctx.lineTo(56, oy - 70);
    ctx.quadraticCurveTo(62, oy - 36, 56, oy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(50,25,8,0.4)';
    ctx.lineWidth = 1;
    for (let x = 16; x < 58; x += 8) {
      ctx.beginPath();
      ctx.moveTo(x, oy - 2);
      ctx.lineTo(x, oy - 68);
      ctx.stroke();
    }
    ctx.fillStyle = '#4a4a52';
    [oy - 14, oy - 56].forEach((y) => ctx.fillRect(4, y, 56, 4));
    ctx.fillStyle = vGradient(ctx, oy - 76, oy - 66, [
      [0, '#9ac8e0'],
      [1, '#4a86a8'],
    ]);
    ellipse(ctx, 32, oy - 70, 24, 6);
    ctx.fill();
    ctx.strokeStyle = '#6a4a22';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

// A wheelbarrow of soil left in the yard. Origin: where the wheel touches the ground.
export function wheelbarrowTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'farm-wheelbarrow', WHEELBARROW_ART.w, WHEELBARROW_ART.h, (ctx) => {
    const { oy } = WHEELBARROW_ART;
    floorShadow(ctx, 62, oy + 1, 52, 7, 0.35);
    ctx.strokeStyle = '#6a4a22';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(60, oy - 24);
    ctx.lineTo(104, oy - 40);
    ctx.moveTo(60, oy - 4);
    ctx.lineTo(84, oy - 18);
    ctx.stroke();
    ctx.fillStyle = vGradient(ctx, oy - 46, oy - 14, [
      [0, '#6a8a9a'],
      [1, '#364a56'],
    ]);
    ctx.beginPath();
    ctx.moveTo(8, oy - 36);
    ctx.lineTo(70, oy - 36);
    ctx.lineTo(60, oy - 12);
    ctx.lineTo(20, oy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4a2e1c';
    ellipse(ctx, 39, oy - 36, 31, 5);
    ctx.fill();
    ctx.strokeStyle = '#2a2420';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(16, oy - 9, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#d8d0c0';
    ctx.beginPath();
    ctx.arc(16, oy - 9, 3, 0, Math.PI * 2);
    ctx.fill();
  });
}

// The farmhand's wooden handcart, loaded with crates of produce, seen from the side with the handle at the left (the
// hands). Origin: the grip of the handle.
export function cartTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'farm-cart', CART_ART.w, CART_ART.h, (ctx) => {
    const { oy } = CART_ART;
    floorShadow(ctx, 80, 86, 62, 6, 0.35);
    // The handles.
    ctx.strokeStyle = '#8a5a2c';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, oy);
    ctx.lineTo(60, oy + 10);
    ctx.stroke();
    // Produce piled in the box.
    [[72, 22], [88, 18], [104, 22], [120, 19], [80, 14], [112, 13]].forEach(([x, y], i) => {
      if (i % 3 === 0) fruit(ctx, x, oy - y + 10, 8.5, '#e0392b');
      else if (i % 3 === 1) {
        for (let k = 0; k < 5; k++) leaf(ctx, x, oy - y + 20, 18, -1 + k * 0.5, 6, '#9fd470', '#3f8a34');
      } else {
        ctx.fillStyle = '#ec8a2a';
        ellipse(ctx, x, oy - y + 12, 7, 4.5);
        ctx.fill();
        leaf(ctx, x, oy - y + 10, 15, 0.2, 2.6, '#82c85a', '#3f8a34');
      }
    });
    ctx.fillStyle = vGradient(ctx, oy - 10, oy + 26, [
      [0, '#d9a066'],
      [1, '#8f5a2c'],
    ]);
    roundRect(ctx, 56, oy - 10, 90, 36, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,30,10,0.5)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    [oy + 2, oy + 14].forEach((y) => {
      ctx.beginPath();
      ctx.moveTo(57, y);
      ctx.lineTo(145, y);
      ctx.stroke();
    });
    ctx.fillStyle = '#3f7a74';
    ctx.fillRect(56, oy - 10, 90, 5);
    // One big wheel and a prop leg.
    ctx.strokeStyle = '#2a2420';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(100, oy + 26, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c9b48a';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(100 - Math.cos(a) * 17, oy + 26 - Math.sin(a) * 17);
      ctx.lineTo(100 + Math.cos(a) * 17, oy + 26 + Math.sin(a) * 17);
      ctx.stroke();
    }
    ctx.fillStyle = '#b8862a';
    ctx.beginPath();
    ctx.arc(100, oy + 26, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5a2c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(60, oy + 22);
    ctx.lineTo(54, oy + 38);
    ctx.stroke();
  });
}

// --- Signs ---------------------------------------------------------------------------------

// The farm's own signboard: planks on two posts with the restaurant's globe-chef medallion at its left and room for the
// words at its right. Origin: the foot of the posts, middle.
export function farmSignTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'farm-sign', SIGN_ART.w, SIGN_ART.h, (ctx) => {
    const { w, oy } = SIGN_ART;
    floorShadow(ctx, w / 2, oy + 2, 70, 7, 0.4);
    ctx.fillStyle = vGradient(ctx, 70, oy, [
      [0, '#a8742f'],
      [1, '#6a4418'],
    ]);
    [28, w - 38].forEach((x) => {
      roundRect(ctx, x, 70, 10, oy - 70, 2);
      ctx.fill();
    });
    const top = 20;
    const bh = 76;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, 8, top + 6, w - 12, bh, 8);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const y = top + i * (bh / 3);
      ctx.fillStyle = vGradient(ctx, y, y + bh / 3, [
        [0, i % 2 === 0 ? '#e0b27a' : '#d6a468'],
        [1, i % 2 === 0 ? '#a8742f' : '#9a6a36'],
      ]);
      roundRect(ctx, 4, y, w - 8, bh / 3 + 0.6, i === 0 ? [8, 8, 0, 0] : i === 2 ? [0, 0, 8, 8] : 0);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(60,30,10,0.55)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, 4, top, w - 8, bh, 8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60,30,10,0.35)';
    [top + bh / 3, top + (bh * 2) / 3].forEach((y) => {
      ctx.beginPath();
      ctx.moveTo(5, y);
      ctx.lineTo(w - 5, y);
      ctx.stroke();
    });
    // The medallion: the app icon's globe on a red disc.
    const ex = 38;
    const ey = top + bh / 2;
    const er = 29;
    ctx.fillStyle = radial(ctx, ex, ey - er * 0.3, 2, er, [
      [0, ICON_COLORS.inner],
      [1, ICON_COLORS.outer],
    ]);
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8c46a';
    ctx.lineWidth = 2.4;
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
    // A sprout growing from the corner.
    leaf(ctx, w - 18, top + bh + 2, 16, -0.5, 5, '#9fd470', '#3f8a34');
    leaf(ctx, w - 18, top + bh + 2, 14, 0.6, 5, '#9fd470', '#3f8a34');
  });
}

// The invitation before the partnership: a cream board on chains with a sprout, the word added as text. Origin: top centre.
export function farmAskSignTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'farm-ask-sign', ASK_ART.w, ASK_ART.h, (ctx) => {
    const { w, h } = ASK_ART;
    ctx.strokeStyle = '#2a2018';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 52, 20);
    ctx.lineTo(w / 2 - 52, 2);
    ctx.lineTo(w / 2 + 52, 2);
    ctx.lineTo(w / 2 + 52, 20);
    ctx.stroke();
    const top = 18;
    const bh = h - top - 4;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, 6, top + 6, w - 8, bh, 12);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, top, top + bh, [
      [0, '#dff2b4'],
      [1, '#8fc84a'],
    ]);
    roundRect(ctx, 2, top, w - 4, bh, 12);
    ctx.fill();
    ctx.strokeStyle = '#3f7a2c';
    ctx.lineWidth = 3;
    roundRect(ctx, 8, top + 6, w - 16, bh - 12, 8);
    ctx.stroke();
    // A sprout with two leaves.
    ctx.strokeStyle = '#3f8a34';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(30, top + bh - 8);
    ctx.lineTo(30, top + bh - 22);
    ctx.stroke();
    leaf(ctx, 30, top + bh - 20, 15, -0.9, 5, '#b8e87a', '#3f8a34');
    leaf(ctx, 30, top + bh - 20, 15, 0.9, 5, '#b8e87a', '#3f8a34');
  });
}

// --- The greenhouse ------------------------------------------------------------------------

// A Victorian glasshouse seen from its gable end: a glass front wall on a brick plinth under a tall pitched glass gable
// whose apex reaches the second floor of the neighbours. The layers share one frame: the texture covers the house with a
// margin (and the finial above the apex).
const HOUSE_TEX = { left: H.left - 24, top: H.ridge - 50, width: HOUSE_W + 48, bottom: H.base + 46 } as const;
export const HOUSE_TEXTURE = { x: HOUSE_TEX.left, y: HOUSE_TEX.top } as const;
const APEX_X = (H.left + H.right) / 2;
const BAYS = Math.round(HOUSE_W / BAY);
const BAY_W = HOUSE_W / BAYS;
const GABLE_COURSES = 4;

// The y of the roof edge (the glass gable's outline) above a given x.
export function gableY(x: number): number {
  const t = 1 - Math.min(1, Math.abs(x - APEX_X) / (HOUSE_W / 2));
  return H.eave - (H.eave - H.ridge) * t;
}

function paintHouseShape(ctx: Ctx, draw: () => void): void {
  ctx.translate(-HOUSE_TEX.left, -HOUSE_TEX.top);
  draw();
}

// The outline of the glass: the front wall above the knee wall and the gable over it.
function glassOutline(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(H.left, H.base - KNEE);
  ctx.lineTo(H.left, H.eave);
  ctx.lineTo(APEX_X, H.ridge);
  ctx.lineTo(H.right, H.eave);
  ctx.lineTo(H.right, H.base - KNEE);
  ctx.closePath();
}

// The inside seen through the glass: a pale haze over the wall behind, the floor, the benches and the beds. A neglected one
// (`closed`) has dry soil, dead stalks and cobwebs.
export function interiorTexture(scene: Phaser.Scene, closed: boolean): string {
  const height = HOUSE_TEX.bottom - HOUSE_TEX.top;
  return paintTexture(scene, `farm-interior-${closed ? 'closed' : 'open'}`, HOUSE_TEX.width, height, (ctx) =>
    paintHouseShape(ctx, () => {
      const random = seeded(closed ? 91 : 93);
      const inner = { left: H.left + 8, right: H.right - 8 };
      // A pale, slightly green haze over the brick wall behind, so the crops and the farmer read against it.
      ctx.save();
      glassOutline(ctx);
      ctx.clip();
      ctx.fillStyle = vGradient(ctx, H.ridge, H.base, [
        [0, closed ? 'rgba(200,220,200,0.55)' : 'rgba(236,250,240,0.62)'],
        [1, closed ? 'rgba(170,195,170,0.7)' : 'rgba(200,232,206,0.78)'],
      ]);
      ctx.fillRect(H.left, H.ridge, HOUSE_W, H.base - H.ridge);
      ctx.restore();
      // The back wall's shelf with pots.
      const shelfY = 858;
      ctx.fillStyle = vGradient(ctx, shelfY, shelfY + 12, [
        [0, '#c9a06a'],
        [1, '#8a5e30'],
      ]);
      ctx.fillRect(inner.left, shelfY, inner.right - inner.left, 10);
      for (let x = inner.left + 22; x < inner.right - 14; x += 34 + random() * 16) {
        const h = 16 + random() * 12;
        ctx.fillStyle = vGradient(ctx, shelfY - h, shelfY, [
          [0, '#d8704a'],
          [1, '#a04420'],
        ]);
        ctx.beginPath();
        ctx.moveTo(x - 9, shelfY - h);
        ctx.lineTo(x + 9, shelfY - h);
        ctx.lineTo(x + 7, shelfY);
        ctx.lineTo(x - 7, shelfY);
        ctx.closePath();
        ctx.fill();
        if (!closed && random() < 0.85) {
          ctx.fillStyle = random() < 0.5 ? '#6fb04c' : '#8fcf5a';
          ellipse(ctx, x, shelfY - h - 5, 10, 7);
          ctx.fill();
        }
      }
      // Hanging baskets under the gable.
      if (!closed) {
        [-150, -60, 60, 150].forEach((dx, i) => {
          const x = APEX_X + dx;
          const y = gableY(x) + 36 + (i % 2) * 14;
          ctx.strokeStyle = '#6a5a3a';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x, gableY(x));
          ctx.lineTo(x, y);
          ctx.stroke();
          ctx.fillStyle = '#8a5a2c';
          roundRect(ctx, x - 12, y, 24, 12, 5);
          ctx.fill();
          for (let k = 0; k < 6; k++) {
            ctx.fillStyle = k % 3 === 0 ? '#f06a8a' : '#6fb04c';
            ellipse(ctx, x - 13 + k * 5.2, y + 1 + (k % 2) * 3, 4.5, 4.5);
            ctx.fill();
          }
        });
      }
      // The floor: a gravel aisle in the middle between two rows of raised beds.
      ctx.fillStyle = vGradient(ctx, 872, H.base - KNEE, [
        [0, '#8a7a62'],
        [1, '#a8987a'],
      ]);
      ctx.fillRect(inner.left, 872, inner.right - inner.left, H.base - KNEE - 872);
      for (let i = 0; i < 800; i++) {
        ctx.fillStyle = random() < 0.5 ? 'rgba(255,245,220,0.22)' : 'rgba(40,30,15,0.22)';
        ctx.fillRect(inner.left + random() * (inner.right - inner.left), 872 + random() * (H.base - KNEE - 872), 2.5, 1.6);
      }
      // Beds: a back row (the boxes the vines grow from) and a front row.
      const bed = (x0: number, x1: number, y: number, depth: number) => {
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(x0 + 3, y + 3, x1 - x0, 7);
        ctx.fillStyle = closed ? '#8a6a48' : '#4a2e1c';
        ctx.beginPath();
        ctx.moveTo(x0 + 4, y - depth);
        ctx.lineTo(x1 - 4, y - depth);
        ctx.lineTo(x1, y);
        ctx.lineTo(x0, y);
        ctx.closePath();
        ctx.fill();
        for (let i = 0; i < 50; i++) {
          ctx.fillStyle = random() < 0.5 ? 'rgba(255,220,170,0.2)' : 'rgba(20,10,0,0.3)';
          ctx.fillRect(x0 + 6 + random() * (x1 - x0 - 12), y - depth + random() * depth, 2, 1.4);
        }
        ctx.fillStyle = vGradient(ctx, y, y + 22, [
          [0, '#d6a468'],
          [1, '#8f5a2c'],
        ]);
        roundRect(ctx, x0 - 2, y, x1 - x0 + 4, 22, 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(60,30,10,0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(x0, y, x1 - x0, 1.4);
      };
      const aisle = { from: FARM_DOOR_X - 48, to: FARM_DOOR_X + 48 };
      bed(inner.left + 8, aisle.from, INSIDE.backBed + 4, 20);
      bed(aisle.to, inner.right - 8, INSIDE.backBed + 4, 20);
      bed(inner.left + 12, aisle.from - 10, INSIDE.frontBed + 4, 18);
      bed(aisle.to + 10, inner.right - 12, INSIDE.frontBed + 4, 18);
      if (closed) {
        // Dead stalks in the neglected beds, and cobwebs in the corners.
        ctx.strokeStyle = '#8a7a50';
        ctx.lineWidth = 2;
        for (let i = 0; i < 14; i++) {
          const x = inner.left + 30 + random() * (inner.right - inner.left - 60);
          if (x > aisle.from && x < aisle.to) continue;
          const y = INSIDE.backBed - random() * 2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + (random() - 0.5) * 18, y - 30, x + (random() - 0.5) * 40, y - 40 - random() * 50);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 0.9;
        [inner.left + 4, inner.right - 4].forEach((cx, k) => {
          for (let i = 1; i <= 4; i++) {
            ctx.beginPath();
            ctx.moveTo(cx, H.eave + 4);
            ctx.quadraticCurveTo(cx + (k === 0 ? 1 : -1) * i * 9, H.eave + 4 + i * 9, cx + (k === 0 ? 1 : -1) * i * 14, H.eave + 4);
            ctx.stroke();
          }
        });
      }
    }),
  );
}

// The glass: pale teal panes in the front wall and the gable, with soft diagonal reflections. The neglected one has
// missing panes, cracks and dirt; the whole one is cleaner and brighter. The glass stays see-through.
export function glassTexture(scene: Phaser.Scene, closed: boolean): string {
  const height = HOUSE_TEX.bottom - HOUSE_TEX.top;
  return paintTexture(scene, `farm-glass-${closed ? 'closed' : 'open'}`, HOUSE_TEX.width, height, (ctx) =>
    paintHouseShape(ctx, () => {
      const random = seeded(closed ? 17 : 19);
      // (x, y, w, h) of every pane: two courses on the wall above the knee wall, then the gable's courses.
      const panes: { x: number; y: number; w: number; h: number }[] = [];
      const wallMid = (H.eave + H.base - KNEE) / 2;
      for (let b = 0; b < BAYS; b++) {
        const x = H.left + b * BAY_W;
        panes.push({ x, y: H.eave, w: BAY_W, h: wallMid - H.eave });
        panes.push({ x, y: wallMid, w: BAY_W, h: H.base - KNEE - wallMid });
      }
      const courseH = (H.eave - H.ridge) / GABLE_COURSES;
      for (let c = 0; c < GABLE_COURSES; c++) {
        for (let b = 0; b < BAYS; b++) panes.push({ x: H.left + b * BAY_W, y: H.eave - (c + 1) * courseH, w: BAY_W, h: courseH });
      }
      const missing = new Set(closed ? [3, 8, 13, 20, 25, 33, 36, 41, 47, 52] : []);
      const cracked = new Set(closed ? [4, 14, 22, 28, 38, 45] : []);
      ctx.save();
      glassOutline(ctx);
      ctx.clip();
      panes.forEach((p, i) => {
        if (missing.has(i)) return;
        ctx.fillStyle = closed
          ? vGradient(ctx, p.y, p.y + p.h, [
              [0, 'rgba(170,205,190,0.3)'],
              [1, 'rgba(140,175,150,0.38)'],
            ])
          : vGradient(ctx, p.y, p.y + p.h, [
              [0, 'rgba(205,242,245,0.22)'],
              [1, 'rgba(160,220,226,0.15)'],
            ]);
        ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
        if (!closed) {
          if ((i + Math.floor(i / 5)) % 2 === 0) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
            ctx.clip();
            ctx.fillStyle = hGradient(ctx, p.x, p.x + p.w, [
              [0, 'rgba(255,255,255,0)'],
              [0.5, 'rgba(255,255,255,0.34)'],
              [1, 'rgba(255,255,255,0)'],
            ]);
            ctx.beginPath();
            ctx.moveTo(p.x + p.w * 0.1, p.y + p.h);
            ctx.lineTo(p.x + p.w * 0.45, p.y);
            ctx.lineTo(p.x + p.w * 0.75, p.y);
            ctx.lineTo(p.x + p.w * 0.4, p.y + p.h);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
          ctx.fillStyle = 'rgba(255,255,255,0.4)';
          ctx.fillRect(p.x + 2, p.y + 1, p.w - 4, 1.4);
        } else {
          ctx.fillStyle = 'rgba(110,130,70,0.25)';
          ctx.fillRect(p.x + 1, p.y + p.h - 7, p.w - 2, 6);
          for (let k = 0; k < 3; k++) {
            ctx.fillStyle = 'rgba(70,60,40,0.16)';
            ctx.fillRect(p.x + 4 + random() * (p.w - 10), p.y + 2, 2, 8 + random() * (p.h - 12));
          }
          if (cracked.has(i)) {
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(p.x + p.w * 0.3, p.y + 2);
            ctx.lineTo(p.x + p.w * 0.5, p.y + p.h * 0.45);
            ctx.lineTo(p.x + p.w * 0.35, p.y + p.h * 0.7);
            ctx.lineTo(p.x + p.w * 0.6, p.y + p.h - 2);
            ctx.moveTo(p.x + p.w * 0.5, p.y + p.h * 0.45);
            ctx.lineTo(p.x + p.w - 3, p.y + p.h * 0.55);
            ctx.stroke();
          }
        }
      });
      ctx.restore();
      if (closed) {
        for (let i = 0; i < 26; i++) {
          const x = H.left + random() * HOUSE_W;
          ctx.strokeStyle = random() < 0.5 ? '#6f9a3c' : '#8aa844';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(x, H.base - KNEE);
          ctx.quadraticCurveTo(x + (random() - 0.5) * 8, H.base - KNEE - 12, x + (random() - 0.5) * 12, H.base - KNEE - 18 - random() * 16);
          ctx.stroke();
        }
      }
    }),
  );
}

// The frame: brick plinth, knee wall, uprights, rafters with their cresting, the finial, the gutters and the door.
export function frameTexture(scene: Phaser.Scene, closed: boolean): string {
  const height = HOUSE_TEX.bottom - HOUSE_TEX.top;
  return paintTexture(scene, `farm-frame-${closed ? 'closed' : 'open'}`, HOUSE_TEX.width, height, (ctx) =>
    paintHouseShape(ctx, () => {
      const random = seeded(closed ? 23 : 29);
      const white = closed ? '#cfd3c8' : '#f6f8f4';
      const shade = closed ? '#8d9482' : '#b8c4c8';
      floorShadow(ctx, APEX_X, H.base + 8, HOUSE_W * 0.56, 16, 0.45);
      const bar = (x: number, y: number, w: number, h: number) => {
        ctx.fillStyle = hGradient(ctx, x, x + w, [
          [0, white],
          [1, shade],
        ]);
        ctx.fillRect(x, y, w, h);
      };
      // The knee wall: brick (the block's old brick) under a stone sill, on a plinth.
      ctx.fillStyle = vGradient(ctx, H.base - KNEE, H.base, [
        [0, '#a8553c'],
        [1, '#6e3322'],
      ]);
      ctx.fillRect(H.left - 6, H.base - KNEE, HOUSE_W + 12, KNEE);
      for (let row = 0; row < 3; row++) {
        const y = H.base - KNEE + row * 11;
        ctx.strokeStyle = 'rgba(40,15,8,0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(H.left - 6, y);
        ctx.lineTo(H.right + 6, y);
        ctx.stroke();
        for (let x = H.left - 6 + (row % 2) * 12; x < H.right + 6; x += 24) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 11);
          ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(255,230,200,0.25)';
      ctx.fillRect(H.left - 6, H.base - KNEE, HOUSE_W + 12, 1.6);
      ctx.fillStyle = vGradient(ctx, H.base - KNEE - 5, H.base - KNEE + 3, [
        [0, '#e6e0d2'],
        [1, '#a8a294'],
      ]);
      roundRect(ctx, H.left - 10, H.base - KNEE - 5, HOUSE_W + 20, 9, 2);
      ctx.fill();
      ctx.fillStyle = vGradient(ctx, H.base - 6, H.base + 6, [
        [0, '#c8c4b8'],
        [1, '#8a867a'],
      ]);
      ctx.fillRect(H.left - 10, H.base - 6, HOUSE_W + 20, 12);
      // Uprights up to the gable's edge, rails across.
      for (let b = 0; b <= BAYS; b++) {
        const x = H.left + b * BAY_W;
        const top = b === 0 || b === BAYS ? H.eave : gableY(x);
        bar(x - 2.5, top, 5, H.base - KNEE - top);
      }
      const wallMid = (H.eave + H.base - KNEE) / 2;
      bar(H.left - 3, wallMid - 1.5, HOUSE_W + 6, 3);
      bar(H.left - 5, H.eave - 3.5, HOUSE_W + 10, 7);
      const courseH = (H.eave - H.ridge) / GABLE_COURSES;
      for (let c = 1; c < GABLE_COURSES; c++) {
        const y = H.eave - c * courseH;
        const half = (HOUSE_W / 2) * (1 - (H.eave - y) / (H.eave - H.ridge));
        bar(APEX_X - half, y - 1.5, half * 2, 3);
      }
      // The gable's rafters: thick white bars along both edges with an overhang, and a finial cresting.
      const overhang = 12;
      [-1, 1].forEach((side) => {
        const x0 = APEX_X + side * (HOUSE_W / 2 + overhang);
        const y0 = H.eave + overhang * ((H.eave - H.ridge) / (HOUSE_W / 2));
        ctx.strokeStyle = shade;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0 + 2);
        ctx.lineTo(APEX_X, H.ridge - 4 + 2);
        ctx.stroke();
        ctx.strokeStyle = white;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(APEX_X, H.ridge - 4);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x0, y0 - 2.4);
        ctx.lineTo(APEX_X, H.ridge - 6.4);
        ctx.stroke();
        // Cresting: small finials along the edge.
        for (let k = 1; k < 7; k++) {
          const t = k / 7;
          const fx = x0 + (APEX_X - x0) * t;
          const fy = y0 + (H.ridge - 4 - y0) * t;
          ctx.fillStyle = closed ? '#9aa090' : '#e8f0ec';
          ctx.beginPath();
          ctx.moveTo(fx - 3, fy - 3);
          ctx.lineTo(fx, fy - 12);
          ctx.lineTo(fx + 3, fy - 3);
          ctx.closePath();
          ctx.fill();
        }
      });
      // The apex: a lantern roof cap and a finial with a ball.
      ctx.fillStyle = vGradient(ctx, H.ridge - 22, H.ridge, [
        [0, white],
        [1, shade],
      ]);
      ctx.beginPath();
      ctx.moveTo(APEX_X - 14, H.ridge + 2);
      ctx.lineTo(APEX_X - 7, H.ridge - 22);
      ctx.lineTo(APEX_X + 7, H.ridge - 22);
      ctx.lineTo(APEX_X + 14, H.ridge + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = shade;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(APEX_X, H.ridge - 22);
      ctx.lineTo(APEX_X, H.ridge - 40);
      ctx.stroke();
      ctx.fillStyle = closed ? '#a89458' : '#e8c46a';
      ctx.beginPath();
      ctx.arc(APEX_X, H.ridge - 42, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // Gutters along the eaves of the front wall and downpipes at the corners.
      [H.left - 3, H.right - 3].forEach((x) => {
        ctx.fillStyle = hGradient(ctx, x, x + 6, [
          [0, '#b8c0c4'],
          [1, '#6a7478'],
        ]);
        ctx.fillRect(x, H.eave + 6, 6, H.base - H.eave - 8);
      });
      // The door: a tall double glass door in the middle with a fanlight, standing a little ajar.
      const dx = FARM_DOOR_X - 42;
      const dw = 84;
      const dTop = H.eave + 14;
      ctx.fillStyle = 'rgba(30,40,40,0.5)';
      ctx.fillRect(dx, dTop, dw, H.base - dTop - 2);
      ctx.fillStyle = closed ? 'rgba(160,180,170,0.4)' : 'rgba(210,244,246,0.34)';
      ctx.fillRect(dx + 3, dTop + 3, dw / 2 - 5, H.base - dTop - 8);
      ctx.fillRect(dx + dw / 2 + 2, dTop + 3, dw / 2 - 5, H.base - dTop - 8);
      bar(dx - 3, dTop - 4, dw + 6, 6);
      bar(dx - 3, dTop, 5, H.base - dTop);
      bar(dx + dw - 2, dTop, 5, H.base - dTop);
      bar(dx + dw / 2 - 2, dTop, 4, H.base - dTop - 2);
      bar(dx, H.base - 44, dw, 5);
      bar(dx, dTop + 40, dw, 4);
      ctx.fillStyle = '#d9b24a';
      [dx + dw / 2 - 9, dx + dw / 2 + 5].forEach((x) => ctx.fillRect(x, dTop + 86, 4, 20));
      if (closed) {
        ctx.strokeStyle = '#3a3a40';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(dx + dw / 2 - 8, dTop + 94);
        ctx.quadraticCurveTo(dx + dw / 2, dTop + 108, dx + dw / 2 + 8, dTop + 94);
        ctx.stroke();
        ctx.fillStyle = '#c8a038';
        roundRect(ctx, dx + dw / 2 - 5, dTop + 104, 10, 9, 2);
        ctx.fill();
        // Rust at the foot of the neglected frame.
        ctx.fillStyle = 'rgba(140,90,40,0.25)';
        for (let b = 0; b <= BAYS; b++) ctx.fillRect(H.left + b * BAY_W - 2, H.base - KNEE - 50, 4, 50);
        for (let i = 0; i < 6; i++) {
          const x = H.left + random() * HOUSE_W;
          ctx.fillStyle = 'rgba(110,90,60,0.25)';
          ctx.fillRect(x, H.eave, 3, 20 + random() * 30);
        }
      }
    }),
  );
}

// The grow lights' glow over the greenhouse: tube lights along the purlins and a pink-violet haze filling the glass,
// drawn additively at night.
export function growGlowTexture(scene: Phaser.Scene): string {
  const height = HOUSE_TEX.bottom - HOUSE_TEX.top;
  return paintTexture(scene, 'farm-grow-glow', HOUSE_TEX.width, height, (ctx) =>
    paintHouseShape(ctx, () => {
      ctx.save();
      glassOutline(ctx);
      ctx.clip();
      ctx.fillStyle = radial(ctx, APEX_X, H.base - 90, 0, HOUSE_W * 0.62, [
        [0, 'rgba(255,120,220,0.6)'],
        [0.55, 'rgba(220,80,240,0.42)'],
        [1, 'rgba(170,60,230,0.24)'],
      ]);
      ctx.fillRect(H.left, H.ridge, HOUSE_W, H.base - H.ridge);
      // Tube lights: bright bars at three heights, with a halo.
      const courseH = (H.eave - H.ridge) / GABLE_COURSES;
      [H.eave - courseH, H.eave - 2.6 * courseH, H.eave + 40, H.base - KNEE - 30].forEach((y) => {
        const half = y < H.eave ? (HOUSE_W / 2) * (1 - (H.eave - y) / (H.eave - H.ridge)) - 16 : HOUSE_W / 2 - 14;
        ctx.fillStyle = 'rgba(255,170,240,0.55)';
        roundRect(ctx, APEX_X - half, y - 7, half * 2, 14, 7);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,235,252,0.95)';
        roundRect(ctx, APEX_X - half + 6, y - 2.5, half * 2 - 12, 5, 2.5);
        ctx.fill();
      });
      ctx.restore();
    }),
  );
}

// The light the grow lights spill out of the glass onto the yard, the fence and the pavement in front.
export function growSpillTexture(scene: Phaser.Scene): string {
  const w = HOUSE_W + 300;
  const h = 300;
  return paintTexture(scene, 'farm-grow-spill', w, h, (ctx) => {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(1, h / w);
    ctx.fillStyle = radial(ctx, 0, 0, 0, w / 2, [
      [0, 'rgba(255,130,225,0.75)'],
      [0.5, 'rgba(225,90,240,0.38)'],
      [1, 'rgba(170,60,230,0)'],
    ]);
    ctx.fillRect(-w / 2, -w / 2, w, w);
    ctx.restore();
  });
}

// --- The picket fence and gate -------------------------------------------------------------

const FENCE = { top: FACE_BOTTOM - 70, bottom: FACE_BOTTOM + 4 } as const;
export const GATE = { from: FARM_GATE_X - 48, to: FARM_GATE_X + 48 } as const;

function picket(ctx: Ctx, x: number, top: number, bottom: number, lean: number, color: string, shade: string): void {
  ctx.save();
  ctx.translate(x, bottom);
  ctx.rotate(lean);
  ctx.fillStyle = hGradient(ctx, -5, 5, [
    [0, color],
    [1, shade],
  ]);
  ctx.beginPath();
  ctx.moveTo(-5, 0);
  ctx.lineTo(-5, top - bottom + 6);
  ctx.lineTo(0, top - bottom - 2);
  ctx.lineTo(5, top - bottom + 6);
  ctx.lineTo(5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,50,30,0.4)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}

// The white picket fence along the pavement, with a gap for the gate; the neglected fence leans and has gaps.
export function fenceTexture(scene: Phaser.Scene, closed: boolean): string {
  return paintTexture(scene, `farm-fence-${closed ? 'closed' : 'open'}`, PLOT_W, FENCE.bottom - FENCE.top + 20, (ctx) => {
    ctx.translate(-FARM_PLOT.left, -FENCE.top);
    const random = seeded(closed ? 5 : 7);
    const color = closed ? '#cfc8b4' : '#fbfaf2';
    const shade = closed ? '#9a927a' : '#c8c8bc';
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(FARM_PLOT.left, FENCE.bottom - 2, PLOT_W, 7);
    // Two rails behind the pickets.
    [FENCE.top + 20, FENCE.top + 50].forEach((y) => {
      ctx.fillStyle = closed ? '#a89a7a' : '#e6e2d2';
      ctx.fillRect(FARM_PLOT.left, y, PLOT_W, 6);
    });
    for (let x = FARM_PLOT.left + 6; x < FARM_PLOT.right - 4; x += 17) {
      if (x > GATE.from - 6 && x < GATE.to + 6) continue;
      if (closed && random() < 0.08) continue;
      picket(ctx, x, FENCE.top + (closed ? random() * 6 : 0), FENCE.bottom, closed ? (random() - 0.5) * 0.1 : 0, color, shade);
    }
    // Posts at the gate and at the ends, with caps.
    [FARM_PLOT.left + 4, GATE.from - 10, GATE.to + 10, FARM_PLOT.right - 8].forEach((x) => {
      ctx.fillStyle = hGradient(ctx, x - 7, x + 7, [
        [0, color],
        [1, shade],
      ]);
      roundRect(ctx, x - 7, FENCE.top - 8, 14, FENCE.bottom - FENCE.top + 8, 2);
      ctx.fill();
      ctx.fillStyle = closed ? '#a89a7a' : '#e8e4d4';
      roundRect(ctx, x - 9, FENCE.top - 12, 18, 6, 2);
      ctx.fill();
    });
    if (!closed) {
      // The gate swung open against the right post.
      for (let i = 0; i < 4; i++) picket(ctx, GATE.to + 22 + i * 6, FENCE.top + 8, FENCE.bottom - 4, 0, '#fbfaf2', '#c8c8bc');
      ctx.fillStyle = '#e6e2d2';
      ctx.fillRect(GATE.to + 14, FENCE.top + 30, 30, 5);
    }
  });
}

// The gate, shut with a chain, over the gap of the neglected fence.
export function gateTexture(scene: Phaser.Scene): string {
  const w = GATE.to - GATE.from;
  return paintTexture(scene, 'farm-gate', w, FENCE.bottom - FENCE.top + 20, (ctx) => {
    ctx.translate(-GATE.from, -FENCE.top);
    for (let x = GATE.from + 8; x < GATE.to - 4; x += 17) picket(ctx, x, FENCE.top + 4 + (x % 3), FENCE.bottom, 0, '#cfc8b4', '#9a927a');
    ctx.fillStyle = '#a89a7a';
    [FENCE.top + 20, FENCE.top + 50].forEach((y) => ctx.fillRect(GATE.from, y, w, 6));
    ctx.strokeStyle = '#3a3a40';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(GATE.from + 6, FENCE.top + 34);
    ctx.quadraticCurveTo((GATE.from + GATE.to) / 2, FENCE.top + 52, GATE.to - 6, FENCE.top + 34);
    ctx.stroke();
    ctx.fillStyle = '#c8a038';
    roundRect(ctx, (GATE.from + GATE.to) / 2 - 6, FENCE.top + 44, 12, 11, 2);
    ctx.fill();
  });
}

// --- The plot's backdrop -------------------------------------------------------------------

// The plot is a city lot: an old brick wall (the street's colours) closes it at the back, with ivy, two espaliered fruit
// trees, a water tank and compost bins; the skyline shows above the wall. In front of it the yard's grass in mown stripes
// with a path from the gate to the greenhouse door. The texture spans the plot from BACK_TOP to the pavement.
export const BACK_WALL = { top: HOUSE_TOP + 10, bottom: GRASS_TOP } as const;

function ivy(ctx: Ctx, x: number, y: number, size: number, random: () => number, light: number): void {
  for (let i = 0; i < 9; i++) {
    const lx = x + (random() - 0.5) * size * 1.5;
    const ly = y + (random() - 0.5) * size;
    const r = 7 + random() * 6;
    ctx.fillStyle = radial(ctx, lx - 2, ly - 2, 1, r * 1.3, [
      [0, css(light, 0.3)],
      [1, css(light, -0.35)],
    ]);
    ellipse(ctx, lx, ly, r, r * 0.8);
    ctx.fill();
  }
}

export function backdropTexture(scene: Phaser.Scene, street: StreetTheme): string {
  const height = FACE_BOTTOM - BACK_TOP;
  return paintTexture(scene, `farm-backdrop-${street.facadeColor.toString(16)}-${street.trim.toString(16)}`, PLOT_W, height, (ctx) => {
    ctx.translate(-FARM_PLOT.left, -BACK_TOP);
    const random = seeded(2417);
    const x0 = FARM_PLOT.left;
    const x1 = FARM_PLOT.right;
    const top = BACK_WALL.top;
    const bottom = BACK_WALL.bottom;
    // The wall: old brick in courses, in the street's facade colour, darker toward the top (the neighbours' slab shades it).
    const brick = street.facadeColor;
    ctx.fillStyle = vGradient(ctx, top, bottom, [
      [0, css(brick, -0.38)],
      [0.3, css(brick, -0.2)],
      [1, css(brick, -0.06)],
    ]);
    ctx.fillRect(x0, top, x1 - x0, bottom - top);
    const course = 14;
    for (let row = 0, y = top + 8; y < bottom - course; row++, y += course) {
      for (let x = x0 - (row % 2) * 20; x < x1; x += 40) {
        const tone = (random() - 0.5) * 0.2 + (random() < 0.06 ? -0.14 : 0);
        ctx.fillStyle = vGradient(ctx, y, y + course, [
          [0, css(brick, tone - 0.02)],
          [1, css(brick, tone - 0.22)],
        ]);
        roundRect(ctx, x + 1.2, y + 1.2, 37.6, course - 2.4, 1.5);
        ctx.fill();
        if (random() < 0.4) {
          ctx.fillStyle = 'rgba(255,235,210,0.18)';
          ctx.fillRect(x + 3, y + 1.4, 34, 1.2);
        }
      }
    }
    // Pilasters every so often, stained streaks running down, and the shadow of the neighbours' slabs at the top.
    for (let x = x0 + 40; x < x1; x += 230) {
      ctx.fillStyle = vGradient(ctx, top, bottom, [
        [0, css(brick, -0.3)],
        [1, css(brick, -0.1)],
      ]);
      ctx.fillRect(x - 14, top, 28, bottom - top);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x + 12, top, 2.5, bottom - top);
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(x - 14, top, 2, bottom - top);
    }
    for (let i = 0; i < 12; i++) {
      const sx = x0 + 20 + random() * (x1 - x0 - 40);
      ctx.fillStyle = vGradient(ctx, top, top + 120 + random() * 160, [
        [0, 'rgba(40,25,15,0.28)'],
        [1, 'rgba(40,25,15,0)'],
      ]);
      ctx.fillRect(sx, top, 5 + random() * 9, 300);
    }
    // Coping along the top.
    const trim = street.trim;
    ctx.fillStyle = vGradient(ctx, top - 10, top, [
      [0, css(trim, 0.25)],
      [1, css(trim, -0.1)],
    ]);
    ctx.fillRect(x0, top - 10, x1 - x0, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(x0, top, x1 - x0, 3);
    ctx.fillStyle = vGradient(ctx, top + 3, top + 60, [
      [0, 'rgba(10,5,0,0.45)'],
      [1, 'rgba(10,5,0,0)'],
    ]);
    ctx.fillRect(x0, top + 3, x1 - x0, 57);

    // Ivy: hanging over the coping and climbing from the foot, in patches.
    const leaf = 0x4f8a3c;
    [[x0 + 60, 150], [x0 + 300, 120], [x0 + 520, 170], [x0 + 690, 130]].forEach(([vx, len]) => {
      ctx.strokeStyle = '#3f6a2a';
      ctx.lineWidth = 2;
      for (let s = 0; s < 4; s++) {
        const sx = vx + (s - 1.5) * 16;
        ctx.beginPath();
        ctx.moveTo(sx, top);
        ctx.bezierCurveTo(sx + 6, top + len * 0.4, sx - 8, top + len * 0.7, sx + 2, top + len * (0.7 + random() * 0.4));
        ctx.stroke();
        for (let k = 0; k < 6; k++) ivy(ctx, sx + (random() - 0.5) * 10, top + 8 + (k / 6) * len, 18, random, leaf);
      }
    });
    [[x0 + 150, 190], [x0 + 420, 230], [x0 + 610, 170]].forEach(([vx, len]) => {
      ctx.strokeStyle = '#3f6a2a';
      ctx.lineWidth = 2.2;
      for (let s = 0; s < 3; s++) {
        const sx = vx + (s - 1) * 20;
        ctx.beginPath();
        ctx.moveTo(sx, bottom);
        ctx.bezierCurveTo(sx - 10, bottom - len * 0.4, sx + 10, bottom - len * 0.7, sx, bottom - len);
        ctx.stroke();
        for (let k = 0; k < 8; k++) ivy(ctx, sx + (random() - 0.5) * 12, bottom - 10 - (k / 8) * len, 20, random, leaf);
      }
    });

    // Espaliered fruit trees: a trunk with tiers of horizontal branches trained flat against the wall, with leaves and fruit.
    const espalier = (cx: number, tiers: number, width: number, fruit: string) => {
      const base = bottom - 6;
      const heightPer = 52;
      ctx.strokeStyle = '#5a3c22';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, base);
      ctx.lineTo(cx, base - tiers * heightPer);
      ctx.stroke();
      for (let t = 1; t <= tiers; t++) {
        const y = base - t * heightPer + 10;
        const half = width * (0.45 + 0.55 * (t / tiers));
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(cx - half, y - 6);
        ctx.quadraticCurveTo(cx - half * 0.5, y + 6, cx, y);
        ctx.quadraticCurveTo(cx + half * 0.5, y + 6, cx + half, y - 6);
        ctx.stroke();
        for (let k = 0; k < 14; k++) {
          const lx = cx + (random() - 0.5) * half * 2;
          const ly = y - 6 + Math.abs(lx - cx) * 0.02 + (random() - 0.5) * 12;
          ctx.fillStyle = random() < 0.5 ? '#78c05a' : '#4f9a3c';
          ellipse(ctx, lx, ly, 6.5, 3.6);
          ctx.fill();
        }
        for (let k = 0; k < 3; k++) {
          const fx = cx + (random() - 0.5) * half * 1.7;
          const fy = y + 4 + random() * 8;
          ctx.fillStyle = radial(ctx, fx - 2, fy - 2, 1, 8, [
            [0, 'rgba(255,255,255,0.6)'],
            [0.3, fruit],
            [1, 'rgba(70,20,10,0.5)'],
          ]);
          ellipse(ctx, fx, fy, 6, 6.4);
          ctx.fill();
        }
      }
    };
    espalier(x0 + 85, 6, 62, '#e0583c');
    espalier(x1 - 88, 6, 62, '#c8d84a');

    // A galvanised water tank on a trestle, fed by a downpipe, and a row of timber compost bins.
    const tx = x1 - 36;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ellipse(ctx, tx, bottom + 4, 40, 7);
    ctx.fill();
    ctx.strokeStyle = '#5a4a38';
    ctx.lineWidth = 5;
    [tx - 28, tx + 28].forEach((lx) => {
      ctx.beginPath();
      ctx.moveTo(lx, bottom + 2);
      ctx.lineTo(lx, bottom - 66);
      ctx.stroke();
    });
    ctx.fillStyle = hGradient(ctx, tx - 38, tx + 38, [
      [0, '#9aa8ae'],
      [0.35, '#dbe4e8'],
      [1, '#6f7e86'],
    ]);
    roundRect(ctx, tx - 38, bottom - 138, 76, 74, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,56,0.5)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    [bottom - 120, bottom - 100, bottom - 80].forEach((y) => {
      ctx.beginPath();
      ctx.moveTo(tx - 37, y);
      ctx.lineTo(tx + 37, y);
      ctx.stroke();
    });
    ctx.fillStyle = '#4a86a8';
    ellipse(ctx, tx, bottom - 138, 28, 5);
    ctx.fill();
    [0, 1].forEach((i) => {
      const cx = x1 - 150 + i * 0;
      void cx;
    });
    // Compost bins at the foot of the wall, left of the tank.
    [0, 1, 2].forEach((i) => {
      const bx = x1 - 190 + i * 40;
      const by = bottom + 18;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(bx - 2, by - 2, 38, 6);
      for (let p = 0; p < 4; p++) {
        ctx.fillStyle = vGradient(ctx, by - 40 + p * 10, by - 31 + p * 10, [
          [0, '#c8a070'],
          [1, '#8a6238'],
        ]);
        ctx.fillRect(bx, by - 40 + p * 10, 36, 9);
      }
      ctx.fillStyle = '#4a3a22';
      ctx.fillRect(bx - 2, by - 44, 5, 46);
      ctx.fillRect(bx + 33, by - 44, 5, 46);
      ctx.fillStyle = i === 1 ? '#6a4a22' : '#5a3a1c';
      ellipse(ctx, bx + 18, by - 41, 17, 4);
      ctx.fill();
    });
    // The ground's edge: a darker border bed along the foot of the wall.
    ctx.fillStyle = vGradient(ctx, bottom, bottom + 36, [
      [0, 'rgba(30,18,8,0.55)'],
      [1, 'rgba(30,18,8,0)'],
    ]);
    ctx.fillRect(x0, bottom, x1 - x0, 36);

    // The yard: grass in mown stripes from the foot of the wall to the pavement.
    ctx.fillStyle = vGradient(ctx, GRASS_TOP, FACE_BOTTOM, [
      [0, '#86bc54'],
      [1, '#6aa244'],
    ]);
    ctx.fillRect(x0, GRASS_TOP, x1 - x0, FACE_BOTTOM - GRASS_TOP);
    ctx.fillStyle = vGradient(ctx, GRASS_TOP, GRASS_TOP + 50, [
      [0, 'rgba(20,40,10,0.45)'],
      [1, 'rgba(20,40,10,0)'],
    ]);
    ctx.fillRect(x0, GRASS_TOP, x1 - x0, 50);
    const stripes = 10;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,200,0.07)' : 'rgba(20,60,10,0.07)';
      const ya = GRASS_TOP + i * ((FACE_BOTTOM - GRASS_TOP) / stripes);
      ctx.fillRect(x0, ya, x1 - x0, (FACE_BOTTOM - GRASS_TOP) / stripes);
    }
    for (let i = 0; i < 1600; i++) {
      ctx.strokeStyle = random() < 0.5 ? '#9ed26a' : '#4f8a34';
      ctx.lineWidth = 1.2;
      const gx = x0 + random() * (x1 - x0);
      const gy = GRASS_TOP + random() * (FACE_BOTTOM - GRASS_TOP);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + (random() - 0.5) * 3, gy - 3 - random() * 4);
      ctx.stroke();
    }
    // The path: a gravel strip from the gate to the greenhouse door.
    ctx.fillStyle = vGradient(ctx, H.base, FACE_BOTTOM, [
      [0, '#b8a888'],
      [1, '#cdbf9c'],
    ]);
    ctx.beginPath();
    ctx.moveTo(FARM_DOOR_X - 32, H.base);
    ctx.lineTo(FARM_DOOR_X + 32, H.base);
    ctx.lineTo(FARM_GATE_X + 56, FACE_BOTTOM);
    ctx.lineTo(FARM_GATE_X - 56, FACE_BOTTOM);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 380; i++) {
      const t = random();
      const y = H.base + t * (FACE_BOTTOM - H.base);
      const half = 32 + t * 24;
      const cx = FARM_DOOR_X + (FARM_GATE_X - FARM_DOOR_X) * t;
      ctx.fillStyle = random() < 0.5 ? 'rgba(255,250,235,0.35)' : 'rgba(70,60,45,0.3)';
      ellipse(ctx, cx + (random() - 0.5) * 2 * half, y, 1.5 + random() * 2, 1 + random());
      ctx.fill();
    }
    // The left edge sits in the hub's shadow.
    ctx.fillStyle = hGradient(ctx, x0, x0 + 40, [
      [0, 'rgba(20,30,15,0.3)'],
      [1, 'rgba(20,30,15,0)'],
    ]);
    ctx.fillRect(x0, top, 40, FACE_BOTTOM - top);
    // Daisies in the grass.
    for (let i = 0; i < 46; i++) {
      const dx = x0 + 10 + random() * (x1 - x0 - 20);
      const dy = GRASS_TOP + 40 + random() * (FACE_BOTTOM - GRASS_TOP - 70);
      if (dx > H.left - 10 && dx < H.right + 10 && dy < H.base + 20) continue;
      ctx.fillStyle = '#ffffff';
      ellipse(ctx, dx, dy, 2.6, 1.8);
      ctx.fill();
      ctx.fillStyle = '#f7d83a';
      ellipse(ctx, dx, dy, 0.9, 0.7);
      ctx.fill();
    }
  });
}

// A produce bubble above the farmhand's cart or a poked farmer: a basket of vegetables on cream.
export function basketBubbleTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'farm-basket-bubble', 78, 90, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ellipse(ctx, 40, 82, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#fff8e8';
    ctx.strokeStyle = '#7a5a30';
    ctx.lineWidth = 3;
    roundRect(ctx, 6, 4, 66, 64, 16);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(32, 66);
    ctx.lineTo(40, 82);
    ctx.lineTo(48, 66);
    ctx.fillStyle = '#fff8e8';
    ctx.fill();
    ctx.strokeStyle = '#7a5a30';
    ctx.stroke();
    // A tomato, a carrot and leaves.
    fruit(ctx, 28, 40, 11, '#e0392b');
    ctx.fillStyle = '#ec8a2a';
    ctx.beginPath();
    ctx.moveTo(44, 24);
    ctx.lineTo(58, 22);
    ctx.lineTo(48, 52);
    ctx.closePath();
    ctx.fill();
    leaf(ctx, 52, 24, 14, -0.3, 3.6, '#82c85a', '#3f8a34');
    leaf(ctx, 28, 30, 12, 0.3, 4, '#82c85a', '#3f8a34');
  });
}

// A watering can (for the farmer's hands, pouring): origin at the grip.
export function wateringCanTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'farm-watering-can', 60, 40, (ctx) => {
    ctx.fillStyle = vGradient(ctx, 10, 34, [
      [0, '#7ab8d8'],
      [1, '#3a7aa0'],
    ]);
    roundRect(ctx, 14, 12, 28, 22, 4);
    ctx.fill();
    ctx.strokeStyle = '#2a5a78';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = '#3a7aa0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(42, 22);
    ctx.lineTo(56, 6);
    ctx.stroke();
    ctx.fillStyle = '#2a5a78';
    ctx.beginPath();
    ctx.moveTo(52, 2);
    ctx.lineTo(60, 8);
    ctx.lineTo(56, 12);
    ctx.lineTo(50, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2a5a78';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(22, 12, 8, Math.PI, Math.PI * 2);
    ctx.stroke();
  });
}

// --- Across the street from the farm -------------------------------------------------------

// The parking lot ends at the first block of the street (see LOT_RANGE). Under the farm the far side of the road is a
// quiet green strip instead: far pavement paving, a low box hedge, a lawn with a few trees and a bench, no slots.
export function addFarmFrontage(scene: Phaser.Scene, street: StreetTheme): Phaser.GameObjects.Image[] {
  const from = LOT_RANGE.right;
  const to = PAINTED.right;
  const height = WALL_TOP + 24 - LOT.top;
  const paveBottom = LOT.top + 150;
  const images = addWideArt(scene, 'farm-front', from, to, LOT.top, height, (ctx) => {
    ctx.translate(0, -LOT.top);
    const random = seeded(77);
    // Paving: warm slabs in a running bond, a concrete edge along the far pavement.
    ctx.fillStyle = vGradient(ctx, LOT.top, paveBottom, [
      [0, '#cfc7b6'],
      [1, '#bdb39c'],
    ]);
    ctx.fillRect(from, LOT.top, to - from, paveBottom - LOT.top);
    ctx.strokeStyle = 'rgba(80,70,50,0.28)';
    ctx.lineWidth = 1.4;
    for (let row = 0, y = LOT.top + 14; y < paveBottom; row++, y += 30) {
      ctx.beginPath();
      ctx.moveTo(from, y);
      ctx.lineTo(to, y);
      ctx.stroke();
      for (let x = from + (row % 2) * 40; x < to; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 30);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(60,50,30,0.14)';
      ctx.fillRect(from + random() * (to - from), LOT.top + random() * (paveBottom - LOT.top), 2.2, 1.4);
    }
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
    // The lot's asphalt ends in a kerb stone line.
    ctx.fillStyle = vGradient(ctx, LOT.top, paveBottom, [
      [0, '#9a958a'],
      [1, '#7a766c'],
    ]);
    ctx.fillRect(from, LOT.top, 6, paveBottom - LOT.top);
    // The lawn: mown stripes, daisies, a soft edge against the paving.
    ctx.fillStyle = vGradient(ctx, paveBottom, WALL_TOP + 24, [
      [0, '#7fb552'],
      [1, '#5f9a3e'],
    ]);
    ctx.beginPath();
    ctx.moveTo(from, paveBottom);
    for (let x = from; x <= to; x += 12) ctx.lineTo(x, paveBottom + Math.sin(x * 0.03) * 4);
    ctx.lineTo(to, WALL_TOP + 24);
    ctx.lineTo(from, WALL_TOP + 24);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,200,0.07)' : 'rgba(20,60,10,0.07)';
      ctx.fillRect(from, paveBottom + i * 36, to - from, 36);
    }
    for (let i = 0; i < 700; i++) {
      ctx.strokeStyle = random() < 0.5 ? '#9ed26a' : '#4f8a34';
      ctx.lineWidth = 1.2;
      const gx = from + random() * (to - from);
      const gy = paveBottom + 8 + random() * (WALL_TOP - paveBottom);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + (random() - 0.5) * 3, gy - 3 - random() * 4);
      ctx.stroke();
    }
    for (let i = 0; i < 30; i++) {
      const dx = from + 20 + random() * (to - from - 40);
      const dy = paveBottom + 24 + random() * (WALL_TOP - paveBottom - 40);
      ctx.fillStyle = '#ffffff';
      ellipse(ctx, dx, dy, 2.6, 1.8);
      ctx.fill();
      ctx.fillStyle = '#f7d83a';
      ellipse(ctx, dx, dy, 0.9, 0.7);
      ctx.fill();
    }
    // A low box hedge along the paving, with gaps for the paths.
    const leaf = street.tree.leaf;
    for (let x = from + 30; x < to; x += 22) {
      if (Math.abs(((x - from) % 360) - 180) < 40) continue;
      const y = paveBottom + 2;
      ctx.fillStyle = 'rgba(20,50,10,0.3)';
      ellipse(ctx, x, y + 14, 15, 4);
      ctx.fill();
      ctx.fillStyle = radial(ctx, x - 4, y - 2, 1, 18, [
        [0, css(leaf, 0.3)],
        [1, css(leaf, -0.4)],
      ]);
      roundRect(ctx, x - 12, y - 10, 24, 22, 9);
      ctx.fill();
    }
    // A bench on the paving, facing the road.
    const bx = from + 330;
    const by = LOT.top + 112;
    floorShadow(ctx, bx, by + 4, 56, 8, 0.4);
    ctx.fillStyle = '#4a3a2a';
    [-44, 40].forEach((dx) => ctx.fillRect(bx + dx, by - 22, 5, 26));
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = vGradient(ctx, by - 56 + i * 9, by - 49 + i * 9, [
        [0, '#d9a066'],
        [1, '#9a6a36'],
      ]);
      roundRect(ctx, bx - 50, by - 56 + i * 9, 100, 7, 2);
      ctx.fill();
    }
    ctx.fillStyle = vGradient(ctx, by - 24, by - 14, [
      [0, '#e0b27a'],
      [1, '#9a6a36'],
    ]);
    roundRect(ctx, bx - 52, by - 24, 104, 10, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(bx - 50, by - 24, 100, 1.4);
  });
  images.forEach((image) => image.setDepth(-994.5));
  // A few trees on the lawn.
  const tree = streetTreeTexture(scene, street);
  [from + 150, from + 620, from + 880].forEach((x, i) => {
    const y = paveBottom + 130 + (i % 2) * 14;
    addArt(scene, x, y, tree, 150, 345).setScale((0.55 + (i % 3) * 0.04) / ART_RES).setFlipX(i % 2 === 1).setDepth(y);
  });
  return images;
}

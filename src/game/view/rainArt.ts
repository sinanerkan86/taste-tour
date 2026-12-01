import type Phaser from 'phaser';
import { css, ellipse, hGradient, paintTexture, radial, vGradient } from './paint';

// Art of the rain shower event (see Rain.ts): umbrellas, rain streaks, splash rings, puddles, the wet sheen on the road,
// the water drop over a soaked passer-by and the rainbow.

export const UMBRELLA_COLORS = [0xe0483a, 0x2f88a8, 0xf5a623, 0x5fae4a, 0x9466c0, 0xec7aa6, 0x3a3f5a];
export const UMBRELLA_SIZE = { w: 110, h: 130 } as const;
// Where the handle's end is in the texture (the hand holds it there).
export const UMBRELLA_HAND = { x: 55, y: 126 } as const;

// An open umbrella seen from the side: a scalloped dome over a thin pole with a J hook (origin: the hook's end).
export function umbrellaTexture(scene: Phaser.Scene, color: number): string {
  return paintTexture(scene, `rain-umbrella-${color.toString(16)}`, UMBRELLA_SIZE.w, UMBRELLA_SIZE.h, (ctx) => {
    const cx = 55;
    const rim = 62;
    const top = 22;
    const rx = 50;
    // Pole and hook.
    ctx.strokeStyle = '#3a3a44';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, rim - 2);
    ctx.lineTo(cx, 118);
    ctx.quadraticCurveTo(cx, 128, cx + 7, 126);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 1, rim);
    ctx.lineTo(cx - 1, 116);
    ctx.stroke();
    // Dome with a scalloped edge.
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(cx - rx, rim);
      ctx.bezierCurveTo(cx - rx, top + 8, cx - rx * 0.45, top, cx, top);
      ctx.bezierCurveTo(cx + rx * 0.45, top, cx + rx, top + 8, cx + rx, rim);
      const n = 6;
      const step = (rx * 2) / n;
      for (let k = n - 1; k >= 0; k--) ctx.quadraticCurveTo(cx - rx + step * (k + 0.5), rim + 9, cx - rx + step * k, rim);
      ctx.closePath();
    };
    path();
    ctx.fillStyle = hGradient(ctx, cx - rx, cx + rx, [[0, css(color, -0.25)], [0.3, css(color, 0.2)], [0.62, css(color, 0)], [1, css(color, -0.4)]]);
    ctx.fill();
    ctx.save();
    path();
    ctx.clip();
    ctx.fillStyle = vGradient(ctx, top, rim + 8, [[0, 'rgba(255,255,255,0.3)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.25)']]);
    ctx.fillRect(0, top, UMBRELLA_SIZE.w, rim + 10 - top);
    // Seams from the tip to the scallops.
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1;
    for (let k = 1; k < 6; k++) {
      ctx.beginPath();
      ctx.moveTo(cx, top);
      ctx.quadraticCurveTo(cx + (k - 3) * 14, (top + rim) / 2, cx - rx + k * ((rx * 2) / 6), rim + 6);
      ctx.stroke();
    }
    ctx.restore();
    path();
    ctx.strokeStyle = css(color, -0.6, 0.9);
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#3a3a44';
    ctx.fillRect(cx - 1.5, top - 6, 3, 8);
  });
}

// One falling streak of rain: a thin line that is brightest at its lower end (origin: the middle).
export const STREAK_SIZE = { w: 6, h: 56 } as const;
export function streakTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'rain-streak', STREAK_SIZE.w, STREAK_SIZE.h, (ctx) => {
    ctx.fillStyle = vGradient(ctx, 0, STREAK_SIZE.h, [[0, 'rgba(225,238,255,0)'], [0.7, 'rgba(225,238,255,0.55)'], [1, 'rgba(255,255,255,0.9)']]);
    ctx.fillRect(2, 0, 2, STREAK_SIZE.h);
  });
}

// A ring of a splash or a ripple on the ground (origin: the middle).
export const RIPPLE_SIZE = { w: 56, h: 22 } as const;
export function rippleTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'rain-ripple', RIPPLE_SIZE.w, RIPPLE_SIZE.h, (ctx) => {
    ctx.strokeStyle = 'rgba(235,245,255,0.9)';
    ctx.lineWidth = 1.6;
    ellipse(ctx, 28, 11, 26, 9);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(235,245,255,0.35)';
    ctx.lineWidth = 1;
    ellipse(ctx, 28, 11, 18, 6);
    ctx.stroke();
  });
}

// A puddle that mirrors the sky (origin: the middle).
export const PUDDLE_SIZE = { w: 140, h: 40 } as const;
export function puddleTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'rain-puddle', PUDDLE_SIZE.w, PUDDLE_SIZE.h, (ctx) => {
    ctx.fillStyle = radial(ctx, 70, 20, 0, 70, [[0, 'rgba(190,210,235,0.75)'], [0.7, 'rgba(120,145,180,0.6)'], [1, 'rgba(70,90,120,0)']]);
    ctx.save();
    ctx.translate(70, 20);
    ctx.scale(1, 0.3);
    ctx.beginPath();
    ctx.arc(0, 0, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ellipse(ctx, 56, 15, 26, 3);
    ctx.fill();
  });
}

// The wet sheen on the road: long soft streaks of light, stretched across the road's width.
export const SHEEN_SIZE = { w: 640, h: 290 } as const;
export function sheenTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'rain-sheen', SHEEN_SIZE.w, SHEEN_SIZE.h, (ctx) => {
    ctx.fillStyle = vGradient(ctx, 0, SHEEN_SIZE.h, [[0, 'rgba(180,200,230,0.1)'], [0.5, 'rgba(180,200,230,0.2)'], [1, 'rgba(180,200,230,0.1)']]);
    ctx.fillRect(0, 0, SHEEN_SIZE.w, SHEEN_SIZE.h);
    let s = 7;
    const random = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 46; i++) {
      const x = random() * SHEEN_SIZE.w;
      const y = random() * SHEEN_SIZE.h;
      const w = 30 + random() * 110;
      ctx.fillStyle = hGradient(ctx, x, x + w, [[0, 'rgba(235,245,255,0)'], [0.5, `rgba(235,245,255,${0.15 + random() * 0.3})`], [1, 'rgba(235,245,255,0)']]);
      ctx.fillRect(x, y, w, 1.5 + random() * 2.5);
    }
  });
}

// The water drop in a bubble over a soaked passer-by (origin: the bubble's tip).
export function dropBubbleTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'rain-drop-bubble', 70, 84, (ctx) => {
    ctx.fillStyle = 'rgba(40,20,10,0.3)';
    ellipse(ctx, 37, 36, 28, 28);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 6, 62, [[0, '#fffdf4'], [1, '#d8ecfa']]);
    ellipse(ctx, 35, 34, 28, 28);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(28, 58);
    ctx.lineTo(35, 72);
    ctx.lineTo(42, 58);
    ctx.fill();
    ctx.strokeStyle = '#2f88a8';
    ctx.lineWidth = 3;
    ellipse(ctx, 35, 34, 28, 28);
    ctx.stroke();
    // The drop.
    ctx.fillStyle = vGradient(ctx, 14, 50, [[0, '#7fc8ee'], [1, '#2f88a8']]);
    ctx.beginPath();
    ctx.moveTo(35, 13);
    ctx.bezierCurveTo(37, 24, 48, 28, 48, 38);
    ctx.bezierCurveTo(48, 46, 42, 51, 35, 51);
    ctx.bezierCurveTo(28, 51, 22, 46, 22, 38);
    ctx.bezierCurveTo(22, 28, 33, 24, 35, 13);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ellipse(ctx, 30, 36, 3, 6);
    ctx.fill();
  });
}

export const RAINBOW = { w: 1200, h: 620, cx: 600, cy: 600, outer: 560 } as const;
const BANDS = ['#e5483a', '#f59a2c', '#f6d93a', '#5fbf4a', '#3aa7d8', '#4a63c8', '#8a4fb8'];

// A faint rainbow arc (origin: the middle of the arc's base).
export function rainbowTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'rain-rainbow', RAINBOW.w, RAINBOW.h, (ctx) => {
    const width = 17;
    BANDS.forEach((color, i) => {
      const r = RAINBOW.outer - i * width;
      ctx.strokeStyle = color;
      ctx.lineWidth = width + 1;
      ctx.beginPath();
      ctx.arc(RAINBOW.cx, RAINBOW.cy, r - width / 2, Math.PI, 0);
      ctx.stroke();
    });
    // Soft glow inside and a fade toward the ends.
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = vGradient(ctx, 0, RAINBOW.h, [[0, 'rgba(0,0,0,1)'], [0.55, 'rgba(0,0,0,0.9)'], [0.95, 'rgba(0,0,0,0)']]);
    ctx.fillRect(0, 0, RAINBOW.w, RAINBOW.h);
    ctx.globalCompositeOperation = 'source-over';
  });
}


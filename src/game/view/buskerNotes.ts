import type Phaser from 'phaser';
import { css, ellipse, hGradient, paintTexture, radial, roundRect, vGradient } from './paint';

// The street musician's open case, the glossy musical notes and the small glints (see Busker.ts).

export const CASE_SIZE = { w: 110, h: 50 } as const;

// An open instrument case on the ground, lined with velvet and a few coins in it (origin: the middle of its base edge).
export function caseTexture(scene: Phaser.Scene, lining: number): string {
  return paintTexture(scene, `busker-case-${lining.toString(16)}`, CASE_SIZE.w, CASE_SIZE.h, (ctx) => {
    const cx = CASE_SIZE.w / 2;
    ctx.fillStyle = 'rgba(30,15,5,0.3)';
    ellipse(ctx, cx + 3, 40, 50, 8);
    ctx.fill();
    // Back lid (open), the inside, then the front wall.
    ctx.fillStyle = vGradient(ctx, 2, 22, [[0, '#4a3a30'], [1, '#2a201a']]);
    ctx.beginPath();
    ctx.moveTo(14, 24);
    ctx.lineTo(22, 4);
    ctx.lineTo(CASE_SIZE.w - 22, 4);
    ctx.lineTo(CASE_SIZE.w - 14, 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,5,0.8)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = vGradient(ctx, 22, 36, [[0, css(lining, -0.2)], [1, css(lining, 0.25)]]);
    ctx.beginPath();
    ctx.moveTo(8, 36);
    ctx.lineTo(14, 22);
    ctx.lineTo(CASE_SIZE.w - 14, 22);
    ctx.lineTo(CASE_SIZE.w - 8, 36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = vGradient(ctx, 33, 42, [[0, '#4a3a30'], [1, '#1e1610']]);
    roundRect(ctx, 6, 33, CASE_SIZE.w - 12, 9, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c9a23a';
    ctx.fillRect(cx - 4, 36, 8, 3);
    [[40, 30], [52, 27], [68, 30], [78, 27]].forEach(([x, y]) => {
      ctx.fillStyle = '#e8b53a';
      ellipse(ctx, x, y, 3.6, 1.8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ellipse(ctx, x - 1, y - 0.6, 1.2, 0.6);
      ctx.fill();
    });
  });
}

export const NOTE_SIZE = { w: 72, h: 92 } as const;
export type NoteShape = 'eighth' | 'beamed' | 'quarter';
export const NOTE_SHAPES: NoteShape[] = ['eighth', 'beamed', 'quarter'];

// A glossy musical note with a soft glow in the city's colour (origin: the middle).
export function noteTexture(scene: Phaser.Scene, color: number, shape: NoteShape): string {
  return paintTexture(scene, `busker-note-${color.toString(16)}-${shape}`, NOTE_SIZE.w, NOTE_SIZE.h, (ctx) => {
    const cx = NOTE_SIZE.w / 2;
    const cy = NOTE_SIZE.h / 2;
    ctx.fillStyle = radial(ctx, cx, cy, 0, 38, [[0, css(color, 0.3, 0.5)], [0.6, css(color, 0, 0.18)], [1, css(color, 0, 0)]]);
    ctx.fillRect(0, 0, NOTE_SIZE.w, NOTE_SIZE.h);
    const head = (x: number, y: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.4);
      ctx.fillStyle = radial(ctx, 0, 0, 0, 12, [[0, css(color, 0.55)], [0.5, css(color, 0)], [1, css(color, -0.45)]], -3, -3);
      ellipse(ctx, 0, 0, 10.5, 7.5);
      ctx.fill();
      ctx.strokeStyle = css(color, -0.6, 0.9);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ellipse(ctx, -3.5, -2.5, 3, 1.6);
      ctx.fill();
      ctx.restore();
    };
    const stem = (x: number, top: number, bottom: number) => {
      ctx.fillStyle = hGradient(ctx, x - 2, x + 2, [[0, css(color, 0.3)], [1, css(color, -0.45)]]);
      ctx.fillRect(x - 2, top, 4, bottom - top);
      ctx.strokeStyle = css(color, -0.6, 0.9);
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 2, top, 4, bottom - top);
    };
    if (shape === 'beamed') {
      head(cx - 14, cy + 22);
      head(cx + 14, cy + 16);
      stem(cx - 6, cy - 22, cy + 22);
      stem(cx + 22, cy - 28, cy + 16);
      ctx.fillStyle = vGradient(ctx, cy - 30, cy - 12, [[0, css(color, 0.35)], [1, css(color, -0.4)]]);
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 24);
      ctx.lineTo(cx + 24, cy - 30);
      ctx.lineTo(cx + 24, cy - 18);
      ctx.lineTo(cx - 8, cy - 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = css(color, -0.6, 0.9);
      ctx.lineWidth = 1;
      ctx.stroke();
      return;
    }
    head(cx - 6, cy + 24);
    stem(cx + 3, cy - 30, cy + 24);
    if (shape === 'eighth') {
      ctx.fillStyle = vGradient(ctx, cy - 32, cy - 2, [[0, css(color, 0.35)], [1, css(color, -0.4)]]);
      ctx.beginPath();
      ctx.moveTo(cx + 5, cy - 30);
      ctx.bezierCurveTo(cx + 8, cy - 14, cx + 26, cy - 14, cx + 22, cy + 2);
      ctx.bezierCurveTo(cx + 22, cy - 8, cx + 12, cy - 12, cx + 5, cy - 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = css(color, -0.6, 0.9);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  });
}

// A small sparkle of a coin glint over the case (origin: the middle).
export function glintTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'busker-glint', 40, 40, (ctx) => {
    ctx.translate(20, 20);
    ctx.fillStyle = radial(ctx, 0, 0, 0, 14, [[0, 'rgba(255,248,210,0.95)'], [1, 'rgba(255,220,120,0)']]);
    ctx.fillRect(-20, -20, 40, 40);
    ctx.fillStyle = '#fffbe6';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(1.5, -1.5, 18, 0);
    ctx.quadraticCurveTo(1.5, 1.5, 0, 18);
    ctx.quadraticCurveTo(-1.5, 1.5, -18, 0);
    ctx.quadraticCurveTo(-1.5, -1.5, 0, -18);
    ctx.fill();
  });
}

// A round bubble with a note for the screen edge (origin: the middle).
export function noteBubbleTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'busker-note-bubble', 110, 110, (ctx) => {
    ctx.fillStyle = 'rgba(40,20,10,0.35)';
    ellipse(ctx, 57, 60, 44, 44);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 8, 100, [[0, '#fff8e8'], [1, '#ffdca0']]);
    ellipse(ctx, 55, 55, 44, 44);
    ctx.fill();
    ctx.strokeStyle = '#d8342a';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.fillStyle = '#d8342a';
    ctx.save();
    ctx.translate(52, 66);
    ctx.rotate(-0.4);
    ellipse(ctx, 0, 0, 11, 8);
    ctx.fill();
    ctx.restore();
    ctx.fillRect(59, 28, 4.5, 38);
    ctx.beginPath();
    ctx.moveTo(62, 28);
    ctx.bezierCurveTo(66, 42, 82, 42, 78, 58);
    ctx.bezierCurveTo(78, 48, 70, 46, 62, 40);
    ctx.closePath();
    ctx.fill();
  });
}

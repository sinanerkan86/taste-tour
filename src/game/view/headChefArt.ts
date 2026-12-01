import { ellipse, hGradient, paintTexture, radial, roundRect, vGradient } from './paint';
import type Phaser from 'phaser';

// Art of the chef on duty (see HeadChef.ts): the glowing cloche plate for the signature dish, a soft glow behind it, and a
// name tag. Everything is painted in world units.

// The cloche's silver dome, painted on its own so it can lift off the plate. Origin: the bottom centre (34, 44).
export function clocheDomeTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'duty-cloche-dome', 68, 48, (ctx) => {
    ctx.translate(34, 44);
    // Soft shadow under the dome's rim.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ellipse(ctx, 2, 0, 31, 5);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -30, 30, [
      [0, '#9aa1a8'],
      [0.28, '#f4f7fa'],
      [0.55, '#cfd6dc'],
      [1, '#7f878f'],
    ]);
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.bezierCurveTo(-30, -28, -16, -36, 0, -36);
    ctx.bezierCurveTo(16, -36, 30, -28, 30, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,46,52,0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // A bright streak and a gold handle knob.
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(-13, -17, 4, 11, 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = radial(ctx, -1, -42, 0, 7, [[0, '#fff1b0'], [1, '#c8921c']], -2, -44);
    ctx.beginPath();
    ctx.arc(0, -40, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,56,0,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // The rim.
    ctx.fillStyle = vGradient(ctx, -3, 4, [[0, '#e9eef2'], [1, '#8d959c']]);
    roundRect(ctx, -32, -2, 64, 6, 3);
    ctx.fill();
  });
}

// The platter under the dome: a silver tray with a golden rim seen from the front. Origin: its top centre (38, 2).
export function clochePlateTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'duty-cloche-plate', 76, 16, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(ctx, 40, 11, 34, 4);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 2, 12, [[0, '#f6f8fa'], [1, '#98a0a8']]);
    roundRect(ctx, 3, 2, 70, 9, 4.5);
    ctx.fill();
    ctx.strokeStyle = '#d9a52b';
    ctx.lineWidth = 1.8;
    roundRect(ctx, 3, 2, 70, 9, 4.5);
    ctx.stroke();
  });
}

// A warm glow behind the plate. Origin: the middle (70, 70).
export function dutyGlowTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'duty-glow', 140, 140, (ctx) => {
    ctx.fillStyle = radial(ctx, 70, 70, 0, 70, [[0, 'rgba(255,230,140,0.85)'], [0.5, 'rgba(255,205,90,0.32)'], [1, 'rgba(255,190,80,0)']]);
    ctx.fillRect(0, 0, 140, 140);
  });
}

// A four-pointed star for the sparkles around the plate. Origin: the middle (10, 10).
export function dutyStarTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'duty-star', 20, 20, (ctx) => {
    ctx.translate(10, 10);
    ctx.fillStyle = radial(ctx, 0, 0, 0, 10, [[0, '#ffffff'], [0.5, '#ffe796'], [1, 'rgba(255,214,100,0.9)']]);
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(1.5, -1.5, 10, 0);
    ctx.quadraticCurveTo(1.5, 1.5, 0, 10);
    ctx.quadraticCurveTo(-1.5, 1.5, -10, 0);
    ctx.quadraticCurveTo(-1.5, -1.5, 0, -10);
    ctx.closePath();
    ctx.fill();
  });
}

// A tasting spoon held along the forearm: a wooden handle and a steel bowl. Origin: the handle's end (5, 3).
export function spoonTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'duty-spoon', 10, 36, (ctx) => {
    ctx.fillStyle = vGradient(ctx, 2, 24, [[0, '#c9955a'], [1, '#8a5a2a']]);
    roundRect(ctx, 3.4, 2, 3.2, 22, 1.5);
    ctx.fill();
    ctx.fillStyle = radial(ctx, 4, 28, 0, 7, [[0, '#ffffff'], [1, '#8e969e']], 3, 26);
    ellipse(ctx, 5, 28.5, 4.6, 6.4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,46,52,0.5)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  });
}

// A small rounded name tag with a pointer, painted without text (the name is a text object on top). Origin: the tip (width/2, height).
export function nameTagTexture(scene: Phaser.Scene, width: number): string {
  const height = 52;
  return paintTexture(scene, `duty-tag-${width}`, width, height, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    roundRect(ctx, 3, 5, width - 6, 38, 16);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 2, 40, [[0, '#fffaf0'], [1, '#f6e2b4']]);
    roundRect(ctx, 2, 2, width - 4, 38, 16);
    ctx.fill();
    ctx.strokeStyle = '#d9a52b';
    ctx.lineWidth = 2.5;
    roundRect(ctx, 2, 2, width - 4, 38, 16);
    ctx.stroke();
    ctx.fillStyle = '#f6e2b4';
    ctx.beginPath();
    ctx.moveTo(width / 2 - 8, 39);
    ctx.lineTo(width / 2, height - 3);
    ctx.lineTo(width / 2 + 8, 39);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d9a52b';
    ctx.beginPath();
    ctx.moveTo(width / 2 - 8, 39);
    ctx.lineTo(width / 2, height - 3);
    ctx.lineTo(width / 2 + 8, 39);
    ctx.stroke();
    ctx.fillStyle = '#f6e2b4';
    ctx.fillRect(width / 2 - 7, 37, 14, 4);
  });
}

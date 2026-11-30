import Phaser from 'phaser';
import { type Ctx, css, ellipse, floorShadow, hGradient, paintTexture, radial, roundRect, vGradient } from './paint';

// The hub's delivery scooters, painted in side view facing right (flip for the other way). The origin
// of every texture is the ground between the wheels. Light comes from the upper left: lit tops, shaded
// undersides, a rim light on the shell and a soft contact shadow.

export const SCOOTER = { width: 190, height: 190, ox: 100, oy: 168, wheelRadius: 17, wheelBase: 80 } as const;

const SHELLS = [0xf7f0e0, 0xc0392b, 0x2a9d8f] as const;
export type ScooterShell = 0 | 1 | 2;
export const SCOOTER_SHELLS = SHELLS.length;

// The brand colours: a red top case with a cream band, a teal courier jacket.
const CASE = 0xc0392b;
const JACKET = 0x2a9d8f;

// Frame, seat, top case and the rider (when `rider` is set). The wheels are separate images so they can spin.
export function scooterTexture(scene: Phaser.Scene, rider: boolean, shell: ScooterShell): string {
  return paintTexture(scene, `scooter-${rider ? 'rider' : 'parked'}-${shell}`, SCOOTER.width, SCOOTER.height, (ctx) => {
    ctx.translate(SCOOTER.ox, SCOOTER.oy);
    paintScooter(ctx, rider, SHELLS[shell]);
  });
}

export function scooterWheelTexture(scene: Phaser.Scene): string {
  const size = SCOOTER.wheelRadius * 2 + 4;
  return paintTexture(scene, 'scooter-wheel', size, size, (ctx) => {
    ctx.translate(size / 2, size / 2);
    const r = SCOOTER.wheelRadius;
    ctx.fillStyle = radial(ctx, 0, 0, r * 0.4, r, [
      [0, '#4a4f55'],
      [0.85, '#1b1d20'],
      [1, '#0d0e10'],
    ]);
    ellipse(ctx, 0, 0, r, r);
    ctx.fill();
    // Tread blocks.
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    for (let a = 0; a < 16; a++) {
      ctx.save();
      ctx.rotate((a / 16) * Math.PI * 2);
      ctx.fillRect(r - 3.2, -1.4, 3, 2.8);
      ctx.restore();
    }
    // Rim with spokes.
    ctx.fillStyle = vGradient(ctx, -r * 0.6, r * 0.6, [
      [0, '#e8edf0'],
      [1, '#8d979e'],
    ]);
    ellipse(ctx, 0, 0, r * 0.6, r * 0.6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,45,50,0.7)';
    ctx.lineWidth = 1.6;
    for (let a = 0; a < 5; a++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos((a / 5) * Math.PI * 2) * r * 0.58, Math.sin((a / 5) * Math.PI * 2) * r * 0.58);
      ctx.stroke();
    }
    ctx.fillStyle = '#c53030';
    ellipse(ctx, 0, 0, 2.6, 2.6);
    ctx.fill();
  });
}

function paintScooter(ctx: Ctx, rider: boolean, shell: number): void {
  const wheelY = -SCOOTER.wheelRadius;
  const rear = -SCOOTER.wheelBase / 2;
  const front = SCOOTER.wheelBase / 2;
  floorShadow(ctx, 4, 2, 86, 11, 0.4);

  // Rider's legs go first: the near leg is in front of the shell, so it is painted after.
  // Rear mudguard over the wheel, the body shell and the floorboard.
  ctx.fillStyle = vGradient(ctx, -64, -18, [
    [0, css(shell, 0.2)],
    [0.5, css(shell, -0.02)],
    [1, css(shell, -0.4)],
  ]);
  ctx.beginPath();
  ctx.moveTo(rear - 16, -34);
  ctx.quadraticCurveTo(rear - 22, -62, rear + 6, -66);
  ctx.lineTo(rear + 42, -62);
  ctx.quadraticCurveTo(rear + 52, -52, rear + 58, -34);
  ctx.lineTo(rear + 52, -22);
  ctx.quadraticCurveTo(rear + 22, -18, rear - 10, -22);
  ctx.closePath();
  ctx.fill();
  // The shell's side stripe and a rim light on the upper edge.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shell === 0xc0392b ? 'rgba(255,255,255,0.7)' : css(CASE, 0.05);
  ctx.beginPath();
  ctx.moveTo(rear - 22, -42);
  ctx.quadraticCurveTo(rear + 20, -50, rear + 62, -38);
  ctx.lineTo(rear + 62, -30);
  ctx.quadraticCurveTo(rear + 20, -42, rear - 22, -34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(rear - 14, -52);
  ctx.quadraticCurveTo(rear - 6, -66, rear + 8, -66);
  ctx.lineTo(rear + 40, -62);
  ctx.stroke();
  // Floorboard and the front leg shield rising to the handlebar.
  ctx.fillStyle = vGradient(ctx, -30, -20, [
    [0, '#6d757c'],
    [1, '#363b40'],
  ]);
  roundRect(ctx, rear + 40, -30, front - rear - 56, 9, 3);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -96, -22, [
    [0, css(shell, 0.2)],
    [1, css(shell, -0.4)],
  ]);
  ctx.beginPath();
  ctx.moveTo(front - 20, -22);
  ctx.quadraticCurveTo(front - 24, -60, front - 14, -92);
  ctx.lineTo(front + 2, -96);
  ctx.quadraticCurveTo(front + 6, -56, front + 18, -26);
  ctx.quadraticCurveTo(front, -18, front - 20, -22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(front - 14, -90);
  ctx.quadraticCurveTo(front - 20, -58, front - 18, -30);
  ctx.stroke();
  // Front mudguard and the fork.
  ctx.fillStyle = vGradient(ctx, wheelY - 22, wheelY - 4, [
    [0, css(shell, 0.12)],
    [1, css(shell, -0.35)],
  ]);
  ctx.beginPath();
  ctx.moveTo(front - 20, wheelY - 10);
  ctx.quadraticCurveTo(front, wheelY - 26, front + 22, wheelY - 8);
  ctx.lineTo(front + 20, wheelY - 3);
  ctx.quadraticCurveTo(front, wheelY - 17, front - 18, wheelY - 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8d979e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(front + 2, -92);
  ctx.lineTo(front + 2, wheelY);
  ctx.stroke();
  // Seat.
  ctx.fillStyle = vGradient(ctx, -76, -62, [
    [0, '#4a4038'],
    [1, '#1f1b18'],
  ]);
  roundRect(ctx, rear - 4, -76, 56, 14, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(rear + 2, -75, 44, 1.6);
  // Handlebar with a mirror, and the headlight.
  ctx.strokeStyle = '#2a2f33';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(front + 2, -96);
  ctx.lineTo(front - 4, -108);
  ctx.lineTo(front + 10, -111);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(front - 4, -108);
  ctx.lineTo(front - 12, -126);
  ctx.stroke();
  ctx.fillStyle = '#9fb5c4';
  ellipse(ctx, front - 14, -128, 5, 3.6);
  ctx.fill();
  ctx.fillStyle = radial(ctx, front + 12, -84, 0, 11, [
    [0, '#ffffff'],
    [0.5, '#fff3c0'],
    [1, '#c9a24a'],
  ]);
  ellipse(ctx, front + 12, -84, 8, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,10,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Top case on a rack behind the seat: a red box with a cream band and a latch.
  const caseX = rear - 36;
  const caseY = -122;
  ctx.fillStyle = '#4a5157';
  ctx.fillRect(caseX + 8, -78, 40, 5);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, caseX + 3, caseY + 4, 54, 46, 7);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, caseY, caseY + 46, [
    [0, css(CASE, 0.25)],
    [0.5, css(CASE)],
    [1, css(CASE, -0.4)],
  ]);
  roundRect(ctx, caseX, caseY, 54, 46, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(caseX + 5, caseY + 1.4, 44, 2);
  ctx.fillStyle = '#fff3d6';
  ctx.fillRect(caseX, caseY + 20, 54, 8);
  ctx.fillStyle = '#2a9d8f';
  ctx.fillRect(caseX, caseY + 22, 54, 2.4);
  ctx.fillStyle = '#e8b730';
  roundRect(ctx, caseX + 40, caseY + 8, 8, 6, 2);
  ctx.fill();
  // Tail light.
  ctx.fillStyle = '#ff3b30';
  roundRect(ctx, rear - 22, -50, 7, 12, 3);
  ctx.fill();

  if (!rider) return;
  paintRider(ctx, rear, front);
}

// A courier in a teal jacket and a red helmet with a visor, leaning toward the handlebar.
function paintRider(ctx: Ctx, rear: number, front: number): void {
  const hip = { x: rear + 16, y: -74 };
  const shoulder = { x: rear + 40, y: -124 };
  const hand = { x: front - 2, y: -108 };
  const knee = { x: front - 26, y: -62 };
  const foot = { x: front - 26, y: -30 };
  const limb = (from: { x: number; y: number }, via: { x: number; y: number } | null, to: { x: number; y: number }, width: number, color: string | CanvasGradient) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    if (via) ctx.lineTo(via.x, via.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  };
  // Far leg and arm first (darker), then the torso, the near leg and arm.
  limb({ x: hip.x + 4, y: hip.y }, { x: knee.x + 8, y: knee.y }, { x: foot.x + 8, y: foot.y }, 14, '#252b33');
  limb({ x: shoulder.x + 4, y: shoulder.y + 4 }, null, { x: hand.x + 4, y: hand.y }, 9, css(JACKET, -0.45));
  // Torso: a jacket with a lit left edge and a reflective stripe.
  ctx.fillStyle = hGradient(ctx, hip.x - 12, shoulder.x + 14, [
    [0, css(JACKET, -0.3)],
    [0.5, css(JACKET, 0.05)],
    [1, css(JACKET, -0.15)],
  ]);
  ctx.beginPath();
  ctx.moveTo(hip.x - 14, hip.y + 4);
  ctx.quadraticCurveTo(hip.x - 18, hip.y - 30, shoulder.x - 8, shoulder.y - 6);
  ctx.quadraticCurveTo(shoulder.x + 6, shoulder.y - 12, shoulder.x + 14, shoulder.y);
  ctx.quadraticCurveTo(shoulder.x + 8, hip.y - 20, hip.x + 12, hip.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hip.x - 12, hip.y - 12);
  ctx.quadraticCurveTo(hip.x + 4, hip.y - 20, hip.x + 16, hip.y - 14);
  ctx.stroke();
  // Delivery backpack strap.
  ctx.strokeStyle = css(CASE, -0.3);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(shoulder.x - 4, shoulder.y);
  ctx.lineTo(hip.x - 8, hip.y - 20);
  ctx.stroke();
  // Near leg and arm.
  limb(hip, knee, foot, 15, vGradient(ctx, hip.y, foot.y, [
    [0, '#39414c'],
    [1, '#20252c'],
  ]));
  ctx.fillStyle = '#1b1d20';
  roundRect(ctx, foot.x - 6, foot.y - 4, 22, 9, 4);
  ctx.fill();
  limb({ x: shoulder.x, y: shoulder.y + 2 }, null, hand, 10, css(JACKET, 0.08));
  ctx.fillStyle = '#e0ac84';
  ellipse(ctx, hand.x + 1, hand.y, 5, 5);
  ctx.fill();
  // Head and helmet.
  const head = { x: shoulder.x + 14, y: shoulder.y - 20 };
  ctx.fillStyle = '#e0ac84';
  ellipse(ctx, head.x + 2, head.y + 4, 10, 11);
  ctx.fill();
  ctx.fillStyle = radial(ctx, head.x - 4, head.y - 8, 2, 20, [
    [0, css(CASE, 0.4)],
    [1, css(CASE, -0.35)],
  ], head.x - 8, head.y - 12);
  ctx.beginPath();
  ctx.arc(head.x, head.y - 1, 15, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(head.x + 18, head.y + 6, head.x + 4, head.y + 8);
  ctx.lineTo(head.x - 14, head.y + 4);
  ctx.closePath();
  ctx.fill();
  // Visor and a highlight on the helmet.
  ctx.fillStyle = 'rgba(40,60,80,0.85)';
  ctx.beginPath();
  ctx.moveTo(head.x + 4, head.y - 3);
  ctx.quadraticCurveTo(head.x + 16, head.y - 3, head.x + 17, head.y + 4);
  ctx.lineTo(head.x + 6, head.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ellipse(ctx, head.x - 5, head.y - 10, 5, 2.4);
  ctx.fill();
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(head.x, head.y - 1, 14, Math.PI * 1.2, Math.PI * 1.7);
  ctx.stroke();
}

export interface ScooterSprite {
  container: Phaser.GameObjects.Container;
  wheels: Phaser.GameObjects.Image[];
  // Faces right (+1) or left (-1).
  face: (direction: -1 | 1) => void;
  direction: -1 | 1;
}

// A scooter as a container at its ground point: body image and two wheels that can spin.
export function createScooter(scene: Phaser.Scene, x: number, y: number, rider: boolean, shell: ScooterShell): ScooterSprite {
  const body = scene.add.image(0, 0, scooterTexture(scene, rider, shell)).setScale(1 / 2).setOrigin(SCOOTER.ox / SCOOTER.width, SCOOTER.oy / SCOOTER.height);
  const wheelKey = scooterWheelTexture(scene);
  const wheels = [-SCOOTER.wheelBase / 2, SCOOTER.wheelBase / 2].map((wx) => scene.add.image(wx, -SCOOTER.wheelRadius, wheelKey).setScale(1 / 2));
  // The wheels sit between the shell's parts: behind the body for the rear one is not needed in side view.
  const container = scene.add.container(x, y, [...wheels, body]);
  const sprite: ScooterSprite = {
    container,
    wheels,
    direction: 1,
    face: (direction) => {
      sprite.direction = direction;
      container.setScale(direction, 1);
    },
  };
  return sprite;
}

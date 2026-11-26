import Phaser from 'phaser';
import { DAY } from '../../core/economy/config';
import { clockMinutes } from '../../core/economy/day';
import { FONT, PALETTE, toCss } from '../config';
import { type Ctx, ART_RES, paintTexture } from '../view/paint';
import { dayIconTexture } from './DayChip';
import { card } from './style';

const WIDTH = 660;
const HEIGHT = 208;
const BAR_X = -WIDTH / 2 + 58;
const BAR_W = WIDTH - 116;
const BAR_Y = 20;
const BAR_H = 46;

const COLORS: Record<string, number> = {
  morning: 0xffe9a0,
  lunch: 0xf08a2c,
  afternoon: 0xffd98a,
  dinner: 0x4a6fb8,
  closed: 0x2b3560,
};

// A card under the day chip showing the whole day at a glance: the phases in proportion, their
// icons, the clock at each boundary, the arrival boost of the rushes and a marker for now. No sentences.
export class DayStrip extends Phaser.GameObjects.Container {
  private readonly marker: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, y: number, private readonly now: () => number) {
    super(scene, x, y);
    const face = scene.add
      .image(0, HEIGHT / 2, card(scene, 'day-strip-card', WIDTH, HEIGHT, { top: 0xfffdf6, bottom: 0xffe9c4, border: 0xf0a020 }))
      .setScale(1 / ART_RES);
    this.add(face);

    const bar = scene.add.graphics();
    this.add(bar);
    const top = HEIGHT / 2 + BAR_Y;
    let start = 0;
    DAY.phases.forEach((phase, i) => {
      const x0 = BAR_X + start * BAR_W;
      const x1 = BAR_X + phase.end * BAR_W;
      const rush = phase.id === 'lunch' || phase.id === 'dinner';
      bar.fillStyle(COLORS[phase.id], 1);
      const first = i === 0;
      const last = i === DAY.phases.length - 1;
      const r = BAR_H / 2;
      bar.fillRoundedRect(x0, top, x1 - x0, BAR_H, { tl: first ? r : 0, bl: first ? r : 0, tr: last ? r : 0, br: last ? r : 0 });
      if (i > 0) bar.lineStyle(3, 0xffffff, 0.9).lineBetween(x0, top, x0, top + BAR_H);
      const mid = (x0 + x1) / 2;
      // Icon above the segment.
      const icon = scene.add.image(mid, top - 52, dayIconTexture(scene, phase.id === 'closed' ? 'moon' : phase.id === 'dinner' ? 'sunset' : 'sun')).setScale(0.8 / ART_RES);
      this.add(icon);
      if (rush) this.add(this.badge(scene, mid, top + BAR_H / 2));
      // The clock at the start of every open phase, plus the closing time at the end of the last open one.
      this.add(this.time(scene, x0, top + BAR_H + 8, roundedClock(start)));
      if (phase.id === 'dinner') this.add(this.time(scene, x1, top + BAR_H + 8, roundedClock(phase.end)));
      start = phase.end;
    });

    this.marker = scene.add.image(0, top + 3, markerTexture(scene)).setScale(1 / ART_RES).setOrigin(0.5, 1);
    this.add(this.marker);
    this.placeMarker();
    this.setSize(WIDTH, HEIGHT);
    scene.add.existing(this);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.placeMarker, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.placeMarker, this));

    this.setScale(0.6).setAlpha(0);
    scene.tweens.add({ targets: this, scale: 1, alpha: 1, duration: 200, ease: 'Back.easeOut' });
  }

  private placeMarker(): void {
    this.marker.x = BAR_X + Phaser.Math.Clamp(this.now(), 0, 1) * BAR_W;
  }

  private time(scene: Phaser.Scene, x: number, y: number, text: string): Phaser.GameObjects.Text {
    const label = scene.add
      .text(x, y, text, { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: toCss(PALETTE.muted) })
      .setOrigin(0.5, 0);
    return label;
  }

  // "people x2.5" on a rush segment.
  private badge(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container {
    const people = scene.add.image(-34, 0, peopleTexture(scene)).setScale(1 / ART_RES);
    const text = scene.add
      .text(-12, 0, `\u00d7${DAY.rushArrivals}`, { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#ffffff', stroke: '#3a2016', strokeThickness: 5 })
      .setOrigin(0, 0.5);
    return scene.add.container(x, y, [people, text]);
  }

  close(): void {
    this.scene.tweens.add({ targets: this, alpha: 0, scale: 0.8, duration: 140, onComplete: () => this.destroy() });
  }
}

// The clock rounded to the nearest 15 minutes, for display only.
function roundedClock(fraction: number): string {
  const total = (Math.round(clockMinutes(fraction) / 15) * 15) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function peopleTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'day-strip-people', 40, 32, (ctx) => {
    ctx.translate(20, 16);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#3a2016';
    ctx.lineWidth = 2.5;
    // Two people, the back one smaller.
    for (const [dx, scale] of [[7, 0.8], [-6, 1]] as const) person(ctx, dx, scale);
  });
}

function person(ctx: Ctx, dx: number, scale: number): void {
  ctx.beginPath();
  ctx.arc(dx, -7 * scale, 6 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(dx - 9 * scale, 14);
  ctx.quadraticCurveTo(dx - 9 * scale, 0, dx, 0);
  ctx.quadraticCurveTo(dx + 9 * scale, 0, dx + 9 * scale, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// A small triangle over the bar marking the time now.
function markerTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'day-strip-now', 34, 34, (ctx) => {
    ctx.fillStyle = '#c0392b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(17, 30);
    ctx.lineTo(30, 6);
    ctx.lineTo(4, 6);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  });
}

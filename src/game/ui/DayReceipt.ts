import Phaser from 'phaser';
import { EXPENSE_IDS, type DayReceipt as Receipt } from '../../core/economy';
import { formatNumber } from '../../core/format';
import { t, type TranslationKey } from '../../i18n';
import { PALETTE, toCss } from '../config';
import { ART_RES, paintTexture } from '../view/paint';

const WIDTH = 400;
const PAD = 28;
const ROW = 38;
const HEADER = 74;
const FOOT = 28;
const TEAR = 14;
const MONO = '"Courier New", Courier, monospace';
const HOLD_MS = 7000;

// The paper slip of a closed day: revenue, what went to wages and bills, the net profit and what the
// savings upgrades saved. It slides in near the day chip, never blocks the game and goes away after
// a few seconds or on a tap. (top-left origin)
export class DayReceipt extends Phaser.GameObjects.Container {
  constructor(scene: Phaser.Scene, x: number, y: number, receipt: Receipt, onGone: () => void) {
    super(scene, x, y);
    const saved = receipt.savedBySavings > 0.005 * receipt.gross && receipt.savedBySavings > 0;
    // Header, revenue, four expenses, divider gap, net, optional saved line.
    const rows = 1 + EXPENSE_IDS.length + 1 + (saved ? 1 : 0);
    const height = HEADER + rows * ROW + 20 + FOOT;
    this.add(scene.add.image(0, 0, slipTexture(scene, height)).setOrigin(0).setScale(1 / ART_RES));

    const title = scene.add
      .text(WIDTH / 2, 36, t('receipt.title').toUpperCase(), { fontFamily: MONO, fontSize: '28px', fontStyle: 'bold', color: toCss(PALETTE.ink) })
      .setOrigin(0.5);
    title.setScale(Math.min(1, (WIDTH - PAD * 2) / title.width));
    this.add(title);
    this.add(dashes(scene, 62));

    let cursor = HEADER + ROW / 2;
    const line = (label: string, amount: string, color: number = PALETTE.ink, bold = false) => {
      const style = { fontFamily: MONO, fontSize: '24px', fontStyle: bold ? 'bold' : 'normal', color: toCss(color) };
      const left = scene.add.text(PAD, cursor, label, style).setOrigin(0, 0.5);
      const right = scene.add.text(WIDTH - PAD, cursor, amount, style).setOrigin(1, 0.5);
      // Long labels shrink so they never run into the amount.
      left.setScale(Math.min(1, (WIDTH - PAD * 2 - right.width - 12) / Math.max(1, left.width)));
      this.add([left, right]);
      cursor += ROW;
    };
    line(t('receipt.revenue'), formatNumber(receipt.gross, 1), PALETTE.ink, true);
    for (const id of EXPENSE_IDS) line(t(`expense.${id}` as TranslationKey), signed(receipt.lines[id], '-'), PALETTE.pomegranateDark);
    this.add(dashes(scene, cursor - ROW / 2 + 12));
    cursor += 20;
    line(t('receipt.net'), formatNumber(receipt.net, 1), PALETTE.success, true);
    if (saved) line(t('receipt.saved'), signed(receipt.savedBySavings, '+'), PALETTE.success);

    this.setSize(WIDTH, height).setInteractive({ useHandCursor: true });
    this.input!.hitArea.setTo(WIDTH / 2, height / 2, WIDTH, height);
    this.on('pointerdown', () => this.dismiss());
    this.once(Phaser.GameObjects.Events.DESTROY, onGone);
    scene.add.existing(this);

    // Slides in from the left like a printed slip, rests a few seconds, then slides out.
    this.setAlpha(0).x -= WIDTH;
    scene.tweens.add({ targets: this, x, alpha: 1, duration: 320, ease: 'Back.easeOut' });
    scene.time.delayedCall(HOLD_MS, () => this.dismiss());
  }

  private gone = false;

  private dismiss(): void {
    if (this.gone || !this.active) return;
    this.gone = true;
    this.scene.tweens.add({ targets: this, x: this.x - WIDTH, alpha: 0, duration: 240, ease: 'Quad.easeIn', onComplete: () => this.destroy() });
  }
}

// An amount with a sign; anything that would show as zero is a plain "0" without one.
function signed(value: number, sign: '-' | '+'): string {
  const text = value < 0.05 ? '0' : formatNumber(value, 1);
  return text === '0' ? text : `${sign}${text}`;
}

function dashes(scene: Phaser.Scene, y: number): Phaser.GameObjects.Text {
  return scene.add
    .text(WIDTH / 2, y, '- '.repeat(18).trim(), { fontFamily: MONO, fontSize: '20px', color: toCss(PALETTE.muted) })
    .setOrigin(0.5);
}

// Cream paper with a soft shadow and a zigzag torn bottom edge.
function slipTexture(scene: Phaser.Scene, height: number): string {
  return paintTexture(scene, `day-receipt-${height}`, WIDTH + 12, height + 14, (ctx) => {
    const path = (dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + WIDTH, dy);
      ctx.lineTo(dx + WIDTH, dy + height - TEAR);
      const teeth = 20;
      for (let i = 1; i <= teeth; i++) {
        const x = dx + WIDTH - (WIDTH / teeth) * i;
        ctx.lineTo(x + WIDTH / teeth / 2, dy + height);
        ctx.lineTo(x, dy + height - TEAR);
      }
      ctx.closePath();
    };
    ctx.fillStyle = 'rgba(40,15,5,0.28)';
    path(6, 10);
    ctx.fill();
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, '#fffdf4');
    g.addColorStop(1, '#f6ebcf');
    ctx.fillStyle = g;
    path(0, 0);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#d9c39a';
    ctx.stroke();
  });
}

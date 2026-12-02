import Phaser from 'phaser';
import { FONT, GAME_WIDTH, PALETTE, toCss } from '../config';
import { ART_RES, paintTexture } from '../view/paint';
import type { Point } from '../view/layout';
import { wrapStyle } from './style';

const RING_RADIUS = 62;
const HIT_RADIUS = 120;
// A press that moves further than this is a drag, not a tap.
const TAP_SLOP = 20;
const HAND_W = 96;
const HAND_H = 120;
// The fingertip is this far from the left edge of the hand texture.
const TIP_X = 34;
// The caption fades out after this long; the ring and the hand stay.
const CAPTION_MS = 4000;
const CAPTION = { maxWidth: 480, fontSize: 30, padX: 26, padY: 14, margin: 24, gap: 20, radius: 26 };

// A "tap here" cue: a pulsing ring with a bouncing pointing hand and, optionally, one short line in a
// speech bubble. It stays until the player taps near the target (any other tap still works as usual),
// then closes and calls `onClose`. The caption fades after a few seconds. `target` is read every frame, so it can follow the room camera.
export class TapCue extends Phaser.GameObjects.Container {
  private closed = false;
  // Set when the cue is destroyed: Phaser's emitters iterate a copy of their listeners, so follow() and the ring
  // tween can still run once more afterwards, with the scene already gone.
  private gone = false;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly hand: Phaser.GameObjects.Image;
  private readonly onPointer: (pointer: Phaser.Input.Pointer) => void;
  // The caption bubble (above or below the ring, kept inside the screen), if there is a caption.
  private readonly bubble: Phaser.GameObjects.Container | null = null;
  private bubbleHeight = 0;
  private bubbleWidth = 0;

  constructor(scene: Phaser.Scene, private readonly target: () => Point, depth: number, onClose: () => void, caption?: string) {
    super(scene, 0, 0);
    this.ring = scene.add.graphics();
    this.hand = scene.add.image(0, 0, handTexture(scene)).setOrigin(TIP_X / HAND_W, 0.02).setScale(1 / ART_RES);
    this.add([this.ring, this.hand]);
    if (caption) {
      this.bubble = this.makeBubble(scene, caption);
      this.add(this.bubble);
      scene.tweens.add({ targets: this.bubble, alpha: 0, delay: CAPTION_MS, duration: 400 });
    }
    this.setDepth(depth);
    scene.add.existing(this);
    this.follow();

    const tweenState = { pulse: 0 };
    this.ring.setData('state', tweenState);
    scene.tweens.add({
      targets: tweenState,
      pulse: 1,
      duration: 900,
      repeat: -1,
      onUpdate: () => this.paintRing(tweenState.pulse),
    });
    scene.tweens.add({ targets: this.hand, y: 18, duration: 480, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.setScale(0);
    scene.tweens.add({ targets: this, scale: 1, duration: 260, ease: 'Back.easeOut' });

    // Ignore a release whose press began before the cue existed (e.g. the tap that closed a dialog).
    let pressed = false;
    const onDown = () => (pressed = true);
    scene.input.on('pointerdown', onDown);
    this.onPointer = (pointer) => {
      if (!pressed) return;
      pressed = false;
      if (Phaser.Math.Distance.Between(pointer.downX, pointer.downY, pointer.x, pointer.y) > TAP_SLOP) return;
      const at = this.target();
      if (Phaser.Math.Distance.Between(pointer.x, pointer.y, at.x, at.y) <= HIT_RADIUS) this.close();
    };
    scene.input.on('pointerup', this.onPointer);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.follow, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.gone = true;
      scene.tweens.killTweensOf([tweenState, this.hand, this.bubble]);
      scene.input.off('pointerup', this.onPointer);
      scene.input.off('pointerdown', onDown);
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.follow, this);
      onClose();
    });
  }

  private makeBubble(scene: Phaser.Scene, caption: string): Phaser.GameObjects.Container {
    const text = scene.add
      .text(0, 0, caption, {
        fontFamily: FONT,
        fontSize: `${CAPTION.fontSize}px`,
        fontStyle: 'bold',
        color: toCss(PALETTE.ink),
        align: 'center',
        wordWrap: wrapStyle(CAPTION.maxWidth),
      })
      .setOrigin(0.5);
    this.bubbleWidth = Math.ceil(text.width + CAPTION.padX * 2);
    this.bubbleHeight = Math.ceil(text.height + CAPTION.padY * 2);
    const w = this.bubbleWidth;
    const h = this.bubbleHeight;
    const bg = scene.add.graphics();
    bg.fillStyle(0x3a2016, 0.25).fillRoundedRect(-w / 2 + 3, -h / 2 + 6, w, h, CAPTION.radius);
    bg.fillStyle(PALETTE.cream, 1).fillRoundedRect(-w / 2, -h / 2, w, h, CAPTION.radius);
    bg.lineStyle(5, 0x3a2016, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, CAPTION.radius);
    return scene.add.container(0, 0, [bg, text]);
  }

  private follow(): void {
    if (this.gone || !this.scene) return;
    const at = this.target();
    this.setPosition(at.x, at.y);
    if (!this.bubble) return;
    // Above the ring for a target in the lower half of the screen, below it (past the hand) otherwise.
    const below = at.y < this.scene.scale.height / 2;
    const offset = below ? HAND_H + CAPTION.gap + this.bubbleHeight / 2 : -(RING_RADIUS + CAPTION.gap + this.bubbleHeight / 2);
    const half = this.bubbleWidth / 2 + CAPTION.margin;
    const x = Phaser.Math.Clamp(at.x, half, GAME_WIDTH - half) - at.x;
    this.bubble.setPosition(x, offset);
  }

  private paintRing(pulse: number): void {
    if (this.gone) return;
    this.ring.clear();
    for (const offset of [0, 0.5]) {
      const p = (pulse + offset) % 1;
      this.ring.lineStyle(7 * (1 - p) + 2, 0xffffff, 0.95 * (1 - p));
      this.ring.strokeCircle(0, 0, RING_RADIUS * (0.55 + 0.6 * p));
    }
    this.ring.lineStyle(6, 0xf0a020, 0.9).strokeCircle(0, 0, RING_RADIUS * 0.55);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({ targets: this, scale: 0, alpha: 0, duration: 180, onComplete: () => this.destroy() });
  }
}

// A cartoon hand with the index finger up, painted once.
function handTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'tap-cue-hand', HAND_W, HAND_H, (ctx) => {
    const skin = '#ffd9b0';
    const edge = '#3a2016';
    const path = () => {
      ctx.beginPath();
      // Index finger from the fingertip down, then the knuckles, the palm and the thumb.
      ctx.moveTo(TIP_X - 11, 12);
      ctx.arc(TIP_X, 12, 11, Math.PI, 0);
      ctx.lineTo(TIP_X + 11, 56);
      ctx.arc(TIP_X + 21, 56, 10, Math.PI, 0);
      ctx.arc(TIP_X + 41, 62, 10, Math.PI, 0);
      ctx.arc(TIP_X + 59, 70, 9, Math.PI * 1.15, 0.2 * Math.PI);
      ctx.bezierCurveTo(TIP_X + 62, 100, TIP_X + 50, 114, TIP_X + 28, 114);
      ctx.bezierCurveTo(TIP_X + 6, 114, TIP_X - 10, 100, TIP_X - 22, 82);
      ctx.bezierCurveTo(TIP_X - 30, 70, TIP_X - 24, 62, TIP_X - 16, 66);
      ctx.lineTo(TIP_X - 11, 72);
      ctx.closePath();
    };
    ctx.fillStyle = 'rgba(60,30,15,0.25)';
    ctx.save();
    ctx.translate(4, 6);
    path();
    ctx.fill();
    ctx.restore();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = edge;
    ctx.fillStyle = skin;
    path();
    ctx.fill();
    ctx.stroke();
    // Finger creases and a highlight.
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (const x of [TIP_X + 31, TIP_X + 51]) {
      ctx.beginPath();
      ctx.moveTo(x, 62);
      ctx.lineTo(x, 80);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(TIP_X - 5, 20);
    ctx.lineTo(TIP_X - 5, 48);
    ctx.stroke();
  });
}

import Phaser from 'phaser';
import { ROOM_FX_DEPTH, confetti, sparkle } from '../fx';
import { FRONT } from './layout';
import { addArt, paintTexture, radial } from './paint';
import { SIGN_BOARD, nameBoardTexture } from './street';

const GLOW = { width: 640, height: 220 };

// The restaurant's name on the board above the facade: a transparent text texture over the painted
// board. A new name paints a new texture, swaps it in and removes the old one.
export class NameBoard {
  private readonly image: Phaser.GameObjects.Image;
  private key: string;

  constructor(private readonly scene: Phaser.Scene, name: string | null) {
    this.key = nameBoardTexture(scene, name);
    // Created right after the facade at the same depth, so it is drawn over it.
    this.image = addArt(scene, SIGN_BOARD.left, SIGN_BOARD.top, this.key, 0, 0).setDepth(FRONT.faceTop);
  }

  // The centre of the board, where the view goes to look at it.
  get anchor(): { x: number; y: number } {
    return { x: SIGN_BOARD.x, y: SIGN_BOARD.y };
  }

  setName(name: string | null): void {
    const next = nameBoardTexture(this.scene, name);
    if (next === this.key) return;
    this.image.setTexture(next);
    this.scene.textures.remove(this.key);
    this.key = next;
  }

  // The board lights up: a warm flash over it, sparkles along its edge and confetti.
  celebrate(): void {
    const scene = this.scene;
    const glowKey = paintTexture(scene, 'name-board-glow', GLOW.width, GLOW.height, (ctx) => {
      ctx.fillStyle = radial(ctx, GLOW.width / 2, GLOW.height / 2, 0, GLOW.width / 2, [
        [0, 'rgba(255,236,170,0.95)'],
        [0.45, 'rgba(255,200,90,0.45)'],
        [1, 'rgba(255,190,80,0)'],
      ]);
      ctx.save();
      ctx.translate(GLOW.width / 2, GLOW.height / 2);
      ctx.scale(1, GLOW.height / GLOW.width);
      ctx.translate(-GLOW.width / 2, -GLOW.width / 2);
      ctx.fillRect(0, 0, GLOW.width, GLOW.width);
      ctx.restore();
    });
    const glow = addArt(scene, SIGN_BOARD.x, SIGN_BOARD.y, glowKey, GLOW.width / 2, GLOW.height / 2)
      .setDepth(ROOM_FX_DEPTH - 1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0);
    scene.tweens.add({ targets: glow, alpha: 1, duration: 260, yoyo: true, hold: 160, repeat: 1, onComplete: () => glow.destroy() });
    const { left, top, width, height } = SIGN_BOARD;
    [0, 0.25, 0.5, 0.75, 1].forEach((f, i) => {
      scene.time.delayedCall(i * 120, () => sparkle(scene, left + width * f, top + (i % 2 === 0 ? 0 : height), 0xfff1c2, ROOM_FX_DEPTH));
    });
    confetti(scene, SIGN_BOARD.x, SIGN_BOARD.y, ROOM_FX_DEPTH);
  }
}

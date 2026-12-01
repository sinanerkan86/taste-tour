import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import type { Point } from '../view/layout';
import { ART_RES, paintTexture } from '../view/paint';
import type { RoomCamera } from '../view/RoomCamera';
import { cateringBubbleTexture } from '../view/hubArt';
import { noteBubbleTexture } from '../view/buskerNotes';

const EDGE_MARGIN = 26;
const FADE_PER_SECOND = 4;

// Wordless hints at the sides of the room band (UI layer):
// - a small glowing chevron at the left and right edge while there is more world that way, shown until the
//   player has dragged sideways once;
// - a pointing bubble at the right (or left) edge while a catering order waits and its hub is out of view;
//   tapping it scrolls there;
// - the same kind of bubble with a note while the street musician plays out of view.
export class EdgeCues {
  private readonly chevrons: Record<'left' | 'right', Phaser.GameObjects.Image>;
  private readonly bubble: Phaser.GameObjects.Container;
  private readonly bubbleArrow: Phaser.GameObjects.Image;
  private chevronAlpha = { left: 0, right: 0 };
  private bubbleAlpha = 0;
  private sidewaysSeen = false;
  private order: Point | null = null;
  private readonly musicianCue: PointerBubble;
  private musician: Point | null = null;

  constructor(
    scene: Phaser.Scene,
    private readonly room: RoomCamera,
    depth: number,
    onOrderTap: (at: Point) => void,
    onMusicianTap: (at: Point) => void = () => {},
  ) {
    const key = chevronTexture(scene);
    const make = (flip: boolean) => scene.add.image(0, 0, key).setScale(1 / ART_RES).setDepth(depth).setAlpha(0).setFlipX(flip).setVisible(false);
    this.chevrons = { left: make(true), right: make(false) };
    const image = scene.add.image(0, 0, cateringBubbleTexture(scene)).setScale(0.75).setOrigin(0.5, 0.5);
    this.bubbleArrow = scene.add.image(0, 0, key).setScale(0.8 / ART_RES);
    this.bubble = scene.add.container(0, 0, [this.bubbleArrow, image]).setDepth(depth).setAlpha(0).setVisible(false);
    this.bubble.setSize(110, 110).setInteractive({ useHandCursor: true });
    this.bubble.on('pointerdown', () => {
      if (this.order) onOrderTap(this.order);
    });
    this.musicianCue = new PointerBubble(scene, key, noteBubbleTexture(scene), depth, () => {
      if (this.musician) onMusicianTap(this.musician);
    });
  }

  // The player has found the sideways scroll: the chevrons are not needed any more.
  setSidewaysSeen(seen: boolean): void {
    this.sidewaysSeen = seen;
  }

  // A catering order waits at this world point (null: none).
  setOrder(at: Point | null): void {
    this.order = at;
  }

  // The street musician plays at this world point (null: no musician).
  setMusician(at: Point | null): void {
    this.musician = at;
  }

  update(delta: number, time: number): void {
    const rect = this.room.screenRect;
    const step = (delta / 1000) * FADE_PER_SECOND;
    const y = rect.y + rect.height * 0.5;
    (['left', 'right'] as const).forEach((side) => {
      const wanted = !this.sidewaysSeen && this.room.hasMore(side) ? 1 : 0;
      this.chevronAlpha[side] = Phaser.Math.Clamp(this.chevronAlpha[side] + Math.sign(wanted - this.chevronAlpha[side]) * step, 0, 1);
      const image = this.chevrons[side];
      const pulse = 0.55 + 0.45 * Math.sin(time / 420 + (side === 'left' ? Math.PI : 0));
      const nudge = Math.sin(time / 420) * 6;
      image.setVisible(this.chevronAlpha[side] > 0.01);
      image.setAlpha(this.chevronAlpha[side] * pulse);
      image.setPosition(side === 'left' ? EDGE_MARGIN - Math.abs(nudge) : GAME_WIDTH - EDGE_MARGIN + Math.abs(nudge), y);
    });
    // The order's bubble, on the side of the screen the hub is on.
    const away = this.order !== null && !this.room.shows(this.order, 0);
    this.bubbleAlpha = Phaser.Math.Clamp(this.bubbleAlpha + (away ? step : -step), 0, 1);
    this.bubble.setVisible(this.bubbleAlpha > 0.01).setAlpha(this.bubbleAlpha);
    if (this.order && this.bubble.visible) {
      const toRight = this.order.x > this.room.worldCenter.x;
      const bob = Math.sin(time / 380) * 8;
      this.bubble.setPosition(toRight ? GAME_WIDTH - 80 + bob : 80 - bob, y - 140);
      this.bubbleArrow.setFlipX(!toRight).setX(toRight ? 70 : -70);
      this.bubble.setScale(1 + Math.sin(time / 300) * 0.04);
    }
    this.musicianCue.update(this.room, this.musician, step, time, y + 20);
  }
}

// A pointing bubble at the screen edge on the side of a target that is out of view; tapping it calls back.
class PointerBubble {
  private readonly bubble: Phaser.GameObjects.Container;
  private readonly arrow: Phaser.GameObjects.Image;
  private alpha = 0;

  constructor(scene: Phaser.Scene, arrowKey: string, iconKey: string, depth: number, onTap: () => void) {
    const icon = scene.add.image(0, 0, iconKey).setScale(0.75).setOrigin(0.5, 0.5);
    this.arrow = scene.add.image(0, 0, arrowKey).setScale(0.8 / ART_RES);
    this.bubble = scene.add.container(0, 0, [this.arrow, icon]).setDepth(depth).setAlpha(0).setVisible(false);
    this.bubble.setSize(110, 110).setInteractive({ useHandCursor: true });
    this.bubble.on('pointerdown', onTap);
  }

  update(room: RoomCamera, target: Point | null, step: number, time: number, y: number): void {
    const away = target !== null && !room.shows(target, 0);
    this.alpha = Phaser.Math.Clamp(this.alpha + (away ? step : -step), 0, 1);
    this.bubble.setVisible(this.alpha > 0.01).setAlpha(this.alpha);
    if (!target || !this.bubble.visible) return;
    const toRight = target.x > room.worldCenter.x;
    const bob = Math.sin(time / 380) * 8;
    this.bubble.setPosition(toRight ? GAME_WIDTH - 80 + bob : 80 - bob, y);
    this.arrow.setFlipX(!toRight).setX(toRight ? 70 : -70);
    this.bubble.setScale(1 + Math.sin(time / 300) * 0.04);
  }
}

// A chevron ">" with a soft glow. Origin: centre.
function chevronTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'edge-chevron', 56, 100, (ctx) => {
    ctx.translate(28, 50);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,214,120,0.35)';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(-10, -34);
    ctx.lineTo(10, 0);
    ctx.lineTo(-10, 34);
    ctx.stroke();
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-10, -34);
    ctx.lineTo(10, 0);
    ctx.lineTo(-10, 34);
    ctx.stroke();
  });
}

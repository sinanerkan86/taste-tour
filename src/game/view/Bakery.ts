import Phaser from 'phaser';
import { BAKERY, bakeryDeliveryGap } from '../../core/economy';
import { t } from '../../i18n';
import { audio } from '../audio';
import { FONT } from '../config';
import { ROOM_FX_DEPTH, sparkle } from '../fx';
import {
  ASK_SIGN,
  PARTNER_SIGN,
  TRAY,
  TRIKE,
  askSignTexture,
  breadBubbleTexture,
  ovenGlowTexture,
  partnerSignTexture,
  trayTexture,
  trikeTexture,
} from './bakeryArt';
import { BAKERY_BAKER, BAKERY_DOOR_X, BAKERY_EXIT, BAKERY_HOUSE, CAFE_HANDOVER, WORLD, type Point } from './layout';
import { ART_RES, addArt } from './paint';
import { Person, type PersonLook } from './Person';
import { FACE_BOTTOM, HOUSE_TOP, SHOP_TOP } from './plotArt';

// The bakery partnership (GDD 13). The bakery stands one plot out beyond the sidewalk cafe, partly past the world's
// left edge, so its door is the part the player sees. Before the partnership it is the quiet neighbour it always was
// (the surroundings paint it); once the cafe is big enough a "PARTNER?" board hangs over its door. After the
// partnership: a sign with the restaurant's globe-chef emblem, a baker in the doorway kneading in front of a warm
// oven glow (morning and night), and a bread tricycle where the bike stood. While the doors are open a baker's
// apprentice carries a tray along the pavement to the cafe's window at every opening and then every minute or so
// (faster with more levels); the cafe's pastry case fills up (see Cafe.setPastries). Tapping the shop makes the
// baker hop with a puff of flour. Closed hours: no deliveries, the baker goes home and the oven is dark.

const DEPTH = { sign: FACE_BOTTOM + 60, trike: FACE_BOTTOM + 28, glow: 6090 };
const APPRENTICE_SPEED = 120;
const FIRST_DELIVERY_SECONDS = 4;

const BAKER_LOOK: PersonLook = {
  skin: 0xf3c29b,
  hair: 0x4a3426,
  hairStyle: 'short',
  female: false,
  shirt: 0xffffff,
  pants: 0xcdbfa8,
  outfit: { body: 'chefApron', head: 'tallToque' },
};
const APPRENTICE_LOOK: PersonLook = {
  skin: 0xd9a27a,
  hair: 0x262626,
  hairStyle: 'short',
  female: false,
  shirt: 0xf3ead8,
  pants: 0x6b5a48,
  outfit: { body: 'waistApron', head: 'flatCap' },
};

export interface BakeryHooks {
  // The tray reaches the cafe's window: fill the pastry case and let the barista nod.
  handOver(): void;
}

export class Bakery {
  private level = -1;
  private open = true;
  private wasOpen = true;
  private built = false;
  private askBuilt = false;
  private readonly askArt: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[] = [];
  private readonly openArt: Phaser.GameObjects.GameObject[] = [];
  private oven: Phaser.GameObjects.Image | null = null;
  private ovenStrength = 0;
  private baker: Person | null = null;
  private apprentice: Person | null = null;
  private bike: ((visible: boolean) => void) | null = null;
  private nextDelivery = FIRST_DELIVERY_SECONDS;
  private delivering = false;
  private poking = false;
  private destroyed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: BakeryHooks,
  ) {
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => (this.destroyed = true));
  }

  // The surroundings own the bike that stood in front of the door; the trike takes its place once partnered.
  setBikeHider(hide: (visible: boolean) => void): void {
    this.bike = hide;
    if (this.level > 0) hide(false);
  }

  get isOpen(): boolean {
    return this.level > 0;
  }

  // Whether a world point is on the bakery (a tap there pokes the baker).
  covers(point: Point): boolean {
    return point.x >= BAKERY_HOUSE.left && point.x <= BAKERY_HOUSE.right && point.y >= HOUSE_TOP + SHOP_TOP - 130 && point.y <= FACE_BOTTOM + 130;
  }

  // level: the partnership; cafeLevel: whether the invitation shows (the cafe is big enough).
  sync(level: number, cafeLevel: number, animate: boolean): void {
    const was = this.level;
    const askOn = level <= 0 && cafeLevel >= BAKERY.minCafeLevel;
    if (askOn && !this.askBuilt) this.buildAsk();
    this.askArt.forEach((item) => item.setVisible(askOn));
    if (level === was) return;
    this.level = level;
    if (level > 0 && !this.built) this.buildOpen();
    const on = level > 0;
    this.bike?.(!on);
    this.openArt.forEach((object) => (object as Phaser.GameObjects.Image).setVisible(on));
    this.applyHours();
    if (on && animate && was <= 0) this.opened();
    if (on) this.nextDelivery = animate && was <= 0 ? 5 : FIRST_DELIVERY_SECONDS;
  }

  private buildAsk(): void {
    this.askBuilt = true;
    const { scene } = this;
    const x = BAKERY_DOOR_X;
    const y = HOUSE_TOP + SHOP_TOP + 62;
    const board = addArt(scene, x, y, askSignTexture(scene), ASK_SIGN.w / 2, 0).setDepth(DEPTH.sign);
    const label = scene.add
      .text(x + 12, y + 46, t('bakery.partner'), { fontFamily: FONT, fontSize: '25px', color: '#4a2408', stroke: '#fff2c4', strokeThickness: 3, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(DEPTH.sign + 1);
    label.setScale(Math.min(1, (ASK_SIGN.w - 78) / label.width));
    const base = label.scaleX;
    scene.tweens.add({ targets: label, scale: { from: base, to: base * 1.08 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: board, angle: { from: -1.6, to: 1.6 }, duration: 2300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.askArt.push(board, label);
  }

  private buildOpen(): void {
    this.built = true;
    const { scene } = this;
    const add = <T extends Phaser.GameObjects.GameObject>(object: T): T => {
      this.openArt.push(object);
      return object;
    };
    // The partner sign: chains from the fascia, the globe-chef medallion and "Fresh for the cafe".
    const sx = BAKERY_DOOR_X;
    const sy = HOUSE_TOP + SHOP_TOP + 58;
    const board = add(addArt(scene, sx, sy, partnerSignTexture(scene), PARTNER_SIGN.w / 2, 0).setDepth(DEPTH.sign));
    const label = add(
      scene.add
        .text(sx + 30, sy + 52, t('bakery.fresh'), {
          fontFamily: FONT,
          fontSize: '24px',
          color: '#fff1c2',
          stroke: '#0b2a2a',
          strokeThickness: 4,
          fontStyle: 'bold',
          align: 'center',
          wordWrap: { width: 190 },
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.sign + 1),
    );
    const fit = Math.min(1, 92 / label.width, 46 / label.height);
    label.setScale(fit);
    scene.tweens.add({ targets: board, angle: { from: -1.2, to: 1.2 }, duration: 2500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // The tricycle where the bike stood.
    add(addArt(scene, BAKERY_HOUSE.left + 410, FACE_BOTTOM + 28, trikeTexture(scene), TRIKE.ox, TRIKE.oy).setDepth(DEPTH.trike));
    // The oven's glow behind the door (added light, strength set from the day).
    this.oven = add(addArt(scene, BAKERY_DOOR_X, HOUSE_TOP + SHOP_TOP + 190, ovenGlowTexture(scene), 80, 80).setDepth(DEPTH.glow).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
    this.oven.setScale(1.3, 1.6);
    // The baker in the doorway, kneading.
    const baker = new Person(scene, BAKERY_BAKER.x, BAKERY_BAKER.y, 'waiter', BAKER_LOOK);
    baker.busy = true;
    baker.face(-1);
    this.baker = baker;
  }

  private opened(): void {
    const at = { x: BAKERY_DOOR_X, y: FACE_BOTTOM - 60 };
    sparkle(this.scene, at.x, at.y, 0xffe08a, ROOM_FX_DEPTH);
    sparkle(this.scene, at.x - 80, at.y + 30, 0xffffff, ROOM_FX_DEPTH);
    sparkle(this.scene, at.x + 80, at.y + 30, 0xffffff, ROOM_FX_DEPTH);
    this.openArt.forEach((object) => {
      const image = object as Phaser.GameObjects.Image;
      if (image === this.oven || !('alpha' in image)) return;
      image.setAlpha(0);
      this.scene.tweens.add({ targets: image, alpha: 1, duration: 700 });
    });
  }

  // The restaurant's hours: the baker is at work only while the doors are open, and a delivery goes out at every opening.
  setOpenHours(open: boolean): void {
    this.open = open;
    this.applyHours();
    if (open && !this.wasOpen && this.level > 0) this.nextDelivery = FIRST_DELIVERY_SECONDS;
    this.wasOpen = open;
  }

  private applyHours(): void {
    this.baker?.setVisible(this.level > 0 && this.open);
  }

  // Light of the day: lamps (0 to 1 at night) and how much of the morning's baking is on (0 to 1). The oven glows in
  // the morning and at night while the baker works, and flickers a little.
  setLight(lamps: number, morning: number, time: number): void {
    const flicker = 0.94 + 0.06 * Math.sin(time / 260) * Math.sin(time / 710 + 1.3);
    this.ovenStrength = this.level > 0 && this.open ? Math.max(lamps * 0.8, morning * 0.75) : 0;
    this.oven?.setAlpha(this.ovenStrength * flicker);
    this.baker?.animate(time);
    this.apprentice?.animate(time);
  }

  // Counts down to the next tray while the doors are open; called every frame with the elapsed seconds.
  update(seconds: number): void {
    if (this.level <= 0 || !this.open || this.delivering || this.destroyed) return;
    this.nextDelivery -= seconds;
    if (this.nextDelivery > 0) return;
    const gap = bakeryDeliveryGap(this.level);
    this.nextDelivery = gap * (0.9 + Math.random() * 0.2);
    void this.deliver();
  }

  // Dev: send a tray right away.
  deliverNow(): void {
    if (this.level > 0 && !this.delivering) void this.deliver();
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  // The apprentice comes out of the door with a tray, walks along the pavement to the cafe's window, hands it in and
  // walks back. The route stays on the strip between the cafe's tables and the curb, clear of the cafe's queue.
  private async deliver(): Promise<void> {
    const { scene } = this;
    this.delivering = true;
    const apprentice = new Person(scene, BAKERY_EXIT.x, BAKERY_EXIT.y - 24, 'waiter', APPRENTICE_LOOK);
    this.apprentice = apprentice;
    const tray = scene.add.image(0, -6, trayTexture(scene)).setOrigin(TRAY.ox / TRAY.w, TRAY.oy / TRAY.h).setScale(1 / ART_RES).setVisible(true);
    apprentice.hands.add(tray);
    const keepGoing = () => !this.destroyed && apprentice.active;
    const lane = CAFE_HANDOVER.y;
    const walk = async (to: Point) => {
      if (keepGoing()) await apprentice.walkTo(to, APPRENTICE_SPEED);
    };
    await walk({ x: BAKERY_EXIT.x, y: lane });
    await walk({ x: Math.max(CAFE_HANDOVER.x, WORLD.left + 40), y: lane });
    if (keepGoing()) {
      apprentice.face(1);
      await this.delay(350);
      // The tray goes up to the window, the barista takes it and the case fills.
      scene.tweens.add({ targets: tray, y: -26, duration: 260, yoyo: true, ease: 'Sine.easeOut' });
      await this.delay(300);
      if (keepGoing()) {
        audio.play('coin', 0.6);
        apprentice.hands.remove(tray, true);
        this.hooks.handOver();
        sparkle(scene, apprentice.x + 20, apprentice.y - 120, 0xffe08a, ROOM_FX_DEPTH);
      }
      await this.delay(450);
    }
    await walk({ x: BAKERY_EXIT.x, y: lane });
    await walk({ x: BAKERY_EXIT.x, y: BAKERY_EXIT.y - 24 });
    this.apprentice = null;
    apprentice.destroy();
    this.delivering = false;
  }

  // A tap on the shop: the baker hops, a puff of flour and a loaf in a bubble (no reward).
  poke(): void {
    if (this.poking || this.destroyed || this.level <= 0 || !this.baker || !this.open) return;
    this.poking = true;
    const { scene, baker } = this;
    audio.play('coin', 0.6);
    const home = BAKERY_BAKER;
    scene.tweens.add({ targets: baker, y: home.y - 18, duration: 170, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
    for (let i = 0; i < 7; i++) {
      const dot = scene.add.ellipse(home.x + Phaser.Math.Between(-14, 14), home.y - 70, 12, 9, 0xffffff, 0.8).setDepth(ROOM_FX_DEPTH - 30);
      scene.tweens.add({
        targets: dot,
        x: dot.x + Phaser.Math.Between(-46, 46),
        y: dot.y - Phaser.Math.Between(20, 60),
        scaleX: 2.6,
        scaleY: 2.2,
        alpha: 0,
        duration: 900,
        delay: i * 30,
        ease: 'Sine.easeOut',
        onComplete: () => dot.destroy(),
      });
    }
    const at = { x: home.x, y: home.y - 160 };
    const bubble = scene.add.image(at.x, at.y + 20, breadBubbleTexture(scene)).setScale(0).setOrigin(0.5, 0.93).setDepth(ROOM_FX_DEPTH - 25);
    scene.tweens.add({ targets: bubble, scale: 1, y: at.y, duration: 300, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: bubble, alpha: 0, y: at.y - 16, delay: 1500, duration: 400, onComplete: () => bubble.destroy() });
    void this.delay(950).then(() => (this.poking = false));
  }
}

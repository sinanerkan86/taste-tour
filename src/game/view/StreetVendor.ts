import Phaser from 'phaser';
import { audio } from '../audio';
import { ROOM_FX_DEPTH, sparkle } from '../fx';
import { depthScale, type Point } from './layout';
import { addArt } from './paint';
import { Person } from './Person';
import type { StreetLife } from './StreetLife';
import type { StreetTheme } from './streetThemes';
import { cartTextures, snackBubbleTexture, vendorGlowTexture } from './vendorArt';
import { VENDORS, VENDOR_FOOT, type VendorId, type VendorSpec } from './vendorThemes';

// The street-food vendor of the city on the restaurant's pavement (see vendorThemes.ts for the carts): a cart with its
// vendor, a little steam, a sway of the umbrella and a lamp at night. Some passers-by stop for a snack (a bubble with the
// city's snack appears over them and some eat while they walk on) and tapping the cart makes the vendor hop and wave.
// Visual life only: nothing here touches the economy. The vendor works through the closed hours as well.

// The cart stands on the curb side of the pavement between the bus stop and the bin, clear of the door, the lamps, the
// tree and the zebra; buyers stand to its right.
const CART: Point = { x: 380, y: 1330 };
const VENDOR_SCALE = 1.25;
const BUYER_SPOTS: Point[] = [
  { x: CART.x + 104, y: 1304 },
  { x: CART.x + 160, y: 1294 },
];
const SNACK_SCALE = 0.8;

interface Glow {
  image: Phaser.GameObjects.Image;
  strength: number;
}

export class StreetVendor {
  private readonly spec: VendorSpec;
  private readonly person: Person;
  private readonly holder: Phaser.GameObjects.Container;
  private readonly top: Phaser.GameObjects.Image | null;
  private readonly glows: Glow[] = [];
  private readonly timers: Phaser.Time.TimerEvent[] = [];
  private readonly taken = [false, false];
  private poking = false;
  private destroyed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    _street: StreetTheme,
    cityId: string,
    streetLife: StreetLife,
  ) {
    this.spec = VENDORS[(cityId in VENDORS ? cityId : 'istanbul') as VendorId];
    const { x, y } = CART;
    const textures = cartTextures(scene, this.spec.id);
    const origin = (key: string) => addArt(scene, x, y, key, VENDOR_FOOT.x, VENDOR_FOOT.y);
    origin(textures.back).setDepth(y - 1);
    this.person = new Person(scene, 0, 0, this.spec.staff);
    this.person.busy = true;
    this.person.face(1);
    this.holder = scene.add.container(x + this.spec.vendorDx, y - 12, [this.person]).setScale(VENDOR_SCALE).setDepth(y - 0.5);
    origin(textures.front).setDepth(y);
    // The umbrella or canopy sways around its pole's top.
    this.top = null;
    if (textures.top) {
      const pivot = this.spec.sway ?? 100;
      this.top = addArt(scene, x, y - (VENDOR_FOOT.y - pivot), textures.top, VENDOR_FOOT.x, pivot).setDepth(y + 0.2);
      scene.tweens.add({ targets: this.top, angle: { from: -0.9, to: 0.9 }, duration: 2600 + Math.random() * 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // The vendor's idle loop: a serving move every few seconds, now and then a look up the street.
    this.timers.push(scene.time.addEvent({ delay: 3200, loop: true, callback: () => this.idle() }));
    // Night glows.
    (this.spec.lamp ?? []).forEach((lamp) => {
      const image = addArt(scene, x + lamp.x - VENDOR_FOOT.x, y + lamp.y - VENDOR_FOOT.y, vendorGlowTexture(scene, lamp.color), 80, 80)
        .setDepth(6090)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0);
      image.setScale(lamp.w / 160, lamp.h / 160);
      this.glows.push({ image, strength: lamp.strength });
    });
    if (this.spec.steam) this.timers.push(scene.time.addEvent({ delay: 650, loop: true, callback: () => this.puff() }));
    streetLife.walkerStops.push({
      chance: () => (this.taken.every(Boolean) ? 0 : 0.2),
      approachX: () => BUYER_SPOTS[1].x + 30,
      visit: (person) => this.serve(person),
    });
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  // Whether a world point is on the cart (a tap there waves instead of tipping).
  covers(point: Point): boolean {
    return point.x >= CART.x - 80 && point.x <= CART.x + 80 && point.y >= CART.y - 170 && point.y <= CART.y + 6;
  }

  // The lamps' glow at night (lamps 0 to 1) with a small flicker, and the vendor's idle motion (every frame).
  setLamps(lamps: number, time: number): void {
    const pulse = 0.94 + 0.06 * Math.sin(time / 260) * Math.sin(time / 710 + 1);
    this.glows.forEach(({ image, strength }) => image.setAlpha(lamps * strength * pulse));
    this.person.animate(time);
  }

  // A wisp of steam (or smoke) over the hot part of the cart.
  private puff(): void {
    const steam = this.spec.steam;
    if (!steam || this.destroyed) return;
    const x = CART.x + steam.x - VENDOR_FOOT.x + Phaser.Math.Between(-3, 3);
    const y = CART.y + steam.y - VENDOR_FOOT.y;
    const dot = this.scene.add.ellipse(x, y, steam.smoke ? 10 : 7, steam.smoke ? 8 : 5, steam.color, steam.smoke ? 0.4 : 0.55).setDepth(CART.y + 0.3);
    this.scene.tweens.add({
      targets: dot,
      y: y - (steam.smoke ? 54 : 38),
      x: x + Phaser.Math.Between(-8, 10),
      scaleX: steam.smoke ? 3 : 2.2,
      scaleY: steam.smoke ? 3.4 : 2.6,
      alpha: 0,
      duration: steam.smoke ? 2100 : 1600,
      ease: 'Sine.easeOut',
      onComplete: () => dot.destroy(),
    });
  }

  private idle(): void {
    if (this.destroyed || this.poking) return;
    this.person.face(Math.random() < 0.3 ? -1 : 1);
    this.scene.tweens.add({ targets: this.holder, y: this.holder.y + 3, angle: Phaser.Math.Between(-2, 2), duration: 240, yoyo: true, ease: 'Sine.easeInOut' });
  }

  // --- Buyers ----------------------------------------------------------------------------

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  // A passer-by stops at the cart, waits, gets the snack in a bubble and walks on (maybe eating on the way).
  private async serve(person: Person): Promise<void> {
    const index = this.taken.findIndex((busy) => !busy);
    if (index < 0 || this.destroyed) return;
    this.taken[index] = true;
    try {
      await person.walkTo(BUYER_SPOTS[index]);
      if (!person.active || this.destroyed) return;
      person.face(-1);
      await this.delay(Phaser.Math.Between(900, 1700));
      if (!person.active || this.destroyed) return;
      this.person.face(1);
      this.scene.tweens.add({ targets: this.holder, y: this.holder.y + 4, duration: 170, yoyo: true, repeat: 2 });
      await this.delay(900);
      if (!person.active || this.destroyed) return;
      this.showSnack(person, Math.random() < 0.55 ? 4800 : 1800);
    } finally {
      this.taken[index] = false;
    }
  }

  // The snack bubble over a buyer, following them for `ms` (they eat while walking on).
  private showSnack(person: Person, ms: number): void {
    const bubble = this.scene.add
      .image(person.x, person.y - 150 * depthScale(person.y), snackBubbleTexture(this.scene, this.spec.snack))
      .setScale(0)
      .setOrigin(0.5, 0.93)
      .setDepth(ROOM_FX_DEPTH - 30);
    this.scene.tweens.add({ targets: bubble, scale: SNACK_SCALE, duration: 260, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: bubble, alpha: 0, delay: ms, duration: 500, onComplete: () => bubble.destroy() });
    const follow = this.scene.time.addEvent({
      delay: 30,
      repeat: Math.ceil((ms + 500) / 30),
      callback: () => {
        if (person.active && bubble.active) bubble.setPosition(person.x, person.y - 150 * depthScale(person.y));
      },
    });
    this.timers.push(follow);
  }

  // --- Tap -------------------------------------------------------------------------------

  // The vendor waves and hops, a snack bubble pops over the cart with a sparkle.
  poke(): void {
    if (this.poking || this.destroyed) return;
    this.poking = true;
    const { scene, holder } = this;
    this.person.face(1);
    audio.play('coin', 0.7);
    scene.tweens.add({ targets: holder, y: holder.y - 16, duration: 170, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
    scene.tweens.add({ targets: holder, angle: { from: -5, to: 5 }, duration: 130, yoyo: true, repeat: 3, onComplete: () => holder.setAngle(0) });
    const at = { x: CART.x + this.spec.vendorDx, y: CART.y - 176 };
    const bubble = scene.add.image(at.x, at.y + 20, snackBubbleTexture(scene, this.spec.snack)).setScale(0).setOrigin(0.5, 0.93).setDepth(ROOM_FX_DEPTH - 25);
    scene.tweens.add({ targets: bubble, scale: 1, y: at.y, duration: 320, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: bubble, alpha: 0, y: at.y - 16, delay: 1500, duration: 400, onComplete: () => bubble.destroy() });
    sparkle(scene, at.x, at.y - 30, 0xffe08a, ROOM_FX_DEPTH);
    this.delay(950).then(() => (this.poking = false));
  }

  destroy(): void {
    this.destroyed = true;
    this.timers.forEach((timer) => timer.remove());
  }
}


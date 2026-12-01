import Phaser from 'phaser';
import { t, type TranslationKey } from '../../i18n';
import { FONT } from '../config';
import { addArt, paintTexture, radial } from './paint';
import {
  BOARD,
  BOARD_SLOTS,
  FRONT_ORIGIN,
  RAMP_ORIGIN,
  ROOF_SIGN,
  ROOF_SIGN_TEXTURE,
  ROOM_ORIGIN,
  cateringBubbleTexture,
  cateringCardTexture,
  hubFrontTexture,
  hubLightTexture,
  hubPlateTexture,
  PLATE,
  hubRampTexture,
  hubRoofSignTexture,
  hubRoomTexture,
  orderCardTexture,
} from './hubArt';
import { FRONT, HUB, HUB_PARKING, HUB_RAMP_X, HUB_SCOOTER_LANE, STREET, WORLD, type Point } from './layout';
import { SCOOTER, createScooter, type ScooterShell, type ScooterSprite } from './scooterArt';
import type { StreetLife } from './StreetLife';
import type { StreetTheme } from './streetThemes';
import type { CityTheme } from './themes';
import { ROOM_FX_DEPTH, confetti } from '../fx';

// Speeds in pixels per second: across the hub floor, over the apron and ramp, and along the road.
const FLOOR_SPEED = 170;
const RAMP_SPEED = 130;
const ROAD_SPEED = 300;
// Scooters parked in the hub: a few from the start, more with the level.
const PARKED_AT_START = 3;
const LEVELS_PER_PARKED = 5;

interface Glow {
  image: Phaser.GameObjects.Image;
  strength: number;
}

// The courier hub on the right plot: a garage built like the restaurant (see hubArt.ts) with scooters,
// a dispatch board and a catering order that pops up on it. RestaurantView sends couriers through it,
// and the scene turns a tapped catering order into a convoy.
export class CourierHub {
  private level = 0;
  // Couriers that need a bay of their own (at least this many bays hold a scooter).
  private couriers = 0;
  private built = false;
  // The pictures that carry the restaurant's name.
  private signDay: Phaser.GameObjects.Image | null = null;
  private signLit: Phaser.GameObjects.Image | null = null;
  private plate: Phaser.GameObjects.Image | null = null;
  private readonly art: Phaser.GameObjects.GameObject[] = [];
  private readonly glows: Glow[] = [];
  // The scooter parked in each bay (null: none there, or it is out on the road).
  private readonly parked: (ScooterSprite | null)[] = HUB_PARKING.map(() => null);
  private readonly away: boolean[] = HUB_PARKING.map(() => false);
  private readonly shells: ScooterShell[];
  private readonly cards: Phaser.GameObjects.Image[] = [];
  private order: { card: Phaser.GameObjects.Container; glow: Phaser.GameObjects.Image; bubble: Phaser.GameObjects.Container; tweens: Phaser.Tweens.Tween[] } | null = null;
  private readonly header: Phaser.GameObjects.Text[] = [];
  private pulse = 1;
  // The way traffic drives in the lane next to the curb (+1 to the right).
  readonly direction: 1 | -1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly theme: CityTheme,
    private readonly street: StreetTheme,
    streetLife: StreetLife,
    private name: string | null = null,
  ) {
    this.direction = streetLife.direction(0);
    const random = Phaser.Math.RND;
    this.shells = HUB_PARKING.map(() => random.pick([0, 1, 2]) as ScooterShell);
  }

  get isOpen(): boolean {
    return this.level > 0;
  }

  // The restaurant has a new name: the roof sign (day and night) and the brand plate by the door repaint.
  setName(name: string | null): void {
    this.name = name;
    if (!this.built || !this.signDay || !this.signLit || !this.plate) return;
    const swap = (image: Phaser.GameObjects.Image, key: string) => {
      const old = image.texture.key;
      if (old === key) return;
      image.setTexture(key);
      this.scene.textures.remove(old);
    };
    swap(this.signDay, hubRoofSignTexture(this.scene, false, name));
    swap(this.signLit, hubRoofSignTexture(this.scene, true, name));
    swap(this.plate, hubPlateTexture(this.scene, name));
  }

  // Builds the garage the first time the level is above zero (with a pop when it was just bought), then
  // keeps the parked scooters and the board's cards in step with the level.
  sync(level: number, animate: boolean, couriers = 0): void {
    if (level === this.level && couriers === this.couriers && this.built) return;
    this.couriers = couriers;
    const was = this.level;
    this.level = level;
    if (level <= 0) {
      this.art.forEach((object) => (object as Phaser.GameObjects.Image).setVisible(false));
      this.parked.forEach((sprite) => sprite?.container.setVisible(false));
      return;
    }
    if (!this.built) this.build();
    this.art.forEach((object) => (object as Phaser.GameObjects.Image).setVisible(true));
    this.syncParked();
    this.syncCards();
    if (animate && was === 0) this.opened();
  }

  private build(): void {
    this.built = true;
    const scene = this.scene;
    const add = <T extends Phaser.GameObjects.GameObject>(object: T): T => {
      this.art.push(object);
      return object;
    };
    // The roof sign stands behind the coping; the room, the front wall and the apron follow the restaurant's depths.
    this.signDay = add(addArt(scene, ROOF_SIGN.x, ROOF_SIGN.base, hubRoofSignTexture(scene, false, this.name), ROOF_SIGN_TEXTURE.ox, ROOF_SIGN_TEXTURE.oy).setDepth(-998.7));
    add(addArt(scene, ROOM_ORIGIN.x, ROOM_ORIGIN.y, hubRoomTexture(scene, this.theme), 0, 0).setDepth(-998.8));
    add(addArt(scene, FRONT_ORIGIN.x, FRONT_ORIGIN.y, hubFrontTexture(scene, this.street), 0, 0).setDepth(FRONT.faceTop));
    add(addArt(scene, RAMP_ORIGIN.x, RAMP_ORIGIN.y, hubRampTexture(scene, this.street), 0, 0).setDepth(-994));

    // The dispatch board's header and the ordinary order cards.
    const header = scene.add
      .text(BOARD.x, BOARD.y - BOARD.h / 2 + 23, t('hub.dispatch'), { fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: '#fff3d6' })
      .setOrigin(0.5)
      .setDepth(-998.7);
    this.header.push(header);
    add(header);
    BOARD_SLOTS.forEach((slot, i) => {
      const card = scene.add
        .image(slot.x, slot.y, orderCardTexture(scene, i))
        .setScale(0.5)
        .setAngle((i % 3) * 4 - 4)
        .setDepth(-998.7)
        .setVisible(false);
      this.cards.push(card);
      add(card);
    });

    // Night: the roof sign glows, the door and the board are lit, a pool of light lies in front of the opening.
    const glow = (image: Phaser.GameObjects.Image, strength: number) => {
      image.setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      this.glows.push({ image, strength });
      add(image);
    };
    this.signLit = addArt(scene, ROOF_SIGN.x, ROOF_SIGN.base, hubRoofSignTexture(scene, true, this.name), ROOF_SIGN_TEXTURE.ox, ROOF_SIGN_TEXTURE.oy).setDepth(6090);
    glow(this.signLit, 1);
    this.plate = add(addArt(scene, PLATE.x, PLATE.y, hubPlateTexture(scene, this.name), 0, 0).setDepth(FRONT.faceTop));
    const light = hubLightTexture(scene);
    glow(addArt(scene, HUB.doorX, 880, light, 150, 80).setDepth(6090).setScale(1.5), 0.8);
    glow(addArt(scene, 1478, 470, light, 150, 80).setDepth(6090).setScale(0.8), 0.9);
    glow(addArt(scene, BOARD.x, BOARD.y + 20, light, 150, 80).setDepth(6090).setScale(0.9, 1.3), 0.8);
    glow(addArt(scene, 1250, 540, light, 150, 80).setDepth(6090).setScale(0.9), 0.7);
  }

  // The garage pops in when it is bought: it grows from the plot with a spark of confetti.
  private opened(): void {
    confetti(this.scene, HUB.doorX, 640, ROOM_FX_DEPTH);
  }

  // Parked scooters in their bays: more with the level, and always enough for the couriers.
  private syncParked(): void {
    const wanted = this.bays;
    HUB_PARKING.forEach((spot, i) => {
      const sprite = this.parked[i];
      if (i >= wanted) {
        sprite?.container.setVisible(false);
        return;
      }
      if (sprite) {
        sprite.container.setVisible(!this.away[i]);
        return;
      }
      const created = createScooter(this.scene, spot.x, spot.y, false, this.shells[i]);
      created.face(1);
      created.container.setDepth(spot.y).setVisible(!this.away[i]);
      this.parked[i] = created;
      this.art.push(created.container);
    });
  }

  // How many bays hold a scooter (the first ones).
  get bays(): number {
    return Math.min(HUB_PARKING.length, Math.max(this.couriers, PARKED_AT_START + Math.floor(this.level / LEVELS_PER_PARKED)));
  }

  // Ordinary orders on the board: a few more with the level.
  private syncCards(): void {
    const shown = Math.min(this.cards.length, 2 + Math.floor(this.level / 4));
    this.cards.forEach((card, i) => card.setVisible(i < shown && !(this.order && i === 1)));
  }

  // Night light: lamps 0 to 1.
  setLamps(lamps: number, time: number): void {
    this.pulse = 0.94 + Math.sin(time / 700) * 0.06;
    this.glows.forEach(({ image, strength }) => image.setAlpha(lamps * strength * this.pulse));
  }

  // --- Scooters on the move --------------------------------------------------------------------

  // Moves a scooter in a straight line, spinning its wheels. Resolves on arrival (or when destroyed).
  private drive(sprite: ScooterSprite, to: Point, speed: number): Promise<void> {
    const from = { x: sprite.container.x, y: sprite.container.y };
    const distance = Phaser.Math.Distance.Between(from.x, from.y, to.x, to.y);
    if (distance < 1) return Promise.resolve();
    if (Math.abs(to.x - from.x) > 2) sprite.face(to.x > from.x ? 1 : -1);
    return new Promise((resolve) => {
      let last = from;
      this.scene.tweens.add({
        targets: sprite.container,
        x: to.x,
        y: to.y,
        duration: (distance / speed) * 1000,
        ease: 'Linear',
        onUpdate: () => {
          if (!sprite.container.active) return;
          const step = Phaser.Math.Distance.Between(last.x, last.y, sprite.container.x, sprite.container.y);
          last = { x: sprite.container.x, y: sprite.container.y };
          sprite.container.setDepth(sprite.container.y);
          sprite.wheels.forEach((wheel) => (wheel.rotation += (step * sprite.direction) / SCOOTER.wheelRadius));
        },
        onComplete: () => resolve(),
        onStop: () => resolve(),
      });
    });
  }

  // The road edge a scooter leaves through and the one it comes back in from (traffic flows one way).
  private get exitX(): number {
    return this.direction === 1 ? WORLD.right + 200 : WORLD.left - 200;
  }

  private get entryX(): number {
    return this.direction === 1 ? WORLD.left - 200 : WORLD.right + 200;
  }

  // A courier mounts the scooter in bay `slot` and rides out of the garage and off the screen along the road.
  // Resolves once the scooter has left the world (the caller waits out the delivery, then calls rideBack).
  async rideOut(slot: number, convoyBox = false): Promise<void> {
    const bay = HUB_PARKING[slot % HUB_PARKING.length];
    this.parked[slot % HUB_PARKING.length]?.container.setVisible(false);
    this.away[slot % HUB_PARKING.length] = true;
    const sprite = createScooter(this.scene, bay.x, bay.y, true, this.shells[slot % HUB_PARKING.length]);
    sprite.container.setDepth(bay.y);
    this.scene.tweens.add({ targets: sprite.container, scale: { from: 0.9, to: 1 }, duration: 160 });
    void convoyBox;
    await this.drive(sprite, { x: HUB_RAMP_X, y: FRONT.floorEnd - 70 }, FLOOR_SPEED);
    await this.drive(sprite, { x: HUB_RAMP_X, y: FRONT.faceBottom + 8 }, RAMP_SPEED);
    await this.drive(sprite, { x: HUB_RAMP_X, y: STREET.curb - 6 }, RAMP_SPEED);
    await this.drive(sprite, { x: HUB_RAMP_X + this.direction * 70, y: HUB_SCOOTER_LANE }, RAMP_SPEED + 40);
    await this.drive(sprite, { x: this.exitX, y: HUB_SCOOTER_LANE }, ROAD_SPEED);
    sprite.container.destroy();
  }

  // The scooter comes back along the road from the far edge, turns in at the ramp and parks in its bay.
  async rideBack(slot: number): Promise<void> {
    const index = slot % HUB_PARKING.length;
    const bay = HUB_PARKING[index];
    const sprite = createScooter(this.scene, this.entryX, HUB_SCOOTER_LANE, true, this.shells[index]);
    sprite.face(this.direction);
    sprite.container.setDepth(HUB_SCOOTER_LANE);
    await this.drive(sprite, { x: HUB_RAMP_X - this.direction * 70, y: HUB_SCOOTER_LANE }, ROAD_SPEED);
    await this.drive(sprite, { x: HUB_RAMP_X, y: STREET.curb - 6 }, RAMP_SPEED + 40);
    await this.drive(sprite, { x: HUB_RAMP_X, y: FRONT.faceBottom + 8 }, RAMP_SPEED);
    await this.drive(sprite, { x: HUB_RAMP_X, y: FRONT.floorEnd - 70 }, RAMP_SPEED);
    await this.drive(sprite, { x: bay.x, y: bay.y }, FLOOR_SPEED);
    sprite.container.destroy();
    this.away[index] = false;
    this.parked[index]?.container.setVisible(this.isOpen);
  }

  // Where a courier steps from the pass-through to mount: next to the bay (on the side the scooter faces away from).
  mountPoint(slot: number): Point {
    const bay = HUB_PARKING[slot % HUB_PARKING.length];
    return { x: bay.x - 8, y: bay.y + 34 };
  }

  // Number of free bays that hold a scooter right now (for a convoy).
  freeBays(): number[] {
    const indices: number[] = [];
    for (let i = 0; i < this.bays; i++) if (!this.away[i]) indices.push(i);
    return indices;
  }

  // A catering convoy: `count` scooters, one after another, ride out with their boxes and come back after a
  // while. Returns when the last one has left.
  async sendConvoy(count: number, returnAfterSeconds: number): Promise<void> {
    const free = this.freeBays();
    const slots = Phaser.Utils.Array.Shuffle(free).slice(0, count);
    // More scooters than free bays: the rest start from the empty bays.
    for (let i = 0; slots.length < count && i < HUB_PARKING.length; i++) if (!slots.includes(i) && !this.away[i]) slots.push(i);
    const rides = slots.map(
      (slot, i) =>
        new Promise<void>((done) => {
          this.scene.time.delayedCall(i * 520, () => {
            void this.rideOut(slot, true).then(() => {
              this.scene.time.delayedCall(returnAfterSeconds * 1000, () => void this.rideBack(slot).then(() => done()));
            });
          });
        }),
    );
    // Resolves at the first ride-out; the returns finish on their own.
    void Promise.all(rides);
    await new Promise<void>((resolve) => this.scene.time.delayedCall(slots.length * 520 + 1500, resolve));
  }

  // --- Catering orders -------------------------------------------------------------------------

  // Whether a catering order is on the board.
  get hasOrder(): boolean {
    return this.order !== null;
  }

  // The bubble's world position (above the garage), for the pointer at the screen's edge.
  get orderPoint(): Point {
    return { x: HUB.doorX, y: 190 };
  }

  // Puts a catering order on the board (a golden card pops up with a bounce, a bubble floats over the hub),
  // or takes it down. `name` is the flavour ("Wedding banquet").
  showOrder(flavor: string | null): void {
    if (!this.built) return;
    if (this.order) {
      const old = this.order;
      this.order = null;
      old.tweens.forEach((tween) => tween.remove());
      this.scene.tweens.add({
        targets: [old.card, old.glow, old.bubble],
        alpha: 0,
        scale: 0.6,
        duration: 220,
        onComplete: () => {
          old.card.destroy();
          old.glow.destroy();
          old.bubble.destroy();
        },
      });
      this.syncCards();
    }
    if (flavor === null) return;
    const scene = this.scene;
    const name = t(`catering.${flavor}` as TranslationKey);
    // The glowing ticket.
    const glowKey = paintTexture(scene, 'hub-ticket-glow', 260, 200, (ctx) => {
      ctx.fillStyle = radial(ctx, 130, 100, 0, 130, [
        [0, 'rgba(255,222,120,0.85)'],
        [0.5, 'rgba(255,200,90,0.35)'],
        [1, 'rgba(255,190,80,0)'],
      ]);
      ctx.fillRect(0, 0, 260, 200);
    });
    const glow = addArt(scene, BOARD.x, BOARD.y + 12, glowKey, 130, 100).setDepth(-998.62).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9);
    const ticket = scene.add.image(0, 0, cateringCardTexture(scene)).setScale(0.5);
    const label = scene.add
      .text(0, -29, name, { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: '#ffffff', stroke: '#8a2a14', strokeThickness: 3 })
      .setOrigin(0.5);
    label.setScale(Math.min(1, 140 / Math.max(label.width, 1)));
    const card = scene.add.container(BOARD.x, BOARD.y + 14, [ticket, label]).setDepth(-998.6);
    // The bubble over the garage.
    const bubbleImage = scene.add.image(0, 0, cateringBubbleTexture(scene)).setScale(0.8).setOrigin(0.5, 0.86);
    const bubble = scene.add.container(this.orderPoint.x, this.orderPoint.y, [bubbleImage]).setDepth(ROOM_FX_DEPTH - 20);
    const tweens: Phaser.Tweens.Tween[] = [];
    card.setScale(0);
    bubble.setScale(0);
    scene.tweens.add({ targets: card, scale: 1, duration: 520, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: bubble, scale: 1, duration: 520, ease: 'Back.easeOut', delay: 120 });
    tweens.push(scene.tweens.add({ targets: card, scale: { from: 1, to: 1.07 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 600 }));
    tweens.push(scene.tweens.add({ targets: glow, alpha: { from: 0.9, to: 0.45 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    tweens.push(scene.tweens.add({ targets: bubble, y: this.orderPoint.y - 10, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 600 }));
    this.order = { card, glow, bubble, tweens };
    this.syncCards();
  }

  // Whether a world point is on the hub (a tap there takes the catering order).
  covers(point: Point): boolean {
    return point.x >= HUB.plotLeft && point.x <= HUB.plotRight && point.y >= 120 && point.y <= FRONT.faceBottom + 40;
  }

  destroy(): void {
    this.showOrder(null);
  }
}

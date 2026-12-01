import Phaser from 'phaser';
import { farmDeliveryGap } from '../../core/economy';
import { t } from '../../i18n';
import { audio } from '../audio';
import { FONT } from '../config';
import { ROOM_FX_DEPTH, sparkle } from '../fx';
import {
  ASK_ART,
  BACK_TOP,
  BED_ART,
  CRATES_ART,
  HOUSE_TEXTURE,
  INSIDE,
  PLANT_ART,
  SIGN_ART,
  WHEELBARROW_ART,
  BARREL_ART,
  type PlantKind,
  backdropTexture,
  barrelTexture,
  basketBubbleTexture,
  bedTexture,
  cratesTexture,
  farmAskSignTexture,
  farmSignTexture,
  fenceTexture,
  frameTexture,
  gateTexture,
  glassTexture,
  growGlowTexture,
  interiorTexture,
  plantTexture,
  gableY,
  growSpillTexture,
  wateringCanTexture,
  wheelbarrowTexture,
  GATE,
} from './farmArt';
import { FARM_DOOR_X, FARM_FARMER, FARM_HOUSE, FARM_PLOT, type Point } from './layout';
import { ART_RES, addArt } from './paint';
import type { StreetTheme } from './streetThemes';
import { Person, type PersonLook } from './Person';
import { FACE_BOTTOM } from './plotArt';

// The urban farm (GDD 13). The plot past the courier hub is a neglected yard with a glass greenhouse falling apart
// (missing panes, weeds, a padlock on the door) until the pantry is good enough for a partner; then a "PARTNER?" board
// hangs over the door. After the partnership the greenhouse is whole, the beds fill with crops as the farm levels up
// (more planted at levels 1, 10, 25 and 40), a farmer in overalls waters and picks, a signboard with the restaurant's
// emblem stands in the yard and crates are stacked by the door. Plants sway. At night soft pink-violet grow lights glow
// in the greenhouse. While the doors are open a farmhand pushes a cart of crates to the restaurant's pantry every
// minute or two (the view runs that walk, see RestaurantView.runFarmDelivery). Tapping the farm makes the farmer hop
// with a basket bubble (no reward).

// Depths: the plot's layers are far behind everything (negative); the yard's things sort by their feet like people.
const DEPTH = { back: -999.6, interior: -999.4, back_plants: -999.3, front_plants: -999.2, glass: -999.1, frame: -999.0, fence: FACE_BOTTOM - 4, glow: 6090, sign: FACE_BOTTOM + 60 };
// The levels at which more of the farm is planted.
export const FARM_STAGES = [1, 10, 25, 40] as const;
const FIRST_DELIVERY_SECONDS = 8;
const FARMER_SPEED = 80;

export const FARMER_LOOK: PersonLook = {
  skin: 0xd9a27a,
  hair: 0x6b4630,
  hairStyle: 'short',
  female: false,
  shirt: 0xd8452b,
  pants: 0x2c5084,
  outfit: { body: 'overalls', head: 'strawHat' },
};
export const FARMHAND_LOOK: PersonLook = {
  skin: 0xf3c29b,
  hair: 0x8a3a24,
  hairStyle: 'ponytail',
  female: true,
  shirt: 0xf5c342,
  pants: 0x2c5084,
  outfit: { body: 'overalls', head: 'strawHat' },
};

interface Slot {
  kind: PlantKind;
  x: number;
  y: number;
  // The farm level that plants it.
  level: number;
  // Which layer it grows in: inside (back or front row) or in the yard, sorted by its feet.
  where: 'back' | 'front' | 'yard';
  // Drawn this much bigger than its texture (the vines are sized to fit under the gable).
  scale: number;
}

// Everything that grows, by where it stands. The beds stay empty (soil) until their level. Inside the greenhouse the
// vines stand in two rows either side of the aisle (offsets from the door), as tall as the gable above them allows.
const VINES: [number, number][] = [[135, 1], [80, 10], [190, 25], [245, 40]];
const LOW: [PlantKind, number, number][] = [['lettuce', 110, 1], ['herbs', 110, 10], ['pepper', 170, 10], ['lettuce', 170, 25], ['herbs', 225, 25], ['pepper', 225, 40]];
const INSIDE_SLOTS: Slot[] = [
  ...VINES.flatMap(([offset, level]) =>
    ([-1, 1] as const).map((side): Slot => {
      const x = FARM_DOOR_X + side * offset;
      const room = INSIDE.backBed - gableY(x) - 26;
      return { kind: 'tomato', x, y: INSIDE.backBed - 2, level, where: 'back', scale: Math.min(1.4, Math.max(0.9, room / (PLANT_ART.tomato.oy - 4))) };
    }),
  ),
  ...LOW.map(([kind, offset, level], i): Slot => ({ kind, x: FARM_DOOR_X + (i % 2 === 0 ? -1 : 1) * offset, y: INSIDE.frontBed - 2, level, where: 'front', scale: 1.2 })),
];
const SLOTS: Slot[] = [
  ...INSIDE_SLOTS,
  // The yard: three raised beds and a patch of pumpkins and sunflowers.
  { kind: 'carrot', x: 1890, y: 1088, level: 1, where: 'yard', scale: 1 },
  { kind: 'cabbage', x: 2005, y: 1088, level: 10, where: 'yard', scale: 1 },
  { kind: 'lettuce', x: 2440, y: 1092, level: 25, where: 'yard', scale: 1 },
  { kind: 'sunflower', x: 2430, y: 990, level: 10, where: 'yard', scale: 1.15 },
  { kind: 'sunflower', x: 2478, y: 984, level: 25, where: 'yard', scale: 1.15 },
  { kind: 'sunflower', x: 2522, y: 992, level: 40, where: 'yard', scale: 1.15 },
  { kind: 'pumpkin', x: 2436, y: 1052, level: 10, where: 'yard', scale: 1 },
  { kind: 'pumpkin', x: 2488, y: 1046, level: 25, where: 'yard', scale: 1 },
  { kind: 'pumpkin', x: 2518, y: 1040, level: 40, where: 'yard', scale: 1 },
];
// Raised beds in the yard (their feet), and where the weeds grow before the partnership.
const YARD_BEDS: Point[] = [
  { x: 1890, y: 1116 },
  { x: 2005, y: 1116 },
  { x: 2440, y: 1120 },
];
const WEED_SPOTS: Point[] = [
  ...YARD_BEDS.map((p) => ({ x: p.x, y: p.y - 28 })),
  { x: 2440, y: 1050 },
  { x: 2490, y: 1030 },
  { x: 1950, y: 1050 },
  { x: 2250, y: 1070 },
  // Inside the neglected greenhouse.
  { x: FARM_DOOR_X - 150, y: INSIDE.backBed - 2 },
  { x: FARM_DOOR_X + 160, y: INSIDE.backBed - 2 },
  { x: FARM_DOOR_X - 140, y: INSIDE.frontBed - 2 },
  { x: FARM_DOOR_X + 140, y: INSIDE.frontBed - 2 },
];
// Where the farmer stands to work: in front of each bed and in the pumpkin patch, and by the door.
const WORK_SPOTS: { at: Point; face: -1 | 1; level: number }[] = [
  { at: { x: 1890, y: 1142 }, face: 1, level: 1 },
  { at: { x: 2005, y: 1142 }, face: -1, level: 10 },
  { at: { x: 2440, y: 1146 }, face: 1, level: 25 },
  { at: { x: 2436, y: 1092 }, face: 1, level: 10 },
  { at: { x: FARM_DOOR_X + 4, y: 1040 }, face: 1, level: 1 },
];
const CRATES_AT: Point = { x: FARM_DOOR_X + 88, y: 1034 };
const BARREL_AT: Point = { x: FARM_HOUSE.left - 6, y: FARM_HOUSE.base + 40 };
const WHEELBARROW_AT: Point = { x: 1950, y: 1056 };

export interface FarmHooks {
  // Runs one produce delivery to the restaurant's pantry (the walk along the street); resolves when the farmhand is home.
  deliver(): Promise<void>;
}

export class Farm {
  private level = -1;
  private open = true;
  private wasOpen = true;
  private built = false;
  private askBuilt = false;
  private readonly askArt: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[] = [];
  private readonly closedArt: Phaser.GameObjects.Image[] = [];
  private readonly openArt: Phaser.GameObjects.GameObject[] = [];
  private readonly plants: { slot: Slot; image: Phaser.GameObjects.Image; shown: boolean; sway: Phaser.Tweens.Tween }[] = [];
  private glow: Phaser.GameObjects.Image | null = null;
  private yardGlow: Phaser.GameObjects.Image | null = null;
  private farmer: Person | null = null;
  private nextDelivery = FIRST_DELIVERY_SECONDS;
  private delivering = false;
  private poking = false;
  private destroyed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: FarmHooks,
    street: StreetTheme,
  ) {
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => (this.destroyed = true));
    // The plot's back wall and yard are there from the start; so is the neglected greenhouse.
    addArt(scene, FARM_PLOT.left, BACK_TOP, backdropTexture(scene, street), 0, 0).setDepth(DEPTH.back);
    this.buildClosed();
    // The wheelbarrow and the barrel stand in the yard in both states.
    addArt(scene, WHEELBARROW_AT.x, WHEELBARROW_AT.y, wheelbarrowTexture(scene), WHEELBARROW_ART.ox, WHEELBARROW_ART.oy).setDepth(WHEELBARROW_AT.y);
    addArt(scene, BARREL_AT.x, BARREL_AT.y, barrelTexture(scene), BARREL_ART.ox, BARREL_ART.oy).setDepth(BARREL_AT.y);
    // The raised beds of the yard.
    YARD_BEDS.forEach((bed) => addArt(scene, bed.x, bed.y, bedTexture(scene), BED_ART.ox, BED_ART.oy).setDepth(bed.y));
  }

  get isOpen(): boolean {
    return this.level > 0;
  }

  // Whether a world point is on the farm (a tap there pokes the farmer).
  covers(point: Point): boolean {
    return point.x >= FARM_PLOT.left && point.x <= FARM_PLOT.right && point.y >= 560 && point.y <= FACE_BOTTOM + 40;
  }

  // level: the partnership; unlocked: whether the invitation shows (the pantry's supplier is good enough).
  sync(level: number, unlocked: boolean, animate: boolean): void {
    const was = this.level;
    const askOn = level <= 0 && unlocked;
    if (askOn && !this.askBuilt) this.buildAsk();
    this.askArt.forEach((item) => item.setVisible(askOn));
    if (level === was) return;
    this.level = level;
    if (level > 0 && !this.built) this.buildOpen();
    const on = level > 0;
    this.closedArt.forEach((image) => image.setVisible(!on));
    this.openArt.forEach((object) => (object as Phaser.GameObjects.Image).setVisible(on));
    this.applyPlants(animate && was > 0);
    this.applyHours();
    if (on && animate && was <= 0) this.opened();
    if (on) this.nextDelivery = animate && was <= 0 ? 10 : FIRST_DELIVERY_SECONDS;
  }

  // The neglected plot: the greenhouse with missing panes, the chained gate and weeds over the beds.
  private buildClosed(): void {
    const { scene } = this;
    const add = (image: Phaser.GameObjects.Image) => {
      this.closedArt.push(image);
      return image;
    };
    add(addArt(scene, HOUSE_TEXTURE.x, HOUSE_TEXTURE.y, interiorTexture(scene, true), 0, 0).setDepth(DEPTH.interior));
    add(addArt(scene, HOUSE_TEXTURE.x, HOUSE_TEXTURE.y, glassTexture(scene, true), 0, 0).setDepth(DEPTH.glass));
    add(addArt(scene, HOUSE_TEXTURE.x, HOUSE_TEXTURE.y, frameTexture(scene, true), 0, 0).setDepth(DEPTH.frame));
    add(addArt(scene, FARM_PLOT.left, FACE_BOTTOM - 70 - 0, fenceTexture(scene, true), 0, 0).setDepth(DEPTH.fence));
    add(addArt(scene, GATE.from, FACE_BOTTOM - 70, gateTexture(scene), 0, 0).setDepth(DEPTH.fence + 0.1));
    WEED_SPOTS.forEach((spot, i) => {
      const inside = spot.y < 1000;
      const image = add(addArt(scene, spot.x, spot.y, plantTexture(scene, 'weeds'), PLANT_ART.weeds.ox, PLANT_ART.weeds.oy).setDepth(inside ? DEPTH.back_plants : spot.y));
      this.sway(image, 2.4, i);
    });
  }

  private buildAsk(): void {
    this.askBuilt = true;
    const { scene } = this;
    const x = FARM_DOOR_X;
    const y = FARM_HOUSE.eave + 12;
    const board = addArt(scene, x, y, farmAskSignTexture(scene), ASK_ART.w / 2, 0).setDepth(DEPTH.sign);
    const label = scene.add
      .text(x + 12, y + 46, t('farm.partner'), { fontFamily: FONT, fontSize: '25px', color: '#1f4a14', stroke: '#f2ffd0', strokeThickness: 3, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(DEPTH.sign + 1);
    label.setScale(Math.min(1, (ASK_ART.w - 78) / label.width));
    const base = label.scaleX;
    scene.tweens.add({ targets: label, scale: { from: base, to: base * 1.08 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: board, angle: { from: -1.6, to: 1.6 }, duration: 2300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.askArt.push(board, label);
  }

  // A plant (or weed) that sways gently about its base.
  private sway(image: Phaser.GameObjects.Image, amount: number, index: number): Phaser.Tweens.Tween {
    image.setAngle(-amount);
    return this.scene.tweens.add({
      targets: image,
      angle: amount,
      duration: 1700 + ((index * 337) % 1400),
      delay: (index * 211) % 1600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private buildOpen(): void {
    this.built = true;
    const { scene } = this;
    const add = <T extends Phaser.GameObjects.GameObject>(object: T): T => {
      this.openArt.push(object);
      return object;
    };
    add(addArt(scene, HOUSE_TEXTURE.x, HOUSE_TEXTURE.y, interiorTexture(scene, false), 0, 0).setDepth(DEPTH.interior));
    SLOTS.forEach((slot, i) => {
      const art = PLANT_ART[slot.kind];
      const depth = slot.where === 'back' ? DEPTH.back_plants : slot.where === 'front' ? DEPTH.front_plants : slot.y;
      const image = add(addArt(scene, slot.x, slot.y, plantTexture(scene, slot.kind), art.ox, art.oy).setDepth(depth));
      image.setScale(image.scaleX * slot.scale);
      const tall = slot.kind === 'tomato' || slot.kind === 'sunflower';
      this.plants.push({ slot, image, shown: false, sway: this.sway(image, tall ? 1.3 : 2.2, i) });
    });
    add(addArt(scene, HOUSE_TEXTURE.x, HOUSE_TEXTURE.y, glassTexture(scene, false), 0, 0).setDepth(DEPTH.glass));
    add(addArt(scene, HOUSE_TEXTURE.x, HOUSE_TEXTURE.y, frameTexture(scene, false), 0, 0).setDepth(DEPTH.frame));
    add(addArt(scene, FARM_PLOT.left, FACE_BOTTOM - 70, fenceTexture(scene, false), 0, 0).setDepth(DEPTH.fence));
    // The signboard in the yard, with the farm's name on it, and crates by the door.
    const sx = FARM_DOOR_X + 160;
    const sy = FACE_BOTTOM - 22;
    add(addArt(scene, sx, sy, farmSignTexture(scene), SIGN_ART.ox, SIGN_ART.oy).setDepth(sy));
    const label = add(
      scene.add
        .text(sx + 22, sy - SIGN_ART.oy + 60, t('farm.sign'), {
          fontFamily: FONT,
          fontSize: '28px',
          color: '#fff1c2',
          stroke: '#3a2208',
          strokeThickness: 5,
          fontStyle: 'bold',
          align: 'center',
          wordWrap: { width: 120 },
        })
        .setOrigin(0.5)
        .setDepth(sy + 0.2),
    );
    label.setScale(Math.min(1, 100 / label.width, 50 / label.height));
    add(addArt(scene, CRATES_AT.x, CRATES_AT.y, cratesTexture(scene), CRATES_ART.ox, CRATES_ART.oy).setDepth(CRATES_AT.y));
    // The grow lights' glow (added light, strength set from the day): inside the glass, and spilling over the yard and the pavement.
    this.glow = add(addArt(scene, HOUSE_TEXTURE.x, HOUSE_TEXTURE.y, growGlowTexture(scene), 0, 0).setDepth(DEPTH.glow).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
    this.yardGlow = add(addArt(scene, FARM_DOOR_X, FACE_BOTTOM + 40, growSpillTexture(scene), (FARM_HOUSE.right - FARM_HOUSE.left + 300) / 2, 150).setDepth(DEPTH.glow).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
    // The farmer in the yard.
    const farmer = new Person(scene, FARM_FARMER.x, FARM_FARMER.y, 'waiter', FARMER_LOOK);
    farmer.busy = true;
    this.farmer = farmer;
    void this.farmerLoop();
  }

  // Shows the plants the farm's level has planted; with `animate`, new ones pop out of the soil.
  private applyPlants(animate: boolean): void {
    this.plants.forEach((plant) => {
      const want = this.level >= plant.slot.level;
      if (want === plant.shown) return;
      plant.shown = want;
      plant.image.setVisible(want && this.level > 0);
      if (want && animate) {
        const scale = plant.image.scaleX;
        plant.image.setScale(0, 0);
        this.scene.tweens.add({ targets: plant.image, scaleX: scale, scaleY: scale, duration: 520, delay: Phaser.Math.Between(0, 300), ease: 'Back.easeOut' });
        sparkle(this.scene, plant.slot.x, plant.slot.y - 30, 0xb8f08a, ROOM_FX_DEPTH);
      }
    });
    this.plants.forEach((plant) => plant.image.setVisible(plant.shown && this.level > 0));
  }

  private opened(): void {
    const at = { x: FARM_DOOR_X, y: FARM_HOUSE.base - 60 };
    sparkle(this.scene, at.x, at.y, 0xb8f08a, ROOM_FX_DEPTH);
    sparkle(this.scene, at.x - 120, at.y + 20, 0xffffff, ROOM_FX_DEPTH);
    sparkle(this.scene, at.x + 120, at.y + 20, 0xffffff, ROOM_FX_DEPTH);
    this.openArt.forEach((object) => {
      const image = object as Phaser.GameObjects.Image;
      if (image === this.glow || image === this.yardGlow || !('alpha' in image)) return;
      image.setAlpha(0);
      this.scene.tweens.add({ targets: image, alpha: 1, duration: 800 });
    });
  }

  // The restaurant's hours: the farmer works only while the doors are open, and a delivery goes out at every opening.
  setOpenHours(open: boolean): void {
    this.open = open;
    this.applyHours();
    if (open && !this.wasOpen && this.level > 0) this.nextDelivery = FIRST_DELIVERY_SECONDS;
    this.wasOpen = open;
  }

  private applyHours(): void {
    this.farmer?.setVisible(this.level > 0 && this.open);
  }

  // Light of the day: lamps (0 to 1 at night). The grow lights glow pink-violet from dusk to dawn, also while closed.
  setLamps(lamps: number, time: number): void {
    const flicker = 0.95 + 0.05 * Math.sin(time / 330) * Math.sin(time / 910 + 0.7);
    const on = this.level > 0 ? lamps : 0;
    this.glow?.setAlpha(on * 0.9 * flicker);
    this.yardGlow?.setAlpha(on * 0.75 * flicker);
    this.farmer?.animate(time);
  }

  // Counts down to the next crate while the doors are open and the pantry has stock; called every frame.
  update(seconds: number, ready: boolean): void {
    if (this.level <= 0 || !this.open || this.delivering || this.destroyed) return;
    this.nextDelivery -= seconds;
    if (this.nextDelivery > 0) return;
    // An empty pantry has nothing to be topped up: look again in a few seconds.
    if (!ready) {
      this.nextDelivery = 5;
      return;
    }
    this.nextDelivery = farmDeliveryGap(this.level) * (0.9 + Math.random() * 0.2);
    this.runDelivery();
  }

  // Dev: send a crate right away.
  deliverNow(): void {
    if (this.level > 0 && !this.delivering) this.runDelivery();
  }

  private runDelivery(): void {
    this.delivering = true;
    void this.hooks
      .deliver()
      .catch(() => {})
      .finally(() => (this.delivering = false));
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  // The farmer goes from bed to bed, waters and picks, now and then stops by the door. Walks at a calm pace.
  private async farmerLoop(): Promise<void> {
    const farmer = this.farmer;
    if (!farmer) return;
    const alive = () => !this.destroyed && farmer.active;
    let last = -1;
    while (alive()) {
      if (this.level <= 0 || !this.open) {
        await this.delay(1000);
        continue;
      }
      const options = WORK_SPOTS.map((spot, i) => ({ spot, i })).filter(({ spot, i }) => this.level >= spot.level && i !== last);
      if (options.length === 0) {
        await this.delay(1000);
        continue;
      }
      const pick = Phaser.Utils.Array.GetRandom(options);
      last = pick.i;
      await farmer.walkTo(pick.spot.at, FARMER_SPEED);
      if (!alive()) return;
      farmer.face(pick.spot.face);
      if (pick.i === WORK_SPOTS.length - 1) await this.delay(Phaser.Math.Between(1500, 3000));
      else if (Math.random() < 0.65) await this.water(pick.spot.face);
      else await this.pick(pick.spot);
      await this.delay(Phaser.Math.Between(800, 2200));
    }
  }

  // Waters the bed in front: the can tips and drops fall onto the plants, which sway a little harder.
  private async water(dir: -1 | 1): Promise<void> {
    const farmer = this.farmer;
    if (!farmer) return;
    const { scene } = this;
    const can = scene.add.image(dir * 10, -6, wateringCanTexture(scene)).setScale(1 / ART_RES).setOrigin(14 / 60, 22 / 40).setFlipX(dir < 0);
    farmer.hands.add(can);
    const spout = () => ({ x: farmer.x + dir * 52 * farmer.scaleX, y: farmer.y - 70 * farmer.scaleX });
    scene.tweens.add({ targets: can, angle: dir * 28, duration: 350, ease: 'Sine.easeOut' });
    await this.delay(350);
    for (let i = 0; i < 14 && !this.destroyed && farmer.active; i++) {
      const from = spout();
      const drop = scene.add.ellipse(from.x + Phaser.Math.Between(-3, 3), from.y, 4, 7, 0x6fc4f0, 0.85).setDepth(farmer.depth + 1);
      scene.tweens.add({
        targets: drop,
        x: drop.x + dir * Phaser.Math.Between(6, 24),
        y: farmer.y - 4 + Phaser.Math.Between(-6, 16),
        alpha: 0.2,
        duration: 480,
        ease: 'Quad.easeIn',
        onComplete: () => drop.destroy(),
      });
      await this.delay(110);
    }
    scene.tweens.add({ targets: can, angle: 0, duration: 250 });
    await this.delay(260);
    farmer.hands.remove(can, true);
  }

  // Picks something: a stoop (a hop), and a little leaf or fruit pops up.
  private async pick(spot: { at: Point; face: -1 | 1 }): Promise<void> {
    const farmer = this.farmer;
    if (!farmer) return;
    const { scene } = this;
    scene.tweens.add({ targets: farmer, y: farmer.y + 6, duration: 240, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
    await this.delay(500);
    if (this.destroyed || !farmer.active) return;
    const color = Phaser.Utils.Array.GetRandom([0xe0392b, 0xec8a2a, 0x82c85a]);
    const item = scene.add.ellipse(spot.at.x + spot.face * 26, farmer.y - 40, 12, 12, color).setDepth(farmer.depth + 1).setStrokeStyle(2, 0x000000, 0.25);
    scene.tweens.add({ targets: item, y: item.y - 28, alpha: 0, duration: 800, ease: 'Sine.easeOut', onComplete: () => item.destroy() });
    audio.play('coin', 0.35);
    await this.delay(500);
  }

  // A tap on the farm: the farmer hops and a basket of vegetables pops up in a bubble (no reward).
  poke(): void {
    const farmer = this.farmer;
    if (this.poking || this.destroyed || this.level <= 0 || !farmer || !this.open) return;
    this.poking = true;
    const { scene } = this;
    audio.play('coin', 0.6);
    scene.tweens.add({ targets: farmer, y: farmer.y - 18, duration: 170, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
    for (let i = 0; i < 6; i++) {
      const leafPiece = scene.add.ellipse(farmer.x + Phaser.Math.Between(-16, 16), farmer.y - 80, 10, 5, 0x82c85a, 0.9).setDepth(ROOM_FX_DEPTH - 30);
      scene.tweens.add({
        targets: leafPiece,
        x: leafPiece.x + Phaser.Math.Between(-46, 46),
        y: leafPiece.y - Phaser.Math.Between(20, 60),
        angle: Phaser.Math.Between(-120, 120),
        alpha: 0,
        duration: 900,
        delay: i * 30,
        ease: 'Sine.easeOut',
        onComplete: () => leafPiece.destroy(),
      });
    }
    const at = { x: farmer.x, y: farmer.y - 170 };
    const bubble = scene.add.image(at.x, at.y + 20, basketBubbleTexture(scene)).setScale(0).setOrigin(0.5, 0.93).setDepth(ROOM_FX_DEPTH - 25);
    scene.tweens.add({ targets: bubble, scale: 1, y: at.y, duration: 300, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: bubble, alpha: 0, y: at.y - 16, delay: 1500, duration: 400, onComplete: () => bubble.destroy() });
    void this.delay(950).then(() => (this.poking = false));
  }
}

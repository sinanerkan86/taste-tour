import Phaser from 'phaser';
import { t } from '../../i18n';
import { FONT } from '../config';
import { CROSSWALK, DRIVEWAYS, LOT, LOT_SLOTS, PAINTED, STREET, VALET_DROP, WALK_LANES, WING_DRIVEWAYS, WING_RANGE, WING_SLOTS, type Point } from './layout';
import { addLotClosed, addLotGround, addLotWall, coneTexture, parkingSignTexture, valetStandTexture, WALL_TOP } from './lot';
import { ART_RES, addArt } from './paint';
import { streetLampTexture, streetTreeTexture } from './street';
import {
  CANOPY,
  CANOPY_ART,
  CHARGER_ART,
  EV_CHARGERS,
  KIOSK,
  KIOSK_ART,
  LAMP_Y,
  WING_GROUND_TOP,
  WING_LAMPS,
  WING_SIGN,
  WING_TREES,
  WING_TREE_Y,
  evCableTexture,
  evChargerTexture,
  kioskTexture,
  solarCanopyTexture,
  wingGroundTexture,
  wingLampGlowTexture,
  wingSignTexture,
} from './wingArt';
import { Person } from './Person';
import type { StreetLife, Vehicle } from './StreetLife';
import type { StreetTheme } from './streetThemes';
import { hasFrontView, vehicleFrontArt } from './vehicles';

// The parking lot across the street, run like the rest of the scene: cars leave the far lane at
// the entry driveway, drive along the one-way aisle and turn into a free slot (facing the
// viewer). Their passengers get out, walk to the zebra, wait for the traffic to stop and cross
// to the restaurant's pavement, where RestaurantView takes them in as customers. After a while
// the car backs out, drives on to the exit driveway and joins the traffic again.
// With valet service the car stops at the valet stand instead: the guests step out right there
// and a valet parks the car (and brings it back when it leaves).

// Slots: the lot's own six, then the left wing's three, then the right wing's three.
const SLOT_XS: number[] = [...LOT_SLOTS, ...WING_SLOTS.left, ...WING_SLOTS.right];
const WING_FIRST = { left: LOT_SLOTS.length, right: LOT_SLOTS.length + WING_SLOTS.left.length } as const;
type Zone = 0 | 1 | 2;
const LANE = 1;
// Open slots grow with the lot's level.
const SLOTS_AT_START = 2;
const LEVELS_PER_SLOT = 10;
const AISLE_SPEED = 190;
const VALET_SPEED = 240;
const STAY_SECONDS = { min: 28, max: 55 };
// Parked cars are drawn a little smaller so they fit their slots.
const PARKED_SCALE = 0.86;
const WALK_X = (CROSSWALK.left + CROSSWALK.right) / 2;

interface Car {
  vehicle: Vehicle;
  front: Phaser.GameObjects.Image | null;
}

export interface LotHooks {
  addPerson: (person: Person) => Person;
  removePerson: (person: Person) => void;
  // A passenger has crossed the street and stands on the restaurant's pavement.
  onArrived: (person: Person) => void;
}

// A valet stand with its attendant, one per zone of the lot once valet service is bought and the zone is open.
interface Station {
  stand: Phaser.GameObjects.Image;
  attendant: Person;
}

interface WingArt {
  images: Phaser.GameObjects.GameObject[];
  built: boolean;
}

export function openSlotCount(level: number): number {
  return level <= 0 ? 0 : Math.min(LOT_SLOTS.length, SLOTS_AT_START + Math.floor(level / LEVELS_PER_SLOT));
}

export class ParkingLot {
  private level = -1;
  private valet = false;
  // Which car (or a car on its way) holds each slot.
  private readonly slots: (Car | 'reserved' | null)[] = SLOT_XS.map(() => null);
  private readonly decor: Phaser.GameObjects.GameObject[] = [];
  private closed: Phaser.GameObjects.Image[] | null = null;
  private wings = -1;
  private readonly stations: (Station | null)[] = [null, null, null];
  // Per wing: the fenced plot with its sign while it is locked, and the decor once it is open.
  private readonly wingClosed: Record<'left' | 'right', Phaser.GameObjects.GameObject[]> = { left: [], right: [] };
  private readonly wingArt: Record<'left' | 'right', WingArt> = { left: { images: [], built: false }, right: { images: [], built: false } };
  private readonly lampGlows: { image: Phaser.GameObjects.Image; strength: number }[] = [];
  private readonly evGlows: Phaser.GameObjects.Image[] = [];
  // The charging cable (and its glowing plug) on each car parked in the EV corner.
  private readonly cables = new Map<number, Phaser.GameObjects.GameObject[]>();
  private lampsBuilt = false;
  // One car moves along the aisle at a time; the others wait their turn.
  private aisleBusy = false;
  private readonly aisleQueue: (() => void)[] = [];
  readonly direction: 1 | -1;
  private destroyed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly street: StreetTheme,
    private readonly streetLife: StreetLife,
    private readonly hooks: LotHooks,
  ) {
    this.direction = streetLife.direction(LANE);
    addLotGround(scene, this.direction);
    addLotWall(scene, street).forEach((image) => image.setDepth(WALL_TOP + 10));
    const signX = this.direction === 1 ? DRIVEWAYS.left.to + 30 : DRIVEWAYS.right.from - 30;
    addArt(scene, signX, LOT.top + 40, parkingSignTexture(scene), 40, 160).setDepth(LOT.top + 40);
  }

  private zoneOf(slot: number): Zone {
    return slot < WING_FIRST.left ? 0 : slot < WING_FIRST.right ? 1 : 2;
  }

  // Cars turn in at the lot's own entry driveway, except for the wing that lies ahead of it in the direction of
  // travel, which has a driveway of its own (and likewise for leaving).
  private entryFor(slot: number): { from: number; to: number } {
    const zone = this.zoneOf(slot);
    if (this.direction === 1 && zone === 1) return WING_DRIVEWAYS.left;
    if (this.direction === -1 && zone === 2) return WING_DRIVEWAYS.right;
    return this.direction === 1 ? DRIVEWAYS.left : DRIVEWAYS.right;
  }

  private exitFor(slot: number): { from: number; to: number } {
    const zone = this.zoneOf(slot);
    if (this.direction === 1 && zone === 2) return WING_DRIVEWAYS.right;
    if (this.direction === -1 && zone === 1) return WING_DRIVEWAYS.left;
    return this.direction === 1 ? DRIVEWAYS.right : DRIVEWAYS.left;
  }

  // Where guests get out of the car with valet service: before the zone's slots in the direction of travel.
  private dropXOf(zone: Zone): number {
    if (zone === 0) return this.direction === 1 ? VALET_DROP.left : VALET_DROP.right;
    if (zone === 1) return this.direction === 1 ? -600 : -60;
    return this.direction === 1 ? 1130 : 1600;
  }

  // The valet's spot at the top edge of the lot, beside the stand.
  private standSpotOf(zone: Zone): Point {
    return { x: this.dropXOf(zone) + this.direction * 30, y: LOT.top + 62 };
  }

  private zoneOpen(zone: Zone): boolean {
    return this.level > 0 && (zone === 0 || this.wings >= zone);
  }

  private slotOpen(slot: number): boolean {
    const zone = this.zoneOf(slot);
    return zone === 0 ? slot < this.openSlots : this.zoneOpen(zone);
  }

  get openSlots(): number {
    return openSlotCount(this.level);
  }

  // Redraws what the lot level, valet service and the wings change. animate: just bought.
  sync(level: number, valet: boolean, wings: number, animate: boolean): void {
    if (level === this.level && valet === this.valet && wings === this.wings) return;
    const first = this.level < 0;
    const wasWings = this.wings;
    this.level = level;
    this.valet = valet;
    this.wings = wings;
    this.decor.forEach((d) => d.destroy());
    this.decor.length = 0;
    if (level <= 0) {
      this.closed ??= addLotClosed(this.scene).map((image) => image.setDepth(LOT.top + 14));
    } else if (this.closed) {
      const closed = this.closed;
      this.closed = null;
      if (animate) this.scene.tweens.add({ targets: closed, alpha: 0, duration: 700, onComplete: () => closed.forEach((image) => image.destroy()) });
      else closed.forEach((image) => image.destroy());
    }
    // Cones across the slots that are not open yet.
    const cone = coneTexture(this.scene);
    LOT_SLOTS.forEach((x, i) => {
      if (level <= 0 || i < this.openSlots) return;
      [-38, 38].forEach((dx) => this.decor.push(addArt(this.scene, x + dx, LOT.slot - 20, cone, 22, 60).setDepth(LOT.slot - 20)));
    });
    this.syncWings(animate && wasWings >= 0);
    // Valet stands: one per open zone.
    if (valet) {
      ([0, 1, 2] as Zone[]).forEach((zone) => {
        if (this.stations[zone] || !this.zoneOpen(zone)) return;
        const spot = this.standSpotOf(zone);
        const stand = addArt(this.scene, spot.x + this.direction * 70, spot.y - 4, valetStandTexture(this.scene, this.street), 90, 230).setDepth(spot.y - 4);
        const attendant = this.hooks.addPerson(new Person(this.scene, spot.x, spot.y, 'valet'));
        attendant.face(this.direction === 1 ? 1 : -1);
        this.stations[zone] = { stand, attendant };
        if (animate) {
          stand.setAlpha(0);
          this.scene.tweens.add({ targets: stand, alpha: 1, duration: 500 });
        }
      });
    }
    // Some cars are already parked when the scene opens.
    if (first && level > 0) {
      SLOT_XS.forEach((_, i) => {
        if (this.slotOpen(i) && Math.random() < 0.6) this.parkAtStart(i);
      });
    }
  }

  // The wings: a fenced plot with a sign while one is locked (once the lot itself is open), the wing's ground
  // decals and decor once it is bought. Decor is built the first time.
  private syncWings(animate: boolean): void {
    const sides = ['left', 'right'] as const;
    sides.forEach((side, i) => {
      const owned = this.wings > i;
      const showClosed = this.level > 0 && !owned;
      if (showClosed && this.wingClosed[side].length === 0) this.buildWingClosed(side);
      this.wingClosed[side].forEach((object) => {
        const item = object as Phaser.GameObjects.Image;
        this.scene.tweens.killTweensOf(item);
        if (showClosed) item.setVisible(true).setAlpha(1);
        else if (animate && item.visible) this.scene.tweens.add({ targets: item, alpha: 0, duration: 700, onComplete: () => item.setVisible(false) });
        else item.setVisible(false);
      });
      const art = this.wingArt[side];
      if (owned && !art.built) {
        this.buildWing(side);
        if (animate) {
          art.images.forEach((image) => {
            const item = image as Phaser.GameObjects.Image;
            if (item.blendMode === Phaser.BlendModes.ADD) return;
            item.setAlpha(0);
            this.scene.tweens.add({ targets: item, alpha: 1, duration: 800 });
          });
        }
      }
      art.images.forEach((image) => (image as Phaser.GameObjects.Image).setVisible(owned));
    });
    this.syncLamps();
  }

  // The fenced plot of a locked wing with a "coming soon" sign on it.
  private buildWingClosed(side: 'left' | 'right'): void {
    const range = WING_RANGE[side];
    const from = side === 'left' ? PAINTED.left : range.from;
    const to = side === 'left' ? range.to : PAINTED.right;
    const images = addLotClosed(this.scene, from, to, `wing-closed-${side}`).map((image) => image.setDepth(LOT.top + 14));
    const cx = (range.from + range.to) / 2;
    const sign = addArt(this.scene, cx, LOT.top + 150, wingSignTexture(this.scene), WING_SIGN.ox, WING_SIGN.oy).setDepth(LOT.top + 150);
    const label = (y: number, text: string, size: number, color: string, stroke: string, thickness: number) =>
      this.scene.add
        .text(cx, LOT.top + 150 - WING_SIGN.oy + y, text, { fontFamily: FONT, fontSize: `${size}px`, color, stroke, strokeThickness: thickness, fontStyle: 'bold' })
        .setOrigin(0.5)
        .setDepth(LOT.top + 151);
    const title = label(36, t(side === 'left' ? 'wing.left' : 'wing.right'), 32, '#fff3d6', '#0b2a2a', 6);
    title.setScale(Math.min(1, (WING_SIGN.w - 40) / title.width));
    const ribbon = label(71, t('wing.comingSoon'), 21, '#3a2208', '#ffe9a8', 0);
    this.scene.tweens.add({ targets: ribbon, scale: { from: 1, to: 1.07 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.wingClosed[side].push(...images, sign, title, ribbon);
  }

  // The left wing: dappled shade, a row of trees behind the aisle and a ticket kiosk. The right wing: green EV
  // bays, chargers (their lights at night) and a solar carport over the last bay.
  private buildWing(side: 'left' | 'right'): void {
    const { scene, street } = this;
    const art = this.wingArt[side];
    art.built = true;
    const add = <T extends Phaser.GameObjects.GameObject>(object: T): T => {
      art.images.push(object);
      return object;
    };
    add(addArt(scene, WING_RANGE[side].from, WING_GROUND_TOP, wingGroundTexture(scene, side), 0, 0).setDepth(-994.5));
    if (side === 'left') {
      const tree = streetTreeTexture(scene, street);
      WING_TREES.forEach((x, i) => {
        const size = 0.5 + ((i * 37) % 10) / 100;
        add(addArt(scene, x, WING_TREE_Y + (i % 2) * 6, tree, 150, 345).setDepth(WING_TREE_Y + (i % 2) * 6).setScale(size / ART_RES * 1).setFlipX(i % 2 === 1));
      });
      add(addArt(scene, KIOSK.x, KIOSK.y, kioskTexture(scene, street), KIOSK_ART.ox, KIOSK_ART.oy).setDepth(KIOSK.y));
      return;
    }
    const charger = evChargerTexture(scene, false);
    const glow = evChargerTexture(scene, true);
    EV_CHARGERS.forEach((c) => {
      add(addArt(scene, c.x, c.y, charger, CHARGER_ART.ox, CHARGER_ART.oy).setDepth(c.y + 1));
      const light = add(addArt(scene, c.x, c.y, glow, CHARGER_ART.ox, CHARGER_ART.oy).setDepth(c.y + 2).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55));
      this.evGlows.push(light);
      scene.tweens.add({ targets: light, alpha: { from: 0.35, to: 0.9 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: this.evGlows.length * 250 });
    });
    add(addArt(scene, CANOPY.x, CANOPY.y, solarCanopyTexture(scene), CANOPY_ART.ox, CANOPY_ART.oy).setDepth(CANOPY.y + 4));
  }

  // Lamps stand along both wings' back edges once a wing is open; their light comes on at night.
  private syncLamps(): void {
    if (this.lampsBuilt || this.wings <= 0) return;
    this.lampsBuilt = true;
    const lamp = streetLampTexture(this.scene);
    const glow = wingLampGlowTexture(this.scene);
    const place = (x: number, wing: 'left' | 'right') => {
      const image = addArt(this.scene, x, LAMP_Y, lamp, 60, 350).setDepth(LAMP_Y).setScale(0.62 / ART_RES);
      const light = addArt(this.scene, x, LAMP_Y - 206, glow, 60, 60).setDepth(6090).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(0.8);
      this.lampGlows.push({ image: light, strength: 0.6 });
      this.wingArt[wing].images.push(image, light);
    };
    WING_LAMPS.left.forEach((x) => place(x, 'left'));
    WING_LAMPS.right.forEach((x) => place(x, 'right'));
    this.wingArt.left.images.forEach((image) => (image as Phaser.GameObjects.Image).setVisible(this.wings >= 1));
    this.wingArt.right.images.forEach((image) => (image as Phaser.GameObjects.Image).setVisible(this.wings >= 2));
  }

  // The lamps' glow at night (lamps 0 to 1); called every frame.
  setLamps(lamps: number, time: number): void {
    const pulse = 0.96 + 0.04 * Math.sin(time / 350);
    this.lampGlows.forEach(({ image, strength }) => image.setAlpha(lamps * strength * pulse));
  }

  // Whether a car with guests could come now.
  canTakeCar(): boolean {
    return !this.destroyed && this.level > 0 && this.freeSlot() >= 0 && this.aisleQueue.length < 2;
  }

  private freeSlot(): number {
    const free = this.slots.flatMap((s, i) => (s === null && this.slotOpen(i) ? [i] : []));
    return free.length === 0 ? -1 : Phaser.Utils.Array.GetRandom(free);
  }

  private async useAisle(): Promise<void> {
    if (!this.aisleBusy) {
      this.aisleBusy = true;
      return;
    }
    await new Promise<void>((resolve) => this.aisleQueue.push(resolve));
  }

  private releaseAisle(): void {
    const next = this.aisleQueue.shift();
    if (next) next();
    else this.aisleBusy = false;
  }

  // A car brings `passengers` guests; each is handed to hooks.onArrived across the street.
  async bringCar(passengers: number): Promise<void> {
    const slot = this.freeSlot();
    if (slot < 0) return;
    this.slots[slot] = 'reserved';
    await this.useAisle();
    if (this.destroyed) return;
    const { spec, body } = this.streetLife.privateCar();
    const entry = this.entryFor(slot);
    const turnX = entry.from + (entry.to - entry.from) * (this.direction === 1 ? 0.25 : 0.75);
    const zone = this.zoneOf(slot);
    const dropX = this.dropXOf(zone);
    const vehicle = await this.streetLife.callCar(LANE, spec, body, turnX);
    if (this.destroyed) return;
    const car: Car = { vehicle, front: null };
    this.slots[slot] = car;
    const slotX = SLOT_XS[slot];
    // Turn in through the driveway onto the aisle (a short way when the slot is right there).
    const ahead = Math.min(170, Math.max(40, (slotX - turnX) * this.direction - 60));
    await this.drive(car, { x: turnX + this.direction * ahead, y: LOT.aisle }, 150);
    if (this.valet) {
      await this.drive(car, { x: dropX, y: LOT.aisle }, AISLE_SPEED);
      // Guests step out on the pavement side; the valet takes the wheel.
      const attendant = this.stations[zone]?.attendant ?? null;
      const dropped = this.spawnPassengers(passengers, { x: dropX, y: LOT.aisle - 30 });
      if (attendant?.active) {
        await attendant.walkTo({ x: dropX - this.direction * 40, y: LOT.aisle - 24 });
        attendant.setVisible(false);
      }
      await dropped;
      await this.delay(200);
      await this.drive(car, { x: slotX, y: LOT.aisle }, VALET_SPEED);
      await this.turnIn(car, slotX);
      this.plugIn(slot);
      this.releaseAisle();
      if (attendant?.active) {
        attendant.setPosition(slotX + 70, LOT.slot - 16).setDepth(LOT.slot - 16).setVisible(true);
        void (async () => {
          await attendant.walkTo({ x: slotX + 70, y: LOT.slotTop - 20 });
          if (attendant.active) await attendant.walkTo(this.standSpotOf(zone));
          if (attendant.active) attendant.face(this.direction === 1 ? 1 : -1);
        })();
      }
    } else {
      await this.drive(car, { x: slotX, y: LOT.aisle }, AISLE_SPEED);
      await this.turnIn(car, slotX);
      this.plugIn(slot);
      this.releaseAisle();
      await this.delay(300);
      void this.spawnPassengers(passengers, { x: slotX + 70, y: LOT.slot - 16 });
    }
    this.scene.time.delayedCall(Phaser.Math.Between(STAY_SECONDS.min, STAY_SECONDS.max) * 1000, () => void this.leave(slot));
  }

  // A parked car for the opening view, leaving after a random part of a stay.
  private parkAtStart(slot: number): void {
    const { spec, body } = this.streetLife.privateCar();
    if (!hasFrontView(spec.shape)) return;
    const art = vehicleFrontArt(this.scene, spec.shape, body);
    const front = addArt(this.scene, SLOT_XS[slot], LOT.slot, art.key, art.width / 2, art.height - 8).setDepth(LOT.slot);
    front.setScale(front.scaleX * PARKED_SCALE);
    this.slots[slot] = { vehicle: null as unknown as Vehicle, front };
    this.plugIn(slot);
    this.scene.time.delayedCall(Phaser.Math.Between(5, STAY_SECONDS.max) * 1000, () => {
      // These cars have no side view yet: they get one when they back out.
      const car = this.slots[slot];
      if (car === null || car === 'reserved') return;
      const direction = this.direction;
      car.vehicle = this.streetLife.parkedVehicle(spec, body, direction, SLOT_XS[slot], LOT.aisle, LANE);
      car.vehicle.container.setVisible(false);
      void this.leave(slot);
    });
  }

  // Each guest gets out, walks to the zebra, crosses and joins the restaurant's pavement.
  private async spawnPassengers(count: number, at: Point): Promise<void> {
    const walks: Promise<void>[] = [];
    for (let i = 0; i < count; i++) {
      if (this.destroyed) return;
      const person = this.hooks.addPerson(new Person(this.scene, at.x + Phaser.Math.Between(-10, 10), at.y, 'customer'));
      walks.push(this.walkToRestaurant(person));
      await this.delay(380);
    }
    await this.delay(200);
  }

  private async walkToRestaurant(person: Person): Promise<void> {
    const lane = Phaser.Math.Between(-22, 22);
    await person.walkTo({ x: person.x, y: Math.min(person.y, LOT.slotTop - 24) });
    await person.walkTo({ x: WALK_X + lane, y: LOT.top + 40 });
    await person.walkTo({ x: WALK_X + lane, y: STREET.roadBottom + 26 });
    await this.streetLife.requestCrossing();
    if (!person.active) {
      this.streetLife.endCrossing();
      return;
    }
    await person.walkTo({ x: WALK_X + lane, y: STREET.curb + 10 }, 200);
    this.streetLife.endCrossing();
    await person.walkTo({ x: WALK_X + lane, y: Phaser.Utils.Array.GetRandom(WALK_LANES) + Phaser.Math.Between(-6, 6) });
    if (person.active) this.hooks.onArrived(person);
  }

  // A car in the EV corner is plugged in: the cable runs from the charger to the car's flank, the plug glows green.
  private plugIn(slot: number): void {
    if (this.zoneOf(slot) !== 2 || this.cables.has(slot)) return;
    const charger = EV_CHARGERS[slot - WING_FIRST.right];
    const cable = addArt(this.scene, charger.x - 4, charger.y - 44, evCableTexture(this.scene), 96, 20).setDepth(charger.y + 3).setScale(0.275, 0.5);
    const plug = this.scene.add.ellipse(charger.x - 4 - 50, charger.y - 52, 18, 12, 0x6dffb0, 0.7).setDepth(charger.y + 4).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: plug, alpha: { from: 0.25, to: 0.9 }, scale: { from: 0.8, to: 1.3 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.cables.set(slot, [cable, plug]);
  }

  private unplug(slot: number): void {
    this.cables.get(slot)?.forEach((object) => {
      this.scene.tweens.killTweensOf(object);
      object.destroy();
    });
    this.cables.delete(slot);
  }

  // Swaps the side view for the front view while the car swings into the slot.
  private async turnIn(car: Car, x: number): Promise<void> {
    const { spec, body } = car.vehicle.spec;
    if (!hasFrontView(spec.shape)) return;
    const art = vehicleFrontArt(this.scene, spec.shape, body);
    const front = addArt(this.scene, x, LOT.aisle + 10, art.key, art.width / 2, art.height - 8).setDepth(LOT.aisle + 10);
    const full = front.scaleX * PARKED_SCALE;
    front.setScale(full * 0.4, full).setAlpha(0);
    car.front = front;
    const side = car.vehicle.container;
    this.scene.tweens.add({ targets: side, scaleX: 0.35, alpha: 0, duration: 260, onComplete: () => side.setVisible(false) });
    await new Promise<void>((resolve) =>
      this.scene.tweens.add({
        targets: front,
        scaleX: full,
        alpha: 1,
        y: LOT.slot,
        duration: 760,
        ease: 'Sine.easeOut',
        onUpdate: () => front.setDepth(front.y),
        onComplete: () => resolve(),
      }),
    );
  }

  private async turnOut(car: Car): Promise<void> {
    const front = car.front;
    const side = car.vehicle.container;
    side.setPosition(front ? front.x : side.x, LOT.aisle).setScale(0.35, 1).setAlpha(0).setVisible(true).setDepth(LOT.aisle);
    if (front) {
      await new Promise<void>((resolve) =>
        this.scene.tweens.add({
          targets: front,
          y: LOT.aisle + 10,
          scaleX: front.scaleX * 0.4,
          alpha: 0,
          duration: 700,
          ease: 'Sine.easeIn',
          onUpdate: () => front.setDepth(front.y),
          onComplete: () => resolve(),
        }),
      );
      front.destroy();
      car.front = null;
    }
    await new Promise<void>((resolve) => this.scene.tweens.add({ targets: side, scaleX: 1, alpha: 1, duration: 260, onComplete: () => resolve() }));
  }

  private async leave(slot: number): Promise<void> {
    const car = this.slots[slot];
    if (this.destroyed || car === null || car === 'reserved') return;
    await this.useAisle();
    if (this.destroyed) return;
    const zone = this.zoneOf(slot);
    const dropX = this.dropXOf(zone);
    const standSpot = this.standSpotOf(zone);
    const attendant = this.valet ? this.stations[zone]?.attendant ?? null : null;
    if (attendant?.active) {
      await attendant.walkTo({ x: SLOT_XS[slot] + 70, y: LOT.slotTop - 20 });
      await attendant.walkTo({ x: SLOT_XS[slot] + 70, y: LOT.slot - 16 });
      attendant.setVisible(false);
    }
    this.unplug(slot);
    await this.turnOut(car);
    this.slots[slot] = null;
    const exit = this.exitFor(slot);
    const exitX = this.direction === 1 ? exit.from + 20 : exit.to - 20;
    if (attendant?.active && (dropX - car.vehicle.container.x) * this.direction > 0) {
      // The valet hands the car over at the stand.
      await this.drive(car, { x: dropX, y: LOT.aisle }, VALET_SPEED);
      // Depth follows the feet, so the valet is sorted against the car as soon as he reappears.
      attendant.setPosition(dropX - this.direction * 40, LOT.aisle - 24).setDepth(LOT.aisle - 24).setVisible(true);
      void attendant.walkTo(standSpot).then(() => attendant.active && attendant.face(this.direction === 1 ? 1 : -1));
      await this.delay(600);
    } else if (attendant?.active) {
      attendant.setPosition(standSpot.x, standSpot.y).setDepth(standSpot.y).setVisible(true);
    }
    await this.drive(car, { x: exitX, y: LOT.aisle }, AISLE_SPEED);
    this.releaseAisle();
    // Out through the driveway, waiting at its mouth for a gap in the traffic.
    const mouth = { x: exitX + this.direction * 90, y: STREET.bottom - 20 };
    await this.drive(car, mouth, 140);
    const joinX = mouth.x + this.direction * 70;
    while (!this.destroyed && !this.streetLife.canMerge(LANE, joinX, car.vehicle.half)) await this.delay(250);
    if (this.destroyed) return;
    await this.drive(car, { x: joinX, y: STREET.lanes[LANE] }, 150);
    car.vehicle.speed = 150;
    this.streetLife.merge(car.vehicle);
  }

  // Moves a car (side view) in a straight line, turning its wheels.
  private drive(car: Car, to: Point, speed: number): Promise<void> {
    const container = car.vehicle.container;
    const distance = Phaser.Math.Distance.Between(container.x, container.y, to.x, to.y);
    if (distance < 1 || this.destroyed) return Promise.resolve();
    let lastX = container.x;
    return new Promise((resolve) =>
      this.scene.tweens.add({
        targets: container,
        x: to.x,
        y: to.y,
        duration: (distance / speed) * 1000,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          const step = container.x - lastX;
          lastX = container.x;
          car.vehicle.wheels.forEach((w) => (w.rotation += step / car.vehicle.art.wheelRadius));
          container.setDepth(container.y);
        },
        onComplete: () => resolve(),
      }),
    );
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  destroy(): void {
    this.destroyed = true;
    this.cables.forEach((_, slot) => this.unplug(slot));
    this.slots.forEach((s) => {
      if (s === null || s === 'reserved') return;
      s.front?.destroy();
      s.vehicle?.container?.destroy();
    });
  }
}

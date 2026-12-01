import Phaser from 'phaser';
import { t } from '../../i18n';
import { FONT } from '../config';
import { ROOM_FX_DEPTH, sparkle } from '../fx';
import {
  CAFE_WIN,
  COUNTER_TOP,
  DOOR_SHUTTER,
  RENT_BOARD,
  baristaBubbleTexture,
  baristaGlowTexture,
  cafeBoardTexture,
  cafeCupTexture,
  cafeFrontTexture,
  cafeLightsTexture,
  cafePlanterTexture,
  cafeServedBubbleTexture,
  doorShutterTexture,
  foamHeartTexture,
  paintCafeShop,
  paintCupMedallion,
  rentBoardTexture,
} from './cafeArt';
import { CAFE_HOUSE, CAFE_ORDER, CAFE_QUEUE, CAFE_TABLES, depthScale, type Point } from './layout';
import { ART_RES, addArt, paintTexture, radial } from './paint';
import { Person } from './Person';
import { FACE_BOTTOM, HOUSE_TOP, SHOP_TOP, paintBakery } from './plotArt';
import type { StreetTheme } from './streetThemes';
import type { CityTheme } from './themes';
import { CASE, CASE_SLOTS, caseVeilTexture, pastryTexture } from './bakeryArt';
import { terraceChairTexture, terraceTableTexture, TABLE_ART } from './terraceArt';

// The sidewalk cafe on the left plot (GDD 13). Until it is bought the shop front is rented out: shutter
// down, a "FOR RENT" board. Once open it is a coffee bar with a barista behind the counter (espresso steam,
// a pastry case, a chalk menu), a striped awning in the restaurant's colours, string lights, planters and
// two bistro tables on the pavement. Passers-by sometimes stop (StreetLife hands them to `visit`): they queue
// at the window, get a cup or a pastry bag, and some sit down with it before walking on. Closed hours: the
// door's shutter comes down, the chairs are stacked and the barista wipes the counter. A Barista's special
// is a glowing cup over the shop (the scene tells us when, see RestaurantScene.updateBarista).

// The terrace chairs are painted small; shown this much bigger (see Terrace).
const CHAIR_SCALE = 1.45;
const TABLE_SCALE = 0.7;
const SEAT_DX = 58;
const SHOP_ORIGIN: Point = { x: CAFE_HOUSE.left, y: HOUSE_TOP };
const BARISTA_SCALE = 0.55;
const DEPTH = { house: -1000, barista: -998.6, front: -998.5, steam: -998.4, door: -998.3 };
const STAY_SECONDS = { min: 6, max: 11 };

interface Seat {
  table: Point;
  side: -1 | 1;
  taken: boolean;
}

interface Glow {
  image: Phaser.GameObjects.Image;
  strength: number;
}

export class Cafe {
  private level = -1;
  private open = true;
  private built = false;
  // Everything that only exists once the cafe is open, and what shows while the shop is for rent.
  private readonly openArt: Phaser.GameObjects.GameObject[] = [];
  private readonly rentArt: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[] = [];
  private readonly glows: Glow[] = [];
  private readonly chairs: Phaser.GameObjects.Image[] = [];
  private readonly stacked: Phaser.GameObjects.Image[] = [];
  private readonly cups: Phaser.GameObjects.Image[] = [];
  private readonly seats: Seat[] = [];
  private shutter: Phaser.GameObjects.Image | null = null;
  private shutterProgress = 0;
  private barista: Person | null = null;
  private baristaHolder: Phaser.GameObjects.Container | null = null;
  private pulse = 1;
  private queue: Person[] = [];
  private visitors = new Set<Person>();
  private special: { bubble: Phaser.GameObjects.Container; glow: Phaser.GameObjects.Image; tweens: Phaser.Tweens.Tween[] } | null = null;
  private steam: Phaser.Time.TimerEvent | null = null;
  // The pastry case with a bakery partner: an empty-case veil over the baked-in pastries and a row of little pastries
  // that a delivery fills and the guests' orders slowly empty (cosmetic).
  private caseVeil: Phaser.GameObjects.Image | null = null;
  private readonly pastries: Phaser.GameObjects.Image[] = [];
  private partnered = false;
  // How full the case is, 0 to 1.
  private stock = 0;
  // Arrivals follow the coffee rush: 1 normally, more in the morning (set by the scene).
  rush = 1;
  private destroyed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly theme: CityTheme,
    private readonly street: StreetTheme,
  ) {}

  get isOpen(): boolean {
    return this.level > 0;
  }

  // Where the special's bubble floats (above the shop), for the pointer at the screen's edge.
  get specialPoint(): Point {
    return { x: CAFE_HOUSE.left + 220, y: HOUSE_TOP + SHOP_TOP - 34 };
  }

  get hasSpecial(): boolean {
    return this.special !== null;
  }

  // Whether a world point is on the shop (a tap there takes the special).
  covers(point: Point): boolean {
    return point.x >= CAFE_HOUSE.left - 20 && point.x <= CAFE_HOUSE.right + 20 && point.y >= HOUSE_TOP + SHOP_TOP - 130 && point.y <= FACE_BOTTOM + 130;
  }

  // Builds the shop for rent at once (so the plot is never empty) and the open cafe the first time it is bought.
  // animate: bought just now.
  sync(level: number, animate: boolean): void {
    if (level === this.level) return;
    const was = this.level;
    this.level = level;
    if (this.rentArt.length === 0) this.buildRent();
    if (level > 0 && !this.built) this.buildOpen();
    const opened = level > 0;
    this.rentArt.forEach((item) => {
      this.scene.tweens.killTweensOf(item);
      if (!opened) item.setVisible(true).setAlpha(1);
      else if (animate && was <= 0 && item.visible) this.scene.tweens.add({ targets: item, alpha: 0, duration: 700, onComplete: () => item.setVisible(false) });
      else item.setVisible(false);
    });
    if (!opened) {
      this.openArt.forEach((object) => (object as Phaser.GameObjects.Image).setVisible(false));
      this.barista?.setVisible(false);
      return;
    }
    this.openArt.forEach((object) => (object as Phaser.GameObjects.Image).setVisible(true));
    this.applyStock();
    this.syncClosedLook(false);
    if (animate && was <= 0) this.opened();
  }

  private buildRent(): void {
    const { scene, street } = this;
    const key = `cafe-rent-house-${street.facadeColor.toString(16)}`;
    const house = addArt(
      scene,
      SHOP_ORIGIN.x,
      SHOP_ORIGIN.y,
      paintTexture(scene, key, CAFE_HOUSE.width, FACE_BOTTOM - HOUSE_TOP, (ctx) => paintBakery(ctx, street, paintCafeShop(false), paintCupMedallion)),
      0,
      0,
    ).setDepth(DEPTH.house);
    this.rentArt.push(house);
    // The hanging board: FOR RENT and a ribbon that breathes, so the plot invites a tap.
    const bx = CAFE_HOUSE.left + 220;
    const by = HOUSE_TOP + SHOP_TOP + 78;
    const board = addArt(scene, bx, by, rentBoardTexture(scene), RENT_BOARD.w / 2, 0).setDepth(FACE_BOTTOM - 1);
    const label = (y: number, text: string, size: number, color: string, stroke: string, thickness: number) =>
      scene.add
        .text(bx, by + y, text, { fontFamily: FONT, fontSize: `${size}px`, color, stroke, strokeThickness: thickness, fontStyle: 'bold' })
        .setOrigin(0.5)
        .setDepth(FACE_BOTTOM);
    const title = label(60, t('cafe.forRent'), 34, '#fff3d6', '#0b2a2a', 6);
    const ribbon = label(RENT_BOARD.w > 0 ? 30 + RENT_BOARD.h - 24 : 0, t('cafe.comingSoon'), 21, '#3a2208', '#ffe9a8', 0);
    title.setScale(Math.min(1, (RENT_BOARD.w - 28) / title.width));
    ribbon.setScale(Math.min(1, (RENT_BOARD.w - 14) / ribbon.width));
    const ribbonScale = ribbon.scaleX;
    scene.tweens.add({ targets: ribbon, scale: { from: ribbonScale, to: ribbonScale * 1.07 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // The board sways a little on its bracket.
    scene.tweens.add({ targets: [board], angle: { from: -1.4, to: 1.4 }, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.rentArt.push(board, title, ribbon);
  }

  private buildOpen(): void {
    this.built = true;
    const { scene, street, theme } = this;
    const add = <T extends Phaser.GameObjects.GameObject>(object: T): T => {
      this.openArt.push(object);
      return object;
    };
    const key = `cafe-open-house-${street.facadeColor.toString(16)}`;
    add(
      addArt(
        scene,
        SHOP_ORIGIN.x,
        SHOP_ORIGIN.y,
        paintTexture(scene, key, CAFE_HOUSE.width, FACE_BOTTOM - HOUSE_TOP, (ctx) => paintBakery(ctx, street, paintCafeShop(true), paintCupMedallion)),
        0,
        0,
      ).setDepth(DEPTH.house + 0.01),
    );

    // The barista behind the counter: scaled down inside a holder (a Person sizes itself by its depth in the room).
    const winX = CAFE_HOUSE.left + CAFE_WIN.x;
    const feetY = HOUSE_TOP + 0 + (CAFE_WIN.y + 112);
    const barista = new Person(scene, 0, 0, 'waiter');
    barista.busy = true;
    barista.face(1);
    this.barista = barista;
    const holder = scene.add.container(winX + 115, feetY, [barista]).setScale(BARISTA_SCALE).setDepth(DEPTH.barista);
    this.baristaHolder = holder;
    add(holder);
    // The counter, machines and glass shine in front of the barista.
    add(addArt(scene, winX, HOUSE_TOP + CAFE_WIN.y, cafeFrontTexture(scene), 0, 0).setDepth(DEPTH.front));
    void COUNTER_TOP;

    // The door's shutter (comes down at closing), string lights, planters and the chalkboard.
    const shutter = addArt(scene, CAFE_HOUSE.left + DOOR_SHUTTER.x, HOUSE_TOP + DOOR_SHUTTER.top, doorShutterTexture(scene), 0, 0).setDepth(DEPTH.door);
    shutter.setCrop(0, 0, shutter.width, 0);
    this.shutter = shutter;
    add(shutter);
    add(addArt(scene, CAFE_HOUSE.left, HOUSE_TOP + SHOP_TOP + 138, cafeLightsTexture(scene, false), 0, 0).setDepth(FACE_BOTTOM + 40));
    const planter = cafePlanterTexture(scene);
    [CAFE_HOUSE.left + 76, CAFE_HOUSE.left + 214].forEach((x) => add(addArt(scene, x, FACE_BOTTOM + 28, planter, 70, 54).setDepth(FACE_BOTTOM + 28).setScale(0.7 / ART_RES)));
    add(addArt(scene, CAFE_HOUSE.left + 276, FACE_BOTTOM + 52, cafeBoardTexture(scene), 45, 134).setDepth(FACE_BOTTOM + 52));

    // Tables and chairs (the terrace's, scaled down for a bistro), with a cup on each occupied table.
    const table = terraceTableTexture(scene, theme);
    const chair = terraceChairTexture(scene, theme);
    const cup = cafeCupTexture(scene);
    CAFE_TABLES.forEach((tb) => {
      const scale = depthScale(tb.y) / ART_RES;
      ([-1, 1] as const).forEach((side) => {
        const image = add(
          addArt(scene, tb.x + side * SEAT_DX, tb.y, chair, 32, 80)
            .setDepth(tb.y - 30)
            .setScale(scale * CHAIR_SCALE)
            .setFlipX(side > 0),
        );
        this.chairs.push(image);
        this.seats.push({ table: tb, side, taken: false });
        // The stacked pile of the same chair, standing against the wall while closed.
      });
      add(addArt(scene, tb.x, tb.y, table, TABLE_ART.ox, TABLE_ART.oy).setDepth(tb.y + 1).setScale(scale * TABLE_SCALE));
      ([-1, 1] as const).forEach((side) => {
        const c = add(addArt(scene, tb.x + side * 16, tb.y - 6, cup, 12, 12).setDepth(tb.y + 2).setScale(0.8).setVisible(false));
        this.cups.push(c);
      });
    });
    // Chair stacks for the night: three chairs, each a little higher than the one under it.
    CAFE_TABLES.forEach((tb, i) => {
      const x = CAFE_HOUSE.left + (i === 0 ? 40 : 424);
      for (let k = 0; k < 3; k++) {
        const scale = depthScale(tb.y) / ART_RES;
        const image = add(addArt(scene, x + k * 2, FACE_BOTTOM + 36 - k * 13, chair, 32, 80).setDepth(FACE_BOTTOM + 36 + 2 - k).setScale(scale * CHAIR_SCALE).setFlipX(i === 1).setVisible(false));
        this.stacked.push(image);
      }
    });

    // Night glows: the window, the awning's lit sign (the fascia), the string lights and the pavement.
    const glowKey = paintTexture(scene, 'cafe-glow', 160, 160, (ctx) => {
      ctx.fillStyle = radial(ctx, 80, 80, 0, 80, [[0, 'rgba(255,214,140,0.95)'], [0.55, 'rgba(255,200,120,0.45)'], [1, 'rgba(255,190,110,0)']]);
      ctx.fillRect(0, 0, 160, 160);
    });
    const glow = (x: number, y: number, w: number, h: number, strength: number) => {
      const image = addArt(scene, x, y, glowKey, 80, 80).setDepth(6090).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      image.setScale(w / 160, h / 160);
      this.glows.push({ image, strength });
      add(image);
    };
    glow(winX + CAFE_WIN.w / 2, HOUSE_TOP + CAFE_WIN.y + CAFE_WIN.h / 2, CAFE_WIN.w * 1.3, CAFE_WIN.h * 1.3, 0.38);
    glow(CAFE_HOUSE.left + 220, HOUSE_TOP + SHOP_TOP + 30, 300, 80, 0.2);
    glow(CAFE_HOUSE.left + 346, HOUSE_TOP + SHOP_TOP + 200, 90, 140, 0.18);
    const lights = addArt(scene, CAFE_HOUSE.left, HOUSE_TOP + SHOP_TOP + 138, cafeLightsTexture(scene, true), 0, 0).setDepth(6090).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    this.glows.push({ image: lights, strength: 0.6 });
    add(lights);
    glow(CAFE_HOUSE.left + 150, FACE_BOTTOM + 90, 360, 110, 0.12);

    // The pastry case: with a bakery partner it starts empty and is filled by the deliveries (setPartner).
    this.caseVeil = add(addArt(scene, CAFE_HOUSE.left + CASE.x, HOUSE_TOP + CASE.y, caseVeilTexture(scene), 0, 0).setDepth(DEPTH.front + 0.01).setVisible(false));
    CASE_SLOTS.forEach((slot, i) => {
      const image = addArt(scene, CAFE_HOUSE.left + slot.x, HOUSE_TOP + slot.y, pastryTexture(scene, (i + Math.floor(i / 5)) % 3), 12, 17).setDepth(DEPTH.front + 0.02).setVisible(false);
      this.pastries.push(add(image));
    });

    // Espresso steam: a puff every second or so while the cafe is open.
    this.steam = scene.time.addEvent({ delay: 850, loop: true, callback: () => this.puff() });
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  private opened(): void {
    const at = { x: CAFE_HOUSE.left + 220, y: FACE_BOTTOM - 40 };
    sparkle(this.scene, at.x, at.y, 0xffe08a, ROOM_FX_DEPTH);
    sparkle(this.scene, at.x - 120, at.y + 40, 0xffffff, ROOM_FX_DEPTH);
    sparkle(this.scene, at.x + 120, at.y + 40, 0xffffff, ROOM_FX_DEPTH);
    this.openArt.forEach((object) => {
      const image = object as Phaser.GameObjects.Image;
      if (image === this.shutter || image.blendMode === Phaser.BlendModes.ADD || !('alpha' in image)) return;
      image.setAlpha(0);
      this.scene.tweens.add({ targets: image, alpha: 1, duration: 700 });
    });
  }

  // Whether a bakery partner supplies the case: it then shows only what the deliveries brought. Without a partner the
  // case is as painted (always full).
  setPartner(partnered: boolean): void {
    if (partnered === this.partnered) return;
    this.partnered = partnered;
    if (partnered) this.stock = 0;
    this.applyStock();
  }

  // A tray arrived: the case fills up, one pastry after another.
  restock(): void {
    if (!this.partnered || this.level <= 0) return;
    this.stock = 1;
    this.pastries.forEach((image, i) => {
      image.setVisible(true).setScale(0);
      this.scene.tweens.add({ targets: image, scale: 1, delay: i * 55, duration: 200, ease: 'Back.easeOut' });
    });
    this.caseVeil?.setVisible(true);
    this.barista?.face(1);
    if (this.baristaHolder) this.scene.tweens.add({ targets: this.baristaHolder, y: this.baristaHolder.y + 3, duration: 160, yoyo: true, repeat: 1 });
  }

  // A pastry went out with a guest: the case slowly runs down.
  private sellPastry(): void {
    if (!this.partnered) return;
    this.stock = Math.max(0, this.stock - 0.1);
    this.applyStock();
  }

  private applyStock(): void {
    const show = this.partnered && this.level > 0;
    this.caseVeil?.setVisible(show);
    const count = show ? Math.round(this.stock * this.pastries.length) : 0;
    this.pastries.forEach((image, i) => image.setVisible(i < count).setScale(1));
  }

  // A wisp of steam over the machine's wand.
  private puff(): void {
    if (this.destroyed || this.level <= 0 || !this.open) return;
    const x = CAFE_HOUSE.left + CAFE_WIN.x + 84 + Phaser.Math.Between(-3, 3);
    const y = HOUSE_TOP + COUNTER_TOP - 40;
    const dot = this.scene.add.ellipse(x, y, 7, 5, 0xffffff, 0.55).setDepth(DEPTH.steam);
    this.scene.tweens.add({
      targets: dot,
      y: y - 34,
      x: x + Phaser.Math.Between(-6, 8),
      scaleX: 2.2,
      scaleY: 2.6,
      alpha: 0,
      duration: 1500,
      ease: 'Sine.easeOut',
      onComplete: () => dot.destroy(),
    });
  }

  // The glow of the windows and lights at night (lamps 0 to 1) and a small flicker (called every frame).
  setLamps(lamps: number, time: number): void {
    this.pulse = 0.96 + 0.04 * Math.sin(time / 330);
    this.glows.forEach(({ image, strength }) => image.setAlpha(this.level > 0 ? lamps * strength * this.pulse : 0));
    this.barista?.animate(time);
  }

  // Closed hours: the restaurant is closed, so the cafe is. The shutter comes down over the door, the chairs
  // are stacked and the barista keeps wiping the counter.
  setOpenHours(open: boolean, animate: boolean): void {
    this.open = open;
    if (!this.built) return;
    this.syncClosedLook(animate);
  }

  private syncClosedLook(animate: boolean): void {
    if (!this.shutter) return;
    const closed = !this.open;
    const shutter = this.shutter;
    const target = closed ? 1 : 0;
    this.scene.tweens.killTweensOf(this);
    const apply = (p: number) => {
      this.shutterProgress = p;
      shutter.setCrop(0, 0, shutter.width, shutter.height * p);
      shutter.setVisible(p > 0.001);
    };
    if (animate) {
      this.scene.tweens.addCounter({ from: this.shutterProgress, to: target, duration: 1400, ease: 'Sine.easeInOut', onUpdate: (tween) => apply(tween.getValue() ?? target) });
    } else apply(target);
    this.chairs.forEach((chair) => chair.setVisible(!closed && this.level > 0));
    this.stacked.forEach((chair) => chair.setVisible(closed && this.level > 0));
    if (closed) this.cups.forEach((c) => c.setVisible(false));
  }

  // --- Guests ------------------------------------------------------------------------------

  // Chance that a passer-by stops (0 while the cafe is closed or shut for the night).
  get stopChance(): number {
    if (this.level <= 0 || !this.open) return 0;
    return Math.min(0.85, (0.28 + Math.min(0.3, this.level * 0.01)) * this.rush);
  }

  // Where a passer-by starts to leave the lane for the cafe.
  get approachX(): number {
    return CAFE_ORDER.x + 20;
  }

  private spot(index: number): Point {
    return index === 0 ? CAFE_ORDER : CAFE_QUEUE[index - 1];
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  // A guest who was just walking by: queue at the window, get served, maybe sit, and be on their way.
  async visit(person: Person): Promise<void> {
    if (this.destroyed || this.queue.length > CAFE_QUEUE.length) return;
    this.visitors.add(person);
    this.queue.push(person);
    let index = this.queue.length - 1;
    await person.walkTo(this.spot(index));
    // Move up as the guests in front are served.
    while (!this.destroyed && this.queue[0] !== person) {
      const now = this.queue.indexOf(person);
      if (now >= 0 && now !== index) {
        index = now;
        await person.walkTo(this.spot(index));
      }
      await this.delay(300);
    }
    if (this.destroyed || !person.active) return this.leaveQueue(person);
    // Served: the barista leans in, a bubble with a cup or a pastry bag pops over the guest.
    if (this.open && this.baristaHolder) {
      this.scene.tweens.add({ targets: this.baristaHolder, y: this.baristaHolder.y + 3, duration: 160, yoyo: true, repeat: 2 });
    }
    await this.delay(1100);
    if (!person.active) return this.leaveQueue(person);
    const kind = Math.random() < 0.6 ? 'cup' : 'bag';
    if (kind === 'bag') this.sellPastry();
    this.showServed(person, kind);
    this.leaveQueue(person);
    await this.delay(600);
    const seat = Math.random() < 0.55 && this.open && kind === 'cup' ? this.freeSeat() : null;
    if (seat && person.active) {
      seat.taken = true;
      const cupImage = this.cups[this.seats.indexOf(seat)];
      await person.walkTo({ x: seat.table.x + seat.side * SEAT_DX, y: seat.table.y - 6 });
      if (person.active) {
        person.sit();
        cupImage?.setVisible(true);
        await this.delay(Phaser.Math.Between(STAY_SECONDS.min, STAY_SECONDS.max) * 1000);
        cupImage?.setVisible(false);
      }
      seat.taken = false;
    }
    this.visitors.delete(person);
  }

  private leaveQueue(person: Person): void {
    const at = this.queue.indexOf(person);
    if (at >= 0) this.queue.splice(at, 1);
  }

  private freeSeat(): Seat | null {
    const free = this.seats.filter((s) => !s.taken);
    return free.length === 0 ? null : Phaser.Utils.Array.GetRandom(free);
  }

  private showServed(person: Person, kind: 'cup' | 'bag'): void {
    const bubble = this.scene.add.image(person.x, person.y - 150 * depthScale(person.y), cafeServedBubbleTexture(this.scene, kind)).setScale(0).setOrigin(0.5, 0.93).setDepth(ROOM_FX_DEPTH - 30);
    this.scene.tweens.add({ targets: bubble, scale: 0.62, duration: 260, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: bubble,
      alpha: 0,
      y: bubble.y - 18,
      delay: 1700,
      duration: 500,
      onComplete: () => bubble.destroy(),
    });
    const follow = this.scene.time.addEvent({
      delay: 30,
      repeat: 70,
      callback: () => person.active && bubble.active && bubble.setX(person.x),
    });
    void follow;
  }

  // --- The Barista's special -------------------------------------------------------------------

  // Puts the glowing cup over the shop (or takes it down).
  showSpecial(on: boolean): void {
    if (!on) {
      const old = this.special;
      if (!old) return;
      this.special = null;
      old.tweens.forEach((tween) => tween.remove());
      this.scene.tweens.add({
        targets: [old.bubble, old.glow],
        alpha: 0,
        scale: 0.5,
        duration: 220,
        onComplete: () => {
          old.bubble.destroy();
          old.glow.destroy();
        },
      });
      return;
    }
    if (this.special || this.level <= 0) return;
    const scene = this.scene;
    const at = this.specialPoint;
    const glow = addArt(scene, at.x, at.y - 40, baristaGlowTexture(scene), 90, 90).setDepth(ROOM_FX_DEPTH - 22).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9).setScale(1.2);
    const image = scene.add.image(0, 0, baristaBubbleTexture(scene)).setScale(0.8).setOrigin(0.5, 0.93);
    const bubble = scene.add.container(at.x, at.y, [image]).setDepth(ROOM_FX_DEPTH - 20).setScale(0);
    scene.tweens.add({ targets: bubble, scale: 1, duration: 520, ease: 'Back.easeOut' });
    const tweens = [
      scene.tweens.add({ targets: glow, alpha: { from: 0.9, to: 0.4 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
      scene.tweens.add({ targets: bubble, y: at.y - 10, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 600 }),
      scene.tweens.add({ targets: image, angle: { from: -4, to: 4 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
    ];
    this.special = { bubble, glow, tweens };
  }

  // The latte is served: the barista hops, the foam heart rises out of the window with sparkles.
  async serveSpecial(): Promise<void> {
    const { scene } = this;
    const at = this.specialPoint;
    if (this.baristaHolder) {
      scene.tweens.add({ targets: this.baristaHolder, y: this.baristaHolder.y - 12, duration: 180, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
    }
    const heart = scene.add.image(CAFE_HOUSE.left + CAFE_WIN.x + 130, HOUSE_TOP + CAFE_WIN.y + 20, foamHeartTexture(scene)).setScale(0.3).setDepth(ROOM_FX_DEPTH - 10);
    scene.tweens.add({ targets: heart, scale: 0.9, y: at.y + 20, duration: 600, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: heart, alpha: 0, delay: 1100, duration: 500, onComplete: () => heart.destroy() });
    for (let i = 0; i < 5; i++) {
      scene.time.delayedCall(i * 110, () => sparkle(scene, at.x + Phaser.Math.Between(-90, 90), at.y + Phaser.Math.Between(0, 70), i % 2 === 0 ? 0xffe08a : 0xffffff, ROOM_FX_DEPTH));
    }
    await this.delay(900);
  }

  destroy(): void {
    this.destroyed = true;
    this.steam?.remove();
    this.showSpecial(false);
  }
}

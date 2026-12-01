import Phaser from 'phaser';
import { t } from '../../i18n';
import { audio } from '../audio';
import { FONT } from '../config';
import { ROOM_FX_DEPTH, confetti, sparkle } from '../fx';
import {
  ASK_ART,
  BUILDING_TOP,
  CAP_BUBBLE,
  CLOCK_AT,
  DEMO_ART,
  DOOR,
  KITCHEN_ORIGIN,
  SIGN_ART,
  STATION_ART,
  UP_WINDOW,
  boardsTexture,
  capBubbleTexture,
  demoTexture,
  flameTexture,
  kitchenTexture,
  schoolAskTexture,
  schoolHouseTexture,
  schoolSignTexture,
  stationTexture,
  toqueTexture,
  windowGlowTexture,
  windowShineTexture,
} from './schoolArt';
import { FACE_BOTTOM, HOUSE_TOP } from './plotArt';
import { SCHOOL_DOOR_X, SCHOOL_HOUSE, SCHOOL_INSTRUCTOR, SCHOOL_STATIONS, SCHOOL_WINDOW, SCHOOL_YARD, type Point } from './layout';
import { ART_RES, addArt } from './paint';
import { Person, type PersonLook } from './Person';
import type { StreetTheme } from './streetThemes';

// The cooking school (GDD 13), on the plot past the bakery at the world's left end. Before the partnership it is a handsome
// old building with boarded ground-floor windows and, once a chef is recruited, a "COOKING SCHOOL PARTNER?" board over the
// door. After it: the windows show a teaching kitchen with an instructor in a tall toque and students in white jackets at
// their stations (one more at levels 10, 25 and 40), the upper windows are lit, a sign hangs over the door and a clock fills
// with the class. When a class graduates the students walk out, toss their toques and a glowing mortarboard bubble waits
// over the school until the player collects the chef cards (tap the school). Night: lit windows. While the restaurant is
// closed the students go home, but the class goes on.

const DEPTH = { house: -1000, boards: -999.9, kitchen: -999.9, clock: -999.7, sign: FACE_BOTTOM + 60, shine: 1100, glow: 6090, bubble: 6095 };
// The levels at which another student joins.
export const SCHOOL_STAGES = [1, 10, 25, 40] as const;
const DOOR_LOOK_Y = FACE_BOTTOM - 70;
const WALK_SPEED = 110;
const CLOCK_STEPS = 60;

const INSTRUCTOR_LOOK: PersonLook = {
  skin: 0xd9a27a,
  hair: 0x3a2a1e,
  hairStyle: 'short',
  female: false,
  scarf: 0xd8452b,
  shirt: 0xffffff,
  pants: 0x3a3a46,
  outfit: { body: 'chefApron', head: 'tallToque' },
};
const STUDENT_LOOKS: PersonLook[] = [
  { skin: 0xf3c29b, hair: 0x8a3a24, hairStyle: 'ponytail', female: true, shirt: 0xffffff, pants: 0x3a3a46, outfit: { body: 'waistApron', head: 'toque' } },
  { skin: 0xb07a52, hair: 0x262626, hairStyle: 'short', female: false, shirt: 0xffffff, pants: 0x3a3a46, outfit: { body: 'waistApron', head: 'toque' } },
  { skin: 0xffdcbf, hair: 0xa8703a, hairStyle: 'bun', female: true, shirt: 0xffffff, pants: 0x3a3a46, outfit: { body: 'waistApron', head: 'toque' } },
  { skin: 0x82573a, hair: 0x3a2a1e, hairStyle: 'short', female: false, shirt: 0xffffff, pants: 0x3a3a46, outfit: { body: 'waistApron', head: 'toque' } },
];

interface Student {
  person: Person;
  station: Phaser.GameObjects.Image;
  flame: Phaser.GameObjects.Image;
  home: Point;
  level: number;
  nextSteam: number;
}

export class School {
  private level = -1;
  private open = true;
  private built = false;
  private askBuilt = false;
  private readonly askArt: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[] = [];
  private readonly closedArt: Phaser.GameObjects.Image[] = [];
  private readonly openArt: Phaser.GameObjects.GameObject[] = [];
  private readonly lights: { image: Phaser.GameObjects.Image; strength: number; ground: boolean }[] = [];
  private clock: Phaser.GameObjects.Graphics | null = null;
  private clockKey = '';
  private instructor: Person | null = null;
  private instructorTable: Phaser.GameObjects.Image | null = null;
  private students: Student[] = [];
  private bubble: Phaser.GameObjects.Image | null = null;
  private bubbleGlow: Phaser.GameObjects.Image | null = null;
  private graduated = false;
  private celebrating = false;
  private destroyed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    street: StreetTheme,
  ) {
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => (this.destroyed = true));
    addArt(scene, SCHOOL_HOUSE.left, BUILDING_TOP, schoolHouseTexture(scene, street), 0, 0).setDepth(DEPTH.house);
    this.closedArt.push(addArt(scene, KITCHEN_ORIGIN.x, KITCHEN_ORIGIN.y, boardsTexture(scene), 0, 0).setDepth(DEPTH.boards));
  }

  get isOpen(): boolean {
    return this.level > 0;
  }

  get hasGraduates(): boolean {
    return this.graduated && this.level > 0;
  }

  // Where the graduation bubble floats (a world point), for the edge pointer.
  get bubblePoint(): Point {
    return { x: SCHOOL_DOOR_X, y: CLOCK_AT.y - 100 };
  }

  // Whether a world point is on the school (a tap there opens the graduates' dialog while a class waits).
  covers(point: Point): boolean {
    return point.x >= SCHOOL_HOUSE.left && point.x <= SCHOOL_HOUSE.right && point.y >= HOUSE_TOP - 80 && point.y <= FACE_BOTTOM + 130;
  }

  // level: the partnership; share: how much of the class has passed (0 to 1); unlocked: whether the invitation shows (a chef is recruited).
  sync(level: number, share: number, graduated: boolean, unlocked: boolean, animate: boolean): void {
    const was = this.level;
    const askOn = level <= 0 && unlocked;
    if (askOn && !this.askBuilt) this.buildAsk();
    this.askArt.forEach((item) => item.setVisible(askOn));
    if (level !== was) {
      this.level = level;
      if (level > 0 && !this.built) this.buildOpen();
      const on = level > 0;
      this.closedArt.forEach((image) => image.setVisible(!on));
      this.openArt.forEach((object) => (object as Phaser.GameObjects.Image).setVisible(on));
      this.applyStudents(animate && was > 0);
      this.applyHours();
      if (on && animate && was <= 0) this.opened();
    }
    if (this.level > 0) this.drawClock(graduated ? 1 : share);
    if (graduated && !this.graduated) {
      this.graduated = true;
      if (this.level > 0 && animate && this.open && !this.celebrating) void this.celebrate();
      else this.showBubble(true);
    } else if (!graduated && this.graduated) {
      this.graduated = false;
      this.showBubble(false);
    }
  }

  private buildAsk(): void {
    this.askBuilt = true;
    const { scene } = this;
    const x = SCHOOL_DOOR_X;
    const y = HOUSE_TOP + 516;
    const board = addArt(scene, x, y, schoolAskTexture(scene), ASK_ART.w / 2, 0).setDepth(DEPTH.sign);
    const label = scene.add
      .text(x + 16, y + 52, t('school.partner'), { fontFamily: FONT, fontSize: '22px', color: '#4a2408', stroke: '#fff2c4', strokeThickness: 3, fontStyle: 'bold', align: 'center' })
      .setOrigin(0.5)
      .setDepth(DEPTH.sign + 1);
    label.setScale(Math.min(1, (ASK_ART.w - 84) / label.width, 52 / label.height));
    const base = label.scaleX;
    scene.tweens.add({ targets: label, scale: { from: base, to: base * 1.07 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: board, angle: { from: -1.4, to: 1.4 }, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.askArt.push(board, label);
  }

  private buildOpen(): void {
    this.built = true;
    const { scene } = this;
    const add = <T extends Phaser.GameObjects.GameObject>(object: T): T => {
      this.openArt.push(object);
      return object;
    };
    add(addArt(scene, KITCHEN_ORIGIN.x, KITCHEN_ORIGIN.y, kitchenTexture(scene), 0, 0).setDepth(DEPTH.kitchen));
    add(addArt(scene, KITCHEN_ORIGIN.x, KITCHEN_ORIGIN.y, windowShineTexture(scene), 0, 0).setDepth(DEPTH.shine));
    // The sign over the door with the school's name, and the clock face (a graphics object redrawn as the class passes).
    const sx = SCHOOL_DOOR_X;
    const sy = HOUSE_TOP + 516;
    const board = add(addArt(scene, sx, sy, schoolSignTexture(scene), SIGN_ART.w / 2, 0).setDepth(DEPTH.sign));
    const label = add(
      scene.add
        .text(sx + 24, sy + 54, t('school.sign'), { fontFamily: FONT, fontSize: '26px', color: '#fff1c2', stroke: '#0b2a2a', strokeThickness: 4, fontStyle: 'bold', align: 'center', wordWrap: { width: 130 } })
        .setOrigin(0.5)
        .setDepth(DEPTH.sign + 1),
    );
    label.setScale(Math.min(1, 104 / label.width, 54 / label.height));
    scene.tweens.add({ targets: board, angle: { from: -1.1, to: 1.1 }, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.clock = add(scene.add.graphics().setDepth(DEPTH.clock));
    // The instructor behind the demonstration table in the left window.
    const demo = add(addArt(scene, SCHOOL_INSTRUCTOR.x, SCHOOL_INSTRUCTOR.y + 24, demoTexture(scene), DEMO_ART.ox, DEMO_ART.oy));
    this.instructorTable = demo;
    demo.setDepth(SCHOOL_INSTRUCTOR.y + 0.5);
    const teacher = new Person(scene, SCHOOL_INSTRUCTOR.x, SCHOOL_INSTRUCTOR.y, 'chef', INSTRUCTOR_LOOK);
    teacher.busy = true;
    teacher.face(1);
    this.instructor = teacher;
    // The students' stations in the right window: a counter, a flame and the student.
    SCHOOL_STATIONS.forEach((home, i) => {
      const station = add(addArt(scene, home.x, home.y + 24, stationTexture(scene), STATION_ART.ox, STATION_ART.oy).setDepth(home.y + 0.5));
      const flame = add(addArt(scene, home.x - 12, home.y + 24 - 62, flameTexture(scene), 15, 34).setDepth(home.y + 0.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9));
      const person = new Person(scene, home.x, home.y, 'chef', STUDENT_LOOKS[i]);
      person.busy = true;
      person.face(i % 2 === 0 ? -1 : 1);
      this.students.push({ person, station, flame, home, level: SCHOOL_STAGES[i], nextSteam: Math.random() * 1000 });
    });
    // Lit windows at night: the five ground and upper windows (added light, strength set from the day).
    const glow = windowGlowTexture(scene);
    const lit = (cx: number, cy: number, w: number, h: number, strength: number, ground: boolean) => {
      const image = add(addArt(scene, cx, cy, glow, 60, 60).setDepth(DEPTH.glow).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
      image.setScale(w / 120, h / 120);
      this.lights.push({ image, strength, ground });
    };
    UP_WINDOW.centers.forEach((cx) => lit(SCHOOL_HOUSE.left + cx, HOUSE_TOP + (UP_WINDOW.top + UP_WINDOW.bottom) / 2, UP_WINDOW.width * 1.5, (UP_WINDOW.bottom - UP_WINDOW.top) * 1.2, 0.34, false));
    [
      [SCHOOL_WINDOW.left1, SCHOOL_WINDOW.right1],
      [SCHOOL_WINDOW.left2, SCHOOL_WINDOW.right2],
    ].forEach(([a, b]) => lit((a + b) / 2, (SCHOOL_WINDOW.top + SCHOOL_WINDOW.bottom) / 2, (b - a) * 1.3, (SCHOOL_WINDOW.bottom - SCHOOL_WINDOW.top) * 1.25, 0.42, true));
    void DOOR;
  }

  // Shows as many students as the level allows; with `animate`, a new one pops in at the station.
  private applyStudents(animate: boolean): void {
    this.students.forEach((s) => {
      const want = this.level >= s.level;
      const visible = want && this.open && !this.celebrating;
      const was = s.station.visible && s.person.visible;
      s.station.setVisible(want);
      s.flame.setVisible(want);
      s.person.setVisible(visible);
      if (want && !was && animate) {
        sparkle(this.scene, s.home.x, s.home.y - 60, 0xffffff, ROOM_FX_DEPTH);
        this.scene.tweens.add({ targets: [s.station], alpha: { from: 0, to: 1 }, duration: 500 });
      }
    });
  }

  private opened(): void {
    const at = { x: SCHOOL_DOOR_X, y: DOOR.top };
    sparkle(this.scene, at.x, at.y, 0xffe08a, ROOM_FX_DEPTH);
    sparkle(this.scene, at.x - 120, at.y + 30, 0xffffff, ROOM_FX_DEPTH);
    sparkle(this.scene, at.x + 120, at.y + 30, 0xffffff, ROOM_FX_DEPTH);
    this.openArt.forEach((object) => {
      const image = object as Phaser.GameObjects.Image;
      if (!('alpha' in image) || (image as unknown) === this.clock || this.lights.some((l) => l.image === image)) return;
      image.setAlpha(0);
      this.scene.tweens.add({ targets: image, alpha: 1, duration: 700 });
    });
  }

  // The restaurant's hours: the students are at their stations only while the doors are open.
  setOpenHours(open: boolean): void {
    this.open = open;
    this.applyHours();
  }

  private applyHours(): void {
    const on = this.level > 0 && this.open;
    this.instructor?.setVisible(on);
    this.instructorTable?.setVisible(this.level > 0);
    if (!this.celebrating) this.students.forEach((s) => s.person.setVisible(on && this.level >= s.level));
  }

  // The clock over the door: a face with the class's share filled in green, gold once it has graduated.
  private drawClock(share: number): void {
    const g = this.clock;
    if (!g) return;
    const step = Math.round(share * CLOCK_STEPS);
    const key = String(step);
    if (key === this.clockKey) return;
    this.clockKey = key;
    const { x, y, r } = CLOCK_AT;
    g.clear();
    g.fillStyle(0x000000, 0.3).fillCircle(x + 2, y + 3, r);
    g.fillStyle(0xfff6e0, 1).fillCircle(x, y, r);
    if (step > 0) {
      g.fillStyle(step >= CLOCK_STEPS ? 0xf2b320 : 0x5cc23a, 1).slice(x, y, r - 4, -Math.PI / 2, -Math.PI / 2 + (step / CLOCK_STEPS) * Math.PI * 2, false).fillPath();
    }
    g.fillStyle(0xfff6e0, 1).fillCircle(x, y, r - 17);
    g.lineStyle(4, 0x8a5a2c, 1).strokeCircle(x, y, r);
    g.lineStyle(2, 0x5a3a1c, 0.9);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.lineBetween(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7), x + Math.cos(a) * (r - 11), y + Math.sin(a) * (r - 11));
    }
    // The hand points at the share, like a stopwatch.
    const a = -Math.PI / 2 + step / CLOCK_STEPS * Math.PI * 2;
    g.lineStyle(3, 0x3a2208, 1).lineBetween(x, y, x + Math.cos(a) * (r - 20), y + Math.sin(a) * (r - 20));
    g.fillStyle(0x3a2208, 1).fillCircle(x, y, 3.4);
  }

  // Light of the day: lamps (0 to 1 at night). The windows glow while a class is on (the ground floor only while the
  // restaurant's doors are open); flames flicker and steam rises from the pots.
  setLamps(lamps: number, time: number): void {
    const flicker = 0.94 + 0.06 * Math.sin(time / 260) * Math.sin(time / 710 + 1.3);
    this.lights.forEach(({ image, strength, ground }) => image.setAlpha(this.level > 0 && (!ground || this.open) ? lamps * strength * flicker : 0));
    this.instructor?.animate(time);
    this.students.forEach((s, i) => {
      s.person.animate(time);
      const active = s.person.visible && !this.celebrating;
      s.flame.setVisible(this.level >= s.level && active);
      if (!active) return;
      s.flame.setScale((0.9 + 0.2 * Math.sin(time / 90 + i * 2)) / ART_RES, (1 + 0.3 * Math.sin(time / 120 + i)) / ART_RES);
      if (time >= s.nextSteam) {
        s.nextSteam = time + 900 + Math.random() * 700;
        this.puff(s.home.x - 12, s.home.y + 24 - 70);
      }
    });
    if (this.bubble && this.bubbleGlow) {
      const bob = Math.sin(time / 480) * 6;
      const at = this.bubblePoint;
      this.bubble.setY(at.y + bob);
      this.bubbleGlow.setPosition(at.x, at.y - 56 + bob).setAlpha(0.45 + 0.25 * Math.sin(time / 380));
    }
  }

  // A puff of steam rising from a pot.
  private puff(x: number, y: number): void {
    const dot = this.scene.add.ellipse(x + Phaser.Math.Between(-4, 4), y, 12, 9, 0xffffff, 0.55).setDepth(DEPTH.shine - 1);
    this.scene.tweens.add({ targets: dot, y: y - 38, x: dot.x + Phaser.Math.Between(-8, 8), scaleX: 2.2, scaleY: 1.8, alpha: 0, duration: 1500, ease: 'Sine.easeOut', onComplete: () => dot.destroy() });
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  // The class has graduated: the students walk out of the school's door into the yard, toss their toques and cheer, then the
  // mortarboard bubble appears and they go back to their stations.
  private async celebrate(): Promise<void> {
    const { scene } = this;
    this.celebrating = true;
    const active = this.students.filter((s) => this.level >= s.level && s.person.visible);
    if (active.length === 0) {
      this.celebrating = false;
      this.showBubble(true);
      return;
    }
    audio.play('unlock', 0.9);
    await Promise.all(
      active.map(async (s, i) => {
        s.person.busy = false;
        s.station.setVisible(true);
        await s.person.walkTo({ x: SCHOOL_DOOR_X + (i - 1.5) * 30, y: DOOR_LOOK_Y }, WALK_SPEED);
        if (this.destroyed) return;
        await s.person.walkTo(SCHOOL_YARD[i], WALK_SPEED);
      }),
    );
    if (this.destroyed) return;
    const toque = toqueTexture(scene);
    const center = { x: SCHOOL_DOOR_X, y: SCHOOL_YARD[0].y - 70 };
    active.forEach((s, i) => {
      s.person.face(i % 2 === 0 ? 1 : -1);
      const hat = scene.add.image(s.person.x, s.person.y - 118, toque).setScale(1 / ART_RES).setDepth(ROOM_FX_DEPTH - 20);
      scene.tweens.add({
        targets: hat,
        x: hat.x + Phaser.Math.Between(-60, 60),
        y: hat.y - Phaser.Math.Between(130, 190),
        angle: Phaser.Math.Between(-420, 420),
        duration: 650,
        ease: 'Sine.easeOut',
        onComplete: () =>
          scene.tweens.add({ targets: hat, y: hat.y + 150, alpha: 0, angle: hat.angle + 200, duration: 700, ease: 'Quad.easeIn', onComplete: () => hat.destroy() }),
      });
      scene.tweens.add({ targets: s.person, y: s.person.y - 14, duration: 180, yoyo: true, repeat: 2, ease: 'Sine.easeOut', delay: i * 60 });
    });
    confetti(scene, center.x, center.y, ROOM_FX_DEPTH);
    sparkle(scene, center.x - 60, center.y, 0xffe08a, ROOM_FX_DEPTH);
    sparkle(scene, center.x + 60, center.y, 0xffffff, ROOM_FX_DEPTH);
    this.showBubble(true);
    await this.delay(2000);
    if (this.destroyed) return;
    await Promise.all(
      active.map(async (s) => {
        await s.person.walkTo({ x: SCHOOL_DOOR_X + (s.home.x < SCHOOL_DOOR_X ? -30 : 30), y: DOOR_LOOK_Y }, WALK_SPEED);
        if (this.destroyed) return;
        await s.person.walkTo(s.home, WALK_SPEED);
        s.person.busy = true;
        s.person.face(s.home.x % 2 === 0 ? 1 : -1);
      }),
    );
    this.celebrating = false;
    this.applyHours();
  }


  // The glowing mortarboard bubble over the school while a class waits.
  private showBubble(on: boolean): void {
    const { scene } = this;
    if (on) {
      if (this.bubble || this.level <= 0) return;
      const at = this.bubblePoint;
      const glow = scene.add.image(at.x, at.y - 56, windowGlowTexture(scene)).setScale(1.1).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.bubble - 1).setAlpha(0.5);
      this.bubbleGlow = glow;
      const bubble = scene.add.image(at.x, at.y + 20, capBubbleTexture(scene)).setOrigin(50 / CAP_BUBBLE.w, 112 / CAP_BUBBLE.h).setScale(0).setDepth(DEPTH.bubble);
      this.bubble = bubble;
      scene.tweens.add({ targets: bubble, scale: 1 / ART_RES, duration: 400, ease: 'Back.easeOut' });
    } else {
      const bubble = this.bubble;
      const glow = this.bubbleGlow;
      this.bubble = null;
      this.bubbleGlow = null;
      glow?.destroy();
      if (bubble) scene.tweens.add({ targets: bubble, scale: 0, alpha: 0, duration: 250, onComplete: () => bubble.destroy() });
    }
  }

  // Dev and the scene: the instructor hops when the school is tapped without graduates.
  poke(): void {
    const teacher = this.instructor;
    if (!teacher || this.level <= 0 || !this.open) return;
    audio.play('coin', 0.5);
    this.scene.tweens.add({ targets: teacher, y: teacher.y - 16, duration: 170, yoyo: true, repeat: 1, ease: 'Sine.easeOut' });
  }
}

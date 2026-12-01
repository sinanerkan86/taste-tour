import Phaser from 'phaser';
import { EVENTS } from '../../core/economy';
import { ROOM_FX_DEPTH, sparkle } from '../fx';
import { instrumentTexture, INSTRUMENT_SIZE } from './buskerArt';
import { caseTexture, CASE_SIZE, glintTexture, noteTexture, NOTE_SHAPES, NOTE_SIZE } from './buskerNotes';
import { BUSKERS, BUSKER_SPOT, LISTENER_OFFSETS, type BuskerId, type BuskerSpec } from './buskerThemes';
import { CUSTOMER_ENDS, STREET_ENDS, type Point } from './layout';
import { ART_RES, addArt } from './paint';
import { Person } from './Person';

// The street musician event (GDD 6e and 13): a busker of the city walks in along the pavement, sets up near the curb
// with an open instrument case and plays. Notes rise from the instrument; tapping one catches it (the scene pays the
// tip). Every caught note brings a listener, up to a few, who stand around the busker and sway. When the set ends the
// busker bows, the listeners clap and go (the view sends them to the queue or on their way) and the busker packs up.
// Visual life and the note hit-test only: the economy is in core/economy/events.ts.

const BUSKER_SCALE = 1.25;
const WALK_IN_SPEED = 230;
const LISTENER_SPEED = 190;
// A tap this close to a note (world pixels) catches it, generous because notes drift.
const CATCH_RADIUS = 76;
// How far a note rises, and how much it sways sideways.
const RISE = 330;
const SWAY = 34;
const BEAT_MS = 540;
const CASE_OFFSET = { x: 0, y: 34 };

interface Note {
  image: Phaser.GameObjects.Image;
  age: number;
  start: Point;
  phase: number;
  // The sway's size, so notes do not all follow the same curve.
  swing: number;
}

interface Listener {
  person: Person;
  arrived: boolean;
  sway: Phaser.Tweens.Tween | null;
}

export interface BuskerHooks {
  addPerson(person: Person): Person;
  // The set is over for this listener: they join the queue or walk on (the view decides).
  listenerDone(person: Person): void;
  // The busker has gone.
  removed?(): void;
}

export class Busker {
  private readonly spec: BuskerSpec;
  private person: Person | null = null;
  private instrument: Phaser.GameObjects.Image | null = null;
  private caseImage: Phaser.GameObjects.Image | null = null;
  private readonly notes: Note[] = [];
  private readonly listeners: Listener[] = [];
  private playing = false;
  private active = false;
  private ending = false;
  private noteTimer = 0;
  private caught = 0;
  private fromLeft = true;
  private destroyed = false;
  // Called when a note floats away uncaught while the set is on.
  onMiss: () => void = () => {};

  constructor(
    private readonly scene: Phaser.Scene,
    cityId: string,
    private readonly hooks: BuskerHooks,
  ) {
    this.spec = BUSKERS[(cityId in BUSKERS ? cityId : 'istanbul') as BuskerId];
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => (this.destroyed = true));
  }

  // The point the event card and the edge cue point at: the busker's feet.
  get spot(): Point {
    return { x: BUSKER_SPOT.x, y: BUSKER_SPOT.y - 60 };
  }

  get isActive(): boolean {
    return this.active;
  }

  // The busker is in place and playing.
  get ready(): boolean {
    return this.playing;
  }

  // The busker walks in from the pavement's end nearest to the viewer's left or right edge (world x of the view's edges).
  async start(viewLeft: number, viewRight: number): Promise<void> {
    if (this.active) return;
    this.active = true;
    this.ending = false;
    this.caught = 0;
    this.fromLeft = BUSKER_SPOT.x - viewLeft < viewRight - BUSKER_SPOT.x;
    const edge = this.fromLeft ? viewLeft - 90 : viewRight + 90;
    const startX = Phaser.Math.Clamp(edge, STREET_ENDS.left, STREET_ENDS.right);
    const { scene, spec } = this;
    const person = new Person(scene, startX, BUSKER_SPOT.y, 'customer', spec.look);
    person.sizeFactor = BUSKER_SCALE;
    this.person = person;
    this.instrument = addArt(scene, startX, BUSKER_SPOT.y, instrumentTexture(scene, spec.id), INSTRUMENT_SIZE / 2, INSTRUMENT_SIZE / 2).setDepth(person.depth + 0.5);
    await person.walkTo({ x: BUSKER_SPOT.x, y: BUSKER_SPOT.y }, WALK_IN_SPEED);
    if (this.destroyed || !this.active) return;
    person.face(this.fromLeft ? 1 : -1);
    // Set the case down in front, with a little hop.
    this.caseImage = addArt(scene, BUSKER_SPOT.x + CASE_OFFSET.x, BUSKER_SPOT.y + CASE_OFFSET.y, caseTexture(scene, spec.lining), CASE_SIZE.w / 2, CASE_SIZE.h - 8)
      .setDepth(BUSKER_SPOT.y + 1)
      .setScale(0);
    scene.tweens.add({ targets: this.caseImage, scale: 1 / ART_RES, duration: 260, ease: 'Back.easeOut' });
    person.busy = true;
    this.playing = true;
    this.noteTimer = 0.5;
  }

  // Every frame: the busker's own animation, the instrument's motion, new notes and the notes' drift.
  update(time: number, delta: number): void {
    const person = this.person;
    if (!person || this.destroyed) return;
    const dt = Math.min(delta / 1000, 0.1);
    person.animate(time);
    this.moveInstrument(time);
    if (this.playing && !this.ending) {
      this.noteTimer -= dt;
      if (this.noteTimer <= 0) {
        this.noteTimer = Phaser.Math.FloatBetween(EVENTS.musician.noteGap.min, EVENTS.musician.noteGap.max);
        this.spawnNote();
      }
    }
    this.moveNotes(dt);
  }

  // The instrument follows the busker's hands and moves in time with the music.
  private moveInstrument(time: number): void {
    const { person, instrument, spec } = this;
    if (!person || !instrument) return;
    const s = person.scaleX;
    const { hold } = spec;
    const phase = (time / BEAT_MS) * Math.PI * 2;
    const play = this.playing && !this.ending ? 1 : 0;
    let angle = hold.angle;
    let lift = 0;
    let stretch = 1;
    if (spec.motion === 'strum') {
      angle += Math.sin(phase) * 5 * play;
      lift = Math.abs(Math.sin(phase)) * 3 * play;
    } else if (spec.motion === 'squeeze') {
      stretch = 1 + Math.sin(phase) * 0.13 * play;
    } else {
      angle += Math.sin(phase / 2) * 5 * play;
      lift = Math.sin(phase) * 1.5 * play;
    }
    instrument
      .setPosition(person.x + hold.x * s, person.y + (hold.y - lift) * s)
      .setAngle(angle)
      .setScale((hold.scale * s * stretch) / ART_RES, (hold.scale * s) / ART_RES)
      .setDepth(person.depth + 0.5);
  }

  private spawnNote(): void {
    const { scene, spec, person } = this;
    if (!person) return;
    const s = person.scaleX;
    const shape = Phaser.Utils.Array.GetRandom(NOTE_SHAPES);
    const start = { x: person.x + (spec.hold.x + 10) * s, y: person.y + (spec.hold.y - 36) * s };
    const image = addArt(scene, start.x, start.y, noteTexture(scene, spec.note, shape), NOTE_SIZE.w / 2, NOTE_SIZE.h / 2)
      .setDepth(ROOM_FX_DEPTH - 10)
      .setAlpha(0)
      .setScale(0.4 / ART_RES);
    this.notes.push({ image, age: 0, start, phase: Math.random() * Math.PI * 2, swing: SWAY * Phaser.Math.FloatBetween(0.7, 1.2) });
  }

  private moveNotes(dt: number): void {
    const float = EVENTS.musician.noteFloatSeconds;
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const note = this.notes[i];
      note.age += dt * (this.ending ? 1.6 : 1);
      const t = note.age / float;
      if (t >= 1) {
        note.image.destroy();
        this.notes.splice(i, 1);
        if (!this.ending) this.onMiss();
        continue;
      }
      const rise = 1 - Math.pow(1 - t, 1.6);
      note.image.setPosition(note.start.x + Math.sin(t * Math.PI * 3 + note.phase) * note.swing + t * 20 * (this.fromLeft ? 1 : -1), note.start.y - rise * RISE);
      const pulse = 1 + Math.sin(t * 20 + note.phase) * 0.05;
      note.image.setScale((Math.min(1, 0.4 + t * 6) * pulse) / ART_RES).setRotation(Math.sin(t * 6 + note.phase) * 0.2);
      note.image.setAlpha(Math.min(1, t * 10) * (t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1));
    }
  }

  // A tap at a world point: catches the nearest note within reach (it pops, a coin drops into the case and a listener
  // stops to hear). Returns the note's place, or null when none was there.
  catchAt(at: Point): Point | null {
    if (!this.playing || this.ending) return null;
    let best = -1;
    let bestDistance = CATCH_RADIUS;
    this.notes.forEach((note, i) => {
      const distance = Phaser.Math.Distance.Between(note.image.x, note.image.y, at.x, at.y);
      if (distance < bestDistance) {
        best = i;
        bestDistance = distance;
      }
    });
    if (best < 0) return null;
    const [note] = this.notes.splice(best, 1);
    const place = { x: note.image.x, y: note.image.y };
    this.scene.tweens.add({ targets: note.image, scale: (note.image.scaleX * 1.8), alpha: 0, duration: 220, ease: 'Quad.easeOut', onComplete: () => note.image.destroy() });
    sparkle(this.scene, place.x, place.y, this.spec.note, ROOM_FX_DEPTH);
    this.dropCoin(place);
    this.caught++;
    if (this.caught <= EVENTS.musician.listeners) void this.addListener(this.caught - 1);
    return place;
  }

  // A coin from the caught note drops into the open case, with a glint.
  private dropCoin(from: Point): void {
    const { scene } = this;
    const target = { x: BUSKER_SPOT.x + CASE_OFFSET.x + Phaser.Math.Between(-22, 22), y: BUSKER_SPOT.y + CASE_OFFSET.y - 14 };
    const coin = scene.add.image(from.x, from.y, 'coin').setScale(0.2).setDepth(ROOM_FX_DEPTH - 8);
    scene.tweens.add({ targets: coin, x: target.x, duration: 420, ease: 'Sine.easeInOut' });
    scene.tweens.add({
      targets: coin,
      y: target.y,
      duration: 420,
      ease: 'Quad.easeIn',
      onComplete: () => {
        coin.destroy();
        const glint = scene.add
          .image(target.x, target.y - 4, glintTexture(scene))
          .setScale(0)
          .setDepth(BUSKER_SPOT.y + 2)
          .setBlendMode(Phaser.BlendModes.ADD);
        scene.tweens.add({ targets: glint, scale: 1.1 / ART_RES, duration: 150, yoyo: true, onComplete: () => glint.destroy() });
      },
    });
  }

  // A new person walks up and stands in the arc around the busker, swaying to the music.
  private async addListener(index: number): Promise<void> {
    const offset = LISTENER_OFFSETS[index];
    const fromLeft = offset.x < 0 ? Math.random() < 0.7 : Math.random() < 0.3;
    const y = BUSKER_SPOT.y + offset.y;
    const person = this.hooks.addPerson(new Person(this.scene, fromLeft ? CUSTOMER_ENDS.left : CUSTOMER_ENDS.right, y + Phaser.Math.Between(-6, 6), 'customer'));
    const listener: Listener = { person, arrived: false, sway: null };
    this.listeners.push(listener);
    await person.walkTo({ x: BUSKER_SPOT.x + offset.x, y }, LISTENER_SPEED);
    if (this.destroyed || !person.active) return;
    // Still listening (the set may have ended on the way: then they were sent off already).
    if (!this.listeners.includes(listener)) return;
    listener.arrived = true;
    person.face(offset.x < 0 ? 1 : -1);
    listener.sway = this.scene.tweens.add({
      targets: person,
      angle: { from: -2.5, to: 2.5 },
      duration: BEAT_MS * 2 + Math.random() * 200,
      delay: Math.random() * 400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // The set is over: the notes fade, the busker bows, the listeners clap and go, the busker packs up and walks off.
  async finish(): Promise<void> {
    const person = this.person;
    if (!this.active || this.ending || !person) return;
    this.ending = true;
    this.playing = false;
    person.busy = false;
    const { scene } = this;
    scene.tweens.add({ targets: person, angle: 9, duration: 380, yoyo: true, hold: 300, ease: 'Sine.easeInOut', onComplete: () => person.setAngle(0) });
    // Applause: a small hop, then off to the queue or along the pavement.
    this.listeners.forEach(({ person: listener, sway }, i) => {
      sway?.stop();
      scene.tweens.add({ targets: listener, angle: 0, duration: 120 });
      scene.time.delayedCall(250 + i * 150, () => {
        if (!listener.active) return;
        scene.tweens.add({ targets: listener, y: listener.y - 12, duration: 130, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
      });
      scene.time.delayedCall(1250 + i * 260, () => {
        if (listener.active) this.hooks.listenerDone(listener);
      });
    });
    this.listeners.length = 0;
    await new Promise<void>((resolve) => scene.time.delayedCall(1100, resolve));
    if (this.destroyed) return;
    // Pack up: the case closes away, the busker walks off the way they came.
    if (this.caseImage) {
      const image = this.caseImage;
      scene.tweens.add({ targets: image, scale: 0, alpha: 0, duration: 260, ease: 'Back.easeIn', onComplete: () => image.destroy() });
      this.caseImage = null;
    }
    const edge = this.fromLeft ? STREET_ENDS.left : STREET_ENDS.right;
    await person.walkTo({ x: edge, y: BUSKER_SPOT.y }, 200);
    this.clear();
  }

  private clear(): void {
    this.notes.forEach((note) => note.image.destroy());
    this.notes.length = 0;
    this.instrument?.destroy();
    this.instrument = null;
    this.caseImage?.destroy();
    this.caseImage = null;
    this.person?.destroy();
    this.person = null;
    this.active = false;
    this.playing = false;
    this.ending = false;
    this.hooks.removed?.();
  }
}

import Phaser from 'phaser';
import type { ChefId } from '../../core/economy';
import { FONT } from '../config';
import { ROOM_FX_DEPTH, sparkle } from '../fx';
import { chefName } from '../ui/progressText';
import { CHEF_LOOKS, DUTY_TOQUE_BAND } from './chefLooks';
import { clocheDomeTexture, clochePlateTexture, dutyGlowTexture, dutyStarTexture, nameTagTexture, spoonTexture } from './headChefArt';
import { CHEF_Y, type Point } from './layout';
import { ART_RES, addArt } from './paint';
import { Person, createPlate } from './Person';

// The chef on duty (GDD 6f): the recruited chef the player put in charge of the kitchen stands at the head of the pass in
// their own look, larger than the line cooks and in a toque with a gold band. They never replace a line cook (those follow
// the economy's staff count): they taste with a spoon, season with a flourish and plate, over and over, and now and then
// raise a glowing cloche plate overhead (the signature dish: the scene pays it when it is tapped). A name tag shows over
// them only while the kitchen is looked at or the chef was tapped.

export const HEAD_CHEF_SPOT: Point = { x: 740, y: CHEF_Y + 8 };
// Drawn this much larger than a line cook.
const SIZE_FACTOR = 1.35;
// The chef's reach for taps: a box around the body (and the plate overhead).
const TAP_BOX = { left: -50, right: 50, top: -230, bottom: 8 };
const TAG_MS = 3200;

type Move = 'idle' | 'taste' | 'season' | 'plate';
// Seconds of each move; the chef rests between rounds.
const MOVES: { move: Move; seconds: number }[] = [
  { move: 'taste', seconds: 2.6 },
  { move: 'idle', seconds: 0.8 },
  { move: 'season', seconds: 2.2 },
  { move: 'idle', seconds: 0.6 },
  { move: 'plate', seconds: 2.4 },
  { move: 'idle', seconds: 2.8 },
];
const PLATE_FOODS = [0xe0503f, 0xf5a623, 0x5fae4a, 0xc9803a, 0xe8c36a];

interface Plate {
  glow: Phaser.GameObjects.Image;
  plate: Phaser.GameObjects.Image;
  dome: Phaser.GameObjects.Image;
  stars: Phaser.GameObjects.Image[];
  tweens: Phaser.Tweens.Tween[];
}

export class HeadChef {
  private person: Person | null = null;
  private chef: ChefId | null = null;
  private spoon: Phaser.GameObjects.Image | null = null;
  private tag: Phaser.GameObjects.Container | null = null;
  private tagUntil = 0;
  private focused = false;
  private cloche: Plate | null = null;
  private open = true;
  private moveIndex = 0;
  private moveLeft = 1;
  private currentMove: Move = 'idle';
  private carried: Phaser.GameObjects.Container | null = null;
  private seasoningNext = 0;
  // Seconds of the plate lifted overhead and the opening that follows a tap.
  private opening = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: { addPerson: (person: Person) => void; removePerson: (person: Person) => void },
  ) {}

  get chefId(): ChefId | null {
    return this.chef;
  }

  // Who is on duty (null: nobody). A new chef replaces the old one in place.
  sync(id: ChefId | null, animate: boolean): void {
    if (id === this.chef) return;
    this.clearPerson();
    this.chef = id;
    if (id === null) return;
    const look = { ...CHEF_LOOKS[id], trim: DUTY_TOQUE_BAND };
    const person = new Person(this.scene, HEAD_CHEF_SPOT.x, HEAD_CHEF_SPOT.y, 'chef', look);
    person.setStyle(3);
    person.sizeFactor = SIZE_FACTOR;
    person.face(-1);
    this.hooks.addPerson(person);
    this.person = person;
    const spoon = this.scene.add.image(0, 0, spoonTexture(this.scene)).setScale(1 / ART_RES).setOrigin(0.5, 0.1).setVisible(false);
    person.attachToHand(1, spoon, 0, 14);
    this.spoon = spoon;
    if (!this.open) person.setAlpha(0);
    this.moveIndex = 0;
    this.moveLeft = 0.6;
    this.currentMove = 'idle';
    if (animate && this.open) {
      sparkle(this.scene, person.x, person.y - 110, 0xffe08a, ROOM_FX_DEPTH);
      person.setAlpha(0);
      this.scene.tweens.add({ targets: person, alpha: 1, duration: 400 });
    }
  }

  private clearPerson(): void {
    this.showPlate(false, true);
    this.tag?.destroy();
    this.tag = null;
    this.carried?.destroy();
    this.carried = null;
    if (this.person) {
      this.hooks.removePerson(this.person);
      this.person = null;
    }
    this.spoon = null;
  }

  // The chef goes home with the restaurant's closing time and is back at opening.
  setOpenHours(open: boolean): void {
    if (this.open === open) return;
    this.open = open;
    const person = this.person;
    if (!person) return;
    this.scene.tweens.add({ targets: person, alpha: open ? 1 : 0, duration: 600 });
    if (!open) this.showPlate(false);
  }

  // --- The name tag -----------------------------------------------------------------------

  // The tag stays while the kitchen is the open part of the restaurant.
  setFocused(on: boolean): void {
    this.focused = on;
  }

  // Whether a world point is on the chef (a tap there shows the tag; with a plate up it opens it).
  covers(at: Point): boolean {
    const person = this.person;
    if (!person || !this.open) return false;
    const scale = person.scaleX;
    return (
      at.x >= person.x + TAP_BOX.left * scale &&
      at.x <= person.x + TAP_BOX.right * scale &&
      at.y >= person.y + (this.cloche ? TAP_BOX.top - 40 : TAP_BOX.top * 0.62) * scale &&
      at.y <= person.y + TAP_BOX.bottom * scale
    );
  }

  // A tap on the chef: the tag shows for a moment and the chef gives a little hop.
  poke(): void {
    const person = this.person;
    if (!person) return;
    this.tagUntil = this.scene.time.now + TAG_MS;
    if (!this.opening) this.hop();
  }

  private hop(): void {
    const person = this.person;
    if (!person) return;
    this.scene.tweens.add({ targets: person, y: person.y - 14, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
  }

  private updateTag(time: number): void {
    const person = this.person;
    const show = !!person && this.open && (this.focused || this.scene.time.now < this.tagUntil);
    if (!show || !person) {
      if (this.tag) this.tag.setVisible(false);
      return;
    }
    if (!this.tag) {
      const label = this.scene.add.text(0, -32, chefName(this.chef!), { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#4a2f12' }).setOrigin(0.5);
      const width = Math.round(Math.max(96, label.width + 40));
      const background = this.scene.add.image(0, 0, nameTagTexture(this.scene, width)).setScale(1 / ART_RES).setOrigin(0.5, 1);
      label.setPosition(0, -34);
      this.tag = this.scene.add.container(0, 0, [background, label]).setDepth(ROOM_FX_DEPTH - 40);
    }
    this.tag.setVisible(true);
    const scale = person.scaleX;
    this.tag.setPosition(person.x, person.y - (this.cloche ? 262 : 222) * scale + Math.sin(time * 0.004) * 2).setScale(0.9);
  }

  // --- Moves ------------------------------------------------------------------------------

  // Called every frame by the view with the time of day's openness; runs the chef's rounds of tasting, seasoning and plating.
  update(time: number, delta: number): void {
    const person = this.person;
    if (!person) return;
    this.updateTag(time);
    if (!this.open || this.cloche) return;
    this.moveLeft -= delta / 1000;
    if (this.moveLeft > 0) {
      if (this.currentMove === 'season' && time > this.seasoningNext) {
        this.seasoningNext = time + 140;
        this.sprinkle();
      }
      return;
    }
    const step = MOVES[this.moveIndex % MOVES.length];
    this.moveIndex++;
    this.moveLeft = step.seconds;
    this.begin(step.move);
  }

  private begin(move: Move): void {
    const person = this.person;
    if (!person) return;
    this.currentMove = move;
    this.spoon?.setVisible(move === 'taste');
    this.carried?.destroy();
    this.carried = null;
    if (move === 'taste') person.setArmPose('taste');
    else if (move === 'season') person.setArmPose('season');
    else person.setArmPose(null);
    if (move === 'plate') {
      const plate = createPlate(this.scene, Phaser.Utils.Array.GetRandom(PLATE_FOODS)).setScale(0.8);
      person.hands.add(plate);
      this.carried = plate;
      this.scene.time.delayedCall(1700, () => {
        if (this.carried === plate && person.active) {
          sparkle(this.scene, person.x - 20 * person.scaleX, person.y - 90 * person.scaleX, 0xfff3c4, ROOM_FX_DEPTH);
          plate.destroy();
          if (this.carried === plate) this.carried = null;
        }
      });
    }
    if (move === 'taste') {
      // A satisfied nod after the spoon.
      this.scene.time.delayedCall(1700, () => this.currentMove === 'taste' && this.hop());
    }
  }

  // A pinch of seasoning falls from the raised hand.
  private sprinkle(): void {
    const person = this.person;
    if (!person) return;
    const scale = person.scaleX;
    const x = person.x + 34 * scale;
    const y = person.y - 168 * scale;
    const grain = this.scene.add.circle(x + Phaser.Math.Between(-4, 4), y, 2.2, Phaser.Utils.Array.GetRandom([0xfff3c4, 0xe8b53a, 0xd8452b]), 1).setDepth(person.depth + 1);
    this.scene.tweens.add({
      targets: grain,
      y: y + 70 * scale,
      x: grain.x + Phaser.Math.Between(-10, 8),
      alpha: 0,
      duration: 560,
      ease: 'Quad.easeIn',
      onComplete: () => grain.destroy(),
    });
  }

  // --- The signature plate ------------------------------------------------------------------

  get hasPlate(): boolean {
    return this.cloche !== null && !this.opening;
  }

  // Where the plate floats, for effects (over the chef's head).
  get platePoint(): Point {
    const person = this.person;
    const scale = person ? person.scaleX : 1;
    return { x: HEAD_CHEF_SPOT.x, y: HEAD_CHEF_SPOT.y - 166 * scale };
  }

  // Raises the glowing cloche overhead (or lowers it again, quietly).
  showPlate(on: boolean, immediate = false): void {
    const person = this.person;
    if (!on) {
      const old = this.cloche;
      this.cloche = null;
      this.opening = false;
      person?.setArmPose(null);
      if (!old) return;
      old.tweens.forEach((tween) => tween.remove());
      const all = [old.glow, old.plate, old.dome, ...old.stars];
      if (immediate) all.forEach((item) => item.destroy());
      else {
        this.scene.tweens.add({ targets: all, alpha: 0, duration: 260, onComplete: () => all.forEach((item) => item.destroy()) });
      }
      return;
    }
    if (this.cloche || !person) return;
    const scene = this.scene;
    this.carried?.destroy();
    this.carried = null;
    this.spoon?.setVisible(false);
    person.setArmPose('raise');
    const at = this.platePoint;
    const depth = ROOM_FX_DEPTH - 30;
    const glow = addArt(scene, at.x, at.y - 18, dutyGlowTexture(scene), 70, 70).setDepth(depth - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9).setScale(1.1);
    const plate = addArt(scene, at.x, at.y + 6, clochePlateTexture(scene), 38, 2).setDepth(depth).setScale(0 / ART_RES);
    const dome = addArt(scene, at.x, at.y + 6, clocheDomeTexture(scene), 34, 44).setDepth(depth + 1).setScale(0 / ART_RES);
    const target = 0.72 / ART_RES;
    scene.tweens.add({ targets: [plate, dome], scale: target, duration: 420, ease: 'Back.easeOut' });
    const stars = [0, 1, 2].map(() => addArt(scene, at.x, at.y - 18, dutyStarTexture(scene), 10, 10).setDepth(depth + 2).setBlendMode(Phaser.BlendModes.ADD).setScale(0.6 / ART_RES * 2));
    const tweens: Phaser.Tweens.Tween[] = [
      scene.tweens.add({ targets: glow, alpha: { from: 0.9, to: 0.45 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
      scene.tweens.add({ targets: [plate, dome], y: `-=${7}`, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 450 }),
    ];
    stars.forEach((star, i) => {
      // Each star circles the plate at its own pace.
      const state = { angle: (i * Math.PI * 2) / 3 };
      tweens.push(
        scene.tweens.add({
          targets: state,
          angle: state.angle + Math.PI * 2,
          duration: 2400 + i * 500,
          repeat: -1,
          onUpdate: () => {
            star.setPosition(at.x + Math.cos(state.angle) * (46 + i * 4), at.y - 18 + Math.sin(state.angle) * (26 + i * 3));
            star.setAlpha(0.55 + 0.45 * Math.sin(state.angle * 2 + i));
          },
        }),
      );
    });
    this.cloche = { glow, plate, dome, stars, tweens };
  }

  // The plate is opened: the dome lifts off with a burst of light and the chef hops with joy.
  async openPlate(): Promise<void> {
    const cloche = this.cloche;
    const person = this.person;
    if (!cloche || this.opening) return;
    this.opening = true;
    const { scene } = this;
    cloche.tweens.forEach((tween) => tween.remove());
    scene.tweens.add({ targets: cloche.dome, y: cloche.dome.y - 40, angle: 22, alpha: 0, duration: 520, ease: 'Quad.easeOut' });
    scene.tweens.add({ targets: cloche.glow, scale: 2.2, alpha: 0, duration: 650 });
    const at = this.platePoint;
    for (let i = 0; i < 5; i++) {
      scene.time.delayedCall(i * 90, () => sparkle(scene, at.x + Phaser.Math.Between(-50, 50), at.y + Phaser.Math.Between(-30, 20), i % 2 === 0 ? 0xffe08a : 0xffffff, ROOM_FX_DEPTH));
    }
    if (person) {
      person.setArmPose(null);
      scene.tweens.add({ targets: person, y: person.y - 26, duration: 190, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });
    }
    await new Promise<void>((resolve) => scene.time.delayedCall(900, () => resolve()));
    this.showPlate(false);
    this.moveLeft = 1.2;
  }

  destroy(): void {
    this.clearPerson();
  }
}

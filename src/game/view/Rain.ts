import Phaser from 'phaser';
import { ROOM_FX_DEPTH } from '../fx';
import { DOOR_OUT, FRONT, ROOF, STREET, WORLD } from './layout';
import { ART_RES, addArt } from './paint';
import type { Person } from './Person';
import {
  RAINBOW,
  UMBRELLA_COLORS,
  UMBRELLA_HAND,
  dropBubbleTexture,
  puddleTexture,
  rainbowTexture,
  rippleTexture,
  sheenTexture,
  streakTexture,
  umbrellaTexture,
} from './rainArt';

// The rain shower's look (GDD 6e and 13, step 3c): slanted streaks over everything outdoors (the building's dining room
// and kitchen under the roof stay dry), splash rings on the pavement and road, puddles, a wet sheen on the road that
// dries slowly, umbrellas over the passers-by, a water drop over soaked ones and a rainbow after the rain. The grey light
// is DayLight.setWeather, the darker clouds Skyline.setOvercast, the hiss audio.setRain. Visual only: the economy and
// the umbrella service are in the scene.

const STREAK_COUNT = 420;
const RIPPLE_POOL = 56;
const FADE_SECONDS = 4;
// How long the road stays wet after the rain stops.
const DRY_SECONDS = 25;
// The streaks fall this steeply sideways (pixels left per pixel down).
const SLANT = 0.3;
const STREAK_DEPTH = ROOM_FX_DEPTH - 200;
const GROUND_DEPTH = -994.4;
// The rainbow: starts a few seconds after the rain, fades in, holds and fades out.
const RAINBOW_DELAY = 3;
const RAINBOW_SECONDS = 20;
const RAINBOW_ALPHA = 0.5;
// The arc's base sits on the horizon behind the skyline (ROOF.horizon) and is squashed so its top stays inside the sky
// (the world's top is ROOF.top, about 300 px above the horizon).
const RAINBOW_AT = { x: 760, y: ROOF.horizon + 5 };
const RAINBOW_SQUASH = 0.47;
const PUDDLES: { x: number; y: number; scale: number }[] = [
  [-560, 1300, 1], [-380, 1250, 0.8], [-200, 1316, 1.1], [60, 1282, 0.9], [210, 1318, 1], [470, 1260, 0.8], [620, 1322, 1.2],
  [790, 1270, 0.9], [940, 1314, 1], [1120, 1262, 0.8], [1290, 1320, 1.1], [1480, 1274, 0.9], [1650, 1312, 1],
].map(([x, y, scale]) => ({ x, y, scale }));

interface Streak {
  image: Phaser.GameObjects.Image;
  speed: number;
}

interface Ripple {
  image: Phaser.GameObjects.Image;
  age: number;
  life: number;
  size: number;
}

interface Attached {
  person: Person;
  image: Phaser.GameObjects.Image;
  phase: number;
}

export class Rain {
  // How hard it rains now (0 to 1): fades in and out over a few seconds.
  intensity = 0;
  // How wet the ground is (0 to 1): follows the rain and dries slowly after it.
  wet = 0;
  private target = 0;
  private readonly streaks: Streak[] = [];
  private readonly ripples: Ripple[] = [];
  private readonly puddles: Phaser.GameObjects.Image[] = [];
  private readonly sheen: Phaser.GameObjects.Image;
  private readonly pavement: Phaser.GameObjects.Rectangle;
  private readonly rainbow: Phaser.GameObjects.Image;
  private rainbowAge: number | null = null;
  private readonly umbrellas: Attached[] = [];
  private readonly drops: Attached[] = [];
  private streaksShown = false;
  private spawnDebt = 0;

  constructor(private readonly scene: Phaser.Scene) {
    const streak = streakTexture(scene);
    for (let i = 0; i < STREAK_COUNT; i++) {
      const size = 0.6 + Math.random() * 0.8;
      const image = scene.add
        .image(0, 0, streak)
        .setScale(size / ART_RES, size / ART_RES)
        .setRotation(Math.atan(SLANT))
        .setAlpha(0.3 + size * 0.35)
        .setDepth(STREAK_DEPTH)
        .setVisible(false);
      this.streaks.push({ image, speed: 850 + size * 550 });
    }
    const ripple = rippleTexture(scene);
    for (let i = 0; i < RIPPLE_POOL; i++) {
      this.ripples.push({ image: scene.add.image(0, 0, ripple).setDepth(GROUND_DEPTH + 0.05).setVisible(false), age: 0, life: 0, size: 1 });
    }
    const puddle = puddleTexture(scene);
    PUDDLES.forEach(({ x, y, scale }) => this.puddles.push(scene.add.image(x, y, puddle).setScale(scale / ART_RES * 1.2).setDepth(GROUND_DEPTH + 0.02).setAlpha(0).setVisible(false)));
    const width = WORLD.right - WORLD.left + 600;
    this.pavement = scene.add
      .rectangle(WORLD.left - 300, FRONT.faceBottom, width, STREET.curb - FRONT.faceBottom, 0x22304a)
      .setOrigin(0)
      .setDepth(GROUND_DEPTH)
      .setAlpha(0)
      .setVisible(false);
    this.sheen = scene.add
      .image(WORLD.left - 300, STREET.roadTop, sheenTexture(scene))
      .setOrigin(0)
      .setDisplaySize(width, STREET.roadBottom - STREET.roadTop)
      .setDepth(GROUND_DEPTH + 0.01)
      .setAlpha(0)
      .setVisible(false);
    this.rainbow = addArt(scene, RAINBOW_AT.x, RAINBOW_AT.y, rainbowTexture(scene), RAINBOW.cx, RAINBOW.cy)
      .setScale(1 / ART_RES, RAINBOW_SQUASH / ART_RES)
      .setDepth(-992.9)
      .setAlpha(0)
      .setVisible(false);
    // Initial positions are spread over the visible area on the first frame.
    this.streaks.forEach((s) => s.image.setPosition(Number.NaN, 0));
  }

  // The shower is on (fading in) or being ended (fading out).
  get raining(): boolean {
    return this.target > 0;
  }

  // Hard enough that people hurry with umbrellas.
  get heavy(): boolean {
    return this.target > 0 && this.intensity > 0.5;
  }

  begin(): void {
    this.target = 1;
    this.rainbowAge = null;
    this.rainbow.setVisible(false);
  }

  end(): void {
    this.target = 0;
    this.rainbowAge = -RAINBOW_DELAY;
  }

  // view: the world rectangle the camera shows (streaks and splashes only exist there).
  update(time: number, delta: number, view: Phaser.Geom.Rectangle): void {
    const dt = Math.min(delta / 1000, 0.1);
    const step = dt / FADE_SECONDS;
    this.intensity = Phaser.Math.Clamp(this.intensity + Math.sign(this.target - this.intensity) * step, 0, 1);
    this.wet = Math.max(this.wet - dt / DRY_SECONDS, this.intensity);
    this.updateStreaks(dt, view);
    this.updateGround(dt, view);
    this.updateRainbow(dt);
    this.updateAttached(time);
  }

  private updateStreaks(dt: number, view: Phaser.Geom.Rectangle): void {
    const shown = this.intensity > 0.01;
    if (!shown) {
      if (this.streaksShown) this.streaks.forEach((s) => s.image.setVisible(false));
      this.streaksShown = false;
      return;
    }
    this.streaksShown = true;
    const count = Math.round(STREAK_COUNT * Math.min(1, this.intensity * 1.1));
    const spread = view.width + SLANT * view.height + 160;
    this.streaks.forEach((streak, i) => {
      const { image } = streak;
      if (i >= count) {
        image.setVisible(false);
        return;
      }
      let x = image.x;
      let y = image.y;
      if (Number.isNaN(x)) {
        x = view.x + Math.random() * spread;
        y = view.y + Math.random() * view.height;
      } else {
        y += streak.speed * dt;
        x -= streak.speed * SLANT * dt;
      }
      if (y > view.bottom + 60) {
        y = view.y - 60 - Math.random() * 120;
        x = view.x + Math.random() * spread;
      }
      if (x < view.x - 80) x += spread;
      else if (x > view.x + spread) x -= spread;
      if (y < view.y - 200) y = view.y + Math.random() * view.height;
      // The dining room and kitchen are under the roof: no rain falls there.
      const indoors = x > 0 && x < 1080 && y > ROOF.edgeBottom && y < FRONT.capTop - 6;
      image.setPosition(x, y).setVisible(!indoors);
    });
  }

  private updateGround(dt: number, view: Phaser.Geom.Rectangle): void {
    const wet = this.wet;
    const showGround = wet > 0.01;
    this.sheen.setVisible(showGround).setAlpha(wet * 0.7);
    this.pavement.setVisible(showGround).setAlpha(wet * 0.2);
    const puddleAlpha = Math.min(1, wet * 1.3) * 0.9;
    this.puddles.forEach((puddle) => puddle.setVisible(showGround).setAlpha(puddleAlpha));
    // New splash rings while it rains: on the pavement and the road in view, and on the puddles.
    if (this.intensity > 0.05) {
      this.spawnDebt += dt * (60 * this.intensity);
      while (this.spawnDebt >= 1) {
        this.spawnDebt -= 1;
        this.splash(view);
      }
    }
    this.ripples.forEach((ripple) => {
      if (ripple.life <= 0) return;
      ripple.age += dt;
      const t = ripple.age / ripple.life;
      if (t >= 1) {
        ripple.life = 0;
        ripple.image.setVisible(false);
        return;
      }
      const grow = (0.25 + 0.75 * Math.sqrt(t)) * ripple.size;
      ripple.image.setScale(grow / ART_RES).setAlpha(0.75 * (1 - t));
    });
  }

  private splash(view: Phaser.Geom.Rectangle): void {
    const ripple = this.ripples.find((r) => r.life <= 0);
    if (!ripple) return;
    let x: number;
    let y: number;
    let size: number;
    if (Math.random() < 0.18) {
      const puddle = Phaser.Utils.Array.GetRandom(this.puddles);
      x = puddle.x + Phaser.Math.Between(-30, 30);
      y = puddle.y + Phaser.Math.Between(-4, 4);
      size = 0.7;
    } else {
      x = view.x + Math.random() * view.width;
      y = Phaser.Math.Between(FRONT.faceBottom + 20, STREET.roadBottom - 20);
      size = 0.4 + Math.random() * 0.3;
    }
    if (x < view.x || x > view.right || y < view.y || y > view.bottom) return;
    // Not on the building's wall.
    if (y < STREET.pavementTop) return;
    ripple.age = 0;
    ripple.life = 0.45 + Math.random() * 0.25;
    ripple.size = size;
    ripple.image.setPosition(x, y).setVisible(true).setScale(0.25 / ART_RES);
  }

  private updateRainbow(dt: number): void {
    if (this.target > 0 || this.rainbowAge === null) return;
    this.rainbowAge += dt;
    const age = this.rainbowAge;
    if (age < 0) return;
    if (age > RAINBOW_SECONDS) {
      this.rainbow.setVisible(false);
      return;
    }
    const fade = 4;
    const alpha = Math.min(1, age / fade, (RAINBOW_SECONDS - age) / fade);
    this.rainbow.setVisible(true).setAlpha(Math.max(0, alpha) * RAINBOW_ALPHA);
  }

  // --- Umbrellas and drops ---------------------------------------------------------------------

  hasUmbrella(person: Person): boolean {
    return this.umbrellas.some((u) => u.person === person);
  }

  // An open umbrella over a person: it follows them until they step through the door (or are gone).
  umbrella(person: Person, color = Phaser.Utils.Array.GetRandom(UMBRELLA_COLORS)): void {
    if (this.hasUmbrella(person)) return;
    const image = addArt(this.scene, person.x, person.y, umbrellaTexture(this.scene, color), UMBRELLA_HAND.x, UMBRELLA_HAND.y).setScale(0);
    this.umbrellas.push({ person, image, phase: Math.random() * Math.PI * 2 });
  }

  // A water drop in a bubble over a soaked passer-by.
  dropBubble(person: Person): void {
    if (this.drops.some((d) => d.person === person)) return;
    const image = addArt(this.scene, person.x, person.y, dropBubbleTexture(this.scene), 35, 72).setDepth(ROOM_FX_DEPTH - 30).setScale(0);
    this.drops.push({ person, image, phase: Math.random() * Math.PI * 2 });
  }

  clearDrop(person: Person): void {
    const index = this.drops.findIndex((d) => d.person === person);
    if (index < 0) return;
    const [drop] = this.drops.splice(index, 1);
    this.scene.tweens.add({ targets: drop.image, scale: 0, alpha: 0, duration: 180, onComplete: () => drop.image.destroy() });
  }

  private updateAttached(time: number): void {
    for (let i = this.umbrellas.length - 1; i >= 0; i--) {
      const { person, image, phase } = this.umbrellas[i];
      // Gone, or inside the door: the umbrella is closed away.
      if (!person.active || person.y < DOOR_OUT.y - 24) {
        this.umbrellas.splice(i, 1);
        this.scene.tweens.add({ targets: image, alpha: 0, duration: 200, onComplete: () => image.destroy() });
        continue;
      }
      const s = person.scaleX;
      const open = Math.min(1, image.scaleX * ART_RES / (0.95 * s) + 0.12);
      image
        .setPosition(person.x + 12 * s, person.y - 62 * s)
        .setScale((0.95 * s * open) / ART_RES, (0.95 * s) / ART_RES)
        .setAngle(person.angle + Math.sin(time / 420 + phase) * 2.5)
        .setDepth(person.depth + 0.5);
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const { person, image, phase } = this.drops[i];
      if (!person.active) {
        this.drops.splice(i, 1);
        image.destroy();
        continue;
      }
      const s = person.scaleX;
      const grow = Math.min(1, image.scaleX * ART_RES / 0.8 + 0.1);
      image.setPosition(person.x, person.y - 152 * s + Math.sin(time / 260 + phase) * 4).setScale((0.8 * grow) / ART_RES);
    }
  }
}

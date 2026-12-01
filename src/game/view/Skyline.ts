import Phaser from 'phaser';
import { ART_RES, addArt, addWideArt, css, ellipse, paintTexture, radial, roundRect, vGradient } from './paint';
import { PANORAMA, paintNightWindows, paintPanorama, planCity, type Plan, type TreeKind } from './skylineArt';
import type { CityTheme } from './themes';
import { drawSkylineTree } from './skylineArt';

// The city around the building as a living picture (see skylineArt.ts for the painted layers): clouds drift,
// flocks of birds cross now and then, pigeons sit on roofs and sometimes flutter off, chimneys smoke, a ferry
// crosses the strait in coastal cities, a balloon or a plane passes far away, a few trees sway; at night the
// windows glow, stars twinkle and a moon rises. The painted layers are static textures; only a handful of
// pooled sprites move.

// Depths: the painted strips beside the building lie behind the plots (below every plot object), the strip behind
// the terrace is above the terrace's sky and below its landmark and haze. Sky life is above the painted rows.
const SIDE_DEPTH = -1001.0;
const CENTER_DEPTH = -992.8;
const ROW_LIFE_DEPTH = -1001.1;
const SKY_LIFE_DEPTH = -992.95;
const NIGHT_LIFE_DEPTH = -990.7;
const GLOW_DEPTH = 6090;
const CLOUDS = 6;
const SMOKE_POOL = 12;
const STARS = 14;
const CHIMNEYS = 4;
const PIGEONS = 4;
const SWAY_TREES = 9;

interface Cloud {
  image: Phaser.GameObjects.Image;
  speed: number;
  // The alpha it has in fair weather.
  base: number;
}

interface Flock {
  birds: Phaser.GameObjects.Image[];
  active: boolean;
  direction: 1 | -1;
  speed: number;
  y: number;
  phase: number;
}

export class Skyline {
  private readonly plan: Plan;
  private readonly clouds: Cloud[] = [];
  private overcast = 0;
  private readonly flock: Flock;
  private nextFlock: number;
  private readonly glows: Phaser.GameObjects.Image[] = [];
  // The painted city, tinted by the time of day: dark silhouettes against the night sky, warm at sunset.
  private readonly city: Phaser.GameObjects.Image[] = [];
  private lastTint = -1;
  private readonly stars: { image: Phaser.GameObjects.Image; phase: number }[] = [];
  private readonly moon: Phaser.GameObjects.Image;
  private readonly smoke: Phaser.GameObjects.Image[] = [];
  private smokeTimer = 0;
  private smokeIndex = 0;
  private readonly chimneys: { x: number; y: number }[];
  private readonly pigeons: { image: Phaser.GameObjects.Image; home: { x: number; y: number }; next: number; away: boolean }[] = [];
  private ferry: Phaser.GameObjects.Image | null = null;
  private passer: Phaser.GameObjects.Image | null = null;
  private nextPasser: number;
  private readonly frames: [string, string];

  constructor(
    private readonly scene: Phaser.Scene,
    theme: CityTheme,
    cityId: string,
  ) {
    this.plan = planCity(theme, cityId);
    const key = `skyline-${cityId}-${theme.sky.toString(16)}-${theme.tileA.toString(16)}`;
    const height = PANORAMA.bottom - PANORAMA.top;
    const strip = (name: string, x0: number, x1: number, depth: number, draw: (ctx: CanvasRenderingContext2D, left: number, right: number) => void, glow = false) => {
      // Each piece paints the lots it touches (the strip's pieces are told their own window).
      const count = Math.ceil((x1 - x0) / 1000);
      const width = (x1 - x0) / count;
      for (let i = 0; i < count; i++) {
        const left = x0 + i * width;
        const texture = paintTexture(scene, `${key}-${name}-${i}`, width, height, (ctx) => {
          ctx.translate(-left, -PANORAMA.top);
          ctx.save();
          ctx.beginPath();
          ctx.rect(left, PANORAMA.top, width, height);
          ctx.clip();
          draw(ctx, left, left + width);
          ctx.restore();
        });
        const image = addArt(scene, left, PANORAMA.top, texture, 0, 0).setDepth(depth);
        if (!glow) this.city.push(image);
        if (glow) {
          image.setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
          this.glows.push(image);
        }
      }
    };
    void addWideArt;
    // Beside the building (behind the plots) and behind the terrace (above its sky).
    [
      [PANORAMA.x0, 0],
      [0, 1080],
      [1080, PANORAMA.x1],
    ].forEach(([x0, x1], i) => {
      const depth = i === 1 ? CENTER_DEPTH : SIDE_DEPTH;
      strip(`p${i}`, x0, x1, depth, (ctx, left, right) => paintPanorama(ctx, this.plan, theme, left, right));
      strip(`g${i}`, x0, x1, GLOW_DEPTH, (ctx, left, right) => paintNightWindows(ctx, this.plan, theme, left, right), true);
    });

    // Clouds.
    const cloud = cloudTexture(scene);
    for (let i = 0; i < CLOUDS; i++) {
      const image = scene.add
        .image(PANORAMA.x0 + Math.random() * (PANORAMA.x1 - PANORAMA.x0), -530 + Math.random() * 150, cloud)
        .setScale((0.7 + Math.random() * 0.8) / ART_RES)
        .setAlpha(0.45 + Math.random() * 0.35)
        .setDepth(SKY_LIFE_DEPTH);
      this.clouds.push({ image, speed: 4 + Math.random() * 6, base: image.alpha });
    }
    // One flock of birds at a time, reused.
    this.frames = birdFrames(scene, this.plan.profile.bird);
    this.flock = {
      birds: Array.from({ length: 7 }, () => scene.add.image(0, 0, this.frames[0]).setScale(1 / ART_RES).setDepth(SKY_LIFE_DEPTH + 0.01).setVisible(false)),
      active: false,
      direction: 1,
      speed: 90,
      y: -450,
      phase: 0,
    };
    this.nextFlock = 4 + Math.random() * 6;
    this.nextPasser = 25 + Math.random() * 30;

    // Chimney smoke from the chimneys nearest the middle of the view.
    this.chimneys = [...this.plan.chimneys].sort((a, b) => Math.abs(a.x - 540) - Math.abs(b.x - 540)).slice(0, CHIMNEYS);
    const puff = smokeTexture(scene);
    for (let i = 0; i < SMOKE_POOL; i++) this.smoke.push(scene.add.image(0, 0, puff).setScale(1 / ART_RES).setDepth(ROW_LIFE_DEPTH).setVisible(false));
    // Pigeons on flat roofs.
    const pigeon = pigeonTexture(scene);
    [...this.plan.roofs].sort((a, b) => Math.abs(a.x - 540) - Math.abs(b.x - 540)).slice(0, PIGEONS).forEach((home) => {
      const image = scene.add.image(home.x, home.y - 1, pigeon).setScale(1 / ART_RES).setOrigin(0.5, 1).setDepth(ROW_LIFE_DEPTH);
      this.pigeons.push({ image, home, next: 8 + Math.random() * 20, away: false });
    });
    // A few trees sway gently in the gaps beside the building.
    const kinds: TreeKind[] = this.plan.profile.trees;
    for (let i = 0; i < SWAY_TREES; i++) {
      const kind = kinds[i % kinds.length];
      const x = PANORAMA.x0 + 120 + (i + 0.5) * ((PANORAMA.x1 - PANORAMA.x0 - 240) / SWAY_TREES);
      if (x > -20 && x < 1100) continue;
      const tree = scene.add
        .image(x, 150, treeSprite(scene, kind, theme.sky))
        .setScale(1 / ART_RES)
        .setOrigin(0.5, 1)
        .setDepth(ROW_LIFE_DEPTH);
      scene.tweens.add({ targets: tree, angle: { from: -1.4, to: 1.4 }, duration: 2400 + Math.random() * 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 2000 });
    }
    // Far-away ferry on the water.
    if (this.plan.profile.extra === 'ferry' && this.plan.water) {
      this.ferry = scene.add.image(-200, this.plan.water.top + 20, ferryTexture(scene)).setScale(0.8 / ART_RES).setOrigin(0.5, 1).setDepth(ROW_LIFE_DEPTH);
    }
    // Night sky: a moon and twinkling stars above the skyline.
    this.moon = scene.add.image(930, -470, moonTexture(scene)).setScale(1 / ART_RES).setDepth(NIGHT_LIFE_DEPTH).setAlpha(0);
    const star = starTexture(scene);
    // Stars only in the open sky above the skyline: behind the terrace (where they would lie over the city) only high
    // up, beside the building below the painted city, so a star never shows in front of a building or the water.
    for (let i = 0; i < STARS; i++) {
      const x = PANORAMA.x0 + 80 + Math.random() * (PANORAMA.x1 - PANORAMA.x0 - 160);
      const behindTerrace = x > -20 && x < 1100;
      const y = behindTerrace ? -548 + Math.random() * 66 : -548 + Math.random() * 140;
      const image = scene.add
        .image(x, y, star)
        .setScale((0.45 + Math.random() * 0.5) / ART_RES)
        .setDepth(behindTerrace ? NIGHT_LIFE_DEPTH : -1001.04)
        .setAlpha(0);
      this.stars.push({ image, phase: Math.random() * Math.PI * 2 });
    }
  }

  // Called every frame: night 0..1 (the sky), lamps 0..1 (the windows).
  // Clouds darken and thicken in the rain (0 to 1).
  setOvercast(amount: number): void {
    if (Math.abs(amount - this.overcast) < 0.002) return;
    this.overcast = amount;
    const grey = Phaser.Display.Color.Interpolate.ColorWithColor(new Phaser.Display.Color(255, 255, 255), new Phaser.Display.Color(110, 122, 142), 100, amount * 100);
    const tint = Phaser.Display.Color.GetColor(grey.r, grey.g, grey.b);
    this.clouds.forEach(({ image, base }) => image.setTint(tint).setAlpha(Math.min(0.95, base + amount * 0.4)));
  }

  update(time: number, delta: number, night: number, lamps: number, warm: number): void {
    const dt = Math.min(delta / 1000, 0.1);
    this.tintCity(night, warm);
    this.glows.forEach((image) => image.setAlpha(lamps));
    this.moon.setAlpha(Math.max(0, night * 1.2 - 0.2));
    this.stars.forEach(({ image, phase }) => image.setAlpha(Math.max(0, night * 1.2 - 0.25) * (0.45 + 0.55 * Math.sin(time / 700 + phase))));
    this.clouds.forEach(({ image, speed }) => {
      image.x += speed * dt;
      if (image.x > PANORAMA.x1 + 200) image.x = PANORAMA.x0 - 200;
    });
    this.updateFlock(time, dt);
    this.updateSmoke(dt);
    this.updatePigeons(time, dt);
    if (this.ferry) {
      this.ferry.x += 14 * dt;
      if (this.ferry.x > PANORAMA.x1 + 200) this.ferry.x = PANORAMA.x0 - 200;
      this.ferry.y = (this.plan.water?.top ?? 0) + 22 + Math.sin(time / 900) * 0.8;
    }
    this.updatePasser(dt);
  }

  // Night makes the buildings darker than the sky behind them (so they stand out as silhouettes), sunset warms them.
  private tintCity(night: number, warm: number): void {
    const channel = (day: number, dark: number, glow: number) => Math.round(Math.min(255, (day + (dark - day) * night) * (1 + (glow - 1) * warm)));
    const tint = (channel(255, 96, 1.0) << 16) | (channel(255, 112, 0.86) << 8) | channel(255, 170, 0.72);
    if (tint === this.lastTint) return;
    this.lastTint = tint;
    this.city.forEach((image) => image.setTint(tint));
  }

  // A flock of gulls or pigeons crosses the sky now and then, flapping.
  private updateFlock(time: number, dt: number): void {
    const flock = this.flock;
    if (!flock.active) {
      this.nextFlock -= dt;
      if (this.nextFlock > 0) return;
      flock.active = true;
      flock.direction = Math.random() < 0.5 ? 1 : -1;
      flock.speed = 70 + Math.random() * 50;
      flock.y = -520 + Math.random() * 140;
      flock.phase = flock.direction === 1 ? PANORAMA.x0 - 60 : PANORAMA.x1 + 60;
      const count = 3 + Math.floor(Math.random() * 5);
      flock.birds.forEach((bird, i) => bird.setVisible(i < count).setFlipX(flock.direction === -1));
      return;
    }
    flock.phase += flock.direction * flock.speed * dt;
    const frame = Math.floor(time / 130) % 2;
    flock.birds.forEach((bird, i) => {
      if (!bird.visible) return;
      // A loose V behind the leader, each bird bobbing a little out of step.
      const row = Math.ceil(i / 2);
      const side = i % 2 === 0 ? 1 : -1;
      bird.setPosition(flock.phase - flock.direction * row * 26, flock.y + row * 9 * side + Math.sin(time / 400 + i) * 4);
      bird.setTexture(this.frames[(frame + i) % 2]);
    });
    if ((flock.direction === 1 && flock.phase > PANORAMA.x1 + 120) || (flock.direction === -1 && flock.phase < PANORAMA.x0 - 120)) {
      flock.active = false;
      flock.birds.forEach((bird) => bird.setVisible(false));
      this.nextFlock = 14 + Math.random() * 18;
    }
  }

  private updateSmoke(dt: number): void {
    if (this.chimneys.length === 0) return;
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 1.3 / this.chimneys.length;
      const chimney = this.chimneys[this.smokeIndex % this.chimneys.length];
      const puff = this.smoke[this.smokeIndex % this.smoke.length];
      this.smokeIndex++;
      this.scene.tweens.killTweensOf(puff);
      puff.setPosition(chimney.x, chimney.y).setVisible(true).setAlpha(0.55).setScale(0.5 / ART_RES);
      this.scene.tweens.add({ targets: puff, x: chimney.x + 16 + Math.random() * 14, y: chimney.y - 54, alpha: 0, scale: 1.6 / ART_RES, duration: 3600, ease: 'Sine.easeOut', onComplete: () => puff.setVisible(false) });
    }
  }

  // Pigeons sit on their roofs; now and then one flutters off in an arc and, a while later, comes back.
  private updatePigeons(time: number, dt: number): void {
    this.pigeons.forEach((pigeon) => {
      if (pigeon.away) return;
      pigeon.next -= dt;
      // A little head-bob while sitting.
      pigeon.image.setScale((1 + Math.sin(time / 260 + pigeon.home.x) * 0.03) / ART_RES);
      if (pigeon.next > 0) return;
      pigeon.away = true;
      const direction = Math.random() < 0.5 ? 1 : -1;
      this.scene.tweens.add({
        targets: pigeon.image,
        x: pigeon.home.x + direction * (160 + Math.random() * 120),
        y: pigeon.home.y - 90 - Math.random() * 40,
        duration: 1800,
        ease: 'Sine.easeOut',
        onComplete: () =>
          this.scene.time.delayedCall(4000 + Math.random() * 5000, () =>
            this.scene.tweens.add({
              targets: pigeon.image,
              x: pigeon.home.x,
              y: pigeon.home.y - 1,
              duration: 1800,
              ease: 'Sine.easeIn',
              onComplete: () => {
                pigeon.away = false;
                pigeon.next = 12 + Math.random() * 25;
              },
            }),
          ),
      });
    });
  }

  // A hot-air balloon drifts across slowly, or a plane crosses quickly, once in a while.
  private updatePasser(dt: number): void {
    const extra = this.plan.profile.extra;
    if (extra === 'none' || extra === 'ferry') return;
    if (!this.passer) {
      this.nextPasser -= dt;
      if (this.nextPasser > 0) return;
      const balloon = extra === 'balloon';
      this.passer = this.scene.add
        .image(PANORAMA.x0 - 100, balloon ? -430 : -500, balloon ? balloonTexture(this.scene) : planeTexture(this.scene))
        .setScale(1 / ART_RES)
        .setDepth(SKY_LIFE_DEPTH + 0.02);
      return;
    }
    const balloon = extra === 'balloon';
    this.passer.x += (balloon ? 22 : 80) * dt;
    if (balloon) this.passer.y += Math.sin(this.passer.x / 60) * 0.12;
    if (this.passer.x > PANORAMA.x1 + 160) {
      this.passer.destroy();
      this.passer = null;
      this.nextPasser = 60 + Math.random() * 50;
    }
  }

  destroy(): void {
    this.passer?.destroy();
  }
}

// --- Small painted sprites -----------------------------------------------------------------------

function cloudTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'sky-cloud', 220, 90, (ctx) => {
    for (let p = 0; p < 6; p++) {
      const px = 40 + p * 28 + (p % 2) * 6;
      const py = 48 + Math.sin(p * 1.9) * 8;
      ctx.fillStyle = radial(ctx, px, py, 0, 40, [
        [0, 'rgba(255,255,255,0.9)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
      ellipse(ctx, px, py, 48, 24);
      ctx.fill();
    }
  });
}

function birdFrames(scene: Phaser.Scene, bird: 'gull' | 'pigeon'): [string, string] {
  const color = bird === 'gull' ? '#fbfbfb' : '#5a6068';
  const shadow = bird === 'gull' ? '#9aa4ac' : '#2f3338';
  const frame = (name: string, up: boolean) =>
    paintTexture(scene, `bird-${bird}-${name}`, 30, 18, (ctx) => {
      ctx.translate(15, 9);
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.ellipse(0, 1, 4.6, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      [-1, 1].forEach((d) => {
        ctx.beginPath();
        ctx.moveTo(d * 2, 0);
        ctx.quadraticCurveTo(d * 8, up ? -9 : -2, d * 14, up ? -7 : 3);
        ctx.quadraticCurveTo(d * 8, up ? -3 : 3, d * 2, 2);
        ctx.closePath();
        ctx.fill();
      });
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  return [frame('a', true), frame('b', false)];
}

function pigeonTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'bird-pigeon-sit', 16, 14, (ctx) => {
    ctx.fillStyle = '#707780';
    ctx.beginPath();
    ctx.ellipse(8, 8, 5.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4e545c';
    ctx.beginPath();
    ctx.ellipse(11.5, 4.5, 2.6, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8b04a';
    ctx.fillRect(13.5, 4.4, 2.2, 1);
    ctx.fillStyle = '#e8d8e8';
    ctx.fillRect(10.2, 6.2, 2.4, 1.6);
    ctx.fillStyle = '#c0707a';
    ctx.fillRect(7, 12, 1, 2);
    ctx.fillRect(9, 12, 1, 2);
  });
}

function smokeTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'sky-smoke', 40, 40, (ctx) => {
    ctx.fillStyle = radial(ctx, 20, 20, 0, 18, [
      [0, 'rgba(236,236,240,0.85)'],
      [1, 'rgba(236,236,240,0)'],
    ]);
    ctx.fillRect(0, 0, 40, 40);
  });
}

function ferryTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'sky-ferry', 130, 46, (ctx) => {
    // Hull, white upper deck and a funnel, with a soft wake behind.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.moveTo(4, 42);
    ctx.lineTo(40, 40);
    ctx.lineTo(40, 45);
    ctx.lineTo(0, 45);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, 28, 42, [[0, '#d8433a'], [1, '#8a2a24']]);
    ctx.beginPath();
    ctx.moveTo(34, 28);
    ctx.lineTo(124, 28);
    ctx.lineTo(114, 42);
    ctx.lineTo(44, 42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fbfbfb';
    roundRect(ctx, 48, 16, 62, 13, 3);
    ctx.fill();
    roundRect(ctx, 60, 8, 36, 9, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(40,60,90,0.8)';
    for (let x = 52; x < 106; x += 8) ctx.fillRect(x, 20, 5, 4);
    ctx.fillStyle = '#d8433a';
    ctx.fillRect(74, 0, 9, 9);
    ctx.fillStyle = '#26323d';
    ctx.fillRect(74, 0, 9, 2.4);
  });
}

function balloonTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'sky-balloon', 56, 90, (ctx) => {
    const colors = ['#e8463a', '#f4b400', '#2f9ac8', '#fbfbfb'];
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(28, 28, 22, 26, 0, 0, Math.PI * 2);
    ctx.clip();
    colors.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(6 + i * 11, 0, 11, 60);
    });
    ctx.fillStyle = radial(ctx, 20, 18, 2, 34, [
      [0, 'rgba(255,255,255,0.45)'],
      [1, 'rgba(0,0,0,0.22)'],
    ]);
    ctx.fillRect(0, 0, 56, 60);
    ctx.restore();
    ctx.strokeStyle = 'rgba(70,50,30,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(14, 48);
    ctx.lineTo(22, 70);
    ctx.moveTo(42, 48);
    ctx.lineTo(34, 70);
    ctx.stroke();
    ctx.fillStyle = '#8a5a34';
    ctx.fillRect(21, 70, 14, 9);
  });
}

function planeTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'sky-plane', 130, 24, (ctx) => {
    // Contrail first, then the small plane in front of it.
    const g = ctx.createLinearGradient(0, 0, 90, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,0.65)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 11, 92, 2.4);
    ctx.fillStyle = '#f4f4f4';
    ctx.beginPath();
    ctx.ellipse(104, 12, 16, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(100, 12);
    ctx.lineTo(92, 4);
    ctx.lineTo(96, 12);
    ctx.lineTo(92, 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c8ccd0';
    ctx.fillRect(106, 12, 8, 2);
  });
}

function moonTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'sky-moon', 120, 120, (ctx) => {
    ctx.fillStyle = radial(ctx, 60, 60, 20, 60, [
      [0, 'rgba(255,248,220,0.5)'],
      [1, 'rgba(255,248,220,0)'],
    ]);
    ctx.fillRect(0, 0, 120, 120);
    ctx.fillStyle = radial(ctx, 52, 52, 2, 26, [
      [0, '#fffbea'],
      [1, '#e8dcb4'],
    ]);
    ellipse(ctx, 60, 60, 24, 24);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,150,120,0.35)';
    [[54, 52, 5], [68, 64, 4], [60, 72, 3]].forEach(([x, y, r]) => {
      ellipse(ctx, x, y, r, r);
      ctx.fill();
    });
  });
}

function starTexture(scene: Phaser.Scene): string {
  return paintTexture(scene, 'sky-star', 16, 16, (ctx) => {
    ctx.fillStyle = radial(ctx, 8, 8, 0, 8, [
      [0, 'rgba(255,255,240,1)'],
      [1, 'rgba(255,255,240,0)'],
    ]);
    ctx.fillRect(0, 0, 16, 16);
  });
}

function treeSprite(scene: Phaser.Scene, kind: TreeKind, sky: number): string {
  return paintTexture(scene, `sway-tree-${kind}-${sky.toString(16)}`, 130, 150, (ctx) => {
    drawSkylineTree(ctx, 65, 146, 110, kind, sky);
  });
}

void css;

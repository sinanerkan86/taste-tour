import Phaser from 'phaser';
import { DAY } from '../../core/economy';
import { GAME_WIDTH } from '../config';
import { BACKDROP_BOTTOM } from './terraceArt';
import { DOOR_X, FRONT, PAINTED, ROOF, WORLD } from './layout';
import { ART_RES, type Ctx, addArt, paintTexture, radial, rgba, seeded, vGradient } from './paint';
import { LAMPS } from './street';
import { BAKERY_LIGHTS, CAFE_LIGHTS, HOUSE_TOP } from './plotArt';

// The light of the day over the whole world (GDD 6g). Everything is a few tinted overlays that
// change color slowly, no repainting:
// - multiply layers darken and tint the roof, the room and the street (the room stays brighter at
//   night: its lamps are on);
// - the sky gets a warm glow near the horizon at sunset and a navy layer with stars at night, and
//   the little window in the room's back wall follows the same sky;
// - lamps (street lamps, the name board's lamps, the door, the terrace's string lights) and the
//   windows of the nearby buildings glow after dusk (additive layers above the dark ones).

// Depths: the sky layers sit between the haze and the roof (so only the sky is tinted), the
// multiply layers above every scene object but below the effects, glows on top of them.
const SKY_DEPTH = -990.8;
const MULTIPLY_DEPTH = 6000;
const GLOW_DEPTH = 6100;
// The layers reach as far as the painted world, a little past the plots beside the building.
const LEFT = PAINTED.left;
const WIDTH = PAINTED.right - PAINTED.left;
const STAR_TILE = 1000;

interface Key {
  // Fraction of the day.
  at: number;
  // Multiply colors for the outdoors and the room.
  out: number;
  room: number;
  // Warm sky glow (sunrise and sunset) and night, each 0 to 1.
  warm: number;
  night: number;
}

// The day's light, keyed on the fractions of an older day (morning 0-0.18, lunch to 0.34, afternoon
// to 0.58, dinner to 0.78, night to 1); `lightFraction` maps today's phases onto it, so the sun
// sets over the dinner rush and it is dark when the doors close. The last key wraps into the first.
const KEYS: Key[] = [
  { at: 0, out: 0xa9b8e6, room: 0xd3dcf6, warm: 0.25, night: 0.38 },
  { at: 0.05, out: 0xd6e4ff, room: 0xeef3ff, warm: 0.1, night: 0 },
  { at: 0.18, out: 0xe9f2ff, room: 0xf6f9ff, warm: 0, night: 0 },
  { at: 0.27, out: 0xffffff, room: 0xffffff, warm: 0, night: 0 },
  { at: 0.4, out: 0xfffaf0, room: 0xfffdf8, warm: 0, night: 0 },
  { at: 0.5, out: 0xffeccc, room: 0xfff4e2, warm: 0.12, night: 0 },
  { at: 0.6, out: 0xffd6a0, room: 0xffeacc, warm: 0.5, night: 0 },
  { at: 0.69, out: 0xffae7c, room: 0xffd2ae, warm: 0.95, night: 0.05 },
  { at: 0.77, out: 0xb88aa6, room: 0xe2bccb, warm: 0.6, night: 0.45 },
  { at: 0.83, out: 0x5b69a8, room: 0x9ca4d2, warm: 0.12, night: 0.92 },
  { at: 0.91, out: 0x46568f, room: 0x8f98c6, warm: 0, night: 1 },
  { at: 0.96, out: 0x536398, room: 0x9aa3cf, warm: 0, night: 0.78 },
];

// What a rain shower multiplies the outdoors and the room by (a grey-blue dimming), at full rain.
const RAIN_OUT = 0x7f90ad;
const RAIN_ROOM = 0xd6dde9;
const WARM_SKY = 0xff8a3d;
const NIGHT_SKY = 0x0a1436;
// The window over the dish pit (see room.ts).
// The top of the window is hidden under the terrace slab.
const WINDOW = { x: 40, y: 244, width: 190, height: 62 };
const LAMP_TOP_Y = 1015;
const BOARD_LAMPS = [540, 760];

const KEY_PHASE_ENDS = [0.18, 0.34, 0.58, 0.78, 1];

// Maps a fraction of the day (phases from DAY.phases) to the fraction the keys were written for.
function lightFraction(fraction: number): number {
  let start = 0;
  let keyStart = 0;
  for (let i = 0; i < DAY.phases.length; i++) {
    const end = DAY.phases[i].end;
    if (fraction < end || i === DAY.phases.length - 1) {
      return keyStart + ((fraction - start) / (end - start)) * (KEY_PHASE_ENDS[i] - keyStart);
    }
    start = end;
    keyStart = KEY_PHASE_ENDS[i];
  }
  return fraction;
}

export interface LightState {
  // Strength of the lamps 0 to 1 (switched on from dusk to dawn).
  lamps: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// A multiply layer's colour darkened by another multiply colour.
function multiplyColors(a: number, b: number): number {
  const channel = (shift: number) => Math.round((((a >> shift) & 255) * ((b >> shift) & 255)) / 255);
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

function mixColor(a: number, b: number, t: number): number {
  const channel = (shift: number) => Math.round(lerp((a >> shift) & 255, (b >> shift) & 255, t));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

// The light at a fraction of the day, blended between the two neighbouring keys.
export function lightAt(fraction: number): Key {
  let index = KEYS.length - 1;
  for (let i = 0; i < KEYS.length; i++) {
    if (fraction >= KEYS[i].at) index = i;
  }
  const from = KEYS[index];
  const to = KEYS[(index + 1) % KEYS.length];
  const end = index === KEYS.length - 1 ? 1 : to.at;
  const t = Phaser.Math.Clamp((fraction - from.at) / (end - from.at), 0, 1);
  // Ease so the changes start and end gently.
  const eased = t * t * (3 - 2 * t);
  return {
    at: fraction,
    out: mixColor(from.out, to.out, eased),
    room: mixColor(from.room, to.room, eased),
    warm: lerp(from.warm, to.warm, eased),
    night: lerp(from.night, to.night, eased),
  };
}

export class DayLight {
  private readonly outdoors: Phaser.GameObjects.Rectangle[] = [];
  private readonly room: Phaser.GameObjects.Rectangle;
  private readonly roof: Phaser.GameObjects.Rectangle;
  private readonly skyWarm: Phaser.GameObjects.Image;
  // The night sky behind the terrace, and beside the building (below the painted city there, which has its own night tint).
  private readonly skyNight: Phaser.GameObjects.Rectangle[] = [];
  // The sky behind the plots below the terrace's backdrop (the city skyline), tinted the same way.
  private readonly lowWarm: Phaser.GameObjects.Rectangle;
  private readonly lowNight: Phaser.GameObjects.Rectangle;
  private readonly stars: Phaser.GameObjects.Image[] = [];
  private readonly windowWarm: Phaser.GameObjects.Rectangle;
  private readonly windowNight: Phaser.GameObjects.Rectangle;
  // Glow layers and the strength each one has at full lamps.
  private readonly glows: { image: Phaser.GameObjects.Image; strength: number }[] = [];
  private pulse = 1;
  // How dark the sky is now (0 to 1), for the sky's own night life (moon, stars).
  night = 0;
  warm = 0;
  // How overcast it is (0 to 1): the rain shower greys the light and brings the street lamps on a little.
  private weather = 0;
  private lastFraction = 0;

  constructor(scene: Phaser.Scene, seed: number) {
    const x = LEFT;
    const width = WIDTH;
    const layer = (top: number, bottom: number) =>
      scene.add
        .rectangle(x, top, width, bottom - top, 0xffffff)
        .setOrigin(0)
        .setDepth(MULTIPLY_DEPTH)
        .setBlendMode(Phaser.BlendModes.MULTIPLY);
    // Above the roof's cornice, in the room, and from the front wall down.
    this.roof = layer(WORLD.top - 600, ROOF.edgeBottom);
    // The room's brighter tint only covers the building itself; the plots and houses beside it are outdoors and get the
    // same tint as the street, so there is no rectangle edge where the room band ends.
    this.room = layer(ROOF.edgeBottom, FRONT.capTop - 6).setPosition(0, ROOF.edgeBottom).setSize(GAME_WIDTH, FRONT.capTop - 6 - ROOF.edgeBottom);
    [[x, -x], [GAME_WIDTH, x + width - GAME_WIDTH]].forEach(([sx, sw]) => {
      this.outdoors.push(layer(ROOF.edgeBottom, FRONT.capTop - 6).setPosition(sx, ROOF.edgeBottom).setSize(sw, FRONT.capTop - 6 - ROOF.edgeBottom));
    });
    this.outdoors.push(layer(FRONT.capTop - 6, WORLD.bottom + 600));

    // Sky: a warm glow that is strongest at the horizon, a navy layer and stars.
    const skyHeight = BACKDROP_BOTTOM - ROOF.top;
    const gradient = paintTexture(scene, 'day-sky-glow', GAME_WIDTH, skyHeight, (ctx) => {
      ctx.fillStyle = vGradient(ctx, 0, skyHeight, [
        [0, 'rgba(255,255,255,0.05)'],
        [0.55, 'rgba(255,255,255,0.45)'],
        [1, 'rgba(255,255,255,1)'],
      ]);
      ctx.fillRect(0, 0, GAME_WIDTH, skyHeight);
    });
    // The sky is as wide as the surroundings, so the strips beside the building follow the day too.
    const wide = WIDTH / GAME_WIDTH;
    this.skyWarm = addArt(scene, LEFT, ROOF.top, gradient, 0, 0).setScale(wide / ART_RES, 1 / ART_RES).setDepth(SKY_DEPTH).setTint(WARM_SKY).setAlpha(0);
    [
      [LEFT, -LEFT, -1001.05],
      [0, GAME_WIDTH, SKY_DEPTH + 0.01],
      [GAME_WIDTH, LEFT + WIDTH - GAME_WIDTH, -1001.05],
    ].forEach(([rx, rw, depth]) => this.skyNight.push(scene.add.rectangle(rx, ROOF.top, rw, skyHeight, NIGHT_SKY).setOrigin(0).setDepth(depth).setAlpha(0)));
    const lowHeight = HOUSE_TOP + 20 - BACKDROP_BOTTOM;
    this.lowWarm = scene.add.rectangle(LEFT, BACKDROP_BOTTOM, WIDTH, lowHeight, WARM_SKY).setOrigin(0).setDepth(-1001.02).setAlpha(0);
    this.lowNight = scene.add.rectangle(LEFT, BACKDROP_BOTTOM, WIDTH, lowHeight, NIGHT_SKY).setOrigin(0).setDepth(-1001.01).setAlpha(0);
    // Stars in tiles (two variants side by side), so the texture memory does not grow with the world's width.
    for (let x = 0, i = 0; x < WIDTH; x += STAR_TILE, i++) {
      const tile = paintTexture(scene, `day-stars-${seed}-${i % 2}`, STAR_TILE, skyHeight, (ctx) => paintStars(ctx, STAR_TILE, skyHeight, seed + (i % 2) * 31));
      this.stars.push(addArt(scene, LEFT + x, ROOF.top, tile, 0, 0).setDepth(SKY_DEPTH + 0.02).setAlpha(0));
    }

    // The window in the back wall.
    this.windowWarm = scene.add
      .rectangle(WINDOW.x, WINDOW.y, WINDOW.width, WINDOW.height, WARM_SKY)
      .setOrigin(0)
      .setDepth(MULTIPLY_DEPTH + 1)
      .setAlpha(0);
    this.windowNight = scene.add
      .rectangle(WINDOW.x, WINDOW.y, WINDOW.width, WINDOW.height, NIGHT_SKY)
      .setOrigin(0)
      .setDepth(MULTIPLY_DEPTH + 1)
      .setAlpha(0);

    // Glows.
    const glow = paintTexture(scene, 'day-glow', 240, 240, (ctx) => {
      ctx.fillStyle = radial(ctx, 120, 120, 0, 120, [
        [0, 'rgba(255,226,160,0.85)'],
        [0.25, 'rgba(255,210,130,0.38)'],
        [1, 'rgba(255,200,110,0)'],
      ]);
      ctx.fillRect(0, 0, 240, 240);
    });
    LAMPS.forEach((lampX) => this.addGlow(scene, glow, lampX, LAMP_TOP_Y + 14, 1.15, 1));
    BOARD_LAMPS.forEach((lampX) => this.addGlow(scene, glow, lampX + 15, FRONT.capTop - 8, 0.8, 0.9));
    // Light from the board's lamps on the name board, and from the open door on the pavement.
    const wash = paintTexture(scene, 'day-wash', 400, 160, (ctx) => {
      ctx.save();
      ctx.translate(200, 80);
      ctx.scale(1, 0.4);
      ctx.fillStyle = radial(ctx, 0, 0, 0, 200, [
        [0, 'rgba(255,224,160,0.6)'],
        [0.5, 'rgba(255,210,130,0.25)'],
        [1, 'rgba(255,200,110,0)'],
      ]);
      ctx.fillRect(-200, -200, 400, 400);
      ctx.restore();
    });
    this.addGlow(scene, wash, DOOR_X, FRONT.faceBottom + 52, 1, 0.8, 200, 80);
    BOARD_LAMPS.forEach((lampX) => this.addGlow(scene, wash, lampX + 8, FRONT.faceTop + 38, 0.6, 0.55, 200, 80));

    // The bakery's windows glow after dusk.
    const pane = paintTexture(scene, 'day-pane-glow', 120, 120, (ctx) => {
      ctx.fillStyle = radial(ctx, 60, 60, 0, 60, [
        [0, 'rgba(255,214,140,0.95)'],
        [0.55, 'rgba(255,200,120,0.5)'],
        [1, 'rgba(255,190,110,0)'],
      ]);
      ctx.fillRect(0, 0, 120, 120);
    });
    // Soft amber panes, like the restaurant's own lamps: the shop window and door a little stronger than the upper
    // windows, and none for a window beyond the world's edge (nothing glows in the empty space past it).
    [...BAKERY_LIGHTS, ...CAFE_LIGHTS].forEach((rect, i) => {
      if (rect.x + rect.w / 2 < WORLD.left + 40) return;
      const ground = i < 2;
      const image = addArt(scene, rect.x + rect.w / 2, rect.y + rect.h / 2, pane, 60, 60).setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      image.setScale((rect.w * (ground ? 1.25 : 1.05)) / 120, (rect.h * (ground ? 1.2 : 1.05)) / 120);
      this.glows.push({ image, strength: ground ? 0.42 : 0.32 });
    });

    this.update(0);
  }

  private addGlow(scene: Phaser.Scene, key: string, x: number, y: number, scale: number, strength: number, ox?: number, oy?: number): void {
    const image = addArt(scene, x, y, key, ox ?? 120, oy ?? 120, undefined)
      .setDepth(GLOW_DEPTH)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0);
    image.setScale(image.scaleX * scale);
    this.glows.push({ image, strength });
  }

  // Sets the light for a fraction of the day. Cheap: a few fills and alphas.
  // Sets how overcast it is: the next light update (or this one) mixes the grey in.
  setWeather(weather: number): void {
    if (Math.abs(weather - this.weather) < 0.002) return;
    this.weather = weather;
    this.update(this.lastFraction);
  }

  update(fraction: number): LightState {
    this.lastFraction = fraction;
    const key = lightAt(lightFraction(fraction));
    const w = this.weather;
    const out = w > 0 ? mixColor(key.out, multiplyColors(key.out, RAIN_OUT), w) : key.out;
    const room = w > 0 ? mixColor(key.room, multiplyColors(key.room, RAIN_ROOM), w) : key.room;
    this.roof.setFillStyle(out);
    this.room.setFillStyle(room);
    this.outdoors.forEach((rect) => rect.setFillStyle(out));
    // The sun's warm glow fades behind the clouds.
    this.skyWarm.setAlpha(key.warm * 0.8 * (1 - w * 0.7));
    this.skyNight.forEach((rect) => rect.setAlpha(key.night * 0.88));
    this.lowWarm.setAlpha(key.warm * 0.8 * (1 - w * 0.7));
    this.lowNight.setAlpha(key.night * 0.88);
    this.night = key.night;
    this.warm = key.warm;
    const starAlpha = Math.max(0, key.night * 1.25 - 0.25) * (1 - w * 0.8);
    this.stars.forEach((tile) => tile.setAlpha(starAlpha));
    this.windowWarm.setAlpha(key.warm * 0.55);
    this.windowNight.setAlpha(key.night * 0.9);
    // Lamps come on at dusk and go out after dawn.
    const lamps = Phaser.Math.Clamp(key.night * 1.6 + key.warm * 0.15 - 0.1 + w * 0.4, 0, 1);
    this.glows.forEach(({ image, strength }) => image.setAlpha(lamps * strength * this.pulse));
    return { lamps };
  }

  // A slow flicker of the glows (called from the scene's clock a few times a second).
  flicker(time: number, lamps: number): void {
    this.pulse = 0.94 + Math.sin(time / 700) * 0.06;
    this.glows.forEach(({ image, strength }) => image.setAlpha(lamps * strength * this.pulse));
  }
}

function paintStars(ctx: Ctx, width: number, height: number, seed: number): void {
  const random = seeded(seed + 99);
  for (let i = 0; i < Math.round((width / 2920) * 70); i++) {
    const x = random() * width;
    // More stars higher up.
    const y = random() * random() * height * 0.36;
    const size = 0.8 + random() * 1.8;
    ctx.fillStyle = rgba(random() < 0.25 ? 0xffe6b0 : 0xffffff, 0.45 + random() * 0.5);
    ctx.fillRect(x, y, size, size);
  }
}


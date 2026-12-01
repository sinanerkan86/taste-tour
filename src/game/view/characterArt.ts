import Phaser from 'phaser';
import { ART_RES, type Ctx, ellipse, hGradient, radial, roundRect, vGradient } from './paint';

// Every body part is painted into one atlas texture, in a cell the size of a whole character
// with the feet at the same point, so a character is a stack of images all placed at (0, 0).
// Parts that vary in color (skin, hair, clothes) are painted in grey shades and tinted per
// character: tinting multiplies, so white becomes the chosen color and grey its shadow.
export const PEOPLE_TEXTURE = 'people';
export const CELL = { left: 50, top: 180, width: 100, height: 190 } as const;
const COLUMNS = 6;

export type Part =
  | 'shadow'
  | 'thigh'
  | 'shin'
  | 'shoe'
  | 'skirt'
  | 'torso'
  | 'torsoBack'
  | 'torsoF'
  | 'torsoBackF'
  | 'neck'
  | 'pelvis'
  | 'pelvisF'
  | 'forearmLeft'
  | 'forearmRight'
  | 'armLeft'
  | 'armRight'
  | 'handLeft'
  | 'handRight'
  | 'head'
  | 'faceMale'
  | 'faceFemale'
  | 'eyelids'
  | 'shine'
  | 'hairShort'
  | 'hairTop'
  | 'hairCapBack'
  | 'hairPonytailBack'
  | 'hairLong'
  | 'hairBob'
  | 'hairPonytail'
  | 'hairBun'
  | 'vest'
  | 'chefApron'
  | 'toque'
  | 'rubberApron'
  | 'sash'
  | 'sunHat'
  | 'strawHat'
  | 'overalls'
  | 'bowTie'
  | 'tailcoat'
  | 'tailcoatBack'
  | 'waistApron'
  | 'neckerchief'
  | 'tallToque'
  | 'beret'
  | 'beretBlack'
  | 'fez'
  | 'fedora'
  | 'turban'
  | 'turbanOrange'
  | 'headband'
  | 'boater'
  | 'sombrero'
  | 'flatCap'
  | 'notepad'
  | 'cap'
  | 'helmet'
  | 'helmetStrap'
  | 'sunGlasses'
  | 'roundGlasses'
  | 'squareGlasses'
  | 'beard'
  | 'moustache'
  | 'toqueBand'
  | 'deliveryBag';

const PAINTERS: Record<Part, (ctx: Ctx) => void> = {
  shadow: paintShadow,
  thigh: paintThigh,
  shin: paintShin,
  shoe: paintShoe,
  skirt: paintSkirt,
  torso: (ctx) => paintTorso(ctx, true),
  torsoBack: (ctx) => paintTorso(ctx, false),
  torsoF: (ctx) => paintTorso(ctx, true, true),
  torsoBackF: (ctx) => paintTorso(ctx, false, true),
  neck: paintNeck,
  pelvis: (ctx) => paintPelvis(ctx, false),
  pelvisF: (ctx) => paintPelvis(ctx, true),
  forearmLeft: (ctx) => paintForearm(ctx, -1),
  forearmRight: (ctx) => paintForearm(ctx, 1),
  armLeft: (ctx) => paintArm(ctx, -1),
  armRight: (ctx) => paintArm(ctx, 1),
  handLeft: (ctx) => paintHand(ctx, -1),
  handRight: (ctx) => paintHand(ctx, 1),
  head: paintHead,
  faceMale: (ctx) => paintFace(ctx, false),
  faceFemale: (ctx) => paintFace(ctx, true),
  eyelids: paintEyelids,
  shine: paintShine,
  hairShort: paintHairShort,
  hairTop: paintHairTop,
  hairCapBack: paintHairCapBack,
  hairPonytailBack: paintPonytailBack,
  hairLong: (ctx) => paintHairBack(ctx, 62),
  hairBob: (ctx) => paintHairBack(ctx, 42),
  hairPonytail: paintPonytail,
  hairBun: paintBun,
  vest: paintVest,
  chefApron: paintChefApron,
  toque: paintToque,
  rubberApron: paintRubberApron,
  sash: paintSash,
  sunHat: paintSunHat,
  strawHat: paintStrawHat,
  overalls: paintOveralls,
  bowTie: paintBowTie,
  tailcoat: paintTailcoat,
  tailcoatBack: paintTailcoatBack,
  waistApron: paintWaistApron,
  neckerchief: paintNeckerchief,
  tallToque: (ctx) => paintToque(ctx, 22),
  beret: (ctx) => paintBeret(ctx, '#c0392b', '#6e1a14'),
  beretBlack: (ctx) => paintBeret(ctx, '#3a3a44', '#14141a'),
  fez: paintFez,
  fedora: paintFedora,
  turban: (ctx) => paintTurban(ctx, '#fbf6ea', '#cdbf9e'),
  turbanOrange: (ctx) => paintTurban(ctx, '#f08a2a', '#b3560f'),
  headband: paintHeadband,
  boater: paintBoater,
  sombrero: paintSombrero,
  flatCap: paintFlatCap,
  notepad: paintNotepad,
  cap: paintCap,
  helmet: paintHelmet,
  helmetStrap: paintHelmetStrap,
  sunGlasses: paintSunGlasses,
  roundGlasses: paintRoundGlasses,
  squareGlasses: paintSquareGlasses,
  beard: paintBeard,
  moustache: paintMoustache,
  toqueBand: paintToqueBand,
  deliveryBag: paintDeliveryBag,
};

// Grey ramps: lit side, middle, shadow side.
const LIT = '#ffffff';
const MID = '#e2e2e2';
const DARK = '#9c9c9c';
const EDGE = 'rgba(70,60,55,0.55)';

export function ensurePeopleAtlas(scene: Phaser.Scene): void {
  if (scene.textures.exists(PEOPLE_TEXTURE)) return;
  const parts = Object.keys(PAINTERS) as Part[];
  const rows = Math.ceil(parts.length / COLUMNS);
  const cellW = CELL.width * ART_RES;
  const cellH = CELL.height * ART_RES;
  const texture = scene.textures.createCanvas(PEOPLE_TEXTURE, cellW * COLUMNS, cellH * rows);
  if (!texture) throw new Error('Could not create the people atlas');
  const ctx = texture.getContext();
  parts.forEach((part, i) => {
    const x = (i % COLUMNS) * cellW;
    const y = Math.floor(i / COLUMNS) * cellH;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, cellW, cellH);
    ctx.clip();
    ctx.translate(x, y);
    ctx.scale(ART_RES, ART_RES);
    ctx.translate(CELL.left, CELL.top);
    PAINTERS[part](ctx);
    ctx.restore();
    texture.add(part, 0, x, y, cellW, cellH);
  });
  texture.refresh();
}

// Soft light from the upper left: bright on the left, a gentle falloff to a darker right side and
// a faint reflected rim at the very edge.
function cylinder(ctx: Ctx, x0: number, x1: number): CanvasGradient {
  return hGradient(ctx, x0, x1, [
    [0, '#b4b4b4'],
    [0.2, '#f0f0f0'],
    [0.38, LIT],
    [0.6, '#e0e0e0'],
    [0.82, '#b2b2b2'],
    [0.95, '#9c9c9c'],
    [1, '#adadad'],
  ]);
}

function outline(ctx: Ctx, width = 1.6): void {
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = width;
  ctx.stroke();
}

function paintShadow(ctx: Ctx): void {
  ctx.save();
  ctx.scale(1, 0.3);
  ctx.fillStyle = radial(ctx, 0, 0, 0, 32, [
    [0, 'rgba(30,15,5,0.4)'],
    [0.7, 'rgba(30,15,5,0.22)'],
    [1, 'rgba(30,15,5,0)'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();
  // A tighter, darker contact core right under the feet.
  ctx.fillStyle = radial(ctx, 0, 0, 0, 17, [
    [0, 'rgba(20,8,0,0.5)'],
    [0.6, 'rgba(20,8,0,0.3)'],
    [1, 'rgba(20,8,0,0)'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// A leg is three parts so it can bend: the thigh (hip at y -50), the shin (knee at y -25) and the
// shoe. They are painted centered on x = 0 and placed at the left or right hip.
function paintThigh(ctx: Ctx): void {
  ctx.fillStyle = cylinder(ctx, -8.5, 8.5);
  ctx.beginPath();
  ctx.moveTo(-8.4, -48);
  ctx.quadraticCurveTo(-8.6, -53, -3, -53);
  ctx.lineTo(3, -53);
  ctx.quadraticCurveTo(8.6, -53, 8.4, -48);
  ctx.quadraticCurveTo(7.6, -34, 6.4, -26);
  ctx.quadraticCurveTo(6.4, -22, 0, -22);
  ctx.quadraticCurveTo(-6.4, -22, -6.4, -26);
  ctx.quadraticCurveTo(-7.6, -34, -8.4, -48);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1.2);
  // The knee is a soft bump.
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ellipse(ctx, -1.5, -25, 3, 2.2);
  ctx.fill();
}

function paintShin(ctx: Ctx): void {
  ctx.fillStyle = cylinder(ctx, -7, 7);
  ctx.beginPath();
  ctx.moveTo(-6, -27);
  ctx.lineTo(6, -27);
  ctx.quadraticCurveTo(7.6, -17, 5.6, -11);
  ctx.quadraticCurveTo(4.8, -6, 4.4, -3.5);
  ctx.lineTo(-4.4, -3.5);
  ctx.quadraticCurveTo(-4.8, -6, -5.6, -11);
  ctx.quadraticCurveTo(-7.6, -17, -6, -27);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1.2);
}

// The toe points to +x, the way the character walks.
function paintShoe(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -8, 2, [
    [0, '#5a4a40'],
    [1, '#241a14'],
  ]);
  ellipse(ctx, 2.2, -3.4, 8.6, 4.3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ellipse(ctx, 0.5, -5.2, 3.6, 1.3);
  ctx.fill();
}

// A modest A-line skirt from the waist (-56) to just above the knee.
function paintSkirt(ctx: Ctx): void {
  ctx.fillStyle = cylinder(ctx, -22, 22);
  ctx.beginPath();
  ctx.moveTo(-14, -56);
  ctx.lineTo(14, -56);
  ctx.quadraticCurveTo(17, -42, 21.5, -28);
  ctx.quadraticCurveTo(0, -25.5, -21.5, -28);
  ctx.quadraticCurveTo(-17, -42, -14, -56);
  ctx.closePath();
  ctx.fill();
  outline(ctx);
  ctx.strokeStyle = 'rgba(0,0,0,0.1)';
  ctx.lineWidth = 1.4;
  [-8, 0, 8].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x * 0.6, -52);
    ctx.lineTo(x * 1.9, -29);
    ctx.stroke();
  });
}

// The hips that join the legs to the torso, tinted like the trousers.
function paintPelvis(ctx: Ctx, female: boolean): void {
  const w = female ? 19 : 17;
  ctx.fillStyle = cylinder(ctx, -w, w);
  ctx.beginPath();
  ctx.moveTo(-15, -59);
  ctx.lineTo(15, -59);
  ctx.quadraticCurveTo(w, -53, w - 0.5, -48);
  ctx.quadraticCurveTo(w - 1, -43.5, w - 4, -43.5);
  ctx.lineTo(-w + 4, -43.5);
  ctx.quadraticCurveTo(-w + 1, -43.5, -w + 0.5, -48);
  ctx.quadraticCurveTo(-w, -53, -15, -59);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1.2);
  // The leg split.
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -50);
  ctx.lineTo(0, -43.5);
  ctx.stroke();
}

// The neck, from the jaw down into the collar; the head's cast shadow darkens its top.
function paintNeck(ctx: Ctx): void {
  ctx.fillStyle = cylinder(ctx, -5.5, 5.5);
  roundRect(ctx, -5.4, -100, 10.8, 12, 2);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -100, -88, [
    [0, 'rgba(0,0,0,0.5)'],
    [0.5, 'rgba(0,0,0,0.18)'],
    [1, 'rgba(0,0,0,0.22)'],
  ]);
  ctx.fillRect(-5.4, -100, 10.8, 12);
}

// A human upper body: sloping shoulders, chest, a taper to the waist and a shirt hem that flares a
// little over the hips. Women are narrower at the shoulder with a clearer waist.
function torsoPath(ctx: Ctx, female: boolean): void {
  ctx.beginPath();
  ctx.moveTo(-6, -92.5);
  ctx.quadraticCurveTo(0, -93.6, 6, -92.5);
  if (female) {
    ctx.bezierCurveTo(10.5, -91.7, 14.5, -90.5, 18.2, -87.6);
    ctx.quadraticCurveTo(20.2, -86, 19.8, -82);
    ctx.quadraticCurveTo(21.6, -75.5, 18.8, -69);
    ctx.quadraticCurveTo(13.6, -64, 13.4, -60);
    ctx.quadraticCurveTo(14, -55, 18.6, -51.8);
    ctx.lineTo(-18.6, -51.8);
    ctx.quadraticCurveTo(-14, -55, -13.4, -60);
    ctx.quadraticCurveTo(-13.6, -64, -18.8, -69);
    ctx.quadraticCurveTo(-21.6, -75.5, -19.8, -82);
    ctx.quadraticCurveTo(-20.2, -86, -18.2, -87.6);
    ctx.bezierCurveTo(-14.5, -90.5, -10.5, -91.7, -6, -92.5);
  } else {
    ctx.bezierCurveTo(13, -91.7, 19, -90.6, 22.4, -87.4);
    ctx.quadraticCurveTo(24.4, -85.6, 23.8, -81);
    ctx.quadraticCurveTo(23.4, -72, 20.6, -66);
    ctx.quadraticCurveTo(16.2, -61.5, 15.8, -58);
    ctx.quadraticCurveTo(16, -54.5, 18, -51.8);
    ctx.lineTo(-18, -51.8);
    ctx.quadraticCurveTo(-16, -54.5, -15.8, -58);
    ctx.quadraticCurveTo(-16.2, -61.5, -20.6, -66);
    ctx.quadraticCurveTo(-23.4, -72, -23.8, -81);
    ctx.quadraticCurveTo(-24.4, -85.6, -22.4, -87.4);
    ctx.bezierCurveTo(-19, -90.6, -13, -91.7, -6, -92.5);
  }
  ctx.closePath();
}

// front: with a crew neckline; the back view is plain with a faint seam down the spine.
function paintTorso(ctx: Ctx, front: boolean, female = false): void {
  const w = female ? 21.5 : 24;
  ctx.fillStyle = hGradient(ctx, -w, w, [
    [0, '#b8b8b8'],
    [0.16, '#eeeeee'],
    [0.38, LIT],
    [0.62, '#e6e6e6'],
    [0.86, '#bcbcbc'],
    [1, '#a8a8a8'],
  ]);
  torsoPath(ctx, female);
  ctx.fill();
  ctx.save();
  torsoPath(ctx, female);
  ctx.clip();
  // Lighter at the shoulders, darker toward the hem.
  ctx.fillStyle = vGradient(ctx, -93, -52, [
    [0, 'rgba(255,255,255,0.2)'],
    [0.3, 'rgba(255,255,255,0)'],
    [0.7, 'rgba(0,0,0,0.1)'],
    [1, 'rgba(0,0,0,0.26)'],
  ]);
  ctx.fillRect(-26, -95, 52, 44);
  // The trapezius and the chest plane catch the light from the upper left.
  ctx.fillStyle = radial(ctx, -12, -89, 0, 11, [
    [0, 'rgba(255,255,255,0.4)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  ctx.fillRect(-26, -96, 28, 20);
  if (front) {
    ctx.fillStyle = radial(ctx, -6, -78, 0, 17, [
      [0, 'rgba(255,255,255,0.35)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.fillRect(-26, -96, 40, 36);
    // Shadow under the chest.
    ctx.save();
    ctx.translate(0, -68);
    ctx.scale(1, 0.2);
    ctx.fillStyle = radial(ctx, 0, 0, 0, 19, [
      [0, female ? 'rgba(0,0,0,0.26)' : 'rgba(0,0,0,0.16)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(-22, -22, 44, 44);
    ctx.restore();
    if (female) {
      // A subtle bust: two soft lit domes.
      [-1, 1].forEach((side) => {
        ctx.fillStyle = radial(ctx, side * 7.5, -75, 0, 8, [
          [0, 'rgba(255,255,255,0.3)'],
          [1, 'rgba(255,255,255,0)'],
        ], side * 8.5, -77);
        ctx.fillRect(side * 7.5 - 9, -85, 18, 18);
      });
    }
  }
  // Soft shadows at the waist and where the arms rest against the body.
  [-1, 1].forEach((side) => {
    ctx.fillStyle = hGradient(ctx, 24 * side, 14 * side, [
      [0, 'rgba(0,0,0,0.26)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(side > 0 ? 14 : -24, -88, 10, 30);
    ctx.fillStyle = hGradient(ctx, 17 * side, 10 * side, [
      [0, 'rgba(0,0,0,0.18)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(side > 0 ? 10 : -17, -66, 7, 14);
  });
  ctx.restore();
  outline(ctx);
  if (front) {
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, -91.8, 8, 4.4, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -88);
    ctx.lineTo(0, -54);
    ctx.stroke();
  }
}

// One sleeve, hanging from the shoulder (pivot at the shoulder, y -88) down to the elbow (y -72).
// Painted around x = 25 for the right arm; the left one is mirrored. The light comes from the
// upper left, so the right sleeve is lit on its inner side and the left one on its outer side.
function paintArm(ctx: Ctx, side: -1 | 1): void {
  ctx.save();
  ctx.scale(side, 1);
  const stops: [number, string][] = [
    [0, '#c4c4c4'],
    [0.25, LIT],
    [0.5, '#e4e4e4'],
    [0.8, '#b0b0b0'],
    [1, '#9c9c9c'],
  ];
  ctx.fillStyle = side === -1 ? hGradient(ctx, 30, 19.5, stops) : hGradient(ctx, 19.5, 30, stops);
  ctx.beginPath();
  ctx.moveTo(20, -89.5);
  ctx.quadraticCurveTo(29, -90, 30.2, -83);
  ctx.quadraticCurveTo(30.4, -77, 29.4, -72);
  ctx.quadraticCurveTo(25, -70, 20.6, -72);
  ctx.quadraticCurveTo(19.4, -80, 20, -89.5);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Darker toward the body, a lit cap on the shoulder and a shadow under the cuff.
  ctx.fillStyle = hGradient(ctx, 20, 24, [
    [0, 'rgba(0,0,0,0.3)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(19, -90, 5, 20);
  ctx.fillStyle = vGradient(ctx, -76, -70, [
    [0, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.25)'],
  ]);
  ctx.fillRect(19, -76, 12, 7);
  ctx.fillStyle = radial(ctx, 24, -87, 0, 7, [
    [0, 'rgba(255,255,255,0.6)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  ctx.fillRect(18, -92, 14, 12);
  ctx.restore();
  outline(ctx, 1.2);
  ctx.restore();
}

// The forearm, from the elbow (y -72) down to the wrist: skin, tinted per person.
function paintForearm(ctx: Ctx, side: -1 | 1): void {
  ctx.save();
  ctx.scale(side, 1);
  const stops: [number, string][] = [
    [0, '#c4c4c4'],
    [0.3, LIT],
    [0.6, '#dcdcdc'],
    [1, '#a2a2a2'],
  ];
  ctx.fillStyle = side === -1 ? hGradient(ctx, 29.5, 20.5, stops) : hGradient(ctx, 20.5, 29.5, stops);
  ctx.beginPath();
  ctx.moveTo(20.8, -74);
  ctx.lineTo(29.2, -74);
  ctx.quadraticCurveTo(29.4, -65, 28, -57.5);
  ctx.lineTo(22, -57.5);
  ctx.quadraticCurveTo(20.6, -65, 20.8, -74);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1.1);
  ctx.restore();
}

// A mitten hand with a thumb on the inner side, hanging at about hip level.
function paintHand(ctx: Ctx, side: -1 | 1): void {
  ctx.save();
  ctx.scale(side, 1);
  ctx.fillStyle = radial(ctx, 25, -53.5, 0, 7, [
    [0, LIT],
    [1, '#b0b0b0'],
  ], 23.5, -55.5);
  ellipse(ctx, 21.6, -55.5, 1.9, 3.4);
  ctx.fill();
  outline(ctx, 0.9);
  ellipse(ctx, 25, -53.2, 4.4, 5.2);
  ctx.fill();
  outline(ctx, 1);
  ctx.restore();
}

// A slightly oval head with a soft jaw (the neck is a separate part, see paintNeck).
function headPath(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(0, -133.5);
  ctx.bezierCurveTo(14, -133.5, 24.5, -123, 24.5, -108);
  ctx.bezierCurveTo(24.5, -96, 16, -83, 0, -82.5);
  ctx.bezierCurveTo(-16, -83, -24.5, -96, -24.5, -108);
  ctx.bezierCurveTo(-24.5, -123, -14, -133.5, 0, -133.5);
  ctx.closePath();
}

function paintHead(ctx: Ctx): void {
  [-24, 24].forEach((x) => {
    ctx.fillStyle = radial(ctx, x, -106, 0, 7, [
      [0, MID],
      [1, DARK],
    ]);
    ctx.beginPath();
    ctx.arc(x, -106, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = radial(ctx, 0, -108, 0, 28, [
    [0, LIT],
    [0.55, '#f0f0f0'],
    [0.8, '#a4a4a4'],
    [1, '#747474'],
  ], -8, -118);
  headPath(ctx);
  ctx.fill();
  // Core shadow toward the lower right and a faint reflected light along the lower edge.
  ctx.save();
  headPath(ctx);
  ctx.clip();
  ctx.fillStyle = radial(ctx, 10, -96, 0, 22, [
    [0, 'rgba(0,0,0,0.3)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(-26, -134, 52, 52);
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -108, 21.5, 23.5, 0, Math.PI * 0.2, Math.PI * 0.6);
  ctx.stroke();
  ctx.restore();
  outline(ctx);
}

const EYE_Y = -106;
const EYE_X = 9;

// A friendly face: big glossy eyes, raised soft brows, an open smile and rosy cheeks.
function paintFace(ctx: Ctx, female: boolean): void {
  ctx.lineCap = 'round';
  [-EYE_X, EYE_X].forEach((x) => {
    ctx.fillStyle = vGradient(ctx, EYE_Y - 5.5, EYE_Y + 5.5, [
      [0, '#1c120c'],
      [1, '#4a3020'],
    ]);
    ellipse(ctx, x, EYE_Y, 4.3, 5.6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + 1.4, EYE_Y - 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - 1.3, EYE_Y + 2.2, 0.8, 0, Math.PI * 2);
    ctx.fill();
    // Brows arch upward, which reads as cheerful rather than cross.
    ctx.strokeStyle = 'rgba(60,38,25,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, EYE_Y - 4, 6, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
  });
  [-15, 15].forEach((x) => {
    ctx.fillStyle = radial(ctx, x, -98, 0, 7, [
      [0, 'rgba(245,110,110,0.5)'],
      [1, 'rgba(245,110,110,0)'],
    ]);
    ctx.fillRect(x - 7, -105, 14, 14);
  });
  // Open smile.
  ctx.fillStyle = female ? '#b8384c' : '#7a2e24';
  ctx.beginPath();
  ctx.moveTo(-6.5, -99.5);
  ctx.quadraticCurveTo(0, -98, 6.5, -99.5);
  ctx.quadraticCurveTo(0, -89, -6.5, -99.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f08a8a';
  ellipse(ctx, 0, -94.5, 3, 1.6);
  ctx.fill();
}

// Closed eyes, tinted with the skin color and shown for a moment when the character blinks.
function paintEyelids(ctx: Ctx): void {
  ctx.lineCap = 'round';
  [-EYE_X, EYE_X].forEach((x) => {
    ctx.fillStyle = '#f2f2f2';
    ellipse(ctx, x, EYE_Y, 5.6, 6.8);
    ctx.fill();
    ctx.strokeStyle = '#3a2418';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, EYE_Y - 1, 4.5, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  });
}

// Soft highlight on the forehead, drawn untinted over the head.
function paintShine(ctx: Ctx): void {
  ctx.fillStyle = radial(ctx, -9, -119, 0, 10, [
    [0, 'rgba(255,255,255,0.32)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  ctx.fillRect(-21, -131, 24, 24);
}

function hairFill(ctx: Ctx, top: number, bottom: number): CanvasGradient {
  return vGradient(ctx, top, bottom, [
    [0, LIT],
    [0.5, MID],
    [1, DARK],
  ]);
}

function hairShine(ctx: Ctx, y: number): void {
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-2, y + 16, 16, Math.PI * 1.15, Math.PI * 1.45);
  ctx.stroke();
}

// Hairlines are smooth arcs that stay above the brows, so they never read as a frown.
function paintHairShort(ctx: Ctx): void {
  ctx.fillStyle = hairFill(ctx, -136, -104);
  ctx.beginPath();
  ctx.moveTo(-26, -102);
  ctx.bezierCurveTo(-31, -146, 31, -146, 26, -102);
  ctx.quadraticCurveTo(24, -117, 15, -122);
  ctx.quadraticCurveTo(2, -128, -11, -123);
  ctx.quadraticCurveTo(-22, -119, -26, -102);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1.2);
  hairShine(ctx, -136);
}

function paintHairTop(ctx: Ctx): void {
  // Fuller hair with a soft side-swept fringe and strands down by the ears.
  ctx.fillStyle = hairFill(ctx, -137, -96);
  ctx.beginPath();
  ctx.moveTo(-28, -96);
  ctx.bezierCurveTo(-33, -148, 33, -148, 28, -96);
  ctx.lineTo(24, -100);
  ctx.quadraticCurveTo(23, -114, 16, -121);
  ctx.quadraticCurveTo(3, -127, -9, -122);
  ctx.quadraticCurveTo(-21, -117, -23, -100);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1.2);
  hairShine(ctx, -137);
}

// The back of the head: hair all over, down to the nape (used for every style seen from behind).
function paintHairCapBack(ctx: Ctx): void {
  ctx.fillStyle = hairFill(ctx, -136, -90);
  ctx.beginPath();
  ctx.moveTo(-21.1, -92);
  ctx.arc(0, -108, 26.5, 2.49, Math.PI * 2 + 0.65);
  ctx.quadraticCurveTo(0, -88, -21.1, -92);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1.2);
  hairShine(ctx, -136);
}

// A ponytail seen from behind hangs down the middle of the back of the head.
function paintPonytailBack(ctx: Ctx): void {
  ctx.fillStyle = hairFill(ctx, -118, -80);
  ctx.beginPath();
  ctx.moveTo(-6, -118);
  ctx.quadraticCurveTo(-15, -100, -8, -82);
  ctx.quadraticCurveTo(0, -76, 8, -82);
  ctx.quadraticCurveTo(15, -100, 6, -118);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1.2);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -7, -121, 14, 6, 3);
  ctx.fill();
}

function paintHairBack(ctx: Ctx, length: number): void {
  ctx.fillStyle = hairFill(ctx, -130, -130 + length);
  roundRect(ctx, -30, -130, 60, length, [20, 20, 14, 14]);
  ctx.fill();
  outline(ctx, 1.2);
}

function paintPonytail(ctx: Ctx): void {
  ctx.fillStyle = hairFill(ctx, -128, -86);
  ctx.beginPath();
  ctx.moveTo(18, -126);
  ctx.quadraticCurveTo(40, -122, 36, -96);
  ctx.quadraticCurveTo(34, -84, 28, -86);
  ctx.quadraticCurveTo(30, -104, 16, -112);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1.2);
}

function paintBun(ctx: Ctx): void {
  ctx.fillStyle = radial(ctx, 0, -141, 0, 14, [
    [0, LIT],
    [1, DARK],
  ], -4, -146);
  ctx.beginPath();
  ctx.arc(0, -141, 13, 0, Math.PI * 2);
  ctx.fill();
  outline(ctx, 1.2);
}

function paintVest(ctx: Ctx): void {
  ctx.fillStyle = hGradient(ctx, -23, 23, [
    [0, '#1a1a24'],
    [0.35, '#3a3a4c'],
    [1, '#16161e'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-22, -70);
  ctx.lineTo(-9, -84);
  ctx.lineTo(0, -64);
  ctx.lineTo(9, -84);
  ctx.lineTo(22, -70);
  ctx.lineTo(23, -33);
  ctx.quadraticCurveTo(22, -29, 17, -28);
  ctx.lineTo(-17, -28);
  ctx.quadraticCurveTo(-22, -29, -23, -33);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d4af37';
  [-56, -46, -36].forEach((y) => {
    ctx.beginPath();
    ctx.arc(0, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  });
}

function paintBowTie(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -86, -74, [
    [0, '#e05a4a'],
    [1, '#8e2318'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-11, -85);
  ctx.lineTo(-11, -73);
  ctx.lineTo(0, -79);
  ctx.closePath();
  ctx.moveTo(11, -85);
  ctx.lineTo(11, -73);
  ctx.lineTo(0, -79);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -79, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function paintChefApron(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -66, -24, [
    [0, '#f4f0e8'],
    [1, '#cfc7b8'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-20, -58);
  ctx.quadraticCurveTo(-20, -66, -12, -66);
  ctx.lineTo(12, -66);
  ctx.quadraticCurveTo(20, -66, 20, -58);
  ctx.lineTo(20, -30);
  ctx.lineTo(-20, -30);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1);
  // Double-breasted buttons.
  ctx.fillStyle = '#9a9286';
  [-76, -66].forEach((y) =>
    [-8, 8].forEach((x) => {
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }),
  );
}

// extra: how much taller the hat is (the tall one for head chefs).
function paintToque(ctx: Ctx, extra = 0): void {
  ctx.save();
  ctx.translate(0, -extra);
  ctx.fillStyle = vGradient(ctx, -170, -124, [
    [0, '#ffffff'],
    [1, '#d9d4ca'],
  ]);
  ctx.beginPath();
  ctx.arc(-12, -150, 13, 0, Math.PI * 2);
  ctx.arc(0, -157, 15, 0, Math.PI * 2);
  ctx.arc(12, -150, 13, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, -17, -150, 34, 24 + extra, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1.5;
  [-6, 6].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, -146);
    ctx.lineTo(x, -128);
    ctx.stroke();
  });
  ctx.restore();
  ctx.fillStyle = vGradient(ctx, -132, -124, [
    [0, '#ece7dd'],
    [1, '#bdb6a8'],
  ]);
  roundRect(ctx, -18, -132, 36, 8, 3);
  ctx.fill();
}

function paintRubberApron(ctx: Ctx): void {
  ctx.fillStyle = hGradient(ctx, -21, 21, [
    [0, '#c98f00'],
    [0.35, '#ffd34d'],
    [1, '#b88200'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-20, -66);
  ctx.quadraticCurveTo(-20, -72, -14, -72);
  ctx.lineTo(14, -72);
  ctx.quadraticCurveTo(20, -72, 20, -66);
  ctx.lineTo(20, -30);
  ctx.lineTo(-20, -30);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1);
  ctx.strokeStyle = '#b88200';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-16, -72);
  ctx.lineTo(-10, -88);
  ctx.moveTo(16, -72);
  ctx.lineTo(10, -88);
  ctx.stroke();
}

function paintSash(ctx: Ctx): void {
  // Gold sash and a camera: a well-off food tourist.
  ctx.strokeStyle = '#f4b400';
  ctx.lineWidth = 8;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(-20, -84);
  ctx.lineTo(18, -32);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-22, -82);
  ctx.lineTo(16, -30);
  ctx.stroke();
  ctx.fillStyle = vGradient(ctx, -62, -42, [
    [0, '#4a4a56'],
    [1, '#1c1c22'],
  ]);
  roundRect(ctx, 4, -62, 26, 18, 4);
  ctx.fill();
  ctx.fillStyle = radial(ctx, 17, -53, 0, 7, [
    [0, '#d8f0fa'],
    [1, '#4a7a90'],
  ], 15, -55);
  ctx.beginPath();
  ctx.arc(17, -53, 6, 0, Math.PI * 2);
  ctx.fill();
}

function paintSunGlasses(ctx: Ctx): void {
  ctx.fillStyle = '#141414';
  roundRect(ctx, -17, -114, 14, 10, 4);
  ctx.fill();
  roundRect(ctx, 3, -114, 14, 10, 4);
  ctx.fill();
  ctx.fillRect(-4, -111, 8, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-14, -112, 4, 3);
  ctx.fillRect(6, -112, 4, 3);
}

function paintSunHat(ctx: Ctx): void {
  // Wide straw hat with a gold band.
  ctx.fillStyle = radial(ctx, 0, -128, 0, 40, [
    [0, '#fbf0d8'],
    [1, '#c9b48a'],
  ]);
  ellipse(ctx, 0, -128, 40, 9);
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = vGradient(ctx, -152, -126, [
    [0, '#fff7e4'],
    [1, '#d6c39a'],
  ]);
  roundRect(ctx, -20, -152, 40, 26, 11);
  ctx.fill();
  ctx.fillStyle = '#f4b400';
  ctx.fillRect(-20, -135, 40, 6);
}

// A farmer's straw hat: a wide, slightly tilted brim, a round crown with woven lines and a red band.
function paintStrawHat(ctx: Ctx): void {
  ctx.fillStyle = radial(ctx, 0, -126, 0, 44, [
    [0, '#f4dc8a'],
    [1, '#c39a48'],
  ]);
  ellipse(ctx, 0, -126, 44, 10);
  ctx.fill();
  outline(ctx, 1);
  ctx.strokeStyle = 'rgba(120,80,20,0.35)';
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.ellipse(0, -126, 44 - Math.abs(i) * 2, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = vGradient(ctx, -150, -124, [
    [0, '#fbe9a4'],
    [1, '#d2ab58'],
  ]);
  roundRect(ctx, -20, -150, 40, 28, [14, 14, 4, 4]);
  ctx.fill();
  outline(ctx, 1);
  ctx.strokeStyle = 'rgba(120,80,20,0.3)';
  for (let y = -146; y < -126; y += 5) {
    ctx.beginPath();
    ctx.moveTo(-18, y);
    ctx.lineTo(18, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#b5452c';
  ctx.fillRect(-20, -134, 40, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(-14, -133, 10, 2);
}

// Denim dungarees: a bib with two straps over the shoulders, a chest pocket, brass buttons and stitching.
function paintOveralls(ctx: Ctx): void {
  ctx.fillStyle = hGradient(ctx, -21, 21, [
    [0, '#4f82bf'],
    [0.4, '#3d6ca6'],
    [1, '#2c5084'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-16, -76);
  ctx.lineTo(16, -76);
  ctx.lineTo(21, -28);
  ctx.lineTo(-21, -28);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1);
  ctx.strokeStyle = '#3d6ca6';
  ctx.lineWidth = 6;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(-12, -76);
  ctx.lineTo(-15, -90);
  ctx.moveTo(12, -76);
  ctx.lineTo(15, -90);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,160,0.55)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.strokeRect(-9, -68, 18, 14);
  ctx.beginPath();
  ctx.moveTo(-19, -34);
  ctx.lineTo(19, -34);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, -8, -67, 16, 12, 2);
  ctx.fill();
  ctx.fillStyle = '#e8c46a';
  [-13, 13].forEach((x) => {
    ctx.beginPath();
    ctx.arc(x, -78, 2.4, 0, Math.PI * 2);
    ctx.fill();
  });
}

// A black tailcoat over the white shirt: lapels, a shirt front and short tails at the hips.
function paintTailcoat(ctx: Ctx): void {
  const cloth = hGradient(ctx, -28, 28, [
    [0, '#14141c'],
    [0.32, '#3a3a4a'],
    [0.7, '#24242f'],
    [1, '#101016'],
  ]);
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(-18, -89);
  ctx.quadraticCurveTo(-29, -86, -28, -72);
  ctx.lineTo(-27, -22);
  ctx.lineTo(-14, -30);
  ctx.lineTo(14, -30);
  ctx.lineTo(27, -22);
  ctx.lineTo(28, -72);
  ctx.quadraticCurveTo(29, -86, 18, -89);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1.2);
  // White shirt front between the lapels.
  ctx.fillStyle = vGradient(ctx, -88, -48, [
    [0, '#ffffff'],
    [1, '#dcdcdc'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-10, -88);
  ctx.lineTo(10, -88);
  ctx.lineTo(0, -48);
  ctx.closePath();
  ctx.fill();
  // Satin lapels.
  ctx.fillStyle = '#4a4a5e';
  [-1, 1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(side * 10, -88);
    ctx.lineTo(side * 16, -78);
    ctx.lineTo(side * 6, -60);
    ctx.lineTo(0, -48);
    ctx.closePath();
    ctx.fill();
  });
  ctx.fillStyle = '#d4af37';
  [-44, -36].forEach((y) =>
    [-5, 5].forEach((x) => {
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }),
  );
  // Pocket square.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(14, -66);
  ctx.lineTo(22, -66);
  ctx.lineTo(18, -61);
  ctx.closePath();
  ctx.fill();
}

// The tailcoat from behind: plain cloth with a center seam and the two tails.
function paintTailcoatBack(ctx: Ctx): void {
  ctx.fillStyle = hGradient(ctx, -28, 28, [
    [0, '#14141c'],
    [0.32, '#3a3a4a'],
    [0.7, '#24242f'],
    [1, '#101016'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-18, -89);
  ctx.quadraticCurveTo(-29, -86, -28, -72);
  ctx.lineTo(-27, -22);
  ctx.lineTo(0, -34);
  ctx.lineTo(27, -22);
  ctx.lineTo(28, -72);
  ctx.quadraticCurveTo(29, -86, 18, -89);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1.2);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -86);
  ctx.lineTo(0, -34);
  ctx.stroke();
}

// A short apron tied at the waist: the simple first look of waiters and cooks.
function paintWaistApron(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -40, -6, [
    [0, '#3a3a46'],
    [1, '#1e1e26'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-22, -37);
  ctx.lineTo(22, -37);
  ctx.lineTo(22, -14);
  ctx.lineTo(-22, -14);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = '#2a2a34';
  ctx.fillRect(-25, -42, 50, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, -12, -30, 14, 10, 2);
  ctx.fill();
}

// A knotted scarf at the neck, painted grey and tinted per wearer.
function paintNeckerchief(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -88, -66, [
    [0, LIT],
    [1, DARK],
  ]);
  ctx.beginPath();
  ctx.moveTo(-15, -88);
  ctx.quadraticCurveTo(0, -82, 15, -88);
  ctx.lineTo(4, -78);
  ctx.lineTo(7, -64);
  ctx.lineTo(0, -68);
  ctx.lineTo(-7, -64);
  ctx.lineTo(-4, -78);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = MID;
  ctx.beginPath();
  ctx.arc(0, -80, 4, 0, Math.PI * 2);
  ctx.fill();
  outline(ctx, 1);
}

// Food critic: a dark red beret, slightly tilted, and round glasses.
function paintRoundGlasses(ctx: Ctx): void {
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 2.2;
  [-10, 10].forEach((x) => {
    ctx.beginPath();
    ctx.arc(x, -109, 6.5, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.moveTo(-3.5, -109);
  ctx.lineTo(3.5, -109);
  ctx.stroke();
}

// Chefs' second look: thin square glasses.
function paintSquareGlasses(ctx: Ctx): void {
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 2;
  [-10, 10].forEach((x) => {
    roundRect(ctx, x - 7, -114, 14, 11, 2.5);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.moveTo(-3, -110);
  ctx.lineTo(3, -110);
  ctx.moveTo(-17, -111);
  ctx.lineTo(-22, -112);
  ctx.moveTo(17, -111);
  ctx.lineTo(22, -112);
  ctx.stroke();
}

// A beard around the mouth, painted light so it takes the hair color as a tint.
function paintBeard(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -104, -80, [
    [0, '#ffffff'],
    [1, '#a8a8a8'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-21, -106);
  ctx.quadraticCurveTo(-23, -86, -10, -80);
  ctx.quadraticCurveTo(0, -76, 10, -80);
  ctx.quadraticCurveTo(23, -86, 21, -106);
  ctx.quadraticCurveTo(15, -100, 11, -101);
  ctx.quadraticCurveTo(0, -104, -11, -101);
  ctx.quadraticCurveTo(-15, -100, -21, -106);
  ctx.closePath();
  ctx.fill();
  // The smile stays visible through the beard.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.moveTo(-7.5, -99.5);
  ctx.quadraticCurveTo(0, -97.5, 7.5, -99.5);
  ctx.quadraticCurveTo(0, -88, -7.5, -99.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#f08a8a';
  ellipse(ctx, 0, -94.5, 3, 1.6);
  ctx.fill();
}

// A curled moustache over the lip.
function paintMoustache(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -106, -98, [
    [0, '#ffffff'],
    [1, '#b0b0b0'],
  ]);
  [-1, 1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(0, -102.5);
    ctx.quadraticCurveTo(side * 6, -106.5, side * 12, -103.5);
    ctx.quadraticCurveTo(side * 15, -102, side * 14.5, -99.5);
    ctx.quadraticCurveTo(side * 10, -101.5, side * 6, -100);
    ctx.quadraticCurveTo(side * 2, -99.5, 0, -100.5);
    ctx.closePath();
    ctx.fill();
  });
}

// A band around the base of the toque, painted white to be tinted (the chef on duty wears a gold one).
function paintToqueBand(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -131, -124, [
    [0, '#ffffff'],
    [0.5, '#f0f0f0'],
    [1, '#b8b8b8'],
  ]);
  roundRect(ctx, -18.5, -131, 37, 7, 2.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function paintBeret(ctx: Ctx, light: string, dark: string): void {
  ctx.save();
  ctx.translate(4, -134);
  ctx.rotate(0.12);
  ctx.fillStyle = radial(ctx, 0, 0, 0, 26, [
    [0, light],
    [1, dark],
  ], -6, -4);
  ellipse(ctx, 0, 0, 25, 10);
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = dark;
  roundRect(ctx, -2, -14, 4, 6, 2);
  ctx.fill();
  ctx.restore();
}

// Street musicians' hats (see buskerThemes.ts).
function paintFez(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -154, -126, [[0, '#e0483a'], [1, '#9c1f18']]);
  ctx.beginPath();
  ctx.moveTo(-17, -126);
  ctx.lineTo(-13, -152);
  ctx.lineTo(13, -152);
  ctx.lineTo(17, -126);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = '#e8b53a';
  ctx.beginPath();
  ctx.arc(0, -152, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -152);
  ctx.quadraticCurveTo(16, -150, 17, -136);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ellipse(ctx, -7, -142, 3, 8);
  ctx.fill();
}

function paintFedora(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -134, -122, [[0, '#4a4036'], [1, '#2a241e']]);
  ellipse(ctx, 0, -127, 31, 7);
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = vGradient(ctx, -152, -126, [[0, '#5c5044'], [1, '#322a22']]);
  roundRect(ctx, -18, -152, 36, 26, [10, 10, 3, 3]);
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = '#d9c9a8';
  ctx.fillRect(-18, -136, 36, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-3, -151, 6, 6);
}

function paintTurban(ctx: Ctx, light: string, dark: string): void {
  ctx.fillStyle = radial(ctx, 0, -140, 0, 30, [[0, light], [1, dark]], -6, -146);
  ellipse(ctx, 0, -137, 24, 17);
  ctx.fill();
  outline(ctx, 1);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1.6;
  [-8, 0, 8].forEach((o, i) => {
    ctx.beginPath();
    ctx.moveTo(-22, -128 - i * 3 + o * 0.2);
    ctx.quadraticCurveTo(0, -140 - o, 22, -126 - i * 3 - o * 0.2);
    ctx.stroke();
  });
  ctx.fillStyle = '#e8b53a';
  ctx.beginPath();
  ctx.arc(0, -130, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function paintHeadband(ctx: Ctx): void {
  ctx.fillStyle = '#fbf6ea';
  roundRect(ctx, -19, -127, 38, 7, 3);
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = '#d8342a';
  ctx.beginPath();
  ctx.arc(0, -123.5, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fbf6ea';
  ctx.beginPath();
  ctx.moveTo(18, -124);
  ctx.lineTo(30, -116);
  ctx.lineTo(26, -112);
  ctx.lineTo(17, -120);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 0.8);
}

function paintBoater(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -134, -122, [[0, '#f2dfaa'], [1, '#c9ae6e']]);
  ellipse(ctx, 0, -128, 27, 6);
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = vGradient(ctx, -148, -128, [[0, '#f8e9bc'], [1, '#d4ba7e']]);
  roundRect(ctx, -17, -148, 34, 21, 4);
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = '#c8342a';
  ctx.fillRect(-17, -137, 34, 6);
}

function paintSombrero(ctx: Ctx): void {
  ctx.fillStyle = radial(ctx, 0, -128, 0, 50, [[0, '#f3e0a8'], [1, '#b8975a']]);
  ellipse(ctx, 0, -128, 50, 11);
  ctx.fill();
  outline(ctx, 1.2);
  ctx.fillStyle = vGradient(ctx, -162, -126, [[0, '#f6e6b4'], [1, '#c6a468']]);
  ctx.beginPath();
  ctx.moveTo(-17, -128);
  ctx.quadraticCurveTo(-15, -158, 0, -162);
  ctx.quadraticCurveTo(15, -158, 17, -128);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = '#c8342a';
  ctx.fillRect(-16.5, -138, 33, 5);
  ctx.fillStyle = '#e8b53a';
  for (let x = -12; x <= 12; x += 8) ctx.fillRect(x, -137, 3, 3);
}

function paintFlatCap(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -148, -126, [[0, '#8a7a66'], [1, '#52463a']]);
  ctx.beginPath();
  ctx.moveTo(-22, -126);
  ctx.quadraticCurveTo(-20, -150, 2, -148);
  ctx.quadraticCurveTo(24, -146, 24, -126);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = '#3a3026';
  roundRect(ctx, 6, -131, 24, 6, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(2, -148);
  ctx.lineTo(4, -128);
  ctx.stroke();
}

// Food critic: a notepad and a pen held in front of the body.
function paintNotepad(ctx: Ctx): void {
  ctx.save();
  ctx.translate(14, -60);
  ctx.rotate(-0.15);
  ctx.fillStyle = '#7a4a2a';
  roundRect(ctx, -11, -15, 22, 28, 3);
  ctx.fill();
  ctx.fillStyle = '#fffdf4';
  roundRect(ctx, -9, -12, 18, 23, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,90,160,0.6)';
  ctx.lineWidth = 1.2;
  [-6, -1, 4].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(-6, y);
    ctx.lineTo(6, y);
    ctx.stroke();
  });
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-14, 10);
  ctx.lineTo(-4, -4);
  ctx.stroke();
  ctx.restore();
}

// Tourist: a bright orange cap with a visor.
function paintCap(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -150, -126, [
    [0, '#ffa64d'],
    [1, '#e0701a'],
  ]);
  ctx.beginPath();
  ctx.arc(0, -128, 21, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = '#c85a10';
  roundRect(ctx, 6, -131, 26, 7, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ellipse(ctx, -7, -141, 7, 3);
  ctx.fill();
}

// Courier: a white scooter helmet with a teal stripe and a chin strap.
function paintHelmet(ctx: Ctx): void {
  ctx.fillStyle = radial(ctx, -6, -140, 0, 26, [
    [0, '#ffffff'],
    [1, '#cfd6d8'],
  ], -8, -146);
  ctx.beginPath();
  ctx.arc(0, -126, 24, Math.PI, 0);
  ctx.lineTo(24, -120);
  ctx.lineTo(-24, -120);
  ctx.closePath();
  ctx.fill();
  outline(ctx, 1);
  ctx.fillStyle = '#2a9d8f';
  ctx.fillRect(-4, -150, 8, 30);
}

function paintHelmetStrap(ctx: Ctx): void {
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-21, -121);
  ctx.quadraticCurveTo(-18, -100, 0, -97);
  ctx.quadraticCurveTo(18, -100, 21, -121);
  ctx.stroke();
}

// Courier: an insulated delivery box on the back (it shows past the shoulders) and its straps.
function paintDeliveryBag(ctx: Ctx): void {
  ctx.fillStyle = vGradient(ctx, -124, -88, [
    [0, '#ffd45a'],
    [1, '#e09a0b'],
  ]);
  roundRect(ctx, -32, -124, 64, 38, 6);
  ctx.fill();
  outline(ctx, 1.5);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-29, -117, 58, 4);
  ctx.strokeStyle = '#2b2b2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-13, -88);
  ctx.lineTo(-11, -52);
  ctx.moveTo(13, -88);
  ctx.lineTo(11, -52);
  ctx.stroke();
}

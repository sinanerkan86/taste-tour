import Phaser from 'phaser';
import { CELL, PEOPLE_TEXTURE, ensurePeopleAtlas, type Part } from './characterArt';
import { depthScale, type Point } from './layout';
import { ART_RES, type Ctx, addArt, ellipse, hGradient, paintTexture, radial, seeded, vGradient } from './paint';

export type PersonKind = 'customer' | 'waiter' | 'chef' | 'cashier' | 'dishwasher' | 'vip' | 'critic' | 'tourist' | 'courier' | 'valet';

const SKIN_TONES = [0xffdcbf, 0xf3c29b, 0xd9a27a, 0xb07a52, 0x82573a];
const SHIRT_COLORS = [0xe0503f, 0x2f88a8, 0x5fae4a, 0xf5a623, 0x9466c0, 0x45b0d6, 0xec7aa6, 0x7d8a93];
const PANTS_COLORS = [0x3f5f8f, 0x34343f, 0x6b5a48, 0x4a6b5a, 0x2e4a6e];
const HAIR_COLORS = [0x3a2a1e, 0x6b4630, 0xa8703a, 0xe8b84a, 0x262626, 0x8a3a24];
export type HairStyle = 'short' | 'long' | 'bob' | 'bun' | 'ponytail';

// A fixed look instead of a random one (the famous chefs of the collection).
export interface PersonLook {
  skin: number;
  hair: number;
  hairStyle: HairStyle;
  female: boolean;
  // Neckerchief color.
  scarf?: number;
  // Facial hair (in the hair color unless `facialColor` says otherwise) and glasses.
  facial?: 'beard' | 'moustache';
  facialColor?: number;
  glasses?: 'round' | 'square';
  // Color of a band around the toque's base (the chef on duty wears a gold one).
  trim?: number;
  // Clothes instead of the random ones (the street musicians): shirt, sleeves (a jacket), trousers and the worn parts.
  shirt?: number;
  sleeves?: number;
  pants?: number;
  outfit?: { body?: Part; head?: Part };
}
const FEMALE_HAIR: HairStyle[] = ['long', 'bob', 'bun', 'ponytail'];
// Share of women among customers and staff, and of women customers wearing a skirt.
const FEMALE_SHARE = 0.5;
const SKIRT_SHARE = 0.6;
const STAFF_SHIRTS: Record<Exclude<PersonKind, 'customer'>, number> = {
  waiter: 0xffffff,
  chef: 0xffffff,
  cashier: 0xfff0d4,
  dishwasher: 0xb4def0,
  vip: 0x8e4fb0,
  critic: 0x2a2a36,
  tourist: 0x45b0d6,
  courier: 0x2a9d8f,
  valet: 0xffffff,
};
const STAFF_PANTS = 0x2b2b3a;
const CHEF_PANTS = 0x6f7b84;
// Staff dress better as their section levels up (style tiers 0-3, see styleTier in core).
interface Look {
  shirt: number;
  // Sleeve color when it differs from the shirt (a jacket).
  sleeves?: number;
  body: Part[];
  head: Part[];
}
const RED_SCARF = 0xd8452b;
const BLUE_SCARF = 0x2f88a8;
const SERVICE_LOOKS = (simpleShirt: number): Look[] => [
  { shirt: simpleShirt, body: ['waistApron'], head: [] },
  { shirt: 0xffffff, body: ['vest'], head: [] },
  { shirt: 0xffffff, body: ['vest', 'bowTie'], head: [] },
  { shirt: 0xffffff, sleeves: 0x2a2a36, body: ['tailcoat', 'bowTie'], head: [] },
];
const STAFF_LOOKS: Partial<Record<PersonKind, Look[]>> = {
  // Valets wear a burgundy jacket with a bow tie and a cap.
  valet: [{ shirt: 0xffffff, sleeves: 0x7a2230, body: ['tailcoat', 'bowTie'], head: ['cap'] }],
  waiter: SERVICE_LOOKS(0x6fb3cf),
  cashier: SERVICE_LOOKS(0xf0c987),
  chef: [
    { shirt: 0xf2efe8, body: ['waistApron'], head: [] },
    { shirt: 0xffffff, body: ['chefApron'], head: ['toque'] },
    { shirt: 0xffffff, body: ['chefApron', 'neckerchief'], head: ['toque'] },
    { shirt: 0xffffff, body: ['chefApron', 'neckerchief'], head: ['tallToque'] },
  ],
  dishwasher: [
    { shirt: 0x9aa3a8, body: ['rubberApron'], head: [] },
    { shirt: 0xb4def0, body: ['rubberApron'], head: [] },
    { shirt: 0xb4def0, body: ['rubberApron', 'neckerchief'], head: [] },
    { shirt: 0xffffff, body: ['rubberApron', 'neckerchief'], head: [] },
  ],
};
const SCARF_TINT: Partial<Record<PersonKind, number>> = { chef: RED_SCARF, dishwasher: BLUE_SCARF };
// Fixed outfits for guests.
const OUTFITS: Partial<Record<PersonKind, { body?: Part; head?: Part }>> = {
  vip: { body: 'sash', head: 'sunHat' },
  critic: { body: 'notepad', head: 'beret' },
  tourist: { body: 'sash', head: 'cap' },
  courier: { body: 'deliveryBag', head: 'helmet' },
};

// Parts are placed by a pivot: the point of the character cell (feet at 0,0) that sits at the
// image's position, so a part rotates about its joint when it is put in a container at that joint.
function makePart(scene: Phaser.Scene, name: Part, tint?: number, pivotX = 0, pivotY = 0): Phaser.GameObjects.Image {
  const image = scene.add.image(0, 0, PEOPLE_TEXTURE, name).setScale(1 / ART_RES);
  image.setOrigin((CELL.left + pivotX) / CELL.width, (CELL.top + pivotY) / CELL.height);
  if (tint !== undefined) image.setTint(tint);
  return image;
}

export const WALK_SPEED = 165; // pixels per second, unhurried so the scene stays calm
const BLINK_MS = 140;

// Joints, in the cell's coordinates (feet at 0,0, up is negative).
const HIP_X = 8;
const HIP_Y = -50;
const KNEE_DROP = 25; // knee below the hip
const WAIST_Y = -56; // the torso, arms and head hang from here and lean about it
const ARM_ART_X = 25; // where the arm parts are painted, per side
const ARM_X_MALE = 25; // shoulder joints; women have narrower shoulders
const ARM_X_FEMALE = 21;
const SHOULDER_Y = -88;
const ELBOW_Y = -72;
const NECK_Y = -88; // the head art's neck, the pivot of the head, hats and hair
const HEAD_Y = -100; // where that pivot sits on the body (the neck is a separate part)
const HEAD_SCALE = 0.8;
const HANDS_Y = -64;
const SEAT_DROP = 32; // how far a seated person sinks, so the table hides the lower legs
// The clothes overlays were painted for a taller torso (y -88 to -26, hem at -26, waist pivot -44);
// a chest container maps that frame onto the new one (shoulders at -90, hem at -52).
const OLD_WAIST_Y = -44;
const CHEST_SCALE_Y = 0.613;
const CHEST_SCALE_X_MALE = 0.82;
const CHEST_SCALE_X_FEMALE = 0.72;
const CHEST_Y = -63; // where the old waist pivot lands on the new body

// Walk cycle. One step is half a cycle; the stride is fixed in world pixels, so a faster walker
// takes quicker steps instead of sliding.
const STEP_LENGTH = 50;
const LEG_SWING = 0.48; // radians
const KNEE_BEND = 0.8;
// Arms swing like pendulums: further forward than back, lagging the legs a little. Walking sideways
// the shoulders close in toward the body's centre line so the arms pass the body, not cross it.
const ARM_SWING_FORWARD = 0.5; // radians
const ARM_SWING_BACK = 0.28;
const ARM_LAG = 0.25; // radians of walk cycle the arms trail the legs
const ARM_SIDE_SHOULDER = 0.25; // share of the frontal shoulder offset kept in the side view
const ARM_SIDE_SHIFT = 3; // px the near shoulder moves forward and the far one back in the side view
const ELBOW_BACK = 0.12; // forward elbow bend (radians) with the arm behind the body
const ELBOW_FRONT = 0.55; // ... and with the arm at its front extreme
const ARM_FOLD_FRONT = 0.06; // walking up or down the screen the arms foreshorten by this much
const FAR_ARM_SIDE = 0.35; // side-view amount above which the far arm goes behind the torso
const FAR_ARM_SHADE = 0.8; // tint multiplier that makes the far arm read as further away
const BOB_HEIGHT = 5;
const LEAN_DEGREES = 4;
const GAIT_EASE = 9; // per second, how quickly the stride fades in and out
const TURN_SECONDS = 0.12; // a left-right turn squashes the body through zero width

// Wears that look different from behind (the others are hidden in the back view).
const BACK_WEAR: Partial<Record<Part, Part>> = { tailcoat: 'tailcoatBack' };
// Outfit parts that are on the person's back, visible from both sides.
const BOTH_SIDES: Part[] = ['deliveryBag'];
const FACE_WEAR: Partial<Record<PersonKind, Part[]>> = {
  vip: ['sunGlasses'],
  critic: ['roundGlasses'],
  courier: ['helmetStrap'],
};

type Showable = Phaser.GameObjects.Image | Phaser.GameObjects.Container;

interface Leg {
  root: Phaser.GameObjects.Container;
  shin: Phaser.GameObjects.Container;
  side: -1 | 1;
}

interface Arm {
  root: Phaser.GameObjects.Container;
  // The sleeve (shirt tint) and the forearm container, which bends at the elbow.
  arm: Phaser.GameObjects.Image;
  elbow: Phaser.GameObjects.Container;
  side: -1 | 1;
  shoulderX: number;
  forearm: Phaser.GameObjects.Image;
  hand: Phaser.GameObjects.Image;
  sleeveTint: number;
  skinTint: number;
  // Behind the torso and darkened (the far arm in the side view).
  far: boolean;
}

const shade = (color: number, f: number): number => {
  const r = Math.round(((color >> 16) & 255) * f);
  const g = Math.round(((color >> 8) & 255) * f);
  const b = Math.round((color & 255) * f);
  return (r << 16) | (g << 8) | b;
};

// Arm poses for the head chef's moves (see HeadChef.ts): a spoon to the mouth, a pinch of seasoning from high up, and
// both arms raised to hold a plate overhead.
export type ArmPose = 'taste' | 'season' | 'raise';

const FACE_TURN = 5; // px the face shifts toward the walking direction

const approach = (value: number, target: number, rate: number): number => value + (target - value) * Math.min(1, rate);

const HAND_REACH = 16; // how far below the elbow a hand's palm is

// Where an arm goes for a pose: the shoulder rotation and the elbow bend (radians), or null to leave that arm alone.
function armPoseTarget(pose: ArmPose, side: -1 | 1, time: number, phase: number): { angle: number; bend: number } | null {
  if (pose === 'taste') {
    // The right arm brings a spoon up to the mouth, a little nod of the wrist.
    if (side !== 1) return null;
    return { angle: 0.3, bend: 2.55 + Math.sin(time * 0.006 + phase) * 0.06 };
  }
  if (pose === 'season') {
    // The right arm goes up and out and the hand rubs the pinch between the fingers.
    if (side !== 1) return null;
    return { angle: -2.3, bend: -0.55 + Math.sin(time * 0.02 + phase) * 0.28 };
  }
  // Both arms up, forearms leaning in to hold a plate over the head.
  return { angle: -side * 2.75, bend: side * 0.7 };
}

// A painted character built from atlas parts (see characterArt.ts). The container's origin is at
// the feet, so depth = y sorts correctly. Joints (hips, knees, shoulders, neck) are containers,
// so the walk cycle, the seated pose and the idle motion are all transforms, no repainting.
export class Person extends Phaser.GameObjects.Container {
  private readonly figure: Phaser.GameObjects.Container;
  // The part above the waist: torso, arms and head.
  private readonly upper: Phaser.GameObjects.Container;
  private readonly head: Phaser.GameObjects.Container;
  // The face parts, shifted toward the walking direction for a 3/4 turn.
  private readonly faceGroup: Phaser.GameObjects.Container;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly legs: Leg[] = [];
  private readonly arms: Arm[] = [];
  private readonly skirt?: Phaser.GameObjects.Image;
  // Things carried in front of the body (plates).
  readonly hands: Phaser.GameObjects.Container;
  private walking = false;
  private move?: { tween: Phaser.Tweens.Tween; done: () => void };
  private readonly phaseOffset = Math.random() * Math.PI * 2;
  private readonly eyelids: Phaser.GameObjects.Image;
  private nextBlink = 1000 + Math.random() * 4000;
  // Working staff move their arms in place (stirring, scrubbing, counting money).
  busy = false;
  // Drawn this much larger than the depth scale (the street musician stands out a little).
  sizeFactor = 1;
  private readonly kind: PersonKind;
  private readonly torso: Phaser.GameObjects.Image;
  private readonly torsoBack: Phaser.GameObjects.Image;
  private readonly bodyWear: Phaser.GameObjects.Container;
  private readonly bodyWearBack: Phaser.GameObjects.Container;
  private readonly headWear: Phaser.GameObjects.Container;
  private readonly frontOnly: Showable[] = [];
  private readonly backOnly: Showable[] = [];
  private style = -1;
  private readonly scarf?: number;
  private readonly trim?: number;

  // Motion state.
  private stride = 0; // walk cycle angle: pi per step
  private gait = 0; // 0 standing, 1 walking, eased
  private dirX = 1; // smoothed walking direction on the screen
  private dirY = 0;
  private lastX: number;
  private lastY: number;
  private lastTime = -1;
  private facing: -1 | 1 = 1;
  private backView = false;
  private seated = false;
  private seatBlend = 0;
  private carryBlend = 0;
  private busyBlend = 0;
  private armPose: ArmPose | null = null;
  private armPoseBlend = 0;
  private readonly shadowScale = 1 / ART_RES;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: PersonKind, look?: PersonLook) {
    super(scene, x, y);
    this.kind = kind;
    this.lastX = x;
    this.lastY = y;
    ensurePeopleAtlas(scene);
    const pick = <T>(list: T[]): T => Phaser.Utils.Array.GetRandom(list);
    this.scarf = look?.scarf;
    this.trim = look?.trim;
    const skin = look?.skin ?? pick(SKIN_TONES);
    const hair = look?.hair ?? pick(HAIR_COLORS);
    const guest = kind === 'customer' || kind === 'vip' || kind === 'tourist';
    const shirt = look?.shirt ?? (kind === 'customer' || kind === 'tourist' ? pick(SHIRT_COLORS) : STAFF_SHIRTS[kind]);
    const pants = look?.pants ?? (kind === 'chef' ? CHEF_PANTS : guest ? pick(PANTS_COLORS) : STAFF_PANTS);
    const female = look?.female ?? Math.random() < FEMALE_SHARE;
    const hairStyle: HairStyle = look?.hairStyle ?? (female ? pick(FEMALE_HAIR) : 'short');
    const skirt = female && guest && !look?.pants && Math.random() < SKIRT_SHARE;
    const outfit = look?.outfit ?? OUTFITS[kind] ?? {};

    const part = (name: Part, tint?: number, px = 0, py = 0) => makePart(scene, name, tint, px, py);
    // Parts of the upper body hang from the waist; of the head, from the neck.
    const upperPart = (name: Part, tint?: number) => part(name, tint, 0, WAIST_Y);
    const headPart = (name: Part, tint?: number) => part(name, tint, 0, NECK_Y);
    // Overlays are painted in the old torso frame, see CHEST_* above.
    const chest = () => scene.add.container(0, CHEST_Y - WAIST_Y).setScale(female ? CHEST_SCALE_X_FEMALE : CHEST_SCALE_X_MALE, CHEST_SCALE_Y);
    const front = <T extends Showable>(item: T): T => (this.frontOnly.push(item), item);
    const back = <T extends Showable>(item: T): T => (this.backOnly.push(item), item);

    this.shadow = part('shadow');

    // Legs: hip container -> [shin container -> shin, shoe], thigh. The thigh is drawn over the
    // shin so the knee joint stays tidy when bent.
    for (const side of [-1, 1] as const) {
      const shin = scene.add.container(0, KNEE_DROP, [part('shin', skirt ? skin : pants, 0, HIP_Y + KNEE_DROP), part('shoe', undefined, 0, HIP_Y + KNEE_DROP)]);
      const root = scene.add.container(side * HIP_X, HIP_Y, [shin, part('thigh', skirt ? skin : pants, 0, HIP_Y)]);
      this.legs.push({ root, shin, side });
    }
    let pelvis: Phaser.GameObjects.Image | undefined;
    if (skirt) {
      this.skirt = part('skirt', pick(SHIRT_COLORS.filter((c) => c !== shirt)), 0, WAIST_Y).setPosition(0, WAIST_Y);
    } else {
      pelvis = part(female ? 'pelvisF' : 'pelvis', pants);
    }

    // Upper body.
    this.torso = front(upperPart(female ? 'torsoF' : 'torso', shirt));
    this.torsoBack = back(upperPart(female ? 'torsoBackF' : 'torsoBack', shirt));
    const neck = upperPart('neck', skin);
    for (const side of [-1, 1] as const) {
      const sleeve = part(side === -1 ? 'armLeft' : 'armRight', look?.sleeves ?? shirt, side * ARM_ART_X, SHOULDER_Y);
      const forearm = part(side === -1 ? 'forearmLeft' : 'forearmRight', skin, side * ARM_ART_X, ELBOW_Y);
      const hand = part(side === -1 ? 'handLeft' : 'handRight', skin, side * ARM_ART_X, ELBOW_Y);
      const elbow = scene.add.container(0, ELBOW_Y - SHOULDER_Y, [forearm, hand]);
      const shoulderX = female ? ARM_X_FEMALE : ARM_X_MALE;
      const root = scene.add.container(side * shoulderX, SHOULDER_Y - WAIST_Y, [elbow, sleeve]);
      this.arms.push({ root, arm: sleeve, elbow, side, shoulderX, forearm, hand, sleeveTint: look?.sleeves ?? shirt, skinTint: skin, far: false });
    }
    this.bodyWear = front(chest());
    this.bodyWearBack = back(chest());
    this.hands = scene.add.container(0, HANDS_Y - WAIST_Y);
    const upper: Phaser.GameObjects.GameObject[] = [this.torso, this.torsoBack, neck, ...this.arms.map((a) => a.root), this.bodyWear, this.bodyWearBack];
    if (outfit.body) {
      const both = BOTH_SIDES.includes(outfit.body);
      const outfitChest = chest().add(part(outfit.body, undefined, 0, OLD_WAIST_Y));
      upper.push(both ? outfitChest : front(outfitChest));
    }

    // Head: the hair that hangs behind the head is drawn before it in front, after it from behind.
    this.eyelids = front(headPart('eyelids', skin).setVisible(false));
    const headParts: Phaser.GameObjects.GameObject[] = [];
    if (hairStyle === 'long') headParts.push(front(headPart('hairLong', hair)));
    if (hairStyle === 'bob') headParts.push(front(headPart('hairBob', hair)));
    if (hairStyle === 'ponytail') headParts.push(front(headPart('hairPonytail', hair)));
    const faceParts: Phaser.GameObjects.GameObject[] = [front(headPart('shine')), front(headPart(female ? 'faceFemale' : 'faceMale')), this.eyelids];
    faceParts.push(front(headPart(female ? 'hairTop' : 'hairShort', hair)));
    if (look?.facial) faceParts.push(front(headPart(look.facial, look.facialColor ?? hair)));
    if (look?.glasses) faceParts.push(front(headPart(look.glasses === 'round' ? 'roundGlasses' : 'squareGlasses')));
    for (const name of FACE_WEAR[kind] ?? []) faceParts.push(front(headPart(name)));
    this.faceGroup = scene.add.container(0, 0, faceParts);
    headParts.push(headPart('head', skin), this.faceGroup, back(headPart('hairCapBack', hair)));
    if (hairStyle === 'long') headParts.push(back(headPart('hairLong', hair)));
    if (hairStyle === 'bob') headParts.push(back(headPart('hairBob', hair)));
    if (hairStyle === 'ponytail') headParts.push(back(headPart('hairPonytailBack', hair)));
    if (hairStyle === 'bun') headParts.push(headPart('hairBun', hair));
    if (outfit.head) headParts.push(headPart(outfit.head));
    this.headWear = scene.add.container(0, 0);
    headParts.push(this.headWear);
    this.head = scene.add.container(0, HEAD_Y - WAIST_Y, headParts).setScale(HEAD_SCALE);
    upper.push(this.hands, this.head);
    this.upper = scene.add.container(0, WAIST_Y, upper);

    this.figure = scene.add.container(0, 0, [...this.legs.map((l) => l.root), ...(pelvis ? [pelvis] : []), ...(this.skirt ? [this.skirt] : []), this.upper]);
    this.add([this.shadow, this.figure]);
    this.shadow.setScale(this.shadowScale);
    this.backOnly.forEach((item) => item.setVisible(false));
    this.setDepth(y).setScale(depthScale(y));
    this.setStyle(0);
    scene.add.existing(this);
    this.applyPose(0);
  }

  // Dresses staff for their section's style tier. Returns true when the look changed.
  setStyle(tier: number): boolean {
    const looks = STAFF_LOOKS[this.kind];
    if (!looks) return false;
    const index = Phaser.Math.Clamp(tier, 0, looks.length - 1);
    if (index === this.style) return false;
    this.style = index;
    const look = looks[index];
    this.torso.setTint(look.shirt);
    this.torsoBack.setTint(look.shirt);
    this.arms.forEach((a) => {
      a.sleeveTint = look.sleeves ?? look.shirt;
      this.tintArm(a);
    });
    const wear = (name: Part, px: number, py: number) =>
      makePart(this.scene, name, name === 'neckerchief' ? (this.scarf ?? SCARF_TINT[this.kind]) : undefined, px, py);
    this.bodyWear.removeAll(true).add(look.body.map((name) => wear(name, 0, OLD_WAIST_Y)));
    this.bodyWearBack.removeAll(true).add(
      look.body.flatMap((name) => {
        const backName = BACK_WEAR[name];
        return backName ? [wear(backName, 0, OLD_WAIST_Y)] : [];
      }),
    );
    this.headWear.removeAll(true).add(look.head.map((name) => wear(name, 0, NECK_Y)));
    if (this.trim !== undefined && look.head.some((name) => name === 'toque' || name === 'tallToque')) {
      this.headWear.add(makePart(this.scene, 'toqueBand', this.trim, 0, NECK_Y));
    }
    return true;
  }

  // Holds an arm pose (null: back to the usual arms). The spoon, seasoning and plate moves of the chef on duty.
  setArmPose(pose: ArmPose | null): void {
    this.armPose = pose;
  }

  // Puts something in a hand: it follows the forearm (the hand's end is a little below the elbow).
  attachToHand(side: -1 | 1, item: Phaser.GameObjects.GameObject, x = 0, y = HAND_REACH): void {
    const arm = this.arms.find((a) => a.side === side);
    if (!arm) return;
    (item as unknown as { setPosition(x: number, y: number): void }).setPosition(x, y);
    arm.elbow.add(item);
  }

  // A guest of the restaurant (not staff).
  get isGuest(): boolean {
    return this.kind === 'customer' || this.kind === 'vip' || this.kind === 'critic' || this.kind === 'tourist';
  }

  get isWalking(): boolean {
    return this.walking;
  }

  // Walk to a point; resolves when arrived. A new walk replaces the current one, which then
  // resolves where the person stopped.
  walkTo(target: Point, speed = WALK_SPEED): Promise<void> {
    this.stopWalking();
    const distance = Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y);
    if (distance < 1) return Promise.resolve();
    this.walking = true;
    this.seated = false;
    this.dirX = (target.x - this.x) / distance;
    this.dirY = (target.y - this.y) / distance;
    if (Math.abs(target.x - this.x) > 0.5) this.facing = target.x < this.x ? -1 : 1;
    return new Promise((resolve) => {
      const tween = this.scene.tweens.add({
        targets: this,
        x: target.x,
        y: target.y,
        duration: (distance / speed) * 1000,
        onUpdate: () => this.setDepth(this.y),
        onComplete: () => this.endWalk(false),
      });
      this.move = { tween, done: resolve };
    });
  }

  stopWalking(): void {
    this.endWalk(true);
  }

  private endWalk(interrupted: boolean): void {
    const move = this.move;
    if (!move) return;
    this.move = undefined;
    if (interrupted) move.tween.stop();
    this.walking = false;
    move.done();
  }

  // Turns to look left (-1) or right (1), with a quick squash instead of a flip.
  face(direction: -1 | 1): void {
    this.facing = direction;
  }

  // Sits down: the body sinks, thighs point forward and the table hides the lower legs.
  sit(): void {
    this.seated = true;
  }

  // Called every frame: the walk cycle, the seated pose, working arms and idle breathing.
  animate(time: number): void {
    const dt = this.lastTime < 0 ? 0 : Math.min(0.1, (time - this.lastTime) / 1000);
    this.lastTime = time;
    const dx = this.x - this.lastX;
    const dy = this.y - this.lastY;
    this.lastX = this.x;
    this.lastY = this.y;
    const moved = Math.hypot(dx, dy);
    if (this.walking && moved > 0.01 && moved < 80) {
      this.stride += (Math.PI * moved) / STEP_LENGTH;
      const k = Math.min(1, dt * 10);
      this.dirX += (dx / moved - this.dirX) * k;
      this.dirY += (dy / moved - this.dirY) * k;
      const length = Math.hypot(this.dirX, this.dirY) || 1;
      this.dirX /= length;
      this.dirY /= length;
    }
    const rate = dt * GAIT_EASE;
    this.gait = approach(this.gait, this.walking ? 1 : 0, rate);
    this.seatBlend = approach(this.seatBlend, this.seated ? 1 : 0, dt * 12);
    this.carryBlend = approach(this.carryBlend, this.hands.length > 0 ? 1 : 0, dt * 10);
    this.busyBlend = approach(this.busyBlend, this.busy && !this.walking && !this.seated ? 1 : 0, dt * 8);
    this.armPoseBlend = approach(this.armPoseBlend, this.armPose && !this.walking && !this.seated ? 1 : 0, dt * 9);

    // Left-right turns squash the body through zero width.
    const turn = dt / TURN_SECONDS * 2;
    const scaleX = this.figure.scaleX;
    this.figure.scaleX = scaleX < this.facing ? Math.min(this.facing, scaleX + turn) : Math.max(this.facing, scaleX - turn);
    // Walking mostly up the screen shows the back.
    const backView = this.walking && this.dirY < 0 && Math.abs(this.dirY) > Math.abs(this.dirX);
    if (backView !== this.backView) {
      this.backView = backView;
      this.frontOnly.forEach((item) => item.setVisible(!backView));
      this.backOnly.forEach((item) => item.setVisible(backView));
      this.eyelids.setVisible(false);
    }

    this.applyPose(time);
    this.setScale(depthScale(this.y) * this.sizeFactor);
    this.blink(time);
  }

  // Applies an arm's base tints, darkened while it is the far arm.
  private tintArm(a: Arm): void {
    const f = a.far ? FAR_ARM_SHADE : 1;
    a.arm.setTint(shade(a.sleeveTint, f));
    a.forearm.setTint(shade(a.skinTint, f));
    a.hand.setTint(shade(a.skinTint, f));
  }

  private applyPose(time: number): void {
    const g = this.gait;
    const seat = this.seatBlend;
    const idle = (1 - g) * (1 - seat);
    const ph = this.phaseOffset;
    const hx = Math.abs(this.dirX);
    const vy = this.dirY;
    const cycle = this.stride;

    // Legs: opposite phases. A leg swings forward while it is lifted (cos > 0) and its shin trails.
    for (const [i, leg] of this.legs.entries()) {
      const q = cycle + i * Math.PI;
      const s = Math.sin(q);
      const lift = Math.max(0, Math.cos(q)) * g;
      const thigh = Phaser.Math.Linear(-s * LEG_SWING * hx * g, -1.4, seat);
      const knee = Phaser.Math.Linear(lift * KNEE_BEND * (0.35 + 0.65 * hx), 1.45, seat);
      leg.root.rotation = thigh;
      leg.shin.rotation = knee;
      leg.root.x = leg.side * HIP_X * (1 - 0.45 * seat);
      leg.root.y = HIP_Y + (1 - seat) * (s * vy * 3 * g - lift * 3.5);
      leg.root.setScale(1 - lift * 0.05 + s * vy * 0.05 * g);
    }

    // Body: bobs twice per stride (highest when the legs pass), sways and leans into the walk.
    const bob = Math.abs(Math.cos(cycle)) * g;
    const sway = Math.sin(cycle) * g;
    this.figure.y = -bob * BOB_HEIGHT + seat * SEAT_DROP;
    this.figure.x = sway * 1.2 + Math.sin(time * 0.0011 + ph) * 0.9 * idle;
    this.upper.angle = LEAN_DEGREES * hx * g + sway * 1.2 + Math.sin(time * 0.0009 + ph) * 0.5 * idle + Math.sin(time * 0.011 + ph) * 1 * this.busyBlend;
    this.upper.x = sway * 1.4;
    // A walking figure turns a little away from the camera: narrower body, face shifted forward.
    this.upper.scaleX = 1 - 0.1 * hx * g;
    this.faceGroup.x = FACE_TURN * hx * g;
    this.upper.scaleY = 1 + Math.sin(time * 0.003 + ph) * 0.012;
    // The head trails the body a little.
    this.head.angle = -this.upper.angle * 0.5 + Math.sin(time * 0.0017 + ph) * 0.6 * idle;
    this.head.y = HEAD_Y - WAIST_Y + (bob - Math.abs(Math.cos(cycle - 0.6)) * g) * 2;
    if (this.skirt) {
      this.skirt.rotation = sway * 0.05;
      // Seated, the thighs fold forward: squash the skirt so no hem sticks out under the table.
      this.skirt.setScale((1 + Math.abs(sway) * 0.03) / ART_RES, (1 - seat * 0.3) / ART_RES);
      this.skirt.y = WAIST_Y;
    }

    // Arms swing against the legs, bending a little at the elbow; carrying a plate the forearms come
    // up in front of the body, and working staff stir with a bent arm.
    const carry = this.carryBlend;
    const work = this.busyBlend;
    const sideView = hx * g; // how much the walk is sideways
    const free = (1 - carry) * (1 - work); // carry and work poses keep the frontal shoulders
    for (const a of this.arms) {
      const { root, elbow, side } = a;
      // Positive f = the arm is forward. It trails the opposite-side leg by ARM_LAG.
      const f = Math.sin(cycle + (side === -1 ? Math.PI : 0) - ARM_LAG);
      const pendulum = f > 0 ? f * ARM_SWING_FORWARD : f * ARM_SWING_BACK;
      const swing = -pendulum * sideView + Math.sin(time * 0.003 + ph) * 0.03;
      const stir = side * 0.35 + Math.sin(time * 0.012 + ph + (side === -1 ? 0 : 1.7)) * 0.25;
      let angle = Phaser.Math.Linear(swing, stir, work);
      angle = Phaser.Math.Linear(angle, side * 0.25, carry);
      root.rotation = angle;
      const stirBend = side * (0.8 + Math.sin(time * 0.012 + ph + (side === -1 ? 1.2 : 2.9)) * 0.3);
      // The elbow bends forward, more the further forward the arm is (side view); relaxed in front view.
      const front = Math.max(0, f);
      const sideBend = -(ELBOW_BACK + (ELBOW_FRONT - ELBOW_BACK) * front * front * (3 - 2 * front));
      let bend = Phaser.Math.Linear(side * (0.1 + 0.14 * g), sideBend, sideView);
      bend = Phaser.Math.Linear(bend, stirBend, work);
      bend = Phaser.Math.Linear(bend, side * 1.15, carry);
      // A special pose (spoon, seasoning, plate overhead) takes over the arms it uses.
      if (this.armPose && this.armPoseBlend > 0.001) {
        const target = armPoseTarget(this.armPose, side, time, ph);
        if (target) {
          const blend = this.armPoseBlend;
          root.rotation = Phaser.Math.Linear(root.rotation, target.angle, blend);
          bend = Phaser.Math.Linear(bend, target.bend, blend);
        }
      }
      elbow.rotation = bend;
      // Side view: shoulders close together, the near one a bit forward and the far one back.
      const shift = side === -1 ? ARM_SIDE_SHIFT : -ARM_SIDE_SHIFT;
      root.x = side * a.shoulderX * (1 - (1 - ARM_SIDE_SHOULDER) * sideView * free) + shift * sideView * free;
      root.y = SHOULDER_Y - WAIST_Y + f * vy * 2.5 * g;
      // Walking up or down the screen the arms only foreshorten.
      root.scaleY = 1 + ARM_FOLD_FRONT * f * (1 - hx) * g * free;
      // The far arm (side +1) goes behind the torso and darker, only when the state changes.
      const far = side === 1 && sideView > FAR_ARM_SIDE && free > 0.5;
      if (far !== a.far) {
        a.far = far;
        if (far) this.upper.sendToBack(root);
        else this.upper.moveTo(root, this.upper.getIndex(this.torsoBack) + 1);
        this.tintArm(a);
      }
    }

    // The contact shadow stays on the ground, stretches along the walk and shrinks as the body rises.
    this.shadow.setScale(this.shadowScale * (1 + 0.12 * hx * g) * (1 - 0.08 * bob), this.shadowScale * (1 - 0.08 * bob));
    this.shadow.setAlpha(1 - 0.18 * bob);
  }

  // Eyes close for a moment every few seconds.
  private blink(time: number): void {
    if (this.backView || time < this.nextBlink) return;
    const closed = time < this.nextBlink + BLINK_MS;
    this.eyelids.setVisible(closed);
    if (!closed) this.nextBlink = time + 2500 + Math.random() * 4000;
  }

  destroy(fromScene?: boolean): void {
    this.move?.tween.stop();
    this.move = undefined;
    super.destroy(fromScene);
  }
}


// A plate with food; the food is painted in grey and tinted with the dish color.
export function createPlate(scene: Phaser.Scene, foodColor: number): Phaser.GameObjects.Container {
  const plate = addArt(scene, 0, 0, paintTexture(scene, 'plate', 64, 26, paintPlate), 32, 12);
  const food = addArt(scene, 0, 0, paintTexture(scene, 'food', 40, 24, paintFood), 20, 18).setTint(foodColor);
  return scene.add.container(0, 0, [plate, food]);
}

// A porcelain plate seen from above: an underside with thickness, a lit rim with a bright lip,
// a sloped inner well (shaded on the side facing away from the light) and a contact shadow.
function paintPlate(ctx: Ctx): void {
  ctx.translate(32, 12);
  ctx.fillStyle = radial(ctx, 3, 6, 0, 30, [
    [0, 'rgba(30,15,5,0.4)'],
    [0.7, 'rgba(30,15,5,0.2)'],
    [1, 'rgba(30,15,5,0)'],
  ]);
  ellipse(ctx, 3, 6, 30, 9);
  ctx.fill();
  // Underside (the plate's thickness), darker toward the right.
  ctx.fillStyle = hGradient(ctx, -29, 29, [
    [0, '#c9c1b2'],
    [0.5, '#a89f8f'],
    [1, '#7d7464'],
  ]);
  ellipse(ctx, 0, 3.4, 28.6, 8.8);
  ctx.fill();
  // Rim top.
  ctx.fillStyle = radial(ctx, 0, 0, 2, 30, [
    [0, '#ffffff'],
    [0.6, '#f4f0e8'],
    [1, '#d3ccbd'],
  ], -8, -3);
  ellipse(ctx, 0, 0, 29, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 28.3, 8.4, 0, Math.PI * 0.85, Math.PI * 1.6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110,100,85,0.45)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(0, 0, 28.6, 8.7, 0, Math.PI * 0.05, Math.PI * 0.75);
  ctx.stroke();
  // Inner well: the slope on the light's side is in shade, the far side catches light.
  ctx.fillStyle = vGradient(ctx, -6, 7, [
    [0, 'rgba(120,108,90,0.5)'],
    [0.5, 'rgba(160,150,135,0.2)'],
    [1, 'rgba(255,255,255,0.6)'],
  ]);
  ellipse(ctx, 0, 0.5, 20, 5.9);
  ctx.fill();
  ctx.fillStyle = radial(ctx, 0, 1, 0, 17, [
    [0, '#ffffff'],
    [1, '#ebe6da'],
  ], 2, 1.5);
  ellipse(ctx, 0, 1, 16.5, 4.6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,140,122,0.5)';
  ctx.lineWidth = 0.8;
  ellipse(ctx, 0, 0.5, 20, 5.9);
  ctx.stroke();
}

// Grey food mound; the dish color tints it. A shadow on the plate, a dome with bumps, a darker
// underside and a specular highlight.
function paintFood(ctx: Ctx): void {
  ctx.translate(20, 18);
  ctx.fillStyle = radial(ctx, 2, -2, 0, 16, [
    [0, 'rgba(30,20,10,0.4)'],
    [1, 'rgba(30,20,10,0)'],
  ]);
  ellipse(ctx, 2, -2, 16, 5.5);
  ctx.fill();
  const dome = () => {
    ctx.beginPath();
    ctx.moveTo(-14, -3);
    ctx.bezierCurveTo(-15, -13, -7, -17, 0, -17);
    ctx.bezierCurveTo(7, -17, 15, -13, 14, -3);
    ctx.ellipse(0, -3, 14, 5, 0, 0, Math.PI);
    ctx.closePath();
  };
  dome();
  ctx.fillStyle = radial(ctx, 0, -8, 0, 18, [
    [0, '#ffffff'],
    [0.55, '#d6d6d6'],
    [1, '#8a8a8a'],
  ], -5, -12);
  ctx.fill();
  ctx.save();
  dome();
  ctx.clip();
  ctx.fillStyle = vGradient(ctx, -9, 2, [
    [0, 'rgba(50,50,50,0)'],
    [1, 'rgba(50,50,50,0.45)'],
  ]);
  ctx.fillRect(-16, -12, 32, 16);
  // Bumps (grains, pieces): a small shadow under each and a light top.
  const random = seeded(8);
  for (let i = 0; i < 9; i++) {
    const bx = (random() - 0.5) * 22;
    const by = -3 - random() * 11;
    ctx.fillStyle = 'rgba(60,60,60,0.28)';
    ellipse(ctx, bx + 0.8, by + 1.2, 3.2, 1.8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ellipse(ctx, bx - 0.4, by - 0.4, 2.6, 1.3);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-5.5, -12.5, 4, 1.6, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

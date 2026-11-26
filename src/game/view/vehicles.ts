import Phaser from 'phaser';
import { type Ctx, addArt, css, ellipse, hGradient, paintTexture, radial, roundRect, vGradient } from './paint';
import type { VehicleShape, VehicleSpec } from './streetThemes';

// Vehicles seen from the side and from above (the camera looks down at about 35 degrees), facing
// right: the near side shows door panels, glass and wheel arches, and the far side of the roof,
// bonnet and boot is swept up above it (DECK). Each is a body texture plus wheel textures that spin
// as it drives. Origin: the ground under the middle of the vehicle, at the near wheels' contact line.

interface Shape {
  length: number;
  height: number;
  // Height of the window line above the ground.
  belt: number;
  // Cabin outline, x from the middle: where the rear window meets the belt, the roof's back
  // and front ends, and where the windscreen meets the belt.
  rearBase: number;
  roofBack: number;
  roofFront: number;
  frontBase: number;
  wheel: number;
  wheels: [number, number];
  // Corner rounding of the lower body.
  round: number;
}

const SHAPES: Record<Exclude<VehicleShape, 'tuktuk' | 'scooter'>, Shape> = {
  sedan: { length: 330, height: 128, belt: 72, rearBase: -118, roofBack: -84, roofFront: 34, frontBase: 84, wheel: 26, wheels: [-104, 104], round: 20 },
  hatch: { length: 290, height: 130, belt: 70, rearBase: -136, roofBack: -118, roofFront: 26, frontBase: 76, wheel: 25, wheels: [-94, 94], round: 22 },
  van: { length: 350, height: 160, belt: 84, rearBase: -170, roofBack: -168, roofFront: 92, frontBase: 140, wheel: 27, wheels: [-114, 116], round: 16 },
  minibus: { length: 380, height: 172, belt: 86, rearBase: -186, roofBack: -184, roofFront: 150, frontBase: 180, wheel: 27, wheels: [-122, 126], round: 14 },
  bug: { length: 270, height: 124, belt: 64, rearBase: -112, roofBack: -52, roofFront: 18, frontBase: 70, wheel: 25, wheels: [-86, 86], round: 44 },
  kei: { length: 240, height: 140, belt: 68, rearBase: -118, roofBack: -116, roofFront: 52, frontBase: 92, wheel: 21, wheels: [-80, 80], round: 16 },
};

export interface VehicleArt {
  key: string;
  width: number;
  height: number;
  wheelKey: string;
  wheelRadius: number;
  wheels: number[];
}

const PAD = 30;
// The car's width seen from above, as a screen height: how far up the far side of the roof, bonnet
// and boot is drawn from the near side.
const DECK = 30;
// Extra texture height above the near roof line for that far side (and a taxi's roof sign).
const TOP_EXTRA = 44;

// left: the vehicle faces left (painted mirrored, so writing on it still reads).
export function vehicleArt(scene: Phaser.Scene, spec: VehicleSpec, body: number, left: boolean): VehicleArt {
  const key = `vehicle-3d-${spec.shape}-${body.toString(16)}-${(spec.trim ?? 0).toString(16)}-${spec.taxi ? 't' : ''}${spec.checker ? 'c' : ''}${left ? '-l' : ''}`;
  const mirror = (width: number, paint: (ctx: Ctx) => void) => (ctx: Ctx) => {
    if (left) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    paint(ctx);
  };
  const side = (xs: number[]) => (left ? xs.map((x) => -x) : xs);
  if (spec.shape === 'tuktuk') {
    paintTexture(scene, key, 260 + PAD * 2, 199, mirror(260 + PAD * 2, (ctx) => paintTukTuk(ctx, body, spec.trim ?? 0x2a2a2a)));
    return { key, width: 260 + PAD * 2, height: 199, wheelKey: wheelTexture(scene, 18), wheelRadius: 18, wheels: side([-72, 92]) };
  }
  if (spec.shape === 'scooter') {
    paintTexture(scene, key, 170 + PAD * 2, 175, mirror(170 + PAD * 2, (ctx) => paintScooter(ctx, body)));
    return { key, width: 170 + PAD * 2, height: 175, wheelKey: wheelTexture(scene, 16), wheelRadius: 16, wheels: side([-52, 54]) };
  }
  const shape = SHAPES[spec.shape];
  const width = shape.length + PAD * 2;
  const height = shape.height + 34 + TOP_EXTRA;
  paintTexture(scene, key, width, height, mirror(width, (ctx) => paintCar(ctx, shape, spec, body, left, height)));
  return { key, width, height, wheelKey: wheelTexture(scene, shape.wheel), wheelRadius: shape.wheel, wheels: side(shape.wheels) };
}

// Builds a vehicle as a container: the body and its wheels.
export function createVehicle(scene: Phaser.Scene, art: VehicleArt, x: number, y: number): { container: Phaser.GameObjects.Container; wheels: Phaser.GameObjects.Image[] } {
  const body = addArt(scene, 0, 0, art.key, art.width / 2, art.height - 6);
  const wheels = art.wheels.map((wx) => addArt(scene, wx, -art.wheelRadius, art.wheelKey, art.wheelRadius + 2, art.wheelRadius + 2));
  const container = scene.add.container(x, y, [body, ...wheels]);
  return { container, wheels };
}

// A wheel: a tyre with a sidewall ring and tread edge, and an alloy rim with spokes and lug nuts.
// The shading is concentric only, so it looks right at any spin angle.
function wheelTexture(scene: Phaser.Scene, r: number): string {
  return paintTexture(scene, `wheel3d-${r}`, r * 2 + 4, r * 2 + 4, (ctx) => {
    ctx.translate(r + 2, r + 2);
    // Tyre: dark rubber that lightens a little toward the sidewall.
    ctx.fillStyle = radial(ctx, 0, 0, r * 0.55, r, [
      [0, '#303033'],
      [0.55, '#212124'],
      [0.9, '#151516'],
      [1, '#09090a'],
    ]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // Tread shoulder and the raised sidewall ring.
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
    ctx.stroke();
    // Tyre lettering as short ticks.
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 14; i++) {
      const a = 0.4 + i * 0.09;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.8, a, a + 0.05);
      ctx.stroke();
    }
    const rim = r * 0.64;
    // The rim's dark well, then the lip.
    ctx.fillStyle = '#0c0c0d';
    ctx.beginPath();
    ctx.arc(0, 0, rim + 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = radial(ctx, 0, 0, rim * 0.3, rim, [
      [0, '#d8dce0'],
      [0.6, '#b4bac0'],
      [0.92, '#8a9096'],
      [1, '#e8ebee'],
    ]);
    ctx.beginPath();
    ctx.arc(0, 0, rim, 0, Math.PI * 2);
    ctx.fill();
    // Dark recess between the spokes.
    ctx.fillStyle = '#2a2d31';
    ctx.beginPath();
    ctx.arc(0, 0, rim * 0.84, 0, Math.PI * 2);
    ctx.fill();
    // Five double spokes with a lit and a shaded side.
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i / 5) * Math.PI * 2);
      const spoke = (dx: number, light: boolean) => {
        ctx.fillStyle = light ? '#e6e9ec' : '#9ca2a8';
        ctx.beginPath();
        ctx.moveTo(dx - rim * 0.07, -rim * 0.2);
        ctx.lineTo(dx + rim * 0.07, -rim * 0.2);
        ctx.lineTo(dx + rim * 0.13, -rim * 0.82);
        ctx.lineTo(dx - rim * 0.13, -rim * 0.82);
        ctx.closePath();
        ctx.fill();
      };
      spoke(-rim * 0.12, true);
      spoke(rim * 0.12, false);
      ctx.restore();
    }
    // Hub cap and lug nuts.
    ctx.fillStyle = radial(ctx, -rim * 0.05, -rim * 0.05, 0, rim * 0.26, [
      [0, '#ffffff'],
      [1, '#8c9298'],
    ]);
    ctx.beginPath();
    ctx.arc(0, 0, rim * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a4f55';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rim * 0.16, Math.sin(a) * rim * 0.16, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// The soft shadow a vehicle throws on the road: light comes from the top left, so it falls a little
// to the right and toward the viewer, with a dark contact strip right under the body.
function shadowUnder(ctx: Ctx, halfLength: number, mirrored = false, depth = DECK): void {
  const dx = mirrored ? -12 : 12;
  ctx.save();
  ctx.translate(dx, -depth * 0.3 + 5);
  ctx.scale(1, 0.15);
  ctx.fillStyle = radial(ctx, 0, 0, 0, halfLength + 8, [
    [0, 'rgba(0,0,0,0.5)'],
    [0.7, 'rgba(0,0,0,0.3)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, halfLength + 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Contact shadow: darkest where the tyres and the body meet the road.
  ctx.save();
  ctx.translate(0, -1);
  ctx.scale(1, 0.05);
  ctx.fillStyle = radial(ctx, 0, 0, 0, halfLength - 14, [
    [0, 'rgba(0,0,0,0.6)'],
    [0.8, 'rgba(0,0,0,0.45)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, halfLength - 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Light from the left of the screen: lit on the left, shaded on the right (flipped when the
// texture is painted mirrored, so it still reads left-lit on screen).
function lightAcross(ctx: Ctx, x0: number, x1: number, mirrored: boolean, strength = 1): CanvasGradient {
  const a = mirrored ? x1 : x0;
  const b = mirrored ? x0 : x1;
  const g = ctx.createLinearGradient(a, 0, b, 0);
  g.addColorStop(0, `rgba(255,255,255,${0.16 * strength})`);
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.addColorStop(1, `rgba(0,0,0,${0.2 * strength})`);
  return g;
}

type DeckKind = 'rearEnd' | 'trunk' | 'rearGlass' | 'roof' | 'windshield' | 'hood' | 'noseEnd';

interface DeckVertex {
  x: number;
  y: number;
  // Corner rounding.
  r: number;
  // Which surface the segment to the next vertex is.
  kind: DeckKind;
  // How far the far side's point is moved sideways (the plan view's rounded corners).
  fx: number;
}

interface DeckPoint {
  x: number;
  y: number;
  fx: number;
  // The surface of the segment from the previous point to this one.
  kind: DeckKind;
}

// Rounds the corners of the car's top outline into a list of points.
function deckOutline(verts: DeckVertex[]): DeckPoint[] {
  const out: DeckPoint[] = [{ x: verts[0].x, y: verts[0].y, fx: verts[0].fx, kind: verts[0].kind }];
  for (let i = 1; i < verts.length - 1; i++) {
    const a = verts[i - 1];
    const v = verts[i];
    const b = verts[i + 1];
    const da = Math.hypot(a.x - v.x, a.y - v.y) || 1;
    const db = Math.hypot(b.x - v.x, b.y - v.y) || 1;
    const ta = Math.min(v.r, da * 0.45) / da;
    const tb = Math.min(v.r, db * 0.45) / db;
    const p0 = { x: v.x + (a.x - v.x) * ta, y: v.y + (a.y - v.y) * ta };
    const p1 = { x: v.x + (b.x - v.x) * tb, y: v.y + (b.y - v.y) * tb };
    out.push({ ...p0, fx: v.fx, kind: a.kind });
    const steps = v.r > 1 ? 5 : 0;
    for (let s = 1; s <= steps; s++) {
      const t = s / (steps + 1);
      const x = (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * v.x + t * t * p1.x;
      const y = (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * v.y + t * t * p1.y;
      out.push({ x, y, fx: v.fx, kind: t < 0.5 ? a.kind : v.kind });
    }
    out.push({ ...p1, fx: v.fx, kind: steps > 0 ? v.kind : a.kind });
  }
  const last = verts[verts.length - 1];
  out.push({ x: last.x, y: last.y, fx: last.fx, kind: verts[verts.length - 2].kind });
  return out;
}

function paintCar(ctx: Ctx, s: Shape, spec: VehicleSpec, body: number, mirrored: boolean, texHeight: number): void {
  ctx.translate(PAD + s.length / 2, texHeight - 6);
  const half = s.length / 2;
  const sill = s.wheel * 0.55;
  const big = s.length > 340 ? 4 : 0;
  const deck = DECK + big;
  shadowUnder(ctx, half + 16, mirrored, deck);

  // --- The top of the car, seen from above: the near outline swept up by the car's width.
  const verts: DeckVertex[] = [
    { x: -half + 2, y: -s.belt + 14, r: 0, kind: 'rearEnd', fx: 18 },
    { x: -half + 12, y: -s.belt - 3, r: 9, kind: 'trunk', fx: 8 },
    { x: s.rearBase, y: -s.belt - 3, r: 12, kind: 'rearGlass', fx: 0 },
    { x: s.roofBack, y: -s.height, r: Math.min(26, s.round * 1.1), kind: 'roof', fx: 0 },
    { x: s.roofFront, y: -s.height, r: Math.min(26, s.round * 1.1), kind: 'windshield', fx: 0 },
    { x: s.frontBase, y: -s.belt - 3, r: 14, kind: 'hood', fx: 0 },
    { x: half - 10, y: -s.belt + 1, r: 10, kind: 'noseEnd', fx: -8 },
    { x: half - 1, y: -s.belt + 16, r: 0, kind: 'noseEnd', fx: -18 },
  ];
  const outline = deckOutline(verts);
  const far = (p: DeckPoint) => ({ x: p.x + p.fx, y: p.y - deck });
  // Group consecutive points of one kind into a polygon: the near edge forward, the far edge back.
  let i0 = 1;
  while (i0 < outline.length) {
    const kind = outline[i0].kind;
    let i1 = i0;
    while (i1 + 1 < outline.length && outline[i1 + 1].kind === kind) i1++;
    const near = outline.slice(i0 - 1, i1 + 1);
    const poly = () => {
      ctx.beginPath();
      near.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      for (let i = near.length - 1; i >= 0; i--) {
        const f = far(near[i]);
        ctx.lineTo(f.x, f.y);
      }
      ctx.closePath();
    };
    const ys = near.flatMap((p) => [p.y, p.y - deck]);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    const xs = near.flatMap((p) => [p.x, p.x + p.fx]);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    if (kind === 'rearGlass' || kind === 'windshield') {
      // Glass: sky reflected near the far edge, dark interior toward the base.
      ctx.fillStyle = css(body, -0.25);
      poly();
      ctx.fill();
      ctx.save();
      poly();
      ctx.clip();
      ctx.fillStyle = vGradient(ctx, y0, y1, [
        [0, '#c4d9e6'],
        [0.4, '#6a8ca6'],
        [1, '#233648'],
      ]);
      // The glass is inset from its frame.
      ctx.lineWidth = 7;
      ctx.strokeStyle = css(body, -0.22);
      ctx.fillRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8);
      // Dashboard seen through the windscreen, and the wipers' sweep.
      if (kind === 'windshield') {
        ctx.fillStyle = 'rgba(18,22,30,0.55)';
        ctx.fillRect(x0, y1 - 12, x1 - x0, 14);
        ctx.strokeStyle = 'rgba(15,15,15,0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x0 + (x1 - x0) * 0.2, y1 - 5);
        ctx.lineTo(x0 + (x1 - x0) * 0.62, y0 + (y1 - y0) * 0.5);
        ctx.stroke();
      }
      // Sweeping reflection.
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.moveTo(x0, y1);
      ctx.lineTo(x0 + (x1 - x0) * 0.35, y0);
      ctx.lineTo(x0 + (x1 - x0) * 0.55, y0);
      ctx.lineTo(x0 + (x1 - x0) * 0.2, y1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = css(body, -0.22);
      ctx.lineWidth = 6;
      poly();
      ctx.stroke();
      ctx.restore();
    } else {
      const tops = kind === 'roof' || kind === 'hood' || kind === 'trunk';
      ctx.fillStyle = tops
        ? vGradient(ctx, y0, y1, [
            [0, css(body, -0.14)],
            [0.3, css(body, 0.3)],
            [0.7, css(body, 0.14)],
            [1, css(body, -0.04)],
          ])
        : vGradient(ctx, y0, y1, [
            [0, css(body, -0.25)],
            [1, css(body, -0.1)],
          ]);
      poly();
      ctx.fill();
      // Reflected sky: a soft diagonal band over the roof and bonnet.
      ctx.save();
      poly();
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(x0 + (x1 - x0) * 0.1, y1);
      ctx.lineTo(x0 + (x1 - x0) * 0.3, y0);
      ctx.lineTo(x0 + (x1 - x0) * 0.42, y0);
      ctx.lineTo(x0 + (x1 - x0) * 0.22, y1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Light from the left.
    ctx.save();
    poly();
    ctx.clip();
    ctx.fillStyle = lightAcross(ctx, x0, x1, mirrored, 0.8);
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.restore();
    i0 = i1 + 1;
  }
  // The far edge of the car against the road, and the lit edge nearest the viewer on the roof.
  ctx.strokeStyle = css(body, -0.5);
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  outline.forEach((p, i) => {
    const f = far(p);
    if (i === 0) ctx.moveTo(f.x, f.y);
    else ctx.lineTo(f.x, f.y);
  });
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  outline.forEach((p, i) => {
    if (p.kind !== 'roof' && p.kind !== 'hood' && p.kind !== 'trunk') return;
    const f = far(p);
    // The highlight runs along the crown of the bonnet, boot and roof, a little in from the far edge.
    if (i === 0 || outline[i - 1].kind !== p.kind) ctx.moveTo(f.x, f.y + deck * 0.62);
    else ctx.lineTo(f.x, f.y + deck * 0.62);
  });
  ctx.globalAlpha = 0.45;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Roof rails on vans and hatches.
  if (s.length <= 350 && (s.rearBase === s.roofBack || s.roofBack - s.rearBase < 24)) {
    ctx.strokeStyle = css(body, -0.4);
    ctx.lineWidth = 2.5;
    [deck * 0.2, deck * 0.8].forEach((dy) => {
      ctx.beginPath();
      ctx.moveTo(s.roofBack + 18, -s.height - dy);
      ctx.lineTo(s.roofFront - 18, -s.height - dy);
      ctx.stroke();
    });
  }

  // Far side mirror, peeking over the bonnet's far edge.
  ctx.fillStyle = css(body, -0.2);
  roundRect(ctx, s.frontBase - 22, -s.belt - deck - 3, 16, 8, 3);
  ctx.fill();

  // --- The near side.
  // Cabin side: pillars and roof edge in body color, glass inset.
  const cabin = () => {
    ctx.beginPath();
    let started = false;
    outline.forEach((p) => {
      if (p.kind === 'rearGlass' || p.kind === 'roof' || p.kind === 'windshield') {
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else ctx.lineTo(p.x, p.y);
      }
    });
    ctx.lineTo(s.frontBase, -s.belt + 2);
    ctx.lineTo(s.rearBase, -s.belt + 2);
    ctx.closePath();
  };
  // The first point of the cabin run is the vertex before the rear glass; make sure the outline starts at rearBase.
  ctx.fillStyle = vGradient(ctx, -s.height, -s.belt, [
    [0, css(body, 0.32)],
    [0.12, css(body, 0.06)],
    [1, css(body, -0.2)],
  ]);
  cabin();
  ctx.fill();
  const inset = 7;
  const glassTop = -s.height + inset + 3;
  const glassBottom = -s.belt - 2;
  const pillar = (s.roofBack + s.roofFront) / 2 + 6;
  const glass = (x0: number, x1: number, slopeBack: boolean, slopeFront: boolean) => {
    const backTop = slopeBack ? s.roofBack + 16 : x0;
    const frontTop = slopeFront ? s.roofFront - 8 : x1;
    ctx.beginPath();
    ctx.moveTo(slopeBack ? s.rearBase + inset + 7 : x0, glassBottom);
    ctx.lineTo(backTop, glassTop);
    ctx.lineTo(frontTop, glassTop);
    ctx.lineTo(slopeFront ? s.frontBase - inset - 9 : x1, glassBottom);
    ctx.closePath();
    ctx.fillStyle = vGradient(ctx, glassTop, glassBottom, [
      [0, '#a6c0d2'],
      [0.35, '#587792'],
      [1, '#26384a'],
    ]);
    ctx.fill();
    ctx.save();
    ctx.clip();
    // The seat tops and headrests seen through the glass from above.
    ctx.fillStyle = 'rgba(15,20,28,0.5)';
    ctx.fillRect(x0 - 4, glassBottom - 7, x1 - x0 + 8, 8);
    // Sky reflection.
    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    ctx.beginPath();
    ctx.moveTo(x0 + 6, glassBottom);
    ctx.lineTo(x0 + 34, glassTop);
    ctx.lineTo(x0 + 50, glassTop);
    ctx.lineTo(x0 + 22, glassBottom);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Rubber seal and a thin chrome line under the glass.
    ctx.strokeStyle = 'rgba(8,10,12,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(slopeBack ? s.rearBase + inset + 7 : x0, glassBottom);
    ctx.lineTo(backTop, glassTop);
    ctx.lineTo(frontTop, glassTop);
    ctx.lineTo(slopeFront ? s.frontBase - inset - 9 : x1, glassBottom);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(230,234,238,0.7)';
    ctx.fillRect(Math.min(x0, slopeBack ? s.rearBase + inset + 7 : x0), glassBottom + 1, Math.abs((slopeFront ? s.frontBase - inset - 9 : x1) - x0), 1.2);
  };
  glass(0, pillar - 5, true, false);
  glass(pillar + 5, 0, false, true);
  // A driver behind the front window.
  ctx.save();
  ctx.beginPath();
  ctx.rect(pillar + 5, glassTop, s.frontBase - pillar, glassBottom - glassTop);
  ctx.clip();
  ctx.fillStyle = 'rgba(22,26,34,0.65)';
  ctx.beginPath();
  ctx.arc(pillar + 36, glassBottom - 25, 12, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, pillar + 20, glassBottom - 15, 30, 18, 5);
  ctx.fill();
  ctx.restore();
  // The roof's side edge: a lit rail along the top of the cabin.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  let first = true;
  outline.forEach((p) => {
    if (p.kind !== 'roof') return;
    if (first) ctx.moveTo(p.x, p.y + 1);
    else ctx.lineTo(p.x, p.y + 1);
    first = false;
  });
  ctx.stroke();

  // Lower body: a curved side panel, lit along the shoulder and dark at the sill.
  const bodyTop = -s.belt - 3;
  const bodyPath = () => roundRect(ctx, -half, bodyTop, s.length, -sill - bodyTop, [s.round * 0.5, s.round * 0.55, s.round * 0.4, s.round * 0.4]);
  ctx.fillStyle = vGradient(ctx, bodyTop, -sill, [
    [0, css(body, 0.38)],
    [0.07, css(body, 0.2)],
    [0.22, css(body, 0.06)],
    [0.42, css(body, -0.07)],
    [0.62, css(body, -0.02)],
    [0.85, css(body, -0.22)],
    [1, css(body, -0.46)],
  ]);
  bodyPath();
  ctx.fill();
  ctx.save();
  bodyPath();
  ctx.clip();
  ctx.fillStyle = lightAcross(ctx, -half, half, mirrored, 1);
  ctx.fillRect(-half, bodyTop, s.length, s.belt + 3);
  // Character line along the flank: a shadowed crease with a lit edge above it.
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-half + 10, -s.belt + 30);
  ctx.quadraticCurveTo(0, -s.belt + 24, half - 10, -s.belt + 32);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-half + 10, -s.belt + 27.5);
  ctx.quadraticCurveTo(0, -s.belt + 21.5, half - 10, -s.belt + 29.5);
  ctx.stroke();
  // Sky reflection sliding along the flank.
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.moveTo(-half + 40, -s.belt + 18);
  ctx.lineTo(-half + 150, -s.belt + 10);
  ctx.lineTo(-half + 120, -s.belt + 40);
  ctx.lineTo(-half + 20, -s.belt + 44);
  ctx.closePath();
  ctx.fill();
  // Rocker panel along the sill.
  ctx.fillStyle = 'rgba(10,10,12,0.4)';
  ctx.fillRect(-half, -sill - 9, s.length, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(-half, -sill - 10, s.length, 1.2);
  ctx.restore();
  // Shoulder highlight, the brightest line of the car.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  roundRect(ctx, -half + 14, bodyTop + 1.5, s.length - 34, 2.2, 1.1);
  ctx.fill();
  // Taxi or minibus stripe, or a checker band.
  if (spec.checker) {
    const y = -s.belt + 22;
    for (let x = -half + 30, i = 0; x < half - 30; x += 8, i++) {
      for (let r = 0; r < 2; r++) {
        ctx.fillStyle = (i + r) % 2 === 0 ? '#1a1a1a' : '#f4f4f0';
        ctx.fillRect(x, y + r * 8, 8, 8);
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(-half + 30, y, half * 2 - 60, 1.5);
  } else if (spec.trim !== undefined) {
    ctx.fillStyle = vGradient(ctx, -s.belt + 18, -s.belt + 32, [
      [0, css(spec.trim, 0.22)],
      [0.5, css(spec.trim, 0)],
      [1, css(spec.trim, -0.22)],
    ]);
    ctx.fillRect(-half + 8, -s.belt + 18, s.length - 16, 14);
  }
  // Wheel arches: a body-colored flare, then the dark well with the tyre's tread peeking out of it.
  s.wheels.forEach((wx) => {
    const wr = s.wheel + 6;
    ctx.fillStyle = css(body, 0.04);
    ctx.beginPath();
    ctx.arc(wx, -s.wheel, wr + 4, Math.PI, 0);
    ctx.lineTo(wx + wr + 4, -sill + 2);
    ctx.lineTo(wx - wr - 4, -sill + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b0b0d';
    ctx.beginPath();
    ctx.arc(wx, -s.wheel, wr, Math.PI, 0);
    ctx.lineTo(wx + wr, -sill + 2);
    ctx.lineTo(wx - wr, -sill + 2);
    ctx.closePath();
    ctx.fill();
    // Lip: lit on the upper left, dark on the upper right.
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.beginPath();
    ctx.arc(wx, -s.wheel, wr + 3, Math.PI * 1.02, Math.PI * 1.55);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.arc(wx, -s.wheel, wr + 3, Math.PI * 1.55, Math.PI * 1.98);
    ctx.stroke();
    // The far side of the tyre, its tread seen above the near sidewall.
    ctx.fillStyle = '#18181a';
    ctx.beginPath();
    ctx.arc(wx, -s.wheel - 5, s.wheel + 1, Math.PI * 1.05, Math.PI * 1.95);
    ctx.arc(wx, -s.wheel, s.wheel + 1, Math.PI * 1.95, Math.PI * 1.05, true);
    ctx.closePath();
    ctx.fill();
  });
  // Door seams and handles.
  ctx.lineWidth = 1.5;
  [pillar - 2, s.frontBase - 4].forEach((x) => {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.moveTo(x, -s.belt);
    ctx.lineTo(x - 4, -sill - 6);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.moveTo(x + 1.5, -s.belt);
    ctx.lineTo(x - 2.5, -sill - 6);
    ctx.stroke();
  });
  [pillar - 28, s.frontBase - 30].forEach((x) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, x, -s.belt + 8, 17, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, -s.belt + 7, -s.belt + 11, [
      [0, '#f2f4f6'],
      [1, '#8b9096'],
    ]);
    roundRect(ctx, x + 0.5, -s.belt + 7, 16, 4, 2);
    ctx.fill();
  });
  // Bumpers: a lit upper face and a dark underside, with a chrome strip.
  const bumper = (x: number, w: number) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, x + 1, -sill - 11, w, 14, 5);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, -sill - 15, -sill, [
      [0, '#80858b'],
      [0.25, '#5a5e63'],
      [1, '#222427'],
    ]);
    roundRect(ctx, x, -sill - 15, w, 15, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x + 3, -sill - 14, w - 6, 1.4);
  };
  bumper(half - 22, 26);
  bumper(-half - 4, 26);
  // Headlight: a wrap-around lens with a reflector and a bright bulb.
  const hx = half - 20;
  const hy = -s.belt + 5;
  ctx.fillStyle = 'rgba(20,20,22,0.55)';
  roundRect(ctx, hx - 1, hy - 1, 22, 17, 6);
  ctx.fill();
  ctx.fillStyle = radial(ctx, hx + 15, hy + 7, 1, 14, [
    [0, '#ffffff'],
    [0.5, '#fff3c6'],
    [1, '#c9b878'],
  ]);
  roundRect(ctx, hx, hy, 20, 15, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(hx + 3, hy + 2, 8, 2);
  ctx.fillStyle = radial(ctx, hx + 21, hy + 8, 0, 26, [
    [0, 'rgba(255,245,200,0.45)'],
    [1, 'rgba(255,245,200,0)'],
  ]);
  ctx.fillRect(hx + 2, hy - 18, 44, 44);
  // Taillight: red lens with a bright inner edge.
  ctx.fillStyle = vGradient(ctx, -s.belt + 4, -s.belt + 26, [
    [0, '#ff7a68'],
    [0.6, '#c2271f'],
    [1, '#7d140f'],
  ]);
  roundRect(ctx, -half + 1, -s.belt + 4, 10, 21, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-half + 3, -s.belt + 6, 2, 8);
  // Side mirror on the near side, in front of the door.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, s.frontBase - 15, -s.belt - 10, 17, 12, 5);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -s.belt - 13, -s.belt - 1, [
    [0, css(body, 0.3)],
    [1, css(body, -0.3)],
  ]);
  roundRect(ctx, s.frontBase - 16, -s.belt - 13, 17, 12, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(s.frontBase - 12, -s.belt - 12, 9, 1.4);

  if (spec.taxi) {
    // Roof sign: a lit box standing on the roof, with its top, side and the lettered front.
    const bx = (s.roofBack + s.roofFront) / 2 - 24;
    const by = -s.height - deck * 0.5;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.moveTo(bx + 3, by + 2);
    ctx.lineTo(bx + 54, by + 2);
    ctx.lineTo(bx + 62, by - 6);
    ctx.lineTo(bx + 12, by - 6);
    ctx.closePath();
    ctx.fill();
    // Top face.
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.moveTo(bx, by - 16);
    ctx.lineTo(bx + 48, by - 16);
    ctx.lineTo(bx + 56, by - 24);
    ctx.lineTo(bx + 8, by - 24);
    ctx.closePath();
    ctx.fill();
    // Right side face.
    ctx.fillStyle = spec.trim !== undefined ? css(spec.trim, -0.3) : '#b99a2c';
    ctx.beginPath();
    ctx.moveTo(bx + 48, by - 16);
    ctx.lineTo(bx + 56, by - 24);
    ctx.lineTo(bx + 56, by - 8);
    ctx.lineTo(bx + 48, by);
    ctx.closePath();
    ctx.fill();
    // Front face with the word.
    ctx.fillStyle = vGradient(ctx, by - 16, by, [
      [0, '#fffbe8'],
      [1, spec.trim !== undefined ? css(spec.trim) : '#f2d24a'],
    ]);
    roundRect(ctx, bx, by - 16, 48, 16, 3);
    ctx.fill();
    ctx.font = '700 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1a1a1a';
    ctx.save();
    ctx.translate(bx + 24, by - 7.5);
    if (mirrored) ctx.scale(-1, 1);
    ctx.fillText('TAXI', 0, 0);
    ctx.restore();
  }
}

function paintTukTuk(ctx: Ctx, body: number, canopy: number): void {
  ctx.translate(PAD + 130, 192);
  shadowUnder(ctx, 140);
  const metal = (x0: number, x1: number) =>
    hGradient(ctx, x0, x1, [
      [0, '#3a3c40'],
      [0.5, '#9aa0a6'],
      [1, '#2e3034'],
    ]);
  // Canopy posts.
  ctx.fillStyle = metal(-4, 4);
  [-112, -10, 60].forEach((x) => ctx.fillRect(x - 3, -140, 6, 100));
  // Passenger in the back and the driver in front.
  const person = (x: number, shirt: string) => {
    ctx.fillStyle = shirt;
    roundRect(ctx, x - 16, -100, 32, 42, 10);
    ctx.fill();
    ctx.fillStyle = '#c8956c';
    ctx.beginPath();
    ctx.arc(x, -112, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1e16';
    ctx.beginPath();
    ctx.arc(x, -116, 13, Math.PI, 0);
    ctx.fill();
  };
  person(-62, '#d9a441');
  person(28, '#3a6ea5');
  // Rear compartment with the bench.
  ctx.fillStyle = vGradient(ctx, -78, -16, [
    [0, css(body, 0.2)],
    [1, css(body, -0.35)],
  ]);
  ctx.beginPath();
  ctx.moveTo(-126, -16);
  ctx.lineTo(-126, -66);
  ctx.quadraticCurveTo(-122, -80, -106, -80);
  ctx.lineTo(-24, -80);
  ctx.lineTo(-10, -42);
  ctx.lineTo(40, -42);
  ctx.lineTo(40, -16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(-118, -74, 90, 3);
  // Front cowl with the headlight.
  ctx.fillStyle = vGradient(ctx, -96, -16, [
    [0, css(body, 0.25)],
    [1, css(body, -0.35)],
  ]);
  ctx.beginPath();
  ctx.moveTo(40, -16);
  ctx.lineTo(40, -60);
  ctx.quadraticCurveTo(78, -98, 112, -84);
  ctx.lineTo(118, -30);
  ctx.quadraticCurveTo(116, -16, 100, -16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = radial(ctx, 112, -66, 1, 10, [
    [0, '#ffffff'],
    [1, '#f3d98a'],
  ]);
  ellipse(ctx, 112, -66, 7, 9);
  ctx.fill();
  // Handlebar.
  ctx.strokeStyle = '#26282b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(62, -76);
  ctx.lineTo(48, -96);
  ctx.stroke();
  // Wheel wells.
  [-72, 92].forEach((x) => {
    ctx.fillStyle = '#121214';
    ctx.beginPath();
    ctx.arc(x, -18, 24, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  });
  // The canopy's top, seen from above: a quilted panel sweeping up behind its front edge.
  ctx.fillStyle = vGradient(ctx, -184, -158, [
    [0, css(canopy, 0.05)],
    [0.5, css(canopy, 0.4)],
    [1, css(canopy, 0.18)],
  ]);
  ctx.beginPath();
  ctx.moveTo(-126, -158);
  ctx.quadraticCurveTo(-122, -184, -98, -185);
  ctx.lineTo(46, -185);
  ctx.quadraticCurveTo(70, -182, 76, -158);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1.2;
  for (let x = -100; x < 60; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, -185);
    ctx.lineTo(x - 6, -158);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(-90, -158);
  ctx.lineTo(-62, -184);
  ctx.lineTo(-40, -184);
  ctx.lineTo(-68, -158);
  ctx.closePath();
  ctx.fill();
  // The canopy roof with a fringe.
  ctx.fillStyle = vGradient(ctx, -158, -136, [
    [0, css(canopy, 0.25)],
    [1, css(canopy, -0.25)],
  ]);
  ctx.beginPath();
  ctx.moveTo(-128, -136);
  ctx.quadraticCurveTo(-126, -158, -100, -160);
  ctx.lineTo(56, -160);
  ctx.quadraticCurveTo(80, -156, 78, -136);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = css(canopy, -0.3);
  for (let x = -124; x < 76; x += 10) {
    ctx.beginPath();
    ctx.arc(x + 5, -136, 5, 0, Math.PI);
    ctx.fill();
  }
}

function paintScooter(ctx: Ctx, body: number): void {
  ctx.translate(PAD + 85, 168);
  shadowUnder(ctx, 90);
  // Rider: legs, jacket, helmet.
  ctx.fillStyle = '#2e3a4a';
  roundRect(ctx, -26, -72, 50, 18, 8);
  ctx.fill();
  ctx.fillRect(10, -66, 14, 44);
  ctx.fillStyle = '#5a3a2a';
  roundRect(ctx, 8, -26, 26, 9, 4);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -128, -66, [
    [0, '#8a4a3a'],
    [1, '#5e2e22'],
  ]);
  roundRect(ctx, -28, -128, 40, 64, 14);
  ctx.fill();
  ctx.fillStyle = '#5e2e22';
  ctx.beginPath();
  ctx.moveTo(0, -116);
  ctx.lineTo(34, -98);
  ctx.lineTo(30, -90);
  ctx.lineTo(-4, -104);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8956c';
  ctx.beginPath();
  ctx.arc(-6, -138, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = radial(ctx, -10, -150, 2, 18, [
    [0, '#ffffff'],
    [0.4, css(body, 0.1)],
    [1, css(body, -0.4)],
  ]);
  ctx.beginPath();
  ctx.arc(-6, -142, 16, Math.PI * 1.05, Math.PI * 2.05);
  ctx.closePath();
  ctx.fill();
  // Body: the rounded rear cowl, the floorboard and the leg shield.
  ctx.fillStyle = vGradient(ctx, -70, -14, [
    [0, css(body, 0.35)],
    [1, css(body, -0.3)],
  ]);
  ctx.beginPath();
  ctx.moveTo(-80, -22);
  ctx.quadraticCurveTo(-84, -66, -40, -70);
  ctx.lineTo(-6, -66);
  ctx.quadraticCurveTo(4, -40, 2, -22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a3a3a';
  roundRect(ctx, -2, -24, 44, 8, 3);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -100, -16, [
    [0, css(body, 0.3)],
    [1, css(body, -0.25)],
  ]);
  ctx.beginPath();
  ctx.moveTo(36, -20);
  ctx.quadraticCurveTo(48, -70, 40, -100);
  ctx.lineTo(52, -102);
  ctx.quadraticCurveTo(62, -64, 58, -22);
  ctx.closePath();
  ctx.fill();
  // Handlebar and headlight.
  ctx.strokeStyle = '#2b2b2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(44, -104);
  ctx.lineTo(28, -100);
  ctx.stroke();
  ctx.fillStyle = radial(ctx, 54, -102, 1, 8, [
    [0, '#ffffff'],
    [1, '#f3d98a'],
  ]);
  ellipse(ctx, 54, -102, 6, 7);
  ctx.fill();
  // Front mudguard over the wheel.
  ctx.fillStyle = css(body, -0.05);
  ctx.beginPath();
  ctx.arc(54, -16, 20, Math.PI * 1.05, Math.PI * 1.95);
  ctx.lineTo(70, -14);
  ctx.lineTo(38, -14);
  ctx.closePath();
  ctx.fill();
}

// --- Front view ------------------------------------------------------------------------------

// Cars parked in the lot face the viewer, seen from a little above: the bonnet's top, the raked
// windscreen and the roof show over the front. Width, height and window line per shape.
const FRONTS: Record<'sedan' | 'hatch' | 'van' | 'minibus' | 'bug' | 'kei', { width: number; height: number; belt: number; roof: number }> = {
  sedan: { width: 176, height: 124, belt: 66, roof: 0.62 },
  hatch: { width: 166, height: 128, belt: 66, roof: 0.66 },
  van: { width: 186, height: 156, belt: 78, roof: 0.84 },
  minibus: { width: 196, height: 168, belt: 82, roof: 0.88 },
  bug: { width: 156, height: 120, belt: 58, roof: 0.56 },
  kei: { width: 150, height: 136, belt: 64, roof: 0.82 },
};
const FRONT_PAD = 16;
// The bonnet's top seen from above adds this much height over the old straight-on view.
const HOOD_EXTRA = 24;

export interface FrontArt {
  key: string;
  width: number;
  height: number;
}

// Shapes that come as front views (private cars; tuk-tuks and scooters do not park in the lot).
export function hasFrontView(shape: VehicleShape): shape is keyof typeof FRONTS {
  return shape in FRONTS;
}

// Texture origin: the ground under the middle of the car (width / 2, height - FRONT_PAD / 2).
export function vehicleFrontArt(scene: Phaser.Scene, shape: keyof typeof FRONTS, body: number): FrontArt {
  const f = FRONTS[shape];
  const width = f.width + FRONT_PAD * 2;
  const height = f.height + FRONT_PAD + 8 + HOOD_EXTRA;
  const key = `vehicle-front3d-${shape}-${body.toString(16)}`;
  paintTexture(scene, key, width, height, (ctx) => paintFront(ctx, shape, f, body, width, height));
  return { key, width, height };
}

function paintFront(ctx: Ctx, shape: string, f: { width: number; height: number; belt: number; roof: number }, body: number, width: number, height: number): void {
  ctx.translate(width / 2, height - FRONT_PAD / 2);
  const half = f.width / 2;
  const sill = 12;
  const roofTop = -(f.height + HOOD_EXTRA);
  const hoodFront = -(f.belt - 8) - 0; // where the bonnet ends and the front face begins
  const cowl = hoodFront - 30; // where the bonnet meets the windscreen
  const roofEdge = roofTop + 13; // the roof's front edge: windscreen top
  const roofHalf = half * f.roof * 0.94;
  const cowlHalf = half - 14;
  shadowUnder(ctx, half + 12, false, 34);

  // Tyres peek out under the front corners, with a lit sidewall edge.
  [-1, 1].forEach((side) => {
    const x = side * (half - 21);
    ctx.fillStyle = hGradient(ctx, x - 15, x + 15, [
      [0, '#303033'],
      [0.4, '#1d1d20'],
      [1, '#0a0a0b'],
    ]);
    roundRect(ctx, x - 15, -34, 30, 34, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(x - 12, -32, 2.5, 28);
    // Tread blocks along the bottom.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    for (let t = x - 12; t < x + 12; t += 5) ctx.fillRect(t, -6, 2.5, 6);
  });

  // Cabin shell: the pillars and roof, a trapezoid narrowing toward the roof.
  const shell = () => {
    ctx.beginPath();
    ctx.moveTo(-cowlHalf - 2, cowl + 2);
    ctx.quadraticCurveTo(-roofHalf - 6, roofTop + 8, -roofHalf + 12, roofTop);
    ctx.lineTo(roofHalf - 12, roofTop);
    ctx.quadraticCurveTo(roofHalf + 6, roofTop + 8, cowlHalf + 2, cowl + 2);
    ctx.closePath();
  };
  ctx.fillStyle = hGradient(ctx, -cowlHalf, cowlHalf, [
    [0, css(body, 0.05)],
    [0.5, css(body, -0.12)],
    [1, css(body, -0.34)],
  ]);
  shell();
  ctx.fill();
  // Roof surface: a lit strip across the top, bright where it curves toward the sky.
  ctx.fillStyle = vGradient(ctx, roofTop, roofEdge, [
    [0, css(body, 0.22)],
    [0.45, css(body, 0.42)],
    [1, css(body, 0.1)],
  ]);
  ctx.beginPath();
  ctx.moveTo(-roofHalf + 8, roofTop - 1);
  ctx.lineTo(roofHalf - 8, roofTop - 1);
  ctx.lineTo(roofHalf + 2, roofEdge);
  ctx.lineTo(-roofHalf - 2, roofEdge);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(-roofHalf + 14, roofTop + 1.5, roofHalf * 2 - 28, 1.6);

  // Windscreen: raked glass between the roof's edge and the cowl, with a dark frame.
  const inset = 6;
  const wsTop = roofEdge + 1;
  const wsBottom = cowl + 1;
  const ws = () => {
    ctx.beginPath();
    ctx.moveTo(-roofHalf + inset + 2, wsTop);
    ctx.lineTo(roofHalf - inset - 2, wsTop);
    ctx.lineTo(cowlHalf - inset - 3, wsBottom);
    ctx.lineTo(-cowlHalf + inset + 3, wsBottom);
    ctx.closePath();
  };
  ctx.fillStyle = vGradient(ctx, wsTop, wsBottom, [
    [0, '#c2d8e6'],
    [0.4, '#6a8ca6'],
    [1, '#26384a'],
  ]);
  ws();
  ctx.fill();
  ctx.save();
  ws();
  ctx.clip();
  // Seats and the driver behind the glass, the dashboard along the base.
  ctx.fillStyle = 'rgba(22,26,34,0.55)';
  ellipse(ctx, -roofHalf * 0.42, wsBottom - 18, 10, 12);
  ctx.fill();
  roundRect(ctx, -roofHalf * 0.42 - 15, wsBottom - 11, 30, 14, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(22,26,34,0.28)';
  roundRect(ctx, roofHalf * 0.22, wsBottom - 24, 24, 24, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(14,16,22,0.6)';
  ctx.fillRect(-cowlHalf, wsBottom - 6, cowlHalf * 2, 8);
  // Sky reflection.
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(-roofHalf + 4, wsTop);
  ctx.lineTo(-roofHalf + 44, wsTop);
  ctx.lineTo(-roofHalf + 12, wsBottom);
  ctx.lineTo(-roofHalf - 26, wsBottom);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(-roofHalf + 56, wsTop);
  ctx.lineTo(-roofHalf + 72, wsTop);
  ctx.lineTo(-roofHalf + 40, wsBottom);
  ctx.lineTo(-roofHalf + 24, wsBottom);
  ctx.closePath();
  ctx.fill();
  // Wipers.
  ctx.strokeStyle = 'rgba(10,10,10,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-cowlHalf * 0.5, wsBottom - 2);
  ctx.lineTo(-roofHalf * 0.05, wsTop + (wsBottom - wsTop) * 0.45);
  ctx.moveTo(-cowlHalf * 0.05, wsBottom - 2);
  ctx.lineTo(roofHalf * 0.45, wsTop + (wsBottom - wsTop) * 0.5);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(8,10,12,0.65)';
  ctx.lineWidth = 1.6;
  ws();
  ctx.stroke();

  // Mirrors on short stalks at the foot of the pillars.
  [-1, 1].forEach((side) => {
    const x = side * (half - 1);
    ctx.fillStyle = vGradient(ctx, cowl - 6, cowl + 8, [
      [0, css(body, 0.3)],
      [1, css(body, -0.3)],
    ]);
    roundRect(ctx, x - 9, cowl - 7, 18, 14, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(x - 6, cowl - 6, 12, 1.4);
  });

  // Bonnet: a trapezoid, far edge narrower, lit across the middle and shaded at the near lip.
  const hood = () => {
    ctx.beginPath();
    ctx.moveTo(-cowlHalf, cowl);
    ctx.lineTo(cowlHalf, cowl);
    ctx.quadraticCurveTo(half + 1, hoodFront - 8, half, hoodFront + 2);
    ctx.lineTo(-half, hoodFront + 2);
    ctx.quadraticCurveTo(-half - 1, hoodFront - 8, -cowlHalf, cowl);
    ctx.closePath();
  };
  ctx.fillStyle = vGradient(ctx, cowl, hoodFront, [
    [0, css(body, -0.1)],
    [0.25, css(body, 0.34)],
    [0.7, css(body, 0.14)],
    [1, css(body, -0.12)],
  ]);
  hood();
  ctx.fill();
  ctx.save();
  hood();
  ctx.clip();
  ctx.fillStyle = hGradient(ctx, -half, half, [
    [0, 'rgba(255,255,255,0.2)'],
    [0.5, 'rgba(255,255,255,0)'],
    [1, 'rgba(0,0,0,0.26)'],
  ]);
  ctx.fillRect(-half, cowl, half * 2, hoodFront - cowl + 4);
  // Sky reflected in the paint.
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.moveTo(-half * 0.7, cowl);
  ctx.lineTo(-half * 0.35, cowl);
  ctx.lineTo(-half * 0.6, hoodFront);
  ctx.lineTo(-half * 0.95, hoodFront);
  ctx.closePath();
  ctx.fill();
  // Two creases running back to the cowl, and the washer jets.
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 1.6;
  [-1, 1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(side * cowlHalf * 0.42, cowl + 2);
    ctx.lineTo(side * half * 0.38, hoodFront);
    ctx.stroke();
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  [-1, 1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(side * cowlHalf * 0.42 + 2, cowl + 2);
    ctx.lineTo(side * half * 0.38 + 2, hoodFront);
    ctx.stroke();
  });
  ctx.restore();
  // The bonnet's lip: a lit edge and the shadow it casts on the face below.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  roundRect(ctx, -half + 10, hoodFront - 1, f.width - 20, 2.4, 1.2);
  ctx.fill();

  // Front face: bumper-to-bonnet fascia, lit at the top, dark under the lip.
  const faceBottom = -sill;
  ctx.fillStyle = vGradient(ctx, hoodFront, faceBottom, [
    [0, css(body, -0.35)],
    [0.1, css(body, 0.16)],
    [0.5, css(body, -0.08)],
    [1, css(body, -0.38)],
  ]);
  roundRect(ctx, -half, hoodFront, f.width, faceBottom - hoodFront, [3, 3, 12, 12]);
  ctx.fill();
  ctx.save();
  roundRect(ctx, -half, hoodFront, f.width, faceBottom - hoodFront, [3, 3, 12, 12]);
  ctx.clip();
  ctx.fillStyle = hGradient(ctx, -half, half, [
    [0, 'rgba(255,255,255,0.16)'],
    [0.5, 'rgba(255,255,255,0)'],
    [1, 'rgba(0,0,0,0.28)'],
  ]);
  ctx.fillRect(-half, hoodFront, f.width, faceBottom - hoodFront);
  ctx.restore();

  // Headlights: a dark housing, a lens with a reflector, and a daytime-light strip.
  const lightY = hoodFront + 13;
  [-1, 1].forEach((side) => {
    const x = side * (half - 27);
    ctx.fillStyle = 'rgba(10,10,12,0.6)';
    ellipse(ctx, x, lightY + 1, 19, 12.5);
    ctx.fill();
    const round = shape === 'bug';
    ctx.fillStyle = radial(ctx, x - side * 3, lightY - 3, 1, 17, [
      [0, '#ffffff'],
      [0.55, '#fff1c2'],
      [1, '#bcab72'],
    ]);
    ellipse(ctx, x, lightY, round ? 14 : 16, round ? 14 : 9.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,120,120,0.8)';
    ctx.lineWidth = 1.2;
    ellipse(ctx, x, lightY, round ? 8 : 9, round ? 8 : 5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ellipse(ctx, x - side * 5, lightY - 4, 5, 2);
    ctx.fill();
    ctx.fillStyle = radial(ctx, x, lightY, 0, 30, [
      [0, 'rgba(255,244,200,0.3)'],
      [1, 'rgba(255,244,200,0)'],
    ]);
    ctx.fillRect(x - 30, lightY - 30, 60, 60);
  });
  // Grille (the beetle has none, only small vents): a recessed dark box with a chrome frame and slats.
  if (shape === 'bug') {
    ctx.fillStyle = 'rgba(25,25,28,0.55)';
    [-1, 1].forEach((side) => {
      roundRect(ctx, side * 16 - 8, hoodFront + 22, 16, 6, 3);
      ctx.fill();
    });
  } else {
    const gw = f.width * 0.4;
    const gy = lightY - 8;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    roundRect(ctx, -gw / 2 - 1, gy - 1, gw + 2, 24, 7);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, gy, gy + 21, [
      [0, '#0d0e10'],
      [1, '#2a2c30'],
    ]);
    roundRect(ctx, -gw / 2, gy, gw, 21, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(210,214,218,0.75)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, -gw / 2, gy, gw, 21, 6);
    ctx.stroke();
    for (let y = gy + 4; y < gy + 19; y += 4.5) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(-gw / 2 + 5, y, gw - 10, 1.3);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-gw / 2 + 5, y + 1.3, gw - 10, 1.2);
    }
    // Badge.
    ctx.fillStyle = radial(ctx, -1, gy - 1, 0, 6, [
      [0, '#ffffff'],
      [1, '#8d939a'],
    ]);
    ellipse(ctx, 0, gy + 1, 5, 3.5);
    ctx.fill();
  }
  // Bumper: a plastic lip with a lit top, an air intake and the number plate.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -half + 4, -sill - 15, f.width - 8, 19, 8);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -sill - 18, -sill + 2, [
    [0, '#8b9096'],
    [0.2, '#5d6166'],
    [1, '#222427'],
  ]);
  roundRect(ctx, -half + 3, -sill - 18, f.width - 6, 20, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-half + 12, -sill - 17, f.width - 24, 1.4);
  ctx.fillStyle = 'rgba(8,8,10,0.55)';
  [-1, 1].forEach((side) => {
    roundRect(ctx, side * (half - 36) - 14, -sill - 13, 28, 8, 3);
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -23, -sill - 12, 48, 14, 3);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -sill - 14, -sill - 1, [
    [0, '#fbf9f0'],
    [1, '#d9d6c8'],
  ]);
  roundRect(ctx, -24, -sill - 14, 48, 13, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(30,30,40,0.75)';
  for (let i = 0; i < 5; i++) ctx.fillRect(-18 + i * 8, -sill - 10, 5, 5);
}

// --- City bus ----------------------------------------------------------------------------

const BUS = { length: 480, height: 200, wheel: 29, wheels: [-165, 70] as [number, number] };
// The bus's width seen from above, as a screen height (its roof is swept up by this much).
const BUS_DECK = 40;
// Door centers from the middle of the bus, facing right (mirrored for buses facing left).
export const BUS_DOORS = { front: 150, rear: -95 } as const;

// A long city bus in the city's colors, seen from the side and above like the cars.
export function busArt(scene: Phaser.Scene, body: number, left: boolean): VehicleArt {
  const key = `vehicle-bus3d-${body.toString(16)}${left ? '-l' : ''}`;
  const width = BUS.length + PAD * 2;
  const height = BUS.height + 40 + BUS_DECK + 16;
  paintTexture(scene, key, width, height, (ctx) => {
    if (left) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    paintBus(ctx, body, left, height);
  });
  const wheels = left ? BUS.wheels.map((x) => -x) : BUS.wheels;
  return { key, width, height, wheelKey: wheelTexture(scene, BUS.wheel), wheelRadius: BUS.wheel, wheels };
}

// A roof-mounted box: top face, front face and a shaded end.
function roofBox(ctx: Ctx, x: number, baseY: number, w: number, h: number, depth: number, color: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x + 3, baseY - 1, w, 5);
  ctx.fillStyle = vGradient(ctx, baseY - h - depth, baseY - h, [
    [0, css(color, 0.55)],
    [1, css(color, 0.3)],
  ]);
  roundRect(ctx, x, baseY - h - depth, w, depth + 2, 4);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, baseY - h, baseY, [
    [0, css(color, 0.12)],
    [1, css(color, -0.28)],
  ]);
  roundRect(ctx, x, baseY - h, w, h, [0, 0, 4, 4]);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(x + 3, baseY - h - 1, w - 6, 1.3);
  // Louvres on the front face.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let lx = x + 8; lx < x + w - 6; lx += 7) ctx.fillRect(lx, baseY - h + 3, 3, h - 6);
}

function paintBus(ctx: Ctx, body: number, mirrored: boolean, height: number): void {
  const half = BUS.length / 2;
  const top = -BUS.height;
  ctx.translate(PAD + half, height - 6);
  shadowUnder(ctx, half + 20, mirrored, BUS_DECK);
  const D = BUS_DECK;

  // --- The roof, seen from above: the near edge swept up by the bus's width.
  const roofNear = () => {
    ctx.moveTo(-half, top + 24);
    ctx.quadraticCurveTo(-half, top, -half + 24, top);
    ctx.lineTo(half - 32, top);
    ctx.quadraticCurveTo(half, top, half, top + 32);
  };
  const roofShape = () => {
    ctx.beginPath();
    roofNear();
    ctx.lineTo(half - 24, top + 26 - D);
    ctx.quadraticCurveTo(half - 22, top - D, half - 44, top - D);
    ctx.lineTo(-half + 40, top - D);
    ctx.quadraticCurveTo(-half + 20, top - D, -half + 16, top + 20 - D);
    ctx.closePath();
  };
  ctx.fillStyle = vGradient(ctx, top - D, top, [
    [0, css(body, 0.05)],
    [0.3, css(body, 0.5)],
    [0.75, css(body, 0.34)],
    [1, css(body, 0.05)],
  ]);
  roofShape();
  ctx.fill();
  ctx.save();
  roofShape();
  ctx.clip();
  ctx.fillStyle = lightAcross(ctx, -half, half, mirrored, 1);
  ctx.fillRect(-half, top - D, BUS.length, D + 4);
  // Roof ribs and the white sheen of the sun.
  ctx.fillStyle = 'rgba(0,0,0,0.1)';
  for (let x = -half + 60; x < half - 40; x += 70) ctx.fillRect(x, top - D, 2, D);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(-half + 30, top);
  ctx.lineTo(-half + 90, top - D);
  ctx.lineTo(-half + 140, top - D);
  ctx.lineTo(-half + 80, top);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = css(body, -0.5);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-half + 16, top + 20 - D);
  ctx.quadraticCurveTo(-half + 20, top - D, -half + 40, top - D);
  ctx.lineTo(half - 44, top - D);
  ctx.quadraticCurveTo(half - 22, top - D, half - 24, top + 26 - D);
  ctx.stroke();
  // Air-conditioning units and a roof hatch.
  roofBox(ctx, -150, top - D * 0.28, 170, 11, 15, 0xdfe3e7);
  roofBox(ctx, 52, top - D * 0.3, 62, 8, 11, 0xdfe3e7);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, -176 + 140, top - D * 0.78, 34, 12, 4);
  ctx.fill();

  // --- The near side.
  // Body: a curved panel, lit along the roof edge and dark toward the skirt.
  const bodyPath = () => roundRect(ctx, -half, top, BUS.length, BUS.height - 14, [22, 30, 14, 14]);
  ctx.fillStyle = vGradient(ctx, top, -14, [
    [0, css(body, 0.42)],
    [0.06, css(body, 0.28)],
    [0.3, css(body, 0.08)],
    [0.6, css(body, -0.04)],
    [1, css(body, -0.34)],
  ]);
  bodyPath();
  ctx.fill();
  ctx.save();
  bodyPath();
  ctx.clip();
  ctx.fillStyle = lightAcross(ctx, -half, half, mirrored, 1);
  ctx.fillRect(-half, top, BUS.length, BUS.height);
  ctx.restore();
  // Roof edge: a lit rail.
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  roundRect(ctx, -half + 14, top + 1, BUS.length - 40, 2.5, 1.2);
  ctx.fill();
  // A light band under the windows, and a dark skirt along the bottom with panel seams.
  ctx.fillStyle = vGradient(ctx, -94, -82, [
    [0, 'rgba(255,255,255,0.9)'],
    [1, 'rgba(225,230,235,0.8)'],
  ]);
  ctx.fillRect(-half + 4, -94, BUS.length - 8, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-half + 4, -84, BUS.length - 8, 1.5);
  ctx.fillStyle = vGradient(ctx, -48, -14, [
    [0, css(body, -0.3)],
    [1, css(body, -0.6)],
  ]);
  roundRect(ctx, -half, -48, BUS.length, 34, [0, 0, 14, 14]);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(-half + 4, -47, BUS.length - 8, 1.5);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  for (let x = -half + 40; x < half - 20; x += 90) ctx.fillRect(x, -46, 1.5, 30);

  // Window strip: one dark band with the glass panes between pillars, each with a rubber seal.
  const glass = (x0: number, x1: number, y0: number, y1: number) => {
    ctx.fillStyle = 'rgba(5,8,10,0.75)';
    roundRect(ctx, x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4, 8);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, y0, y1, [
      [0, '#a9c1d2'],
      [0.35, '#587792'],
      [1, '#2a3d50'],
    ]);
    roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(14,18,26,0.35)';
    ctx.fillRect(x0, y1 - 8, x1 - x0, 8);
  };
  const doors = [BUS_DOORS.rear, BUS_DOORS.front];
  const windowTop = top + 26;
  const windowBottom = -104;
  const windows: [number, number][] = [
    [-half + 14, -139],
    [-51, 1],
    [7, 59],
    [65, 106],
  ];
  windows.forEach(([x, x1], i) => {
    glass(x, x1, windowTop, windowBottom);
    // A head and shoulders behind some windows, a grab pole in others.
    if (i !== 2) {
      ctx.fillStyle = 'rgba(22,26,34,0.55)';
      ctx.beginPath();
      ctx.arc(x + 30, windowBottom - 30, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + 16, windowBottom - 20, 28, 20);
    } else {
      ctx.fillStyle = 'rgba(215,220,225,0.8)';
      ctx.fillRect(x + 24, windowTop + 4, 3.5, windowBottom - windowTop - 8);
    }
  });
  // Windscreen side pane at the front, raked.
  ctx.fillStyle = 'rgba(5,8,10,0.75)';
  ctx.beginPath();
  ctx.moveTo(half - 52, top + 30);
  ctx.lineTo(half - 6, top + 20);
  ctx.lineTo(half, -72);
  ctx.lineTo(half - 52, -72);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, top + 8, -70, [
    [0, '#b8cedd'],
    [0.5, '#5a7b95'],
    [1, '#2b4054'],
  ]);
  ctx.beginPath();
  ctx.moveTo(half - 48, top + 32);
  ctx.lineTo(half - 9, top + 23);
  ctx.lineTo(half - 4, -76);
  ctx.lineTo(half - 48, -76);
  ctx.closePath();
  ctx.fill();
  // The driver.
  ctx.fillStyle = 'rgba(22,26,34,0.6)';
  ctx.beginPath();
  ctx.arc(half - 26, -122, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(half - 38, -112, 24, 30);
  // Doors: two glass leaves in a dark frame with rubber edges and a handrail.
  doors.forEach((d) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, d - 35, top + 24, 72, BUS.height - 40, 6);
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, top + 22, -22, [
      [0, '#3a4048'],
      [1, '#1b1f24'],
    ]);
    roundRect(ctx, d - 36, top + 22, 72, BUS.height - 40, 6);
    ctx.fill();
    glass(d - 31, d - 2, top + 28, -26);
    glass(d + 2, d + 31, top + 28, -26);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(d - 26, top + 34, 5, 60);
    ctx.fillRect(d + 7, top + 34, 5, 60);
    // Rubber seal where the leaves meet, and a step.
    ctx.fillStyle = '#0c0e10';
    ctx.fillRect(d - 1, top + 28, 2, -26 - top - 28);
    ctx.fillStyle = vGradient(ctx, -24, -14, [
      [0, '#8a9096'],
      [1, '#3e4348'],
    ]);
    ctx.fillRect(d - 32, -24, 64, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(d - 32, -24, 64, 1.3);
  });
  // Sky reflection across the windows.
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.moveTo(-half + 40, windowBottom);
  ctx.lineTo(-half + 110, windowTop);
  ctx.lineTo(-half + 150, windowTop);
  ctx.lineTo(-half + 80, windowBottom);
  ctx.closePath();
  ctx.fill();
  // Route number board over the windscreen (unmirrored so it reads): a dark LED panel in a frame.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, half - 97, top + 7, 84, 21, 4);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, top + 4, top + 26, [
    [0, '#2b2f34'],
    [1, '#111316'],
  ]);
  roundRect(ctx, half - 98, top + 5, 84, 20, 4);
  ctx.fill();
  ctx.save();
  ctx.translate(half - 56, top + 16);
  if (mirrored) ctx.scale(-1, 1);
  ctx.fillStyle = '#ffb627';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('42', 0, 1);
  ctx.restore();
  // Head and tail lights, and the big mirror arm at the front.
  ctx.fillStyle = 'rgba(20,20,22,0.55)';
  roundRect(ctx, half - 16, -52, 14, 22, 5);
  ctx.fill();
  ctx.fillStyle = radial(ctx, half - 9, -41, 1, 13, [
    [0, '#ffffff'],
    [1, '#e9d58c'],
  ]);
  roundRect(ctx, half - 15, -51, 13, 20, 5);
  ctx.fill();
  ctx.fillStyle = radial(ctx, half + 2, -41, 0, 34, [
    [0, 'rgba(255,244,200,0.4)'],
    [1, 'rgba(255,244,200,0)'],
  ]);
  ctx.fillRect(half - 30, -75, 60, 66);
  ctx.fillStyle = vGradient(ctx, -80, -50, [
    [0, '#ff7a68'],
    [0.6, '#c2271f'],
    [1, '#7d140f'],
  ]);
  roundRect(ctx, -half + 1, -80, 8, 30, 3);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, top + 40, top + 90, [
    [0, '#41464c'],
    [1, '#15181b'],
  ]);
  roundRect(ctx, half - 5, top + 40, 9, 46, 3);
  ctx.fill();
  // Bumper corners.
  ctx.fillStyle = vGradient(ctx, -24, -10, [
    [0, '#5d6166'],
    [1, '#1c1e21'],
  ]);
  roundRect(ctx, half - 26, -24, 32, 14, 5);
  ctx.fill();
  roundRect(ctx, -half - 4, -24, 32, 14, 5);
  ctx.fill();
  // Wheel wells: a body-colored flare, the dark well and the tyre's tread above the sidewall.
  BUS.wheels.forEach((x) => {
    const wr = BUS.wheel + 6;
    ctx.fillStyle = css(body, -0.35);
    ctx.beginPath();
    ctx.arc(x, -BUS.wheel + 4, wr + 4, Math.PI, 0);
    ctx.lineTo(x + wr + 4, -10);
    ctx.lineTo(x - wr - 4, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b0b0d';
    ctx.beginPath();
    ctx.arc(x, -BUS.wheel + 4, wr, Math.PI, 0);
    ctx.lineTo(x + wr, -10);
    ctx.lineTo(x - wr, -10);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(x, -BUS.wheel + 4, wr + 3, Math.PI * 1.02, Math.PI * 1.55);
    ctx.stroke();
    ctx.fillStyle = '#18181a';
    ctx.beginPath();
    ctx.arc(x, -BUS.wheel - 5, BUS.wheel + 1, Math.PI * 1.05, Math.PI * 1.95);
    ctx.arc(x, -BUS.wheel, BUS.wheel + 1, Math.PI * 1.95, Math.PI * 1.05, true);
    ctx.closePath();
    ctx.fill();
  });
}

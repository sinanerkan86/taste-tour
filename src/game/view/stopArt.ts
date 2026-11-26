import Phaser from 'phaser';
import { type Ctx, css, ellipse, floorShadow, hGradient, paintTexture, radial, roundRect, seeded, vGradient } from './paint';
import type { StreetTheme } from './streetThemes';

// Art of the bus stop on the restaurant's pavement: the pole with the bus sign (always there)
// and the shelter with a bench and the next-bus board (once the stop is open). Everything is drawn
// as real objects seen from a little above: round posts with shading, a roof slab with thickness,
// a bench whose seat shows from above, glass with reflections and a board in a deep frame.

// The board's middle, from the shelter's origin, where the countdown is written.
export const BOARD = { x: 0, y: -196, width: 118, height: 38 } as const;

// Shaded aluminium, lit from the upper left, for round tubes.
const metal = (ctx: Ctx, x0: number, x1: number) =>
  hGradient(ctx, x0, x1, [
    [0, '#2f353b'],
    [0.2, '#8e969d'],
    [0.34, '#e4e8eb'],
    [0.6, '#7d858c'],
    [1, '#2a2f34'],
  ]);

// A round tube standing on the ground: shaded shaft, a ground plate and a cap.
function tube(ctx: Ctx, x: number, top: number, bottom: number, w: number): void {
  ctx.fillStyle = metal(ctx, x - w / 2, x + w / 2);
  ctx.fillRect(x - w / 2, top, w, bottom - top);
  // Ground plate with bolts.
  ctx.fillStyle = vGradient(ctx, bottom - 4, bottom + 2, [
    [0, '#aab1b8'],
    [1, '#4d545a'],
  ]);
  ctx.beginPath();
  ctx.ellipse(x, bottom, w * 1.15, w * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(x - w * 0.25, bottom - 1, w * 0.7, w * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
}

// A round bus sign (a lit rim with thickness, a white face with the bus on it).
function paintRoundSign(ctx: Ctx, cx: number, cy: number, r: number, color: number): void {
  // The disc's thickness, seen as a darker disc shifted right and down.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.arc(cx + 4, cy + 4, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = css(color, -0.45);
  ctx.beginPath();
  ctx.arc(cx + 2, cy + 2, r, 0, Math.PI * 2);
  ctx.fill();
  // The rim in the bus color, lit on the upper left.
  ctx.fillStyle = radial(ctx, cx, cy, r * 0.3, r, [
    [0, css(color, 0.2)],
    [0.7, css(color, 0)],
    [1, css(color, -0.3)],
  ], cx - r * 0.35, cy - r * 0.4);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, Math.PI * 0.95, Math.PI * 1.55);
  ctx.stroke();
  // White face, sunk slightly into the rim.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78 + 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, cy - r * 0.78, cy + r * 0.78, [
    [0, '#ffffff'],
    [1, '#dde1e4'],
  ]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
  ctx.fill();
  // A bus seen from the front.
  const k = r / 32;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  roundRect(ctx, cx - 14 * k + 1.5, cy - 18 * k + 1.5, 28 * k, 30 * k, 5 * k);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, cy - 18 * k, cy + 12 * k, [
    [0, '#3a424a'],
    [1, '#1f2328'],
  ]);
  roundRect(ctx, cx - 14 * k, cy - 18 * k, 28 * k, 30 * k, 5 * k);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, cy - 14 * k, cy - 2 * k, [
    [0, '#c3d9e8'],
    [1, '#6f95b1'],
  ]);
  roundRect(ctx, cx - 10 * k, cy - 14 * k, 20 * k, 12 * k, 2 * k);
  ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.fillRect(cx - 10 * k, cy + 4 * k, 5 * k, 4 * k);
  ctx.fillRect(cx + 5 * k, cy + 4 * k, 5 * k, 4 * k);
  ctx.fillStyle = '#15181b';
  ctx.fillRect(cx - 12 * k, cy + 12 * k, 6 * k, 6 * k);
  ctx.fillRect(cx + 6 * k, cy + 12 * k, 6 * k, 6 * k);
  // Gloss: a soft arc of light on the upper left of the face.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78 - 3, Math.PI * 1.02, Math.PI * 1.35);
  ctx.stroke();
}

// A pole with a round bus sign. Origin: the foot of the pole (40, 300).
export function busSignTexture(scene: Phaser.Scene, street: StreetTheme): string {
  return paintTexture(scene, `stop-sign3d-${street.bus.toString(16)}`, 80, 304, (ctx) => {
    ctx.translate(40, 300);
    floorShadow(ctx, 4, -2, 14, 5, 0.4);
    ctx.save();
    ctx.translate(22, 3);
    ctx.rotate(0.1);
    floorShadow(ctx, 0, 0, 34, 3.6, 0.2);
    ctx.restore();
    // The pole: a round tube with a lit streak and collars.
    tube(ctx, 0, -250, -3, 7);
    [-60, -246].forEach((y) => {
      ctx.fillStyle = metal(ctx, -5, 5);
      ctx.fillRect(-4.5, y, 9, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(-4, y, 8, 1.2);
    });
    // Clamps holding the sign.
    [-250, -276].forEach((y) => {
      ctx.fillStyle = metal(ctx, -6, 6);
      ctx.fillRect(-5, y, 10, 5);
    });
    paintRoundSign(ctx, 0, -266, 32, street.bus);
  });
}

// The shelter: a glass back wall, a roof with thickness, a slatted bench and the next-bus board.
// Origin: the middle of its front edge on the pavement (130, 300).
export function shelterTexture(scene: Phaser.Scene, street: StreetTheme): string {
  return paintTexture(scene, `stop-shelter3d-${street.bus.toString(16)}`, 260, 304, (ctx) => {
    ctx.translate(130, 300);
    const random = seeded(19);
    const bus = street.bus;
    // --- Ground: the shadow of the shelter, thrown to the lower right, and a concrete pad.
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.moveTo(-112, -44);
    ctx.lineTo(116, -44);
    ctx.lineTo(132, 6);
    ctx.lineTo(-96, 6);
    ctx.closePath();
    ctx.fill();
    floorShadow(ctx, 0, -14, 120, 18, 0.28);
    ctx.fillStyle = vGradient(ctx, -46, 2, [
      [0, 'rgba(210,205,195,0.55)'],
      [1, 'rgba(230,226,216,0.35)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(-108, -46);
    ctx.lineTo(108, -46);
    ctx.lineTo(112, 0);
    ctx.lineTo(-112, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(-112, -1, 224, 1.4);

    // --- Back wall: two glass panes in a dark aluminium frame on a low kick plate.
    const wallTop = -232;
    const wallBottom = -42;
    // Glass: a cool tint, darker at the top (under the roof) and lighter toward the floor, so you
    // see the pavement of the street behind it through it.
    ctx.fillStyle = vGradient(ctx, wallTop, wallBottom, [
      [0, 'rgba(120,160,185,0.55)'],
      [0.5, 'rgba(170,205,222,0.32)'],
      [1, 'rgba(195,222,235,0.3)'],
    ]);
    ctx.fillRect(-100, wallTop, 200, wallBottom - wallTop);
    // Shade cast by the roof along the top of the glass.
    ctx.fillStyle = vGradient(ctx, wallTop, wallTop + 56, [
      [0, 'rgba(10,25,40,0.4)'],
      [1, 'rgba(10,25,40,0)'],
    ]);
    ctx.fillRect(-100, wallTop, 200, 56);
    // City map poster on the glass.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    roundRect(ctx, 42, -187, 46, 70, 3);
    ctx.fill();
    ctx.fillStyle = '#f7f1e3';
    roundRect(ctx, 40, -190, 46, 70, 3);
    ctx.fill();
    ctx.strokeStyle = css(bus, -0.1);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(46, -130);
    ctx.lineTo(58, -160);
    ctx.lineTo(70, -150);
    ctx.lineTo(80, -180);
    ctx.stroke();
    ctx.fillStyle = css(bus, 0);
    ctx.fillRect(40, -190, 46, 9);
    // Reflections: soft diagonal bands of sky over the glass.
    ctx.save();
    ctx.beginPath();
    ctx.rect(-100, wallTop, 200, wallBottom - wallTop);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.moveTo(-84, wallBottom);
    ctx.lineTo(-40, wallTop);
    ctx.lineTo(-18, wallTop);
    ctx.lineTo(-62, wallBottom);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.moveTo(-36, wallBottom);
    ctx.lineTo(8, wallTop);
    ctx.lineTo(18, wallTop);
    ctx.lineTo(-26, wallBottom);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Frame: round-edged aluminium, lit on its top and left edges.
    const frame = (x: number, y: number, w: number, h: number) => {
      ctx.fillStyle = vGradient(ctx, y, y + h, [
        [0, '#8e969d'],
        [0.4, '#4b525a'],
        [1, '#2b3036'],
      ]);
      roundRect(ctx, x, y, w, h, 1.5);
      ctx.fill();
    };
    frame(-102, wallTop - 2, 204, 6);
    frame(-102, wallBottom - 6, 204, 8);
    frame(-103, wallTop - 2, 6, wallBottom - wallTop + 10);
    frame(97, wallTop - 2, 6, wallBottom - wallTop + 10);
    frame(-3, wallTop, 6, wallBottom - wallTop);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(-102, wallTop - 2, 204, 1.2);
    ctx.fillRect(-103, wallTop - 2, 1.2, wallBottom - wallTop + 10);
    // Kick plate: a frosted band along the bottom of the glass with a safety stripe.
    ctx.fillStyle = vGradient(ctx, wallBottom - 30, wallBottom - 6, [
      [0, 'rgba(235,240,243,0.55)'],
      [1, 'rgba(200,210,216,0.7)'],
    ]);
    ctx.fillRect(-98, wallBottom - 30, 196, 24);
    ctx.fillStyle = css(bus, 0.1);
    ctx.fillRect(-98, wallBottom - 30, 196, 3);

    // --- Bench: a slatted backrest and seat on steel legs.
    // Backrest uprights and two slats.
    ctx.fillStyle = metal(ctx, -74, -68);
    ctx.fillRect(-72, -126, 4, 56);
    ctx.fillRect(68, -126, 4, 56);
    [-132, -116].forEach((y) => {
      ctx.fillStyle = vGradient(ctx, y, y + 12, [
        [0, '#d99a58'],
        [0.5, '#b57a3f'],
        [1, '#7a4f26'],
      ]);
      roundRect(ctx, -80, y, 160, 12, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(-77, y, 154, 1.3);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(-77, y + 11, 154, 1.2);
      ctx.strokeStyle = 'rgba(60,30,10,0.25)';
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 4; i++) {
        const gx = -76 + random() * 150;
        ctx.beginPath();
        ctx.moveTo(gx, y + 3 + random() * 6);
        ctx.lineTo(gx + 20 + random() * 20, y + 3 + random() * 6);
        ctx.stroke();
      }
    });
    // Legs: round tubes from the seat down to the floor, with feet.
    [-68, 68].forEach((x) => {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(x + 3, -22, 10, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = metal(ctx, x - 3, x + 3);
      ctx.fillRect(x - 3, -66, 6, 44);
      ctx.fillStyle = vGradient(ctx, -25, -20, [
        [0, '#99a0a7'],
        [1, '#4b5258'],
      ]);
      roundRect(ctx, x - 8, -24, 16, 4, 2);
      ctx.fill();
    });
    // Seat: its top seen from above (four slats with gaps) and the front rail below.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-79, -66, 160, 6);
    for (let i = 0; i < 4; i++) {
      const y = -92 + i * 5.5;
      ctx.fillStyle = vGradient(ctx, y, y + 5, [
        [0, i === 0 ? '#e7ad6c' : '#dba15f'],
        [1, '#b57a3f'],
      ]);
      roundRect(ctx, -80 - (3 - i) * 0.5, y, 160 + (3 - i), 5, 1.2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-78, y, 156, 0.9);
    }
    // Front face of the seat: a deeper, shaded plank.
    ctx.fillStyle = vGradient(ctx, -72, -62, [
      [0, '#9c6a38'],
      [1, '#5c3a1c'],
    ]);
    roundRect(ctx, -82, -72, 164, 11, 2.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(-80, -72, 160, 1.2);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(-82, -70, 1.6, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(79, -70, 3, 8);
    // Armrest divider.
    ctx.fillStyle = metal(ctx, -2, 2);
    ctx.fillRect(-1.5, -94, 3, 22);

    // --- Front posts: round tubes with a plate at the foot.
    [-104, 104].forEach((x) => tube(ctx, x, -238, -2, 8));

    // --- Roof: a slab with thickness. Its top is seen from above, then the lit front edge in the bus
    // color, then the dark underside where it overhangs.
    // Shade the roof throws onto the posts and glass.
    ctx.fillStyle = vGradient(ctx, -236, -216, [
      [0, 'rgba(0,0,0,0.3)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(-104, -236, 208, 20);
    // Top surface.
    ctx.fillStyle = vGradient(ctx, -285, -255, [
      [0, css(bus, 0.12)],
      [0.5, css(bus, 0.45)],
      [1, css(bus, 0.22)],
    ]);
    ctx.beginPath();
    ctx.moveTo(-120, -255);
    ctx.lineTo(-112, -283);
    ctx.lineTo(112, -283);
    ctx.lineTo(120, -255);
    ctx.closePath();
    ctx.fill();
    // A sheen across the top and a rain gutter at the back.
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(-70, -255);
    ctx.lineTo(-40, -283);
    ctx.lineTo(-10, -283);
    ctx.lineTo(-40, -255);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-112, -283, 224, 2);
    // Front edge (the slab's thickness).
    ctx.fillStyle = vGradient(ctx, -255, -236, [
      [0, css(bus, 0.5)],
      [0.18, css(bus, 0.08)],
      [1, css(bus, -0.42)],
    ]);
    roundRect(ctx, -122, -256, 244, 20, [8, 8, 5, 5]);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    roundRect(ctx, -116, -255, 232, 2, 1);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, -122, 122, [
      [0, 'rgba(255,255,255,0.14)'],
      [0.5, 'rgba(255,255,255,0)'],
      [1, 'rgba(0,0,0,0.22)'],
    ]);
    ctx.fillRect(-122, -255, 244, 19);

    // --- Next-bus board: hangs under the roof from two rods, in a deep frame (the minutes are written
    // on it in the scene).
    const bx = BOARD.x - BOARD.width / 2;
    const by = BOARD.y - BOARD.height / 2;
    ctx.fillStyle = metal(ctx, -34, -28);
    ctx.fillRect(-34, -236, 4, by + 6 + 236);
    ctx.fillStyle = metal(ctx, 30, 36);
    ctx.fillRect(30, -236, 4, by + 6 + 236);
    // Shadow of the board on the glass behind.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    roundRect(ctx, bx - 4, by - 2, BOARD.width + 14, BOARD.height + 16, 8);
    ctx.fill();
    // Top face of the box.
    ctx.fillStyle = vGradient(ctx, by - 9, by - 3, [
      [0, '#6f777e'],
      [1, '#aab2b9'],
    ]);
    ctx.beginPath();
    ctx.moveTo(bx - 5, by - 3);
    ctx.lineTo(bx + 1, by - 10);
    ctx.lineTo(bx + BOARD.width - 1, by - 10);
    ctx.lineTo(bx + BOARD.width + 5, by - 3);
    ctx.closePath();
    ctx.fill();
    // Frame around the screen: lit on top, dark below.
    ctx.fillStyle = vGradient(ctx, by - 4, by + BOARD.height + 4, [
      [0, '#9aa2a9'],
      [0.2, '#555c63'],
      [1, '#1f2327'],
    ]);
    roundRect(ctx, bx - 5, by - 4, BOARD.width + 10, BOARD.height + 8, 7);
    ctx.fill();
    // The screen: black glass.
    ctx.fillStyle = vGradient(ctx, by, by + BOARD.height, [
      [0, '#0c0e11'],
      [1, '#16181b'],
    ]);
    roundRect(ctx, bx, by, BOARD.width, BOARD.height, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, bx, by, BOARD.width, BOARD.height, 5);
    ctx.stroke();
    // Gloss: a faint diagonal sheen across the glass.
    ctx.save();
    roundRect(ctx, bx, by, BOARD.width, BOARD.height, 5);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(bx + 6, by + BOARD.height);
    ctx.lineTo(bx + 30, by);
    ctx.lineTo(bx + 56, by);
    ctx.lineTo(bx + 32, by + BOARD.height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(bx - 3, by - 3, BOARD.width + 6, 1.2);
    // Small ellipse for a status lamp on the bezel.
    ctx.fillStyle = radial(ctx, bx + BOARD.width + 1, by + BOARD.height + 1, 0, 3, [
      [0, '#ffd34d'],
      [1, '#a37d12'],
    ]);
    ellipse(ctx, bx + BOARD.width + 1, by + BOARD.height + 1, 2, 2);
    ctx.fill();
  });
}

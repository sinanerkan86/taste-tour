import Phaser from 'phaser';
import { STYLE_TIERS, styleTier, type SectionId } from '../../core/economy';
import { ROOM_FX_DEPTH, sparkle } from '../fx';
import { CASHIER_DESK, DISHPIT, DOOR_WIDTH, DOOR_X, FRONT, KITCHEN, PASS_SPOTS, ROOM, TABLES, depthScale } from './layout';
import { type Ctx, ART_RES, addArt, css, ellipse, floorShadow, hairlines, hGradient, paintTexture, radial, roundRect, vGradient } from './paint';
import { CHAIR_BACK, CHAIR_SEAT, type RoomArt, insetPoly, polyPath, tableTexture } from './room';
import type { CityTheme } from './themes';

// Furniture and props that get better as each section levels up (style tiers from core).
// Staff outfits follow the same tiers; RestaurantView handles those.
type Piece = Phaser.GameObjects.Image;
type Builder = (looks: SectionLooks) => Piece[];

// Heights where props stand: on the worktop / sink counter / desk top (see room.ts).
const COUNTER_TOP = KITCHEN.counterY - 64;
const DISHPIT_TOP = DISHPIT.counterY - 70;
const DESK_TOP = CASHIER_DESK.y - 12;
const HOOD_LIP = ROOM.top + 96;
const PAN_XS = [673, 763, 853, 943];
const POP_MS = 420;

const ROOM_SECTIONS = ['entrance', 'seating', 'kitchen', 'cashier', 'dishwashing'] as const;
type RoomSection = (typeof ROOM_SECTIONS)[number];

// Builders per section, one per tier (index 0 = tier 1).
const BUILDERS: Record<RoomSection, Builder[]> = {
  kitchen: [(l) => l.counterProps(), (l) => l.copperPans(), (l) => l.heatLamps()],
  seating: [(l) => l.fancyTables(), (l) => l.chairCushions(), (l) => l.tableLamps()],
  entrance: [(l) => l.welcomeSign(), (l) => l.topiaries(), (l) => l.doorLanterns()],
  cashier: [(l) => l.tipJar(), (l) => l.cardTerminal(), (l) => l.deskFlowers()],
  dishwashing: [(l) => l.soap(), (l) => l.plateRack(), (l) => l.steelSplash()],
};

export class SectionLooks {
  private readonly tiers: Record<RoomSection, number> = { entrance: 0, seating: 0, kitchen: 0, cashier: 0, dishwashing: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly theme: CityTheme,
    private readonly art: RoomArt,
  ) {}

  // Brings every section up to the tier its level earns. New pieces pop in when animate is set.
  // Returns the sections that got a new look.
  update(levels: Record<SectionId, number>, animate: boolean): RoomSection[] {
    const changed: RoomSection[] = [];
    for (const id of ROOM_SECTIONS) {
      const target = Math.min(STYLE_TIERS, styleTier(levels[id]));
      while (this.tiers[id] < target) {
        const pieces = BUILDERS[id][this.tiers[id]](this);
        this.tiers[id]++;
        if (animate) pieces.forEach((piece) => this.popIn(piece));
        if (!changed.includes(id)) changed.push(id);
      }
    }
    return changed;
  }

  private popIn(piece: Piece): void {
    const scaleX = piece.scaleX;
    const scaleY = piece.scaleY;
    const alpha = piece.alpha;
    piece.setScale(scaleX * 0.6, scaleY * 0.6).setAlpha(0);
    this.scene.tweens.add({ targets: piece, scaleX, scaleY, alpha, duration: POP_MS, ease: 'Back.easeOut' });
    sparkle(this.scene, piece.x, piece.y - 20, 0xfff3c4, ROOM_FX_DEPTH);
  }

  private image(x: number, y: number, key: string, w: number, h: number, ox: number, oy: number, paint: (ctx: Ctx) => void): Piece {
    return addArt(this.scene, x, y, paintTexture(this.scene, key, w, h, paint), ox, oy);
  }

  private glow(x: number, y: number, radius: number, alpha: number, depth: number): Piece {
    const key = paintTexture(this.scene, 'looks-glow', 100, 100, (ctx) => {
      ctx.fillStyle = radial(ctx, 50, 50, 0, 50, [
        [0, 'rgba(255,214,140,0.9)'],
        [1, 'rgba(255,214,140,0)'],
      ]);
      ctx.fillRect(0, 0, 100, 100);
    });
    const image = addArt(this.scene, x, y, key, 50, 50)
      .setScale((radius / 50) / ART_RES)
      .setAlpha(alpha)
      .setDepth(depth)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: image, alpha: alpha * 0.75, duration: 1400 + Math.random() * 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return image;
  }

  // --- Kitchen ------------------------------------------------------------------------------

  counterProps(): Piece[] {
    const pot = this.image(594, COUNTER_TOP + 2, 'looks-stockpot', 60, 60, 30, 56, paintStockpot).setDepth(KITCHEN.counterY + 2);
    const board = this.image(1032, COUNTER_TOP + 2, 'looks-board', 60, 40, 30, 32, paintCuttingBoard).setDepth(KITCHEN.counterY + 2);
    return [pot, board];
  }

  copperPans(): Piece[] {
    return PAN_XS.map((x, i) =>
      this.image(x, HOOD_LIP, `looks-pan-${i % 2}`, 40, 70, 20, 4, (ctx) => paintHangingPan(ctx, i % 2 === 0)).setDepth(-990),
    );
  }

  heatLamps(): Piece[] {
    const glows = PASS_SPOTS.map((spot) => this.glow(spot.x, spot.y - 6, 46, 0.5, KITCHEN.counterY + 0.5));
    const bell = this.image(PASS_SPOTS[0].x - 52, KITCHEN.counterY + 2, 'looks-bell', 30, 30, 15, 26, paintServiceBell).setDepth(KITCHEN.counterY + 3);
    return [...glows, bell];
  }

  // --- Dining room --------------------------------------------------------------------------

  fancyTables(): Piece[] {
    this.art.tables.forEach((table, i) => table.setTexture(tableTexture(this.scene, this.theme, TABLES[i].y, true, (ctx) => paintTableSettings(ctx, this.theme))));
    return this.art.tables;
  }

  chairCushions(): Piece[] {
    const key = paintTexture(this.scene, `looks-cushion-${this.theme.accent.toString(16)}`, 64, 84, (ctx) => paintCushion(ctx, this.theme.accent));
    return this.art.chairs.map((chair) =>
      addArt(this.scene, chair.x, chair.y, key, 32, 80)
        .setScale(chair.scaleX, chair.scaleY)
        .setFlipX(chair.flipX)
        .setDepth(chair.depth + 0.1),
    );
  }

  tableLamps(): Piece[] {
    return TABLES.flatMap((t) => {
      const s = depthScale(t.y);
      const x = t.x - 40 * s;
      const y = t.y - 6 * s;
      const lamp = this.image(x, y, 'looks-table-lamp', 30, 50, 15, 46, paintTableLamp).setScale(s / ART_RES).setDepth(t.y + 1.6);
      return [lamp, this.glow(x, y - 30 * s, 60 * s, 0.45, t.y + 1.7)];
    });
  }

  // --- Entrance -----------------------------------------------------------------------------

  // A menu board on the pavement, left of the door.
  welcomeSign(): Piece[] {
    const y = 1236;
    return [this.image(DOOR_X - 105, y, 'looks-aframe', 70, 90, 35, 86, paintAFrame).setScale(depthScale(y) / ART_RES).setDepth(y)];
  }

  // Clipped trees in pots on both sides of the door.
  topiaries(): Piece[] {
    const y = FRONT.faceBottom + 16;
    return [DOOR_X - DOOR_WIDTH / 2 - 52, DOOR_X + DOOR_WIDTH / 2 + 52].map((x) =>
      this.image(x, y, 'looks-topiary', 80, 150, 40, 146, paintTopiary).setScale((depthScale(y) * 0.9) / ART_RES).setDepth(y),
    );
  }

  // Lanterns on top of the door posts.
  doorLanterns(): Piece[] {
    const y = FRONT.capTop - 92;
    return [DOOR_X - DOOR_WIDTH / 2 - 9, DOOR_X + DOOR_WIDTH / 2 + 9].flatMap((x) => [
      this.image(x - 16, y, 'looks-lantern', 40, 70, 8, 6, paintLantern).setDepth(FRONT.faceTop + 1),
      this.glow(x, y + 32, 90, 0.55, FRONT.faceTop + 2),
    ]);
  }

  // --- Cashier ------------------------------------------------------------------------------

  tipJar(): Piece[] {
    return [this.image(CASHIER_DESK.x - 58, DESK_TOP, 'looks-tipjar', 30, 40, 15, 36, paintTipJar).setDepth(CASHIER_DESK.y + 41)];
  }

  cardTerminal(): Piece[] {
    return [this.image(CASHIER_DESK.x + 62, DESK_TOP, 'looks-terminal', 30, 40, 15, 36, paintTerminal).setDepth(CASHIER_DESK.y + 41)];
  }

  deskFlowers(): Piece[] {
    return [this.image(CASHIER_DESK.x - 84, DESK_TOP, 'looks-flowers', 30, 60, 15, 56, paintFlowers).setDepth(CASHIER_DESK.y + 41)];
  }

  // --- Dish pit -----------------------------------------------------------------------------

  soap(): Piece[] {
    return [this.image(DISHPIT.left + 176, DISHPIT_TOP, 'looks-soap', 50, 40, 25, 36, paintSoap).setDepth(DISHPIT.counterY + 2)];
  }

  plateRack(): Piece[] {
    return [this.image((DISHPIT.left + DISHPIT.right) / 2, ROOM.wallBottom - 160, 'looks-rack', 170, 50, 85, 0, paintPlateRack).setDepth(-990)];
  }

  steelSplash(): Piece[] {
    const width = DISHPIT.right - DISHPIT.left;
    return [this.image(DISHPIT.left, ROOM.wallBottom - 166, 'looks-splash', width, 92, 0, 0, (ctx) => paintSteelSplash(ctx, width)).setDepth(-992)];
  }
}

// --- Painters ------------------------------------------------------------------------------

function outline(ctx: Ctx, width = 1.5): void {
  ctx.lineWidth = width;
  ctx.strokeStyle = 'rgba(60,35,20,0.55)';
  ctx.stroke();
}

const steel = (ctx: Ctx, x0: number, x1: number) =>
  hGradient(ctx, x0, x1, [
    [0, '#7d858c'],
    [0.3, '#f2f4f6'],
    [0.6, '#bcc3c9'],
    [1, '#6f777e'],
  ]);

const copper = (ctx: Ctx, x0: number, x1: number) =>
  hGradient(ctx, x0, x1, [
    [0, '#7a3a18'],
    [0.35, '#f0a070'],
    [0.6, '#c06a38'],
    [1, '#6a3010'],
  ]);

// Origin (30, 56): bottom middle. A steel stockpot with a domed lid, side handles and steam.
function paintStockpot(ctx: Ctx): void {
  ctx.translate(30, 56);
  floorShadow(ctx, 5, 1, 27, 6, 0.4);
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-20, -34);
    ctx.lineTo(-20, -4);
    ctx.ellipse(0, -4, 20, 5, 0, Math.PI, 0, true);
    ctx.lineTo(20, -34);
    ctx.closePath();
  };
  // Side handles: riveted loops.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -27, -27, 8, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = steel(ctx, -27, -19);
  roundRect(ctx, -27, -28, 8, 5, 2.5);
  ctx.fill();
  roundRect(ctx, 19, -28, 8, 5, 2.5);
  ctx.fill();
  body();
  ctx.fillStyle = hGradient(ctx, -20, 20, [
    [0, '#8a9299'],
    [0.22, '#f4f6f8'],
    [0.5, '#c0c7cd'],
    [0.82, '#7d858c'],
    [1, '#a0a8ae'],
  ]);
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();
  ctx.fillStyle = vGradient(ctx, -34, 0, [
    [0, 'rgba(255,255,255,0.15)'],
    [0.6, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.3)'],
  ]);
  ctx.fillRect(-21, -35, 42, 40);
  ctx.restore();
  // Rolled rim and lid: an ellipse with a lit edge, a dome and a knob.
  ctx.fillStyle = steel(ctx, -22, 22);
  ellipse(ctx, 0, -34, 21, 5.2);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -38, -29, [
    [0, '#c6ccd1'],
    [1, '#6f777e'],
  ]);
  ellipse(ctx, 0, -34, 18.5, 4);
  ctx.fill();
  ctx.fillStyle = hGradient(ctx, -17, 17, [
    [0, '#7d858c'],
    [0.3, '#f4f6f8'],
    [0.7, '#aab2b8'],
    [1, '#69717a'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-17, -34);
  ctx.bezierCurveTo(-16, -44, 16, -44, 17, -34);
  ctx.ellipse(0, -34, 17, 4, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = hGradient(ctx, -4, 4, [
    [0, '#2a2d30'],
    [0.4, '#6a7076'],
    [1, '#1c1e20'],
  ]);
  ctx.beginPath();
  ctx.arc(0, -43, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  [-6, 5].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, -46);
    ctx.bezierCurveTo(x - 4, -50, x + 4, -52, x, -55);
    ctx.stroke();
  });
}

// Origin (30, 32). A thick wooden board seen from above with a front edge, grain and sliced
// vegetables with their own volume and shadows.
function paintCuttingBoard(ctx: Ctx): void {
  ctx.translate(30, 32);
  floorShadow(ctx, 3, 1, 29, 5, 0.35);
  // Front edge.
  ctx.fillStyle = vGradient(ctx, -3, 1, [
    [0, '#b07a42'],
    [1, '#6e4220'],
  ]);
  roundRect(ctx, -27, -3, 54, 4.5, [0, 0, 3, 3]);
  ctx.fill();
  // Top face.
  ctx.fillStyle = vGradient(ctx, -15, -2, [
    [0, '#e2b27a'],
    [1, '#c98f52'],
  ]);
  roundRect(ctx, -27, -15, 54, 13, [5, 5, 1, 1]);
  ctx.fill();
  ctx.save();
  roundRect(ctx, -27, -15, 54, 13, [5, 5, 1, 1]);
  ctx.clip();
  hairlines(ctx, -27, -15, 54, 13, 77, 'rgba(110,60,20,0.35)', 12, 1.5);
  ctx.fillStyle = hGradient(ctx, -27, 27, [
    [0, 'rgba(255,240,210,0.25)'],
    [1, 'rgba(60,30,10,0.12)'],
  ]);
  ctx.fillRect(-27, -15, 54, 13);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,245,225,0.7)';
  ctx.fillRect(-25, -2.6, 50, 1);
  // Handle hole.
  ctx.fillStyle = '#6e4220';
  ellipse(ctx, 21, -8.5, 2.2, 1.4);
  ctx.fill();
  const piece = (x: number, y: number, r: number, c0: string, c1: string) => {
    ctx.fillStyle = 'rgba(40,20,5,0.3)';
    ellipse(ctx, x + 1, y + 1.2, r + 0.8, r * 0.5);
    ctx.fill();
    ctx.fillStyle = radial(ctx, x, y - r * 0.4, 0, r * 1.2, [
      [0, c0],
      [1, c1],
    ], x - r * 0.35, y - r * 0.8);
    ellipse(ctx, x, y - r * 0.3, r, r * 0.85);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ellipse(ctx, x - r * 0.35, y - r * 0.7, r * 0.3, r * 0.2);
    ctx.fill();
  };
  piece(-15, -5, 5.5, '#ff7a64', '#b32a1c');
  piece(-3, -6.5, 4.6, '#ffc060', '#c8701a');
  piece(8, -5.5, 5.2, '#a8dc7c', '#3f7a2a');
  piece(17, -6.5, 3.6, '#fff4c4', '#d9c878');
  // A small knife lying beside the board.
  ctx.fillStyle = steel(ctx, -4, 4);
  ctx.beginPath();
  ctx.moveTo(-26, -2);
  ctx.lineTo(-12, -4.5);
  ctx.lineTo(-12, -1.5);
  ctx.closePath();
  ctx.fill();
}

// Origin (20, 4): the hook.
function paintHangingPan(ctx: Ctx, big: boolean): void {
  ctx.translate(20, 4);
  ctx.strokeStyle = '#6a5040';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(0, 8);
  ctx.stroke();
  const r = big ? 16 : 12;
  const cy = 8 + 22 + r;
  ctx.fillStyle = '#4a2a14';
  roundRect(ctx, -3, 6, 6, 26, 3);
  ctx.fill();
  ctx.fillStyle = copper(ctx, -r, r);
  ellipse(ctx, 0, cy, r, r);
  ctx.fill();
  outline(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ellipse(ctx, -r * 0.35, cy - r * 0.35, r * 0.3, r * 0.45);
  ctx.fill();
}

// Origin (15, 26). A brass service bell: wooden base disc with thickness, a glossy dome, a button.
function paintServiceBell(ctx: Ctx): void {
  ctx.translate(15, 26);
  floorShadow(ctx, 3, 0, 14, 3.5, 0.4);
  ctx.fillStyle = '#3a2210';
  ellipse(ctx, 0, -0.5, 12.5, 3.6);
  ctx.fill();
  ctx.fillStyle = hGradient(ctx, -12, 12, [
    [0, '#7a4e2a'],
    [0.35, '#b27a48'],
    [1, '#4a2a14'],
  ]);
  ctx.fillRect(-12.5, -3, 25, 2.5);
  ctx.fillStyle = radial(ctx, 0, -3, 0, 12, [
    [0, '#c28a52'],
    [1, '#7a4a28'],
  ], -4, -3.5);
  ellipse(ctx, 0, -3, 12.5, 3.6);
  ctx.fill();
  ctx.fillStyle = hGradient(ctx, -10, 10, [
    [0, '#8a6a14'],
    [0.3, '#fff2b0'],
    [0.65, '#d9ae3a'],
    [1, '#7a5a0e'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-10, -3.5);
  ctx.bezierCurveTo(-10, -17, 10, -17, 10, -3.5);
  ctx.ellipse(0, -3.5, 10, 2.6, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-4, -11, 1.6, 4, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = radial(ctx, 0, -17.5, 0, 3, [
    [0, '#fff2b0'],
    [1, '#b8861e'],
  ], -0.8, -18.2);
  ellipse(ctx, 0, -17.5, 2.6, 2.6);
  ctx.fill();
}

// Drawn over the table texture (the context is at its middle, the top center 12 above it): folded
// napkins and wine glasses at both places, standing on the top with contact and cast shadows.
function paintTableSettings(ctx: Ctx, theme: CityTheme): void {
  // paintTable leaves the context at the table's middle.
  [-1, 1].forEach((side) => {
    const x = side * 44;
    const y = -8;
    // A folded napkin lying flat: a lit top face with a diagonal fold and a thin edge.
    ctx.fillStyle = 'rgba(40,20,5,0.3)';
    ellipse(ctx, x + 1.5, y + 2.5, 12, 3);
    ctx.fill();
    ctx.fillStyle = css(theme.accent, -0.2);
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 1);
    ctx.lineTo(x - 2, y - 6);
    ctx.lineTo(x + 10, y - 3);
    ctx.lineTo(x + 2, y + 3);
    ctx.lineTo(x + 2, y + 4.2);
    ctx.lineTo(x - 10, y + 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = vGradient(ctx, y - 6, y + 3, [
      [0, css(theme.accent, 0.3)],
      [1, css(theme.accent, 0.05)],
    ]);
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 1);
    ctx.lineTo(x - 2, y - 6);
    ctx.lineTo(x + 10, y - 3);
    ctx.lineTo(x + 2, y + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = css(theme.accent, -0.15, 0.6);
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 1);
    ctx.lineTo(x + 10, y - 3);
    ctx.lineTo(x + 2, y + 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 1);
    ctx.lineTo(x - 2, y - 6);
    ctx.lineTo(x + 10, y - 3);
    ctx.stroke();
    // Wine glass: cast shadow, round foot, stem, bowl with wine and a bright reflection.
    const gx = x + side * 17;
    const gy = y - 3;
    ctx.fillStyle = 'rgba(40,20,5,0.3)';
    ellipse(ctx, gx + 4, gy + 1.5, 9, 2.2);
    ctx.fill();
    ctx.fillStyle = 'rgba(210,230,240,0.9)';
    ellipse(ctx, gx, gy, 5.5, 1.7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,200,215,0.95)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(gx, gy - 8);
    ctx.lineTo(gx, gy - 0.5);
    ctx.stroke();
    ctx.fillStyle = hGradient(ctx, gx - 6, gx + 6, [
      [0, 'rgba(190,220,235,0.7)'],
      [0.35, 'rgba(255,255,255,0.85)'],
      [1, 'rgba(150,190,210,0.75)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(gx - 5.5, gy - 19);
    ctx.lineTo(gx + 5.5, gy - 19);
    ctx.bezierCurveTo(gx + 6.5, gy - 10, gx + 2, gy - 7.5, gx, gy - 7.5);
    ctx.bezierCurveTo(gx - 2, gy - 7.5, gx - 6.5, gy - 10, gx - 5.5, gy - 19);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, gx - 5, gx + 5, [
      [0, 'rgba(190,40,70,0.9)'],
      [0.4, 'rgba(160,20,45,0.9)'],
      [1, 'rgba(90,5,25,0.95)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(gx - 5, gy - 14);
    ctx.lineTo(gx + 5, gy - 14);
    ctx.bezierCurveTo(gx + 5.2, gy - 10, gx + 1.8, gy - 8.2, gx, gy - 8.2);
    ctx.bezierCurveTo(gx - 1.8, gy - 8.2, gx - 5.2, gy - 10, gx - 5, gy - 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(gx - 3.2, gy - 14, 0.9, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(gx, gy - 19, 5.5, 1.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
}

// Origin (32, 80) like the chair: padded back and seat in the city's accent velvet on the chair's
// own seat and back shapes. The seat pad has thickness, piping and a dimple.
function paintCushion(ctx: Ctx, accent: number): void {
  ctx.translate(32, 80);
  // Back pad: a rounded, slightly puffed panel with a lit top edge and tufting buttons.
  const back = insetPoly(CHAIR_BACK, 0.78);
  ctx.save();
  polyPath(ctx, back);
  ctx.fillStyle = vGradient(ctx, -70, -30, [
    [0, css(accent, 0.28)],
    [0.5, css(accent, 0.02)],
    [1, css(accent, -0.3)],
  ]);
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = css(accent, -0.1);
  ctx.stroke();
  polyPath(ctx, back);
  ctx.clip();
  ctx.fillStyle = hGradient(ctx, -24, -2, [
    [0, 'rgba(255,255,255,0.22)'],
    [0.5, 'rgba(255,255,255,0)'],
    [1, 'rgba(0,0,0,0.22)'],
  ]);
  ctx.fillRect(-26, -78, 26, 50);
  const cx = (back[0][0] + back[1][0]) / 2;
  [-52, -44].forEach((by, i) => {
    const bx = cx + (i === 0 ? -0.5 : 0.5);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx, by - 4);
    ctx.lineTo(bx, by + 4);
    ctx.stroke();
    ctx.fillStyle = css(accent, -0.5);
    ellipse(ctx, bx, by, 1.6, 1.6);
    ctx.fill();
  });
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(back[3][0] + 1, back[3][1] + 1);
  ctx.lineTo(back[2][0] - 1, back[2][1] + 1);
  ctx.stroke();
  // Seat pad: sides first (thickness 4), then the top.
  const top = insetPoly(CHAIR_SEAT, 0.93).map(([x, y]): [number, number] => [x, y - 2]);
  const side = (a: [number, number], b: [number, number], c0: string, c1: string) => {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(b[0], b[1] + 4);
    ctx.lineTo(a[0], a[1] + 4);
    ctx.closePath();
    ctx.fillStyle = hGradient(ctx, a[0], b[0], [
      [0, c0],
      [1, c1],
    ]);
    ctx.fill();
  };
  side(top[0], top[3], css(accent, -0.05), css(accent, -0.25));
  side(top[3], top[2], css(accent, -0.3), css(accent, -0.55));
  polyPath(ctx, top);
  ctx.fillStyle = radial(ctx, 0, -22, 0, 26, [
    [0, css(accent, 0.3)],
    [0.7, css(accent, 0.04)],
    [1, css(accent, -0.2)],
  ], -6, -26);
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = css(accent, 0.08);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(top[3][0], top[3][1]);
  ctx.lineTo(top[0][0], top[0][1]);
  ctx.lineTo(top[1][0], top[1][1]);
  ctx.stroke();
  ctx.fillStyle = css(accent, -0.4, 0.6);
  ellipse(ctx, 0, -22, 1.6, 1);
  ctx.fill();
}

// Origin (15, 46). A brass table lamp with a round base, a stem and a glowing pleated shade.
function paintTableLamp(ctx: Ctx): void {
  ctx.translate(15, 46);
  floorShadow(ctx, 3, 0, 11, 3, 0.4);
  ctx.fillStyle = '#5a420c';
  ellipse(ctx, 0, -0.5, 7, 2.2);
  ctx.fill();
  ctx.fillStyle = hGradient(ctx, -7, 7, [
    [0, '#8a6a14'],
    [0.35, '#ffe9a0'],
    [0.7, '#c9a030'],
    [1, '#6a4a0a'],
  ]);
  ctx.fillRect(-7, -3, 14, 2.6);
  ellipse(ctx, 0, -3, 7, 2.2);
  ctx.fill();
  ctx.fillStyle = hGradient(ctx, -2.5, 2.5, [
    [0, '#8a6a14'],
    [0.4, '#ffe9a0'],
    [1, '#6a4a0a'],
  ]);
  ctx.fillRect(-1.5, -26, 3, 23);
  ctx.beginPath();
  ctx.arc(0, -15, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Shade: a truncated cone, glowing in the middle, with a dark inside seen through the top.
  const shade = () => {
    ctx.beginPath();
    ctx.moveTo(-6.5, -40);
    ctx.lineTo(-11.5, -23);
    ctx.ellipse(0, -23, 11.5, 3, 0, Math.PI, 0, true);
    ctx.lineTo(6.5, -40);
    ctx.closePath();
  };
  shade();
  ctx.fillStyle = hGradient(ctx, -11, 11, [
    [0, '#e8c070'],
    [0.35, '#fff4d0'],
    [0.7, '#f6d98a'],
    [1, '#c89a40'],
  ]);
  ctx.fill();
  ctx.save();
  shade();
  ctx.clip();
  ctx.strokeStyle = 'rgba(150,100,30,0.25)';
  ctx.lineWidth = 0.7;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 1.2, -40);
    ctx.lineTo(i * 2.2, -20);
    ctx.stroke();
  }
  ctx.fillStyle = vGradient(ctx, -40, -20, [
    [0, 'rgba(255,255,255,0.3)'],
    [0.5, 'rgba(255,255,255,0)'],
    [1, 'rgba(120,70,10,0.25)'],
  ]);
  ctx.fillRect(-12, -41, 24, 22);
  ctx.restore();
  ctx.fillStyle = '#5a3a10';
  ellipse(ctx, 0, -40, 6.5, 1.6);
  ctx.fill();
  ctx.fillStyle = '#fff6c8';
  ellipse(ctx, 0, -40, 3.5, 0.8);
  ctx.fill();
  ctx.strokeStyle = '#b88a30';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, -23, 11.5, 3, 0, 0, Math.PI);
  ctx.stroke();
}

// Origin (35, 86).
function paintAFrame(ctx: Ctx): void {
  ctx.translate(35, 86);
  floorShadow(ctx, 4, 0, 30, 6, 0.35);
  ctx.fillStyle = '#6b3f22';
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(-16, -80);
  ctx.lineTo(16, -80);
  ctx.lineTo(26, 0);
  ctx.lineTo(20, 0);
  ctx.lineTo(12, -72);
  ctx.lineTo(-12, -72);
  ctx.lineTo(-20, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -72, -14, [
    [0, '#34403a'],
    [1, '#222b26'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-12, -72);
  ctx.lineTo(12, -72);
  ctx.lineTo(18, -14);
  ctx.lineTo(-18, -14);
  ctx.closePath();
  ctx.fill();
  // Chalk fork and knife with a little star.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -58);
  ctx.lineTo(-6, -26);
  ctx.moveTo(-9, -58);
  ctx.lineTo(-9, -50);
  ctx.moveTo(-3, -58);
  ctx.lineTo(-3, -50);
  ctx.moveTo(-9, -50);
  ctx.quadraticCurveTo(-6, -46, -3, -50);
  ctx.moveTo(6, -26);
  ctx.lineTo(6, -58);
  ctx.quadraticCurveTo(11, -50, 6, -42);
  ctx.stroke();
  ctx.fillStyle = '#ffd34d';
  ellipse(ctx, 0, -66, 2.5, 2.5);
  ctx.fill();
}

// Origin (40, 146): a clipped bay tree in a pot.
function paintTopiary(ctx: Ctx): void {
  ctx.translate(40, 146);
  floorShadow(ctx, 4, 0, 30, 7, 0.35);
  ctx.fillStyle = hGradient(ctx, -4, 4, [
    [0, '#4a2a14'],
    [0.5, '#9a6038'],
    [1, '#3d2210'],
  ]);
  ctx.fillRect(-3, -110, 6, 80);
  [
    [0, -112, 30],
    [0, -62, 20],
  ].forEach(([x, y, r]) => {
    ctx.fillStyle = radial(ctx, x, y, 2, r, [
      [0, '#8fd06a'],
      [0.6, '#4a9a3a'],
      [1, '#2a6a24'],
    ], x - r * 0.35, y - r * 0.4);
    ellipse(ctx, x, y, r, r);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1;
      ellipse(ctx, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, 3, 2);
      ctx.fill();
    }
  });
  ctx.fillStyle = vGradient(ctx, -36, 0, [
    [0, '#e8e2d6'],
    [1, '#a8a196'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-22, -36);
  ctx.lineTo(22, -36);
  ctx.lineTo(16, 0);
  ctx.lineTo(-16, 0);
  ctx.closePath();
  ctx.fill();
  outline(ctx);
  ctx.fillStyle = '#d0c9bc';
  roundRect(ctx, -25, -40, 50, 8, 3);
  ctx.fill();
}

// Origin (8, 6): bracket on the door frame.
function paintLantern(ctx: Ctx): void {
  ctx.translate(8, 6);
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(16, 0);
  ctx.lineTo(16, 10);
  ctx.stroke();
  ctx.fillStyle = '#2a2a2a';
  ctx.beginPath();
  ctx.moveTo(4, 18);
  ctx.lineTo(28, 18);
  ctx.lineTo(16, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = radial(ctx, 16, 32, 0, 12, [
    [0, '#fffbe0'],
    [0.6, '#ffd36a'],
    [1, '#e09a2a'],
  ]);
  ctx.fillRect(7, 18, 18, 26);
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 2;
  ctx.strokeRect(7, 18, 18, 26);
  ctx.beginPath();
  ctx.moveTo(16, 18);
  ctx.lineTo(16, 44);
  ctx.stroke();
  ctx.fillStyle = '#2a2a2a';
  ctx.fillRect(5, 44, 22, 4);
}

// Origin (15, 36). A glass tip jar with a brass lid, a slot and coins inside.
function paintTipJar(ctx: Ctx): void {
  ctx.translate(15, 36);
  floorShadow(ctx, 3, 0, 14, 3.5, 0.4);
  const jar = () => roundRect(ctx, -10, -27, 20, 27, [4, 4, 6, 6]);
  jar();
  ctx.fillStyle = hGradient(ctx, -10, 10, [
    [0, 'rgba(150,200,220,0.55)'],
    [0.3, 'rgba(240,250,255,0.55)'],
    [1, 'rgba(110,160,180,0.6)'],
  ]);
  ctx.fill();
  // Coins stacked inside.
  ctx.save();
  jar();
  ctx.clip();
  const coins: [number, number][] = [[-4, -3], [4, -3.5], [-1, -6], [5, -7], [-5, -8], [1, -10], [-3, -12], [4, -12.5], [0, -15]];
  coins.forEach(([x, y]) => {
    ctx.fillStyle = '#b8861e';
    ellipse(ctx, x, y + 1, 4.8, 2);
    ctx.fill();
    ctx.fillStyle = radial(ctx, x, y, 0, 5, [
      [0, '#fff0a0'],
      [1, '#e0a82e'],
    ], x - 1.5, y - 0.8);
    ellipse(ctx, x, y, 4.8, 2);
    ctx.fill();
  });
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  roundRect(ctx, -7.5, -24, 2.2, 17, 1.1);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,100,115,0.6)';
  ctx.lineWidth = 1;
  jar();
  ctx.stroke();
  // Lid.
  ctx.fillStyle = hGradient(ctx, -11, 11, [
    [0, '#8a6a30'],
    [0.35, '#f0cf7a'],
    [1, '#6a4a18'],
  ]);
  roundRect(ctx, -11, -31, 22, 5.5, 2.5);
  ctx.fill();
  ctx.fillStyle = '#2a1a05';
  roundRect(ctx, -4.5, -29.5, 9, 1.6, 0.8);
  ctx.fill();
}

// Origin (15, 36). A card terminal: a slanted body with a lit top face, a glowing screen and keys.
function paintTerminal(ctx: Ctx): void {
  ctx.translate(15, 36);
  floorShadow(ctx, 3, 0, 14, 3.5, 0.4);
  ctx.fillStyle = vGradient(ctx, -30, 0, [
    [0, '#5a6066'],
    [1, '#1e2023'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-9, -2);
  ctx.lineTo(-7, -29);
  ctx.lineTo(7, -29);
  ctx.lineTo(9, -2);
  ctx.quadraticCurveTo(9, 0, 7, 0);
  ctx.lineTo(-7, 0);
  ctx.quadraticCurveTo(-9, 0, -9, -2);
  ctx.closePath();
  ctx.fill();
  // Lit top edge, shaded right side.
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.moveTo(-7, -29);
  ctx.lineTo(7, -29);
  ctx.lineTo(7.4, -27.4);
  ctx.lineTo(-7.4, -27.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.moveTo(7, -29);
  ctx.lineTo(9, -2);
  ctx.lineTo(6, -2);
  ctx.lineTo(5.4, -29);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = radial(ctx, 0, -23, 0, 8, [
    [0, '#c4f0ff'],
    [1, '#4aa8d8'],
  ]);
  roundRect(ctx, -5.5, -26, 11, 8, 1.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(20,70,100,0.6)';
  ctx.fillRect(-3.5, -23.5, 5, 1.2);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(-6 + c * 4.3 + 0.4, -15.5 + r * 4.3 + 0.6, 3.2, 2.8);
      ctx.fillStyle = r === 2 && c === 2 ? '#6cc78a' : '#c7ccd1';
      ctx.fillRect(-6 + c * 4.3, -15.5 + r * 4.3, 3.2, 2.8);
    }
}

// Origin (15, 56). A blue glass vase with a few flowers: shaded petals, stems and leaves.
function paintFlowers(ctx: Ctx): void {
  ctx.translate(15, 56);
  floorShadow(ctx, 3, 0, 12, 3, 0.4);
  const heads: [number, number, string, string][] = [
    [-8, -44, '#ff9ac0', '#c04070'],
    [0, -51, '#ffe27a', '#d9941a'],
    [8, -42, '#ff7a66', '#a82a1c'],
  ];
  ctx.strokeStyle = '#3f7a30';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  heads.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.quadraticCurveTo(x * 0.5, (y - 20) / 2, x, y);
    ctx.stroke();
  });
  ctx.fillStyle = '#4a8c3a';
  [[-5, -32, -0.9], [5, -30, 0.9]].forEach(([x, y, a]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, 5, 2.2, a, 0, Math.PI * 2);
    ctx.fill();
  });
  heads.forEach(([x, y, c0, c1]) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = x + Math.cos(a) * 3.8;
      const py = y + Math.sin(a) * 3.4;
      ctx.fillStyle = radial(ctx, px, py, 0, 4, [
        [0, c0],
        [1, c1],
      ], px - 1, py - 1);
      ellipse(ctx, px, py, 3.2, 3);
      ctx.fill();
    }
    ctx.fillStyle = radial(ctx, x, y, 0, 3, [
      [0, '#fff3c4'],
      [1, '#d9a21b'],
    ], x - 0.6, y - 0.6);
    ellipse(ctx, x, y, 2.3, 2.3);
    ctx.fill();
  });
  const vase = () => {
    ctx.beginPath();
    ctx.moveTo(-5, -22);
    ctx.lineTo(5, -22);
    ctx.quadraticCurveTo(10, -9, 7, -2);
    ctx.quadraticCurveTo(0, 1, -7, -2);
    ctx.quadraticCurveTo(-10, -9, -5, -22);
    ctx.closePath();
  };
  vase();
  ctx.fillStyle = hGradient(ctx, -9, 9, [
    [0, '#2f6f8b'],
    [0.3, '#8fd0e8'],
    [0.65, '#4a9ab8'],
    [1, '#1f4e66'],
  ]);
  ctx.fill();
  ctx.save();
  vase();
  ctx.clip();
  ctx.fillStyle = 'rgba(180,225,240,0.4)';
  ctx.fillRect(-10, -12, 20, 12);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-4.5, -12, 1.2, 6, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(0, -22, 5, 1.3, 0, 0, Math.PI * 2);
  ctx.stroke();
}

// Origin (25, 36). A pump bottle of dish soap and a sponge with a scouring pad, with soap bubbles.
function paintSoap(ctx: Ctx): void {
  ctx.translate(25, 36);
  floorShadow(ctx, 5, 0, 22, 4, 0.4);
  // Bottle: a rounded cylinder, lit on the left.
  roundRect(ctx, -16, -23, 14, 23, [3, 3, 5, 5]);
  ctx.fillStyle = hGradient(ctx, -16, -2, [
    [0, '#2f8f4a'],
    [0.3, '#9ae89a'],
    [0.65, '#48b862'],
    [1, '#1f6a34'],
  ]);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  roundRect(ctx, -14, -16, 10, 8, 1.5);
  ctx.fill();
  ctx.fillStyle = '#3a8f4a';
  ctx.fillRect(-12, -13, 6, 1.5);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(-14.5, -21, 1.8, 15);
  // Pump: collar, shaft and a spout.
  ctx.fillStyle = hGradient(ctx, -12, -6, [
    [0, '#a8b0b6'],
    [0.4, '#f4f6f8'],
    [1, '#7d858c'],
  ]);
  ctx.fillRect(-12, -26, 8, 3.5);
  ctx.fillRect(-9, -31, 3, 6);
  ctx.fillStyle = '#e8eef2';
  roundRect(ctx, -14, -34, 12, 4, 2);
  ctx.fill();
  ctx.fillRect(-4, -33, 5, 2);
  // Sponge: a block with a lit top face, a yellow side and a green scrubbing layer.
  ctx.fillStyle = '#c8921a';
  roundRect(ctx, 2, -9, 18, 9, 2.5);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -9, 0, [
    [0, '#ffe680'],
    [1, '#e6b82a'],
  ]);
  roundRect(ctx, 2, -9, 18, 5, [3, 3, 0, 0]);
  ctx.fill();
  ctx.fillStyle = vGradient(ctx, -4, 0, [
    [0, '#3f9a4e'],
    [1, '#2a6a34'],
  ]);
  roundRect(ctx, 2, -4.5, 18, 4.5, [0, 0, 2.5, 2.5]);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,110,10,0.45)';
  [[6, -7], [11, -6], [15, -7.5], [9, -5.2], [17, -5.6]].forEach(([x, y]) => {
    ellipse(ctx, x, y, 0.9, 0.7);
    ctx.fill();
  });
  // Bubbles with a rim and a highlight.
  [[8, -14, 4], [15, -18, 3], [11, -22, 2.2]].forEach(([x, y, r]) => {
    ctx.fillStyle = 'rgba(220,245,255,0.35)';
    ellipse(ctx, x, y, r, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ellipse(ctx, x - r * 0.35, y - r * 0.35, r * 0.28, r * 0.2);
    ctx.fill();
  });
}

// Origin (85, 0): top middle. A wooden rack with a thick base and end posts and plates standing
// in it, seen from the side: each plate is an ellipse with a lit rim and its own shadow.
function paintPlateRack(ctx: Ctx): void {
  ctx.translate(85, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(-76, 43, 158, 5);
  for (let i = 0; i < 9; i++) {
    const x = -64 + i * 16;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ellipse(ctx, x + 2.5, 25, 7, 17);
    ctx.fill();
    ctx.fillStyle = hGradient(ctx, x - 7, x + 7, [
      [0, '#ffffff'],
      [0.5, '#e9e6de'],
      [1, '#b4bcc2'],
    ]);
    ellipse(ctx, x, 24, 7, 17);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,115,105,0.6)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.strokeStyle = css(i % 2 === 0 ? 0x1f6f8b : 0xc0392b, 0, 0.65);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, 24, 4.5, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Base rail with a lit top edge, and end posts.
  const wood = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = hGradient(ctx, x, x + w, [
      [0, '#c28a52'],
      [0.5, '#9a6030'],
      [1, '#6b3f22'],
    ]);
    roundRect(ctx, x, y, w, h, 2.5);
    ctx.fill();
  };
  ctx.fillStyle = vGradient(ctx, 32, 44, [
    [0, '#c8905a'],
    [0.3, '#a8683a'],
    [1, '#5e3418'],
  ]);
  roundRect(ctx, -80, 32, 160, 12, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,225,185,0.6)';
  ctx.fillRect(-78, 32, 156, 1.4);
  wood(-81, 4, 7, 40);
  wood(74, 4, 7, 40);
  ctx.fillStyle = 'rgba(255,225,185,0.5)';
  ctx.fillRect(-81, 4, 7, 1.3);
  ctx.fillRect(74, 4, 7, 1.3);
}

function paintSteelSplash(ctx: Ctx, width: number): void {
  ctx.fillStyle = hGradient(ctx, 0, width, [
    [0, '#8e959c'],
    [0.25, '#e4e8eb'],
    [0.5, '#b5bcc2'],
    [0.8, '#eef1f3'],
    [1, '#8a9198'],
  ]);
  ctx.fillRect(0, 0, width, 92);
  hairlines(ctx, 0, 0, width, 92, 61, 'rgba(255,255,255,0.4)', Math.round(width / 3));
  hairlines(ctx, 0, 0, width, 92, 62, 'rgba(0,0,0,0.1)', Math.round(width / 5));
  // Panel seams with a dark groove and a lit edge, and rivets.
  for (let x = 58; x < width; x += 58) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(x, 0, 1.4, 92);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x + 1.4, 0, 1, 92);
    [8, 84].forEach((ry) => {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ellipse(ctx, x - 5 + 0.6, ry + 0.8, 1.6, 1.6);
      ctx.fill();
      ctx.fillStyle = '#dde2e6';
      ellipse(ctx, x - 5, ry, 1.5, 1.5);
      ctx.fill();
    });
  }
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(0, 0, width, 2.5);
  ctx.fillStyle = vGradient(ctx, 0, 10, [
    [0, 'rgba(0,0,0,0.25)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  ctx.fillRect(0, 0, width, 10);
}

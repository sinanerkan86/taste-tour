import Phaser from 'phaser';
import { ROOM_FX_DEPTH, sparkle } from '../fx';
import { ART_RES, addArt } from './paint';
import { DIRT_ART, dirtSpotDefs, dirtTexture, dirtThresholds, type DirtRole, type DirtSpotDef } from './dirtArt';
import { depthScale, type Point } from './layout';
import type { Person } from './Person';

// Dirt and night cleaning (GDD 6h). Small painted spots appear gradually over the open hours; once
// the doors are closed and the room is empty each role works through the spots of its own area
// (waiters: floor, tables and terrace; chefs: the kitchen counter; the dishwasher: the dish pit;
// the cashier: the desk). The core's cleanProgress stays the source of truth: the spots are paced
// to it and whatever the staff did not reach is faded out when it gets ahead.

const ROLES: DirtRole[] = ['waiters', 'chefs', 'dishwasher', 'cashier'];
// The spots are drawn a little larger than life so they read at phone size.
const SPOT_SCALE = 1.3;
const FADE_IN_MS = 900;
const FADE_OUT_MS = 450;
// Walking speed of the cleaning staff.
const WALK_SPEED = 210;
// How long one spot takes to clean, within these bounds.
const MIN_WORK_MS = 900;
const MAX_WORK_MS = 2600;
// A floor spot that was just mopped keeps a wet sheen for this long.
const SHEEN_MS = 1600;

// A member of the cleaning crew, owned by the view (its `busy` flag also stops other jobs).
export interface Crew {
  person: Person;
  home: Point;
  busy: boolean;
}

export interface DirtHost {
  crew(role: DirtRole): readonly Crew[];
  // Whether the member is free for cleaning right now (not cooking, washing, serving...).
  ready(role: DirtRole, member: Crew): boolean;
  // Whether the area of a spot exists right now (open table, open terrace).
  eligible(spot: DirtSpotDef): boolean;
  // Walks to a point, using the stairs between the dining room and the terrace. Resolves false when
  // `alive()` turned false on the way.
  goTo(person: Person, to: Point, speed: number, alive: () => boolean): Promise<boolean>;
  onStairs(person: Person): boolean;
}

interface Spot {
  def: DirtSpotDef;
  image: Phaser.GameObjects.Image;
  threshold: number;
  role: number;
  shown: boolean;
  // Cleaned during the current night.
  clean: boolean;
  claimed: Crew | null;
}

interface CrewState {
  token: number;
  spot: Spot | null;
  tool: 'mop' | 'cloth' | null;
  toolImage: Phaser.GameObjects.Image | null;
  toolTween: Phaser.Tweens.Tween | null;
  cone: Phaser.GameObjects.Image | null;
  lastFloor: boolean;
  atRest: boolean;
  returnLater: boolean;
}

export class Dirt {
  private readonly spots: Spot[] = [];
  private readonly states = new Map<Crew, CrewState>();
  // Per-role counts, refilled every frame.
  private readonly total: number[] = [0, 0, 0, 0];
  private readonly done: number[] = [0, 0, 0, 0];
  private readonly active: number[] = [0, 0, 0, 0];
  private first = true;
  private open: boolean | null = null;
  private working = false;
  private cleanSeconds = 120;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly host: DirtHost,
  ) {
    const defs = dirtSpotDefs();
    const thresholds = dirtThresholds(defs.length);
    defs.forEach((spot, i) => {
      const spec = DIRT_ART[spot.kind];
      const image = addArt(scene, spot.x, spot.y, dirtTexture(scene, spot.kind), spec.ox, spec.oy)
        .setDepth(spot.depth)
        .setScale(depthScale(spot.y) * SPOT_SCALE / ART_RES)
        .setAlpha(0)
        .setVisible(false);
      this.spots.push({ def: spot, image, threshold: thresholds[i], role: ROLES.indexOf(spot.role), shown: false, clean: false, claimed: null });
    });
  }

  // Called every frame. `openProgress` is how far through the open hours the clock is (0 to 1);
  // `cleaning` is true while the room is empty and closed, so the staff works.
  sync(open: boolean, openProgress: number, cleaning: boolean, cleanProgress: number, cleanSeconds: number): void {
    const animate = !this.first;
    this.cleanSeconds = cleanSeconds;
    if (this.open !== open) {
      // Closing (or starting closed) leaves every spot dirty again.
      if (!open) for (const spot of this.spots) spot.clean = false;
      this.open = open;
    }
    const night = !open;
    // Count the areas that exist.
    this.total.fill(0);
    this.done.fill(0);
    this.active.fill(0);
    for (const spot of this.spots) {
      if (!this.host.eligible(spot.def)) continue;
      this.total[spot.role]++;
      if (spot.clean) this.done[spot.role]++;
      if (spot.claimed) this.active[spot.role]++;
    }
    if (night && cleaning) this.clean(cleanProgress, !animate);
    else if (this.working) this.stopAll();
    // Show or hide the spots.
    for (const spot of this.spots) {
      const eligible = this.host.eligible(spot.def);
      const want = eligible && (open ? openProgress >= spot.threshold : !spot.clean);
      this.setShown(spot, want, animate);
    }
    this.first = false;
    this.returnLeftovers();
  }

  // --- Showing the spots --------------------------------------------------------------------

  private setShown(spot: Spot, on: boolean, animate: boolean): void {
    if (spot.shown === on) return;
    spot.shown = on;
    const image = spot.image;
    this.scene.tweens.killTweensOf(image);
    const scale = depthScale(spot.def.y) * SPOT_SCALE / ART_RES;
    if (on) {
      image.setVisible(true);
      if (!animate) {
        image.setAlpha(1).setScale(scale);
        return;
      }
      image.setScale(scale * 0.7);
      this.scene.tweens.add({ targets: image, alpha: 1, scale, duration: FADE_IN_MS, ease: 'Sine.easeOut' });
    } else if (!animate) {
      image.setAlpha(0).setVisible(false);
    } else {
      this.scene.tweens.add({
        targets: image,
        alpha: 0,
        duration: FADE_OUT_MS,
        onComplete: () => {
          if (!spot.shown) image.setVisible(false);
        },
      });
    }
  }

  // --- Cleaning -----------------------------------------------------------------------------

  private clean(progress: number, instant: boolean): void {
    // Everything is done: whatever is left goes away and the crew goes home.
    if (progress >= 1) {
      for (const spot of this.spots) {
        if (spot.clean) continue;
        spot.clean = true;
        if (spot.claimed) this.stopWork(spot.claimed);
      }
    }
    for (let r = 0; r < ROLES.length; r++) {
      const crew = this.host.crew(ROLES[r]);
      const quota = progress >= 1 ? this.total[r] : Math.floor(progress * this.total[r]);
      // Loaded halfway through the night: what the progress already covers is clean without a show.
      if (instant) {
        for (const spot of this.spots) {
          if (this.done[r] >= quota) break;
          if (spot.role === r && !spot.clean && this.host.eligible(spot.def)) {
            spot.clean = true;
            this.done[r]++;
          }
        }
      } else if (this.done[r] + this.active[r] < quota - crew.length) {
        // The progress got ahead of the crew (or nobody of the role is on screen): the spots fade with it.
        const spot = this.nextSpot(r, null);
        if (spot) {
          spot.clean = true;
          this.done[r]++;
          sparkle(this.scene, spot.def.x, spot.def.y - 6, 0xffffff, ROOM_FX_DEPTH);
        }
      }
      for (const member of crew) this.assign(r, member, quota, crew.length);
    }
  }

  // The nearest dirty, unclaimed spot of a role (any when `from` is null).
  private nextSpot(role: number, from: Crew | null, preferFloor?: boolean): Spot | null {
    let best: Spot | null = null;
    let bestScore = Infinity;
    for (const spot of this.spots) {
      if (spot.role !== role || spot.clean || spot.claimed || !spot.shown || !this.host.eligible(spot.def)) continue;
      if (!from) return spot;
      let score = Math.abs(spot.def.x - from.person.x) + Math.abs(spot.def.y - from.person.y) * 1.4;
      // Waiters alternate between the floor and the tables.
      if (preferFloor !== undefined && spot.def.floor !== preferFloor) score -= 140;
      if ((spot.def.y < 300) !== (from.person.y < 300)) score += 260;
      if (score < bestScore) {
        bestScore = score;
        best = spot;
      }
    }
    return best;
  }

  private assign(role: number, member: Crew, quota: number, crewSize: number): void {
    if (member.busy || !this.host.ready(ROLES[role], member)) return;
    const state = this.state(member);
    const spot = this.nextSpot(role, member, role === 0 ? !state.lastFloor : undefined);
    if (!spot) {
      this.rest(member, state);
      return;
    }
    // Keep to the pace of the core's progress: the crew works a little ahead of it, not far.
    if (this.done[role] + this.active[role] >= quota + crewSize) return;
    this.active[role]++;
    void this.work(member, state, spot);
  }

  private state(member: Crew): CrewState {
    let state = this.states.get(member);
    if (!state) {
      state = { token: 0, spot: null, tool: null, toolImage: null, toolTween: null, cone: null, lastFloor: false, atRest: true, returnLater: false };
      this.states.set(member, state);
    }
    return state;
  }

  private async work(member: Crew, state: CrewState, spot: Spot): Promise<void> {
    const token = ++state.token;
    const alive = () => state.token === token;
    const { person } = member;
    const { def: d } = spot;
    spot.claimed = member;
    member.busy = true;
    this.working = true;
    state.spot = spot;
    state.atRest = false;
    state.returnLater = false;
    state.lastFloor = d.floor;
    person.busy = false;
    this.holdTool(member, state, d.floor ? 'mop' : 'cloth');
    const reached = await this.host.goTo(person, this.standPoint(d), WALK_SPEED, alive);
    if (!reached || !alive()) return;
    person.face(d.x < person.x - 4 ? -1 : 1);
    person.busy = true;
    if (d.floor && d.role !== 'chefs') this.showCone(state, d);
    // A slot of the night per spot, shortened when the crew is small and the time is short.
    const slot = (this.cleanSeconds * 1000) / Math.max(1, this.total[spot.role]) * Math.max(1, this.host.crew(d.role).length);
    const ms = Phaser.Math.Clamp(slot * 0.5, MIN_WORK_MS, MAX_WORK_MS);
    await new Promise<void>((resolve) => this.scene.time.delayedCall(ms, resolve));
    if (!alive()) return;
    spot.clean = true;
    spot.claimed = null;
    state.spot = null;
    person.busy = false;
    member.busy = false;
    this.hideCone(state);
    sparkle(this.scene, d.x, d.y - 6, d.floor ? 0xbfe6f5 : 0xffffff, ROOM_FX_DEPTH);
    if (d.floor) this.sheen(d);
  }

  // Where the member stands to clean a spot.
  private standPoint(d: DirtSpotDef): Point {
    switch (d.role) {
      case 'chefs':
        return { x: d.x, y: this.host.crew('chefs')[0]?.home.y ?? d.y - 40 };
      case 'cashier':
        return { x: d.x, y: this.host.crew('cashier')[0]?.home.y ?? d.y - 20 };
      case 'dishwasher':
        return d.floor ? { x: d.x - 14, y: d.y - 8 } : { x: d.x, y: this.host.crew('dishwasher')[0]?.home.y ?? d.y - 40 };
      default:
        // In front of the table, or beside the floor spot.
        return d.floor ? { x: d.x - 30, y: d.y + 4 } : { x: d.x, y: (d.table !== undefined ? d.y + 62 : d.y + 40) };
    }
  }

  private holdTool(member: Crew, state: CrewState, tool: 'mop' | 'cloth'): void {
    if (state.tool === tool) return;
    this.dropTool(member, state);
    const spec = DIRT_ART[tool];
    const image = addArt(this.scene, 0, 0, dirtTexture(this.scene, tool), spec.ox, spec.oy);
    if (tool === 'mop') image.setAngle(-14);
    member.person.hands.add(image);
    state.tool = tool;
    state.toolImage = image;
    // The tool moves with the work.
    state.toolTween = this.scene.tweens.add({
      targets: image,
      angle: tool === 'mop' ? { from: -22, to: -4 } : { from: -12, to: 12 },
      duration: tool === 'mop' ? 520 : 260,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private dropTool(member: Crew, state: CrewState): void {
    state.toolTween?.stop();
    state.toolTween = null;
    if (state.toolImage) {
      member.person.hands.remove(state.toolImage, true);
      state.toolImage = null;
    }
    state.tool = null;
  }

  private showCone(state: CrewState, d: DirtSpotDef): void {
    if (!state.cone) {
      const spec = DIRT_ART.cone;
      state.cone = addArt(this.scene, 0, 0, dirtTexture(this.scene, 'cone'), spec.ox, spec.oy);
    }
    const x = d.x + 34;
    const y = d.y + 10;
    state.cone.setPosition(x, y).setDepth(y).setScale(depthScale(y) / ART_RES).setVisible(true);
  }

  private hideCone(state: CrewState): void {
    state.cone?.setVisible(false);
  }

  private sheen(d: DirtSpotDef): void {
    const spec = DIRT_ART.sheen;
    const image = addArt(this.scene, d.x, d.y, dirtTexture(this.scene, 'sheen'), spec.ox, spec.oy)
      .setDepth(-899)
      .setScale((depthScale(d.y) * 0.9) / ART_RES)
      .setAlpha(0.8);
    this.scene.tweens.add({ targets: image, alpha: 0, duration: SHEEN_MS, onComplete: () => image.destroy() });
  }

  // Nothing left to do for a role: put the tool away and go home.
  private rest(member: Crew, state: CrewState): void {
    if (state.atRest) return;
    state.atRest = true;
    this.dropTool(member, state);
    this.hideCone(state);
    member.person.busy = false;
    this.sendHome(member, state);
  }

  private sendHome(member: Crew, state: CrewState): void {
    if (this.host.onStairs(member.person)) {
      // Mid-stairs: the walk finishes first, `returnLeftovers` sends the member home after it.
      state.returnLater = true;
      return;
    }
    const token = state.token;
    void this.host.goTo(member.person, member.home, WALK_SPEED, () => state.token === token);
  }

  private returnLeftovers(): void {
    for (const [member, state] of this.states) {
      if (state.returnLater && !this.host.onStairs(member.person)) {
        state.returnLater = false;
        this.sendHome(member, state);
      }
    }
  }

  // The work is over (doors open or a guest came in): everyone drops what they hold and goes home.
  private stopAll(): void {
    this.working = false;
    for (const member of this.states.keys()) this.stopWork(member);
  }

  private stopWork(member: Crew): void {
    const state = this.state(member);
    if (!state.spot && state.atRest) return;
    state.token++;
    if (state.spot) {
      state.spot.claimed = null;
      state.spot = null;
    }
    member.busy = false;
    member.person.busy = false;
    this.dropTool(member, state);
    this.hideCone(state);
    if (!state.atRest) {
      state.atRest = true;
      this.sendHome(member, state);
    }
  }
}

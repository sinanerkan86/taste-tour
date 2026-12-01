import Phaser from 'phaser';
import { CROSSWALK, STREET, STREET_ENDS, WALK_LANES, WORLD } from './layout';
import { Person, WALK_SPEED } from './Person';
import type { Rain } from './Rain';
import { EVENTS } from '../../core/economy';
import type { StreetTheme, VehicleSpec } from './streetThemes';
import { busArt, createVehicle, hasFrontView, vehicleArt, type VehicleArt } from './vehicles';

// Background life on the street: traffic in both lanes and people walking by. Cars keep their
// distance from the car ahead and stop at the crosswalk while someone crosses. Cars going to and
// from the parking lot leave and join this traffic (see ParkingLot). None of it touches the
// economy; customers are sent by RestaurantView and walk the same pavement.

// Cruising speed per lane in pixels per second.
const LANE_SPEEDS = [290, 330];
// Seconds between vehicles in one lane, and between passers-by.
const TRAFFIC_GAP = { min: 3, max: 9 };
const WALKER_GAP = { min: 4, max: 10 };
const OFFSCREEN = 260;
// Pixels per second squared: gentle speeding up, firm braking.
const ACCEL = 260;
const BRAKE = 520;
// Space kept to the car ahead, and in front of the zebra while people cross.
const FOLLOW_GAP = 46;
const STOP_GAP = 26;
// Lot cars slow to this speed for the turn into the driveway.
const TURN_SPEED = 120;
// In the rain passers-by walk this much faster; every few seconds a soaked one without an umbrella hurries by.
const RAIN_PACE = 1.3;
const UMBRELLA_SHARE = 0.88;
const MAX_SOAKED = 3;

export interface Vehicle {
  container: Phaser.GameObjects.Container;
  wheels: Phaser.GameObjects.Image[];
  art: VehicleArt;
  // What it was built from (the lot paints the same car from the front).
  spec: { spec: VehicleSpec; body: number };
  // Half the body length, for keeping distance.
  half: number;
  lane: number;
  // +1 drives right, -1 left.
  direction: 1 | -1;
  speed: number;
  // A car on its way to the parking lot leaves the traffic at this x.
  exit?: { x: number; done: (vehicle: Vehicle) => void };
  // A bus pulls up with its middle here and waits (the cars behind queue) until released.
  stop?: { x: number; reached: boolean; done: (vehicle: Vehicle) => void };
}

export interface WalkerStop {
  chance: () => number;
  approachX: () => number;
  visit: (person: Person) => Promise<void>;
}

export class StreetLife {
  private readonly vehicles: Vehicle[] = [];
  private readonly walkers = new Set<Person>();
  private readonly laneTimers: number[];
  private walkerTimer: number;
  // People waiting at the curb for the cars to stop, and people on the zebra.
  private readonly waiting: (() => void)[] = [];
  private crossers = 0;
  // How busy the street is (1 normal, more in a rush): vehicles and passers-by come that much more often.
  busyness = 1;
  // Places on the pavement where some passers-by stop (the sidewalk cafe, the street vendor): each has the chance a
  // walker stops, where it leaves the lane and what it does there (resolves when it is on its way again).
  readonly walkerStops: WalkerStop[] = [];
  // The rain shower's look, set by the view: while it rains passers-by open umbrellas and no one stops at the pavement's
  // places; a soaked one without an umbrella can be tapped (the umbrella service, see soakedAt).
  rain: Rain | null = null;
  private soakedTimer = 1;
  private readonly soaked = new Set<Person>();
  private readonly claimed = new Set<Person>();
  // Which way each soaked passer-by is heading (1 right, -1 left).
  private readonly heading = new Map<Person, 1 | -1>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly street: StreetTheme,
  ) {
    // Some traffic is already on the road when the scene opens.
    this.laneTimers = LANE_SPEEDS.map(() => Math.random() * 2);
    this.walkerTimer = 1 + Math.random() * 3;
    // (spread over the visible stretch of road, not the whole world)
    LANE_SPEEDS.forEach((_, lane) => this.spawnVehicle(lane, 200 + Math.random() * 600));
    LANE_SPEEDS.forEach((_, lane) => this.spawnVehicle(lane, WORLD.left + 300 + Math.random() * 1000));
    LANE_SPEEDS.forEach((_, lane) => this.spawnVehicle(lane, 1200 + Math.random() * 500));
  }

  // Traffic in the lane nearer the restaurant drives left with right-hand traffic.
  direction(lane: number): 1 | -1 {
    const nearLaneLeft = !this.street.leftHand;
    return (lane === 0) === nearLaneLeft ? -1 : 1;
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.1);
    const pace = dt * this.busyness;
    LANE_SPEEDS.forEach((_, lane) => {
      this.laneTimers[lane] -= pace;
      if (this.laneTimers[lane] > 0) return;
      // A blocked lane end waits for the next frame.
      if (!this.spawnVehicle(lane)) return;
      this.laneTimers[lane] = Phaser.Math.FloatBetween(TRAFFIC_GAP.min, TRAFFIC_GAP.max);
    });
    this.drive(dt);
    this.letPeopleCross();
    this.walkerTimer -= pace;
    if (this.walkerTimer <= 0) {
      this.walkerTimer = Phaser.Math.FloatBetween(WALKER_GAP.min, WALKER_GAP.max);
      void this.spawnWalker();
    }
    this.walkers.forEach((p) => p.animate(time));
    if (this.rain?.heavy) {
      this.soakedTimer -= dt;
      if (this.soakedTimer <= 0) {
        this.soakedTimer = Phaser.Math.FloatBetween(EVENTS.rain.wetGap.min, EVENTS.rain.wetGap.max);
        if (this.soaked.size < MAX_SOAKED) void this.spawnWalker(true);
      }
    }
  }

  // The nearest soaked passer-by within `radius` world pixels of a point (their body, not their feet), or null.
  soakedAt(at: { x: number; y: number }, radius: number): Person | null {
    let best: Person | null = null;
    let bestDistance = radius;
    this.soaked.forEach((person) => {
      const distance = Phaser.Math.Distance.Between(person.x, person.y - 60 * person.scaleX, at.x, at.y);
      if (distance < bestDistance) {
        best = person;
        bestDistance = distance;
      }
    });
    return best;
  }

  // A soaked passer-by is taken in (the umbrella service): they stop being a street walker; returns the way they were heading.
  claim(person: Person): 1 | -1 {
    this.claimed.add(person);
    this.walkers.delete(person);
    this.soaked.delete(person);
    this.rain?.clearDrop(person);
    person.stopWalking();
    person.setAngle(0);
    const heading = this.heading.get(person) ?? 1;
    this.heading.delete(person);
    return heading;
  }

  private get crossingActive(): boolean {
    return this.crossers > 0 || this.waiting.length > 0;
  }

  // How far a vehicle may still go: to the car ahead, to the zebra while people cross.
  private room(v: Vehicle): number {
    let room = Infinity;
    const front = v.container.x + v.direction * v.half;
    for (const other of this.vehicles) {
      if (other === v || other.lane !== v.lane) continue;
      const gap = (other.container.x - v.container.x) * v.direction;
      if (gap <= 0) continue;
      room = Math.min(room, gap - other.half - v.half - FOLLOW_GAP);
    }
    if (this.crossingActive) {
      const edge = v.direction === 1 ? CROSSWALK.left - STOP_GAP : CROSSWALK.right + STOP_GAP;
      const toEdge = (edge - front) * v.direction;
      // Only cars that can still stop in time stop; the others are already past the line.
      if (toEdge > -4 && toEdge >= (v.speed * v.speed) / (2 * BRAKE) - 30) room = Math.min(room, toEdge);
    }
    return room;
  }

  private drive(dt: number): void {
    for (const v of [...this.vehicles]) {
      const cruise = LANE_SPEEDS[v.lane];
      let target = Math.min(cruise, Math.sqrt(2 * BRAKE * Math.max(0, this.room(v))));
      if (v.stop) {
        const toStop = (v.stop.x - v.container.x) * v.direction;
        target = Math.min(target, Math.sqrt(2 * BRAKE * Math.max(0, toStop)));
        if (!v.stop.reached && toStop < 3 && v.speed < 12) {
          v.stop.reached = true;
          v.speed = 0;
          v.stop.done(v);
        }
      }
      if (v.exit) {
        const toExit = (v.exit.x - v.container.x) * v.direction;
        target = Math.min(target, Math.max(TURN_SPEED, Math.sqrt(2 * BRAKE * Math.max(0, toExit)) + TURN_SPEED));
      }
      v.speed = target > v.speed ? Math.min(target, v.speed + ACCEL * dt) : Math.max(target, v.speed - BRAKE * 3 * dt);
      const step = v.speed * dt * v.direction;
      v.container.x += step;
      // Wheels turn by the distance over their radius.
      v.wheels.forEach((w) => (w.rotation += step / v.art.wheelRadius));
      if (v.exit && (v.container.x - v.exit.x) * v.direction >= 0) {
        this.vehicles.splice(this.vehicles.indexOf(v), 1);
        v.exit.done(v);
        continue;
      }
      const gone = OFFSCREEN * 2 + v.half;
      if (v.container.x < WORLD.left - gone || v.container.x > WORLD.right + gone) {
        v.container.destroy();
        this.vehicles.splice(this.vehicles.indexOf(v), 1);
      }
    }
  }

  // People at the curb go once no car is on the zebra or about to roll onto it.
  private letPeopleCross(): void {
    if (this.waiting.length === 0) return;
    const blocked = this.vehicles.some((v) => {
      const back = v.container.x - v.direction * v.half;
      const front = v.container.x + v.direction * v.half;
      const left = Math.min(back, front);
      const right = Math.max(back, front);
      if (right > CROSSWALK.left - 10 && left < CROSSWALK.right + 10) return true;
      // Still moving toward the zebra.
      const edge = v.direction === 1 ? CROSSWALK.left : CROSSWALK.right;
      return v.speed > 30 && (edge - front) * v.direction > 0 && (edge - front) * v.direction < 40;
    });
    if (blocked) return;
    const go = this.waiting.splice(0);
    this.crossers += go.length;
    go.forEach((resolve) => resolve());
  }

  // Resolves when the cars have stopped and the person may step onto the zebra. Call
  // endCrossing() once they are across.
  requestCrossing(): Promise<void> {
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  endCrossing(): void {
    this.crossers = Math.max(0, this.crossers - 1);
  }

  // Whether a car of this half length could join the lane at x without cutting anyone off.
  canMerge(lane: number, x: number, half: number): boolean {
    const direction = this.direction(lane);
    return this.vehicles.every((v) => {
      if (v.lane !== lane) return true;
      const ahead = (v.container.x - x) * direction;
      const clear = v.half + half + FOLLOW_GAP;
      // A car behind needs room to brake as well.
      return ahead > clear + 30 || ahead < -(clear + (v.speed * v.speed) / (2 * BRAKE) + 40);
    });
  }

  // Hands a car (leaving the lot) to the traffic of a lane.
  merge(vehicle: Vehicle): void {
    vehicle.exit = undefined;
    vehicle.container.setDepth(STREET.lanes[vehicle.lane]);
    this.vehicles.push(vehicle);
  }

  // A private car the city's drivers would own: a random shape that has a front view.
  privateCar(): { spec: VehicleSpec; body: number } {
    const own = this.street.vehicles.filter((v) => hasFrontView(v.shape) && !v.taxi && v.shape !== 'minibus');
    const spec = own.length > 0 ? Phaser.Utils.Array.GetRandom(own) : ({ shape: 'sedan' } as VehicleSpec);
    return { spec: { shape: spec.shape }, body: spec.body ?? Phaser.Utils.Array.GetRandom(this.street.carColors) };
  }

  // A car that drives in from the end of the lane and leaves the traffic at exitX (the
  // driveway). Resolves with the car, no longer part of the traffic, once it gets there.
  callCar(lane: number, spec: VehicleSpec, body: number, exitX: number): Promise<Vehicle> {
    return new Promise((resolve) => {
      const tryNow = () => {
        if (!this.spawnVehicle(lane, undefined, { spec, body }, { x: exitX, done: resolve })) {
          this.scene.time.delayedCall(400, tryNow);
        }
      };
      tryNow();
    });
  }

  // A city bus that drives in from the end of the lane and stops with its middle at stopX.
  // Resolves with the bus once it stands; releaseBus() sends it on its way.
  callBus(lane: number, body: number, stopX: number): Promise<Vehicle> {
    return new Promise((resolve) => {
      const art = busArt(this.scene, body, this.direction(lane) === -1);
      const tryNow = () => {
        if (!this.spawnVehicle(lane, undefined, undefined, undefined, art, { x: stopX, reached: false, done: resolve })) {
          this.scene.time.delayedCall(400, tryNow);
        }
      };
      tryNow();
    });
  }

  releaseBus(bus: Vehicle): void {
    bus.stop = undefined;
  }

  // A delivery van that drives in from the end of the lane and stops with its middle at stopX
  // (the pantry's supplies). Resolves with the van once it stands; releaseBus() sends it on.
  callVan(lane: number, body: number, stopX: number): Promise<Vehicle> {
    return new Promise((resolve) => {
      const tryNow = () => {
        if (!this.spawnVehicle(lane, undefined, { spec: { shape: 'van' }, body }, undefined, undefined, { x: stopX, reached: false, done: resolve })) {
          this.scene.time.delayedCall(400, tryNow);
        }
      };
      tryNow();
    });
  }

  // x: where it appears (default: just off the screen on its side). Returns false when the
  // lane end is still taken by the last car.
  private spawnVehicle(
    lane: number,
    x?: number,
    car?: { spec: VehicleSpec; body: number },
    exit?: Vehicle['exit'],
    builtArt?: VehicleArt,
    stop?: Vehicle['stop'],
  ): boolean {
    const spec = car?.spec ?? Phaser.Utils.Array.GetRandom(this.street.vehicles);
    const body = car?.body ?? spec.body ?? Phaser.Utils.Array.GetRandom(this.street.carColors);
    const direction = this.direction(lane);
    const art = builtArt ?? vehicleArt(this.scene, spec, body, direction === -1);
    // Long vehicles start farther out so they do not pop in at the edge.
    const out = Math.max(OFFSCREEN, art.width / 2 + 20);
    const startX = x ?? (direction === 1 ? WORLD.left - out : WORLD.right + out);
    const half = art.width / 2 - 26;
    if (!this.canMerge(lane, startX, half)) return false;
    const y = STREET.lanes[lane];
    const { container, wheels } = createVehicle(this.scene, art, startX, y);
    container.setDepth(y);
    this.vehicles.push({ container, wheels, art, spec: { spec, body }, half, lane, direction, speed: LANE_SPEEDS[lane], exit, stop });
    return true;
  }

  // A car that is not in the traffic yet (parked in the lot), facing `direction`.
  parkedVehicle(spec: VehicleSpec, body: number, direction: 1 | -1, x: number, y: number, lane: number): Vehicle {
    const art = vehicleArt(this.scene, spec, body, direction === -1);
    const { container, wheels } = createVehicle(this.scene, art, x, y);
    container.setDepth(y);
    return { container, wheels, art, spec: { spec, body }, half: art.width / 2 - 26, lane, direction, speed: 0 };
  }

  private async spawnWalker(soaked = false): Promise<void> {
    const rain = this.rain;
    const rainy = rain?.heavy ?? false;
    if (soaked && !rainy) return;
    const fromLeft = Math.random() < 0.5;
    const y = Phaser.Utils.Array.GetRandom(WALK_LANES) + Phaser.Math.Between(-6, 6);
    const person = new Person(this.scene, fromLeft ? STREET_ENDS.left : STREET_ENDS.right, y, 'customer');
    this.walkers.add(person);
    const pace = rainy ? RAIN_PACE : 1;
    if (rain && rainy) {
      if (soaked) {
        this.soaked.add(person);
        this.heading.set(person, fromLeft ? 1 : -1);
        rain.dropBubble(person);
        // Hunched against the rain.
        person.setAngle(fromLeft ? 6 : -6);
      } else if (Math.random() < UMBRELLA_SHARE) rain.umbrella(person);
    }
    const gone = () => !person.active || this.claimed.has(person);
    // Nobody stops at the cafe or the cart in the rain.
    const stop = rainy ? undefined : this.walkerStops.find((candidate) => Math.random() < candidate.chance());
    if (stop) {
      await person.walkTo({ x: stop.approachX(), y }, WALK_SPEED);
      if (person.active) await stop.visit(person);
    }
    if (gone()) {
      this.claimed.delete(person);
      this.walkers.delete(person);
      this.soaked.delete(person);
      return;
    }
    await person.walkTo({ x: fromLeft ? STREET_ENDS.right : STREET_ENDS.left, y }, WALK_SPEED * pace * Phaser.Math.FloatBetween(0.85, 1.2));
    // (A person taken in on the way was already handed over: see claim.)
    if (this.claimed.delete(person)) return;
    this.walkers.delete(person);
    this.soaked.delete(person);
    this.heading.delete(person);
    rain?.clearDrop(person);
    person.destroy();
  }

  destroy(): void {
    this.vehicles.forEach((v) => v.container.destroy());
    this.walkers.forEach((p) => p.destroy());
  }
}

import { CAFE, PARKING_WINGS, WING_IDS, type WingId } from './config';
import { chefBonus } from './bonuses';
import { levelCost } from './formulas';
import { MAX_LEVELS_PER_BUY, costScale, planLevels, sectionCostScale, spend, type BuyAmount, type BuyPlan } from './actions';
import { bakeryBillMultiplier, hasWing, incomePerSecond, type EconomyState } from './state';

// The sidewalk cafe on the left plot (GDD 13): bought once, then levelled like the parking lot. Its
// income line is in state.ts (cafeRate, cafeIncomePerSecond); this file holds the purchase, the
// Barista's special and the parking wings' purchases.

// Opening the cafe is its first level; after that each level costs like a section level.
export function cafeBuyPlan(state: EconomyState, amount: BuyAmount): BuyPlan {
  const level = state.cafeLevel;
  if (level === 0) return { levels: 1, cost: CAFE.unlockCost * costScale(state) };
  const scale = sectionCostScale(state);
  return planLevels((k) => levelCost(CAFE.baseCost, CAFE.costGrowth, level + k) * scale, amount, MAX_LEVELS_PER_BUY, state.money);
}

export function cafeCost(state: EconomyState): number {
  return cafeBuyPlan(state, 1).cost;
}

export function buyCafeLevels(state: EconomyState, amount: BuyAmount): number {
  const plan = cafeBuyPlan(state, amount);
  if (plan.levels === 0 || !spend(state, plan.cost)) return 0;
  state.cafeLevel += plan.levels;
  return plan.levels;
}

// --- The Barista's special ------------------------------------------------------------------

// The timetable, kept by the scene while the game is open (never saved, never offline).
export interface BaristaState {
  // Seconds until the next special (counts down only while none waits and the doors are open).
  countdown: number;
  // Seconds the cup still waits over the cafe, or 0 while there is none.
  secondsLeft: number;
}

export type BaristaEvent = 'appeared' | 'expired' | null;

const { special } = CAFE;

function gap(random: () => number): number {
  return special.gapSeconds.min + random() * (special.gapSeconds.max - special.gapSeconds.min);
}

export function newBarista(): BaristaState {
  return { countdown: special.firstGapSeconds, secondsLeft: 0 };
}

// Advances the timetable. The clock waits while the restaurant (and so the cafe) is closed.
export function stepBarista(state: BaristaState, seconds: number, open: boolean, random: () => number = Math.random): BaristaEvent {
  if (!open) return null;
  if (state.secondsLeft > 0) {
    state.secondsLeft -= seconds;
    if (state.secondsLeft > 0) return null;
    state.secondsLeft = 0;
    state.countdown = gap(random);
    return 'expired';
  }
  state.countdown -= seconds;
  if (state.countdown > 0) return null;
  state.secondsLeft = special.expireSeconds;
  return 'appeared';
}

// The special is served: the cup goes and the next one comes after a gap. False when none was waiting.
export function takeBarista(state: BaristaState, random: () => number = Math.random): boolean {
  if (state.secondsLeft <= 0) return false;
  state.secondsLeft = 0;
  state.countdown = gap(random);
  return true;
}

// Seconds of income a special pays at this cafe level.
export function baristaSeconds(level: number): number {
  return Math.min(special.maxSeconds, special.baseSeconds + special.secondsPerLevel * Math.max(0, level - 1));
}

// What a special pays now, boosts (Rush, a good review) included.
export function baristaPayout(state: EconomyState, doubled = false): number {
  if (state.cafeLevel <= 0) return 0;
  // Fresh pastries from the partner bakery make the special richer, like the cafe's bills.
  return baristaSeconds(state.cafeLevel) * bakeryBillMultiplier(state) * incomePerSecond(state) * (1 + chefBonus(state, 'barista')) * (doubled ? special.adMultiplier : 1);
}

// The specials' income per second on average while the game is open (the simulation adds it), without boosts.
export function baristaIncomePerSecond(state: EconomyState): number {
  if (state.cafeLevel <= 0) return 0;
  const averageGap = (special.gapSeconds.min + special.gapSeconds.max) / 2 + special.expireSeconds / 2;
  return (baristaSeconds(state.cafeLevel) * bakeryBillMultiplier(state) * incomePerSecond(state) * (1 + chefBonus(state, 'barista'))) / averageGap;
}

// --- Parking wings ---------------------------------------------------------------------------

// The next wing to buy (the left one first), or null when both are open.
export function nextWing(state: EconomyState): WingId | null {
  return WING_IDS.find((id) => !hasWing(state, id)) ?? null;
}

export function wingCost(state: EconomyState, id: WingId): number {
  return hasWing(state, id) ? Infinity : PARKING_WINGS[id].cost * costScale(state);
}

export function canBuyWing(state: EconomyState, id: WingId): boolean {
  return nextWing(state) === id && state.parkingLevel >= PARKING_WINGS[id].minParkingLevel;
}

export function buyWing(state: EconomyState, id: WingId): boolean {
  if (!canBuyWing(state, id) || !spend(state, wingCost(state, id))) return false;
  state.wings++;
  return true;
}


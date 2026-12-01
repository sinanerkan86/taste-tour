import { CATERING_FLAVORS, COURIER_HUB, type CateringFlavor } from './config';
import { chefBonus } from './bonuses';
import { levelCost } from './formulas';
import { MAX_LEVELS_PER_BUY, costScale, planLevels, sectionCostScale, spend, type BuyAmount, type BuyPlan } from './actions';
import { incomePerSecond, type EconomyState } from './state';

// The courier hub on the plot next door (GDD 13): bought once, then levelled like the parking lot. Its
// scooters and bigger orders are part of the delivery formulas in state.ts (hubRateMultiplier,
// deliveryBillFraction); this file holds the purchase and the catering orders.

// The hub needs delivery to be open at a level worth the plot.
export function canOpenHub(state: EconomyState): boolean {
  return state.deliveryLevel >= COURIER_HUB.requiresDeliveryLevel;
}

// Opening the hub is its first level; after that each level costs like a section level.
export function hubBuyPlan(state: EconomyState, amount: BuyAmount): BuyPlan {
  const level = state.hubLevel;
  if (level === 0) return { levels: 1, cost: COURIER_HUB.unlockCost * costScale(state) };
  const scale = sectionCostScale(state);
  return planLevels((k) => levelCost(COURIER_HUB.baseCost, COURIER_HUB.costGrowth, level + k) * scale, amount, MAX_LEVELS_PER_BUY, state.money);
}

export function hubCost(state: EconomyState): number {
  return hubBuyPlan(state, 1).cost;
}

export function buyHubLevels(state: EconomyState, amount: BuyAmount): number {
  if (state.hubLevel === 0 && !canOpenHub(state)) return 0;
  const plan = hubBuyPlan(state, amount);
  if (plan.levels === 0 || !spend(state, plan.cost)) return 0;
  state.hubLevel += plan.levels;
  return plan.levels;
}

// --- Catering orders -----------------------------------------------------------------------

export interface CateringOrder {
  flavor: CateringFlavor;
  // Seconds the order stays on the dispatch board.
  secondsLeft: number;
}

// The board's timetable, kept by the scene while the game is open (never saved, never offline).
export interface CateringState {
  // Seconds until the next order appears (counts down only while no order waits and the doors are open).
  countdown: number;
  order: CateringOrder | null;
  last: CateringFlavor | null;
}

export type CateringEvent = 'appeared' | 'expired' | null;

const { catering } = COURIER_HUB;

function gap(random: () => number): number {
  return catering.gapSeconds.min + random() * (catering.gapSeconds.max - catering.gapSeconds.min);
}

export function newCatering(): CateringState {
  return { countdown: catering.firstGapSeconds, order: null, last: null };
}

// Advances the board by `seconds`. The clock waits while the restaurant is closed. Returns what happened.
export function stepCatering(state: CateringState, seconds: number, open: boolean, random: () => number = Math.random): CateringEvent {
  if (!open) return null;
  if (state.order) {
    state.order.secondsLeft -= seconds;
    if (state.order.secondsLeft > 0) return null;
    state.order = null;
    state.countdown = gap(random);
    return 'expired';
  }
  state.countdown -= seconds;
  if (state.countdown > 0) return null;
  const flavors = CATERING_FLAVORS.filter((f) => f !== state.last);
  const flavor = flavors[Math.min(flavors.length - 1, Math.floor(random() * flavors.length))];
  state.order = { flavor, secondsLeft: catering.expireSeconds };
  state.last = flavor;
  return 'appeared';
}

// The order is sent: the board clears and the next one comes after a gap.
export function takeCatering(state: CateringState, random: () => number = Math.random): CateringOrder | null {
  const order = state.order;
  if (!order) return null;
  state.order = null;
  state.countdown = gap(random);
  return order;
}

// Seconds of income a convoy pays at this hub level.
export function cateringSeconds(level: number): number {
  return Math.min(catering.maxSeconds, catering.baseSeconds + catering.secondsPerLevel * Math.max(0, level - 1));
}

// What a convoy pays now: that many seconds of income, boosts (Rush, a good review) included.
export function cateringPayout(state: EconomyState, doubled = false): number {
  if (state.hubLevel <= 0) return 0;
  return cateringSeconds(state.hubLevel) * incomePerSecond(state) * (1 + chefBonus(state, 'catering')) * (doubled ? catering.adMultiplier : 1);
}

// Scooters in a convoy for this level.
export function convoySize(level: number, random: () => number = Math.random): number {
  const { min, max } = catering.convoy;
  const grown = Math.min(1, level / 40);
  return Math.min(max, min + Math.floor(random() * 2) + Math.round(grown * 1));
}

// The catering income per second on average while the game is open, collecting every order: used by the
// simulation like the bus's riders. Without boosts.
export function cateringIncomePerSecond(state: EconomyState): number {
  if (state.hubLevel <= 0) return 0;
  const averageGap = (catering.gapSeconds.min + catering.gapSeconds.max) / 2;
  return (cateringSeconds(state.hubLevel) * incomePerSecond(state) * (1 + chefBonus(state, 'catering'))) / averageGap;
}

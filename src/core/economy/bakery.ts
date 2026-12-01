import { BAKERY } from './config';
import { levelCost } from './formulas';
import { MAX_LEVELS_PER_BUY, costScale, planLevels, sectionCostScale, spend, type BuyAmount, type BuyPlan } from './actions';
import type { EconomyState } from './state';

// The bakery partnership (GDD 13): the bakery supplies the cafe with fresh pastries. Bought once (it needs a
// cafe of BAKERY.minCafeLevel), then levelled like a section. Its effect on the cafe's bill and morning rush is
// in state.ts (bakeryBillMultiplier, cafeMorningFactor); this file holds the purchase and the scene's timing.

export function canOpenBakery(state: EconomyState): boolean {
  return state.cafeLevel >= BAKERY.minCafeLevel;
}

// Opening the partnership is its first level; after that each level costs like a section level.
export function bakeryBuyPlan(state: EconomyState, amount: BuyAmount): BuyPlan {
  const level = state.bakeryLevel;
  if (level === 0) return { levels: 1, cost: BAKERY.unlockCost * costScale(state) };
  const scale = sectionCostScale(state);
  return planLevels((k) => levelCost(BAKERY.baseCost, BAKERY.costGrowth, level + k) * scale, amount, MAX_LEVELS_PER_BUY, state.money);
}

export function bakeryCost(state: EconomyState): number {
  return bakeryBuyPlan(state, 1).cost;
}

export function buyBakeryLevels(state: EconomyState, amount: BuyAmount): number {
  if (state.bakeryLevel === 0 && !canOpenBakery(state)) return 0;
  const plan = bakeryBuyPlan(state, amount);
  if (plan.levels === 0 || !spend(state, plan.cost)) return 0;
  state.bakeryLevel += plan.levels;
  return plan.levels;
}

// Seconds between the apprentice's trays while the doors are open: from `slow` at level 1 down to `fast`
// at the level that maxes the bill bonus.
export function bakeryDeliveryGap(level: number): number {
  const full = Math.round(BAKERY.maxBillBonus / BAKERY.billBonusPerLevel);
  const grown = Math.min(1, Math.max(0, level - 1) / Math.max(1, full - 1));
  return BAKERY.deliveryGapSeconds.slow + (BAKERY.deliveryGapSeconds.fast - BAKERY.deliveryGapSeconds.slow) * grown;
}

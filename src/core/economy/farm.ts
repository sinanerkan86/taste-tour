import { FARM } from './config';
import { levelCost } from './formulas';
import { MAX_LEVELS_PER_BUY, costScale, planLevels, sectionCostScale, spend, type BuyAmount, type BuyPlan } from './actions';
import { pantryUnlocked } from './pantry';
import type { EconomyState } from './state';

// The urban farm (GDD 13): a greenhouse farm past the courier hub grows fresh produce for the pantry. Bought
// once (it needs the pantry's FARM.minSupplierTier), then levelled like a section. Its effect on the fresh
// bonus is in pantry.ts (farmFreshBonus); this file holds the purchase and the scene's timing.

export function canOpenFarm(state: EconomyState): boolean {
  return pantryUnlocked(state) && state.pantry.supplier >= FARM.minSupplierTier;
}

// Opening the farm is its first level; after that each level costs like a section level.
export function farmBuyPlan(state: EconomyState, amount: BuyAmount): BuyPlan {
  const level = state.farmLevel;
  if (level === 0) return { levels: 1, cost: FARM.unlockCost * costScale(state) };
  const scale = sectionCostScale(state);
  return planLevels((k) => levelCost(FARM.baseCost, FARM.costGrowth, level + k) * scale, amount, MAX_LEVELS_PER_BUY, state.money);
}

export function farmCost(state: EconomyState): number {
  return farmBuyPlan(state, 1).cost;
}

export function buyFarmLevels(state: EconomyState, amount: BuyAmount): number {
  if (state.farmLevel === 0 && !canOpenFarm(state)) return 0;
  const plan = farmBuyPlan(state, amount);
  if (plan.levels === 0 || !spend(state, plan.cost)) return 0;
  state.farmLevel += plan.levels;
  return plan.levels;
}

// Seconds between the farmhand's crates while the doors are open: from `slow` at level 1 down to `fast`
// at the level that maxes the fresh bonus.
export function farmDeliveryGap(level: number): number {
  const full = Math.round(FARM.maxBonus / FARM.bonusPerLevel);
  const grown = Math.min(1, Math.max(0, level - 1) / Math.max(1, full - 1));
  return FARM.deliveryGapSeconds.slow + (FARM.deliveryGapSeconds.fast - FARM.deliveryGapSeconds.slow) * grown;
}

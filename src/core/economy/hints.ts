import type { SavingsId, SectionId } from './config';
import { PANTRY, SAVINGS_IDS, SECTION_IDS } from './config';
import { nextMilestone } from './formulas';
import {
  canBuyRoofBar,
  canBuyValet,
  deliveryBuyPlan,
  deliveryCost,
  parkingBuyPlan,
  parkingCost,
  roofBarCost,
  safeUpgradeCost,
  savingsCost,
  sectionBuyPlan,
  terraceBuyPlan,
  terraceCost,
  valetCost,
  type BuyPlan,
} from './actions';
import { busStopBuyPlan, busStopCost } from './busStop';
import { canBuyWing, cafeBuyPlan, cafeCost, nextWing, wingCost } from './cafe';
import { bakeryCost, canOpenBakery } from './bakery';
import { canOpenSchool, schoolBuyPlan, schoolCost, schoolGraduated } from './school';
import { canOpenFarm, farmBuyPlan, farmCost } from './farm';
import { canOpenHub, hubBuyPlan, hubCost } from './courierHub';
import { canRestock, pantryShare, restockCost } from './pantry';
import type { EconomyState } from './state';

// The upgrade rows that can carry a hint in the panel (one per row, sections by their id).
export type HintRow = SectionId | 'delivery' | 'safe' | 'parking' | 'valet' | 'busStop' | 'hub' | 'cafe' | 'bakery' | 'farm' | 'school' | 'wing' | 'terrace' | 'roofBar' | 'pantry' | SavingsId;

// Whether the levels the money covers (at least the next one) reach the next milestone.
function reachesMilestone(state: EconomyState, level: number, plan: BuyPlan): boolean {
  const next = nextMilestone(level);
  return next !== null && plan.cost <= state.money && level + plan.levels >= next;
}

// Rows worth pointing at: something new or one-time that the money covers (the lot, valet, bus
// stop, delivery, terrace, roof bar, the first Night Safe level, a restock of an emptied pantry), or levels the money covers that
// reach the row's next milestone. A plain "one more level" gets no hint.
export function upgradeHints(state: EconomyState): Set<HintRow> {
  const hints = new Set<HintRow>();
  const can = (cost: number) => Number.isFinite(cost) && cost <= state.money;

  for (const id of SECTION_IDS) {
    if (reachesMilestone(state, state.sectionLevels[id], sectionBuyPlan(state, id, 'max'))) hints.add(id);
  }
  if (state.deliveryLevel === 0 ? can(deliveryCost(state)) : reachesMilestone(state, state.deliveryLevel, deliveryBuyPlan(state, 'max'))) hints.add('delivery');
  if (state.safeLevel === 0 && can(safeUpgradeCost(state))) hints.add('safe');
  if (state.parkingLevel === 0 ? can(parkingCost(state)) : reachesMilestone(state, state.parkingLevel, parkingBuyPlan(state, 'max'))) hints.add('parking');
  if (canBuyValet(state) && can(valetCost(state))) hints.add('valet');
  if (state.busStopLevel === 0 ? can(busStopCost(state)) : reachesMilestone(state, state.busStopLevel, busStopBuyPlan(state, 'max'))) hints.add('busStop');
  if (state.hubLevel === 0 ? canOpenHub(state) && can(hubCost(state)) : reachesMilestone(state, state.hubLevel, hubBuyPlan(state, 'max'))) hints.add('hub');
  if (state.cafeLevel === 0 ? can(cafeCost(state)) : reachesMilestone(state, state.cafeLevel, cafeBuyPlan(state, 'max'))) hints.add('cafe');
  if (state.bakeryLevel === 0 ? canOpenBakery(state) && can(bakeryCost(state)) : can(bakeryCost(state))) hints.add('bakery');
  if (state.farmLevel === 0 ? canOpenFarm(state) && can(farmCost(state)) : reachesMilestone(state, state.farmLevel, farmBuyPlan(state, 'max'))) hints.add('farm');
  if (state.schoolLevel === 0 ? canOpenSchool(state) && can(schoolCost(state)) : schoolGraduated(state) || reachesMilestone(state, state.schoolLevel, schoolBuyPlan(state, 'max'))) hints.add('school');
  const wing = nextWing(state);
  if (wing && canBuyWing(state, wing) && can(wingCost(state, wing))) hints.add('wing');
  if (state.terraceLevel === 0 ? can(terraceCost(state)) : reachesMilestone(state, state.terraceLevel, terraceBuyPlan(state, 'max'))) hints.add('terrace');
  for (const id of SAVINGS_IDS) if (can(savingsCost(state, id))) hints.add(id);
  if (canBuyRoofBar(state) && can(roofBarCost(state))) hints.add('roofBar');
  // Restocking is worth a look once the pantry is nearly empty and the money covers it.
  if (canRestock(state) && pantryShare(state) < PANTRY.hintShare && can(restockCost(state))) hints.add('pantry');
  return hints;
}

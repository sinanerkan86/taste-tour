import { describe, expect, it } from 'vitest';
import {
  FARM,
  PANTRY,
  baseIncomePerSecond,
  buyFarmLevels,
  canOpenFarm,
  earningsOver,
  farmBuyPlan,
  farmCost,
  farmDeliveryGap,
  farmFreshBonus,
  freshMultiplier,
  incomePerSecond,
  newEconomy,
  prestige,
  setAutoOrder,
  upgradeHints,
} from '.';
import { createSave, parseSave, serializeSave } from '../save';

function ready() {
  const state = newEconomy();
  state.dishLevels[1] = 1;
  state.pantry.supplier = FARM.minSupplierTier;
  return state;
}

describe('urban farm', () => {
  it('needs the pantry and the minimum supplier tier', () => {
    const state = newEconomy();
    state.money = 1e30;
    expect(canOpenFarm(state)).toBe(false);
    state.dishLevels[1] = 1;
    expect(canOpenFarm(state)).toBe(false);
    expect(buyFarmLevels(state, 1)).toBe(0);
    state.pantry.supplier = FARM.minSupplierTier;
    expect(canOpenFarm(state)).toBe(true);
    expect(buyFarmLevels(state, 1)).toBe(1);
    expect(state.farmLevel).toBe(1);
  });

  it('opens for the unlock cost, then levels cost like a section level and rise', () => {
    const state = ready();
    expect(farmCost(state)).toBeGreaterThan(0);
    state.money = farmCost(state);
    buyFarmLevels(state, 1);
    const next = farmBuyPlan(state, 1).cost;
    state.money = 1e30;
    const plan = farmBuyPlan(state, 10);
    expect(plan.levels).toBe(10);
    expect(plan.cost).toBeGreaterThan(next * 10);
  });

  it('adds 0.5% a level to the fresh bonus up to the cap', () => {
    const state = ready();
    expect(farmFreshBonus(state)).toBe(0);
    state.farmLevel = 10;
    expect(farmFreshBonus(state)).toBeCloseTo(0.05);
    state.farmLevel = 40;
    expect(farmFreshBonus(state)).toBeCloseTo(FARM.maxBonus);
    state.farmLevel = 400;
    expect(farmFreshBonus(state)).toBeCloseTo(FARM.maxBonus);
  });

  it('raises the income and the offline earnings only while the pantry is stocked', () => {
    const state = ready();
    state.farmLevel = 20;
    const base = baseIncomePerSecond(state);
    const bonus = PANTRY.freshBonus + farmFreshBonus(state);
    expect(freshMultiplier(state)).toBe(1);
    expect(incomePerSecond(state)).toBeCloseTo(base);
    state.pantry.stockSeconds = 600;
    expect(freshMultiplier(state)).toBeCloseTo(1 + bonus);
    expect(incomePerSecond(state)).toBeCloseTo(base * (1 + bonus));
    expect(earningsOver(state, 1000)).toBeCloseTo(base * (1000 + 600 * bonus));
  });

  it('keeps the auto-order restocking cost on the plain bonus', () => {
    const state = ready();
    state.pantry.supplier = PANTRY.autoOrderTier;
    setAutoOrder(state, true);
    const plain = freshMultiplier(state);
    state.farmLevel = 40;
    expect(freshMultiplier(state) - plain).toBeCloseTo(FARM.maxBonus);
  });

  it('delivers faster with more levels, down to the floor', () => {
    expect(farmDeliveryGap(1)).toBe(FARM.deliveryGapSeconds.slow);
    expect(farmDeliveryGap(500)).toBe(FARM.deliveryGapSeconds.fast);
    expect(farmDeliveryGap(20)).toBeLessThan(farmDeliveryGap(5));
  });

  it('hints, survives a save, is repaired for old saves and starts over with a franchise', () => {
    const state = ready();
    state.money = farmCost(state);
    expect(upgradeHints(state).has('farm')).toBe(true);
    state.farmLevel = 9;
    const loaded = parseSave(serializeSave(createSave(state, 1)));
    expect(loaded?.economy.farmLevel).toBe(9);
    const old = JSON.parse(serializeSave(createSave(state, 1)));
    delete old.economy.farmLevel;
    expect(parseSave(JSON.stringify(old))?.economy.farmLevel).toBe(0);
    old.economy.farmLevel = 5;
    old.economy.pantry.supplier = 0;
    expect(parseSave(JSON.stringify(old))?.economy.farmLevel).toBe(0);
    expect(prestige(state).farmLevel).toBe(0);
  });
});

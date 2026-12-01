import { describe, expect, it } from 'vitest';
import {
  BAKERY,
  CAFE,
  baristaPayout,
  bakeryBillMultiplier,
  bakeryBuyPlan,
  bakeryCost,
  bakeryDeliveryGap,
  buyBakeryLevels,
  cafeFactorAt,
  cafeIncomePerSecond,
  cafeMorningFactor,
  canOpenBakery,
  dayAverageBonusPerSecond,
  dayBonusPerSecond,
  incomePerSecond,
  newEconomy,
  prestige,
  setDayPhase,
  upgradeHints,
} from '.';
import { createSave, parseSave, serializeSave } from '../save';

describe('bakery partnership', () => {
  it('needs a cafe of the minimum size', () => {
    const state = newEconomy();
    state.money = 1e30;
    state.cafeLevel = BAKERY.minCafeLevel - 1;
    expect(canOpenBakery(state)).toBe(false);
    expect(buyBakeryLevels(state, 1)).toBe(0);
    expect(state.bakeryLevel).toBe(0);
    state.cafeLevel = BAKERY.minCafeLevel;
    expect(canOpenBakery(state)).toBe(true);
    expect(buyBakeryLevels(state, 1)).toBe(1);
    expect(state.bakeryLevel).toBe(1);
  });

  it('opens for the unlock cost, then levels cost like a section level and rise', () => {
    const state = newEconomy();
    state.cafeLevel = BAKERY.minCafeLevel;
    expect(bakeryCost(state)).toBeGreaterThan(0);
    state.money = bakeryCost(state);
    buyBakeryLevels(state, 1);
    const next = bakeryBuyPlan(state, 1).cost;
    state.money = 1e30;
    const plan = bakeryBuyPlan(state, 10);
    expect(plan.levels).toBe(10);
    expect(plan.cost).toBeGreaterThan(next * 10);
  });

  it('grows the cafe bill by 1.5% a level up to the cap', () => {
    const state = newEconomy();
    expect(bakeryBillMultiplier(state)).toBe(1);
    state.bakeryLevel = 10;
    expect(bakeryBillMultiplier(state)).toBeCloseTo(1.15);
    state.bakeryLevel = 40;
    expect(bakeryBillMultiplier(state)).toBeCloseTo(1 + BAKERY.maxBillBonus);
    state.bakeryLevel = 400;
    expect(bakeryBillMultiplier(state)).toBeCloseTo(1 + BAKERY.maxBillBonus);
  });

  it('raises the cafe income and the morning rush, consistently with the day bonus', () => {
    const state = newEconomy();
    state.cafeLevel = 12;
    const plain = cafeIncomePerSecond(state);
    const plainAverage = dayAverageBonusPerSecond(state);
    state.bakeryLevel = 20;
    expect(cafeIncomePerSecond(state)).toBeCloseTo(plain * bakeryBillMultiplier(state));
    expect(cafeMorningFactor(state)).toBe(CAFE.morningFactor + BAKERY.morningBonus);
    expect(dayAverageBonusPerSecond(state)).toBeGreaterThan(plainAverage);
    setDayPhase(state, 'morning');
    const morning = cafeFactorAt(0.05, cafeMorningFactor(state));
    expect(dayBonusPerSecond(state, 1)).toBeCloseTo(cafeIncomePerSecond(state) * (morning - 1));
  });

  it('delivers faster with more levels, down to the floor', () => {
    expect(bakeryDeliveryGap(1)).toBe(BAKERY.deliveryGapSeconds.slow);
    expect(bakeryDeliveryGap(500)).toBe(BAKERY.deliveryGapSeconds.fast);
    expect(bakeryDeliveryGap(20)).toBeLessThan(bakeryDeliveryGap(5));
  });

  it('hints, survives a save, is repaired for old saves and starts over with a franchise', () => {
    const state = newEconomy();
    state.cafeLevel = 12;
    state.money = bakeryCost(state);
    expect(upgradeHints(state).has('bakery')).toBe(true);
    state.bakeryLevel = 9;
    const loaded = parseSave(serializeSave(createSave(state, 1)));
    expect(loaded?.economy.bakeryLevel).toBe(9);
    const old = JSON.parse(serializeSave(createSave(state, 1)));
    delete old.economy.bakeryLevel;
    expect(parseSave(JSON.stringify(old))?.economy.bakeryLevel).toBe(0);
    old.economy.bakeryLevel = 5;
    old.economy.cafeLevel = 2;
    expect(parseSave(JSON.stringify(old))?.economy.bakeryLevel).toBe(0);
    expect(prestige(state).bakeryLevel).toBe(0);
  });
});

describe('bakery partnership and the Barista special', () => {
  it('makes the special pay more by the same factor', () => {
    const state = newEconomy();
    state.cafeLevel = 12;
    const plain = baristaPayout(state) / incomePerSecond(state);
    state.bakeryLevel = 20;
    expect(baristaPayout(state) / incomePerSecond(state)).toBeCloseTo(plain * bakeryBillMultiplier(state));
  });
});

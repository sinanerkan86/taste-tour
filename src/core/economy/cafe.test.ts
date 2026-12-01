import { describe, expect, it } from 'vitest';
import {
  CAFE,
  PARKING_WINGS,
  arrivals,
  baristaPayout,
  baristaSeconds,
  buyCafeLevels,
  buyWing,
  cafeAverageFactor,
  cafeCost,
  cafeFactorAt,
  cafeIncomePerSecond,
  canBuyWing,
  dayAverageBonusPerSecond,
  dayBonusPerSecond,
  incomeBreakdown,
  incomePerSecond,
  newBarista,
  newEconomy,
  parkingRate,
  prestige,
  stepBarista,
  takeBarista,
  throughput,
  upgradeHints,
} from '.';
import { createSave, parseSave, serializeSave } from '../save';

describe('sidewalk cafe', () => {
  it('starts closed and earns nothing', () => {
    const state = newEconomy();
    expect(state.cafeLevel).toBe(0);
    expect(cafeIncomePerSecond(state)).toBe(0);
    expect(incomeBreakdown(state).cafe).toBe(0);
  });

  it('opens with a one-time cost, then earns a share of a bill without touching the sections', () => {
    const state = newEconomy();
    const before = throughput(state).customersPerSecond;
    state.money = cafeCost(state);
    expect(buyCafeLevels(state, 1)).toBe(1);
    expect(state.cafeLevel).toBe(1);
    expect(throughput(state).customersPerSecond).toBe(before);
    expect(incomeBreakdown(state).cafe).toBeGreaterThan(0);
    expect(incomePerSecond(state)).toBeGreaterThan(incomeBreakdown(state).dineIn + incomeBreakdown(state).delivery);
  });

  it('has a coffee rush in the morning and is closed with the restaurant', () => {
    expect(cafeFactorAt(0.05)).toBe(CAFE.morningFactor);
    expect(cafeFactorAt(0.5)).toBe(1);
    expect(cafeFactorAt(0.95)).toBe(0);
    const average = cafeAverageFactor();
    expect(average).toBeGreaterThan(0.9);
    expect(average).toBeLessThan(1.2);
  });

  it('adds its coffee rush to the day bonus and its average to the simulation', () => {
    const state = newEconomy();
    state.cafeLevel = 10;
    state.dayTime = 10;
    expect(dayBonusPerSecond(state, 1)).toBeCloseTo(cafeIncomePerSecond(state) * (CAFE.morningFactor - 1));
    const without = newEconomy();
    expect(dayAverageBonusPerSecond(state) - dayAverageBonusPerSecond(without)).toBeCloseTo((cafeAverageFactor() - 1) * cafeIncomePerSecond(state));
  });

  it('runs the Barista special like the catering board and never offline', () => {
    const board = newBarista();
    expect(stepBarista(board, 10, false)).toBeNull();
    expect(board.countdown).toBe(CAFE.special.firstGapSeconds);
    expect(stepBarista(board, CAFE.special.firstGapSeconds, true)).toBe('appeared');
    expect(stepBarista(board, CAFE.special.expireSeconds, true, () => 0)).toBe('expired');
    stepBarista(board, 1000, true);
    expect(takeBarista(board, () => 0)).toBe(true);
    expect(takeBarista(board)).toBe(false);
    expect(board.countdown).toBe(CAFE.special.gapSeconds.min);
  });

  it('pays seconds of income that grow with the level, doubled by the ad', () => {
    const state = newEconomy();
    expect(baristaPayout(state)).toBe(0);
    state.cafeLevel = 1;
    const one = baristaPayout(state);
    expect(one).toBeCloseTo(baristaSeconds(1) * incomePerSecond(state));
    expect(baristaPayout(state, true)).toBeCloseTo(one * CAFE.special.adMultiplier);
    expect(baristaSeconds(500)).toBe(CAFE.special.maxSeconds);
  });

  it('hints at the cafe when the money covers it, starts over with a franchise and survives a save', () => {
    const state = newEconomy();
    state.money = cafeCost(state);
    expect(upgradeHints(state).has('cafe')).toBe(true);
    state.cafeLevel = 7;
    state.wings = 1;
    state.parkingLevel = 3;
    const loaded = parseSave(serializeSave(createSave(state, 1)));
    expect(loaded?.economy.cafeLevel).toBe(7);
    expect(loaded?.economy.wings).toBe(1);
    const next = prestige(state);
    expect(next.cafeLevel).toBe(0);
    expect(next.wings).toBe(0);
  });
});

describe('parking wings', () => {
  it('open one after the other once the lot is big enough', () => {
    const state = newEconomy();
    state.parkingLevel = 1;
    state.money = 1e30;
    expect(canBuyWing(state, 'left')).toBe(false);
    state.parkingLevel = PARKING_WINGS.left.minParkingLevel;
    expect(canBuyWing(state, 'right')).toBe(false);
    expect(buyWing(state, 'left')).toBe(true);
    expect(buyWing(state, 'left')).toBe(false);
    expect(buyWing(state, 'right')).toBe(false);
    state.parkingLevel = PARKING_WINGS.right.minParkingLevel;
    expect(buyWing(state, 'right')).toBe(true);
    expect(state.wings).toBe(2);
  });

  it('raise the drivers per second and the car bill', () => {
    const state = newEconomy();
    state.parkingLevel = 25;
    const plain = parkingRate(state);
    const plainBill = arrivals(state).billMultiplier;
    state.wings = 1;
    expect(parkingRate(state)).toBeCloseTo(plain * (1 + PARKING_WINGS.left.rateBonus));
    state.wings = 2;
    expect(parkingRate(state)).toBeCloseTo(plain * (1 + PARKING_WINGS.left.rateBonus + PARKING_WINGS.right.rateBonus));
    expect(arrivals(state).billMultiplier).toBeGreaterThan(plainBill);
  });
});

import { describe, expect, it } from 'vitest';
import {
  EXPENSE_IDS,
  SAVINGS,
  SAVINGS_IDS,
  baseIncomePerSecond,
  baseExpenseRate,
  buySavings,
  costScale,
  dayReceipt,
  expenseRate,
  expenseShares,
  incomeMultiplier,
  netMultiplier,
  newEconomy,
  prestige,
  savingsCost,
  upgradeHints,
} from '.';
import { createSave, parseSave, serializeSave } from '../save';

describe('expenses', () => {
  it('starts at the base shares with a net multiplier of 1', () => {
    const state = newEconomy();
    expect(baseExpenseRate()).toBeCloseTo(0.32);
    expect(expenseRate(state)).toBeCloseTo(0.32);
    expect(netMultiplier(state)).toBeCloseTo(1);
  });

  it('cuts the shares tier by tier down to the final values', () => {
    const state = newEconomy();
    state.savings.energy = 5;
    expect(expenseShares(state).electricity).toBeCloseTo(0.01);
    state.savings.utilities = 5;
    expect(expenseShares(state).gas).toBeCloseTo(0.015);
    expect(expenseShares(state).water).toBeCloseTo(0.01);
    state.savings.staff = 5;
    expect(expenseShares(state).wages).toBeCloseTo(0.13);
    expect(expenseRate(state)).toBeCloseTo(0.165);
    expect(netMultiplier(state)).toBeCloseTo(0.835 / 0.68);
    state.savings.staff = 2;
    expect(expenseShares(state).wages).toBeCloseTo(0.2 - 0.07 * (2 / 5));
  });

  it('raises the income with the savings', () => {
    const state = newEconomy();
    const before = baseIncomePerSecond(state);
    state.savings.staff = 5;
    expect(baseIncomePerSecond(state)).toBeGreaterThan(before);
    expect(incomeMultiplier(state)).toBeCloseTo(netMultiplier(state));
  });

  it('builds a receipt whose lines add up', () => {
    const state = newEconomy();
    const plain = dayReceipt(680, state);
    expect(plain.gross).toBeCloseTo(1000);
    expect(plain.lines.wages).toBeCloseTo(200);
    expect(plain.lines.electricity).toBeCloseTo(50);
    expect(plain.net).toBe(680);
    expect(plain.savedBySavings).toBeCloseTo(0);

    state.savings.staff = 5;
    state.savings.energy = 3;
    const receipt = dayReceipt(680, state);
    const lineSum = EXPENSE_IDS.reduce((sum, id) => sum + receipt.lines[id], 0);
    expect(receipt.gross - lineSum).toBeCloseTo(receipt.net);
    expect(receipt.savedBySavings).toBeGreaterThan(0);
    expect(receipt.savedBySavings).toBeCloseTo(receipt.gross * (0.32 - expenseRate(state)));
  });

  it('buys one tier at a time and stops at the top', () => {
    const state = newEconomy();
    expect(buySavings(state, 'energy')).toBe(false);
    state.money = 1e30;
    for (let tier = 0; tier < 5; tier++) {
      expect(savingsCost(state, 'energy')).toBeCloseTo(SAVINGS.energy.costs[tier] * costScale(state), 3);
      expect(buySavings(state, 'energy')).toBe(true);
    }
    expect(state.savings.energy).toBe(5);
    expect(savingsCost(state, 'energy')).toBe(Infinity);
    expect(buySavings(state, 'energy')).toBe(false);
  });

  it('hints an affordable tier and starts over with a franchise', () => {
    const state = newEconomy();
    expect(upgradeHints(state).has('energy')).toBe(false);
    state.money = SAVINGS.energy.costs[0] * costScale(state);
    expect(upgradeHints(state).has('energy')).toBe(true);
    for (const id of SAVINGS_IDS) state.savings[id] = 3;
    expect(prestige(state).savings).toEqual({ energy: 0, utilities: 0, staff: 0 });
  });

  it('saves and repairs the tiers', () => {
    const state = newEconomy();
    state.savings = { energy: 2, utilities: 5, staff: 1 };
    expect(parseSave(serializeSave(createSave(state, 0)))?.economy.savings).toEqual(state.savings);
    const broken = JSON.parse(serializeSave(createSave(state, 0)));
    broken.economy.savings = { energy: 99, utilities: -3, staff: 'x' };
    expect(parseSave(JSON.stringify(broken))?.economy.savings).toEqual({ energy: 5, utilities: 0, staff: 0 });
    delete broken.economy.savings;
    expect(parseSave(JSON.stringify(broken))?.economy.savings).toEqual({ energy: 0, utilities: 0, staff: 0 });
  });
});

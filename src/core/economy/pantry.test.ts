import { describe, expect, it } from 'vitest';
import {
  ADS,
  PANTRY,
  adRestock,
  canAdRestock,
  advanceTime,
  autoOrderActive,
  baseIncomePerSecond,
  buySupplier,
  canRestock,
  costScale,
  earningsOver,
  freshMultiplier,
  incomePerSecond,
  newEconomy,
  pantryCapacity,
  passTime,
  prestige,
  restock,
  restockCost,
  setAutoOrder,
  supplierUpgradeCost,
  upgradeHints,
  type EconomyState,
} from './index';
import { parseSave, createSave, serializeSave } from '../save';
import { planNotifications } from '../notifications';

// A restaurant with its second dish on the menu, so the pantry is open.
function opened(): EconomyState {
  const state = newEconomy();
  state.dishLevels[1] = 1;
  state.sectionLevels.entrance = 20;
  return state;
}

describe('pantry', () => {
  it('stays closed until the second dish is on the menu', () => {
    const state = newEconomy();
    state.money = 1e9;
    expect(canRestock(state)).toBe(false);
    expect(restock(state)).toBe(false);
    expect(buySupplier(state)).toBe(false);
  });

  it('gives the first restock for free and charges for the next ones', () => {
    const state = opened();
    expect(restockCost(state)).toBe(0);
    expect(restock(state)).toBe(true);
    expect(state.pantry.stockSeconds).toBe(pantryCapacity(state));
    expect(state.money).toBe(0);
    passTime(state, 1800);
    const cost = restockCost(state);
    expect(cost).toBeGreaterThan(0);
    expect(restock(state)).toBe(false);
    state.money = cost;
    expect(restock(state)).toBe(true);
    expect(state.money).toBeCloseTo(0);
  });

  it('prices a restock at a share of the extra income it brings', () => {
    const state = opened();
    state.pantry.starterUsed = true;
    const extra = PANTRY.freshBonus * baseIncomePerSecond(state) * pantryCapacity(state);
    expect(restockCost(state)).toBeCloseTo(extra * PANTRY.restockCostFraction);
    // Always worth it: the bonus pays back more than the stock costs.
    expect(extra - restockCost(state)).toBeGreaterThan(0);
  });

  it('counts a nearly full pantry as full', () => {
    const state = opened();
    state.pantry.stockSeconds = pantryCapacity(state) * 0.97;
    expect(canRestock(state)).toBe(false);
    state.pantry.stockSeconds = pantryCapacity(state) * 0.5;
    expect(canRestock(state)).toBe(true);
  });

  it('raises income while stocked and falls back to the normal price when empty', () => {
    const state = opened();
    const plain = incomePerSecond(state);
    expect(freshMultiplier(state)).toBe(1);
    state.pantry.stockSeconds = 100;
    expect(incomePerSecond(state)).toBeCloseTo(plain * (1 + PANTRY.freshBonus));
  });

  it('earns the bonus only over the stocked part of the time', () => {
    const state = opened();
    const base = baseIncomePerSecond(state);
    state.pantry.stockSeconds = 600;
    expect(earningsOver(state, 1000)).toBeCloseTo(base * (1000 + 600 * PANTRY.freshBonus));
    // Offline: the stock runs out while away, the rest is plain.
    const before = state.money;
    advanceTime(state, 1000);
    expect(state.money - before).toBeCloseTo(base * (1000 + 600 * PANTRY.freshBonus));
    expect(state.pantry.stockSeconds).toBe(0);
  });

  it('combines with Rush over their own stretches', () => {
    const state = opened();
    const base = baseIncomePerSecond(state);
    state.pantry.stockSeconds = 400;
    state.rushSeconds = 200;
    const r = ADS.rushMultiplier - 1;
    const f = PANTRY.freshBonus;
    // 0-200 both, 200-400 fresh only, 400-1000 plain.
    expect(earningsOver(state, 1000)).toBeCloseTo(base * (200 * (1 + r) * (1 + f) + 200 * (1 + f) + 600));
  });

  it('upgrades the supplier one tier at a time in the city cost scale', () => {
    const state = opened();
    expect(pantryCapacity(state)).toBe(PANTRY.suppliers[0].capacitySeconds);
    state.money = 1e30;
    const cost = supplierUpgradeCost(state);
    expect(cost).toBeCloseTo(PANTRY.suppliers[1].cost * costScale(state));
    expect(buySupplier(state)).toBe(true);
    expect(pantryCapacity(state)).toBe(PANTRY.suppliers[1].capacitySeconds);
    while (buySupplier(state));
    expect(state.pantry.supplier).toBe(PANTRY.suppliers.length - 1);
    expect(supplierUpgradeCost(state)).toBe(Infinity);
  });

  it('makes a supplier discount cheaper restocks', () => {
    const state = opened();
    state.pantry.starterUsed = true;
    const full = restockCost(state) / pantryCapacity(state);
    state.pantry.supplier = 2;
    expect(restockCost(state) / pantryCapacity(state)).toBeCloseTo(full * (1 - PANTRY.suppliers[2].discount));
  });

  it('offers auto-order only at the top tier and keeps the pantry stocked without costing money', () => {
    const state = opened();
    expect(setAutoOrder(state, true)).toBe(false);
    state.pantry.supplier = PANTRY.autoOrderTier;
    expect(setAutoOrder(state, true)).toBe(true);
    expect(autoOrderActive(state)).toBe(true);
    const base = baseIncomePerSecond(state);
    const gain = earningsOver(state, 1000) / (base * 1000);
    expect(gain).toBeGreaterThan(1);
    expect(gain).toBeLessThan(1 + PANTRY.freshBonus);
    state.money = 0;
    advanceTime(state, 86400);
    expect(state.money).toBeGreaterThan(0);
    expect(state.pantry.stockSeconds).toBe(pantryCapacity(state));
  });

  it('starts over with a franchise but remembers the starter crate and the auto-order choice', () => {
    const state = opened();
    state.pantry = { stockSeconds: 500, supplier: 4, autoOrder: true, starterUsed: true };
    state.dishLevels.fill(1);
    state.runReputation = 1e30;
    const next = prestige(state);
    expect(next.pantry).toEqual({ stockSeconds: 0, supplier: 0, autoOrder: true, starterUsed: true });
    expect(autoOrderActive(next)).toBe(false);
  });

  it('is saved and repaired', () => {
    const state = opened();
    state.pantry = { stockSeconds: 900, supplier: 2, autoOrder: false, starterUsed: true };
    const loaded = parseSave(serializeSave(createSave(state, 0)))!;
    expect(loaded.economy.pantry).toEqual(state.pantry);
    const broken = JSON.parse(serializeSave(createSave(state, 0)));
    broken.economy.pantry = { stockSeconds: 1e12, supplier: 99, autoOrder: 'yes', starterUsed: 1 };
    const repaired = parseSave(JSON.stringify(broken))!.economy.pantry;
    expect(repaired.supplier).toBe(PANTRY.suppliers.length - 1);
    expect(repaired.stockSeconds).toBe(PANTRY.suppliers[PANTRY.suppliers.length - 1].capacitySeconds);
    expect(repaired.autoOrder).toBe(false);
    expect(repaired.starterUsed).toBe(false);
    // Older saves have none.
    delete broken.economy.pantry;
    expect(parseSave(JSON.stringify(broken))!.economy.pantry).toEqual({ stockSeconds: 0, supplier: 0, autoOrder: false, starterUsed: false });
  });

  it('is hinted when nearly empty and affordable', () => {
    const state = opened();
    state.pantry.starterUsed = true;
    state.money = restockCost(state) * 2;
    expect(upgradeHints(state).has('pantry')).toBe(true);
    state.pantry.stockSeconds = pantryCapacity(state) * 0.5;
    expect(upgradeHints(state).has('pantry')).toBe(false);
  });

  it('plans a reminder for when the stock runs out, but not with auto-order', () => {
    const state = opened();
    state.pantry.stockSeconds = 3 * 3600;
    state.pantry.supplier = 2;
    const now = new Date(2026, 10, 7, 10).getTime();
    expect(planNotifications(state, now).some((n) => n.kind === 'pantryEmpty')).toBe(true);
    state.pantry.supplier = PANTRY.autoOrderTier;
    state.pantry.autoOrder = true;
    expect(planNotifications(state, now).some((n) => n.kind === 'pantryEmpty')).toBe(false);
  });
});

describe('pantry ad restock', () => {
  it('is offered only when a restock would cost money, and takes none', () => {
    const state = opened();
    // The starter crate is free anyway.
    expect(canAdRestock(state)).toBe(false);
    expect(adRestock(state)).toBe(false);
    restock(state);
    // Full: nothing to restock.
    expect(canAdRestock(state)).toBe(false);
    passTime(state, 1800);
    expect(restockCost(state)).toBeGreaterThan(0);
    expect(canAdRestock(state)).toBe(true);
    state.money = 0;
    expect(adRestock(state)).toBe(true);
    expect(state.money).toBe(0);
    expect(state.pantry.stockSeconds).toBe(pantryCapacity(state));
    expect(canAdRestock(state)).toBe(false);
  });

  it('is not offered with a closed pantry or auto-order', () => {
    expect(canAdRestock(newEconomy())).toBe(false);
    const state = opened();
    state.pantry.starterUsed = true;
    state.pantry.supplier = PANTRY.autoOrderTier;
    state.pantry.autoOrder = true;
    expect(canAdRestock(state)).toBe(false);
  });
});

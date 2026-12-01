import { describe, expect, it } from 'vitest';
import {
  CONSUMABLE_IDS,
  ONE_TIME_IDS,
  PRODUCT_IDS,
  SHOP,
  baseIncomePerSecond,
  franchiseOfferActive,
  franchiseOfferSeconds,
  grantConsumable,
  grantPurchase,
  floorIncome,
  isConsumable,
  kitValueMultiplier,
  payoutIncome,
  newEconomy,
  prestige,
  rememberToken,
  startFranchiseOffer,
  tokenGranted,
} from '.';
import { createSave, parseSave, serializeSave } from '../save';

const NOW = Date.UTC(2026, 11, 1, 12, 0, 0);

describe('shop products', () => {
  it('splits the ids into one-time and consumable products, and keeps owned flags for one-time ones only', () => {
    expect(PRODUCT_IDS.length).toBe(ONE_TIME_IDS.length + CONSUMABLE_IDS.length);
    expect(CONSUMABLE_IDS.some((id) => (ONE_TIME_IDS as readonly string[]).includes(id))).toBe(false);
    const state = newEconomy();
    expect(Object.keys(state.purchases).sort()).toEqual([...ONE_TIME_IDS].sort());
    expect(isConsumable('rush_day')).toBe(true);
    expect(isConsumable('no_ads')).toBe(false);
  });

  it('pays out each consumable again and again', () => {
    const state = newEconomy();
    const base = payoutIncome(state);
    state.money = 0;
    expect(grantConsumable(state, 'chef_cards_small').cards).toBe(10);
    expect(grantConsumable(state, 'chef_cards_big').cards).toBe(40);
    expect(grantConsumable(state, 'chef_cards_small').cards).toBe(10);
    expect(state.chefs.pool).toBe(60);
    const rush = grantConsumable(state, 'rush_day');
    expect(rush.rush).toBe(24 * 3600);
    expect(state.rushSeconds).toBe(24 * 3600);
    grantConsumable(state, 'rush_day');
    expect(state.rushSeconds).toBe(48 * 3600);
    const crate = grantConsumable(state, 'cash_crate');
    expect(crate.money).toBeCloseTo(8 * 3600 * base);
    expect(state.money).toBeCloseTo(crate.money);
  });

  it('pays out the franchise kit once: cards, Rush and income', () => {
    const state = newEconomy();
    const granted = grantPurchase(state, 'franchise_kit');
    expect(granted?.cards).toBe(SHOP.franchiseKit.cards);
    expect(granted?.rush).toBe(SHOP.franchiseKit.rush);
    expect(granted?.money).toBeCloseTo(SHOP.franchiseKit.money * payoutIncome(newEconomy()));
    expect(state.purchases.franchise_kit).toBe(true);
    expect(grantPurchase(state, 'franchise_kit')).toBeNull();
    expect(state.chefs.pool).toBe(SHOP.franchiseKit.cards);
  });

  it('remembers paid-out purchase tokens, capped to the most recent ones', () => {
    const state = newEconomy();
    expect(tokenGranted(state, 'a')).toBe(false);
    rememberToken(state, 'a');
    rememberToken(state, 'a');
    expect(tokenGranted(state, 'a')).toBe(true);
    expect(state.grantedTokens).toEqual(['a']);
    for (let i = 0; i < SHOP.tokenMemory + 10; i++) rememberToken(state, `t${i}`);
    expect(state.grantedTokens.length).toBe(SHOP.tokenMemory);
    expect(tokenGranted(state, 'a')).toBe(false);
    expect(tokenGranted(state, `t${SHOP.tokenMemory + 9}`)).toBe(true);
  });
});

describe('cash in purchases', () => {
  it('counts the larger of the base income and a reference income, and the starter pack, kit and crate use it', () => {
    const fresh = newEconomy();
    expect(payoutIncome(fresh)).toBe(floorIncome(0));
    expect(floorIncome(0)).toBeGreaterThan(baseIncomePerSecond(fresh) * 100);
    const crate = grantConsumable(newEconomy(), 'cash_crate');
    expect(crate.money).toBeCloseTo(SHOP.packs.cash_crate.money * payoutIncome(fresh));
    expect(grantPurchase(newEconomy(), 'starter_pack')?.money).toBeCloseTo(SHOP.starter.money * payoutIncome(fresh));
    // A later city's floor is higher, also past the listed cities.
    for (let city = 1; city < SHOP.incomeFloor.at8min.length + 4; city++) expect(floorIncome(city)).toBeGreaterThan(floorIncome(city - 1));
    expect(payoutIncome(newEconomy(40, 0, 3))).toBe(floorIncome(3));
  });

  it('never goes below the real income of a strong restaurant', () => {
    const strong = newEconomy();
    for (const id of Object.keys(strong.sectionLevels) as (keyof typeof strong.sectionLevels)[]) strong.sectionLevels[id] = 200;
    strong.dishLevels = strong.dishLevels.map(() => 100);
    expect(payoutIncome(strong)).toBe(baseIncomePerSecond(strong));
  });

  it('shows the kit as worth more than its price, from config, rounded down to a tenth', () => {
    const price = SHOP.priceUsd;
    const worth =
      (SHOP.franchiseKit.cards * price.chef_cards_big) / SHOP.packs.chef_cards_big.cards +
      (SHOP.franchiseKit.rush * price.rush_day) / SHOP.packs.rush_day.rush +
      (SHOP.franchiseKit.money * price.cash_crate) / SHOP.packs.cash_crate.money;
    expect(kitValueMultiplier()).toBeLessThanOrEqual(worth / price.franchise_kit);
    expect(kitValueMultiplier()).toBeGreaterThan(worth / price.franchise_kit - 0.1);
    expect(kitValueMultiplier()).toBeGreaterThanOrEqual(2.5);
    expect(Math.round(kitValueMultiplier() * 10)).toBeCloseTo(kitValueMultiplier() * 10);
  });
});

describe('franchise kit offer', () => {
  it('starts only with the very first franchise and lasts 48 real hours', () => {
    const state = newEconomy();
    expect(franchiseOfferActive(state, NOW)).toBe(false);
    state.runReputation = 1e12;
    const next = prestige(state, null, NOW);
    expect(next.franchiseOfferEnds).toBe(NOW + 48 * 3600 * 1000);
    expect(franchiseOfferActive(next, NOW + 1000)).toBe(true);
    expect(franchiseOfferSeconds(next, NOW + 1000)).toBe(48 * 3600 - 1);
    expect(franchiseOfferActive(next, NOW + 48 * 3600 * 1000 + 1)).toBe(false);
    expect(franchiseOfferSeconds(next, NOW + 49 * 3600 * 1000)).toBe(0);
    // A second franchise neither restarts nor moves it.
    next.stars = 5;
    next.runReputation = 1e12;
    expect(prestige(next, null, NOW + 3600 * 1000).franchiseOfferEnds).toBe(next.franchiseOfferEnds);
  });

  it('is not offered to a save that already has stars, and not again once bought', () => {
    const veteran = newEconomy(7);
    veteran.runReputation = 1e12;
    expect(prestige(veteran, null, NOW).franchiseOfferEnds).toBe(0);
    startFranchiseOffer(veteran, NOW);
    expect(franchiseOfferActive(veteran, NOW + 1)).toBe(true);
    grantPurchase(veteran, 'franchise_kit');
    expect(franchiseOfferActive(veteran, NOW + 1)).toBe(false);
    const fresh = newEconomy();
    fresh.purchases.franchise_kit = true;
    startFranchiseOffer(fresh, NOW);
    expect(fresh.franchiseOfferEnds).toBe(0);
  });

  it('survives a save and a franchise with its tokens, and is repaired', () => {
    const state = newEconomy();
    startFranchiseOffer(state, NOW);
    rememberToken(state, 'tok-1');
    const loaded = parseSave(serializeSave(createSave(state, 1)));
    expect(loaded?.economy.franchiseOfferEnds).toBe(state.franchiseOfferEnds);
    expect(loaded?.economy.grantedTokens).toEqual(['tok-1']);
    const raw = JSON.parse(serializeSave(createSave(state, 1)));
    delete raw.economy.franchiseOfferEnds;
    raw.economy.grantedTokens = ['ok', 5, '', null];
    const repaired = parseSave(JSON.stringify(raw));
    expect(repaired?.economy.franchiseOfferEnds).toBe(0);
    expect(repaired?.economy.grantedTokens).toEqual(['ok']);
    raw.economy.franchiseOfferEnds = NOW;
    raw.economy.purchases.franchise_kit = true;
    expect(parseSave(JSON.stringify(raw))?.economy.franchiseOfferEnds).toBe(0);
    state.runReputation = 1e12;
    expect(prestige(state, null, NOW).grantedTokens).toEqual(['tok-1']);
  });
});

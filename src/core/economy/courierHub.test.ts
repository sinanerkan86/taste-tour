import { describe, expect, it } from 'vitest';
import {
  CATERING_FLAVORS,
  COURIER_HUB,
  DELIVERY,
  SECTION_IDS,
  activeIncomePerSecond,
  buyHubLevels,
  canOpenHub,
  cateringIncomePerSecond,
  cateringPayout,
  cateringSeconds,
  convoySize,
  costScale,
  courierRate,
  deliveryBillFraction,
  deliveryFlow,
  hubBuyPlan,
  hubRateMultiplier,
  incomeBreakdown,
  incomePerSecond,
  levelCost,
  newCatering,
  newEconomy,
  prestige,
  sectionCostScale,
  stepCatering,
  takeCatering,
  upgradeHints,
  type EconomyState,
} from '.';
import { createSave, parseSave, serializeSave } from '../save';

// A restaurant with delivery open at the level the hub needs and a kitchen that has capacity to spare.
function deliveringRestaurant(): EconomyState {
  const state = newEconomy();
  for (const id of SECTION_IDS) state.sectionLevels[id] = 10;
  state.sectionLevels.kitchen = 80;
  state.deliveryLevel = COURIER_HUB.requiresDeliveryLevel;
  return state;
}

// A random source that always returns the same number.
const always = (value: number) => () => value;

describe('courier hub', () => {
  it('starts closed and changes nothing', () => {
    const state = deliveringRestaurant();
    expect(state.hubLevel).toBe(0);
    expect(hubRateMultiplier(state)).toBe(1);
    expect(deliveryBillFraction(state)).toBe(DELIVERY.billFraction);
    expect(cateringPayout(state)).toBe(0);
    expect(cateringIncomePerSecond(state)).toBe(0);
    expect(activeIncomePerSecond(state)).toBeCloseTo(incomePerSecond(state));
  });

  it('needs delivery at the required level before it can be opened', () => {
    const state = deliveringRestaurant();
    state.money = 1e30;
    state.deliveryLevel = COURIER_HUB.requiresDeliveryLevel - 1;
    expect(canOpenHub(state)).toBe(false);
    expect(buyHubLevels(state, 1)).toBe(0);
    expect(state.hubLevel).toBe(0);
    state.deliveryLevel = COURIER_HUB.requiresDeliveryLevel;
    expect(canOpenHub(state)).toBe(true);
    expect(buyHubLevels(state, 1)).toBe(1);
    expect(state.hubLevel).toBe(1);
  });

  it('opens at the unlock cost and then levels along its curve', () => {
    const state = deliveringRestaurant();
    expect(hubBuyPlan(state, 1).cost).toBeCloseTo(COURIER_HUB.unlockCost * costScale(state));
    state.money = 1e30;
    buyHubLevels(state, 1);
    const next = hubBuyPlan(state, 1);
    expect(next.cost).toBeCloseTo(levelCost(COURIER_HUB.baseCost, COURIER_HUB.costGrowth, 1) * sectionCostScale(state));
    expect(buyHubLevels(state, 10)).toBe(10);
    expect(state.hubLevel).toBe(11);
  });

  it('adds scooters and bigger orders with each level, up to a cap', () => {
    const state = deliveringRestaurant();
    const base = courierRate(state);
    state.hubLevel = 10;
    expect(hubRateMultiplier(state)).toBeCloseTo(1 + COURIER_HUB.rateBonusPerLevel * 10);
    expect(courierRate(state)).toBeGreaterThan(base);
    expect(deliveryBillFraction(state)).toBeGreaterThan(DELIVERY.billFraction);
    state.hubLevel = 10000;
    expect(hubRateMultiplier(state)).toBe(1 + COURIER_HUB.maxRateBonus);
    expect(deliveryBillFraction(state)).toBeCloseTo(COURIER_HUB.maxBillFraction);
  });

  it('only helps as far as the kitchen has capacity for delivery', () => {
    const roomy = deliveringRestaurant();
    const full = deliveringRestaurant();
    full.sectionLevels.kitchen = 1;
    roomy.hubLevel = full.hubLevel = 20;
    expect(deliveryFlow(roomy).limitedBy).toBe('couriers');
    expect(deliveryFlow(full).limitedBy).toBe('kitchen');
    expect(deliveryFlow(full).ordersPerSecond).toBeLessThanOrEqual(deliveryFlow(full).kitchenSpare + 1e-12);
  });

  it('pins the hub effect on the delivery flow at a fixed state', () => {
    const state = deliveringRestaurant();
    const none = deliveryFlow(state);
    // Without a hub the couriers are the limit, with room in the kitchen.
    expect(none.limitedBy).toBe('couriers');
    state.hubLevel = 10;
    const some = deliveryFlow(state);
    // Courier rate grows by exactly the multiplier; the kitchen's spare capacity is untouched, and the orders
    // taken out never pass it.
    expect(some.courierRate).toBeCloseTo(none.courierRate * hubRateMultiplier(state));
    expect(some.kitchenSpare).toBeCloseTo(none.kitchenSpare);
    expect(some.ordersPerSecond).toBeCloseTo(Math.min(some.courierRate, some.kitchenSpare));
    // Delivery income grows by the orders ratio times the bigger bill share, nothing more.
    const incomeNone = incomeBreakdown(newWithHub(0)).delivery;
    const incomeSome = incomeBreakdown(state).delivery;
    const expected = (some.ordersPerSecond / none.ordersPerSecond) * (deliveryBillFraction(state) / DELIVERY.billFraction);
    expect(incomeSome / incomeNone).toBeCloseTo(expected);
    // A maxed hub at most multiplies delivery by (1 + max rate bonus) x (max bill share / base bill share).
    state.hubLevel = 10000;
    const bound = (1 + COURIER_HUB.maxRateBonus) * (COURIER_HUB.maxBillFraction / DELIVERY.billFraction);
    expect(incomeBreakdown(state).delivery / incomeNone).toBeLessThanOrEqual(bound + 1e-9);
  });

  it('raises the income of a restaurant with kitchen capacity', () => {
    const state = deliveringRestaurant();
    const before = incomePerSecond(state);
    state.hubLevel = 20;
    expect(incomePerSecond(state)).toBeGreaterThan(before);
  });

  it('starts over with a franchise', () => {
    const state = deliveringRestaurant();
    state.hubLevel = 12;
    state.money = 1e40;
    state.lifetimeEarnings = 1e40;
    state.runEarnings = 1e40;
    state.runReputation = 1e30;
    expect(prestige(state, null).hubLevel).toBe(0);
  });

  it('is saved and repaired', () => {
    const state = deliveringRestaurant();
    state.hubLevel = 7;
    const loaded = parseSave(serializeSave(createSave(state, 1000, [])));
    expect(loaded?.economy.hubLevel).toBe(7);
    // A bad value is not trusted, and without delivery there is no hub.
    const broken = JSON.parse(serializeSave(createSave(state, 1000, [])));
    broken.economy.hubLevel = -4;
    expect(parseSave(JSON.stringify(broken))?.economy.hubLevel).toBe(0);
    broken.economy.hubLevel = 5;
    broken.economy.deliveryLevel = 0;
    expect(parseSave(JSON.stringify(broken))?.economy.hubLevel).toBe(0);
  });

  it('hints at the hub when the money covers it', () => {
    const state = deliveringRestaurant();
    state.money = 0;
    expect(upgradeHints(state).has('hub')).toBe(false);
    state.money = 1e30;
    expect(upgradeHints(state).has('hub')).toBe(true);
    state.deliveryLevel = 1;
    expect(upgradeHints(state).has('hub')).toBe(false);
  });
});

describe('catering orders', () => {
  const { catering } = COURIER_HUB;

  it('first order comes after the first gap, only while the doors are open', () => {
    const board = newCatering();
    expect(stepCatering(board, catering.firstGapSeconds * 2, false, always(0))).toBeNull();
    expect(board.order).toBeNull();
    expect(stepCatering(board, catering.firstGapSeconds - 1, true, always(0))).toBeNull();
    expect(stepCatering(board, 2, true, always(0))).toBe('appeared');
    expect(board.order?.secondsLeft).toBe(catering.expireSeconds);
    expect(CATERING_FLAVORS).toContain(board.order?.flavor);
  });

  it('an ignored order expires without penalty and the next one follows after a gap', () => {
    const board = newCatering();
    stepCatering(board, catering.firstGapSeconds, true, always(0));
    expect(board.order).not.toBeNull();
    expect(stepCatering(board, catering.expireSeconds - 1, true, always(0))).toBeNull();
    expect(stepCatering(board, 2, true, always(0))).toBe('expired');
    expect(board.order).toBeNull();
    expect(board.countdown).toBeCloseTo(catering.gapSeconds.min);
    expect(stepCatering(board, catering.gapSeconds.min + 1, true, always(0))).toBe('appeared');
  });

  it('the clock waits while closed', () => {
    const board = newCatering();
    stepCatering(board, catering.firstGapSeconds, true, always(0));
    const left = board.order!.secondsLeft;
    stepCatering(board, 100, false, always(0));
    expect(board.order!.secondsLeft).toBe(left);
  });

  it('taking an order clears the board and sets the next gap within the range', () => {
    const board = newCatering();
    stepCatering(board, catering.firstGapSeconds, true, always(0));
    expect(takeCatering(board, always(1))).not.toBeNull();
    expect(board.order).toBeNull();
    expect(board.countdown).toBeCloseTo(catering.gapSeconds.max);
    expect(takeCatering(board)).toBeNull();
  });

  it('does not repeat the same flavour twice in a row', () => {
    const board = newCatering();
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      stepCatering(board, 1000, true, always(0));
      seen.push(board.order!.flavor);
      takeCatering(board, always(0));
    }
    seen.slice(1).forEach((flavor, i) => expect(flavor).not.toBe(seen[i]));
  });

  it('pays seconds of income that grow with the hub level, doubled by an ad', () => {
    const state = deliveringRestaurant();
    expect(cateringPayout(state)).toBe(0);
    state.hubLevel = 1;
    const one = cateringPayout(state);
    expect(one).toBeCloseTo(cateringSeconds(1) * incomePerSecond(state));
    state.hubLevel = 30;
    expect(cateringPayout(state)).toBeGreaterThan(one);
    expect(cateringPayout(state, true)).toBeCloseTo(cateringPayout(state) * catering.adMultiplier);
    expect(cateringSeconds(10000)).toBe(catering.maxSeconds);
  });

  it('counts toward the average income while the game is open', () => {
    const state = deliveringRestaurant();
    state.hubLevel = 10;
    expect(cateringIncomePerSecond(state)).toBeGreaterThan(0);
    expect(activeIncomePerSecond(state)).toBeGreaterThan(incomePerSecond(state));
  });

  it('sends three to five scooters', () => {
    for (const level of [1, 20, 100]) {
      for (const roll of [0, 0.5, 0.99]) {
        const size = convoySize(level, always(roll));
        expect(size).toBeGreaterThanOrEqual(catering.convoy.min);
        expect(size).toBeLessThanOrEqual(catering.convoy.max);
      }
    }
  });
});

function newWithHub(level: number): EconomyState {
  const state = deliveringRestaurant();
  state.hubLevel = level;
  return state;
}

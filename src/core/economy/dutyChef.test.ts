import { describe, expect, it } from 'vitest';
import {
  CHEF,
  CHEFS,
  CHEF_IDS,
  FIRST_CHEF_IDS,
  SECOND_CHEF_IDS,
  advanceSchool,
  arrivals,
  baristaPayout,
  busPayout,
  cafeIncomePerSecond,
  cateringPayout,
  chefAvailable,
  chefLock,
  chefOfCity,
  chefsNeedAttention,
  classSeconds,
  courierRate,
  dayReceipt,
  drainPantry,
  dutyKitchenBonus,
  expenseRate,
  firstChefOf,
  freshCoverage,
  highestChef,
  incomePerSecond,
  levelUpChef,
  newEconomy,
  newSignature,
  pantryTimeLeft,
  parkingRate,
  prestige,
  schoolGraduated,
  sectionRates,
  setDutyChef,
  signaturePayout,
  signatureSeconds,
  stepSignature,
  takeSignature,
  terraceRate,
  type ChefId,
  type EconomyState,
} from '.';
import { createSave, parseSave, serializeSave } from '../save';

describe('chef on duty', () => {
  it('takes the first recruited chef automatically and can be changed to another recruited chef', () => {
    const state = newEconomy();
    state.city = 2;
    state.chefs.pool = 20;
    expect(state.chefs.dutyChef).toBeNull();
    expect(setDutyChef(state, 'selim')).toBe(false);
    levelUpChef(state, 'giulia');
    expect(state.chefs.dutyChef).toBe('giulia');
    levelUpChef(state, 'selim');
    expect(state.chefs.dutyChef).toBe('giulia');
    expect(setDutyChef(state, 'selim')).toBe(true);
    expect(state.chefs.dutyChef).toBe('selim');
    expect(setDutyChef(state, 'amelie')).toBe(false);
  });

  it('adds 4% kitchen speed per level on top of the chef skill', () => {
    const state = newEconomy();
    const kitchen = sectionRates(state).kitchen;
    state.chefs.levels.giulia = 2;
    state.chefs.dutyChef = 'giulia';
    expect(dutyKitchenBonus(state.chefs)).toBeCloseTo(2 * CHEF.duty.kitchenPerLevel);
    expect(sectionRates(state).kitchen).toBeCloseTo(kitchen * (1 + 2 * CHEFS.giulia.perLevel + 2 * CHEF.duty.kitchenPerLevel));
    // Any chef on duty adds up to +20% at level 5, whatever their own skill is.
    state.chefs.levels.selim = 5;
    state.chefs.dutyChef = 'selim';
    expect(sectionRates(state).kitchen).toBeCloseTo(kitchen * (1 + 2 * CHEFS.giulia.perLevel + 0.2));
    state.chefs.dutyChef = null;
    expect(sectionRates(state).kitchen).toBeCloseTo(kitchen * (1 + 2 * CHEFS.giulia.perLevel));
  });

  it('keeps the chef on duty through a franchise', () => {
    const state = newEconomy();
    state.chefs.levels.selim = 3;
    state.chefs.dutyChef = 'selim';
    state.dishLevels = state.dishLevels.map(() => 1);
    state.runReputation = 1e15;
    expect(prestige(state).chefs.dutyChef).toBe('selim');
  });

  it('is saved, and repaired: only a recruited chef can be on duty', () => {
    const state = newEconomy();
    state.chefs.levels.kenji = 2;
    state.chefs.dutyChef = 'kenji';
    expect(parseSave(serializeSave(createSave(state, 0)))!.economy.chefs.dutyChef).toBe('kenji');
    const raw = JSON.parse(serializeSave(createSave(state, 0)));
    raw.economy.chefs.dutyChef = 'selim';
    expect(parseSave(JSON.stringify(raw))!.economy.chefs.dutyChef).toBeNull();
    raw.economy.chefs.dutyChef = 'nobody';
    expect(parseSave(JSON.stringify(raw))!.economy.chefs.dutyChef).toBeNull();
  });

  it('puts the highest-level chef on duty once for saves from before the head chef', () => {
    const state = newEconomy();
    state.chefs.levels.selim = 1;
    state.chefs.levels.karim = 3;
    expect(highestChef(state.chefs)).toBe('karim');
    const raw = JSON.parse(serializeSave(createSave(state, 0)));
    delete raw.economy.chefs.dutyChef;
    expect(parseSave(JSON.stringify(raw))!.economy.chefs.dutyChef).toBe('karim');
    // Nobody recruited: nobody on duty.
    const empty = JSON.parse(serializeSave(createSave(newEconomy(), 0)));
    delete empty.economy.chefs.dutyChef;
    expect(parseSave(JSON.stringify(empty))!.economy.chefs.dutyChef).toBeNull();
  });
});

describe('signature plate', () => {
  it('pays 15 seconds of income plus 5 per chef level', () => {
    const state = newEconomy();
    expect(signaturePayout(state)).toBe(0);
    state.chefs.levels.selim = 3;
    state.chefs.dutyChef = 'selim';
    expect(signatureSeconds(3)).toBe(15 + 3 * 5);
    expect(signaturePayout(state)).toBeCloseTo(30 * incomePerSecond(state));
  });

  it('comes after 3 to 5 minutes, waits 30 seconds and goes again', () => {
    const plate = newSignature();
    expect(stepSignature(plate, 149, true, true)).toBeNull();
    expect(stepSignature(plate, 2, true, true)).toBe('appeared');
    expect(plate.secondsLeft).toBe(CHEF.duty.signature.expireSeconds);
    expect(stepSignature(plate, 29, true, true)).toBeNull();
    expect(stepSignature(plate, 2, true, true, () => 0)).toBe('expired');
    expect(plate.countdown).toBe(CHEF.duty.signature.gapSeconds.min);
    plate.countdown = 1;
    stepSignature(plate, 2, true, true);
    expect(takeSignature(plate, () => 1)).toBe(true);
    expect(plate.countdown).toBe(CHEF.duty.signature.gapSeconds.max);
    expect(takeSignature(plate)).toBe(false);
  });

  it('waits while the restaurant is closed and goes with the chef', () => {
    const plate = newSignature();
    expect(stepSignature(plate, 1000, false, true)).toBeNull();
    expect(plate.countdown).toBe(CHEF.duty.signature.firstGapSeconds);
    plate.secondsLeft = 10;
    expect(stepSignature(plate, 1, true, false)).toBe('expired');
    expect(plate.secondsLeft).toBe(0);
    expect(stepSignature(plate, 1000, true, false)).toBeNull();
  });
});

describe('second chefs', () => {
  it('has two chefs per city and twenty in all', () => {
    expect(FIRST_CHEF_IDS).toHaveLength(10);
    expect(SECOND_CHEF_IDS).toHaveLength(10);
    expect(new Set(CHEF_IDS).size).toBe(20);
    expect(chefOfCity(3)).toBe('karim');
    expect(firstChefOf('nour')).toBe('karim');
  });

  it('joins once the city is reached and the first chef is level 2, for the same cards', () => {
    const state = newEconomy();
    state.chefs.pool = 50;
    expect(chefLock(state, 'emre')).toEqual({ kind: 'first', chef: 'selim' });
    levelUpChef(state, 'selim');
    expect(chefAvailable(state, 'emre')).toBe(false);
    levelUpChef(state, 'selim');
    expect(chefAvailable(state, 'emre')).toBe(true);
    expect(levelUpChef(state, 'emre')).toBe(true);
    // The tour has not reached Rome.
    state.chefs.levels.giulia = 2;
    expect(chefLock(state, 'marco')).toEqual({ kind: 'city' });
    expect(levelUpChef(state, 'marco')).toBe(false);
    expect(state.chefs.pool).toBe(50 - 1 - 2 - 1);
  });

  it('counts in the attention badge', () => {
    const state = newEconomy();
    state.chefs.levels.selim = 5;
    state.chefs.pool = 100;
    // Emre can join, so the badge shows.
    expect(chefsNeedAttention(state)).toBe(true);
    state.chefs.levels.emre = 5;
    expect(chefsNeedAttention(state)).toBe(false);
    state.chefs.pool = 0;
    state.chefs.levels.emre = 0;
    expect(chefsNeedAttention(state)).toBe(false);
  });

  it('gives old saves level 0 for the new chefs', () => {
    const raw = JSON.parse(serializeSave(createSave(newEconomy(), 0)));
    for (const id of SECOND_CHEF_IDS) delete raw.economy.chefs.levels[id];
    const loaded = parseSave(JSON.stringify(raw))!.economy;
    for (const id of SECOND_CHEF_IDS) expect(loaded.chefs.levels[id]).toBe(0);
  });

  // Each second chef's skill is applied where its system computes its number.
  const withChef = (id: ChefId, level = 2, setup?: (state: EconomyState) => void): [EconomyState, EconomyState] => {
    const plain = newEconomy();
    plain.city = 5;
    plain.dishLevels = plain.dishLevels.map(() => 5);
    setup?.(plain);
    const chef = structuredClone(plain);
    chef.chefs.levels[id] = level;
    return [plain, chef];
  };

  it('Emre raises the cafe income', () => {
    const [plain, chef] = withChef('emre', 2, (s) => (s.cafeLevel = 5));
    expect(cafeIncomePerSecond(chef)).toBeCloseTo(cafeIncomePerSecond(plain) * 1.2);
  });

  it('Marco raises the courier rate', () => {
    const [plain, chef] = withChef('marco', 3, (s) => (s.deliveryLevel = 5));
    expect(courierRate(chef)).toBeCloseTo(courierRate(plain) * 1.3);
  });

  it('Chloe raises the terrace seating rate', () => {
    const [plain, chef] = withChef('chloe', 2, (s) => (s.terraceLevel = 5));
    expect(terraceRate(chef)).toBeCloseTo(terraceRate(plain) * 1.2);
    expect(sectionRates(chef).seating).toBeGreaterThan(sectionRates(plain).seating);
  });

  it('Nour takes a percentage point off the running costs per level, never below zero', () => {
    const [plain, chef] = withChef('nour', 3);
    expect(expenseRate(chef)).toBeCloseTo(expenseRate(plain) - 0.03);
    expect(incomePerSecond(chef)).toBeGreaterThan(incomePerSecond(plain));
    const receipt = dayReceipt(1000, chef);
    expect(receipt.lines.wages + receipt.lines.electricity + receipt.lines.gas + receipt.lines.water).toBeCloseTo(receipt.gross * expenseRate(chef));
    const free = structuredClone(plain);
    free.chefs.levels.nour = 100;
    expect(expenseRate(free)).toBe(0);
  });

  it('Arjun makes the pantry drain slower', () => {
    const [plain, chef] = withChef('arjun', 5, (s) => {
      s.pantry.stockSeconds = 1000;
    });
    drainPantry(plain, 100);
    drainPantry(chef, 100);
    expect(plain.pantry.stockSeconds).toBe(900);
    expect(chef.pantry.stockSeconds).toBeCloseTo(1000 - 100 / 1.5);
    expect(pantryTimeLeft(chef)).toBeCloseTo(chef.pantry.stockSeconds * 1.5);
    expect(freshCoverage(chef, 1e9).seconds).toBeCloseTo(pantryTimeLeft(chef));
  });

  it('Ploy raises catering payouts', () => {
    const [plain, chef] = withChef('ploy', 2, (s) => (s.hubLevel = 5));
    expect(cateringPayout(chef)).toBeCloseTo(cateringPayout(plain) * 1.4);
  });

  it('Haruka shortens cooking school classes', () => {
    const [plain, chef] = withChef('haruka', 2, (s) => (s.schoolLevel = 5));
    expect(classSeconds(5, chef.chefs)).toBeCloseTo(classSeconds(5) * 0.8);
    expect(classSeconds(5, plain.chefs)).toBeCloseTo(classSeconds(5));
    advanceSchool(plain, classSeconds(5) * 0.81);
    advanceSchool(chef, classSeconds(5) * 0.81);
    expect(schoolGraduated(plain)).toBe(false);
    expect(schoolGraduated(chef)).toBe(true);
  });

  it('Bruna raises bus stop payouts', () => {
    const [plain, chef] = withChef('bruna', 2, (s) => {
      s.busStopLevel = 5;
      s.sectionLevels.seating = 50;
    });
    expect(busPayout(chef)).toBeCloseTo(busPayout(plain) * 1.3);
  });

  it('Diego raises the Barista special', () => {
    const [plain, chef] = withChef('diego', 2, (s) => (s.cafeLevel = 5));
    expect(baristaPayout(chef)).toBeCloseTo(baristaPayout(plain) * 1.4);
  });

  it('Grace brings more drivers', () => {
    const [plain, chef] = withChef('grace', 2, (s) => (s.parkingLevel = 5));
    expect(parkingRate(chef)).toBeCloseTo(parkingRate(plain) * 1.2);
    expect(arrivals(chef).parking).toBeGreaterThan(arrivals(plain).parking);
  });
});

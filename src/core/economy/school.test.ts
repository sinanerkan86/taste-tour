import { describe, expect, it } from 'vitest';
import {
  CHEF_IDS,
  SCHOOL,
  advanceSchool,
  advanceTime,
  buySchoolLevels,
  canOpenSchool,
  cardsPerClass,
  classSeconds,
  classSecondsLeft,
  collectClass,
  newEconomy,
  passTime,
  prestige,
  schoolBuyPlan,
  schoolCost,
  schoolGraduated,
  upgradeHints,
} from '.';
import { planNotifications } from '../notifications';
import { createSave, parseSave, serializeSave } from '../save';

function ready() {
  const state = newEconomy();
  state.city = 1;
  state.chefs.levels[CHEF_IDS[0]] = 1;
  return state;
}

describe('cooking school', () => {
  it('needs the chef collection and a recruited chef', () => {
    const state = newEconomy();
    state.money = 1e30;
    expect(canOpenSchool(state)).toBe(false);
    state.city = 1;
    expect(canOpenSchool(state)).toBe(false);
    expect(buySchoolLevels(state, 1)).toBe(0);
    state.chefs.levels[CHEF_IDS[0]] = 1;
    expect(canOpenSchool(state)).toBe(true);
    expect(buySchoolLevels(state, 1)).toBe(1);
    expect(state.schoolLevel).toBe(1);
  });

  it('opens for the unlock cost, then levels cost like a section level and rise', () => {
    const state = ready();
    expect(schoolCost(state)).toBeGreaterThan(0);
    state.money = schoolCost(state);
    buySchoolLevels(state, 1);
    const next = schoolBuyPlan(state, 1).cost;
    state.money = 1e30;
    const plan = schoolBuyPlan(state, 10);
    expect(plan.levels).toBe(10);
    expect(plan.cost).toBeGreaterThan(next * 10);
  });

  it('shortens the class linearly to the fast length at level 40, then stays flat', () => {
    expect(classSeconds(1)).toBe(SCHOOL.classSeconds.slow);
    expect(classSeconds(SCHOOL.fastLevel)).toBeCloseTo(SCHOOL.classSeconds.fast);
    expect(classSeconds(400)).toBeCloseTo(SCHOOL.classSeconds.fast);
    expect(classSeconds(20)).toBeLessThan(classSeconds(5));
  });

  it('runs on real time, also offline, and waits graduated until collected', () => {
    const state = ready();
    state.schoolLevel = 1;
    advanceTime(state, 3600);
    expect(state.schoolProgress).toBe(3600);
    expect(schoolGraduated(state)).toBe(false);
    expect(classSecondsLeft(state)).toBe(3600);
    passTime(state, 10 * 3600);
    expect(state.schoolProgress).toBe(classSeconds(1));
    expect(schoolGraduated(state)).toBe(true);
    advanceSchool(state, 1e6);
    expect(state.schoolProgress).toBe(classSeconds(1));
  });

  it('does not run while closed', () => {
    const state = ready();
    passTime(state, 1e5);
    expect(state.schoolProgress).toBe(0);
  });

  it('gives a card per class (one more from level 25), twice with the ad, and starts the next class', () => {
    const state = ready();
    state.schoolLevel = 1;
    expect(collectClass(state)).toBe(0);
    advanceSchool(state, 1e6);
    expect(collectClass(state)).toBe(SCHOOL.cardsPerClass);
    expect(state.chefs.pool).toBe(SCHOOL.cardsPerClass);
    expect(state.schoolProgress).toBe(0);
    expect(schoolGraduated(state)).toBe(false);
    state.schoolLevel = SCHOOL.bonusCardLevel;
    expect(cardsPerClass(state.schoolLevel)).toBe(SCHOOL.cardsPerClass + SCHOOL.bonusCards);
    advanceSchool(state, 1e6);
    const before = state.chefs.pool;
    expect(collectClass(state, true)).toBe(2 * (SCHOOL.cardsPerClass + SCHOOL.bonusCards));
    expect(state.chefs.pool).toBe(before + 2 * (SCHOOL.cardsPerClass + SCHOOL.bonusCards));
  });

  it('hints at the opening, plans a reminder, survives a save, is repaired and starts over with a franchise', () => {
    const state = ready();
    state.money = schoolCost(state);
    expect(upgradeHints(state).has('school')).toBe(true);
    state.schoolLevel = 3;
    state.schoolProgress = 1234;
    const now = Date.UTC(2026, 11, 1, 12, 0, 0);
    const plan = planNotifications(state, now).find((n) => n.kind === 'school');
    expect(plan).toBeDefined();
    const loaded = parseSave(serializeSave(createSave(state, 1)));
    expect(loaded?.economy.schoolLevel).toBe(3);
    expect(loaded?.economy.schoolProgress).toBe(1234);
    const old = JSON.parse(serializeSave(createSave(state, 1)));
    delete old.economy.schoolLevel;
    delete old.economy.schoolProgress;
    expect(parseSave(JSON.stringify(old))?.economy.schoolLevel).toBe(0);
    old.economy.schoolLevel = 4;
    old.economy.schoolProgress = 1e12;
    expect(parseSave(JSON.stringify(old))?.economy.schoolProgress).toBe(classSeconds(4));
    old.economy.chefs.levels[CHEF_IDS[0]] = 0;
    expect(parseSave(JSON.stringify(old))?.economy.schoolLevel).toBe(0);
    const next = prestige(state);
    expect(next.schoolLevel).toBe(0);
    expect(next.schoolProgress).toBe(0);
  });
});

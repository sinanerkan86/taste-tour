import { ADS, SCHOOL } from './config';
import { levelCost } from './formulas';
import { MAX_LEVELS_PER_BUY, costScale, planLevels, sectionCostScale, spend, type BuyAmount, type BuyPlan } from './actions';
import { chefSkillSum, giveChefCards, recruitedChefs, type ChefState } from './chefs';
import { menuSize } from './goals';
import type { EconomyState } from './state';

// Classes never get shorter than this share of their length, however many chefs teach.
const MIN_CLASS_SHARE = 0.25;

// The cooking school (GDD 13), on the plot past the bakery: bought once (it needs the chef collection and a recruited
// chef), then levelled like a section. A class runs on real time, also while the game is closed; the graduates wait until
// the player collects them (a chef card, one more from level 25), which is the reason to come back. Its value is
// cards, not income, so nothing here touches the income formulas.

// Whether the chef collection is on the unlock ladder yet (the same condition as unlocks.ts' 'chefs').
export function chefsUnlocked(state: EconomyState): boolean {
  return state.city > 0 || state.stars > 0 || menuSize(state) >= 4;
}

export function canOpenSchool(state: EconomyState): boolean {
  return chefsUnlocked(state) && recruitedChefs(state) >= SCHOOL.minChefsRecruited;
}

// Opening the school is its first level; after that each level costs like a section level.
export function schoolBuyPlan(state: EconomyState, amount: BuyAmount): BuyPlan {
  const level = state.schoolLevel;
  if (level === 0) return { levels: 1, cost: SCHOOL.unlockCost * costScale(state) };
  const scale = sectionCostScale(state);
  return planLevels((k) => levelCost(SCHOOL.baseCost, SCHOOL.costGrowth, level + k) * scale, amount, MAX_LEVELS_PER_BUY, state.money);
}

export function schoolCost(state: EconomyState): number {
  return schoolBuyPlan(state, 1).cost;
}

export function buySchoolLevels(state: EconomyState, amount: BuyAmount): number {
  if (state.schoolLevel === 0 && !canOpenSchool(state)) return 0;
  const plan = schoolBuyPlan(state, amount);
  if (plan.levels === 0 || !spend(state, plan.cost)) return 0;
  state.schoolLevel += plan.levels;
  return plan.levels;
}

// Seconds a class takes: `slow` at level 1, falling linearly to `fast` at SCHOOL.fastLevel, flat after that. A chef
// who teaches there shortens it (the chefs are optional so the plain length can be asked for).
export function classSeconds(level: number, chefs?: ChefState): number {
  const grown = Math.min(1, Math.max(0, level - 1) / Math.max(1, SCHOOL.fastLevel - 1));
  const plain = SCHOOL.classSeconds.slow + (SCHOOL.classSeconds.fast - SCHOOL.classSeconds.slow) * grown;
  return plain * (chefs ? Math.max(MIN_CLASS_SHARE, 1 - chefSkillSum(chefs, 'school')) : 1);
}

// Chef cards one class brings (before an ad doubles it).
export function cardsPerClass(level: number): number {
  return level <= 0 ? 0 : SCHOOL.cardsPerClass + (level >= SCHOOL.bonusCardLevel ? SCHOOL.bonusCards : 0);
}

// Whether a class is over and waits to be collected.
export function schoolGraduated(state: EconomyState): boolean {
  return state.schoolLevel > 0 && state.schoolProgress >= classSeconds(state.schoolLevel, state.chefs);
}

// Seconds until the class graduates (0 when it already has, also 0 while the school is closed).
export function classSecondsLeft(state: EconomyState): number {
  return state.schoolLevel <= 0 ? 0 : Math.max(0, classSeconds(state.schoolLevel, state.chefs) - state.schoolProgress);
}

// Share of the class that has passed (0 to 1).
export function classShare(state: EconomyState): number {
  return state.schoolLevel <= 0 ? 0 : Math.min(1, state.schoolProgress / classSeconds(state.schoolLevel, state.chefs));
}

// Lets time pass: the class goes on, also offline, and stops at its full length (graduated) until it is collected.
export function advanceSchool(state: EconomyState, seconds: number): void {
  if (state.schoolLevel <= 0) return;
  state.schoolProgress = Math.min(classSeconds(state.schoolLevel, state.chefs), state.schoolProgress + Math.max(0, seconds));
}

// Collects a graduated class: the cards go to the chef pool and the next class starts. Returns the cards given (0 if
// nothing waited). `doubled` is the rewarded ad (or the free double for a player without ads).
export function collectClass(state: EconomyState, doubled = false): number {
  if (!schoolGraduated(state)) return 0;
  const cards = cardsPerClass(state.schoolLevel) * (doubled ? 2 : 1);
  state.schoolProgress = 0;
  state.schoolSpedUp = false;
  return giveChefCards(state, cards);
}

// Whether an ad may cut the running class: the school is open, the class has not graduated or been sped up yet, and
// enough time is left to be worth it.
export function canSpeedUpClass(state: EconomyState): boolean {
  return state.schoolLevel > 0 && !state.schoolSpedUp && classSecondsLeft(state) > ADS.schoolSpeedUpMinSeconds;
}

// Seconds an ad would take off the class.
export function classSpeedUpSeconds(state: EconomyState): number {
  return canSpeedUpClass(state) ? classSecondsLeft(state) * (1 - ADS.schoolSpeedUpFactor) : 0;
}

// The ad reward: cuts the time left on the class (once per class) by moving the class forward.
export function speedUpClass(state: EconomyState): boolean {
  if (!canSpeedUpClass(state)) return false;
  state.schoolProgress += classSpeedUpSeconds(state);
  state.schoolSpedUp = true;
  return true;
}

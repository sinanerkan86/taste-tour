import { ADS, CHEF, CHEFS, CHEF_IDS, FIRST_CHEF_IDS, SECOND_CHEF_IDS, type ChefId, type ChefSkill, type FirstChefId } from './config';
import type { EconomyState } from './state';

// Chef collection (GDD 6f): one famous chef per city of the tour. Chef cards come from playing
// (dishes added to the menu, franchises, the daily chest, good reviews, the starter pack) into
// one shared pool; the player chooses which chef to spend them on: recruiting a chef is the first
// level, then each level costs more cards. Levels are permanent.

export interface ChefState {
  // Chef cards waiting to be spent, on any chef the tour has reached.
  pool: number;
  // 0 = not recruited yet.
  levels: Record<ChefId, number>;
  // The recruited chef who cooks in the kitchen, or null while nobody is recruited (GDD 6f).
  dutyChef: ChefId | null;
}

export function newChefs(): ChefState {
  return { pool: 0, levels: Object.fromEntries(CHEF_IDS.map((id) => [id, 0])) as Record<ChefId, number>, dutyChef: null };
}

// What the recruited chefs with this skill add together (see CHEFS for the units).
export function chefSkillSum(chefs: ChefState, skill: ChefSkill): number {
  let sum = 0;
  for (const id of CHEF_IDS) if (CHEFS[id].skill === skill) sum += chefs.levels[id] * CHEFS[id].perLevel;
  return sum;
}

export function chefMaxLevel(): number {
  return CHEF.cardsPerLevel.length;
}

// The chef who belongs to a city of the tour (the list repeats like the cities do).
export function chefOfCity(city: number): FirstChefId {
  return FIRST_CHEF_IDS[city % FIRST_CHEF_IDS.length];
}

// The index of a chef's city in the tour's first lap (both chefs of a city share it).
export function chefCity(id: ChefId): number {
  return CHEF_IDS.indexOf(id) % FIRST_CHEF_IDS.length;
}

export function isSecondChef(id: ChefId): boolean {
  return (SECOND_CHEF_IDS as readonly string[]).includes(id);
}

// The first chef of a second chef's city.
export function firstChefOf(id: ChefId): FirstChefId {
  return FIRST_CHEF_IDS[chefCity(id)];
}

// The tour has reached the chef's city.
export function chefMet(state: EconomyState, id: ChefId): boolean {
  return chefCity(id) <= state.city;
}

// What keeps a chef from being recruited: the tour has not reached their city, or (second chefs) the city's first chef
// is below the needed level. Null when the chef is available.
export function chefLock(state: EconomyState, id: ChefId): { kind: 'city' } | { kind: 'first'; chef: ChefId } | null {
  if (!chefMet(state, id)) return { kind: 'city' };
  if (isSecondChef(id) && state.chefs.levels[firstChefOf(id)] < CHEF.secondChefNeedsLevel) return { kind: 'first', chef: firstChefOf(id) };
  return null;
}

export function chefAvailable(state: EconomyState, id: ChefId): boolean {
  return chefLock(state, id) === null;
}

// Cards the next level takes; null at max level.
export function cardsForNextLevel(state: EconomyState, id: ChefId): number | null {
  const level = state.chefs.levels[id];
  return level >= chefMaxLevel() ? null : CHEF.cardsPerLevel[level];
}

// Cards spent on a chef so far.
export function cardsSpentOn(state: EconomyState, id: ChefId): number {
  return CHEF.cardsPerLevel.slice(0, state.chefs.levels[id]).reduce((sum, n) => sum + n, 0);
}

export function canLevelUpChef(state: EconomyState, id: ChefId): boolean {
  const needed = cardsForNextLevel(state, id);
  return chefAvailable(state, id) && needed !== null && state.chefs.pool >= needed;
}

// Spends cards from the pool on the chef's next level (the first level recruits the chef).
export function levelUpChef(state: EconomyState, id: ChefId): boolean {
  if (!canLevelUpChef(state, id)) return false;
  state.chefs.pool -= cardsForNextLevel(state, id)!;
  state.chefs.levels[id]++;
  // The first chef to join takes the kitchen.
  if (state.chefs.dutyChef === null) state.chefs.dutyChef = id;
  return true;
}

// --- The chef on duty -----------------------------------------------------------------------

// Puts a recruited chef on duty. False when the chef is not recruited.
export function setDutyChef(state: EconomyState, id: ChefId): boolean {
  if (state.chefs.levels[id] <= 0) return false;
  state.chefs.dutyChef = id;
  return true;
}

// The chef with the highest level (the first of them on a tie), or null while nobody is recruited.
export function highestChef(chefs: ChefState): ChefId | null {
  let best: ChefId | null = null;
  for (const id of CHEF_IDS) if (chefs.levels[id] > 0 && (best === null || chefs.levels[id] > chefs.levels[best])) best = id;
  return best;
}

// Extra kitchen speed from the chef on duty (a fraction), on top of the chef's own skill.
export function dutyKitchenBonus(chefs: ChefState): number {
  return chefs.dutyChef === null ? 0 : chefs.levels[chefs.dutyChef] * CHEF.duty.kitchenPerLevel;
}

// Adds cards to the pool. Returns how many were added.
export function giveChefCards(state: EconomyState, count: number): number {
  const cards = Math.max(0, Math.floor(count));
  state.chefs.pool += cards;
  return cards;
}

// Whether the free chef card ad is on offer: only the cooldown matters (the button lives in the chef dialog).
export function canUseChefCardAd(state: EconomyState): boolean {
  return state.chefCardCooldown <= 0;
}

// The ad reward: chef cards to the pool and the cooldown starts. Returns the cards given (0 if refused).
export function useChefCardAd(state: EconomyState): number {
  if (!canUseChefCardAd(state)) return 0;
  state.chefCardCooldown = ADS.chefCardCooldownSeconds;
  return giveChefCards(state, ADS.chefCardCount);
}

// True when some chef can be recruited or leveled up (the red "!" on the chefs button).
export function chefsNeedAttention(state: EconomyState): boolean {
  return CHEF_IDS.some((id) => canLevelUpChef(state, id));
}

export function recruitedChefs(state: EconomyState): number {
  return CHEF_IDS.filter((id) => state.chefs.levels[id] > 0).length;
}

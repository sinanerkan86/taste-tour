import { FARM, PANTRY, type SupplierTier } from './config';
import { costScale, spend } from './actions';
import { chefSkillSum, type ChefState } from './chefs';
import { baseIncomePerSecond, type EconomyState } from './state';

// The pantry (GDD 6j): a stock of fresh ingredients measured in seconds of service. While it has
// stock the dishes sell fresh (a bonus on income); empty, the restaurant sells at the plain price.
export interface PantryState {
  // Seconds of fresh service left; it drains with time, also offline.
  stockSeconds: number;
  // Supplier tier (0 = street market, up to the last entry of PANTRY.suppliers).
  supplier: number;
  // Top-tier switch: the pantry refills itself (see freshCoverage).
  autoOrder: boolean;
  // The first restock in a save is free (the starter crate), so the player sees the bonus.
  starterUsed: boolean;
}

export function newPantry(): PantryState {
  return { stockSeconds: 0, supplier: 0, autoOrder: false, starterUsed: false };
}

export function maxSupplierTier(): number {
  return PANTRY.suppliers.length - 1;
}

export function supplierOf(state: { pantry: PantryState }): SupplierTier {
  return PANTRY.suppliers[Math.min(Math.max(0, state.pantry.supplier), maxSupplierTier())];
}

// The pantry appears once the second dish is on the menu.
export function pantryUnlocked(state: EconomyState): boolean {
  return state.dishLevels[PANTRY.unlockDish] > 0;
}

export function pantryCapacity(state: { pantry: PantryState }): number {
  return supplierOf(state).capacitySeconds;
}

// Share of the capacity that is stocked (0 to 1).
export function pantryShare(state: { pantry: PantryState }): number {
  return Math.min(1, Math.max(0, state.pantry.stockSeconds / pantryCapacity(state)));
}

export function canAutoOrder(state: { pantry: PantryState }): boolean {
  return state.pantry.supplier >= PANTRY.autoOrderTier;
}

// Whether the pantry refills itself: the top supplier with the switch on.
export function autoOrderActive(state: { pantry: PantryState }): boolean {
  return canAutoOrder(state) && state.pantry.autoOrder;
}

// What the urban farm adds to the fresh bonus (0 without a farm).
export function farmFreshBonus(state: { farmLevel: number }): number {
  return Math.min(FARM.maxBonus, FARM.bonusPerLevel * Math.max(0, state.farmLevel));
}

// The fresh bonus a stocked pantry gives (the farm's produce included), minus (with auto-order) what the
// continuous restocking costs. Restocking is priced on the plain bonus, so the farm's share is pure gain.
export function freshBonus(state: { pantry: PantryState; farmLevel: number }): number {
  const bonus = PANTRY.freshBonus + farmFreshBonus(state);
  if (!autoOrderActive(state)) return bonus;
  return bonus - PANTRY.freshBonus * PANTRY.restockCostFraction * (1 - supplierOf(state).discount);
}

// How many times longer the stock lasts than its seconds: the chef who knows the suppliers makes it drain slower.
export function pantryDrainSlowdown(state: { chefs: ChefState }): number {
  return 1 + chefSkillSum(state.chefs, 'pantry');
}

// Seconds of real time the stock still lasts.
export function pantryTimeLeft(state: { pantry: PantryState; chefs: ChefState }): number {
  return Math.max(0, state.pantry.stockSeconds) * pantryDrainSlowdown(state);
}

// How much of the next `seconds` the fresh bonus covers, and the bonus. With auto-order the pantry
// refills the moment it runs out, so the bonus covers all of it (and `freshBonus` already has the
// restocking cost taken off, so the money never goes down).
export function freshCoverage(state: { pantry: PantryState; farmLevel: number; chefs: ChefState }, seconds: number): { seconds: number; bonus: number } {
  const s = Math.max(seconds, 0);
  return { seconds: autoOrderActive(state) ? s : Math.min(s, pantryTimeLeft(state)), bonus: freshBonus(state) };
}

// The income multiplier right now.
export function freshMultiplier(state: { pantry: PantryState; farmLevel: number }): number {
  return state.pantry.stockSeconds > 0 || autoOrderActive(state) ? 1 + freshBonus(state) : 1;
}

// Runs the stock down with time (auto-order keeps it full).
export function drainPantry(state: { pantry: PantryState; chefs: ChefState }, seconds: number): void {
  state.pantry.stockSeconds = autoOrderActive(state) ? pantryCapacity(state) : Math.max(0, state.pantry.stockSeconds - seconds / pantryDrainSlowdown(state));
}

// Seconds a restock would add.
export function restockSeconds(state: { pantry: PantryState }): number {
  return Math.max(0, pantryCapacity(state) - state.pantry.stockSeconds);
}

// Price of filling the pantry: a share of the extra income the bought seconds bring (a supplier's
// discount takes some off). The starter crate is free.
export function restockCost(state: EconomyState): number {
  if (!state.pantry.starterUsed) return 0;
  return PANTRY.restockCostFraction * PANTRY.freshBonus * baseIncomePerSecond(state) * restockSeconds(state) * (1 - supplierOf(state).discount);
}

export function canRestock(state: EconomyState): boolean {
  return pantryUnlocked(state) && !autoOrderActive(state) && restockSeconds(state) >= pantryCapacity(state) * PANTRY.minRestockShare;
}

// Fills the pantry if the money covers it. Returns whether it did.
export function restock(state: EconomyState): boolean {
  if (!canRestock(state) || !spend(state, restockCost(state))) return false;
  state.pantry.stockSeconds = pantryCapacity(state);
  state.pantry.starterUsed = true;
  return true;
}

// Whether an ad may fill the pantry for free: a restock that would cost money (the starter crate is free anyway).
export function canAdRestock(state: EconomyState): boolean {
  return canRestock(state) && state.pantry.starterUsed && restockCost(state) > 0;
}

// The ad reward: fills the pantry without paying. Returns whether it did.
export function adRestock(state: EconomyState): boolean {
  if (!canAdRestock(state)) return false;
  state.pantry.stockSeconds = pantryCapacity(state);
  return true;
}

// The next supplier's price (in the city's cost scale); Infinity at the top tier.
export function supplierUpgradeCost(state: EconomyState): number {
  const next = PANTRY.suppliers[state.pantry.supplier + 1];
  return next === undefined ? Infinity : next.cost * costScale(state);
}

export function nextSupplier(state: { pantry: PantryState }): SupplierTier | null {
  return PANTRY.suppliers[state.pantry.supplier + 1] ?? null;
}

export function buySupplier(state: EconomyState): boolean {
  const cost = supplierUpgradeCost(state);
  if (!pantryUnlocked(state) || !Number.isFinite(cost) || !spend(state, cost)) return false;
  state.pantry.supplier++;
  return true;
}

// The auto-order switch (only offered at the top supplier tier).
export function setAutoOrder(state: EconomyState, on: boolean): boolean {
  if (on && !canAutoOrder(state)) return false;
  state.pantry.autoOrder = on;
  return true;
}

// What a franchise keeps of the pantry: the starter crate is used up once per save, and the
// auto-order choice stays (it works again once the supplier tier allows it). Supplier and stock start over.
export function franchisePantry(old: PantryState): PantryState {
  return { ...newPantry(), starterUsed: old.starterUsed, autoOrder: old.autoOrder };
}

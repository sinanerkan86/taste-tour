import { canFranchise, labOpen, menuSize, type EconomyState, ONE_TIME_IDS } from './economy';

// Progressive disclosure: a new player sees only the restaurant, and each extra feature appears
// once the player is ready for it (GDD section 6k). The order here is the order of the reveals (one at a time).
export const UNLOCK_IDS = ['expand', 'daily', 'buyAmount', 'rush', 'lab', 'chefs', 'shop', 'stars'] as const;
export type UnlockId = (typeof UNLOCK_IDS)[number];

export interface UnlockContext {
  // The first busiest-section tip has been seen (the daily rewards wait for it).
  tutorialDone: boolean;
}

// Section level at which the buy-amount button appears (buying one level at a time is slow by then).
const BUY_AMOUNT_LEVEL = 10;

function ownsAnyPurchase(state: EconomyState): boolean {
  return ONE_TIME_IDS.some((id) => state.purchases[id]);
}

// Whether the player has reached the point where this feature should show. Later states never
// take a feature away: the scene stores every unlock it has revealed.
export function isUnlockDue(id: UnlockId, state: EconomyState, ctx: UnlockContext): boolean {
  // A player past the first city has seen everything already.
  if (state.city > 0 || state.stars > 0) return true;
  const dishes = menuSize(state);
  switch (id) {
    case 'daily':
      return ctx.tutorialDone;
    case 'expand':
      return dishes >= 2;
    case 'buyAmount':
      return Object.values(state.sectionLevels).some((level) => level >= BUY_AMOUNT_LEVEL);
    case 'rush':
      return state.parkingLevel >= 1 || dishes >= 3;
    case 'lab':
      return labOpen(state);
    case 'chefs':
      return dishes >= 4;
    case 'shop':
      return dishes >= 5 || ownsAnyPurchase(state);
    case 'stars':
      return canFranchise(state);
  }
}

// The unlocks that became due and are not stored yet, in ladder order.
export function dueUnlocks(state: EconomyState, ctx: UnlockContext, unlocked: ReadonlySet<UnlockId>): UnlockId[] {
  return UNLOCK_IDS.filter((id) => !unlocked.has(id) && isUnlockDue(id, state, ctx));
}

// What a locked tab asks for, shown when the player presses it: the dish (1 = the first) that opens it.
export function unlockRequirement(id: UnlockId): { kind: 'dish'; dish: number } | null {
  if (id === 'expand') return { kind: 'dish', dish: 2 };
  if (id === 'lab') return { kind: 'dish', dish: 3 };
  return null;
}

// Unlocks are stored in the save's seenHints as "unlock:<id>" (no save format change).
const KEY_PREFIX = 'unlock:';

export function unlockKey(id: UnlockId): string {
  return `${KEY_PREFIX}${id}`;
}

export function unlockedFrom(seenHints: readonly string[]): Set<UnlockId> {
  return new Set(UNLOCK_IDS.filter((id) => seenHints.includes(unlockKey(id))));
}

// Whether the hints hold any unlock entry at all (a save from before the ladder has none).
export function hasUnlockKeys(seenHints: readonly string[]): boolean {
  return seenHints.some((hint) => hint.startsWith(KEY_PREFIX));
}

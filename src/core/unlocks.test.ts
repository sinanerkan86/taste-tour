import { describe, expect, it } from 'vitest';
import { menuSize, newEconomy } from './economy';
import { UNLOCK_IDS, dueUnlocks, hasUnlockKeys, isUnlockDue, unlockKey, unlockRequirement, unlockedFrom } from './unlocks';

const none = new Set<never>();

function withMenu(size: number) {
  const state = newEconomy();
  state.dishLevels = state.dishLevels.map((_, i) => (i < size ? 1 : 0));
  return state;
}

describe('unlock ladder', () => {
  it('shows nothing on a fresh game until the first tip is done', () => {
    const state = newEconomy();
    expect(menuSize(state)).toBe(1);
    expect(dueUnlocks(state, { tutorialDone: false }, none)).toEqual([]);
    expect(dueUnlocks(state, { tutorialDone: true }, none)).toEqual(['daily']);
  });

  it('opens features in order as the menu grows', () => {
    const ctx = { tutorialDone: true };
    expect(dueUnlocks(withMenu(2), ctx, none)).toEqual(['expand', 'daily']);
    expect(dueUnlocks(withMenu(3), ctx, none)).toEqual(['expand', 'daily', 'rush', 'lab']);
    expect(dueUnlocks(withMenu(4), ctx, none)).toEqual(['expand', 'daily', 'rush', 'lab', 'chefs']);
    expect(dueUnlocks(withMenu(5), ctx, none)).toEqual(['expand', 'daily', 'rush', 'lab', 'chefs', 'shop']);
  });

  it('opens the buy amount at section level 10 and rush with the parking lot', () => {
    const ctx = { tutorialDone: true };
    const state = newEconomy();
    state.sectionLevels.kitchen = 10;
    expect(isUnlockDue('buyAmount', state, ctx)).toBe(true);
    const lot = newEconomy();
    lot.parkingLevel = 1;
    expect(isUnlockDue('rush', lot, ctx)).toBe(true);
  });

  it('skips unlocks already stored', () => {
    const state = withMenu(3);
    expect(dueUnlocks(state, { tutorialDone: true }, new Set(['expand', 'daily']))).toEqual(['rush', 'lab']);
  });

  it('opens everything past the first city', () => {
    const state = newEconomy();
    state.city = 1;
    expect(dueUnlocks(state, { tutorialDone: false }, none)).toEqual([...UNLOCK_IDS]);
    const starred = newEconomy();
    starred.stars = 1;
    expect(dueUnlocks(starred, { tutorialDone: false }, none)).toEqual([...UNLOCK_IDS]);
  });

  it('names the dish a locked tab waits for', () => {
    expect(unlockRequirement('expand')).toEqual({ kind: 'dish', dish: 2 });
    expect(unlockRequirement('lab')).toEqual({ kind: 'dish', dish: 3 });
    expect(unlockRequirement('shop')).toBeNull();
  });

  it('round-trips through the stored hints', () => {
    const hints = ['bottleneck', unlockKey('lab'), unlockKey('shop')];
    expect(unlockedFrom(hints)).toEqual(new Set(['lab', 'shop']));
    expect(hasUnlockKeys(hints)).toBe(true);
    expect(hasUnlockKeys(['bottleneck'])).toBe(false);
  });
});

import { chefSkillSum, type ChefState } from './chefs';
import { EXPENSE_IDS, EXPENSES, SAVINGS, SAVINGS_IDS, type ExpenseId, type SavingsId } from './config';

// Savings tier per track (0 = none bought yet, up to the track's tier count).
export type SavingsLevels = Record<SavingsId, number>;

export function newSavings(): SavingsLevels {
  return Object.fromEntries(SAVINGS_IDS.map((id) => [id, 0])) as SavingsLevels;
}

export function savingsMaxTier(id: SavingsId): number {
  return SAVINGS[id].costs.length;
}

interface Savings {
  savings: SavingsLevels;
  chefs: ChefState;
}

// Share of the gross revenue one expense takes at the given tier of the track that lowers it.
export function shareAtTier(expense: ExpenseId, id: SavingsId, tier: number): number {
  const base = EXPENSES[expense];
  const final = SAVINGS[id].finalShares[expense];
  if (final === undefined) return base;
  return base + ((final - base) * Math.min(tier, savingsMaxTier(id))) / savingsMaxTier(id);
}

// Per expense: the share of the gross revenue after the savings the player bought and the chefs who keep the books
// (their points come off the total, spread over the expenses in proportion; the rate never goes below 0).
export function expenseShares(state: Savings): Record<ExpenseId, number> {
  const shares = { ...EXPENSES };
  for (const id of SAVINGS_IDS) {
    for (const expense of EXPENSE_IDS) {
      if (SAVINGS[id].finalShares[expense] !== undefined) shares[expense] = shareAtTier(expense, id, state.savings[id]);
    }
  }
  const total = EXPENSE_IDS.reduce((sum, id) => sum + shares[id], 0);
  const cut = Math.min(total, chefSkillSum(state.chefs, 'expenses'));
  if (cut > 0 && total > 0) for (const id of EXPENSE_IDS) shares[id] *= (total - cut) / total;
  return shares;
}

export function baseExpenseRate(): number {
  return EXPENSE_IDS.reduce((sum, id) => sum + EXPENSES[id], 0);
}

export function expenseRate(state: Savings): number {
  const shares = expenseShares(state);
  return EXPENSE_IDS.reduce((sum, id) => sum + shares[id], 0);
}

// What the net income is multiplied by: 1 at the base shares, more with every savings tier.
export function netMultiplier(state: Savings): number {
  return (1 - expenseRate(state)) / (1 - baseExpenseRate());
}

export interface DayReceipt {
  gross: number;
  lines: Record<ExpenseId, number>;
  net: number;
  // What the base shares would have cost minus what was paid.
  savedBySavings: number;
}

// The books of a day that earned `netEarned` (what the income model pays out): the gross revenue
// it came from and where the expenses went.
export function dayReceipt(netEarned: number, state: Savings): DayReceipt {
  const net = Math.max(0, netEarned);
  const rate = expenseRate(state);
  const gross = net / (1 - rate);
  const shares = expenseShares(state);
  const lines = Object.fromEntries(EXPENSE_IDS.map((id) => [id, gross * shares[id]])) as Record<ExpenseId, number>;
  return { gross, lines, net, savedBySavings: gross * (baseExpenseRate() - rate) };
}

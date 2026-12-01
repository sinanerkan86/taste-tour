import { CONSUMABLE_IDS, ONE_TIME_IDS, SHOP, type ConsumableId, type OneTimeId } from './config';
import { giveChefCards } from './chefs';
import { cityCostScale } from './formulas';
import { baseIncomePerSecond, earn, type EconomyState } from './state';

// In-app purchases (GDD 8b). The game only keeps what the player owns (the one-time products) and which consumable purchases it
// has already paid out; the store layer (src/game/store) talks to Google Play and calls grantPurchase / grantConsumable once a
// purchase went through.

// What the player owns: one-time products only (consumables are used up when they are granted).
export type Purchases = Record<OneTimeId, boolean>;

export function newPurchases(): Purchases {
  return Object.fromEntries(ONE_TIME_IDS.map((id) => [id, false])) as Purchases;
}

export function owns(state: EconomyState, id: OneTimeId): boolean {
  return state.purchases[id];
}

// With "No ads" every rewarded ad's reward is given without the ad.
export function adsRemoved(state: EconomyState): boolean {
  return state.purchases.no_ads;
}

export interface GrantedPurchase {
  money: number;
  rush: number;
  cards: number;
}

// Marks a one-time product as owned and pays out what it contains. Returns null if it was owned already (every one-time product
// can only be bought once).
export function grantPurchase(state: EconomyState, id: OneTimeId): GrantedPurchase | null {
  if (state.purchases[id]) return null;
  state.purchases[id] = true;
  const granted: GrantedPurchase = { money: 0, rush: 0, cards: 0 };
  if (id === 'starter_pack') payOut(state, granted, SHOP.starter);
  else if (id === 'franchise_kit') payOut(state, granted, SHOP.franchiseKit);
  return granted;
}

// The base income per second a city's cash purchases count at least: a solid early restaurant (SHOP.incomeFloor).
export function floorIncome(city: number): number {
  const table = SHOP.incomeFloor.at8min;
  const last = table.length - 1;
  return city <= last ? table[Math.max(0, city)] : (table[last] * cityCostScale(city)) / cityCostScale(last);
}

// The income purchases count their cash in: the larger of the player's base income and the city's floor income, so cash bought
// right after a franchise is not worthless. The shop shows the same number it grants.
export function payoutIncome(state: EconomyState): number {
  return Math.max(baseIncomePerSecond(state), floorIncome(state.city));
}

// What the franchise kit is worth compared with its price: its contents priced at the packs' prices (the best chef card price, the
// Rush Day and the Cash Crate per hour) over the kit's own price. The shop shows it, rounded down to a tenth, as "x1.3 VALUE".
export function kitValueMultiplier(): number {
  const kit = SHOP.franchiseKit;
  const price = SHOP.priceUsd;
  const cards = (kit.cards * price.chef_cards_big) / SHOP.packs.chef_cards_big.cards;
  const rush = (kit.rush * price.rush_day) / SHOP.packs.rush_day.rush;
  const cash = (kit.money * price.cash_crate) / SHOP.packs.cash_crate.money;
  return Math.floor(((cards + rush + cash) / price.franchise_kit) * 10) / 10;
}

// Pays out a bundle: seconds of base income at once, seconds of Rush (it may go past the usual cap, bought Rush is not an ad's)
// and chef cards.
function payOut(state: EconomyState, granted: GrantedPurchase, bundle: { money: number; rush: number; cards: number }): void {
  granted.money = bundle.money * payoutIncome(state);
  if (granted.money > 0) earn(state, granted.money);
  state.rushSeconds += bundle.rush;
  granted.rush = bundle.rush;
  granted.cards = giveChefCards(state, bundle.cards);
}

// Pays out a consumable purchase. It can be bought again and again, so nothing is marked as owned; the store layer keeps the
// purchase's token (see rememberToken) so a purchase is never paid out twice.
export function grantConsumable(state: EconomyState, id: ConsumableId): GrantedPurchase {
  const granted: GrantedPurchase = { money: 0, rush: 0, cards: 0 };
  payOut(state, granted, SHOP.packs[id]);
  return granted;
}

export function isConsumable(id: string): id is ConsumableId {
  return (CONSUMABLE_IDS as readonly string[]).includes(id);
}

// --- Consumable purchases already paid out ----------------------------------------------------

// Whether a consumable purchase (its Google Play purchase token) was already paid out.
export function tokenGranted(state: EconomyState, token: string): boolean {
  return state.grantedTokens.includes(token);
}

// Remembers a paid-out purchase token (the most recent SHOP.tokenMemory are kept).
export function rememberToken(state: EconomyState, token: string): void {
  if (state.grantedTokens.includes(token)) return;
  state.grantedTokens.push(token);
  if (state.grantedTokens.length > SHOP.tokenMemory) state.grantedTokens.splice(0, state.grantedTokens.length - SHOP.tokenMemory);
}

// --- The franchise kit offer ------------------------------------------------------------------

// Starts the limited offer after a player's first franchise (only once, and only for a player who has no stars yet).
export function startFranchiseOffer(state: EconomyState, now: number): void {
  if (state.franchiseOfferEnds === 0 && !state.purchases.franchise_kit) state.franchiseOfferEnds = now + SHOP.franchiseKit.offerSeconds * 1000;
}

// Whether the franchise kit is on sale now: its deadline has not passed and it was not bought.
export function franchiseOfferActive(state: EconomyState, now: number): boolean {
  return !state.purchases.franchise_kit && state.franchiseOfferEnds > now;
}

// Seconds the offer has left (0 when it is not on sale).
export function franchiseOfferSeconds(state: EconomyState, now: number): number {
  return franchiseOfferActive(state, now) ? Math.ceil((state.franchiseOfferEnds - now) / 1000) : 0;
}

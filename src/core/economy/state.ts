import { ADS, BAKERY, CAFE, COURIER_HUB, PARKING_WINGS, WING_IDS, DELIVERY, DISH_TIERS, EVENTS, FLOW, MILESTONE_BONUS, PARKING, ROOF_BAR, SECTION_IDS, SECTIONS, SPECIALTIES, SPECIALTY_EFFECTS, TAP, TERRACE, VALET, type SectionId, type WingId } from './config';
import { cityCostScale, cityPriceScale, scaledValue } from './formulas';
import { chefBonus, incomeMultiplier, newLab, newPerks, sectionRateMultiplier, type LabState, type PerkLevels } from './bonuses';
import { newChefs, type ChefState } from './chefs';
import { newPurchases, type Purchases } from './shop';
import { newDaily, type DailyState } from './daily';
import { newSavings, type SavingsLevels } from './expenses';
import { advanceSchool } from './school';
import { drainPantry, freshCoverage, freshMultiplier, newPantry, type PantryState } from './pantry';

export interface EconomyState {
  money: number;
  // Earnings across all runs; drives Chef Stars.
  lifetimeEarnings: number;
  // Earnings in the current run only.
  runEarnings: number;
  // Run earnings divided by the city's cost scale; sets the stars a franchise awards.
  runReputation: number;
  stars: number;
  // Index of the current restaurant in the chain: 0 is the first one (see cityConfig).
  city: number;
  // Stars each finished city awarded, in order (shown on the world map).
  cityStars: number[];
  sectionLevels: Record<SectionId, number>;
  // Level per dish in menu order (DISH_TIERS); 0 means not on the menu yet.
  dishLevels: number[];
  // Seconds of Rush (ad boost) left, and seconds until the next time skip. Both survive a franchise.
  rushSeconds: number;
  timeSkipCooldown: number;
  // Seconds until the staff help ad is offered again.
  staffCooldown: number;
  // Seconds until the free chef card ad is offered again.
  chefCardCooldown: number;
  // Seconds left of a food critic's good review (income boost). It belongs to this restaurant.
  reviewSeconds: number;
  // Kitchen Lab research and franchise perks: permanent, they survive franchises.
  lab: LabState;
  perks: PerkLevels;
  // Daily reward streak and today's tasks: they belong to the player, so they survive franchises.
  daily: DailyState;
  // Chef collection: cards and levels, permanent like the lab.
  chefs: ChefState;
  // In-app purchases the player owns (every product is bought once and kept).
  purchases: Purchases;
  // Night Safe level of this restaurant (longer offline earnings); starts over with a franchise.
  safeLevel: number;
  // Courier level of this restaurant; 0 while delivery is not open. Starts over with a franchise.
  deliveryLevel: number;
  // Savings tiers on running costs (see expenses.ts); they start over with a franchise.
  savings: SavingsLevels;
  // Fresh-ingredient stock, supplier tier and auto-order (see pantry.ts); stock and tier start over with a franchise.
  pantry: PantryState;
  // Parking lot level (0 = no lot yet) and whether it has valet service. Both start over with a franchise.
  parkingLevel: number;
  valet: boolean;
  // Roof terrace level (0 = closed) and whether it has a roof bar. Both start over with a franchise.
  terraceLevel: number;
  roofBar: boolean;
  // Bus stop level (0 = no stop yet); starts over with a franchise.
  busStopLevel: number;
  // Courier hub level (0 = the plot is still for sale); starts over with a franchise.
  hubLevel: number;
  // Sidewalk cafe level (0 = the plot is still for rent); starts over with a franchise.
  cafeLevel: number;
  // Bakery partnership level (0 = none; needs the cafe at BAKERY.minCafeLevel); starts over with a franchise.
  bakeryLevel: number;
  // Urban farm level (0 = none; needs the pantry's second supplier tier); starts over with a franchise.
  farmLevel: number;
  // Cooking school level (0 = closed; needs a recruited chef) and the seconds into the current class; both start over with a franchise.
  schoolLevel: number;
  // When the franchise kit offer ends (ms since the epoch; 0 = never offered), set by the first franchise.
  franchiseOfferEnds: number;
  // Purchase tokens of the consumables already paid out (the most recent ones; see shop.ts).
  grantedTokens: string[];
  schoolProgress: number;
  // Whether the running class already got the speed-up ad (once per class); starts over with a franchise.
  schoolSpedUp: boolean;
  // Parking wings owned (0, 1 = left, 2 = left and right); starts over with a franchise.
  wings: number;
  // Seconds into the restaurant's day (see day.ts); it only runs while the game is open and survives franchises.
  dayTime: number;
  // Closing times passed so far (a counter for "once per day"), the cleanliness of the restaurant
  // (1 = clean; closing resets it to 0 and the night's cleaning brings it back, see day.ts) and the
  // dayIndex the night crew ad was last used on (-1 = never).
  dayIndex: number;
  cleanProgress: number;
  nightCrewUsed: number;
}

export function newEconomy(stars = 0, lifetimeEarnings = 0, city = 0): EconomyState {
  const sectionLevels = Object.fromEntries(SECTION_IDS.map((id) => [id, 1])) as Record<SectionId, number>;
  return {
    money: 0,
    lifetimeEarnings,
    runEarnings: 0,
    runReputation: 0,
    stars,
    city,
    cityStars: [],
    sectionLevels,
    dishLevels: DISH_TIERS.map((d) => (d.unlockCost === 0 ? 1 : 0)),
    rushSeconds: 0,
    timeSkipCooldown: 0,
    staffCooldown: 0,
    chefCardCooldown: 0,
    reviewSeconds: 0,
    lab: newLab(),
    perks: newPerks(),
    daily: newDaily(),
    chefs: newChefs(),
    purchases: newPurchases(),
    safeLevel: 0,
    deliveryLevel: 0,
    savings: newSavings(),
    pantry: newPantry(),
    parkingLevel: 0,
    valet: false,
    terraceLevel: 0,
    roofBar: false,
    busStopLevel: 0,
    hubLevel: 0,
    cafeLevel: 0,
    bakeryLevel: 0,
    farmLevel: 0,
    schoolLevel: 0,
    franchiseOfferEnds: 0,
    grantedTokens: [],
    schoolProgress: 0,
    schoolSpedUp: false,
    wings: 0,
    dayTime: 0,
    dayIndex: 0,
    cleanProgress: 1,
    nightCrewUsed: -1,
  };
}

// Every customer takes the "taste tour": one serving of each dish on the menu.
export function billPerCustomer(state: EconomyState): number {
  let bill = 0;
  DISH_TIERS.forEach((_, i) => (bill += dishPrice(state, i)));
  return bill;
}

// Price of one serving of a dish at its current level.
export function dishPrice(state: EconomyState, index: number): number {
  const tier = DISH_TIERS[index];
  return scaledValue(tier.basePrice * cityPriceScale(state.city), state.dishLevels[index], MILESTONE_BONUS.dish);
}

// Customers per second each section can handle.
// `entranceFactor` scales the entrance's arrivals (the time of day, see day.ts); 1 is the plain rate.
export function sectionRates(state: EconomyState, entranceFactor = 1): Record<SectionId, number> {
  const rates = {} as Record<SectionId, number>;
  for (const id of SECTION_IDS) {
    rates[id] = scaledValue(SECTIONS[id].baseRate, state.sectionLevels[id], MILESTONE_BONUS.section) * sectionRateMultiplier(state, id);
  }
  rates.entrance = (rates.entrance + parkingRate(state)) * entranceFactor;
  rates.seating += terraceRate(state);
  return rates;
}

// Drivers per second the parking lot brings in (0 without a lot).
export function parkingRate(state: EconomyState): number {
  return (
    scaledValue(PARKING.baseRate, state.parkingLevel, MILESTONE_BONUS.section) *
    (state.valet ? VALET.rateMultiplier : 1) *
    (1 + wingBonus(state, 'rateBonus')) *
    (1 + chefBonus(state, 'parking'))
  );
}

// Whether a parking wing is open (the left one comes first).
export function hasWing(state: EconomyState, id: WingId): boolean {
  return state.wings > WING_IDS.indexOf(id);
}

// The sum of a property over the wings that are open.
export function wingBonus(state: EconomyState, key: 'rateBonus' | 'extraBillBonus'): number {
  return WING_IDS.reduce((sum, id) => sum + (hasWing(state, id) ? PARKING_WINGS[id][key] : 0), 0);
}

// Seated customers per second the roof terrace adds (0 while it is closed).
export function terraceRate(state: EconomyState): number {
  return scaledValue(TERRACE.baseRate, state.terraceLevel, MILESTONE_BONUS.section) * (state.roofBar ? ROOF_BAR.rateMultiplier : 1) * (1 + chefBonus(state, 'terrace'));
}

export interface SeatingSplit {
  // Customers per second seated at the terrace and in the dining room (their sum is the seating rate).
  terrace: number;
  indoor: number;
  // Share of seated customers who sit on the terrace, and what that adds to the average bill.
  terraceShare: number;
  billMultiplier: number;
}

export function seatingSplit(state: EconomyState): SeatingSplit {
  const terrace = terraceRate(state);
  const total = sectionRates(state).seating;
  const terraceShare = total > 0 ? terrace / total : 0;
  const bonus = TERRACE.billBonus + (state.roofBar ? ROOF_BAR.extraBillBonus : 0);
  return { terrace, indoor: total - terrace, terraceShare, billMultiplier: 1 + terraceShare * bonus };
}

export interface Arrivals {
  // Customers per second who walk in and who come by car (the entrance's rate is their sum).
  walkIn: number;
  parking: number;
  // Share of the dining room's customers who came by car, and what that adds to the average bill.
  carShare: number;
  billMultiplier: number;
}

// Seats are filled from both ways in, in proportion to how many each one brings.
export function arrivals(state: EconomyState): Arrivals {
  const parking = parkingRate(state);
  const total = sectionRates(state).entrance;
  const walkIn = total - parking;
  const carShare = total > 0 ? parking / total : 0;
  const bonus = PARKING.carBillBonus + (state.valet ? VALET.extraBillBonus : 0) + wingBonus(state, 'extraBillBonus');
  return { walkIn, parking, carShare, billMultiplier: 1 + carShare * bonus };
}

export interface Throughput {
  customersPerSecond: number;
  bottleneck: SectionId;
}

// Soft minimum of the six section rates: ( mean(rate ^ -p) ) ^ (-1/p). Equal rates give that
// rate; the weakest section pulls the result down hardest, but every section counts.
export function softFlow(rates: Record<SectionId, number>): number {
  let sum = 0;
  for (const id of SECTION_IDS) {
    if (!(rates[id] > 0)) return 0;
    sum += rates[id] ** -FLOW.softness;
  }
  return (sum / SECTION_IDS.length) ** (-1 / FLOW.softness);
}

// The flow of customers per second, and the busiest section (the weakest one: highest load).
export function throughput(state: EconomyState, entranceFactor = 1): Throughput {
  const rates = sectionRates(state, entranceFactor);
  let bottleneck: SectionId = SECTION_IDS[0];
  for (const id of SECTION_IDS) {
    if (rates[id] < rates[bottleneck]) bottleneck = id;
  }
  return { customersPerSecond: softFlow(rates), bottleneck };
}

// Per section: flow / rate. Above 1 the section is under pressure (the weakest ones), below 1 it has
// spare capacity.
export function sectionLoad(state: EconomyState, entranceFactor = 1): Record<SectionId, number> {
  const rates = sectionRates(state, entranceFactor);
  const flow = softFlow(rates);
  const load = {} as Record<SectionId, number>;
  for (const id of SECTION_IDS) load[id] = rates[id] > 0 ? flow / rates[id] : Infinity;
  return load;
}

export interface Specialty {
  // Rate divided by flow (below 1 = the section is under pressure, no bonus).
  surplus: number;
  // The bonus now (0 to cap) and its cap.
  bonus: number;
  cap: number;
}

// What each section's spare capacity earns: weight * log2(surplus), capped, zero without a surplus.
export function specialties(state: EconomyState, entranceFactor = 1): Record<SectionId, Specialty> {
  const rates = sectionRates(state, entranceFactor);
  const flow = softFlow(rates);
  const result = {} as Record<SectionId, Specialty>;
  for (const id of SECTION_IDS) {
    const cfg = SPECIALTIES[id];
    const surplus = flow > 0 ? rates[id] / flow : 0;
    const bonus = surplus > 1 ? Math.min(cfg.cap, cfg.weight * Math.log2(surplus)) : 0;
    result[id] = { surplus, bonus, cap: cfg.cap };
  }
  return result;
}

// Income multiplier of the dine-in line from all specialties together.
export function specialtyMultiplier(state: EconomyState, entranceFactor = 1): number {
  const all = specialties(state, entranceFactor);
  let multiplier = 1;
  for (const id of SECTION_IDS) multiplier *= 1 + all[id].bonus;
  return multiplier;
}

// Buzz: VIP visits and events come this many times sooner (divide their gaps by it).
export function buzzGapFactor(state: EconomyState): number {
  return 1 + specialties(state).entrance.bonus * SPECIALTY_EFFECTS.buzzGapShare;
}

// Spotless: a critic's good review lasts this many times longer.
export function reviewLengthFactor(state: EconomyState): number {
  return 1 + specialties(state).dishwashing.bonus * SPECIALTY_EFFECTS.spotlessReviewShare;
}

// Delivery orders per second the couriers could take out (0 while delivery is closed).
export function courierRate(state: EconomyState): number {
  return scaledValue(DELIVERY.baseRate, state.deliveryLevel, MILESTONE_BONUS.section) * hubRateMultiplier(state) * (1 + chefBonus(state, 'delivery'));
}

// The hub's scooters: couriers take this many times more orders (1 without a hub).
export function hubRateMultiplier(state: EconomyState): number {
  return 1 + Math.min(COURIER_HUB.maxRateBonus, COURIER_HUB.rateBonusPerLevel * state.hubLevel);
}

// A delivery order pays this share of a dine-in bill: bigger orders from a wider delivery area as the hub grows.
export function deliveryBillFraction(state: EconomyState): number {
  const grown = Math.min(1, state.hubLevel / COURIER_HUB.levelsForMaxBill);
  return DELIVERY.billFraction + (COURIER_HUB.maxBillFraction - DELIVERY.billFraction) * grown;
}

export interface DeliveryFlow {
  // Orders the couriers take out per second.
  ordersPerSecond: number;
  // What the couriers could take, and what the kitchen has left after the dining room.
  courierRate: number;
  kitchenSpare: number;
  // What holds delivery back: too few couriers, or a kitchen busy with dine-in customers.
  limitedBy: 'couriers' | 'kitchen';
}

// The kitchen cooks for dine-in customers first; delivery gets what it has left. While the entrance
// is closed (factor 0) there are no dine-in customers, so the couriers can take the whole kitchen.
export function deliveryFlow(state: EconomyState, entranceFactor = 1): DeliveryFlow {
  const couriers = courierRate(state);
  const kitchenSpare = Math.max(0, sectionRates(state, entranceFactor).kitchen - throughput(state, entranceFactor).customersPerSecond);
  return {
    ordersPerSecond: Math.min(couriers, kitchenSpare),
    courierRate: couriers,
    kitchenSpare,
    limitedBy: couriers <= kitchenSpare ? 'couriers' : 'kitchen',
  };
}

// The bakery partnership's fresh pastries: the cafe's bill is this many times bigger (1 without a partnership).
export function bakeryBillMultiplier(state: EconomyState): number {
  return 1 + Math.min(BAKERY.maxBillBonus, BAKERY.billBonusPerLevel * state.bakeryLevel);
}

// The cafe's morning factor: the coffee rush is stronger with fresh bread from the partner bakery.
export function cafeMorningFactor(state: EconomyState): number {
  return CAFE.morningFactor + (state.bakeryLevel > 0 ? BAKERY.morningBonus : 0);
}

// Customers per second the sidewalk cafe serves at the plain rate (0 while the plot is for rent).
export function cafeRate(state: EconomyState): number {
  return scaledValue(CAFE.baseRate, state.cafeLevel, MILESTONE_BONUS.section);
}

// The cafe's income per second at the plain rate (the coffee rush and the closed hours are the day's
// business, see day.ts). It does not use the restaurant's sections.
export function cafeIncomePerSecond(state: EconomyState, cafeFactor = 1): number {
  if (state.cafeLevel <= 0) return 0;
  return cafeRate(state) * cafeFactor * billPerCustomer(state) * incomeMultiplier(state) * CAFE.billFraction * bakeryBillMultiplier(state) * (1 + chefBonus(state, 'cafe'));
}

// Income without the timed boosts, split into the dining room, delivery and the cafe. `entranceFactor`
// is the day's factor on the entrance; the cafe follows it only for the closed hours (factor 0), its
// coffee rush comes through `cafeFactor`.
export function incomeBreakdown(state: EconomyState, entranceFactor = 1, cafeFactor = entranceFactor > 0 ? 1 : 0): { dineIn: number; delivery: number; cafe: number } {
  const perBill = billPerCustomer(state) * incomeMultiplier(state);
  // With the dining room closed the kitchen's quality bonus still counts (judged at the plain rate).
  const quality = 1 + specialties(state, entranceFactor > 0 ? entranceFactor : 1).kitchen.bonus;
  return {
    dineIn: throughput(state, entranceFactor).customersPerSecond * perBill * arrivals(state).billMultiplier * seatingSplit(state).billMultiplier * specialtyMultiplier(state, entranceFactor),
    delivery: deliveryFlow(state, entranceFactor).ordersPerSecond * deliveryBillFraction(state) * perBill * quality,
    cafe: cafeIncomePerSecond(state, cafeFactor),
  };
}

// Income without the Rush boost.
export function baseIncomePerSecond(state: EconomyState): number {
  const { dineIn, delivery, cafe } = incomeBreakdown(state);
  return dineIn + delivery + cafe;
}

// The timed boosts on income right now (Rush, a good review and a stocked pantry multiply).
export function boostMultiplier(state: EconomyState): number {
  return (state.rushSeconds > 0 ? ADS.rushMultiplier : 1) * (state.reviewSeconds > 0 ? EVENTS.critic.reviewMultiplier : 1) * freshMultiplier(state);
}

export function incomePerSecond(state: EconomyState): number {
  return baseIncomePerSecond(state) * boostMultiplier(state);
}

// Income over the next `seconds`, counting each boost only for the part of it that the boost
// still covers: the integral of (1 + rush bonus while Rush lasts) * (1 + review bonus while it lasts)
// * (1 + fresh bonus while the pantry has stock).
export function earningsOver(state: EconomyState, seconds: number): number {
  const s = Math.max(seconds, 0);
  const fresh = freshCoverage(state, s);
  const boosts = [
    { seconds: Math.min(s, state.rushSeconds), bonus: ADS.rushMultiplier - 1 },
    { seconds: Math.min(s, state.reviewSeconds), bonus: EVENTS.critic.reviewMultiplier - 1 },
    { seconds: fresh.seconds, bonus: fresh.bonus },
  ];
  return baseIncomePerSecond(state) * boostedSeconds(s, boosts);
}

// The integral over [0, s] of the product of (1 + bonus while t < seconds) for every boost.
function boostedSeconds(s: number, boosts: { seconds: number; bonus: number }[]): number {
  const edges = [0, ...boosts.map((x) => x.seconds).filter((x) => x > 0 && x < s), s].sort((x, y) => x - y);
  let total = 0;
  for (let i = 1; i < edges.length; i++) {
    let factor = 1;
    for (const x of boosts) if (x.seconds >= edges[i]) factor *= 1 + x.bonus;
    total += (edges[i] - edges[i - 1]) * factor;
  }
  return total;
}

// Runs down timed effects (Rush, review, pantry stock, ad cooldowns, lab research).
export function passTime(state: EconomyState, seconds: number): void {
  drainPantry(state, seconds);
  advanceSchool(state, seconds);
  state.rushSeconds = Math.max(0, state.rushSeconds - seconds);
  state.reviewSeconds = Math.max(0, state.reviewSeconds - seconds);
  state.timeSkipCooldown = Math.max(0, state.timeSkipCooldown - seconds);
  state.staffCooldown = Math.max(0, state.staffCooldown - seconds);
  state.chefCardCooldown = Math.max(0, state.chefCardCooldown - seconds);
  for (const slot of state.lab.slots) slot.remaining = Math.max(0, slot.remaining - seconds);
}

export function earn(state: EconomyState, amount: number): void {
  state.money += amount;
  state.runEarnings += amount;
  state.lifetimeEarnings += amount;
  state.runReputation += amount / cityCostScale(state.city);
}

// Tip earned by one tap on the restaurant. Returns the amount earned.
// What one tap on the restaurant earns: a fifth of a second of income, but at least a quarter
// of one customer's bill (which only matters in the first minutes).
export function tapAmount(state: EconomyState): number {
  const bill = billPerCustomer(state) * incomeMultiplier(state) * TAP.billFraction;
  return Math.max(incomePerSecond(state) * TAP.incomeFraction, bill);
}

export function tap(state: EconomyState): number {
  const amount = tapAmount(state);
  earn(state, amount);
  return amount;
}

// Earn the income of `seconds` of play. Returns the amount earned.
export function advanceTime(state: EconomyState, seconds: number): number {
  const amount = earningsOver(state, seconds);
  earn(state, amount);
  passTime(state, seconds);
  return amount;
}

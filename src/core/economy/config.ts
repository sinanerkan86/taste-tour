// All tunable economy numbers live here. The balance simulation (tools/sim) reads the same data,
// so tuning happens in one place.

export const SECTION_IDS = ['entrance', 'seating', 'kitchen', 'waiters', 'cashier', 'dishwashing'] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export interface SectionConfig {
  id: SectionId;
  // Customers per second at level 1.
  baseRate: number;
  // Cost of going from level 1 to level 2.
  baseCost: number;
  // Each next level costs this much more than the previous one.
  costGrowth: number;
}

// Numbers for the n-th dish of a city's menu. Every city reuses them, scaled (see CITY).
export interface DishTier {
  // Price per serving at level 1.
  basePrice: number;
  // Cost to add the dish to the menu (0 = on the menu from the start).
  unlockCost: number;
  // Cost of going from level 1 to level 2.
  baseUpgradeCost: number;
  costGrowth: number;
}

export const SECTIONS: Record<SectionId, SectionConfig> = {
  // Each section has its own cost curve, so the bottleneck moves around as the restaurant grows.
  entrance: { id: 'entrance', baseRate: 0.25, baseCost: 5, costGrowth: 1.2 },
  seating: { id: 'seating', baseRate: 0.3, baseCost: 8, costGrowth: 1.205 },
  kitchen: { id: 'kitchen', baseRate: 0.35, baseCost: 20, costGrowth: 1.215 },
  waiters: { id: 'waiters', baseRate: 0.28, baseCost: 12, costGrowth: 1.215 },
  cashier: { id: 'cashier', baseRate: 0.45, baseCost: 40, costGrowth: 1.22 },
  dishwashing: { id: 'dishwashing', baseRate: 0.5, baseCost: 60, costGrowth: 1.21 },
};

// Customers per second is a soft minimum of the six section rates (a power mean with a negative
// exponent): the weakest section still matters most, but every section's upgrade raises income a
// little, so the player can choose where to invest. Higher softness = closer to a hard minimum.
export const FLOW = {
  softness: 3,
};

// What a section's surplus capacity (its rate above the flow) is worth: bonus = weight * log2(rate / flow),
// capped. `kind` says what the bonus does; the game shows it as the section's specialty.
export type SpecialtyKind = 'bill' | 'income';
export interface SpecialtyConfig {
  name: string;
  weight: number;
  cap: number;
  kind: SpecialtyKind;
}

export const SPECIALTIES: Record<SectionId, SpecialtyConfig> = {
  // Quality: better dishes raise the bill (dine-in and delivery).
  kitchen: { name: 'Quality', weight: 0.19, cap: 0.6, kind: 'bill' },
  // Comfort: guests linger and order more (dine-in bill).
  seating: { name: 'Comfort', weight: 0.15, cap: 0.5, kind: 'bill' },
  // Service: tips (dine-in income).
  waiters: { name: 'Service', weight: 0.11, cap: 0.35, kind: 'income' },
  // Buzz: income, and VIP guests and events come sooner.
  entrance: { name: 'Buzz', weight: 0.06, cap: 0.2, kind: 'income' },
  // Express: income.
  cashier: { name: 'Express', weight: 0.06, cap: 0.2, kind: 'income' },
  // Spotless: income, and a critic's good review lasts longer.
  dishwashing: { name: 'Spotless', weight: 0.06, cap: 0.2, kind: 'income' },
};

// How far the Buzz bonus shortens the gaps between VIP visits and events (gap divided by 1 + bonus * this),
// and how far the Spotless bonus lengthens a good review (duration times 1 + bonus * this).
export const SPECIALTY_EFFECTS = {
  buzzGapShare: 1,
  spotlessReviewShare: 1,
};

// Delivery: a second income line that opens with a one-time purchase. Couriers take orders out,
// so they skip the dining room, the waiters, the cashier and the dish pit, but the kitchen cooks
// for both: dine-in customers first, delivery gets the kitchen's spare capacity (GDD 3b).
export const DELIVERY = {
  // Cost to open delivery (in the city's cost scale): with the sim's greedy player it opens after
  // the third dish (about 13 min into the first city, 9 min into later ones). Then the courier
  // level curve; the sim settles at about 14% of income from delivery.
  unlockCost: 1e7,
  // Orders per second at level 1.
  baseRate: 0.3,
  baseCost: 2e3,
  costGrowth: 1.23,
  // A delivery order pays this share of a dine-in bill (smaller orders, the platform's cut).
  billFraction: 0.5,
};

// Running costs (GDD 6i): a share of the gross revenue goes to wages, electricity, gas and water.
// The income formula everywhere in the game is the NET income at the base shares, so the player is
// never in the red and the pace of a fresh restaurant is unchanged. Savings upgrades (Expand tab) cut
// the shares, which raises the net income by (1 - rate) / (1 - baseRate).
export const EXPENSE_IDS = ['wages', 'electricity', 'gas', 'water'] as const;
export type ExpenseId = (typeof EXPENSE_IDS)[number];

export const EXPENSES: Record<ExpenseId, number> = {
  wages: 0.2,
  electricity: 0.05,
  gas: 0.04,
  water: 0.03,
};

export const SAVINGS_IDS = ['energy', 'utilities', 'staff'] as const;
export type SavingsId = (typeof SAVINGS_IDS)[number];

export interface SavingsConfig {
  // Expense shares this track lowers, with the share left at the last tier (tiers lower it in equal steps).
  finalShares: Partial<Record<ExpenseId, number>>;
  // Cost of each tier in the city's cost scale; the list length is the number of tiers.
  costs: number[];
}

// Each track has five tiers, bought one at a time. All three maxed: rate 0.165, net income x1.23.
export const SAVINGS: Record<SavingsId, SavingsConfig> = {
  energy: { finalShares: { electricity: 0.01 }, costs: [5e4, 1e7, 5e8, 2e10, 5e11] },
  utilities: { finalShares: { gas: 0.015, water: 0.01 }, costs: [1e5, 2e7, 1e9, 3e10, 8e11] },
  staff: { finalShares: { wages: 0.13 }, costs: [2e5, 5e7, 2e9, 6e10, 1.5e12] },
};

// Parking lot: a second way in. Drivers come on top of the walk-in customers (the entrance's
// rate is walk-ins + parking) and spend more, so a lot both widens the door and raises the
// average bill of the dining room (GDD 13).
export const PARKING = {
  // Cost to open the lot (in the city's cost scale), then the level curve of its spaces.
  unlockCost: 5e3,
  // Drivers per second at level 1.
  baseRate: 0.15,
  baseCost: 300,
  costGrowth: 1.21,
  // A table that came by car orders this much more (0.4 = +40% on its bill).
  carBillBonus: 0.15,
};

// Valet service: a one-time upgrade of a big enough lot. Valets park faster (more drivers per
// second) and guests who were driven to the door spend even more.
export const VALET = {
  minParkingLevel: 25,
  cost: 3e8,
  rateMultiplier: 1.25,
  extraBillBonus: 0.1,
};

// Parking wings: two more lots beside the first one, across the street (GDD 13). Each is bought once
// (the left one first) once the lot is big enough; it adds parking and raises the drivers per second
// by `rateBonus` of the lot's own rate. The right wing is an EV charging corner (guests who charge
// stay for a coffee, so their bills grow a little), the left one a shaded lot with a kiosk.
export const WING_IDS = ['left', 'right'] as const;
export type WingId = (typeof WING_IDS)[number];
export const PARKING_WINGS: Record<WingId, { minParkingLevel: number; cost: number; rateBonus: number; extraBillBonus: number }> = {
  left: { minParkingLevel: 10, cost: 4e7, rateBonus: 0.2, extraBillBonus: 0 },
  right: { minParkingLevel: 20, cost: 6e9, rateBonus: 0.25, extraBillBonus: 0.05 },
};

// Sidewalk cafe: a coffee bar on the left plot (GDD 13). A third income line like delivery: it does not
// use the restaurant's sections. Passers-by stop for a coffee or a pastry, a bill is a share of a
// dine-in bill. It has a coffee rush in the restaurant's morning and is closed when the restaurant is.
export const CAFE = {
  unlockCost: 3e7,
  // Customers per second at level 1, then the level curve like the parking lot.
  baseRate: 0.07,
  baseCost: 6e3,
  costGrowth: 1.33,
  // A cafe bill is this share of a dine-in bill.
  billFraction: 0.3,
  // Arrivals in the morning phase are multiplied by this.
  morningFactor: 2,
  // The Barista's special (while the game is open, never offline): a gap between specials, how long the
  // cup waits over the cafe, and what it pays in seconds of income (grows with the level up to the cap).
  special: {
    firstGapSeconds: 75,
    gapSeconds: { min: 300, max: 420 },
    expireSeconds: 45,
    baseSeconds: 25,
    secondsPerLevel: 0.6,
    maxSeconds: 60,
    adMultiplier: 2,
  },
};

// Bakery partnership: the bakery two plots out becomes a partner that supplies the cafe with fresh pastries
// (GDD 13). It needs a cafe of some size; each level raises the cafe's bill (up to a cap) and, once open, the
// coffee rush gets stronger in the morning with fresh bread. Apprentices carry trays to the cafe (scene only).
export const BAKERY = {
  minCafeLevel: 10,
  // Cost to open the partnership (in the city's cost scale), then the level curve.
  unlockCost: 1e9,
  baseCost: 5e5,
  costGrowth: 1.22,
  // The cafe's bill is multiplied by 1 + billBonusPerLevel x level, up to 1 + maxBillBonus (full at level 40).
  billBonusPerLevel: 0.015,
  maxBillBonus: 0.6,
  // Added to CAFE.morningFactor while the partnership is open.
  morningBonus: 0.5,
  // Deliveries in the scene: seconds between trays while the doors are open (shorter with more levels, down to the floor).
  deliveryGapSeconds: { slow: 90, fast: 60 },
};

// Urban farm: a greenhouse farm on the plot past the courier hub becomes a partner that grows fresh produce for
// the pantry (GDD 13). It needs the pantry's second supplier tier; each level adds to the pantry's fresh bonus
// (up to a cap) while the pantry is stocked. A farmhand carries crates to the restaurant (scene only).
export const FARM = {
  // The pantry's supplier tier needed to open the farm (index into PANTRY.suppliers).
  minSupplierTier: 1,
  // Cost to open the farm (in the city's cost scale), then the level curve.
  unlockCost: 5e8,
  baseCost: 3e5,
  costGrowth: 1.22,
  // Added to PANTRY.freshBonus per level, up to maxBonus (full at level 40): 20% -> 40% while stocked.
  bonusPerLevel: 0.005,
  maxBonus: 0.2,
  // Deliveries in the scene: seconds between the farmhand's crates while the doors are open (shorter with more levels).
  deliveryGapSeconds: { slow: 100, fast: 60 },
};

// Cooking school: the plot past the bakery becomes a school that trains chefs (GDD 13). It needs the chef collection and a
// recruited chef. A class runs on real time (also offline) and waits to be collected as chef cards; the school pays in cards,
// not income. Levels shorten the class and, from bonusCardLevel, add a card.
export const SCHOOL = {
  minChefsRecruited: 1,
  // Cost to open the school (in the city's cost scale), then the level curve.
  unlockCost: 2e9,
  baseCost: 8e5,
  costGrowth: 1.22,
  // Class length in seconds: slow at level 1, falling linearly to fast at fastLevel, flat after.
  classSeconds: { slow: 2 * 3600, fast: 45 * 60 },
  fastLevel: 40,
  // Chef cards per class, and the extra ones from bonusCardLevel on.
  cardsPerClass: 1,
  bonusCardLevel: 25,
  bonusCards: 1,
};

// Roof terrace: open-air tables above the dining room. Its seats add to the dining room's seating
// rate (not a seventh section: the slowest-link rule is unchanged) and guests who came for the view
// spend more, so it widens the seating and raises the average bill (GDD 5).
export const TERRACE = {
  // Cost to open the terrace (in the city's cost scale), then the level curve of its tables.
  unlockCost: 4e7,
  // Seated customers per second it adds at level 1.
  baseRate: 0.2,
  baseCost: 3e4,
  costGrowth: 1.27,
  // A terrace guest orders this much more (0.2 = +20% on the bill).
  billBonus: 0.2,
};

// Roof bar: a one-time upgrade of a big enough terrace. More guests stay for a drink and they
// spend a little more.
export const ROOF_BAR = {
  minTerraceLevel: 25,
  cost: 2.5e12,
  rateMultiplier: 1.25,
  extraBillBonus: 0.1,
};

// Bus stop: a bus brings a group on a timetable while the game is open (never offline). The
// group is seated at the dining room's spare tables, so a full dining room sends riders away,
// and they order a set menu that costs less than the taste tour (GDD 13).
export const BUS_STOP = {
  unlockCost: 1e9,
  // Riders per second on average at level 1 (a bus brings rate x interval of them).
  baseRate: 0.15,
  baseCost: 4e4,
  costGrowth: 1.24,
  intervalSeconds: 180,
  billFraction: 0.6,
};

// Courier hub: a garage on the plot next door that widens delivery. It needs delivery to be open (at a
// level high enough to be worth the plot); each level adds scooters, so the couriers take more orders
// when the kitchen has the capacity, and a wider delivery area means bigger orders, so an order pays a
// larger share of a bill. While the game is open the hub also gets catering orders: a company lunch, a
// wedding. Sending the convoy pays a lump sum of income (GDD 13).
export const COURIER_HUB = {
  requiresDeliveryLevel: 10,
  // Cost to open the hub (in the city's cost scale), then the level curve of its scooters.
  unlockCost: 3e8,
  baseCost: 5e5,
  costGrowth: 1.22,
  // Courier rate multiplier: 1 + rateBonusPerLevel x level, up to maxRateBonus.
  rateBonusPerLevel: 0.02,
  maxRateBonus: 0.6,
  // A delivery order pays this share of a dine-in bill: it rises from DELIVERY.billFraction to
  // maxBillFraction over levelsForMaxBill levels.
  maxBillFraction: 0.6,
  levelsForMaxBill: 40,
  catering: {
    // Seconds before the first order after opening, then between orders (while the game is open), and how
    // long an order waits on the board before it is gone (no penalty).
    firstGapSeconds: 60,
    gapSeconds: { min: 240, max: 360 },
    expireSeconds: 60,
    // A convoy pays this many seconds of income (at hub level 1), and more with each level, up to the cap.
    baseSeconds: 20,
    secondsPerLevel: 0.8,
    maxSeconds: 45,
    // Watching an ad multiplies the payout.
    adMultiplier: 2,
    // Scooters in the convoy.
    convoy: { min: 3, max: 5 },
  },
};
export type CateringFlavor = 'company' | 'wedding' | 'film' | 'party' | 'conference';
export const CATERING_FLAVORS: CateringFlavor[] = ['company', 'wedding', 'film', 'party', 'conference'];

// The restaurant's day while the game is open (GDD 6g): morning, a lunch rush, afternoon, a dinner
// rush, night. Phases are fractions of the day (each ends at `end`); the rushes and the night change
// only how many customers arrive at the entrance, so they matter most when the entrance is what
// holds the restaurant back and otherwise make the busiest section show (queues, waits). The day
// does not run offline.
export type DayPhaseId = 'morning' | 'lunch' | 'afternoon' | 'dinner' | 'closed';
export const DAY = {
  lengthSeconds: 600,
  phases: [
    { id: 'morning', end: 0.2 },
    { id: 'lunch', end: 0.38 },
    { id: 'afternoon', end: 0.64 },
    { id: 'dinner', end: 0.85 },
    { id: 'closed', end: 1 },
  ] as { id: DayPhaseId; end: number }[],
  // Arrivals at the entrance (walk-ins and drivers) are multiplied by this in a rush; none come while closed.
  rushArrivals: 2.5,
  // The clock: the open hours take the first `openShare` of the day, the closed hours the rest.
  openHour: 9,
  closeHour: 22,
  openShare: 0.85,
  // A new phase's factor is reached over this fraction of the day, so rates never jump.
  rampFraction: 0.02,
};

// Night cleaning (GDD 6h): after closing the staff cleans for baseSeconds of work; a dish pit with
// spare capacity speeds it up by up to maxSpeedup (1 + Spotless share * maxSpeedup).
export const CLEAN = {
  baseSeconds: 120,
  maxSpeedup: 1.5,
};

// Unlock costs are calibrated so each new dish arrives as growth from the previous one stalls.
export const DISH_TIERS: DishTier[] = [
  { basePrice: 2, unlockCost: 0, baseUpgradeCost: 15, costGrowth: 1.25 },
  { basePrice: 16, unlockCost: 500, baseUpgradeCost: 120, costGrowth: 1.25 },
  { basePrice: 125, unlockCost: 7.5e7, baseUpgradeCost: 950, costGrowth: 1.25 },
  { basePrice: 1e3, unlockCost: 3e9, baseUpgradeCost: 7.5e3, costGrowth: 1.25 },
  { basePrice: 8e3, unlockCost: 3e10, baseUpgradeCost: 6e4, costGrowth: 1.25 },
  { basePrice: 6.5e4, unlockCost: 3e11, baseUpgradeCost: 4.8e5, costGrowth: 1.25 },
  { basePrice: 5e5, unlockCost: 3.3e12, baseUpgradeCost: 3.8e6, costGrowth: 1.25 },
];

export interface CityConfig {
  id: string;
  // Dish ids in menu order, one per DISH_TIERS entry: well-known dishes of that city's own cuisine,
  // from street food to the main courses, ending with a signature dessert.
  dishes: string[];
}

// Franchising moves to the next city. After the last one the list starts over (with ever
// bigger numbers), so new cities can be added as content updates.
export const CITIES: CityConfig[] = [
  { id: 'istanbul', dishes: ['doner', 'lahmacun', 'pide', 'kofte', 'manti', 'iskender', 'baklava'] },
  { id: 'rome', dishes: ['bruschetta', 'pizza', 'carbonara', 'lasagna', 'risotto', 'ossobuco', 'tiramisu'] },
  { id: 'paris', dishes: ['croissant', 'crepe', 'croqueMonsieur', 'quiche', 'ratatouille', 'coqAuVin', 'cremeBrulee'] },
  { id: 'cairo', dishes: ['falafel', 'foulMedames', 'koshari', 'shawarma', 'mahshi', 'fattah', 'omAli'] },
  { id: 'mumbai', dishes: ['samosa', 'pavBhaji', 'masalaDosa', 'butterChicken', 'tandoori', 'biryani', 'gulabJamun'] },
  { id: 'bangkok', dishes: ['springRolls', 'satay', 'somTam', 'padThai', 'tomYum', 'greenCurry', 'mangoStickyRice'] },
  { id: 'tokyo', dishes: ['gyoza', 'ramen', 'tempura', 'tonkatsu', 'sukiyaki', 'sushi', 'mochi'] },
  { id: 'rio', dishes: ['paoDeQueijo', 'coxinha', 'acai', 'moqueca', 'feijoada', 'churrasco', 'brigadeiro'] },
  { id: 'mexicoCity', dishes: ['taco', 'quesadilla', 'guacamole', 'tamales', 'enchiladas', 'mole', 'churros'] },
  { id: 'newYork', dishes: ['hotDog', 'bagel', 'burger', 'buffaloWings', 'pastrami', 'steak', 'cheesecake'] },
];

export const CITY = {
  // Prices in each city are this much higher than in the previous one (bigger numbers feel like progress).
  priceStep: 1000,
  // Costs grow on top of that by the star bonus a player is expected to bring along, so every city
  // takes about as long as the first one. Players with more stars than this get through faster.
  expectedStarsPerCity: 10,
  // ...and also by the lab and perk bonuses a player is expected to have gathered: costs in the
  // n-th city are multiplied by (1 + expectedBonusPerCity * n). Players ahead of that (more
  // research, better perks) get through faster.
  expectedBonusPerCity: 0.95,
  // One global discount on every city's costs. While the game is open the closed hours (15% of the
  // day) earn no dine-in income and the rushes cannot make that up, so costs come down to keep the
  // city times where they were before opening hours (GDD 6h). Tuned with `npm run sim`.
  closedHoursCostFactor: 0.905,
};

// A dish stops leveling here ("mastered"), so growth has to come from new dishes.
export const DISH_MAX_LEVEL = 100;

// Reaching each of these levels multiplies the output of a section or the price of a dish.
export const MILESTONES = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500];
export const MILESTONE_BONUS = {
  section: 1.5,
  dish: 2,
};

export const PRESTIGE = {
  // Stars a franchise awards = floor((run reputation / starDivisor) ^ starExponent), where reputation
  // is the run's earnings measured in the city's own cost scale.
  // A cube root rewards staying longer less and less, so moving on to the next city wins in the end.
  // Tuned so an on-pace city gives CITY.expectedStarsPerCity stars after about 1.5 hours.
  starDivisor: 1.5e11,
  starExponent: 1 / 3,
  // Each Chef Star adds this fraction to income (0.1 = +10%).
  bonusPerStar: 0.1,
};

export const TAP = {
  // A tap earns this fraction of a second of income (Rush and review included), so its worth is
  // easy to read next to the income per second and it stays worth tapping in every city:
  // 5 taps a second double the income while the player taps.
  incomeFraction: 0.2,
  // In the first minutes a fifth of a second of income is a few cents, so a tap earns at least
  // this fraction of one customer's bill (about a second of income at the very start).
  billFraction: 0.35,
};

// Rewards for watching a rewarded ad.
export const ADS = {
  // Rush: income is multiplied by this while rush time is left.
  rushMultiplier: 2,
  rushSeconds: 4 * 60 * 60,
  // Rush time stacks up to this much.
  rushMaxSeconds: 12 * 60 * 60,
  // Time skip: earn this many seconds of income at once, then wait for the cooldown.
  timeSkipSeconds: 60 * 60,
  timeSkipCooldownSeconds: 30 * 60,
  // Offline earnings collected with an ad are multiplied by this.
  offlineMultiplier: 2,
  // VIP guest: shows up now and then and tips this many seconds of (non-Rush) income for an ad.
  vipTipSeconds: 15 * 60,
  // Seconds of play between VIP visits (random in this range), and how long a VIP waits.
  vipMinGapSeconds: 8 * 60,
  vipMaxGapSeconds: 12 * 60,
  vipFirstGapSeconds: 4 * 60,
  vipStaySeconds: 40,
  // Kitchen Lab: an ad cuts the time left on a running project by this factor, once per project
  // level, and only while more than the minimum is left (shorter waits are not worth an ad).
  labSpeedUpFactor: 0.5,
  labSpeedUpMinSeconds: 5 * 60,
  // Staff help: an ad hires staff for the bottleneck section for free: as many levels of it as
  // this many seconds of income would buy (at least one level must fit). Then it waits for the
  // cooldown. It used to show only while the next level was unaffordable, but with fast income
  // the button blinked in and out, so now it stays until it is used.
  staffHelpSeconds: 20 * 60,
  staffHelpCooldownSeconds: 15 * 60,
  // Cooking school: an ad cuts the time left on the running class by this factor, once per class,
  // and only while more than the minimum is left.
  schoolSpeedUpFactor: 0.5,
  schoolSpeedUpMinSeconds: 5 * 60,
  // Chef card: an ad gives this many cards, then waits for the cooldown.
  chefCardCount: 1,
  chefCardCooldownSeconds: 3 * 60 * 60,
  // Franchise bonus: an ad adds this share to the stars gained by franchising.
  franchiseStarBonus: 0.25,
};

// Scene events: something happens every few minutes of play (see events.ts and GDD 6e).
export const EVENTS = {
  // Seconds of play before the first event, and between events (random in the range).
  firstGapSeconds: 150,
  minGapSeconds: 240,
  maxGapSeconds: 360,
  critic: {
    // The critic stays this long; the player must raise customers/s to the target meanwhile.
    seconds: 60,
    // The target is what greedy bottleneck upgrades reach with this share of the money plus
    // this many seconds of income, but no more than maxGain times now (a handful of taps);
    // it must be at least minGain times now, or no critic comes.
    moneyShare: 0.5,
    incomeSeconds: 30,
    minGain: 1.05,
    maxGain: 1.3,
    // A good review: income multiplied by this for this long (it keeps running offline).
    reviewMultiplier: 1.5,
    reviewSeconds: 15 * 60,
  },
  tourBus: {
    seconds: 25,
    // Each tap during the bus tips this many seconds of income times the combo.
    tipSeconds: 1,
    // The combo goes up one step every `comboTaps` taps, up to `maxCombo`, and drops back to 1
    // after `comboResetMs` without a tap.
    comboTaps: 6,
    maxCombo: 5,
    comboResetMs: 1200,
    // The bus's tips can be doubled with a rewarded ad.
    adMultiplier: 2,
  },
  // The street musician: notes rise from the busker's instrument; catching one tips income.
  musician: {
    seconds: 45,
    // A caught note tips this many seconds of income times the streak multiplier.
    noteSeconds: 3,
    // The streak (notes caught in a row) raises the multiplier one step every `streakNotes` notes, up to `maxStreak`;
    // a note that floats away uncaught starts the streak over.
    streakNotes: 5,
    maxStreak: 3,
    // Seconds between notes (random in this range) and how long a note floats up before it fades.
    noteGap: { min: 0.6, max: 1 },
    noteFloatSeconds: 3.5,
    // Up to this many listeners stop to hear the set (one per caught note).
    listeners: 5,
    // The set's tips can be doubled with a rewarded ad.
    adMultiplier: 2,
  },
  // The rain shower: guests shelter in the restaurant (more arrivals) and tapping soaked passers-by lends them an umbrella.
  rain: {
    // Full rain lasts this long; the visuals fade in and out over a few more seconds that are not counted.
    seconds: 60,
    // The entrance's arrivals are multiplied by this at full rain (like a rush; live only, never offline).
    entranceFactor: 1.6,
    // Seconds between soaked passers-by without an umbrella (random in this range).
    wetGap: { min: 1.8, max: 3 },
    // Taking one in under an umbrella tips this many seconds of income.
    shelterSeconds: 6,
  },
  festival: {
    seconds: 180,
    // One dish of the menu sells for this many times its price.
    priceMultiplier: 3,
  },
};

export const OFFLINE = {
  // Offline earnings are capped to this many seconds at first.
  baseCapSeconds: 2 * 60 * 60,
};

// Night Safe: a restaurant upgrade (it starts over with every franchise) that keeps offline
// earnings growing for longer. One level per entry; costs are scaled like every other cost in
// the city, and are placed along the menu (about dish 2, 3, 5 and 6) so each level is a choice
// against the next dish.
export const SAFE = {
  secondsPerLevel: 60 * 60,
  costs: [2e4, 1e8, 3e10, 5e11],
};

// Pantry (GDD 6j): fresh ingredients are a bonus, never a requirement. While the pantry has stock
// the dishes sell fresh (income x (1 + freshBonus)); with an empty pantry the restaurant simply
// sells at the plain price. Stock is measured in seconds of service and drains with real time, also
// offline. Restocking fills the pantry to its capacity for a fraction of the extra income those
// seconds bring, so it always pays (by about +10% net) and never has to be done to keep going.
export interface SupplierTier {
  // Seconds of stock the pantry holds.
  capacitySeconds: number;
  // Discount on restocking (0.1 = 10% cheaper).
  discount: number;
  // Cost to move up to this tier, in the city's cost scale (tier 0 is free).
  cost: number;
}

export const PANTRY = {
  // The dishes' income multiplier bonus while stocked (0.2 = +20%).
  freshBonus: 0.2,
  // What restocking costs, as a share of the extra income the bought seconds bring.
  restockCostFraction: 0.5,
  // The pantry shows up once this dish (menu position) is on the menu.
  unlockDish: 1,
  // A restock must add at least this share of the capacity (otherwise the pantry counts as full).
  minRestockShare: 0.05,
  // Below this share of the capacity the upgrade hints point at the pantry.
  hintShare: 0.25,
  // The lowest tier that unlocks the auto-order switch.
  autoOrderTier: 4,
  // Tiers are bought one at a time. The cost list is tuned with `npm run sim` (the bot buys tier 1 after a few minutes and tier 4 around three quarters of the way through a city).
  suppliers: [
    { capacitySeconds: 1 * 3600, discount: 0, cost: 0 },
    { capacitySeconds: 2 * 3600, discount: 0, cost: 5e6 },
    { capacitySeconds: 4 * 3600, discount: 0.1, cost: 3e8 },
    { capacitySeconds: 8 * 3600, discount: 0.15, cost: 3e10 },
    { capacitySeconds: 12 * 3600, discount: 0.2, cost: 5e12 },
  ] as SupplierTier[],
  // The balance simulation assumes the player is away this long between sessions on average, so the
  // pantry is stocked min(1, capacity / awaySeconds) of the real time (it is refilled at each session).
  simAwaySeconds: 3 * 3600,
};

const MINUTE = 60;
const HOUR = 60 * MINUTE;

// Kitchen Lab: research projects that take real time (they keep running while the game is
// closed) and give permanent bonuses that survive franchises. A finished project waits for the
// player to collect it, which gives a reason to come back.
export const RESEARCH_IDS = ['spices', 'suppliers', 'nightShift', 'tourGuide', 'eventPlanner'] as const;
export type ResearchId = (typeof RESEARCH_IDS)[number];

export interface ResearchConfig {
  // Seconds each next level takes; the list length is the max level.
  durations: number[];
}

export const RESEARCH: Record<ResearchId, ResearchConfig> = {
  // Short first steps teach the lab in the first session; later ones fill a night or a day.
  spices: { durations: [3, 15, 45, 90, 180, 300, 480, 720, 960, 1440].map((m) => m * MINUTE) },
  suppliers: { durations: [5, 20, 60, 120, 240, 360, 540, 720, 1080, 1440].map((m) => m * MINUTE) },
  nightShift: { durations: [10, 45, 120, 240, 480, 720].map((m) => m * MINUTE) },
  tourGuide: { durations: [15, 60, 180, 360, 720].map((m) => m * MINUTE) },
  eventPlanner: { durations: [30, 120, 360, 720].map((m) => m * MINUTE) },
};

export const LAB = {
  // Secret Spices: income +25% per level.
  spicesIncome: 0.25,
  // Local Suppliers: every upgrade and unlock costs 6% less per level (multiplied, not added).
  suppliersDiscount: 0.06,
  // Night Shift: offline earnings are counted for one more hour per level.
  nightShiftSeconds: HOUR,
  // Tour Guide: VIP guests tip 30% more and come 12% sooner per level.
  tourGuideTip: 0.3,
  tourGuideSooner: 0.12,
  // Event Planner: each Rush ad lasts one more hour, and Rush stacks three more hours, per level.
  eventPlannerSeconds: HOUR,
  eventPlannerMaxSeconds: 3 * HOUR,
};

// Franchise perks: each franchise lets the player pick one of a few perks. They are permanent.
export const PERK_IDS = ['manager', 'headStart', 'chain', 'brand', 'grant', 'secondLab'] as const;
export type PerkId = (typeof PERK_IDS)[number];

export const PERKS: Record<PerkId, { maxLevel: number }> = {
  manager: { maxLevel: 1 },
  headStart: { maxLevel: 3 },
  chain: { maxLevel: Infinity },
  brand: { maxLevel: 5 },
  grant: { maxLevel: 3 },
  secondLab: { maxLevel: 1 },
};

export const PERK = {
  // Perks offered at each franchise.
  offers: 3,
  // The first franchise always offers these, so the manager shows up early.
  firstOffers: ['manager', 'headStart', 'chain'] as PerkId[],
  // Manager: restaurant section upgrades cost this much less. It must never spend the player's
  // money by itself: choosing between an upgrade and saving for a dish is the game.
  managerDiscount: 0.3,
  // Head start: a new restaurant opens with every section at this level (per perk level).
  headStartLevels: [10, 25, 50],
  // Famous Chain: income +50% per level.
  chainIncome: 0.5,
  // Brand Value: franchises award 20% more stars per level.
  brandStars: 0.2,
  // Research Grant: lab projects run 25% faster per level.
  grantSpeed: 0.25,
};

// Chef collection: one famous chef per city of the tour (in CITIES order). Chef cards are earned
// while playing; enough cards recruit a chef and then level them up. Chefs are permanent and
// each one is good at one thing (GDD 6f).
export const FIRST_CHEF_IDS = ['selim', 'giulia', 'amelie', 'karim', 'priya', 'malee', 'kenji', 'lucas', 'sofia', 'jordan'] as const;
// The second chef of each city (same order), who joins once the city's first chef is level 2 (GDD 6f).
export const SECOND_CHEF_IDS = ['emre', 'marco', 'chloe', 'nour', 'arjun', 'ploy', 'haruka', 'bruna', 'diego', 'grace'] as const;
export const CHEF_IDS = [...FIRST_CHEF_IDS, ...SECOND_CHEF_IDS] as const;
export type FirstChefId = (typeof FIRST_CHEF_IDS)[number];
export type ChefId = (typeof CHEF_IDS)[number];

export type ChefSkill =
  | 'income'
  | 'kitchen'
  | 'waiters'
  | 'offline'
  | 'daily'
  | 'events'
  | 'research'
  | 'vip'
  | 'rush'
  | 'stars'
  | 'cafe'
  | 'delivery'
  | 'terrace'
  | 'expenses'
  | 'pantry'
  | 'catering'
  | 'school'
  | 'bus'
  | 'barista'
  | 'parking';

// Each chef's skill, and what one level of it adds (a fraction, or seconds for offline and rush).
export const CHEFS: Record<ChefId, { skill: ChefSkill; perLevel: number }> = {
  selim: { skill: 'income', perLevel: 0.1 },
  giulia: { skill: 'kitchen', perLevel: 0.2 },
  amelie: { skill: 'waiters', perLevel: 0.2 },
  karim: { skill: 'offline', perLevel: 30 * MINUTE },
  priya: { skill: 'daily', perLevel: 0.2 },
  malee: { skill: 'events', perLevel: 0.2 },
  kenji: { skill: 'research', perLevel: 0.1 },
  lucas: { skill: 'vip', perLevel: 0.2 },
  sofia: { skill: 'rush', perLevel: 30 * MINUTE },
  jordan: { skill: 'stars', perLevel: 0.05 },
  // The second chefs work on the newer systems. `expenses` is percentage points off the running cost share (0.01 = 1 point).
  emre: { skill: 'cafe', perLevel: 0.1 },
  marco: { skill: 'delivery', perLevel: 0.1 },
  chloe: { skill: 'terrace', perLevel: 0.1 },
  nour: { skill: 'expenses', perLevel: 0.01 },
  arjun: { skill: 'pantry', perLevel: 0.1 },
  ploy: { skill: 'catering', perLevel: 0.2 },
  haruka: { skill: 'school', perLevel: 0.1 },
  bruna: { skill: 'bus', perLevel: 0.15 },
  diego: { skill: 'barista', perLevel: 0.2 },
  grace: { skill: 'parking', perLevel: 0.1 },
};

export const CHEF = {
  // Cards it takes to recruit a chef (level 1) and then to reach each next level; the list
  // length is the max level.
  cardsPerLevel: [1, 2, 3, 5, 8],
  // Cards for the chef of the city: per dish added to the menu, and when franchising out of it.
  dishCards: 1,
  franchiseCards: 3,
  // A good review from the food critic.
  criticCards: 1,
  // The second chef of a city can join once the city's first chef has this level.
  secondChefNeedsLevel: 2,
  // The chef on duty cooks in the kitchen (GDD 6f): kitchen speed per chef level on top of the chef's own skill, and the
  // signature plate they raise now and then while the restaurant is open (never offline, no ad).
  duty: {
    kitchenPerLevel: 0.04,
    signature: {
      firstGapSeconds: 150,
      gapSeconds: { min: 180, max: 300 },
      // How long the plate waits.
      expireSeconds: 30,
      // Seconds of income it pays: base plus this much per chef level.
      baseSeconds: 15,
      secondsPerLevel: 5,
    },
  },
};

// In-app purchases. Ids are the Play product ids. One-time products are kept forever (acknowledged, never consumed); consumables
// are bought again and again (the game pays them out, saves, then consumes them in Play).
export const ONE_TIME_IDS = ['no_ads', 'golden_kitchen', 'starter_pack', 'franchise_kit'] as const;
export const CONSUMABLE_IDS = ['chef_cards_small', 'chef_cards_big', 'rush_day', 'cash_crate'] as const;
export const PRODUCT_IDS = [...ONE_TIME_IDS, ...CONSUMABLE_IDS] as const;
export type OneTimeId = (typeof ONE_TIME_IDS)[number];
export type ConsumableId = (typeof CONSUMABLE_IDS)[number];
export type ProductId = OneTimeId | ConsumableId;

// A bundle: seconds of base income at once, seconds of Rush (bought Rush may go past the usual cap) and chef cards.
export interface ShopBundle {
  money: number;
  rush: number;
  cards: number;
}

export const SHOP = {
  // Golden Kitchen: income multiplied by this for good.
  goldenIncome: 2,
  // Starter pack: seconds of income at once, seconds of Rush (it may go past the usual cap) and
  // chef cards for the chef of the city.
  starter: { money: 2 * HOUR, rush: 8 * HOUR, cards: 5 } as ShopBundle,
  // The franchise kit: a one-time offer for 48 real hours after the player's first franchise.
  franchiseKit: { money: 14 * HOUR, rush: 24 * HOUR, cards: 40, offerSeconds: 48 * HOUR } as ShopBundle & { offerSeconds: number },
  // Suggested USD prices (the store's own prices rule; these only give the "x VALUE" claim of the kit a true basis: its contents
  // priced at the pack prices against its own price).
  priceUsd: { chef_cards_small: 0.99, chef_cards_big: 2.99, rush_day: 1.49, cash_crate: 1.99, starter_pack: 1.99, franchise_kit: 2.99 },
  // The cash in a purchase counts seconds of the larger of the player's base income and this floor, so cash bought right after a
  // franchise is not worthless. at8min[city] is the base income per second of the sim bot 8 minutes into that city (the "Base
  // income per second 8 minutes into the city" table of `npm run sim`, rounded down): a solid early restaurant. An 8 h Cash Crate
  // is then about 16 minutes of a city's progress. Cities past the list scale from the last entry by the cities' cost scale.
  // Re-read the table after any economy retune.
  incomeFloor: { at8min: [3.3e5, 1.0e11, 2.5e15, 4.4e18, 6.7e21] },
  // Consumable packs.
  packs: {
    chef_cards_small: { money: 0, rush: 0, cards: 10 },
    chef_cards_big: { money: 0, rush: 0, cards: 40 },
    rush_day: { money: 0, rush: 24 * HOUR, cards: 0 },
    cash_crate: { money: 8 * HOUR, rush: 0, cards: 0 },
  } as Record<ConsumableId, ShopBundle>,
  // The product tagged "BEST VALUE" in the Packs tab.
  bestPack: 'chef_cards_big' as ConsumableId,
  // How many paid-out consumable purchase tokens the save remembers (to never pay a purchase out twice).
  tokenMemory: 50,
};

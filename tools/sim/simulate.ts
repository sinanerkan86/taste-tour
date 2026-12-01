// Balance simulation: a greedy "bot player" plays the economy from src/core and records pacing.
// It runs in Node (tools/sim/cli.ts) and in the browser (sim.html), so it must stay pure.
import {
  DISH_TIERS,
  PRESTIGE,
  RESEARCH_IDS,
  collectResearch,
  finishedResearch,
  passTime,
  researchDuration,
  perkOffers,
  startResearch,
  starGainMultiplier,
  type PerkId,
  type ResearchId,
  SECTION_IDS,
  canFranchise,
  cityConfig,
  cityCostScale,
  dishCost,
  deliveryCost,
  deliveryFlow,
  arrivals,
  canBuyValet,
  SAVINGS_IDS,
  savingsCost,
  parkingCost,
  terraceCost,
  roofBarCost,
  canBuyRoofBar,
  seatingSplit,
  valetCost,
  incomeBreakdown,
  PANTRY,
  pantryCapacity,
  pantryUnlocked,
  supplierOf,
  supplierUpgradeCost,
  earn,
  activeIncomePerSecond,
  dayAverageBonusPerSecond,
  bakeryCost,
  canOpenBakery,
  canOpenFarm,
  advanceSchool,
  baseIncomePerSecond,
  canOpenSchool,
  chefOfCity,
  collectClass,
  schoolCost,
  schoolBuyPlan,
  farmCost,
  farmFreshBonus,
  cafeAverageFactor,
  cafeMorningFactor,
  busFlow,
  cafeCost,
  cafeIncomePerSecond,
  baristaIncomePerSecond,
  canBuyWing,
  nextWing,
  wingCost,
  canOpenHub,
  cateringIncomePerSecond,
  hubCost,
  busIncomePerSecond,
  busStopCost,
  newEconomy,
  nextLockedDish,
  pendingStars,
  prestige,
  sectionLoad,
  specialties,
  sectionUpgradeCost,
  throughput,
  type EconomyState,
  type SectionId,
} from '../../src/core/economy';

export interface SimOptions {
  // Total simulated active play time.
  maxSeconds: number;
  maxCycles: number;
  // Once the menu is complete, the bot stays until its stars per hour peak, times this factor.
  stayFactor: number;
  // Extra income multiplier, e.g. 2 to model a permanently active Rush ad.
  incomeBoost: number;
  // Stop the first time no useful purchase is affordable within this many seconds (used for calibration).
  stopAfterWait: number;
  // Real seconds per second of active play, for the Kitchen Lab (it also runs while the game is
  // closed): 4 means the player is in the game a quarter of the time. 0 turns the lab off.
  labTimeFactor: number;
  // Whether the bot picks franchise perks.
  perks: boolean;
  // How the bot spends on the six sections: 'greedy' buys whatever pays back soonest, 'even' always
  // upgrades the busiest section, 'specialist' runs kitchen, seating and waiters ahead while their
  // specialty bonus is below its cap (the rest only under pressure).
  policy: BotPolicy;
}

export type BotPolicy = 'greedy' | 'even' | 'specialist';
export const BOT_POLICIES: BotPolicy[] = ['greedy', 'even', 'specialist'];
// The specialist's sections, and the load above which it also upgrades one of the others.
const SPECIALIST_SECTIONS: SectionId[] = ['kitchen', 'seating', 'waiters'];
const SPECIALIST_PRESSURE = 1.4;

// The bot researches whatever of these finishes soonest (the others do not change active play),
// and picks perks in this order (first one offered wins).
const RESEARCH_PRIORITY: ResearchId[] = ['spices', 'suppliers'];
const PERK_PRIORITY: PerkId[] = ['chain', 'brand', 'headStart', 'grant', 'secondLab', 'manager'];

export const DEFAULT_OPTIONS: SimOptions = {
  maxSeconds: 12 * 3600,
  maxCycles: 5,
  stayFactor: 1,
  incomeBoost: 1,
  stopAfterWait: Infinity,
  labTimeFactor: 4,
  perks: true,
  policy: 'greedy',
};

export interface Sample {
  time: number;
  cycle: number;
  income: number;
  bottleneck: SectionId;
}

export interface CycleResult {
  index: number;
  city: string;
  startTime: number;
  duration: number;
  starsBefore: number;
  starsGained: number;
  finalIncome: number;
  purchases: number;
  longestWait: number;
  // How many times each section or dish was bought.
  purchasesByTarget: Record<string, number>;
  bottleneckSeconds: Record<SectionId, number>;
  // Seconds into the cycle at which each dish (menu position) was unlocked.
  dishUnlocks: { dish: number; time: number }[];
  // Seconds into the cycle at which the menu was complete (the first franchise point), or null.
  menuCompleteAt: number | null;
  finalSectionLevels: Record<SectionId, number>;
  // Specialty bonuses (0 to cap) and section loads at the end of the cycle.
  finalSpecialties: Record<SectionId, number>;
  finalLoads: Record<SectionId, number>;
  finalDishLevels: number[];
  // Savings tiers (energy/utilities/staff) at the end of the cycle.
  finalSavings: number[];
  // Delivery: when it opened (seconds into the cycle), courier level and its share of income at
  // the end, and the share of time the kitchen held it back.
  deliveryOpened: number | null;
  finalDeliveryLevel: number;
  deliveryShare: number;
  deliveryKitchenSeconds: number;
  // Parking: when the lot opened and valet service came (seconds into the cycle), the lot's level
  // and the bill multiplier from drivers at the end.
  parkingOpened: number | null;
  valetBought: number | null;
  finalParkingLevel: number;
  carBillMultiplier: number;
  // Terrace: when it opened and the roof bar came, its level and the bill multiplier from terrace guests
  // at the end.
  terraceOpened: number | null;
  roofBarBought: number | null;
  finalTerraceLevel: number;
  terraceBillMultiplier: number;
  // Bus stop: when it opened, its level, its share of income at the end and the share of time the
  // dining room had no seats for all the riders.
  busOpened: number | null;
  finalBusLevel: number;
  busShare: number;
  busSeatSeconds: number;
  // Courier hub: when it opened, its level and the share of income the catering orders bring at the end.
  hubOpened: number | null;
  finalHubLevel: number;
  // Sidewalk cafe: when it opened, its level, its share of the active income at the end (specials included), and the parking wings owned.
  cafeOpened: number | null;
  finalCafeLevel: number;
  bakeryOpened: number | null;
  finalBakeryLevel: number;
  farmOpened: number | null;
  finalFarmLevel: number;
  // The cooking school: when it opened, its level, and the chef cards its classes gave while the bot played.
  schoolOpened: number | null;
  finalSchoolLevel: number;
  schoolCards: number;
  // The base income per second about 8 minutes into the city (the shop's cash floor is calibrated from it, see SHOP.incomeFloor).
  baseIncome8min: number;
  cafeShare: number;
  finalWings: number;
  cateringShare: number;
  // Supplier tier at the end of the cycle and the time its first upgrade was bought.
  finalSupplier: number;
  supplierBought: number | null;
  // Seconds into the cycle at which each supplier tier was bought (tier 1 first).
  supplierTimes: number[];
  // Perk picked at the end of the cycle, and research levels at its end.
  perk: PerkId | null;
  labLevels: Record<ResearchId, number>;
}

export interface SimResult {
  options: SimOptions;
  cycles: CycleResult[];
  samples: Sample[];
}

const LOOKAHEAD_DISH_LEVEL = 10;

interface Option {
  label: string;
  // Sections and dishes this option levels up.
  targets: string[];
  cost: number;
  apply: (state: EconomyState) => void;
}

function candidates(state: EconomyState, policy: BotPolicy): Option[] {
  // The even bot only ever upgrades the busiest section (the weakest one).
  const busiest = throughput(state).bottleneck;
  let sections: readonly SectionId[] = SECTION_IDS;
  if (policy === 'even') sections = SECTION_IDS.filter((id) => id === busiest);
  if (policy === 'specialist') {
    // Fine dining: kitchen, seating and waiters run ahead; the other three only get upgraded when
    // one of them is under real pressure, or when the specialties are at their caps.
    const spec = specialties(state);
    const load = sectionLoad(state);
    const wanted = SPECIALIST_SECTIONS.filter((id) => spec[id].bonus < spec[id].cap);
    const others = SECTION_IDS.filter((id) => !SPECIALIST_SECTIONS.includes(id));
    const pressed = others.filter((id) => load[id] > SPECIALIST_PRESSURE);
    sections = wanted.length > 0 ? [...wanted, ...pressed] : SECTION_IDS;
  }
  const options: Option[] = sections.map((id) => ({
    label: id,
    targets: [id],
    cost: sectionUpgradeCost(state, id),
    apply: (s) => s.sectionLevels[id]++,
  }));

  options.push({ label: 'delivery', targets: ['delivery'], cost: deliveryCost(state), apply: (s) => s.deliveryLevel++ });
  for (const id of SAVINGS_IDS) options.push({ label: `savings ${id}`, targets: [`savings ${id}`], cost: savingsCost(state, id), apply: (s) => s.savings[id]++ });
  // The pantry's suppliers (bought by payback like everything else, see pantrySimMultiplier).
  if (pantryUnlocked(state)) {
    options.push({ label: 'supplier', targets: ['supplier'], cost: supplierUpgradeCost(state), apply: (s) => s.pantry.supplier++ });
  }
  // The hub (and its levels) is bought by payback like the rest; the bot plays actively, so catering counts on average.
  if (state.hubLevel > 0 || canOpenHub(state)) options.push({ label: 'hub', targets: ['hub'], cost: hubCost(state), apply: (s) => s.hubLevel++ });
  options.push({ label: 'bus', targets: ['bus'], cost: busStopCost(state), apply: (s) => s.busStopLevel++ });
  options.push({ label: 'parking', targets: ['parking'], cost: parkingCost(state), apply: (s) => s.parkingLevel++ });
  if (state.bakeryLevel > 0 || canOpenBakery(state)) options.push({ label: 'bakery', targets: ['bakery'], cost: bakeryCost(state), apply: (s) => s.bakeryLevel++ });
  if (state.farmLevel > 0 || canOpenFarm(state)) options.push({ label: 'farm', targets: ['farm'], cost: farmCost(state), apply: (s) => s.farmLevel++ });
  options.push({ label: 'cafe', targets: ['cafe'], cost: cafeCost(state), apply: (s) => s.cafeLevel++ });
  const wing = nextWing(state);
  if (wing && canBuyWing(state, wing)) options.push({ label: 'wing', targets: ['wing'], cost: wingCost(state, wing), apply: (s) => s.wings++ });
  options.push({ label: 'terrace', targets: ['terrace'], cost: terraceCost(state), apply: (s) => s.terraceLevel++ });
  if (canBuyRoofBar(state)) options.push({ label: 'roofBar', targets: ['roofBar'], cost: roofBarCost(state), apply: (s) => (s.roofBar = true) });
  if (canBuyValet(state)) options.push({ label: 'valet', targets: ['valet'], cost: valetCost(state), apply: (s) => (s.valet = true) });

  DISH_TIERS.forEach((_, i) => {
    if (state.dishLevels[i] > 0 || i === nextLockedDish(state)) {
      options.push({ label: dishLabel(i), targets: [dishLabel(i)], cost: dishCost(state, i), apply: (s) => s.dishLevels[i]++ });
    }
  });

  // A fresh dish earns little at level 1; a player looks ahead to its first few levels.
  const next = nextLockedDish(state);
  if (next >= 0) {
    const after = clone(state);
    let cost = 0;
    while (after.dishLevels[next] < LOOKAHEAD_DISH_LEVEL) {
      cost += dishCost(after, next);
      after.dishLevels[next]++;
    }
    options.push({
      label: `${dishLabel(next)} to ${LOOKAHEAD_DISH_LEVEL}`,
      targets: Array<string>(LOOKAHEAD_DISH_LEVEL).fill(dishLabel(next)),
      cost,
      apply: (s) => (s.dishLevels[next] = LOOKAHEAD_DISH_LEVEL),
    });
  }
  return options;
}

// Cities have different dishes, so reports name dishes by menu position.
export function dishLabel(index: number): string {
  return `dish ${index + 1}`;
}

// Stars per second of the current run, without rounding down, after earning `extra` more.
function starRate(state: EconomyState, elapsed: number, extra = 0, extraTime = 0): number {
  const reputation = state.runReputation + extra / cityCostScale(state.city);
  return ((reputation / PRESTIGE.starDivisor) ** PRESTIGE.starExponent * starGainMultiplier(state)) / Math.max(elapsed + extraTime, 1);
}

function clone(state: EconomyState): EconomyState {
  return {
    ...state,
    sectionLevels: { ...state.sectionLevels },
    dishLevels: [...state.dishLevels],
    lab: { levels: { ...state.lab.levels }, slots: state.lab.slots.map((slot) => ({ ...slot })) },
    perks: { ...state.perks },
    savings: { ...state.savings },
    chefs: structuredClone(state.chefs),
    purchases: { ...state.purchases },
    pantry: { ...state.pantry },
  };
}

// The pantry as an active player lives it: the bot restocks at every session, so the pantry is stocked
// min(1, capacity / PANTRY.simAwaySeconds) of the real time (the bigger the pantry, the longer the
// breaks it covers), and every stocked second was paid for. The auto-order tier is stocked all the time.
// Offline income is not simulated, which is why only this share counts.
export function pantrySimMultiplier(state: EconomyState): number {
  if (!pantryUnlocked(state)) return 1;
  const share = state.pantry.supplier >= PANTRY.autoOrderTier ? 1 : Math.min(1, pantryCapacity(state) / PANTRY.simAwaySeconds);
  // The farm's produce is pure gain: restocking is priced on the plain bonus.
  const net = PANTRY.freshBonus * (1 - PANTRY.restockCostFraction * (1 - supplierOf(state).discount)) + farmFreshBonus(state);
  return 1 + share * net;
}

function bonusesOf(state: EconomyState): Record<SectionId, number> {
  const all = specialties(state);
  return Object.fromEntries(SECTION_IDS.map((id) => [id, all[id].bonus])) as Record<SectionId, number>;
}

function emptyBottleneckTimes(): Record<SectionId, number> {
  return Object.fromEntries(SECTION_IDS.map((id) => [id, 0])) as Record<SectionId, number>;
}

export function simulate(partial: Partial<SimOptions> = {}): SimResult {
  const options = { ...DEFAULT_OPTIONS, ...partial };
  const cycles: CycleResult[] = [];
  const samples: Sample[] = [];

  let state = newEconomy();
  let time = 0;
  let cycle = newCycle(0, 0, 0);
  let lastSampleTime = -Infinity;
  // When this run's stars per hour peaked (null until then).
  let peakTime: number | null = null;

  function newCycle(index: number, startTime: number, starsBefore: number): CycleResult {
    return {
      index,
      city: cityConfig(state.city).id,
      startTime,
      duration: 0,
      starsBefore,
      starsGained: 0,
      finalIncome: 0,
      purchases: 0,
      longestWait: 0,
      purchasesByTarget: {},
      bottleneckSeconds: emptyBottleneckTimes(),
      dishUnlocks: [{ dish: 0, time: 0 }],
      menuCompleteAt: null,
      finalSectionLevels: { ...state.sectionLevels },
      finalSpecialties: bonusesOf(state),
      finalLoads: sectionLoad(state),
      finalDishLevels: [...state.dishLevels],
      finalSavings: SAVINGS_IDS.map((id) => state.savings[id]),
      deliveryOpened: null,
      finalDeliveryLevel: 0,
      deliveryShare: 0,
      deliveryKitchenSeconds: 0,
      parkingOpened: null,
      valetBought: null,
      finalParkingLevel: 0,
      carBillMultiplier: 1,
      terraceOpened: null,
      roofBarBought: null,
      finalTerraceLevel: 0,
      terraceBillMultiplier: 1,
      busOpened: null,
      finalBusLevel: 0,
      busShare: 0,
      busSeatSeconds: 0,
      hubOpened: null,
      finalHubLevel: 0,
      cafeOpened: null,
      finalCafeLevel: 0,
      bakeryOpened: null,
      finalBakeryLevel: 0,
      farmOpened: null,
      finalFarmLevel: 0,
      schoolOpened: null,
      finalSchoolLevel: 0,
      schoolCards: 0,
      baseIncome8min: 0,
      cafeShare: 0,
      finalWings: 0,
      cateringShare: 0,
      finalSupplier: 0,
      supplierBought: null,
      supplierTimes: [],
      perk: null,
      labLevels: { ...state.lab.levels },
    };
  }

  // The bot plays actively, so the buses and the day's rushes and nights count on average.
  const income = (s: EconomyState) => (activeIncomePerSecond(s) + dayAverageBonusPerSecond(s)) * options.incomeBoost * pantrySimMultiplier(s);

  // Collects finished research and keeps every lab slot busy.
  function tendLab(): void {
    if (options.labTimeFactor <= 0) return;
    for (const id of finishedResearch(state)) collectResearch(state, id);
    const byDuration = (ids: ResearchId[]) => [...ids].sort((a, b) => researchDuration(state, a) - researchDuration(state, b));
    for (const id of [...byDuration(RESEARCH_PRIORITY), ...byDuration([...RESEARCH_IDS])]) startResearch(state, id);
  }

  // Active seconds until the next lab project finishes.
  function nextLabEvent(): number {
    if (options.labTimeFactor <= 0 || state.lab.slots.length === 0) return Infinity;
    return Math.min(...state.lab.slots.map((slot) => slot.remaining)) / options.labTimeFactor;
  }

  // The school's value is cards, not income, so it is not part of the payback race: the bot recruits the city's chef with its
  // first cards (only for the requirement: the chef's income skill is not counted, so city times stay comparable), opens the
  // school once it costs a small share of its money, levels it the same way and collects every class.
  function tendSchool(): void {
    const chef = chefOfCity(state.city);
    const had = state.chefs.levels[chef];
    state.chefs.levels[chef] = Math.max(1, had);
    const open = state.schoolLevel > 0 || canOpenSchool(state);
    state.chefs.levels[chef] = had;
    const cost = state.schoolLevel === 0 ? schoolCost(state) : schoolBuyPlan(state, 1).cost;
    if (open && state.money >= cost * 25) {
      state.money -= cost;
      if (state.schoolLevel === 0) cycle.schoolOpened = time - cycle.startTime;
      state.schoolLevel++;
    }
  }

  function advance(seconds: number): void {
    const inc = income(state);
    earn(state, inc * seconds);
    // Classes run while the bot plays (offline time is not simulated); graduates are collected at once.
    if (state.schoolLevel > 0) {
      advanceSchool(state, seconds);
      cycle.schoolCards += collectClass(state);
    }
    if (options.labTimeFactor > 0) passTime(state, seconds * options.labTimeFactor);
    cycle.bottleneckSeconds[throughput(state).bottleneck] += seconds;
    if (state.deliveryLevel > 0 && deliveryFlow(state).limitedBy === 'kitchen') cycle.deliveryKitchenSeconds += seconds;
    if (state.busStopLevel > 0 && busFlow(state).limitedBy === 'seats') cycle.busSeatSeconds += seconds;
    cycle.longestWait = Math.max(cycle.longestWait, seconds);
    time += seconds;
    if (cycle.baseIncome8min === 0 && time - cycle.startTime >= 480) cycle.baseIncome8min = baseIncomePerSecond(state);
  }

  function sample(): void {
    if (time - lastSampleTime < 15) return;
    lastSampleTime = time;
    samples.push({ time, cycle: cycle.index, income: income(state), bottleneck: throughput(state).bottleneck });
  }

  function closeCycle(): void {
    cycle.duration = time - cycle.startTime;
    cycle.finalIncome = income(state);
    cycle.finalSectionLevels = { ...state.sectionLevels };
    cycle.finalSpecialties = bonusesOf(state);
    cycle.finalLoads = sectionLoad(state);
    cycle.finalDishLevels = [...state.dishLevels];
    cycle.finalSavings = SAVINGS_IDS.map((id) => state.savings[id]);
    cycle.finalDeliveryLevel = state.deliveryLevel;
    cycle.finalParkingLevel = state.parkingLevel;
    cycle.carBillMultiplier = arrivals(state).billMultiplier;
    cycle.finalTerraceLevel = state.terraceLevel;
    cycle.terraceBillMultiplier = seatingSplit(state).billMultiplier;
    cycle.finalBusLevel = state.busStopLevel;
    cycle.finalHubLevel = state.hubLevel;
    cycle.finalCafeLevel = state.cafeLevel;
    cycle.finalBakeryLevel = state.bakeryLevel;
    cycle.finalFarmLevel = state.farmLevel;
    cycle.finalSchoolLevel = state.schoolLevel;
    cycle.finalWings = state.wings;
    cycle.cafeShare = (cafeIncomePerSecond(state) * cafeAverageFactor(cafeMorningFactor(state)) + baristaIncomePerSecond(state)) / Math.max(income(state), 1e-300);
    cycle.cateringShare = cateringIncomePerSecond(state) / Math.max(activeIncomePerSecond(state), 1e-300);
    cycle.busShare = busIncomePerSecond(state) / Math.max(activeIncomePerSecond(state), 1e-300);
    const split = incomeBreakdown(state);
    cycle.deliveryShare = split.delivery / Math.max(split.dineIn + split.delivery, 1e-300);
    cycle.finalSupplier = state.pantry.supplier;
    cycle.labLevels = { ...state.lab.levels };
    cycles.push(cycle);
  }

  sample();
  while (time < options.maxSeconds) {
    tendLab();
    tendSchool();
    const inc = income(state);
    const elapsed = time - cycle.startTime;

    // Pick the purchase that pays for itself soonest, counting the time spent saving up for it.
    let best: Option | null = null;
    let bestScore = Infinity;
    let bestWait = 0;
    let shortestWait = Infinity;
    for (const option of candidates(state, options.policy)) {
      const after = clone(state);
      option.apply(after);
      const gain = income(after) - inc;
      if (gain <= 0 || !Number.isFinite(option.cost)) continue;
      const wait = Math.max(0, (option.cost - state.money) / inc);
      shortestWait = Math.min(shortestWait, wait);
      const score = wait + option.cost / gain;
      if (score < bestScore) {
        best = option;
        bestScore = score;
        bestWait = wait;
      }
    }

    // Time until the bot is willing to franchise (Infinity while the menu is incomplete).
    let timeToPrestige = Infinity;
    if (canFranchise(state) || (nextLockedDish(state) < 0 && !best)) {
      const wait = best ? bestWait : 0;
      if (peakTime === null && (!best || starRate(state, elapsed, inc * wait, wait) < starRate(state, elapsed))) {
        peakTime = elapsed;
      }
      if (peakTime !== null) timeToPrestige = Math.max(0, peakTime * options.stayFactor - elapsed);
      // At least one star is needed to franchise.
      const reputationForOne = PRESTIGE.starDivisor - state.runReputation;
      timeToPrestige = Math.max(timeToPrestige, (reputationForOne * cityCostScale(state.city)) / inc);
    }

    // A lab project finishing first changes the numbers: go there and decide again.
    const labEvent = nextLabEvent();
    if (labEvent < Math.min(timeToPrestige, best ? bestWait : Infinity)) {
      advance(labEvent);
      continue;
    }

    if (timeToPrestige <= bestWait || !best) {
      if (!Number.isFinite(timeToPrestige)) break;
      advance(timeToPrestige);
      cycle.starsGained = pendingStars(state);
      closeCycle();
      const offers = options.perks ? perkOffers(state) : [];
      cycle.perk = PERK_PRIORITY.find((id) => offers.includes(id)) ?? null;
      if (cycles.length >= options.maxCycles) break;
      state = prestige(state, cycle.perk);
      cycle = newCycle(cycles.length, time, state.stars);
      lastSampleTime = -Infinity;
      peakTime = null;
      sample();
      continue;
    }

    if (shortestWait > options.stopAfterWait) break;
    advance(bestWait);
    state.money = Math.max(0, state.money - best.cost);
    const lockedBefore = nextLockedDish(state);
    if (best.label === 'delivery' && state.deliveryLevel === 0) cycle.deliveryOpened = time - cycle.startTime;
    if (best.label === 'parking' && state.parkingLevel === 0) cycle.parkingOpened = time - cycle.startTime;
    if (best.label === 'valet') cycle.valetBought = time - cycle.startTime;
    if (best.label === 'terrace' && state.terraceLevel === 0) cycle.terraceOpened = time - cycle.startTime;
    if (best.label === 'roofBar') cycle.roofBarBought = time - cycle.startTime;
    if (best.label === 'supplier' && cycle.supplierBought === null) cycle.supplierBought = time - cycle.startTime;
    if (best.label === 'supplier') cycle.supplierTimes.push(time - cycle.startTime);
    if (best.label === 'hub' && state.hubLevel === 0) cycle.hubOpened = time - cycle.startTime;
    if (best.label === 'farm' && state.farmLevel === 0) cycle.farmOpened = time - cycle.startTime;
    if (best.label === 'bakery' && state.bakeryLevel === 0) cycle.bakeryOpened = time - cycle.startTime;
    if (best.label === 'cafe' && state.cafeLevel === 0) cycle.cafeOpened = time - cycle.startTime;
    if (best.label === 'bus' && state.busStopLevel === 0) cycle.busOpened = time - cycle.startTime;
    best.apply(state);
    if (lockedBefore >= 0 && state.dishLevels[lockedBefore] > 0) {
      cycle.dishUnlocks.push({ dish: lockedBefore, time: time - cycle.startTime });
    }
    if (cycle.menuCompleteAt === null && nextLockedDish(state) < 0) cycle.menuCompleteAt = time - cycle.startTime;
    cycle.purchases++;
    for (const target of best.targets) {
      cycle.purchasesByTarget[target] = (cycle.purchasesByTarget[target] ?? 0) + 1;
    }
    sample();
  }

  if (cycles.length === 0 || cycles[cycles.length - 1] !== cycle) {
    cycle.starsGained = pendingStars(state);
    closeCycle();
  }
  return { options, cycles, samples };
}

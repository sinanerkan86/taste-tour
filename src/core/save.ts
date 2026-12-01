import {
  BAKERY,
  FARM,
  SCHOOL,
  CHEF,
  CHEF_IDS,
  DAILY,
  WEEKLY,
  ONE_TIME_IDS,
  SHOP,
  SAFE,
  SAVINGS_IDS,
  savingsMaxTier,
  chefMaxLevel,
  cardsSpentOn,
  DISH_TIERS,
  PERK_IDS,
  TASK_KINDS,
  RESEARCH_IDS,
  SECTION_IDS,
  cityCostScale,
  classSeconds,
  dayLength,
  highestChef,
  recruitedChefs,
  earningsOver,
  labSlotCount,
  offlineCapSeconds,
  newEconomy,
  perkMaxLevel,
  maxSupplierTier,
  newPantry,
  pantryCapacity,
  researchMaxLevel,
  type DailyTask,
  type EconomyState,
  type LabSlot,
  type ResearchId,
} from './economy';
import { sanitizeName } from './restaurantName';

// 2: chef collection (saves from version 1 get the chef cards their past cities would have given).
export const SAVE_VERSION = 2;

export interface SaveData {
  version: number;
  // Wall-clock time (ms since epoch) when the save was written.
  savedAt: number;
  economy: EconomyState;
  // Ids of one-time hints the player has already seen.
  seenHints: string[];
  // The player's name for the restaurant (the sign above the door); null until they have chosen one.
  // It is their brand, so it stays through franchises.
  restaurantName: string | null;
}

export function createSave(economy: EconomyState, now: number, seenHints: string[] = [], restaurantName: string | null = null): SaveData {
  return { version: SAVE_VERSION, savedAt: now, economy, seenHints: [...seenHints], restaurantName };
}

export function serializeSave(data: SaveData): string {
  return JSON.stringify(data);
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

// Parses and repairs a save. Missing sections or dishes (added in later versions) get
// their starting values. Returns null if the data is unusable.
export function parseSave(json: string): SaveData | null {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof raw !== 'object' || raw === null) return null;
  const data = raw as Partial<SaveData>;
  const saved = data.economy as Partial<EconomyState> | undefined;
  if (typeof saved !== 'object' || saved === null) return null;

  const fresh = newEconomy();
  const city = Math.max(0, Math.floor(finiteOr(saved.city, 0)));
  const runEarnings = Math.max(0, finiteOr(saved.runEarnings, 0));
  const economy: EconomyState = {
    money: Math.max(0, finiteOr(saved.money, 0)),
    lifetimeEarnings: Math.max(0, finiteOr(saved.lifetimeEarnings, 0)),
    runEarnings,
    // Saves from before cities existed only have run earnings.
    runReputation: Math.max(0, finiteOr(saved.runReputation, runEarnings / cityCostScale(city))),
    stars: Math.max(0, Math.floor(finiteOr(saved.stars, 0))),
    city,
    // One entry per finished city; saves from before the world map count those cities as 0.
    cityStars: Array.from({ length: city }, (_, i) => Math.max(0, Math.floor(finiteOr(saved.cityStars?.[i], 0)))),
    sectionLevels: { ...fresh.sectionLevels },
    dishLevels: [...fresh.dishLevels],
    rushSeconds: Math.max(0, finiteOr(saved.rushSeconds, 0)),
    timeSkipCooldown: Math.max(0, finiteOr(saved.timeSkipCooldown, 0)),
    staffCooldown: Math.max(0, finiteOr(saved.staffCooldown, 0)),
    chefCardCooldown: Math.max(0, finiteOr(saved.chefCardCooldown, 0)),
    reviewSeconds: Math.max(0, finiteOr(saved.reviewSeconds, 0)),
    lab: fresh.lab,
    perks: fresh.perks,
    daily: fresh.daily,
    chefs: fresh.chefs,
    purchases: fresh.purchases,
    safeLevel: 0,
    savings: fresh.savings,
    pantry: newPantry(),
    deliveryLevel: Math.max(0, Math.floor(finiteOr(saved.deliveryLevel, 0))),
    parkingLevel: Math.max(0, Math.floor(finiteOr(saved.parkingLevel, 0))),
    // Valet service needs a lot.
    valet: saved.valet === true && finiteOr(saved.parkingLevel, 0) >= 1,
    busStopLevel: Math.max(0, Math.floor(finiteOr(saved.busStopLevel, 0))),
    // The hub needs delivery to be open.
    hubLevel: finiteOr(saved.deliveryLevel, 0) >= 1 ? Math.max(0, Math.floor(finiteOr(saved.hubLevel, 0))) : 0,
    // The sidewalk cafe needs the lot-free left plot only; parking wings need a lot of a size worth them.
    cafeLevel: Math.max(0, Math.floor(finiteOr(saved.cafeLevel, 0))),
    // The bakery partnership needs a cafe of the minimum size.
    bakeryLevel: finiteOr(saved.cafeLevel, 0) >= BAKERY.minCafeLevel ? Math.max(0, Math.floor(finiteOr(saved.bakeryLevel, 0))) : 0,
    // The urban farm needs the pantry's supplier tier.
    farmLevel: finiteOr(saved.pantry?.supplier, 0) >= FARM.minSupplierTier ? Math.max(0, Math.floor(finiteOr(saved.farmLevel, 0))) : 0,
    schoolLevel: Math.max(0, Math.floor(finiteOr(saved.schoolLevel, 0))),
    schoolProgress: Math.max(0, finiteOr(saved.schoolProgress, 0)),
    schoolSpedUp: saved.schoolSpedUp === true,
    franchiseOfferEnds: 0,
    grantedTokens: [],
    wings: finiteOr(saved.parkingLevel, 0) >= 1 ? Math.min(2, Math.max(0, Math.floor(finiteOr(saved.wings, 0)))) : 0,
    // Where the restaurant's day stands (older saves start in the morning).
    dayTime: Math.max(0, finiteOr(saved.dayTime, 0)) % dayLength(),
    // Night cleaning (older saves start clean).
    dayIndex: Math.max(0, Math.floor(finiteOr(saved.dayIndex, 0))),
    cleanProgress: Math.min(1, Math.max(0, finiteOr(saved.cleanProgress, 1))),
    nightCrewUsed: Math.floor(finiteOr(saved.nightCrewUsed, -1)),
    terraceLevel: Math.max(0, Math.floor(finiteOr(saved.terraceLevel, 0))),
    // A roof bar needs a terrace.
    roofBar: saved.roofBar === true && finiteOr(saved.terraceLevel, 0) >= 1,
  };
  for (const id of CHEF_IDS) {
    economy.chefs.levels[id] = Math.min(chefMaxLevel(), Math.max(0, Math.floor(finiteOr(saved.chefs?.levels?.[id], 0))));
  }
  economy.chefs.pool = Math.max(0, Math.floor(finiteOr(saved.chefs?.pool, 0)));
  // The chef on duty must be recruited. Saves from before the head chef have no entry: the highest-level chef takes the kitchen once.
  const savedDuty = saved.chefs?.dutyChef;
  if (savedDuty === undefined) economy.chefs.dutyChef = highestChef(economy.chefs);
  else economy.chefs.dutyChef = savedDuty !== null && economy.chefs.levels[savedDuty] > 0 ? savedDuty : null;
  // The cooking school needs a recruited chef; a class never runs past its length.
  if (recruitedChefs(economy) < SCHOOL.minChefsRecruited) economy.schoolLevel = 0;
  economy.schoolProgress = economy.schoolLevel > 0 ? Math.min(economy.schoolProgress, classSeconds(economy.schoolLevel, economy.chefs)) : 0;
  if (economy.schoolLevel <= 0) economy.schoolSpedUp = false;
  // Saves from 1.3.0-1.4.x kept cards per chef: they all go into the shared pool.
  const perChef = (saved.chefs as { cards?: Record<string, unknown> } | undefined)?.cards;
  if (typeof perChef === 'object' && perChef !== null) {
    for (const value of Object.values(perChef)) economy.chefs.pool += Math.max(0, Math.floor(finiteOr(value, 0)));
  }
  // Pantry (saves from before it start empty with the street market): a known tier, a stock within its capacity.
  economy.pantry.supplier = Math.min(maxSupplierTier(), Math.max(0, Math.floor(finiteOr(saved.pantry?.supplier, 0))));
  economy.pantry.stockSeconds = Math.min(pantryCapacity(economy), Math.max(0, finiteOr(saved.pantry?.stockSeconds, 0)));
  economy.pantry.autoOrder = saved.pantry?.autoOrder === true;
  economy.pantry.starterUsed = saved.pantry?.starterUsed === true;
  for (const id of SAVINGS_IDS) economy.savings[id] = Math.min(savingsMaxTier(id), Math.max(0, Math.floor(finiteOr(saved.savings?.[id], 0))));
  for (const id of ONE_TIME_IDS) economy.purchases[id] = saved.purchases?.[id] === true;
  // The franchise kit offer's deadline (a bought kit is never offered again) and the paid-out consumable tokens (strings, the last ones).
  economy.franchiseOfferEnds = economy.purchases.franchise_kit ? 0 : Math.max(0, finiteOr(saved.franchiseOfferEnds, 0));
  economy.grantedTokens = Array.isArray(saved.grantedTokens) ? saved.grantedTokens.filter((token) => typeof token === 'string' && token.length > 0).slice(-SHOP.tokenMemory) : [];
  economy.safeLevel = Math.min(SAFE.costs.length, Math.max(0, Math.floor(finiteOr(saved.safeLevel, 0))));
  for (const id of PERK_IDS) {
    economy.perks[id] = Math.min(perkMaxLevel(id), Math.max(0, Math.floor(finiteOr(saved.perks?.[id], 0))));
  }
  for (const id of RESEARCH_IDS) {
    economy.lab.levels[id] = Math.min(researchMaxLevel(id), Math.max(0, Math.floor(finiteOr(saved.lab?.levels?.[id], 0))));
  }
  // Running projects: known, not maxed, one slot each, no more than the slots the perks allow.
  const slots = Array.isArray(saved.lab?.slots) ? (saved.lab.slots as Partial<LabSlot>[]) : [];
  for (const slot of slots) {
    const id = slot?.research as ResearchId;
    if (!RESEARCH_IDS.includes(id) || economy.lab.slots.some((s) => s.research === id)) continue;
    if (economy.lab.levels[id] >= researchMaxLevel(id) || economy.lab.slots.length >= labSlotCount(economy)) continue;
    economy.lab.slots.push({ research: id, remaining: Math.max(0, finiteOr(slot.remaining, 0)), ...(slot.spedUp === true && { spedUp: true }) });
  }
  for (const id of SECTION_IDS) {
    economy.sectionLevels[id] = Math.max(1, Math.floor(finiteOr(saved.sectionLevels?.[id], 1)));
  }
  DISH_TIERS.forEach((_, i) => {
    economy.dishLevels[i] = Math.max(fresh.dishLevels[i], Math.floor(finiteOr(saved.dishLevels?.[i], 0)));
  });

  // Daily rewards and tasks (saves from before them start fresh).
  const daily = saved.daily;
  if (typeof daily === 'object' && daily !== null) {
    economy.daily.streak = Math.max(0, Math.floor(finiteOr(daily.streak, 0)));
    economy.daily.lastClaimDay = Math.floor(finiteOr(daily.lastClaimDay, -1));
    economy.daily.taskDay = Math.floor(finiteOr(daily.taskDay, -1));
    economy.daily.chestClaimed = daily.chestClaimed === true;
    economy.daily.tasks = parseTasks(daily.tasks, DAILY.taskRewards.length);
    // A broken task list is rolled again.
    if (economy.daily.tasks.length !== DAILY.taskRewards.length) economy.daily.taskDay = -1;
    // Weekly tasks and the streak saver (saves from before them roll this week's tasks).
    economy.daily.week = Math.floor(finiteOr(daily.week, -1));
    economy.daily.weeklyChestClaimed = daily.weeklyChestClaimed === true;
    economy.daily.saverWeek = Math.floor(finiteOr(daily.saverWeek, -1));
    economy.daily.weeklyTasks = parseTasks(daily.weeklyTasks, WEEKLY.taskCount);
    if (economy.daily.weeklyTasks.length !== WEEKLY.taskCount) economy.daily.week = -1;
  }

  if (finiteOr(data.version, 1) < 2) backPayChefCards(economy);

  const seenHints = Array.isArray(data.seenHints) ? data.seenHints.filter((id) => typeof id === 'string') : [];

  return { version: SAVE_VERSION, savedAt: finiteOr(data.savedAt, Date.now()), economy, seenHints, restaurantName: sanitizeName(data.restaurantName) };
}

// A saved task list: known kinds only, sane numbers, at most `count` tasks.
function parseTasks(value: unknown, count: number): DailyTask[] {
  const tasks = Array.isArray(value) ? (value as Partial<DailyTask>[]) : [];
  return tasks
    .slice(0, count)
    .filter((task) => TASK_KINDS.includes(task?.kind as DailyTask['kind']))
    .map((task) => {
      const target = Math.max(1, finiteOr(task.target, 1));
      return {
        kind: task.kind as DailyTask['kind'],
        target,
        progress: Math.min(target, Math.max(0, finiteOr(task.progress, 0))),
        claimed: task.claimed === true,
      };
    });
}

// Saves from before the chef collection: every finished city pays the cards it would have given
// (its dishes and the franchise), and the current city's dishes already on the menu are paid
// unless the cards held and spent already cover them (cards given since the update).
function backPayChefCards(economy: EconomyState): void {
  const perCity = (DISH_TIERS.length - 1) * CHEF.dishCards + CHEF.franchiseCards;
  const unlocked = economy.dishLevels.filter((level, i) => level > 0 && DISH_TIERS[i].unlockCost > 0).length;
  const had = economy.chefs.pool + CHEF_IDS.reduce((sum, id) => sum + cardsSpentOn(economy, id), 0);
  economy.chefs.pool += economy.city * perCity + Math.max(0, unlocked * CHEF.dishCards - had);
}

export interface OfflineReward {
  // Seconds that count toward the reward (after the cap).
  seconds: number;
  // The cap that applied (Night Shift research raises it).
  capSeconds: number;
  // Real time away, for display.
  secondsAway: number;
  amount: number;
}

// What the restaurant earned while the game was not running. A clock set backwards counts as zero.
export function offlineReward(
  economy: EconomyState,
  awaySince: number,
  now: number,
  capSeconds: number = offlineCapSeconds(economy),
): OfflineReward {
  const secondsAway = Math.max(0, (now - awaySince) / 1000);
  const seconds = Math.min(secondsAway, capSeconds);
  // Rush keeps running while the player is away.
  return { seconds, capSeconds, secondsAway, amount: earningsOver(economy, seconds) };
}

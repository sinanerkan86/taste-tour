// Usage: npm run sim [-- --boost 2 --hours 12 --cycles 5 --stay 1.5 --lab 4 --perks 1 --policy greedy|even|specialist|all]
import { DISH_TIERS, RESEARCH_IDS, SECTION_IDS } from '../../src/core/economy';
import { formatDuration, formatNumber } from '../../src/core/format';
import { BOT_POLICIES, dishLabel, simulate, type BotPolicy, type SimOptions } from './simulate';

let policyArg = 'greedy';

function parseArgs(argv: string[]): Partial<SimOptions> {
  const options: Partial<SimOptions> = {};
  for (let i = 0; i < argv.length; i += 2) {
    const value = Number(argv[i + 1]);
    if (argv[i] === '--policy') policyArg = argv[i + 1];
    if (argv[i] === '--boost') options.incomeBoost = value;
    if (argv[i] === '--hours') options.maxSeconds = value * 3600;
    if (argv[i] === '--cycles') options.maxCycles = value;
    if (argv[i] === '--stay') options.stayFactor = value;
    if (argv[i] === '--lab') options.labTimeFactor = value;
    if (argv[i] === '--perks') options.perks = value !== 0;
  }
  return options;
}

const baseOptions = parseArgs(process.argv.slice(2));

// Compare the bot policies: city times and stars side by side.
if (policyArg === 'all') {
  const runs = BOT_POLICIES.map((policy) => ({ policy, result: simulate({ ...baseOptions, policy }) }));
  console.log('\nCity time by bot policy (the best and worst should be within ~15% of each other)');
  const count = Math.max(...runs.map((r) => r.result.cycles.length));
  const rows = [];
  for (let i = 0; i < count; i++) {
    const row: Record<string, string | number> = { cycle: i + 1, city: runs[0].result.cycles[i]?.city ?? '-' };
    for (const { policy, result } of runs) {
      const c = result.cycles[i];
      row[policy] = c ? `${formatDuration(c.duration)} / ${c.starsGained}* (menu ${c.menuCompleteAt === null ? '-' : formatDuration(c.menuCompleteAt)})` : '-';
    }
    rows.push(row);
  }
  console.table(rows);
  console.log('Total time (s), stars and stars per hour');
  const totals = runs.map(({ policy, result }) => {
    const total = Math.round(result.cycles.reduce((sum, c) => sum + c.duration, 0));
    const stars = result.cycles.reduce((sum, c) => sum + c.starsGained, 0);
    return { policy, total, stars, 'stars/h': Math.round((stars / total) * 3600 * 10) / 10 };
  });
  console.table(totals);
  const best = Math.max(...totals.map((t) => t['stars/h']));
  const worst = Math.min(...totals.map((t) => t['stars/h']));
  console.log(`Slowest policy earns ${Math.round((1 - worst / best) * 100)}% fewer stars per hour than the fastest`);
  for (const { policy, result } of runs) printSpread(policy, result);
  process.exit(0);
}

const result = simulate({ ...baseOptions, policy: policyArg as BotPolicy });
printSpread(policyArg, result);

console.log('\nCycles');
console.table(
  result.cycles.map((c) => ({
    cycle: c.index + 1,
    city: c.city,
    duration: formatDuration(c.duration),
    'menu complete': c.menuCompleteAt === null ? '-' : formatDuration(c.menuCompleteAt),
    'stars before': c.starsBefore,
    'stars gained': c.starsGained,
    'final income/s': formatNumber(c.finalIncome),
    purchases: c.purchases,
    'longest wait': formatDuration(c.longestWait),
    perk: c.perk ?? '-',
    lab: RESEARCH_IDS.map((id) => c.labLevels[id]).join('/'),
    savings: c.finalSavings.join('/'),
  })),
);

console.log('Bottleneck share of time (%)');
console.table(
  result.cycles.map((c) =>
    Object.fromEntries([
      ['cycle', c.index + 1],
      ...SECTION_IDS.map((id) => [id, Math.round((c.bottleneckSeconds[id] / c.duration) * 100)]),
    ]),
  ),
);

console.log('Upgrades bought per section (%)');
console.table(
  result.cycles.map((c) => {
    const total = SECTION_IDS.reduce((sum, id) => sum + (c.purchasesByTarget[id] ?? 0), 0);
    return Object.fromEntries([
      ['cycle', c.index + 1],
      ...SECTION_IDS.map((id) => [id, Math.round(((c.purchasesByTarget[id] ?? 0) / total) * 100)]),
    ]);
  }),
);

console.log('Dish unlock time within cycle');
console.table(
  result.cycles.map((c) =>
    Object.fromEntries([
      ['cycle', c.index + 1],
      ...DISH_TIERS.map((_, i) => {
        const unlock = c.dishUnlocks.find((u) => u.dish === i);
        return [dishLabel(i), unlock ? formatDuration(unlock.time) : '-'];
      }),
    ]),
  ),
);

console.log('Delivery');
console.table(
  result.cycles.map((c) => ({
    cycle: c.index + 1,
    opened: c.deliveryOpened === null ? '-' : formatDuration(c.deliveryOpened),
    level: c.finalDeliveryLevel,
    'share of income at the end (%)': Math.round(c.deliveryShare * 100),
    'kitchen-limited time (%)': Math.round((c.deliveryKitchenSeconds / c.duration) * 100),
    'courier upgrades (%)': Math.round(((c.purchasesByTarget.delivery ?? 0) / Math.max(c.purchases, 1)) * 100),
  })),
);

console.log('Parking');
console.table(
  result.cycles.map((c) => ({
    cycle: c.index + 1,
    opened: c.parkingOpened === null ? '-' : formatDuration(c.parkingOpened),
    level: c.finalParkingLevel,
    valet: c.valetBought === null ? '-' : formatDuration(c.valetBought),
    'bill bonus at the end (%)': Math.round((c.carBillMultiplier - 1) * 100),
    'parking upgrades (%)': Math.round(((c.purchasesByTarget.parking ?? 0) / Math.max(c.purchases, 1)) * 100),
  })),
);

console.log('Terrace');
console.table(
  result.cycles.map((c) => ({
    cycle: c.index + 1,
    opened: c.terraceOpened === null ? '-' : formatDuration(c.terraceOpened),
    level: c.finalTerraceLevel,
    bar: c.roofBarBought === null ? '-' : formatDuration(c.roofBarBought),
    'bill bonus at the end (%)': Math.round((c.terraceBillMultiplier - 1) * 100),
    'terrace upgrades (%)': Math.round(((c.purchasesByTarget.terrace ?? 0) / Math.max(c.purchases, 1)) * 100),
  })),
);

console.log('Pantry (stocked share of the real time is modelled, see PANTRY.simAwaySeconds)');
console.table(
  result.cycles.map((c) => ({
    cycle: c.index + 1,
    'tier 1': c.supplierTimes[0] === undefined ? '-' : formatDuration(c.supplierTimes[0]),
    'tier 2': c.supplierTimes[1] === undefined ? '-' : formatDuration(c.supplierTimes[1]),
    'tier 3': c.supplierTimes[2] === undefined ? '-' : formatDuration(c.supplierTimes[2]),
    'tier 4': c.supplierTimes[3] === undefined ? '-' : formatDuration(c.supplierTimes[3]),
    'city time': formatDuration(c.duration),
  })),
);

console.log('Bus stop');
console.table(
  result.cycles.map((c) => ({
    cycle: c.index + 1,
    opened: c.busOpened === null ? '-' : formatDuration(c.busOpened),
    level: c.finalBusLevel,
    'share of income at the end (%)': Math.round(c.busShare * 100),
    'seat-limited time (%)': Math.round((c.busSeatSeconds / c.duration) * 100),
    'bus upgrades (%)': Math.round(((c.purchasesByTarget.bus ?? 0) / Math.max(c.purchases, 1)) * 100),
  })),
);

console.log('Courier hub');
console.table(
  result.cycles.map((c) => ({
    cycle: c.index + 1,
    opened: c.hubOpened === null ? '-' : formatDuration(c.hubOpened),
    level: c.finalHubLevel,
    'catering share of income at the end (%)': Math.round(c.cateringShare * 100),
    'hub upgrades (%)': Math.round(((c.purchasesByTarget.hub ?? 0) / Math.max(c.purchases, 1)) * 100),
  })),
);

console.log('Sidewalk cafe and parking wings');
console.table(
  result.cycles.map((c) => ({
    cycle: c.index + 1,
    opened: c.cafeOpened === null ? '-' : formatDuration(c.cafeOpened),
    level: c.finalCafeLevel,
    'share of income at the end (%)': Math.round(c.cafeShare * 1000) / 10,
    'cafe upgrades (%)': Math.round(((c.purchasesByTarget.cafe ?? 0) / Math.max(c.purchases, 1)) * 100),
    wings: c.finalWings,
  })),
);

console.log('Bakery partnership');
console.table(
  result.cycles.map((c) => ({
    cycle: c.index + 1,
    opened: c.bakeryOpened === null ? '-' : formatDuration(c.bakeryOpened),
    level: c.finalBakeryLevel,
    'bakery upgrades (%)': Math.round(((c.purchasesByTarget.bakery ?? 0) / Math.max(c.purchases, 1)) * 100),
  })),
);

console.log('Urban farm');
console.table(
  result.cycles.map((c) => ({
    cycle: c.index + 1,
    opened: c.farmOpened === null ? '-' : formatDuration(c.farmOpened),
    level: c.finalFarmLevel,
    'farm upgrades (%)': Math.round(((c.purchasesByTarget.farm ?? 0) / Math.max(c.purchases, 1)) * 100),
  })),
);

console.log('Cooking school (value is chef cards; classes while the bot plays only)');
console.table(
  result.cycles.map((c) => ({
    cycle: c.index + 1,
    opened: c.schoolOpened === null ? '-' : formatDuration(c.schoolOpened),
    level: c.finalSchoolLevel,
    'chef cards': c.schoolCards,
  })),
);

console.log('Base income per second 8 minutes into the city (calibrates SHOP.incomeFloor)');
console.table(
  result.cycles.map((c) => ({
    cycle: c.index + 1,
    city: c.index,
    'base income/s at 8 min': c.baseIncome8min.toPrecision(4),
    'x city 0': (c.baseIncome8min / Math.max(result.cycles[0].baseIncome8min, 1e-300)).toExponential(3),
  })),
);

console.log('Final levels');
console.table(
  result.cycles.map((c) =>
    Object.fromEntries([
      ['cycle', c.index + 1],
      ...SECTION_IDS.map((id) => [id, c.finalSectionLevels[id]]),
      ...DISH_TIERS.map((_, i) => [dishLabel(i), c.finalDishLevels[i]]),
    ]),
  ),
);

function printSpread(policy: string, result: ReturnType<typeof simulate>): void {
  console.log(`
Upgrade spread, policy ${policy}: share of section upgrades (%) and specialty bonus at the end (%)`);
  console.table(
    result.cycles.map((c) => {
      const total = SECTION_IDS.reduce((sum, id) => sum + (c.purchasesByTarget[id] ?? 0), 0);
      return Object.fromEntries([
        ['cycle', c.index + 1],
        ...SECTION_IDS.map((id) => [id, `${Math.round(((c.purchasesByTarget[id] ?? 0) / Math.max(total, 1)) * 100)} / +${Math.round(c.finalSpecialties[id] * 100)}`]),
      ]);
    }),
  );
}

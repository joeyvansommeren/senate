// What a habit with money brings. A steward builds a town with the rules of the game. At some sizes the town is copied, and each copy
// goes on for some years with one habit of its own. The first copy, "usual", has none, and all others are measured against it.
// Use: bun tools/economy.ts run --map=valley --trade=mixed --start=0 [--sizes=300,600,1000] [--habits=usual,heavyYear] [--years=4]
//        [--rich] [--out=file]     --rich: Mercury and Jupiter have a roof, and two great houses pay. One town, about a minute for each habit at 1,000 people. A line of JSON for each copy.
//      bun tools/economy.ts ahead --map=valley --trade=mixed --start=0     how well the look ahead sees the next twelve months
//      bun tools/economy.ts table file...                                    the sums of all lines
import { appendFileSync, readFileSync } from 'node:fs';
import { BUILDINGS } from '../src/data/buildings';
import { ELITE } from '../src/data/elite';
import { ROOF } from '../src/data/gods';
import { LOAD } from '../src/data/goods';
import { LENDS } from '../src/data/lenders';
import { COMUM, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { TAX_CLASSES } from '../src/data/taxes';
import { partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { coinsOf } from '../src/sim/coins';
import { familyArrives, liveLevel } from '../src/sim/elite';
import { foodMonths } from '../src/sim/goods';
import { doorsAt, placeProblem, xyOf } from '../src/sim/ground';
import { countFloors, countPeople } from '../src/sim/homes';
import { borrow, lend, mostToBorrow } from '../src/sim/lenders';
import { yearAhead } from '../src/sim/outlook';
import { startRun } from '../src/sim/silver';
import { spotFor } from '../src/sim/spots';
import { countWorkers, filledJobs } from '../src/sim/staff';
import { floorsInBooks, savesOnRooms, setRate, tooHeavy } from '../src/sim/taxes';
import { newBuilding, Town } from '../src/sim/town';
import type { Good, Kind, Partner, Rate, SilverMix, TradeOrder } from '../src/sim/types';
import { Mayor } from '../test/players/mayor';
import { varied } from '../test/players/starts';
import { Steward, TRADES } from '../test/players/steward';

const [, , what, ...rest] = process.argv;
const option = (name: string, usual: string) =>
  rest.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? usual;

const MAPS = { valley: VALLEY, mouth: RIVER_MOUTH, comum: COMUM };
type MapName = keyof typeof MAPS;
type TradeName = keyof typeof TRADES;
const map = option('map', 'valley') as MapName;
const trade = option('trade', 'mixed') as TradeName;
const start = Number(option('start', '0'));
const years = Number(option('years', '4'));
const out = option('out', '');

/** Called before each month: 0 is the month in which the copy begins. */
type Habit = (t: Town, month: number) => void;
const HABITS: Record<string, () => Habit> = {
  usual: () => () => {},
  /** Prices that stand still, as they were before. */
  still: () => (t, month) => {
    if (!month) delete t.state.freePlay!.market;
  },
  /** Every order waits for the usual price or a better one. */
  waits: () => (t) => {
    const { orders } = t.state.freePlay!.trade;
    for (const [partner, list] of Object.entries(orders) as [Partner, (typeof orders)[Partner]][])
      for (const [good, order] of Object.entries(list) as [Good, TradeOrder][])
        if (order.kind !== 'none') t.setTrade(partner, good, { ...order, when: 'usual' });
  },
};

/** Homes pay this in each month. A heavy tax wants its clerks first: they are built in the first month, for all homes. */
const pays = (rateIn: (month: number) => Rate): Habit => {
  const wantsClerks = Array.from({ length: years * 12 }, (_, month) => rateIn(month)).includes('heavy');
  return (t, month) => {
    if (
      wantsClerks &&
      floorsInBooks(t) < countFloors(t) + 10 &&
      !t.listOf('clerks', ['clerks']).some((b) => b.site)
    ) {
      const spot = spotFor(t, 'clerks', t.map.gate);
      if (spot && !spot.street) t.place('clerks', ...xyOf(t, spot.tile));
    }
    for (const one of TAX_CLASSES) setRate(t, one, rateIn(month));
  };
};
/** The same, one month later, so that the clerks are at their tables. */
Object.assign(HABITS, {
  heavyYear: () => pays((m) => (m > 0 && m <= 12 ? 'heavy' : 'usual')),
  heavy18: () => pays((m) => (m > 0 && m <= 18 ? 'heavy' : 'usual')),
  heavyThird: () => pays((m) => (m > 0 && (m - 1) % 36 < 12 ? 'heavy' : 'usual')),
  heavyEver: () => pays((m) => (m > 0 ? 'heavy' : 'usual')),
  lightHeavy: () => pays((m) => (m < 12 ? 'light' : m < 36 ? 'heavy' : 'usual')),
} satisfies typeof HABITS);

/** The bronze is out and the mint stands, for nothing. All habits with silver are measured against the one that only has this. */
function giveMint(t: Town) {
  const free = t.state.freePlay!;
  if (free.coin?.state !== 'struck')
    free.coin = { state: 'struck', since: t.month(), picture: 'hare', names: ['petronius', 'herennia'] };
  if (t.listOf('mint', ['mint']).length) return;
  const spot = spotFor(t, 'mint', t.map.gate);
  const { money } = t.state;
  if (spot) t.place('mint', ...xyOf(t, spot.tile));
  t.state.money = money;
}
/** A run of this mixture in each of these months, as soon as the last one is out. */
const strikes = (mix: SilverMix, isTime: (month: number) => boolean): Habit => {
  let wanted = 0;
  return (t, month) => {
    giveMint(t);
    if (isTime(month)) wanted++;
    if (wanted && startRun(t, mix)) wanted--;
  };
};
Object.assign(HABITS, {
  mint: () => giveMint,
  thinOnce: () => strikes('half', (m) => m === 1),
  thinYear: () => strikes('half', (m) => m % 12 === 1),
  quarterYear: () => strikes('quarter', (m) => m % 12 === 1),
  fullThird: () => strikes('full', (m) => m % 36 === 1),
  /** Once the chest is full enough it always works in another town. */
  lends: () => (t) => {
    const [partner] = partnersOf(t.map);
    for (const coins of [...LENDS.sums].reverse()) if (lend(t, partner, coins)) break;
  },
  borrows: () => (t, month) => {
    if (!month) borrow(t, Math.min(400, mostToBorrow(t)));
  },
} satisfies typeof HABITS);

// ---------- a town with gods and rich families ----------
const isRich = rest.includes('--rich');
/** Two temples with a roof and two great houses, for nothing: every habit gets the same. The steward builds none of them himself. */
function makeRich(t: Town) {
  t.state.freePlay!.rank = Math.max(4, t.state.freePlay!.rank ?? 0);
  const { size } = t.map;
  const put = (kind: Kind, fits: (x: number, y: number) => boolean) => {
    for (let tile = size * size - 1; tile >= 0; tile--) {
      const [x, y] = [tile % size, Math.floor(tile / size)];
      if (!fits(x, y)) continue;
      const b = newBuilding(t.state.next++, kind, x, y);
      t.state.blds.push(b);
      t.rebuild();
      return b;
    }
    throw new Error(`No place for ${kind}`);
  };
  for (const god of ['mercury', 'jupiter'] as const) {
    const b = put(
      god,
      (x, y) => placeProblem(t, god, x, y) === 'street' && !doorsAt(t, x, y, BUILDINGS[god].size).length,
    );
    b.work!.done = ROOF;
    b.god = { whole: true };
  }
  for (let i = 0; i < 2; i++) {
    const b = put('elite', (x, y) =>
      [undefined, 'closed', 'limit'].includes(placeProblem(t, 'elite', x, y) as undefined),
    );
    familyArrives(t, b);
    b.house!.level = 3;
  }
}
/** Good and bad months in a row of each house, for one copy of the town. */
type Months = Map<number, { good: number; bad: number }>;
/** They have all that a Great domus asks for, whatever the steward does. Only the tax moves them, as judge() in sim/elite.ts does. */
function holdHouses(t: Town, months: Months) {
  for (const b of t.listOf('elite', ['elite'])) {
    const house = b.house!;
    // The verdict of the game itself would ask for baths and wine. It never gets as far as a third month.
    Object.assign(house, { good: 0, bad: 0 });
    const isBad = tooHeavy(t, 'great');
    const { good, bad } = months.get(b.id) ?? { good: 0, bad: 0 };
    const now = { good: isBad || savesOnRooms(t, b) ? 0 : good + 1, bad: isBad ? bad + 1 : 0 };
    if (now.bad >= ELITE.down) {
      if (house.level === 1) house.shut ??= t.month();
      else house.level--;
      now.bad = 0;
    } else if (now.good >= ELITE.up && (house.level < 3 || house.shut !== undefined)) {
      if (house.shut === undefined) house.level++;
      delete house.shut;
      now.good = 0;
    }
    months.set(b.id, now);
  }
}

/** The same player in the same town, from here on alone. */
function copyOf(steward: Steward): Steward {
  const next = new Steward(MAPS[map], TRADES[trade], steward.ways);
  const from = steward as unknown as Record<string, unknown>;
  const to = next as unknown as Record<string, unknown>;
  for (const key of Object.keys(from))
    if (!['t', 'layout', 'ways', 'trade'].includes(key) && typeof from[key] !== 'function')
      to[key] = structuredClone(from[key]);
  next.t = new Town(steward.t.map, structuredClone(steward.t.state));
  return next;
}
function playMonth(t: Town, act: () => void) {
  for (let i = 0; i < MONTH; i++) {
    if (t.state.tick % 140 === 0) act();
    t.step();
    t.news.length = 0;
  }
}
interface Row {
  town: string;
  size: number;
  habit: string;
  /** Coins more than on the first day, after each year. */
  coins: number[];
  people: number;
  /** The levels of the great houses at the end. */
  houses?: number[];
  first: number;
  idle: number;
  /** Coins a year, by kind. */
  flows: Record<string, number>;
}
function follow(t: Town, act: () => void, habit: string, size: number): Row {
  const rule = HABITS[habit]();
  const months: Months = new Map();
  if (isRich) makeRich(t);
  /** The chest, with what is lent out and without what is owed. */
  const wealth = () => {
    const { owe, lent } = t.state.freePlay!.loans ?? {};
    return t.state.money + (lent?.coins ?? 0) - (owe?.left ?? 0);
  };
  const money = wealth();
  const first = countPeople(t);
  const coins: number[] = [];
  const flows: Record<string, number> = {};
  let idle = 0;
  for (let month = 0; month < years * 12; month++) {
    rule(t, month);
    playMonth(t, act);
    if (isRich) holdHouses(t, months);
    idle += countWorkers(t) - filledJobs(t);
    if (month % 12 !== 11) continue;
    coins.push(Math.round(wealth() - money));
    for (const [kind, sum] of coinsOf(t)) flows[kind] = Math.round((flows[kind] ?? 0) + sum / years);
  }
  const people = countPeople(t);
  return {
    town: `${map} ${trade} ${start}`,
    size,
    habit,
    coins,
    people,
    ...(isRich && { houses: t.listOf('elite', ['elite']).map(liveLevel) }),
    first,
    idle: Math.round(idle / years / 12),
    flows,
  };
}
const say = (row: object) => {
  if (out) appendFileSync(out, `${JSON.stringify(row)}\n`);
  else console.log(JSON.stringify(row));
};

/** Not before so many months: a town of 300 people in its first year is still a building site. */
const NOT_BEFORE: Record<number, number> = { 300: 8, 600: 12, 1000: 60 };
const LAST_MONTH = 130;
function run() {
  const habits = option('habits', Object.keys(HABITS).join()).split(',');
  const sizes = option('sizes', '300,600,1000').split(',').map(Number);
  if (sizes[0] >= 2000) return runLarge(habits, sizes[0]);
  const steward = new Steward(MAPS[map], TRADES[trade], { people: 1200 });
  varied(steward.t, start);
  for (let month = 0; month < LAST_MONTH && sizes.length; month++) {
    const [size] = sizes;
    if (countPeople(steward.t) >= size && month >= (NOT_BEFORE[size] ?? 0)) {
      sizes.shift();
      for (const habit of habits) {
        const copy = copyOf(steward);
        say(follow(copy.t, () => copy.act(), habit, size));
      }
    }
    playMonth(steward.t, () => steward.act());
  }
}
/** The mayor builds past 1,000 people. He cannot be copied, so each habit plays its town from the first day. */
function runLarge(habits: string[], size: number) {
  MODES.freePlay.fire = false;
  for (const habit of habits) {
    const steward = new Steward(MAPS[map], TRADES[trade], { people: 500, wantsComfort: false });
    const { t } = steward;
    varied(t, start);
    let mayor: Mayor | undefined;
    const act = () => (mayor ? mayor.act() : steward.act());
    for (let month = 0; month < 270; month++) {
      if (month === 36) mayor = new Mayor(t);
      if (countPeople(t) >= size) {
        say(follow(t, act, habit, size));
        break;
      }
      playMonth(t, act);
    }
  }
}

/** Nobody builds or changes an order for a year. What does the look ahead see, and what comes? */
function ahead() {
  const steward = new Steward(MAPS[map], TRADES[trade], { people: 700 });
  const { t } = steward;
  varied(t, start);
  for (let month = 0; month < 48; month++) playMonth(t, () => steward.act());
  if (rest.includes('--still')) delete t.state.freePlay!.market;
  // Only trade: no order of the year, whose bonus the look ahead leaves out, and no repairs of a flood.
  if (t.state.freePlay!.order) t.state.freePlay!.order.state = 'refused';
  const seen = yearAhead(t, undefined, 12, undefined);
  const sum = (list: number[] = []) => list.reduce((a, b) => a + b, 0);
  const seenUnits = (good: string) =>
    seen.trips.reduce((all, trip) => all + (trip.good === good ? trip.units : 0), 0);
  const goods = new Set(seen.trips.map(({ good }) => good));
  const sold: Record<string, number> = {};
  const known = new Map<number, Record<string, number>>();
  for (let i = 0; i < 12 * MONTH; i++) {
    t.step();
    t.news.length = 0;
    for (const { id, trip } of t.state.walkers)
      if (trip) {
        const all: Record<string, number> = { ...trip.load };
        for (const { good, units } of trip.stops) all[good] = Math.max(all[good] ?? 0, 0) + units;
        // What he brought is gone from his list when he has unloaded, so the fullest look counts.
        const old = known.get(id) ?? {};
        for (const [good, units] of Object.entries(old)) all[good] = Math.max(all[good] ?? 0, units);
        known.set(id, all);
      }
  }
  for (const all of known.values())
    for (const [good, units] of Object.entries(all)) sold[good] = (sold[good] ?? 0) + units;
  const coins = sum(t.state.coins?.sold) + sum(t.state.coins?.bought);
  say({
    town: `${map} ${trade} ${start}`,
    people: countPeople(t),
    seen: Math.round(seen.coins),
    came: Math.round(coins),
    loads: Object.fromEntries(
      [...goods].map((good) => [
        good,
        [seenUnits(good) / LOAD, (sold[good] ?? 0) / LOAD].map((n) => Math.round(n * 10) / 10),
      ]),
    ),
    food: Math.round(foodMonths(t) * 10) / 10,
  });
}

const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
/** Half the width in which the true middle lies in 95 of 100 cases. */
function range(list: number[]) {
  if (list.length < 2) return 0;
  const middle = mean(list);
  const spread = list.reduce((sum, n) => sum + (n - middle) ** 2, 0) / (list.length - 1);
  return (1.96 * Math.sqrt(spread)) / Math.sqrt(list.length);
}
function table() {
  const rows = rest
    .filter((arg) => !arg.startsWith('--'))
    .flatMap((file) => readFileSync(file, 'utf8').trim().split('\n'))
    .map((line) => JSON.parse(line) as Row);
  const against = option('against', 'usual');
  const base = new Map(
    rows.filter(({ habit }) => habit === against).map((row) => [`${row.town} ${row.size}`, row]),
  );
  for (const size of [...new Set(rows.map((row) => row.size))].sort((a, b) => a - b)) {
    const all = [...base.values()].filter((row) => row.size === size);
    console.log(
      `\n${size} people, ${all.length} towns. "${against}": ${Math.round(mean(all.map((row) => row.coins.at(-1)!)))} coins, ${Math.round(mean(all.map((row) => row.people)))} people, ${Math.round(mean(all.map((row) => row.flows.taxes ?? 0)))} taxes, ${Math.round(mean(all.map((row) => row.flows.sold ?? 0)))} sold a year`,
    );
    for (const habit of new Set(rows.map((row) => row.habit))) {
      const pairs = rows.flatMap((row) => {
        const other = base.get(`${row.town} ${row.size}`);
        return row.habit === habit && row.size === size && other ? [[row, other] as const] : [];
      });
      if (!pairs.length || habit === against) continue;
      const coins = pairs.map(([a, b]) => a.coins.at(-1)! - b.coins.at(-1)!);
      const people = pairs.map(([a, b]) => a.people - b.people);
      const by = (kind: string) =>
        Math.round(mean(pairs.map(([a, b]) => (a.flows[kind] ?? 0) - (b.flows[kind] ?? 0))));
      const each = pairs[0][0].coins.map((_, i) =>
        Math.round(mean(pairs.map(([a, b]) => a.coins[i] - b.coins[i]))),
      );
      console.log(
        `${habit.padEnd(14)} ${String(pairs.length).padStart(3)}  coins ${Math.round(mean(coins))} ± ${Math.round(range(coins))}  (each year ${each.join(' ')})  people ${Math.round(mean(people))} ± ${Math.round(range(people))}  taxes ${by('taxes')} sold ${by('sold')} bought ${by('bought')} wages ${by('wages')} building ${by('building') + by('works')} a year`,
      );
    }
  }
}

if (what === 'run') run();
else if (what === 'ahead') ahead();
else if (what === 'table') table();
else console.log('Say run, ahead or table. See the first lines of this file.');

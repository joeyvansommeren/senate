// What a rich house brings to a town, with the real rules. The steward builds a town with both presses. At the fork each copy goes on
// for four years: with empty land, with four homes on each plot, or with houses for which he makes a garden and a workshop.
// Then the same with a house that is held on one level while its goods lie in the stores, beside empty land in a town with the
// same goods. So the second table tells what a level is worth, and the first one how high a house comes.
// Use: bun tools/elite.ts [--starts=12] [--from=0] [--month=84] [--people=600] [--years=4] [--json]
import { PIECES } from '../src/data/beauty';
import { BUILDINGS } from '../src/data/buildings';
import { ELITE, ELITE_LEVELS, type EliteLevel, WARES } from '../src/data/elite';
import { FREE_MAPS } from '../src/data/maps';
import { TOWN_SHARE } from '../src/data/patron';
import { UPKEEP_PER_YEAR } from '../src/data/rules';
import { JARS, partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { beautyOf } from '../src/sim/beauty';
import { placePiece } from '../src/sim/beautyBuildings';
import { coinsOf } from '../src/sim/coins';
import { eliteLimit, eliteSite, elitesOf, familyArrives, houseGoal, liveLevel } from '../src/sim/elite';
import { firstCause } from '../src/sim/eliteCause';
import { answerGift, type EliteAnswer, giftOf, giver } from '../src/sim/eliteGift';
import { countMade } from '../src/sim/goods';
import { doorsOf, gapTo, neighbours, placeProblem, stepsAround, tilesIn, xyOf } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { giveBack } from '../src/sim/places';
import { countJobs, countWorkers } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import { mostLoads } from '../src/sim/trade';
import type { Bld, CoinKind, Good, Kind } from '../src/sim/types';
import { varied } from '../test/players/starts';
import { Steward, TRADES } from '../test/players/steward';
import { buildPress, sellJars } from '../test/players/vines';

const option = (name: string, fallback: number) =>
  Number(process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1] ?? fallback);
const STARTS = option('starts', 12);
const FROM = option('from', 0);
const FORK = option('month', 84);
const PEOPLE = option('people', 600);
const YEARS = option('years', 4);
const PLOT = BUILDINGS.elite.cost;

/** Another life of the same player: his plans and his notes, with a town of its own. */
function copyOf(player: Steward): Steward {
  const { t, trade, ways, layout } = player;
  const copy = new Steward(t.map, trade, { ...ways });
  for (const [name, value] of Object.entries(player))
    if (!['t', 'layout', 'trade', 'ways'].includes(name) && typeof value !== 'function')
      Object.assign(copy, { [name]: structuredClone(value) });
  return Object.assign(copy, { t: new Town(t.map, structuredClone(t.state)), layout });
}
function month(player: Steward) {
  for (let i = 0; i < MONTH; i++) {
    const { t } = player;
    if (t.state.tick % player.ways.pause === 0) player.act();
    t.step();
    t.news.length = 0;
  }
}

function grow(start: number) {
  const map = FREE_MAPS[start % FREE_MAPS.length];
  const trades = [TRADES.mixed, TRADES.pottery, TRADES.sheep];
  const player = new Steward(map, trades[Math.floor(start / FREE_MAPS.length) % trades.length], {
    people: PEOPLE,
  });
  const t = varied(player.t, start);
  t.state.freePlay!.card = -1;
  const presses = ['winePress', 'olivePress'] as const;
  let built = 0;
  for (let m = 0; m < FORK; m++) {
    if (
      m >= 30 &&
      built < 2 &&
      t.state.money > 250 &&
      buildPress(t, presses[built], (tile) => !player.isKept(tile))
    ) {
      built++;
      sellJars(t);
    }
    month(player);
  }
  // "The stores need more than 10 jars": he keeps two loads of each, in every arm.
  for (const good of JARS)
    for (const partner of partnersOf(t.map))
      if (mostLoads(t, partner, good, 'sell')) t.setTrade(partner, good, { kind: 'sell', loads: 2 });
  // Nobody here asks for the rank: some of these towns sell less than the trade of a Forum.
  t.state.freePlay!.rank = Math.max(ELITE.rank, t.state.freePlay!.rank ?? 0);
  return player;
}

/** The best corner of a good street: neighbours for the door, no carts, no smoke, and not far from the other homes. */
interface Site {
  x: number;
  y: number;
  gap: number[];
}
function siteFor(player: Steward, taken: ReadonlySet<number>): Site | undefined {
  const { t } = player;
  const { size } = t.map;
  const free: (Site & { far: number })[] = [];
  const homes = t.listOf('plot', ['plot']).filter((home) => home.live);
  for (let tile = 0; tile < size * size; tile++) {
    const [x, y] = xyOf(t, tile);
    const problem = placeProblem(t, 'elite', x, y);
    if (problem && problem !== 'street') continue;
    const tiles = tilesIn(t, x, y, BUILDINGS.elite.size);
    if (tiles.some((one) => taken.has(one) || player.isKept(one))) continue;
    const far =
      homes.map((home) => Math.hypot(home.x - x - 1, home.y - y - 1)).sort((a, b) => a - b)[5] ?? 99;
    if (far < 16) free.push({ x, y, gap: [], far });
  }
  for (const site of free.sort((a, b) => a.far - b.far).slice(0, 150)) {
    const { x, y } = site;
    const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS.elite.size)));
    if (!gap || gap.length > 10) continue;
    if (gap.length && !t.pave(gap)) continue;
    const { homes: near, people, isBusy, smoke } = eliteSite(t, x, y);
    if (gap.length) t.undo();
    if (near.length && people >= ELITE.clients * 10 && !isBusy && !smoke) return { x, y, gap };
  }
}

// ---------- a player who looks after his houses ----------
const GARDEN = Object.keys(PIECES).filter(
  (kind) => !PIECES[kind as keyof typeof PIECES].earned,
) as (keyof typeof PIECES)[];
/** One thing that makes the place more beautiful, the cheapest for its points. */
function decorate(player: Steward, b: Bld): boolean {
  const { t } = player;
  const before = beautyOf(t, b);
  let best: { kind: (typeof GARDEN)[number]; tile: number; worth: number } | undefined;
  for (const kind of GARDEN) {
    const { size, coins, joins } = PIECES[kind];
    if (joins === 'wall' || t.state.money - coins < 100) continue;
    let looks = 0;
    for (let y = b.y - 3; y < b.y + 7 && looks < 5; y++)
      for (let x = b.x - 3; x < b.x + 7 && looks < 5; x++) {
        const tile = y * t.map.size + x;
        if (tilesIn(t, x, y, size).some((one) => player.isKept(one)) || !placePiece(t, kind, tile)) continue;
        looks++;
        const more = beautyOf(t, b) - before;
        t.undo();
        const worth = more / (coins + 15);
        if (more > 0 && (!best || worth > best.worth)) best = { kind, tile, worth };
      }
  }
  return !!best && !!placePiece(t, best.kind, best.tile);
}
function placeNear(player: Steward, b: Bld, kind: Kind) {
  const { t } = player;
  if (t.state.money - BUILDINGS[kind].cost < 100) return;
  const { size } = BUILDINGS[kind];
  for (const door of stepsAround(t, doorsOf(t, b), ELITE.near - 4).keys())
    for (const next of neighbours(t, door)) {
      const [a, c] = xyOf(t, next);
      for (const [x, y] of [
        [a, c],
        [a - size + 1, c - size + 1],
      ])
        if (!tilesIn(t, x, y, size).some((one) => player.isKept(one)) && t.place(kind, x, y)) return;
    }
}
/** He reads the panel, and does what the one line says. */
function lookAfter(player: Steward, asked: Set<string>) {
  const { t } = player;
  for (const b of elitesOf(t)) {
    if (b.site) continue;
    const cause = firstCause(t, b, houseGoal(t, b));
    if (!cause || cause.isFine) continue;
    if (cause.lens === 'beauty') decorate(player, b);
    const [tool] = cause.tools ?? [];
    if (!tool || tool === 'street' || tool === 'plot') continue;
    if (['fountain', 'shrine', 'baths'].includes(tool)) placeNear(player, b, tool);
    else if (!asked.has(tool) && countWorkers(t) - countJobs(t) >= BUILDINGS[tool].jobs) {
      // One workshop more of each kind is enough for the houses.
      asked.add(tool);
      player.buildForGuide(tool);
      // A loom eats the wool of a flock.
      if (tool === 'weaver') player.buildForGuide('sheep');
    }
  }
}

// ---------- the arms ----------
interface Life {
  people: number;
  levels: number[];
  hungry: number;
  walks: number;
  /** Coins a year of each kind. */
  book: Partial<Record<CoinKind, number>>;
}
interface Way {
  arm: 'empty' | 'homes' | 'houses' | 'idle';
  /** The house is held at this level, and its goods come from outside. For empty land: the same goods. */
  held?: EliteLevel;
  gift?: EliteAnswer;
}
const GARDEN_COST = [0, 0, 0, 40, 220];
const GARDENERS = 3;
/** What the garden of a held house costs in a year: its repairs and its hands. */
const gardenYear = (held: EliteLevel) =>
  GARDEN_COST[held] * UPKEEP_PER_YEAR + (held >= 3 ? GARDENERS * 12 : 0);
/** The goods of so many houses for the coming months, as if a workshop had made them. */
function supply(t: Town, level: EliteLevel, houses: number, m: number) {
  const { pack, food, kinds } = ELITE_LEVELS[level];
  const bring = (good: Good, units: number) => countMade(t, good, units - giveBack(t, good, units));
  if (m % ELITE.packMonths === 0)
    for (const good of WARES) if (pack[good]) bring(good, pack[good]! * houses * (m ? 1 : 2));
  for (const good of (['bread', 'fish', 'pork'] as const).slice(0, kinds))
    bring(good, (food / kinds) * houses);
}

function live(from: Steward, sites: Site[], { arm, held, gift = 'coins' }: Way): Life {
  const player = copyOf(from);
  const { t } = player;
  player.ways.keeps = new Set(sites.flatMap(({ x, y }) => tilesIn(t, x, y, BUILDINGS.elite.size)));
  const asked = new Set<string>();
  const life: Life = { people: 0, levels: [], hungry: 0, walks: 0, book: {} };
  const isHouses = arm === 'houses' || arm === 'idle';
  for (const { x, y, gap } of sites) {
    if (arm !== 'empty' && gap.length) t.pave(gap);
    if (arm === 'homes')
      for (const [a, b] of [
        [0, 0],
        [2, 0],
        [0, 2],
        [2, 2],
      ])
        t.place('plot', x + a, y + b);
    if (!isHouses) continue;
    const b = t.place('elite', x, y);
    if (!b) throw Error(`no plot at ${x},${y}: ${placeProblem(t, 'elite', x, y)}`);
    if (held) {
      b.site = 0;
      familyArrives(t, b);
    }
  }
  for (let m = 0; m < YEARS * 12; m++) {
    if (held) supply(t, held, sites.length, m);
    if (held && isHouses)
      for (const b of elitesOf(t)) {
        const { house } = b;
        const { packMonths } = ELITE;
        const isShort =
          m > 3 && Object.keys(ELITE_LEVELS[held].pack).some((good) => !house!.left[good as Good]);
        life.hungry += Number(isShort);
        Object.assign(house!, { level: held, bad: 0, good: 0 });
        delete house!.shut;
        if (!m) for (const good of WARES) if (ELITE_LEVELS[held].pack[good]) house!.left[good] = packMonths;
      }
    else if (arm === 'houses') lookAfter(player, asked);
    month(player);
    if (m % 12 === 11)
      for (const [kind, coins] of coinsOf(t)) life.book[kind] = (life.book[kind] ?? 0) + coins / YEARS;
    const b = giver(t);
    if (b) {
      const offer = giftOf(t, b);
      const answer = gift === 'walk' && (!offer.walk || t.state.money < 400) ? 'supper' : gift;
      if (answerGift(t, answer) && answer === 'walk') life.walks++;
    }
    if (isHouses) life.levels.push(...elitesOf(t).map(liveLevel));
    if (process.argv.includes('--causes') && arm === 'houses' && !held && m % 6 === 5)
      for (const one of elitesOf(t)) {
        const goal = houseGoal(t, one);
        console.log(
          `   month ${m} level ${liveLevel(one)}: ${goal.missing.join()} | ${firstCause(t, one, goal)?.text}`,
        );
      }
  }
  life.people = countPeople(t);
  return life;
}

// ---------- the tables ----------
const mean = (list: number[]) => list.reduce((sum, n) => sum + n, 0) / Math.max(1, list.length);
const round = (n: number) => String(Math.round(n));
/** What differs in the year of the chest, line by line. */
function books(name: string, one: Life, other: Life) {
  const kinds = [...new Set([...Object.keys(one.book), ...Object.keys(other.book)])] as CoinKind[];
  const lines = kinds.map((kind) => `${kind} ${round((one.book[kind] ?? 0) - (other.book[kind] ?? 0))}`);
  console.log(`  ${name}: ${lines.join(', ')}`);
}
interface Row {
  start: number;
  map: string;
  houses: number;
  /** Coins a year for each house, against empty land. */
  brings: Record<string, number>;
  level: number;
  hungry: number;
}
const rows: Row[] = [];
for (let start = FROM; start < FROM + STARTS; start++) {
  const player = grow(start);
  const { t } = player;
  const sites: Site[] = [];
  const taken = new Set<number>();
  while (sites.length < Math.min(2, eliteLimit(t))) {
    const site = siteFor(player, taken);
    if (!site) break;
    sites.push(site);
    for (const tile of [...tilesIn(t, site.x, site.y, BUILDINGS.elite.size), ...site.gap]) taken.add(tile);
  }
  if (!sites.length) {
    console.error(`start ${start} ${t.map.key}: ${countPeople(t)} people, no good corner`);
    continue;
  }
  // The first purse of a small town must not decide it.
  t.state.money = Math.max(t.state.money, 1200);
  const empty = live(player, sites, { arm: 'empty' });
  // The council asks for another work as soon as the town is another one, and the player builds other homes with the coins. That is no
  // merit and no fault of the house. So great works never count, and beside a house that is held on its level no building does.
  const kindsOf = (one: Life, other: Life, isHeld: boolean) =>
    (Object.keys({ ...one.book, ...other.book }) as CoinKind[]).filter(
      (kind) => kind !== 'works' && !(isHeld && kind === 'building'),
    );
  const each = (one: Life, other: Life, held?: EliteLevel) => {
    const kinds = kindsOf(one, other, !!held);
    const coins = kinds.reduce((sum, kind) => sum + (one.book[kind] ?? 0) - (other.book[kind] ?? 0), 0);
    const paid = held ? PLOT / YEARS + GARDEN_COST[held] / YEARS + gardenYear(held) : 0;
    return (coins - (one.walks * TOWN_SHARE) / YEARS) / sites.length - paid;
  };
  const homes = live(player, sites, { arm: 'homes' });
  const houses = live(player, sites, { arm: 'houses' });
  const supper = live(player, sites, { arm: 'houses', gift: 'supper' });
  const walk = live(player, sites, { arm: 'houses', gift: 'walk' });
  const idle = live(player, sites, { arm: 'idle' });
  const brings: Row['brings'] = {
    homes: each(homes, empty),
    houses: each(houses, empty),
    supper: each(supper, empty),
    walk: each(walk, empty),
    idle: each(idle, empty),
  };
  let hungry = 0;
  for (const held of [1, 2, 3, 4] as const) {
    const without = live(player, sites, { arm: 'empty', held });
    const own = live(player, sites, { arm: 'houses', held });
    brings[`level${held}`] = each(own, without, held);
    hungry += own.hungry;
    if (process.argv.includes('--books')) books(`level ${held}`, own, without);
  }
  rows.push({ start, map: t.map.key, houses: sites.length, brings, level: mean(houses.levels), hungry });
  console.log(
    `start ${start} ${t.map.key}, ${countPeople(t)} people, ${sites.length} plots, level ${mean(houses.levels).toFixed(1)} (idle ${mean(idle.levels).toFixed(1)}), people ${houses.people - empty.people} (homes ${homes.people - empty.people}, supper ${supper.people - empty.people}, walk ${walk.people - empty.people}), short ${hungry}: ` +
      Object.entries(brings)
        .map(([name, coins]) => `${name} ${round(coins)}`)
        .join(', '),
  );
}
if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
console.log(`\n${rows.length} towns, month ${FORK}, ${YEARS} years, the plot of ${PLOT} coins included.`);
console.log('Coins a year for each plot, against empty land: mean (lowest to highest)');
for (const name of Object.keys(rows[0]?.brings ?? {})) {
  const list = rows.map(({ brings }) => brings[name]);
  console.log(
    `${name.padEnd(8)} ${round(mean(list)).padStart(5)} (${round(Math.min(...list))} to ${round(Math.max(...list))})`,
  );
}
console.log(
  `Mean level of the houses that he looked after: ${mean(rows.map(({ level }) => level)).toFixed(2)}`,
);

// What the water is worth, measured on the real rules. One line of JSON for each pair of towns.
//   bun tools/water.ts ships|posts|large|fish|shore|iron <map 0-3> <trade 0-4> [start]
// The steward plays one town. When it passes a size it is copied. The copies live some years without anything new from the player: one
// has the new thing, and the other has not. "ships": a barge or a coaster of our own, beside the vessels of the partners. Coins are those
// a year, with the wages of the crew and without the price of the hull.

import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { HULLS, type HullKind } from '../src/data/hulls';
import { FREE_MAPS } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import type { PostKind } from '../src/data/posts';
import { OYSTERS } from '../src/data/shore';
import { partnersOf } from '../src/data/trade';
import { MONTH, SCHEDULE } from '../src/data/year';
import { countMade, countUsed, foodMonths, stockOf } from '../src/sim/goods';
import { gapTo, placeProblem, tilesIn } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { giveBack } from '../src/sim/places';
import { postStageDone } from '../src/sim/posts';
import { sailsToSea } from '../src/sim/slip';
import { countWorkers, filledJobs } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import { keptAtHome, ownGoods, setTrade } from '../src/sim/trade';
import type { Bld, Good, Kind } from '../src/sim/types';
import { stagesOf } from '../src/sim/works';
import { Mayor } from '../test/players/mayor';
import { varied } from '../test/players/starts';
import { Steward, TRADES } from '../test/players/steward';

const YEARS = 3;
const [what = 'ships', mapAt = '1', tradeAt = '0', start = '0'] = process.argv.slice(2);
const map = FREE_MAPS[Number(mapAt)];
const trade = Object.values(TRADES)[Number(tradeAt)];
const INCOME = ['taxes', 'sold', 'gold', 'rewards', 'wages', 'upkeep', 'bought'] as const;

export function copyOf(player: Steward): Steward {
  const copy = new Steward(map, trade);
  for (const [key, value] of Object.entries(player))
    if (key !== 't' && typeof value !== 'function') Object.assign(copy, { [key]: structuredClone(value) });
  copy.t = new Town(map, structuredClone(player.t.state));
  return copy;
}
/** Half of the idle hands make plates, cloth and wool for sale: 27 months of one of them are a load, clay and wood counted in. The steward
 * himself builds only what his homes need, and then new buyers find nothing to buy. */
const FOR_SALE: Good[] = ['pottery', 'cloth', 'wool'];
const HANDS_A_LOAD = 27;
function workForSale(t: Town, rest: Partial<Record<Good, number>>) {
  const idle = Math.max(0, countWorkers(t) - filledJobs(t)) / 2;
  // A large town keeps much of it at home.
  const spare = (good: Good) => stockOf(t, good) - keptAtHome(t, good);
  const [good] = [...FOR_SALE].sort((a, b) => spare(a) - spare(b));
  if (spare(good) > 6 * LOAD) return;
  const all = (rest[good] ?? 0) + (idle * LOAD) / HANDS_A_LOAD;
  const units = Math.floor(all);
  rest[good] = all - units;
  if (!units) return;
  countMade(t, good, units);
  const left = giveBack(t, good, units);
  if (left) countUsed(t, good, left);
  t.state.money -= idle;
  return idle;
}
function live(player: Steward, months: number, sells = false) {
  const rest: Partial<Record<Good, number>> = {};
  const { t } = player;
  let coins = 0;
  let sold = 0;
  for (let i = 0; i < months * MONTH; i++) {
    // With goods for sale nobody plays, or each copy would grow in its own way.
    if (!sells && t.state.tick % player.ways.pause === 0) player.act();
    t.step();
    t.news = [];
    if (t.state.tick % MONTH !== SCHEDULE.taxes) continue;
    if (sells) coins -= workForSale(t, rest) ?? 0;
    coins += INCOME.reduce((sum, kind) => sum + (t.state.coins?.[kind]?.at(-2) ?? 0), 0);
    sold += t.state.coins?.sold?.at(-2) ?? 0;
  }
  const years = months / 12;
  return { coins: Math.round(coins / years), sold: Math.round(sold / years), people: countPeople(t) };
}
/** The place with the shortest new street from the gate, ready at once and without its price. */
function put(t: Town, kind: Kind): Bld | undefined {
  const width = BUILDINGS[kind].size;
  const { money } = t.state;
  t.state.money += 100000;
  try {
    const spots: { x: number; y: number; gap: number[] }[] = [];
    for (let y = 0; y <= map.size - width; y++)
      for (let x = 0; x <= map.size - width; x++) {
        const why = placeProblem(t, kind, x, y);
        if (why && why !== 'street') continue;
        const gap = why ? gapTo(t, new Set(tilesIn(t, x, y, width))) : [];
        if (gap) spots.push({ x, y, gap });
      }
    for (const { x, y, gap } of spots.sort((one, other) => one.gap.length - other.gap.length)) {
      t.pave(gap);
      const b = t.place(kind, x, y);
      if (!b) continue;
      b.site = 0;
      t.rebuild();
      return b;
    }
  } finally {
    t.state.money = money;
  }
}

function ships(player: Steward) {
  const play = (kind?: HullKind) => {
    const mine = copyOf(player);
    const { t } = mine;
    const quay = t.listOf('quay', ['quay'])[0] ?? put(t, 'quay');
    if (!quay || (kind === 'coaster' && !sailsToSea(t, quay))) return;
    if (kind) t.state.freePlay!.ships = [{ id: t.state.next++, kind, since: t.month(), home: quay.id }];
    t.rebuild();
    const lived = live(mine, 12 * YEARS);
    const loads = Object.values(t.state.freePlay!.trade.done).reduce(
      (sum, { sold }) => sum + Object.values(sold).reduce((all, units) => all + units, 0) / LOAD,
      0,
    );
    return { ...lived, loads: Math.round(loads) };
  };
  const without = play();
  for (const kind of ['barge', 'coaster'] as const) {
    const own = play(kind);
    if (own && without)
      console.log(
        JSON.stringify({
          map: map.key,
          trade: trade.name,
          size: countPeople(player.t),
          ship: kind,
          gain: own.coins - without.coins,
          crew: HULLS[kind].crew,
          own,
          without,
        }),
      );
  }
}

/** What an inn, a port or both are worth, finished at once: their price is not in it, and the wages are. The player of the copy offers
 * the new partners all that he sells already. */
function posts(player: Steward) {
  const play = (kinds: PostKind[]) => {
    const mine = copyOf(player);
    const { t } = mine;
    for (const kind of kinds) {
      const b = put(t, kind);
      if (!b) return;
      while (b.work!.done < stagesOf(t, b).length) {
        b.work!.done++;
        postStageDone(t, b);
      }
      if (kind === 'gateInn') b.work!.answer = 'theirs';
    }
    for (const partner of partnersOf(t.map))
      for (const good of new Set([...ownGoods(t), ...FOR_SALE]))
        setTrade(t, partner, good, { kind: 'sell', loads: 2 });
    for (const b of [put(t, 'store'), put(t, 'store')])
      if (b) b.orders = Object.fromEntries(FOR_SALE.map((good) => [good, { kind: 'takes', loads: 8 }]));
    t.rebuild();
    return live(mine, 12 * YEARS, true);
  };
  const [none, inn, port, both] = [[], ['gateInn'], ['port'], ['gateInn', 'port']].map((kinds) =>
    play(kinds as PostKind[]),
  );
  const gain = (one: ReturnType<typeof play>) => one && one.coins - none!.coins;
  console.log(
    JSON.stringify({
      map: map.key,
      trade: trade.name,
      start,
      size: countPeople(player.t),
      none: none!.coins,
      sold: none!.sold,
      inn: gain(inn),
      port: gain(port),
      both: gain(both),
      people: [none, inn, port, both].map((one) => one?.people),
    }),
  );
}

/** Ten years of the same player: the fish of today, and fish that are counted and spoil. */
function fish() {
  for (const shore of [false, true]) {
    Object.assign(MODES.freePlay, { shore });
    const player = new Steward(map, trade);
    const { t } = player;
    varied(t, Number(start));
    let eaten = 0;
    let coins = 0;
    for (let year = 0; year < 10; year++) {
      coins += live(player, 12).coins;
      eaten += sumOf(t.state.flows.fish.used);
    }
    const [people, stock] = [countPeople(t), t.state.freePlay!.shore?.stock];
    console.log(
      JSON.stringify({
        map: map.key,
        trade: trade.name,
        start,
        shore,
        people,
        coins: coins / 10,
        eaten: eaten / 10,
        stock,
      }),
    );
  }
}
const sumOf = (list: number[]) => list.reduce((all, one) => all + one, 0);
/** What the works of the shore bring to a town that stands still. Everything is ready at once and without its price. */
function shore(player: Steward, sets: Kind[][]) {
  const play = (kinds: Kind[]) => {
    const mine = copyOf(player);
    const { t } = mine;
    const all = kinds.map((kind) => put(t, kind));
    for (const b of all) if (b?.kind === 'oysterbed') b.grown = OYSTERS.months;
    for (const partner of partnersOf(t.map))
      for (const good of ['salt', 'sauce', 'shellfish', 'iron'] as Good[])
        setTrade(t, partner, good, { kind: 'sell', loads: 0 });
    t.rebuild();
    const lived = live(mine, 12 * YEARS, true);
    const flow = (good: Good) => sumOf(t.state.flows[good]?.made ?? []);
    return {
      ...lived,
      stands: all.filter((b) => !!b).length,
      food: Math.round(foodMonths(t)),
      salt: flow('salt'),
      sauce: flow('sauce'),
      shells: flow('shellfish'),
      iron: flow('iron'),
      fish: flow('fish'),
    };
  };
  const none = play([]);
  for (const kinds of sets) {
    const built = play(kinds);
    console.log(
      JSON.stringify({
        map: map.key,
        trade: trade.name,
        size: countPeople(player.t),
        kinds: kinds.join(' + '),
        gain: built.coins - none.coins,
        foodBefore: none.food,
        ...built,
      }),
    );
  }
}

/** A town of 1,400 people and more: the mayor of test/big-growth.test.ts builds it, with the old roofs that his list knows. */
function large(): Steward {
  // His list was written for a town whose fish nobody counts.
  Object.assign(MODES.freePlay, { fire: false, shore: false });
  const player = new Steward(map, TRADES.mixed, { people: 500, wantsComfort: false }, 'roman');
  const { t } = player;
  varied(t, Number(start));
  let mayor: Mayor | undefined;
  for (let i = 0; i < 15 * 12 * MONTH; i++) {
    if (i === 36 * MONTH) mayor = new Mayor(t);
    if (i % player.ways.pause === 0) (mayor ?? player).act();
    t.step();
    t.news.length = 0;
  }
  return player;
}

const player = what === 'large' ? large() : new Steward(map, trade);
if (what === 'fish') fish();
else if (what === 'large') posts(player);
else varied(player.t, Number(start));
for (const size of what === 'large' || what === 'fish'
  ? []
  : what === 'posts'
    ? [300, 600, 900, 1200]
    : [600, 1000]) {
  let months = 0;
  while (countPeople(player.t) < size && months++ < 200) live(player, 1);
  if (countPeople(player.t) < size) break;
  if (what === 'ships') ships(player);
  if (what === 'posts') posts(player);
  if (what === 'shore')
    shore(player, [
      ['shorehut'],
      ['shorehut', 'oysterbed', 'oysterbed'],
      ['weir'],
      ['pans'],
      ['pans', 'sauceyard'],
    ]);
  if (what === 'iron') shore(player, [['ironworks'], ['forester'], ['ironworks', 'forester']]);
}

// The mayor needs a reason to take a bank. Use the same town for both choices.
import { BUILDINGS } from '../../src/data/buildings';
import { LOAD } from '../../src/data/goods';
import { BEST_QUALITY } from '../../src/data/homes';
import { STREET_COST } from '../../src/data/rules';
import { PAVING } from '../../src/data/stone';
import { partnersOf, STONE_TRADE } from '../../src/data/trade';
import { MONTH } from '../../src/data/year';
import { flow } from '../../src/sim/goods';
import { gapTo, placeProblem, tilesIn, xyOf } from '../../src/sim/ground';
import { countPeople, hasNeed } from '../../src/sim/homes';
import { paveWithStone, pavingOffer } from '../../src/sim/paving';
import { fieldAt, hasPits } from '../../src/sim/pitLand';
import { quarryAt } from '../../src/sim/quarry';
import { sendersPast } from '../../src/sim/quiet';
import { bankAt } from '../../src/sim/stoneLand';
import { Town } from '../../src/sim/town';
import type { MapDef } from '../../src/sim/types';
import { isYardPlace } from '../../src/sim/wholePit';
import { liveFree } from './freeYears';
import { Steward, TRADES } from './steward';

const buyerOf = (t: Town) => STONE_TRADE.partners.find((one) => partnersOf(t.map).includes(one))!;

/** Nobody puts a yard on the rock that it should cut. */
const hidesRock = (t: Town, x: number, y: number) =>
  tilesIn(t, x, y, BUILDINGS.quarry.size).some((tile) => fieldAt(t.map, tile));
/** Find the cheapest new road. A bank high in the hills can take a winding street. */
export function openBank(t: Town, wish: 'sell' | 'quiet', near?: number[]) {
  const available: { x: number; y: number; road: number[] }[] = [];
  for (let tile = 0; tile < t.map.size ** 2; tile++) {
    const [x, y] = xyOf(t, tile);
    if (hasPits(t) ? !isYardPlace(t.map, { x, y }) || hidesRock(t, x, y) : !bankAt(t.map, x, y)) continue;
    const problem = placeProblem(t, 'quarry', x, y);
    if (problem && problem !== 'street') continue;
    const road = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS.quarry.size)));
    if (road && !road.some((one) => hasPits(t) && fieldAt(t.map, one))) available.push({ x, y, road });
  }
  // The preview says which homes would hear the carts. One quiet home is worth a longer road.
  const worth = ({ x, y, road }: (typeof available)[number]) => {
    const isNew = road.some((tile) => !t.state.roads[tile]);
    if (isNew) t.pave(road);
    const { losesQuiet = [], losesAir = [], store } = quarryAt(t, x, y) ?? {};
    if (isNew) t.undo();
    return store === undefined ? Infinity : road.length + 15 * (losesQuiet.length + losesAir.length);
  };
  // To compare two kinds of quarry they stand as near to each other as they can.
  const far = ({ x, y }: { x: number; y: number }) => (near ? Math.hypot(x - near[0], y - near[1]) : 0);
  const site = available
    .sort((a, b) => far(a) - far(b) || a.road.length - b.road.length)
    .slice(0, near ? 1 : undefined)
    .slice(0, 40)
    .map((one) => ({ ...one, worth: worth(one) }))
    .sort((a, b) => a.worth - b.worth)[0];
  if (!site) throw new Error('No bank');
  const { x, y, road } = site;
  t.pave(road);
  const quarry = t.place('quarry', x, y);
  if (!quarry) throw new Error('No quarry');
  for (const store of t.listOf('store', ['store']))
    t.setOrder(store.id, 'stone', { kind: 'takes', loads: 6 });
  if (wish === 'sell') t.setTrade(buyerOf(t), 'stone', { kind: 'sell', loads: 0 });
  return { quarry, site, cost: BUILDINGS.quarry.cost + road.length * STREET_COST };
}

// The mayor only spends blocks if one load can give a whole household its quiet back.
export function quietStreet(t: Town) {
  for (const { id } of sendersPast(t)) {
    const way = t.carts.get(id)!;
    for (let i = 0; i < way.length; i++) {
      if (!t.homesAt.has(way[i])) continue;
      for (let width = 1; width <= 4 && i + width <= way.length; width++) {
        const tiles = way.slice(i, i + width);
        const plan = pavingOffer(t, tiles);
        if (plan?.canPay && plan.quieter.length && paveWithStone(t, tiles)) return plan;
      }
    }
  }
}

/** Three mayors with the same plan, who look at their town more or less often. One pace alone misleads: judge the middle. */
export const PACES = [120, 140, 170];

/** The same town with a quarry of the old kind and with a pit. Both sell all their stone for five years. */
export function comparePit(map: MapDef, plan: keyof typeof TRADES, pause: number) {
  const settled = settledTown(map, plan, pause);
  const plain = liveAlone(copyOf(settled));
  const old = copyOf(settled);
  delete old.state.freePlay!.pit;
  const bank = compareBank(old, plain, 'sell');
  const pit = compareBank(copyOf(settled), plain, 'sell', bank.place);
  return { pit, bank };
}

export function settledTown(map: MapDef, plan: keyof typeof TRADES, pause = 140) {
  const ways = { people: 600, pause, takesOrders: false, hearsCouncil: false };
  const mayor = new Steward(map, TRADES[plan], ways);
  liveFree(mayor, 7);
  return mayor.t;
}

const homesOf = (t: Town) => t.state.blds.filter((b) => b.kind === 'plot' && b.live);
const looks = (t: Town) => ({
  people: countPeople(t),
  comfortable: homesOf(t).filter((home) => home.q >= BEST_QUALITY).length,
  loud: homesOf(t).filter((home) => !hasNeed(t, home, 'quiet')).length,
});

type Wish = 'sell' | 'quiet';
const FIVE_YEARS = 60;
const copyOf = (t: Town) => new Town(t.map, structuredClone(t.state));

/** Five years of a town as it is: its coins after each month, and how it looks then. */
function liveAlone(t: Town) {
  const start = t.state.money;
  const coins: number[] = [];
  for (let month = 0; month < FIVE_YEARS; month++) {
    for (let n = 0; n < MONTH; n++) {
      t.step();
      t.news.length = 0;
    }
    coins.push(t.state.money);
  }
  return { start, coins, after: looks(t) };
}

/** The same town twice for five years: once as it is, and once with a quarry. "sell" sends all stone to the partner.
 * "quiet" paves for homes first, and sells what is over when no home wants more. */
function compareBank(t: Town, plain: ReturnType<typeof liveAlone>, wish: Wish, near?: number[]) {
  const before = looks(t);
  const { site, cost, quarry } = openBank(t, wish, near);
  let paid = 0;
  let used = 0;
  let made = 0;
  let paved = 0;
  const years: number[] = [];
  for (let month = 1; month <= FIVE_YEARS; month++) {
    if (wish === 'quiet' && month > 2) {
      const street = quietStreet(t);
      if (street) paved += street.tiles.length;
      else if (month > 24) t.setTrade(buyerOf(t), 'stone', { kind: 'sell', loads: 0 });
    }
    for (let n = 0; n < MONTH; n++) {
      t.step();
      t.news.length = 0;
    }
    const extra = t.state.money - plain.coins[month - 1];
    // A temporary lead that disappears next month does not repay the quarry.
    if (extra < 0) paid = 0;
    else paid ||= month;
    if (!(month % 12)) {
      used += flow(t, 'stone').used / LOAD;
      made += flow(t, 'stone').made / LOAD;
      years.push(Math.round(extra));
    }
  }
  return {
    place: [site.x, site.y],
    cost,
    steps: t.carts.get(quarry.id)?.length,
    made,
    sold: Math.round(used - (paved * PAVING.units) / LOAD),
    paved,
    paid,
    years,
    base: Math.round(plain.coins.at(-1)! - plain.start),
    before,
    without: plain.after,
    with: looks(t),
  };
}

/** One mayor: his town, its five years without a quarry, and the same years with one for each wish. */
export function trial<W extends Wish>(map: MapDef, plan: keyof typeof TRADES, pause: number, wishes: W[]) {
  const town = settledTown(map, plan, pause);
  const plain = liveAlone(copyOf(town));
  const runs = wishes.map((wish) => [wish, compareBank(copyOf(town), plain, wish)]);
  return Object.fromEntries(runs) as Record<W, ReturnType<typeof compareBank>>;
}
export type Trial = ReturnType<typeof trial>;

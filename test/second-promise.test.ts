// The promise of the second cart, asked of many towns with any orders and any purse. Each town is played twice, with one second cart and
// without it: in this month and the next one no town has less food for it, and the cart, the boat or the ship beside it loads the same.
import { expect, test } from 'bun:test';
import { FREE_MAPS } from '../src/data/maps';
import { PARTNER_DEFS, partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { foodUnits } from '../src/sim/goods';
import { visitOf } from '../src/sim/posts';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { setTrade, tradeRows } from '../src/sim/trade';
import type { Good, Walker } from '../src/sim/types';
import { dice } from '../tools/random-openings';
import { orderTown } from './order-town';
import { Steward, TRADES } from './players/steward';
import { during } from './switches';

interface Played {
  food: number[];
  /** What each first cart, boat or ship brings, by the tick on which it was loaded. */
  first: string[];
  /** The good of the one second cart, and how many first ones were loaded until then. */
  second?: { good: Good; after: number; isShipOut: boolean };
}
/** Until the end of the next month. "step" lets one tick pass. */
function play(t: Town, step: () => void, mayBring: boolean): Played {
  const played: Played = { food: [], first: [] };
  const seen = new Set<Walker>(t.state.walkers);
  const turned = new Set<Walker>(t.state.walkers.filter(({ left }) => left === 1));
  const loadOf = (w: Walker) =>
    `${t.state.tick} ${w.trip!.partner} ${w.trip!.stops.filter(({ way }) => way === 'in').map(({ good, units }) => `${good} ${units}`)}`;
  for (let i = 0; i < 2 * MONTH; i++) {
    during({ secondCart: mayBring && !played.second }, step);
    for (const w of t.state.walkers)
      if (w.trip?.own !== undefined && w.left === 1 && !turned.has(w)) {
        turned.add(w);
        played.first.push(loadOf(w));
      }
    const now = t.state.walkers.filter((w) => w.trip && !seen.has(w));
    for (const [n, w] of now.entries()) {
      seen.add(w);
      if (w.trip!.own !== undefined) continue;
      const isBesides = now.findIndex(({ trip }) => trip!.partner === w.trip!.partner) < n;
      const isByRoad = w.job === 'merchant' && visitOf(t, w.trip!.partner)?.by === 'water';
      const isShipOut = t.state.walkers.some(({ trip, left }) => trip?.own !== undefined && left !== 1);
      if (mayBring && !played.second && (isBesides || isByRoad))
        played.second = { good: w.trip!.stops[0].good, after: played.first.length, isShipOut };
      else played.first.push(loadOf(w));
    }
    if (i % 20 === 0) played.food.push(foodUnits(t));
  }
  return played;
}
/** Gives the good that came, and every broken promise. */
function compare(name: string, begin: () => { t: Town; step: () => void }) {
  const wrong: string[] = [];
  const [now, before] = [true, false].map((mayBring) => {
    const { t, step } = begin();
    return play(t, step, mayBring);
  });
  if (!now.second) return { wrong };
  const less = now.food.findIndex((units, i) => units < before.food[i] - 1e-6);
  if (less >= 0)
    wrong.push(
      `${name}: ${now.second.good} came, and food fell from ${before.food[less]} to ${now.food[less]} on day ${less}`,
    );
  // The ship that was out when the cart left is the next one in the list.
  const until = now.second.after + Number(now.second.isShipOut);
  const [a, b] = [now.first.slice(0, until), before.first.slice(0, until)];
  if (a.join() !== b.join()) wrong.push(`${name}: the first cart had ${b} and now ${a}`);
  return { wrong, good: now.second.good };
}

test('in a hungry harbour, by land, by boat and with our own ship', () => {
  const roll = dice(310);
  const wrong: string[] = [];
  const brought = new Set<Good>();
  for (let n = 0; n < 240; n++) {
    const by = (['land', 'quay', 'ship'] as const)[n % 3];
    const goods = (['grain', 'fish', 'brick', 'bronze', 'marble', 'stone'] as const).filter(
      (good) => good === 'grain' || roll(2),
    );
    const orders = goods.map((good): [Good, number] => [good, 1 + roll(good === 'grain' ? 8 : 4)]);
    const [month, food, coins] = [roll(12), roll(3) * 60, 40 + roll(500)];
    const one = compare(`${by} ${month} ${food} ${coins} ${orders}`, () => {
      const { t, live } = orderTown(orders, { by, food, month });
      t.state.money = t.creditLimit + coins;
      return { t, step: () => live(1 / MONTH) };
    });
    wrong.push(...one.wrong);
    if (one.good) brought.add(one.good);
  }
  expect(wrong).toEqual([]);
  expect(brought.size).toBeGreaterThan(4);
}, 120000);

test('in played towns on every map, with any purse', () => {
  const roll = dice(311);
  const wrong: string[] = [];
  let carts = 0;
  for (const map of FREE_MAPS) {
    const player = new Steward(map, TRADES.pottery, { people: 400 }, 'roman');
    const { t } = player;
    for (let n = 0; n < 26 * MONTH; n++) {
      if (n % player.ways.pause === 0) player.act();
      t.step();
    }
    for (let n = 0; n < 12; n++) {
      for (const { partner, good, way } of tradeRows(t))
        if (way === 'buy' && !roll(2))
          setTrade(t, partner, good, { kind: 'buy', loads: 1 + roll(good === 'grain' ? 30 : 6) });
      const text = saveTown(t);
      const coins = 40 + roll(900);
      const one = compare(`${map.key} ${n} ${coins}`, () => {
        const { town } = loadTown(text);
        town!.state.money = town!.creditLimit + coins;
        return { t: town!, step: () => town!.step() };
      });
      wrong.push(...one.wrong);
      if (one.good) carts++;
      const comes = partnersOf(t.map).map((partner) => PARTNER_DEFS[partner].comes);
      for (let i = 0; i < 300 + Math.min(...comes); i++) t.step();
    }
  }
  expect(wrong).toEqual([]);
  expect(carts).toBeGreaterThan(15);
}, 120000);

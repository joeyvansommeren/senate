// The market hall does the work of small shops, and large baths that of small ones. Who asks "who sells here?" must hear of them too:
// docs/review/48-code-panels.md, 2, and 49-code-stories.md, 1.

import { expect, test } from 'bun:test';
import { MARKET_HALL } from '../src/data/bigTown';
import { BUILDINGS, ROUND_SERVICES } from '../src/data/buildings';
import { STREET_WORDS } from '../src/data/text/goodStreet';
import { goodStreet } from '../src/sim/goodStreet';
import { tileAt } from '../src/sim/ground';
import { missingOn } from '../src/sim/market';
import { sceneOf } from '../src/sim/story/facts';
import { fetchForStreet } from '../src/sim/streetSupply';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { giversNear } from '../src/ui/givers';
import { lossOf } from '../src/ui/losses';
import { build } from './great-town';
import { familyOf, settlers, valley } from './small-valley';
import { elbow } from './towns';
import { harbour, MAIN, ready, SHORE } from './water-town';

/** Homes along one street, a hall with all its stages below it, and one round that the seller of the hall walks. */
function hallTown(done = MARKET_HALL.length) {
  const t = harbour(16);
  const there = elbow(t, 8, MAIN, 30, MAIN);
  const beat = t.addBeat([...there, ...there.slice(1, -1).reverse()])!;
  const hall = ready(t, 'marketHall', 20, SHORE - 5);
  Object.assign(hall.work!, { done, running: false });
  hall.staffed = true;
  t.rebuild(true);
  expect(hall.beats).toEqual([beat.id]);
  return { t, hall, beat };
}
const at = (t: Town, b: Bld) => tileAt(t, b.x, b.y);

test('a shop that the hall replaces costs nobody anything, and the hall itself costs them all', () => {
  const { t, hall } = hallTown();
  const shop = ready(t, 'food', 12, MAIN + 1);
  shop.staffed = true;
  t.rebuild(true);
  expect(shop.beats.length).toBeGreaterThan(0);
  expect(lossOf(t, at(t, shop))!.services).not.toContain('food');
  const gone = copyWithout(t, shop);
  const { homes, services } = lossOf(gone, at(gone, hall))!;
  expect(services).toEqual(expect.arrayContaining(['food', 'goods']));
  expect(homes.length).toBeGreaterThan(5);
});
function copyWithout(t: Town, b: Bld) {
  t.state.blds = t.state.blds.filter((one) => one !== b);
  t.rebuild(true);
  return t;
}

test('the round of a hall lacks only what the hall does not sell yet', () => {
  const full = hallTown();
  const others = ROUND_SERVICES.filter((kind) => kind !== 'food' && kind !== 'goods');
  expect(missingOn(full.t, full.beat)).toEqual(others);
  const young = hallTown(2);
  expect(missingOn(young.t, young.beat)).toEqual(ROUND_SERVICES.filter((kind) => kind !== 'food'));
});

test('the hall on the round of a home, and large baths near it, are who gives it', () => {
  const { t, hall } = hallTown();
  const home = t.state.blds.find((b) => b.kind === 'plot' && b.x === 20)!;
  for (const need of ['food', 'bread', 'variety', 'goods', 'cloth'] as const)
    expect(giversNear(t, home, need), need).toEqual([hall]);
  // Without its upper floor it has no plates yet, and then a small shop is what helps.
  const young = hallTown(2);
  const other = young.t.state.blds.find((b) => b.kind === 'plot' && b.x === 20)!;
  expect(giversNear(young.t, other, 'food')).toEqual([young.hall]);
  expect(giversNear(young.t, other, 'goods')).toEqual([]);
  // Dry, or without hands: the panel then says what they lack, and not that there are none.
  const baths = ready(t, 'store', 30, MAIN + 1);
  Object.assign(baths, { kind: 'largeBaths', staffed: false });
  t.rebuild(true);
  expect(giversNear(t, home, 'baths')).toEqual([baths]);
});

/** A street with all that a good home wants, and a hall that sells there. */
function goodTown() {
  const t = valley('freePlay');
  const book = t.state.freePlay!;
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
  const homes = settlers(t, 8, 3);
  const near: [number, number] = [homes[0].x, homes[0].y];
  const [fountain, shrine, baths, watch, hall] = (
    ['fountain', 'shrine', 'baths', 'watch', 'marketHall'] as const
  ).map((kind) => build(t, kind, near));
  // Cloth and wood lie ready, so nothing else comes before the shops.
  build(t, 'store', near).stock = { cloth: 60, wood: 160, pottery: 60 };
  Object.assign(hall.work!, { done: MARKET_HALL.length });
  for (const b of t.state.blds) Object.assign(b, { site: 0, staffed: b.kind !== 'plot' });
  baths.heatedUntil = t.state.tick + 1e6;
  for (const home of homes)
    Object.assign(home, {
      q: 2,
      calm: 9,
      at: { water: fountain.id, shrine: shrine.id, baths: baths.id },
      got: { ...home.got, goods: 3, food: 3, watch: 3, yard: 3 },
      meals: ['bread', 'beans', 'fish'],
    });
  for (const shop of [hall, watch]) shop.beats = t.state.beats.map(({ id }) => id);
  familyOf(t).stock = { grain: 1000, wood: 200 };
  t.state.money = 3000;
  book.rank = 3;
  return { t, book, homes };
}
test('the sign writer does not ask for a small shop on the round of a hall', () => {
  const { t, book } = goodTown();
  const tool = goodStreet({ ...sceneOf(t), book }).offers?.[0].tool;
  expect(['goods', 'food']).not.toContain(tool!);
});

// The review of Codex on mended2, 4.
test('nobody fetches fish for a hall that cannot sell it yet', () => {
  const { fetch } = BUILDINGS.marketHall;
  // A short way for its carts, so that this small map has a store beyond it.
  BUILDINGS.marketHall.fetch = 12;
  try {
    for (const done of [2, MARKET_HALL.length]) {
      const { t, hall } = hallTown(done);
      const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live);
      t.pave(elbow(t, 30, MAIN, 44, MAIN));
      ready(t, 'granary', 26, SHORE - 5).stock = {};
      ready(t, 'granary', 42, MAIN + 1).stock = { fish: 200 };
      hall.stock = {};
      for (const b of t.state.blds) b.staffed = b.kind !== 'plot';
      // The homes have all but a second food.
      for (const home of homes)
        Object.assign(home, { got: { ...home.got, food: 3, bread: 3, goods: 3 }, meals: ['bread'] });
      t.rebuild(true);
      expect(fetchForStreet(t, homes)?.good, `${done} stages`).toBe(done > 2 ? 'fish' : undefined);
    }
  } finally {
    BUILDINGS.marketHall.fetch = fetch;
  }
});

test('an empty shop is no fault of the shop when the kilns have nobody', () => {
  const { t, book, homes } = goodTown();
  for (const home of homes) home.got.goods = 0;
  for (const b of t.state.blds) {
    b.stock.pottery = 0;
    if (b.kind === 'family') b.staffed = false;
  }
  t.state.freePlay!.trade.orders.pisae = { cloth: { kind: 'sell', loads: 1 } };
  t.state.money = 150;
  const { task } = goodStreet({ ...sceneOf(t), book });
  expect(task).not.toBe(STREET_WORDS.missing('goods'));
  expect(task).toContain('kiln');
});

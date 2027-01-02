import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { RANK_ACT_WORDS } from '../src/data/text/rankActs';
import { HUNGER_WORDS } from '../src/data/text/story';
import { TABLE_GUIDE } from '../src/data/text/tableGuide';
import { MONTH } from '../src/data/year';
import { buildSites } from '../src/sim/buildSites';
import { served } from '../src/sim/councilWorks';
import { restOf, sowFields } from '../src/sim/fields';
import { doorsAt, doorsOf, placeProblem, tileAt, tilesBetween, xyOf } from '../src/sim/ground';
import { homesOf } from '../src/sim/hawkers';
import { chestOf } from '../src/sim/money';
import type { ActLook } from '../src/sim/rankActs';
import { newStreetTo, streetWays } from '../src/sim/spots';
import { guide } from '../src/sim/story';
import { freeHands } from '../src/sim/story/advice';
import { sceneOf } from '../src/sim/story/facts';
import { hungryStreet, tableGuide } from '../src/sim/tableGuide';
import type { Town } from '../src/sim/town';
import { tradeRows } from '../src/sim/trade';
import { followGuide } from './players/free';
import { put, settlers, valley } from './small-valley';
import { inOldMoney } from './switches';

// It counts coins to the last one, at prices and taxes that stand still.

function forum() {
  const t = valley('freePlay');
  const homes = settlers(t, 22, 3);
  for (const home of homes) {
    home.q = 2;
    home.got.food = 2;
    home.meals = ['bread', 'bread', 'bread'];
  }
  for (const b of t.state.blds) b.site = 0;
  t.state.freePlay!.rank = 2;
  t.state.freePlay!.corner = { act: 'plots', plots: 28, month: 0 };
  return { t, homes };
}
const advice = (t: Town, look: ActLook = { tool: 'plot' }) =>
  tableGuide({ ...sceneOf(t), book: t.state.freePlay! }, look);

test(
  'the first affordable order names the cheaper partner only between the two ranks',
  inOldMoney(() => {
    const { t } = forum();
    const book = t.state.freePlay!;
    t.state.money = 35;
    book.rank = 1;
    expect(advice(t)).toBeUndefined();
    book.rank = 2;
    const order = advice(t);
    expect(order?.good).toBe('beans');
    expect(order?.task).toContain('Cortona');
    expect(order?.task).toContain('35 coins');
    t.state.money = 1;
    expect(advice(t)).toEqual(order);
    expect(t.setTrade('cortona', 'beans', { kind: 'buy', loads: 6 })).toBe('');
    expect(t.state.money).toBe(1);
    t.undo();
    t.state.money = 35;
    book.rank = 3;
    expect(advice(t)).toBeUndefined();
    book.rank = 2;
    expect(t.setTrade('pisae', 'fish', { kind: 'buy', loads: 1 })).toBe('');
    expect(advice(t)?.good).toBeUndefined();
    t.undo();
    expect(advice(t)).toEqual(order);
  }),
);

test(
  'the free town player can place the named order before the first load is affordable',
  inOldMoney(() => {
    const { t } = forum();
    const granary = put(t, 'granary', 6, 17);
    granary.stock.grain = 24 * LOAD;
    granary.site = 0;
    granary.staffed = true;
    t.state.money = 1;
    expect(guide(t)).toMatchObject({ good: 'beans', task: TABLE_GUIDE.order('beans', 'cortona', 35) });
    followGuide(t, 0, { built: [], tasks: [] });
    const order = tradeRows(t).find((row) => row.good === 'beans' && row.partner === 'cortona');
    expect(order?.order).toEqual({ kind: 'buy', loads: 6 });
    expect(t.state.money).toBe(1);
    expect(guide(t)?.good).not.toBe('beans');
  }),
);

test('while saving, the guide names the next building and keeps its legal site marked', () => {
  const { t } = forum();
  const granary = put(t, 'granary', 6, 17);
  granary.stock.grain = 24 * LOAD;
  granary.site = 0;
  granary.staffed = true;
  t.state.freePlay!.corner = { act: 'shrine', month: 0 };
  expect(t.setTrade('cortona', 'beans', { kind: 'buy', loads: 2 })).toBe('');
  t.state.money = 1;
  const hint = guide(t);
  expect(hint?.task).toBe(TABLE_GUIDE.save(chestOf(t) + BUILDINGS.shrine.cost, 1, 'shrine'));
  expect(hint?.place).toBeDefined();
  expect(placeProblem(t, 'shrine', ...xyOf(t, hint!.place!))).toBeUndefined();
  expect(hint?.tool).toBeUndefined();
  expect(hint?.offers).toBeUndefined();
});

test('a short shelf points to the shop and counts the food on its own round', () => {
  const { t } = forum();
  const seller = put(t, 'food', 32, 19);
  seller.site = 0;
  seller.staffed = true;
  const doors = homesOf(t, seller);
  expect(doors.length).toBeGreaterThan(0);
  doors[0].hungry = 3;
  const need = doors.reduce((sum, home) => sum + home.floors, 0);
  const look = () => hungryStreet({ ...sceneOf(t), book: t.state.freePlay! }, HUNGER_WORDS.empty);
  seller.stock.beans = 1;
  expect(look()).toMatchObject({
    id: 'hunger',
    place: tileAt(t, seller.x, seller.y),
    task: TABLE_GUIDE.short(1, need),
  });
  seller.stock.bread = need - 1;
  expect(look()).toBeUndefined();
});

test('a closed winter road leaves the cost of the missing wages visible', () => {
  const { t } = forum();
  t.state.freePlay = { ...t.state.freePlay!, level: 'stern', levelRules: true };
  t.state.freePlay.pay.hands = 100;
  expect(t.setTrade('cortona', 'beans', { kind: 'buy', loads: 2 })).toBe('');
  const wages = chestOf(t) + 300;
  const check = () => advice(t, { task: RANK_ACT_WORDS.settles });
  t.state.money = wages - 22;
  expect(check()?.task).toBe(TABLE_GUIDE.winter(wages, t.state.money));
  t.state.money = wages - 1;
  expect(check()?.task).toContain('1 more coin ');
  // The wages are there, so he names what the first table misses, and no longer only that it misses something.
  t.state.money = wages;
  expect(check()).toMatchObject({ tool: 'well', task: RANK_ACT_WORDS.tasks.water });
});

test('a winter reserve cannot send a town with enough bakers back for another', () => {
  const { t } = forum();
  for (const x of [6, 9]) {
    const bakery = put(t, 'bakery', x, 18);
    bakery.site = 0;
    bakery.staffed = true;
  }
  t.state.freePlay = { ...t.state.freePlay!, level: 'stern', levelRules: true };
  t.state.freePlay.pay.hands = 100;
  expect(t.setTrade('cortona', 'beans', { kind: 'buy', loads: 2 })).toBe('');
  t.state.money = chestOf(t) + BUILDINGS.bakery.cost;
  const look = advice(t, { tool: 'bakery' });
  expect(look?.task).toBe(TABLE_GUIDE.winter(chestOf(t) + 300, t.state.money));
  expect(look?.tool).toBeUndefined();
  expect(look?.offers).toBeUndefined();
});

test('free soil at a working farmhouse costs less than a load', () => {
  const { t } = forum();
  const farm = put(t, 'farmhouse', 25, 34);
  farm.site = 0;
  farm.staffed = true;
  expect(advice(t)).toMatchObject({
    tool: 'field',
    place: tileAt(t, farm.x, farm.y),
    task: RANK_ACT_WORDS.beans,
  });
  const before = t.state.money;
  expect(sowFields(t, 'beans', [restOf(t, farm.id, 'beans')[0]])).toBe(true);
  expect(before - t.state.money).toBeLessThan(35);
  expect(advice(t)?.good).toBeUndefined();
  farm.paused = true;
  expect(advice(t)?.good).toBe('beans');
});

test('the marked food shop reaches the beans and its round reaches a family', () => {
  const { t, homes } = forum();
  const granary = put(t, 'granary', 6, 17);
  granary.stock.beans = 4 * LOAD;
  granary.staffed = true;
  granary.site = 0;
  expect(t.setTrade('cortona', 'beans', { kind: 'buy', loads: 2 })).toBe('');
  const offer = advice(t)?.offers?.[0];
  expect(offer?.tool).toBe('food');
  const { place } = offer!;
  expect(placeProblem(t, 'food', ...xyOf(t, place))).toBeUndefined();
  const doors = doorsAt(t, ...xyOf(t, place), BUILDINGS.food.size);
  expect(tilesBetween(t, doors, doorsOf(t, granary), true)).toBeLessThanOrEqual(BUILDINGS.food.fetch!);
  expect(served(t, 'food', place, homes).length).toBeGreaterThan(0);
  granary.stock.beans = 0;
  expect(advice(t)?.offers?.[0]?.tool).not.toBe('food');
  granary.stock.beans = 4 * LOAD;
  expect(advice(t)?.offers?.[0]).toEqual(offer);
});

test('a shop with plates for a street comes before another row of houses', () => {
  const { t, homes } = forum();
  const store = put(t, 'store', 17, 17);
  const shrine = put(t, 'shrine', 30, 19);
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
  const fountain = put(t, 'fountain', 31, 19);
  for (const b of [store, shrine, fountain]) {
    b.site = 0;
    b.staffed = true;
  }
  for (const home of homes) {
    home.at.shrine = shrine.id;
    home.at.water = fountain.id;
  }
  expect(t.setTrade('cortona', 'beans', { kind: 'buy', loads: 2 })).toBe('');
  expect(advice(t)?.offers?.[0]?.tool).not.toBe('goods');
  store.stock.pottery = 3 * LOAD;
  const offer = advice(t)?.offers?.[0];
  expect(offer?.tool).toBe('goods');
  const doors = doorsAt(t, ...xyOf(t, offer!.place), BUILDINGS.goods.size);
  expect(tilesBetween(t, doors, doorsOf(t, store), true)).toBeLessThanOrEqual(BUILDINGS.goods.fetch!);
  expect(served(t, 'goods', offer!.place, homes).length).toBeGreaterThan(0);
});

test('a street from an existing road opens an actual plot on a full block', () => {
  const { t } = forum();
  const granary = put(t, 'granary', 6, 17);
  granary.staffed = true;
  granary.site = 0;
  expect(t.setTrade('cortona', 'beans', { kind: 'buy', loads: 2 })).toBe('');
  for (const tile of buildSites(t, 'plot')) {
    const [x, y] = xyOf(t, tile);
    if (placeProblem(t, 'plot', x, y)) continue;
    Object.assign(put(t, 'plot', x, y), { site: 0, live: true, floors: 1 });
  }
  expect(buildSites(t, 'plot')).toHaveLength(0);
  t.state.tick = 6 * MONTH;
  const step = tableGuide({ ...sceneOf(t), book: t.state.freePlay!, food: 8 }, { noRoom: true });
  expect(step).toMatchObject({ task: TABLE_GUIDE.street, tool: 'street' });
  const line = newStreetTo(t, streetWays(t), step!.place!);
  expect(t.pave(line)).toBe(true);
  expect(buildSites(t, 'plot').length).toBeGreaterThan(0);
});

test('a full row in cart reach takes precedence over another side street', () => {
  const { t } = forum();
  const granary = put(t, 'granary', 6, 17);
  granary.staffed = true;
  granary.site = 0;
  expect(t.setTrade('cortona', 'beans', { kind: 'buy', loads: 2 })).toBe('');
  const step = tableGuide(
    { ...sceneOf(t), book: t.state.freePlay!, food: 8 },
    { id: 'side-street', tool: 'street' },
  );
  const offer = step?.offers?.[0];
  expect(offer?.tool).toBe('plot');
  expect(placeProblem(t, 'plot', ...xyOf(t, offer!.place))).toBeUndefined();
  const doors = doorsAt(t, ...xyOf(t, offer!.place), BUILDINGS.plot.size);
  expect(tilesBetween(t, doors, doorsOf(t, granary), true)).toBeLessThanOrEqual(BUILDINGS.food.fetch!);
});

test('the guide stops asking for buildings when both counts are met', () => {
  const { t, homes } = forum();
  for (const home of homes) home.meals = ['bread', 'beans', 'bread'];
  expect(advice(t)?.task).toBe(TABLE_GUIDE.ready);
  expect(advice(t)?.offers).toBeUndefined();
  expect(advice(t)?.tool).toBeUndefined();
});

test('an empty pottery shop needs hands before the town builds another shop', () => {
  const { t } = forum();
  const store = put(t, 'store', 17, 17);
  const shop = put(t, 'goods', 32, 19);
  store.stock.pottery = 2 * LOAD;
  expect(t.setTrade('cortona', 'beans', { kind: 'buy', loads: 2 })).toBe('');
  for (const tile of buildSites(t, 'bakery')) {
    const [x, y] = xyOf(t, tile);
    if (placeProblem(t, 'bakery', x, y)) continue;
    put(t, 'bakery', x, y).site = 0;
    if (freeHands(t) < 0) break;
  }
  store.site = shop.site = 0;
  store.staffed = true;
  shop.staffed = false;
  expect(freeHands(t)).toBeLessThan(0);
  expect(advice(t)).toMatchObject({ id: 'street-hands', task: TABLE_GUIDE.hands });
  store.stock.pottery = 0;
  expect(advice(t)?.id).not.toBe('street-hands');
});

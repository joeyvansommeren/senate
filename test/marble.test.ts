// Marble: blocks from Luna by cart and by boat, a yard at Comum that cuts it, and an older town whose pale rock stays stone.
import { expect, test } from 'bun:test';
import { BREWER } from '../src/data/beer';
import { BUILDINGS } from '../src/data/buildings';
import { POWER } from '../src/data/gods';
import { GOOD_DEFS, isBlock, LOAD, ROOM } from '../src/data/goods';
import { GREAT_ARCH } from '../src/data/greatWorks';
import { COMUM, FREE_MAPS, RIVER_MOUTH } from '../src/data/maps';
import { goodsWith, MODES } from '../src/data/modes';
import { DUES_OF } from '../src/data/posts';
import { PRICES } from '../src/data/prices';
import { ROCK_FIELDS } from '../src/data/rockFields';
import { SILVER } from '../src/data/silver';
import { partnersOf } from '../src/data/trade';
import { WARES } from '../src/data/wares';
import { MONTH } from '../src/data/year';
import { roadToll } from '../src/sim/arch';
import { coinTotal } from '../src/sim/coins';
import { priceGift } from '../src/sim/gods';
import { stockOf } from '../src/sim/goods';
import { gapTo, placeProblem, tilesIn } from '../src/sim/ground';
import { yearAhead } from '../src/sim/outlook';
import { makesNow, quarryWait } from '../src/sim/quarry';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { mostLoads } from '../src/sim/trade';
import type { Good, MapDef } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { build, greatTown, live } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

/** All goods that a town on this map can ever know: those of its first day, and what may come later. */
const goodsOn = (map: MapDef) =>
  new Set<Good>([
    ...new Town(map, 'freePlay').rules.goods,
    'silver',
    ...(map.key === BREWER.map ? (['beer'] as const) : []),
    ...WARES,
  ]);
test('no map knows more than 24 goods: other lands may bring others', () => {
  // Plan 08: with more rows nobody finds his way in the ledger.
  for (const map of FREE_MAPS) expect(goodsOn(map).size, map.key).toBeLessThanOrEqual(24);
});

test('every map can buy marble, no map knows more than 24 goods, and nobody earns by carrying it in a circle', () => {
  for (const map of FREE_MAPS) {
    const { t } = greatTown({ map, homes: 4 });
    const loads = (way: 'sell' | 'buy') => partnersOf(map).map((one) => mostLoads(t, one, 'marble', way));
    expect(Math.max(...loads('buy')), map.key).toBeGreaterThanOrEqual(2);
    expect(Math.max(...loads('sell')), map.key).toBe(map === COMUM ? 2 : 0);
    expect(t.rules.goods.length).toBeLessThanOrEqual(24);
  }
  // The best of everything: an empty shelf and a good name when we sell, a full one when we buy, Mercury both times, and each coin
  // that we ask for a load on the quay and below the arch.
  const { sells, costs } = GOOD_DEFS.marble;
  const mercury = POWER.mercury / 100;
  const paid = Math.round(costs! * (1 + PRICES.plenty - SILVER.name) * (1 - mercury));
  const got = Math.round(sells! * (1 + PRICES.empty + SILVER.name) * (1 + mercury));
  expect(got + GREAT_ARCH.toll).toBeLessThanOrEqual(paid - POWER.portunus - DUES_OF.heavy.coins);
  expect(goodsWith(MODES.freePlay)).toContain('marble');
  expect(MODES.story.goods).not.toContain('marble');
});

test('the blocks come whole: alone on a cart, and between other things on a boat', () => {
  for (const isAtSea of [false, true]) {
    const { t, store, granary, near } = greatTown({ map: isAtSea ? RIVER_MOUTH : FREE_MAPS[0], homes: 14 });
    if (isAtSea) build(t, 'quay', near);
    t.setOrder(store.id, 'marble', { kind: 'takes', loads: 6 });
    expect(t.setTrade('pisae', 'marble', { kind: 'buy', loads: 6 })).toBe('');
    t.setTrade('pisae', 'grain', { kind: 'buy', loads: 20 });
    let byBoat = 0;
    let onOxen = 0;
    live(t, 13, () => {
      t.state.money = 9000;
      granary.stock.grain = Math.min(200, granary.stock.grain ?? 0);
      for (const { job, trip, carry, units } of t.state.walkers) {
        const blocks = trip?.stops.filter(({ good }) => good === 'marble') ?? [];
        for (const block of blocks) expect(block.units).toBe(LOAD);
        if (blocks.length && job === 'merchant') expect(trip!.stops).toHaveLength(1);
        if (blocks.length && job === 'barge') byBoat++;
        if (job === 'cart' && isBlock(carry) && units) onOxen++;
      }
      if (t.state.tick % 97 === 0) expect(isWhole(t.state, t.map)).toBe(true);
    });
    expect(stockOf(t, 'marble')).toBe(6 * LOAD);
    expect([byBoat > 0, onOxen > 0]).toEqual([isAtSea, isAtSea]);
  }
}, 60000);

test('who buys a block at Comum and sells it below his own arch has fewer coins than before', () => {
  const { t, store, near } = greatTown({ map: COMUM, homes: 20 });
  // The arch and the temple stand somewhere: only their powers count here.
  const arch = build(t, 'store', near);
  Object.assign(arch, {
    kind: 'greatArch',
    stock: {},
    work: { done: 3, running: false, ticksLeft: 0, got: {}, answer: 'year' },
  });
  const mercury = build(t, 'store', near);
  Object.assign(mercury, {
    kind: 'mercury',
    stock: {},
    work: { done: 4, running: false, ticksLeft: 0, got: {} },
    god: { whole: true, opened: 0 },
  });
  t.state.freePlay!.rank = 4;
  t.rebuild(true);
  expect([roadToll(t), priceGift(t, 'sell')]).toEqual([GREAT_ARCH.toll, 1 + POWER.mercury / 100]);
  t.setOrder(store.id, 'marble', { kind: 'takes', loads: 2 });
  const book = () => coinTotal(t, 'sold') + coinTotal(t, 'bought');
  const before = book();
  t.setTrade('clavenna', 'marble', { kind: 'buy', loads: 1 });
  while (stockOf(t, 'marble') < LOAD) t.step();
  t.setTrade('clavenna', 'marble', { kind: 'none', loads: 0 });
  t.setTrade('mediolanum', 'marble', { kind: 'sell', loads: 0 });
  while (stockOf(t, 'marble') > 0 || t.state.walkers.some(({ trip }) => trip?.load.marble)) t.step();
  expect(book()).toBeLessThan(before);
});

test('the look ahead knows the blocks that come by boat and by road, one with each visit', () => {
  for (const isAtSea of [true, false]) {
    const { t, store, granary, near } = greatTown({ map: isAtSea ? RIVER_MOUTH : FREE_MAPS[0], homes: 14 });
    if (isAtSea) build(t, 'quay', near).staffed = true;
    t.rebuild(true);
    t.setOrder(store.id, 'marble', { kind: 'takes', loads: 6 });
    t.setTrade('pisae', 'marble', { kind: 'buy', loads: 6 });
    // On a cart a block lies alone, and these homes eat from their own shelves.
    if (isAtSea) t.setTrade('pisae', 'grain', { kind: 'buy', loads: 20 });
    granary.stock.grain = 100;
    t.state.money = 9000;
    const months = 10;
    const { trips } = yearAhead(t, undefined, months);
    const blocks = trips.filter(({ good }) => good === 'marble');
    for (const { units } of blocks) expect(units).toBe(LOAD);
    expect(new Set(blocks.map(({ after }) => after)).size).toBe(blocks.length);
    const room = (after: number) =>
      trips.filter((one) => one.after === after).reduce((sum, { units }) => sum + units, 0);
    for (const { after } of blocks) expect(room(after)).toBeLessThanOrEqual(4 * LOAD);
    live(t, months, () => {
      t.state.money = 9000;
    });
    const came = (t.state.freePlay!.trade.done.pisae.bought.marble ?? 0) / LOAD;
    expect(came).toBeGreaterThan(3);
    expect(Math.abs(blocks.length - came), `${isAtSea ? 'boat' : 'cart'}`).toBeLessThanOrEqual(1);
  }
}, 30000);

test('a yard at a field of pale rock cuts marble in a new town, and stone in one from before that', () => {
  for (const isNew of [true, false]) {
    const { t, store } = greatTown({ map: COMUM, homes: 24 });
    if (!isNew) delete t.state.freePlay!.marble;
    const field = ROCK_FIELDS.comum.find(({ rock }) => rock === 'marble')!;
    const { size } = BUILDINGS.quarry;
    let yard: ReturnType<typeof t.place> = null;
    for (let y = field.y - 6; y < field.y + 10 && !yard; y++)
      for (let x = field.x - 6; x < field.x + 10 && !yard; x++) {
        const why = placeProblem(t, 'quarry', x, y);
        if (why && why !== 'street') continue;
        const gap = gapTo(t, new Set(tilesIn(t, x, y, size)));
        if (gap && (!gap.length || t.pave(gap))) yard = t.place('quarry', x, y);
      }
    expect(yard).not.toBeNull();
    yard!.site = 0;
    build(t, 'store', [yard!.x, yard!.y]);
    t.rebuild(true);
    live(t, 14, () => {
      t.state.money = 9000;
      if (t.state.tick % 97 === 0) expect(isWhole(t.state, t.map)).toBe(true);
    });
    const [mine, other] = isNew ? (['marble', 'stone'] as const) : (['stone', 'marble'] as const);
    expect(stockOf(t, mine)).toBeGreaterThanOrEqual(2 * LOAD);
    expect(stockOf(t, other)).toBe(0);
    expect(loadTown(saveTown(t)).town?.state).toEqual(t.state);
    expect(store.stock.marble ?? 0).toBeGreaterThanOrEqual(0);
    // Its panel names what this yard cuts, when nobody takes it and when the shelves are full.
    for (const one of t.state.blds.filter(({ kind }) => kind === 'store'))
      t.setOrder(one.id, mine, { kind: 'refuses', loads: 0 });
    expect(quarryWait(t, yard!).text).toBe(`No store takes ${mine}`);
    for (const one of t.state.blds.filter(({ kind }) => kind === 'store'))
      t.setOrder(one.id, mine, {
        kind: 'takes',
        loads: Math.max(1, Math.ceil((one.stock[mine] ?? 0) / LOAD)),
      });
    for (const one of t.state.blds.filter(({ kind }) => kind === 'store'))
      one.stock[mine] = LOAD * one.orders![mine]!.loads;
    t.rebuild(true);
    yard!.stock[mine] = ROOM.quarry![mine]!;
    for (let i = 0; i < 12 * MONTH && quarryWait(t, yard!).why !== 'room'; i++) t.step();
    expect(quarryWait(t, yard!).text).toBe(`The stores have the ${mine} that you ordered`);
    // A great work that waits for stone is not sent to a yard that cuts marble.
    expect(makesNow(t, 'stone')).toBe(!isNew);
    expect(makesNow(t, 'marble')).toBe(isNew);
  }
}, 60000);

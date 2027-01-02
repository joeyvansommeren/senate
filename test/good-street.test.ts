import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { TERRAIN } from '../src/data/terrain';
import { STREET_WORDS } from '../src/data/text/goodStreet';
import { buildDesign } from '../src/sim/beautyBuildings';
import { goodStreet } from '../src/sim/goodStreet';
import { doorsAt, doorsOf, placeProblem, stepsAround, tileAt, tilesBetween, xyOf } from '../src/sim/ground';
import { countFloors } from '../src/sim/homes';
import { pauseAdvice } from '../src/sim/pauseAdvice';
import { guide } from '../src/sim/story';
import { sceneOf } from '../src/sim/story/facts';
import { bathSite } from '../src/sim/streetSite';
import { closerGranary, fetchForStreet } from '../src/sim/streetSupply';
import { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { followGuide } from './players/free';
import { familyOf, MAIN, put, settlers, valley } from './small-valley';

function street() {
  const t = valley('freePlay');
  const book = t.state.freePlay!;
  const channel = t.state.blds.find((b) => b.kind === 'conduit')!;
  channel.work!.done = 3;
  const homes = settlers(t, 8, 3);
  const fountain = put(t, 'fountain', 32, 1);
  const shrine = put(t, 'shrine', 33, 1);
  for (const h of homes) {
    h.q = 2;
    h.at.water = fountain.id;
    h.at.shrine = shrine.id;
    h.got.goods = 3;
    h.got.food = 3;
  }
  t.state.blds.find((h) => h.kind === 'family')!.stock.grain = 1000;
  const advice = () => goodStreet({ ...sceneOf(t), book });
  return { t, book, homes, advice };
}
test('only the last rank starts the street and it saves for baths ahead of more plots', () => {
  const { t, book, advice } = street();
  book.rank = 2;
  expect(guide(t)?.say).not.toBe(advice().say);
  book.rank = 3;
  const first = guide(t)!;
  expect(first).toEqual(advice());
  expect(first.offers?.[0].tool).toBe('baths');
  t.state.money = 1;
  expect(advice().offers).toBeUndefined();
  t.state.money = 1000;
  expect(advice()).toEqual(first);
  book.rank = 4;
  expect(guide(t)?.say).not.toBe(first.say);
});
test('a ruined town gets no more instructions for the next rank', () => {
  const { t, book } = street();
  book.rank = 3;
  expect(guide(t)?.offers?.[0].tool).toBe('baths');
  book.ruined = true;
  expect(guide(t)).toBeNull();
});

test('a forester that rested for the baths opens again after the last rank too', () => {
  const { t, book } = street();
  const forester = put(t, 'forester', 20, 18);
  forester.site = 0;
  forester.paused = true;
  book.rank = 4;
  t.state.money = 5000;
  expect(guide(t)).toMatchObject({
    task: STREET_WORDS.start('forester'),
    place: tileAt(t, forester.x, forester.y),
  });
  // Wood beside a forester that rests is of no use, and wood in the store is.
  forester.stock.wood = 100;
  expect(guide(t)?.task).toBe(STREET_WORDS.start('forester'));
  forester.stock.wood = 0;
  const store = put(t, 'store', 8, 21);
  store.site = 0;
  store.stock.wood = 100;
  expect(guide(t)).toBeNull();
  store.stock.wood = 0;
  forester.paused = false;
  expect(guide(t)).toBeNull();
});
test('a farm that rested comes back before hunger asks for another one', () => {
  const { t, book, homes } = street();
  const farm = put(t, 'farm', 25, 34);
  farm.site = 0;
  farm.paused = true;
  for (const rank of [3, 4]) {
    book.rank = rank;
    for (const months of [3.5, 2, 0.5]) {
      familyOf(t).stock.grain = Math.floor(months * countFloors(t));
      for (const home of homes) home.hungry = 1;
      expect(guide(t)).toMatchObject({
        task: STREET_WORDS.start('farmhouse'),
        place: tileAt(t, farm.x, farm.y),
      });
    }
  }
});
test('a flock that lost its meadow asks for a sheepfold on another one', () => {
  const { t, homes, book } = street();
  book.rank = 3;
  t.state.money = 9000;
  const near = [0, 1, 2, 3, 4].flatMap((y) => [0, 1, 2, 3, 4].map((x) => tileAt(t, 8 + x, 14 + y)));
  const far = near.map((i) => i + 12);
  const withMeadow = (tiles: number[], state = t.state) => {
    const terrain = t.map.terrain.slice();
    for (const i of tiles) terrain[i] = TERRAIN.meadow;
    return new Town({ ...t.map, terrain }, state);
  };
  const before = withMeadow(near);
  const [x, y] = xyOf(t, bathSite(before, homes)!.place);
  for (const b of [put(before, 'baths', x, y), put(before, 'weaver', 6, 21), put(before, 'sheep', 6, 18)]) {
    b.site = 0;
    b.staffed = true;
  }
  familyOf(before).stock.wood = 200;
  const asks = (town: Town) => goodStreet({ ...sceneOf(town), book: town.state.freePlay! }).offers?.[0].tool;
  expect(asks(withMeadow([...near, ...far], structuredClone(before.state)))).not.toBe('sheep');
  expect(asks(withMeadow(far, structuredClone(before.state)))).toBe('sheep');
  // Without another meadow he names the fold, and does not send anybody to the shop.
  const lost = withMeadow([], structuredClone(before.state));
  const fold = lost.state.blds.find((b) => b.kind === 'sheep')!;
  lost.state.money = 0;
  lost.state.freePlay!.pleasant = undefined;
  const idOf = (kind: Bld['kind']) => lost.state.blds.find((b) => b.kind === kind)!.id;
  // Cold baths would be the first thing to speak of.
  lost.bld(idOf('baths'))!.heatedUntil = lost.state.tick + 1;
  for (const h of lost.state.blds)
    if (h.live)
      Object.assign(h, {
        at: { water: idOf('fountain'), shrine: idOf('shrine'), baths: idOf('baths') },
        meals: ['bread', 'bread', 'fish'],
        got: { ...h.got, goods: 3, food: 3, watch: 3 },
      });
  expect(goodStreet({ ...sceneOf(lost), book: lost.state.freePlay! })).toMatchObject({
    task: STREET_WORDS.flock,
    place: tileAt(lost, fold.x, fold.y),
  });
});
test('in debt he does not sell the wool that he keeps for the loom', () => {
  const { t, book } = street();
  const terrain = t.map.terrain.slice();
  for (let y = 14; y < 19; y++) for (let x = 8; x < 13; x++) terrain[tileAt(t, x, y)] = TERRAIN.meadow;
  const town = new Town({ ...t.map, terrain }, t.state);
  const fold = put(town, 'sheep', 6, 18);
  fold.site = 0;
  fold.staffed = true;
  town.state.money = -10;
  book.rank = 2;
  expect(guide(town)?.good).toBe('wool');
  book.rank = 3;
  expect(guide(town)?.good).toBeUndefined();
});
test('a bath site covers five front doors and follows an edit, reload and Undo', () => {
  const { t, homes } = street();
  const first = bathSite(t, homes)!;
  expect(first.first).toBeUndefined();
  expect(first.clear).toBeUndefined();
  const [x, y] = xyOf(t, first.place);
  expect(placeProblem(t, 'baths', x, y)).toBeUndefined();
  const walk = stepsAround(t, doorsAt(t, x, y, BUILDINGS.baths.size), BUILDINGS.baths.reach!);
  expect(homes.filter((h) => doorsOf(t, h).some((d) => walk.has(d))).length).toBeGreaterThanOrEqual(5);
  put(t, 'baths', x, y);
  const again = bathSite(t, homes);
  expect(again?.place).not.toBe(first.place);
  const copy = new Town(t.map, structuredClone(t.state));
  expect(
    bathSite(
      copy,
      homes.map((h) => copy.bld(h.id)!),
    ),
  ).toEqual(again);
  t.undo();
  expect(bathSite(t, homes)).toEqual(first);
});

test('the last pit keeps its potters in business at every rank', () => {
  const t = valley('freePlay');
  settlers(t, 8, 2);
  const store = put(t, 'store', 10, 17);
  const pit = put(t, 'claypit', 5, 21);
  store.site = pit.site = 0;
  t.rebuild();
  store.stock.clay = 80;
  const book = t.state.freePlay!;
  for (const rank of [0, 2, 3]) {
    book.rank = rank;
    expect(pauseAdvice(t)).toBeUndefined();
  }
});

test('one store can fetch cloth from beyond the reach of a shop', () => {
  const t = valley('freePlay');
  const homes = settlers(t, 8, 3);
  const far = put(t, 'store', 8, MAIN - 3);
  const near = put(t, 'store', 39, 9);
  const shop = put(t, 'goods', 37, 1);
  far.site = near.site = shop.site = 0;
  t.rebuild();
  far.stock.cloth = 40;
  const offer = fetchForStreet(t, homes);
  expect(offer?.place).toBe(tileAt(t, near.x, near.y));
  expect(offer?.good).toBe('cloth');
  t.setOrder(near.id, 'cloth', { kind: 'fetches', loads: 2 });
  expect(fetchForStreet(t, homes)).toBeUndefined();
  t.setOrder(near.id, 'cloth', { kind: 'takes', loads: 2 });
  t.setOrder(far.id, 'cloth', { kind: 'fetches', loads: 2 });
  expect(fetchForStreet(t, homes)).toBeUndefined();
});

test('the seller can reach the offered granary and never asks for a second empty shelf', () => {
  const t = valley('freePlay');
  settlers(t, 12, 2);
  familyOf(t).stock.grain = 200;
  const shop = put(t, 'food', 39, 2);
  shop.site = 0;
  t.rebuild();
  const offer = () =>
    closerGranary({ ...sceneOf(t), book: t.state.freePlay! }, tileAt(t, shop.x, shop.y), 'granary');
  const step = offer()!;
  const place = step.offers![0].place;
  const [x, y] = xyOf(t, place);
  expect(step.offers![0].tool).toBe('granary');
  expect(
    tilesBetween(t, doorsOf(t, shop), doorsAt(t, x, y, BUILDINGS.granary.size), true),
  ).toBeLessThanOrEqual(BUILDINGS.food.fetch!);
  const granary = put(t, 'granary', x, y);
  granary.site = 0;
  t.rebuild();
  expect(offer()).toBeUndefined();
  expect(t.remove(place)).toBe(true);
  expect(offer()?.offers?.length).toBe(1);
  t.undo();
  expect(offer()).toBeUndefined();
});

test('one piece of clay paving goes through the same garden order as a whole square', () => {
  const { t, book, homes } = street();
  book.rank = 3;
  const store = put(t, 'store', 26, 21);
  store.stock = { pottery: 50, wood: 160, cloth: 60 };
  put(t, 'baths', ...xyOf(t, bathSite(t, homes)!.place));
  for (const b of t.state.blds) b.site = 0;
  t.rebuild();
  t.state.money = 6;
  const request = guide(t)!;
  expect(request.tool, request.task).toBe('paving');
  const tile = request.place;
  if (tile === undefined) throw Error('The guide did not mark a tile');
  let orders = 0;
  followGuide(t, 0, { tasks: [], built: [] }, (plan) => {
    orders++;
    expect(plan.problem).toBe('');
    expect(plan.pieces).toEqual([{ kind: 'paving', tile }]);
    return !!buildDesign(t, plan);
  });
  expect(orders).toBe(1);
  expect(book.pieces).toHaveLength(1);
  expect(t.state.money).toBe(3);
  expect(store.stock.pottery).toBe(49);
});
test('five good homes in a town that is too small ask for plots at a place, and not only for more people', () => {
  const { t, book, homes, advice } = street();
  book.rank = 3;
  t.state.money = 3000;
  for (const home of homes) home.q = 3;
  const wellFed = advice();
  expect(wellFed.offers?.[0].tool).toBe('plot');
  // With little food the quick offer of one plot is not there, and he still names a place.
  t.state.blds.find((b) => b.kind === 'family')!.stock.grain = 60;
  const now = advice();
  expect(now.place, now.task).toBeDefined();
  expect(['plot', 'street']).toContain(now.tool as string);
});

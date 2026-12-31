// The defects that Codex found in the panels and in free play: docs/review/12-codex-free-play-review.md. What needs a page
// is in tools/check-page.ts, from 65 on.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { FOOD_OFFERS, OFFERS } from '../src/data/freePlay';
import { FREE_MAPS, mapOf, RIVER_MOUTH } from '../src/data/maps';
import { DEEP } from '../src/data/terrain';
import { FREE_HUNGER, FREE_KEEPER, FREE_SELL, FREE_STAGE, FREE_STREET } from '../src/data/text/freePlay';
import { today } from '../src/sim/calendar';
import { canPave, neighbours, placeProblem, tilesIn, whyNot, xyOf } from '../src/sim/ground';
import { yearAhead } from '../src/sim/outlook';
import { newStreetTo, spotFor, streetWays } from '../src/sim/spots';
import { isUnpaid, paidHands } from '../src/sim/staff';
import { guide } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { exportsLeft, ownGoods, tradeRows } from '../src/sim/trade';
import type { Good, Kind, Walker } from '../src/sim/types';
import { wayToEdge } from '../src/sim/water';
import { lossOf } from '../src/ui/losses';
import { placeOfBoat } from '../src/view/boats';
import { spriteName } from '../src/view/pictures';
import type { View } from '../src/view/view';
import { firstStreets, playFree, reachAndPlace } from './players/free';
import { familyOf, finishSites, put, run, runTo, settlers, valley } from './small-valley';

const fresh = (key: string) => new Town(mapOf(key), 'freePlay');
const row = (t: Town, x: number, y: number, count: number) =>
  Array.from({ length: count }, (_, i) => y * t.map.size + x + i);

test('3: Undo takes back an order, and not the last building', () => {
  const t = valley('freePlay');
  const store = put(t, 'store', 8, 21);
  t.setOrder(store.id, 'wood', { kind: 'refuses', loads: 0 });
  t.setTrade('pisae', 'fish', { kind: 'buy', loads: 4 });
  // One click: the town sells fish now, so Pisae brings no more.
  t.order(() => {
    t.setTrade('pisae', 'fish', { kind: 'none', loads: 0 });
    t.setTrade('cortona', 'fish', { kind: 'sell', loads: 2 });
  });
  t.pause(store.id, true);
  t.setStaffOrder([...t.state.freePlay!.staffOrder].reverse());
  const { trade } = t.state.freePlay!;
  const kinds = () => [trade.orders.pisae.fish?.kind, trade.orders.cortona.fish?.kind];
  const [first] = t.state.freePlay!.staffOrder;
  expect(t.undo()).toBe(false);
  expect(t.state.freePlay!.staffOrder[0]).not.toBe(first);
  t.undo();
  expect(store.paused).toBe(false);
  t.undo();
  expect(kinds()).toEqual(['buy', undefined]);
  t.undo();
  expect(kinds()).toEqual([undefined, undefined]);
  expect(store.orders?.wood?.kind).toBe('refuses');
  t.undo();
  expect(store.orders?.wood).toBeUndefined();
  expect(t.bld(store.id)).toBe(store);
  expect(t.undo()).toBe(true);
  expect(t.bld(store.id)).toBeUndefined();
});

test('3: the same order again is nothing to take back', () => {
  const t = valley('freePlay');
  const before = t.canUndo;
  t.setTrade('pisae', 'fish', { kind: 'none', loads: 0 });
  t.setTrade('pisae', 'fish', { kind: 'none', loads: 0 });
  t.undo();
  expect(t.canUndo).toBe(before);
});

test('4: Remove warns about a family that moved in after the first look', () => {
  const t = fresh('arretium-open');
  t.pave(row(t, 3, 24, 20));
  t.place('well', 9, 23)!.site = 0;
  const home = t.place('plot', 14, 25)!;
  t.rebuild();
  const [cut] = row(t, 12, 24, 1);
  expect(lossOf(t, cut)).toMatchObject({ homes: [], services: [] });
  while (!home.live) t.step();
  expect(lossOf(t, cut)).toMatchObject({ homes: [home.id], services: ['water'] });
  t.remove(cut);
  expect(home.at.water).toBeUndefined();
});

// ---------- the guide ----------
const done = (t: Town, ...steps: string[]) => t.state.freePlay!.seen.push(...steps.map((id) => `step-${id}`));
const BASICS = ['street', 'plots', 'well', 'food', 'store'];
/** Ten homes with water and food, past the first steps. "floors" more people want more work. */
function begun(floors = 2) {
  const t = valley('freePlay');
  const homes = settlers(t, 10, floors);
  put(t, 'store', 8, 21);
  put(t, 'well', 10, 19);
  put(t, 'food', 11, 19);
  finishSites(t);
  const feed = () => {
    for (const home of homes) Object.assign(home, { q: 1, at: { water: 1 }, got: { ...home.got, food: 9 } });
  };
  feed();
  done(t, ...BASICS);
  return { t, homes, feed };
}

test('2: food that he ordered and that finds no place asks for a granary, and not for pigs', () => {
  const { t } = begun();
  done(t, 'land', 'work');
  familyOf(t).stock = { grain: 20 };
  expect(guide(t)).toMatchObject({ id: 'hunger', task: FREE_HUNGER.buy, good: 'grain' });
  t.setTrade('cortona', 'beans', { kind: 'buy', loads: 3 });
  expect(guide(t)).toMatchObject({ id: 'hunger', task: FREE_KEEPER('granary', 'beans'), tool: 'granary' });
  put(t, 'granary', 21, 21).site = 0;
  t.rebuild();
  expect(guide(t)!.task).toBe(FREE_HUNGER.more);
});

test('2: fields that will feed everybody are no reason for one more field', () => {
  const { t } = begun(1);
  done(t, 'land', 'work');
  put(t, 'granary', 21, 21);
  put(t, 'farm', 25, 33);
  finishSites(t);
  familyOf(t).stock = { grain: 25 };
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 6 });
  for (const home of t.state.blds) if (home.kind === 'plot') home.got.food = 9;
  expect(guide(t)!.task).not.toBe(FREE_HUNGER.more);
});

test('5: he asks for a sale only of what this town makes and somebody buys', () => {
  const { t, feed } = begun();
  put(t, 'farm', 25, 33);
  put(t, 'granary', 21, 21);
  finishSites(t);
  feed();
  done(t, 'land', 'work');
  // There is wheat, and nobody has to sell his bread.
  expect(guide(t)!.id).not.toBe('trade');
  put(t, 'pigs', 12, 21);
  expect(guide(t)).toMatchObject({ id: 'trade', task: FREE_SELL('pork'), good: 'pork' });
  // Fish that is not there is no sale.
  t.setTrade('cortona', 'fish', { kind: 'sell', loads: 2 });
  expect(guide(t)!.id).toBe('trade');
  t.setTrade('cortona', 'pork', { kind: 'sell', loads: 2 });
  expect(guide(t)!.id).not.toBe('trade');
});

test('5: a good is in the ledger as soon as its building is begun, and pottery wants clay', () => {
  const { t } = begun();
  const own = (good: Good) => ownGoods(t).includes(good);
  expect([own('pork'), own('pottery')]).toEqual([false, false]);
  put(t, 'pigs', 12, 21);
  put(t, 'claypit', 5, 21);
  expect([own('pork'), own('pottery')]).toEqual([true, true]);
});

test('6: a field in winter wants nobody, so he asks for no more homes', () => {
  const { t, feed } = begun(1);
  runTo(t, 9);
  put(t, 'granary', 21, 21);
  put(t, 'farm', 25, 33);
  finishSites(t);
  feed();
  done(t, 'land');
  familyOf(t).stock = { grain: 300 };
  expect(today(t).month).toBe(9);
  expect(guide(t)!.id).not.toBe('work');
});

test('14: a landing without workers lies where it lies, and he says nothing about the way', () => {
  const t = fresh('river-mouth');
  firstStreets(t);
  const b = reachAndPlace(t, 'landing', t.map.sights!.lagoon.tile)!;
  run(t, 1000);
  expect(b.staffed).toBe(false);
  const { seen } = t.state.freePlay!;
  expect(seen.some((key) => key.includes('farFish'))).toBe(false);
});

test('15: after the channel he names the tower', () => {
  const { t } = begun();
  done(t, 'land', 'work', 'trade', 'eat');
  put(t, 'claypit', 5, 21);
  put(t, 'granary', 21, 21);
  put(t, 'farm', 25, 33);
  put(t, 'farm', 21, 33);
  t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 1 });
  finishSites(t);
  familyOf(t).stock.grain = 300;
  for (const home of t.state.blds) if (home.kind === 'plot') home.got.food = 9;
  const { work } = t.state.blds.find((b) => b.kind === 'conduit')!;
  work!.done = 1;
  expect(guide(t)).toMatchObject({ id: 'conduit', task: FREE_STAGE('mend the tower') });
});

test('18: four foods are four kinds of food in one pantry', () => {
  const { t, homes } = begun();
  const has = () => t.state.freePlay!.deeds.includes('table');
  homes[0].pantry = { grain: 5, bread: 5, fish: 5, beans: 5 };
  homes[1].pantry = { grain: 5, pork: 5 };
  Object.assign(t.state.blds.find((b) => b.kind === 'food')!.stock, {
    grain: 5,
    bread: 5,
    fish: 5,
    beans: 5,
  });
  run(t, 20);
  expect(has()).toBe(false);
  homes[0].pantry = { bread: 5, pork: 5, fish: 5, beans: 5 };
  run(t, 20);
  expect(has()).toBe(true);
});

/** The building may stand here now, or only a street is missing. */
function isGood(t: Town, kind: Kind, tile: number, needsStreet = false) {
  const [x, y] = xyOf(t, tile);
  return [undefined, 'money', ...(needsStreet ? ['street'] : [])].includes(placeProblem(t, kind, x, y));
}

test('the marker never leads into the trees or the water', () => {
  for (const map of FREE_MAPS)
    for (let offer = 0; offer < OFFERS[map.key].length; offer++) {
      const t = new Town(map, 'freePlay');
      let marks = 0;
      while (t.month() < 20) {
        const now = guide(t);
        for (const { tool, place, needsStreet } of now?.offers ?? []) {
          expect(
            isGood(t, tool as Kind, place, needsStreet),
            `${map.key} ${tool} ${whyNot(t, tool as Kind, ...xyOf(t, place))}`,
          ).toBe(true);
          marks++;
        }
        if (now?.tool && now.tool in BUILDINGS && now.place !== undefined) {
          expect(isGood(t, now.tool as Kind, now.place), `${map.key} ${now.task}`).toBe(true);
          marks++;
        }
        playFree(t, 0.1, offer);
      }
      expect(marks).toBeGreaterThan(10);
    }
}, 30000);

/** Lays the shortest new street to this tile, as a player who drags to the marker. */
function drawTo(t: Town, tile: number) {
  const ways = streetWays(t);
  expect(ways.tiles.has(tile)).toBe(true);
  return t.pave(newStreetTo(t, ways, tile));
}
test('who draws the street to the marker of an offer can place it there', () => {
  let drawn = 0;
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    while (t.month() < 14) {
      for (const { tool, place, needsStreet, end } of guide(t)?.offers ?? []) {
        if (!needsStreet) continue;
        const copy = new Town(map, structuredClone(t.state));
        copy.state.money = 5000;
        drawTo(copy, end!);
        expect(isGood(copy, tool as Kind, place), `${map.key} ${tool}`).toBe(true);
        drawn++;
      }
      playFree(t, 0.2, 0);
    }
  }
  expect(drawn).toBeGreaterThan(5);
}, 30000);

test('where the land is good and no street comes, he asks for the street first', () => {
  const t = new Town(RIVER_MOUTH, 'freePlay');
  firstStreets(t);
  playFree(t, 1.5, 1);
  // The hill of clay lies off the street, and a marker in the clay would help nobody.
  const names = { claypit: 'clay pit', forester: 'forester' };
  let isAsked = false;
  while (t.month() < 14 && !isAsked) {
    const now = guide(t);
    isAsked = now?.task === FREE_STREET(names.claypit);
    if (isAsked) {
      expect(now!.tool).toBe('street');
      // The marker is the end of the street. The pit goes beside it, and not under it.
      drawTo(t, now!.place!);
      const pit = spotFor(t, 'claypit', now!.place!)!;
      expect(pit.street).toBe(0);
      expect(isGood(t, 'claypit', pit.tile)).toBe(true);
    } else playFree(t, 0.1, 1);
  }
  expect(isAsked).toBe(true);
  expect(FOOD_OFFERS[RIVER_MOUTH.key].length).toBeGreaterThan(1);
});

// ---------- the ledger ----------
test('on the first tick of January the look ahead uses the limits of the new year', () => {
  const { t } = begun();
  const { trade } = t.state.freePlay!;
  runTo(t, 1);
  trade.done.pisae.sold.wool = 1000;
  trade.done.pisae.bought.grain = 36 * 20;
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 20 });
  familyOf(t).stock = { grain: 20 };
  expect(exportsLeft(t)).toBeGreaterThan(0);
  expect(tradeRows(t).find(({ good, way }) => good === 'grain' && way === 'buy')!.done).toBe(0);
  expect(yearAhead(t).trips.some(({ good, after }) => good === 'grain' && after === 0)).toBe(true);
});

test('a workshop that waits pays no wages, and one that works does', () => {
  const { t } = begun();
  const kiln = put(t, 'kiln', 12, 21);
  finishSites(t);
  run(t, 40);
  expect(kiln.staffed).toBe(true);
  expect(isUnpaid(t, kiln)).toBe(true);
  const paid = paidHands(t);
  t.pause(kiln.id, true);
  expect(isUnpaid(t, kiln)).toBe(false);
  expect(paidHands(t)).toBe(paid);
});

// ---------- the picture ----------
test('16: a barge stays on the water, from every quay on both maps', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    let sites = 0;
    for (let y = 0; y < map.size - 1; y++)
      for (let x = 0; x < map.size - 1; x++) {
        if (placeProblem(t, 'quay', x, y) !== 'street') continue;
        const own = tilesIn(t, x, y, 2);
        const street = own
          .flatMap((tile) => neighbours(t, tile))
          .find((tile) => !own.includes(tile) && canPave(t, tile));
        if (street === undefined) continue;
        t.state.roads[street] = 1;
        const quay = t.place('quay', x, y);
        if (quay) {
          sites++;
          quay.site = 0;
          const view = { turn: 0, fronts: new Map<number, number>() } as unknown as View;
          spriteName(view, t, quay);
          const way = wayToEdge(t, quay)!;
          for (const path of [way, [...way].reverse()])
            for (let i = 0; i <= (path.length - 1) * 16; i++) {
              const at = { i: Math.floor(i / 16), t: i % 16, wait: 0 };
              const barge = { id: 1, job: 'barge', bld: quay.id, path, ...at } as Walker;
              const place = placeOfBoat(view, t, barge, 0);
              const ground = map.terrain[Math.floor(place.y) * map.size + Math.floor(place.x)];
              expect(DEEP.includes(ground), `${map.key} quay ${x},${y}, step ${i}`).toBe(true);
            }
          t.remove(own[0]);
          t.state.money = 10000;
        }
        t.state.roads[street] = 0;
      }
    expect(sites).toBeGreaterThan(40);
  }
}, 30000);

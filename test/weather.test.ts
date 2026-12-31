// The weather of new free towns: which year has what, that it stays the same in a save, and what it does. See
// docs/plan/24-weather.md.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { ARRETIUM, FREE_MAPS, VALLEY } from '../src/data/maps';
import { SCENARIOS } from '../src/data/scenarios';
import { DEEP, TERRAIN } from '../src/data/terrain';
import { FLOOD, STORM, WEATHER_YEARS } from '../src/data/weather';
import { MONTH, SCHEDULE } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { isDryYear } from '../src/sim/drought';
import { layFarm, previewFarm } from '../src/sim/fields';
import { fieldsAhead, grainCut, stepFields } from '../src/sim/fieldWork';
import { floodBill, floodPrice, lowGround, lowTiles, mudOn, riverDepth, riverNow } from '../src/sim/flood';
import { beginFreePlay } from '../src/sim/freePlay';
import { canPave, placeProblem, tileAt, tilesIn, xyOf } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { isStormNear, openHomes, windNow } from '../src/sim/storm';
import { addNotice } from '../src/sim/story/wall';
import { Town } from '../src/sim/town';
import type { Kind, MapDef } from '../src/sim/types';
import { snowNow, weatherIn } from '../src/sim/weather';
import { weatherCardAt } from '../src/ui/cardSays';
import { during } from './switches';

function townOf(map: MapDef, game: string) {
  const t = new Town(map, 'freePlay');
  beginFreePlay(t, game);
  t.state.freePlay!.card = -1;
  return t;
}
const GAMES = Array.from({ length: 300 }, (_, i) => `weather ${i}`);
const YEARS = 20;

test('each map has its weather as often as the plan says, and the parts of a year never touch', () => {
  for (const map of FREE_MAPS) {
    const parts = Object.values(WEATHER_YEARS[map.key]).sort((a, b) => a[0] - b[0]);
    parts.forEach(([from, to], i) => {
      expect(from).toBeLessThan(to);
      expect(from).toBeGreaterThanOrEqual(parts[i - 1]?.[1] ?? 0);
      expect(to).toBeLessThanOrEqual(1);
    });
    const seen: Record<string, number> = {};
    for (const game of GAMES) {
      const t = townOf(map, game);
      for (let year = 0; year < YEARS; year++) {
        const one = weatherIn(t, year);
        if (one) seen[one] = (seen[one] ?? 0) + 1;
      }
    }
    for (const [name, [from, to]] of Object.entries(WEATHER_YEARS[map.key]))
      expect(seen[name] / (GAMES.length * YEARS), `${map.key} ${name}`).toBeCloseTo(to - from, 1);
  }
});

test('snow comes and goes softly, inside one winter, and a loaded town has the same', () => {
  for (const map of FREE_MAPS) {
    const t = GAMES.map((game) => townOf(map, game)).find((one) => weatherIn(one, 1) === 'snow')!;
    let [most, before, ticks] = [0, 0, 0];
    const months = new Set<number>();
    for (let tick = 12 * MONTH; tick < 24 * MONTH; tick++) {
      t.state.tick = tick;
      const depth = snowNow(t);
      expect(Math.abs(depth - before)).toBeLessThan(0.02);
      before = depth;
      most = Math.max(most, depth);
      if (!depth) continue;
      ticks++;
      months.add(today(t).month);
    }
    expect(most).toBe(1);
    expect([...months].every((month) => [12, 1, 2].includes(month))).toBe(true);
    // Some days, and at Comum about a month.
    expect(ticks / MONTH).toBeCloseTo(map.key === 'comum' ? 1.4 : 0.45, 1);
  }
});

test('a town keeps what it began with, and a leftover in a save goes without a word', () => {
  const t = townOf(VALLEY, 'a');
  expect(t.state.freePlay!.snow).toBe(true);
  expect(loadTown(saveTown(t)).town!.state).toEqual(t.state);
  const save = JSON.parse(saveTown(t));
  for (const strange of [false, 3, {}, 'deep']) {
    const copy = structuredClone(save);
    copy.state.freePlay.snow = strange;
    expect(loadTown(JSON.stringify(copy)).town!.state.freePlay!.snow).toBeUndefined();
  }
  delete save.state.freePlay.snow;
  expect(loadTown(JSON.stringify(save)).town!.state.freePlay!.snow).toBeUndefined();
  during({ snow: false }, () => {
    expect(new Town(VALLEY, 'freePlay').state.freePlay!.snow).toBeUndefined();
    expect(loadTown(saveTown(t)).town!.state.freePlay!.snow).toBeUndefined();
  });
  for (const def of SCENARIOS) expect(buildScenario(def).town.state.freePlay!.snow).toBeUndefined();
});

test('snow changes no rule: the same town, tick by tick', () => {
  const white = townOf(FREE_MAPS[2], 'white');
  const green = townOf(FREE_MAPS[2], 'white');
  delete green.state.freePlay!.snow;
  for (const t of [white, green]) for (let i = 0; i < 24 * MONTH; i++) t.step();
  // The line about it takes a turn on the wall, and nothing else.
  const bare = (t: Town) => {
    const { seen, wall, queue, snow, ...book } = structuredClone(t.state.freePlay!);
    return { ...t.state, freePlay: { ...book, seen: seen.filter((one) => one !== 'snow') } };
  };
  expect(bare(white)).toEqual(bare(green));
}, 30000);

// ---------- the river ----------
/** A town in the year in which this weather comes, on the first of March of that year. */
function yearWith(map: MapDef, weather: string) {
  for (const game of GAMES) {
    const t = townOf(map, game);
    const year = [2, 3, 4].find(
      (one) => weatherIn(t, one) === weather && (weather !== 'flood' || !isDryYear(t, one)),
    );
    if (year === undefined) continue;
    t.state.tick = year * 12 * MONTH;
    t.state.freePlay!.fireFrom = 1e6;
    return { t, year };
  }
  throw Error(`${map.key} has no ${weather}`);
}
const go = (t: Town, months: number) => {
  for (let i = 0; i < Math.round(months * MONTH); i++) t.step();
};

test('right click names low ground before building and shows passing weather only while it lasts', () => {
  const { t } = yearWith(VALLEY, 'snow');
  const low = [...lowTiles(t)][0];
  const high = t.map.terrain.findIndex((kind, i) => kind === TERRAIN.grass && !lowTiles(t).has(i));
  expect(high).toBeGreaterThanOrEqual(0);
  expect(weatherCardAt(t, 'meadow', low)).toBe('river');
  expect(weatherCardAt(t, 'ground', high)).toBeUndefined();
  t.state.tick += 10.3 * MONTH;
  expect(weatherCardAt(t, 'ground', high)).toBe('snow');
  expect(weatherCardAt(t, 'ground', low)).toBe('river');
  expect(weatherCardAt(t, 'oak', high)).toBeUndefined();
  delete t.state.freePlay!.snow;
  delete t.state.freePlay!.flood;
  expect(weatherCardAt(t, 'ground', low)).toBeUndefined();
  const { t: wind } = yearWith(VALLEY, 'storm');
  go(wind, 7.5);
  expect(weatherCardAt(wind, 'hill', high)).toBe('storm');
  go(wind, 0.2);
  expect(weatherCardAt(wind, 'hill', high)).toBeUndefined();
});

test('low ground lies beside the river, on its level, on the maps that have one', () => {
  const sizes = FREE_MAPS.map((map) => lowGround(map).size);
  expect(sizes[0]).toBeGreaterThan(200);
  expect(sizes[1]).toBeGreaterThan(300);
  expect(sizes[2]).toBe(0);
  for (const map of FREE_MAPS)
    for (const tile of lowGround(map)) {
      expect(map.height[tile]).toBe(0);
      expect(DEEP.includes(map.terrain[tile])).toBe(false);
    }
  // The episodes share the shape of the valley, and know no flood.
  expect(lowGround(ARRETIUM).size).toBe(0);
  expect(lowTiles(new Town(ARRETIUM)).size).toBe(0);
});

/** Try a street at the door before laying it. An empty valley has no streets along the bank yet. */
function streetFor(t: Town, kind: Kind, x: number, y: number) {
  const street = tileAt(t, x, y - 1);
  if (y < 1 || !canPave(t, street) || placeProblem(t, kind, x, y, undefined, new Set([street]))) return;
  return street;
}

/** The first place on the low ground where a building of this size can stand, or the first one away from it. */
function placeFor(t: Town, kind: Kind, isLow: boolean) {
  const low = lowGround(t.map);
  const { size } = BUILDINGS[kind];
  for (let y = 0; y < t.map.size - size; y++)
    for (let x = 0; x < t.map.size - size; x++) {
      if (tilesIn(t, x, y, size).some((tile) => low.has(tile)) !== isLow) continue;
      const street = streetFor(t, kind, x, y);
      if (street === undefined) continue;
      t.pave([street]);
      return t.place(kind, x, y)!;
    }
  throw Error(`no place for ${kind}`);
}

test('the river is named in September, stands there for two weeks, sends one bill and leaves mud', () => {
  const { t } = yearWith(VALLEY, 'flood');
  t.state.money = 3000;
  const [low, high] = [placeFor(t, 'store', true), placeFor(t, 'store', false)];
  const quay = t.map.quays!.map((tile) => floodPrice(t, 'quay', ...xyOf(t, tile)));
  expect(quay).toEqual([0, 0]);
  expect(floodPrice(t, 'store', high.x, high.y)).toBe(0);
  const price = floodPrice(t, 'store', low.x, low.y);
  expect(price).toBe(Math.ceil(BUILDINGS.store.cost * FLOOD.repair));
  go(t, 5.9);
  expect(riverNow(t)).toBeUndefined();
  // Another request this month and older reports must not bury the warning.
  const book = t.state.freePlay!;
  go(t, 0.1);
  book.wall.push({ key: 'other', kind: 'hint', text: 'A request', tick: t.state.tick });
  for (let i = 0; i < 6; i++) addNotice(t, book, 'important', 'older', 'An older report');
  go(t, 0.1);
  expect(riverNow(t)).toBe('rises');
  const tile = [...lowGround(t.map)][0];
  expect(mudOn(t, tile)).toBe(1);
  go(t, 2.6);
  const warnings = book.wall.filter((n) => n.key === 'riverRises');
  expect(warnings).toHaveLength(1);
  expect(Math.floor(warnings[0].tick / MONTH)).toBe(book.flood!.last!);
  expect(riverNow(t)).toBe('high');
  expect(riverDepth(t)).toBeGreaterThan(0.5);
  go(t, 0.5);
  expect(riverNow(t)).toBe('mud');
  expect(t.state.freePlay!.flood!.paid).toBe(price);
  expect(t.bld(low.id)).toBeDefined();
  expect(mudOn(t, tile)).toBe(FLOOD.mud);
  // Until the next October, and then it is a field as before.
  go(t, 9.5);
  expect(riverNow(t)).toBe('mud');
  go(t, 1);
  expect(riverNow(t)).toBeUndefined();
  expect(mudOn(t, tile)).toBe(1);
}, 30_000);

test('a dry spring keeps a flood away', () => {
  during({ drought: true }, () => {
    const dry = townOf(VALLEY, 'weather 0');
    dry.state.tick = 48 * MONTH;
    expect(weatherIn(dry, 4)).toBe('flood');
    expect(isDryYear(dry, 4)).toBe(true);
    dry.state.money = 9000;
    go(dry, 6.2);
    expect(dry.state.freePlay!.drought!.last).toBe(49);
    expect(riverNow(dry)).toBeUndefined();
  });
});

test('the river spares a poor town, and never takes more than its part of the chest', () => {
  const poor = yearWith(VALLEY, 'flood').t;
  poor.state.money = FLOOD.coins - 60;
  go(poor, 6.2);
  expect(riverNow(poor)).toBeUndefined();
  const { t } = yearWith(VALLEY, 'flood');
  t.state.money = 9000;
  for (let i = 0; i < 6; i++) placeFor(t, 'granary', true).site = 0;
  t.state.money = 400;
  expect(floodBill(t)).toBe(100);
  t.state.money = -50;
  expect(floodBill(t)).toBe(0);
});

test('mud gives a quarter more on the same field, and the look ahead of the farm says so', () => {
  const cut = (hasMud: boolean) => {
    const t = townOf(VALLEY, 'mud');
    t.state.tick = 36 * MONTH;
    t.state.money = 9000;
    const low = lowGround(VALLEY);
    let best = { tiles: 0, x: 0, y: 0 };
    for (let y = 0; y < 60; y++)
      for (let x = 0; x < 60; x++) {
        if (streetFor(t, 'farmhouse', x, y) === undefined) continue;
        const tiles = previewFarm(t, x, y, 'wheat').sown.filter((tile) => low.has(tile)).length;
        if (tiles > best.tiles) best = { tiles, x, y };
      }
    t.pave([tileAt(t, best.x, best.y - 1)]);
    const b = layFarm(t, best.x, best.y, 'wheat')!;
    if (hasMud) t.state.freePlay!.flood = { last: 30, paid: 0 };
    b.site = 0;
    b.staffed = true;
    const units = fieldsAhead(t, b, 6).reduce(
      (sum, { months }) => sum + months.reduce((a, n) => a + n, 0),
      0,
    );
    // Let the same men cut the same wheat. Count what reaches the house, including its part of a sack.
    for (let i = 0; i < 5 * MONTH; i++) {
      t.state.tick++;
      b.effort = SCHEDULE.fieldEvery;
      stepFields(t, t.state.tick % MONTH);
    }
    const brought = (b.stock.grain ?? 0) + (b.bits?.grain ?? 0) / 1000;
    expect(brought).toBeCloseTo(grainCut(t), 3);
    t.state.freePlay!.trade.year = today(t).year;
    expect(loadTown(saveTown(t)).town?.state.freePlay?.fields).toEqual(t.state.freePlay!.fields);
    return {
      units,
      brought,
      low: best.tiles,
    };
  };
  const [plain, muddy] = [cut(false), cut(true)];
  expect(plain.low).toBeGreaterThan(5);
  expect(muddy.units).toBeGreaterThan(plain.units);
  expect(muddy.brought).toBeGreaterThan(plain.brought);
});

// ---------- the wind ----------
test('a storm takes a few trees and some tiles, and a tree beside a home keeps them there', () => {
  const { t } = yearWith(VALLEY, 'storm');
  t.state.money = 9000;
  const homes = Array.from({ length: 8 }, () => placeFor(t, 'plot', false));
  for (const b of homes) Object.assign(b, { site: 0, live: true, floors: 1, q: 0 });
  const open = openHomes(t);
  for (const b of homes.filter((one) => !open.includes(one))) {
    const near = tilesIn(t, b.x - 2, b.y - 2, BUILDINGS.plot.size + 4);
    const level = t.map.height[b.y * t.map.size + b.x];
    expect(near.some((tile) => t.map.terrain[tile] === TERRAIN.wood || t.map.height[tile] > level)).toBe(
      true,
    );
  }
  go(t, 7.3);
  expect([isStormNear(t), windNow(t)]).toEqual([true, 0]);
  go(t, 0.22);
  expect(windNow(t)).toBe(1);
  go(t, 0.2);
  const { paid, trees } = t.state.freePlay!.storm!;
  expect(windNow(t)).toBe(0);
  expect(trees).toBeLessThanOrEqual(STORM.trees);
  expect(Object.keys(t.state.freePlay!.felled).length).toBe(trees!);
  expect(paid).toBeLessThanOrEqual(STORM.most);
  expect(paid! % STORM.tiles).toBe(0);
});

test('a book of weather that makes no sense goes, and the town opens', () => {
  const t = townOf(VALLEY, 'b');
  t.state.tick = 40 * MONTH;
  t.state.freePlay!.trade.year = today(t).year;
  const save = JSON.parse(saveTown(t));
  for (const [id, one] of [
    ['flood', { last: 31 }],
    ['flood', { last: 30, paid: -4 }],
    ['flood', { last: 90 }],
    ['flood', { paid: 3 }],
    ['flood', 7],
    ['flood', []],
    ['flood', { last: 30, paid: 0.5 }],
    ['flood', { last: 30 }],
    ['storm', { last: 30 }],
    ['storm', { last: 31, trees: 40 }],
    ['storm', { last: 31, wind: 1 }],
    ['storm', { last: 31, paid: 41, trees: 1 }],
    ['storm', { last: 31, paid: 3 }],
  ] as const) {
    const copy = structuredClone(save);
    copy.state.freePlay[id] = one;
    const { town } = loadTown(JSON.stringify(copy));
    expect(town!.state.freePlay![id], JSON.stringify(one)).toBeUndefined();
  }
  for (const [id, one] of [
    ['flood', { last: 30, paid: 12 }],
    ['storm', { last: 31, paid: 3, trees: 2 }],
  ] as const) {
    const copy = structuredClone(save);
    copy.state.freePlay[id] = one;
    expect(loadTown(JSON.stringify(copy)).town!.state.freePlay![id]).toEqual(one);
  }
  const calm = new Town(VALLEY, 'freePlay', 'calm').state.freePlay!;
  expect([calm.snow, calm.flood, calm.storm]).toEqual([true, undefined, undefined]);
});

// What the land gives in free play: beans, pigs, sheep, fish, wood and cloth.
import { expect, test } from 'bun:test';
import { FISHING, HERDS, RHYTHMS, TREES, YIELDS } from '../src/data/land';
import { FREE_MAPS } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { waiting } from '../src/sim/goods';
import { placeProblem, tilesIn, whyNot, xyOf } from '../src/sim/ground';
import { boatsAshore, herdOf, landYear, losersOf, stepLand, yieldAt } from '../src/sim/land';
import { fishAt, shareFish } from '../src/sim/landing';
import { jobsOf } from '../src/sim/staff';
import { has } from '../src/sim/stores';
import { Town } from '../src/sim/town';
import type { Bld, Good, State } from '../src/sim/types';
import { wayToEdge } from '../src/sim/water';
import { at, BANK, COAST, coast, collect, feed, live, put, ready, SIZE, sum } from './small-coast';
import { Books } from './small-valley';
import { inOldTown, playWith } from './switches';

// The fish of a town from before they were counted: 210 a year, whatever happens. For the counted ones see shore.test.ts.
playWith({ shore: false });

const copyOf = (t: Town) => new Town(t.map, JSON.parse(JSON.stringify(t.state)) as State);
const text = (t: Town) => JSON.stringify(t.state);
const all = Array.from({ length: SIZE * SIZE }, (_, tile) => tile);
/** A field, a pig hut, a fold, a landing and a forester, each at a good place. */
const PLACES = {
  beans: [28, 17],
  pigs: [10, 18],
  sheep: [18, 18],
  landing: [6, BANK],
  forester: [7, 18],
} as const;
const good = (kind: keyof typeof PLACES) => YIELDS[kind]!.good;

test('the rhythm of the year adds up to the yield', () => {
  for (const [kind, parts] of Object.entries(RHYTHMS)) {
    const units = parts.flatMap(({ gives }) => gives.map(([, n]) => n));
    expect(sum(units), kind).toBe(YIELDS[kind as 'beans']!.units);
  }
});

test(
  'beans are picked in May and in October, with five workers all year and no extra hands',
  inOldTown(() => {
    const t = coast();
    const field = ready(t, 'beans', ...PLACES.beans);
    const year = collect(t, field, 12);
    // March and April are gone before the first picking of a new field: it lacks four months of its first season.
    expect(year.map((units, i) => (units ? i + 3 : 0)).filter(Boolean)).toEqual([5, 10]);
    expect(year[7]).toBe(60);
    expect(year[2]).toBeLessThan(30);
    const second = collect(t, field, 12);
    expect([second[2], second[7], sum(second)]).toEqual([60, 60, 120]);
    expect(yieldAt(t, 'beans', 31, 17)!.units).toBe(120);
    expect(jobsOf(t, field)).toBe(5);
    expect(field.crop).toBeUndefined();
    expect(whyNot(t, 'beans', 10, 18)).not.toBe('');
  }),
);

test('pigs give 40, 40 and 20 from November to January, and eat no grain', () => {
  const t = coast();
  const hut = ready(t, 'pigs', ...PLACES.pigs);
  expect(hut.land!.length).toBe(HERDS.pigs.tiles);
  collect(t, hut, 11, 'pork');
  // From February on it is a whole year.
  const grain = t.state.flows.grain.used.reduce((a, b) => a + b, 0);
  const year = collect(t, hut, 12, 'pork');
  expect(year).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 40, 40, 20]);
  expect(t.state.flows.grain.used.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(grain);
});

test('sheep give their wool in April and May', () => {
  const t = coast();
  const fold = ready(t, 'sheep', ...PLACES.sheep);
  expect(fold.land!.length).toBe(16);
  collect(t, fold, 3, 'wool');
  const year = collect(t, fold, 12, 'wool');
  expect(year).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 60, 60]);
});

test('months without workers and lost land make the yield smaller', () => {
  const t = coast();
  const hut = ready(t, 'pigs', ...PLACES.pigs);
  collect(t, hut, 11, 'pork');
  t.pause(hut.id, true);
  collect(t, hut, 6, 'pork');
  t.pause(hut.id, false);
  expect(sum(collect(t, hut, 6, 'pork'))).toBe(50);
  expect(landYear(t, hut)).toContain('100 pork');

  const fold = ready(t, 'sheep', ...PLACES.sheep);
  const herd = herdOf(t, fold)!;
  expect([herd.animals, herd.tiles.length]).toEqual([1, 16]);
  // Three streets over the whole meadow leave less than a herd needs.
  for (const y of [12, 14, 16])
    t.pave(all.filter((tile) => xyOf(t, tile)[1] === y && xyOf(t, tile)[0] < 24 && xyOf(t, tile)[0] > 15));
  expect(fold.land!.length).toBe(16);
  t.pave(all.filter((tile) => xyOf(t, tile)[1] === 13 && xyOf(t, tile)[0] < 24 && xyOf(t, tile)[0] > 15));
  expect(fold.land!.length).toBe(8);
  collect(t, fold, 6, 'wool');
  const month = today(t).month;
  collect(t, fold, (6 - month + 12) % 12, 'wool');
  expect(sum(collect(t, fold, 12, 'wool'))).toBe(60);
  expect(herdOf(t, fold)!.animals).toBe(6);
});

test('a house on the meadow takes it away, and the player hears it before', () => {
  const t = coast();
  t.pave([at(17, 19), at(17, 18), at(17, 17), at(17, 16), at(17, 15)]);
  const fold = ready(t, 'sheep', ...PLACES.sheep);
  // 35 tiles are left. The fold has 16 and does not feel one house.
  const house = tilesIn(t, 18, 15, 2);
  expect(losersOf(t, house)).toEqual([]);
  const rest = COAST.terrain.reduce((list: number[], kind, tile) => {
    if (kind === TERRAIN.meadow && !fold.land!.includes(tile)) list.push(tile);
    return list;
  }, []);
  t.pave(rest);
  expect(fold.land!.length).toBe(16);
  expect(losersOf(t, house)).toEqual([{ id: fold.id, tiles: 4, loses: 30 }]);
  put(t, 'plot', 18, 15);
  expect(fold.land!.length).toBe(12);
  t.undo();
  expect(fold.land!.length).toBe(16);
});

test('each oak and each tile of meadow has one herd: the nearest, then the oldest', () => {
  const t = coast();
  const huts = [ready(t, 'pigs', 10, 18), ready(t, 'pigs', 4, 18), ready(t, 'pigs', 7, 18)];
  const land = huts.flatMap((b) => b.land!);
  expect(land.length).toBe(24);
  expect(new Set(land).size).toBe(24);
  // The hut in the middle stands nearest, so it has the oaks right above it, though it is the youngest.
  expect(huts[2].land).toContain(at(8, 15));
  expect(huts[2].land).toContain(at(7, 15));
  // The note before building tells the same as the town after it.
  const folds = [ready(t, 'sheep', 15, 18)];
  const note = yieldAt(t, 'sheep', 19, 18)!;
  const second = ready(t, 'sheep', 19, 18);
  expect(note.units).toBe(Math.floor((120 * second.land!.length) / 16));
  const lost = note.shares.find((share) => share.id === folds[0].id);
  expect(lost?.loses ?? 0).toBe(120 - Math.floor((120 * folds[0].land!.length) / 16));
});

test('the herder walks out over open land and comes home', () => {
  const t = coast();
  const fold = ready(t, 'sheep', ...PLACES.sheep);
  let [out, days] = [0, 0];
  for (let i = 0; i < 6 * MONTH; i++) {
    live(t);
    const herder = t.state.walkers.find((w) => w.job === 'herder');
    if (!herder) continue;
    days++;
    if (herder.i === herder.path.length - 1 && herder.left !== 1) {
      out++;
      expect(fold.land).toContain(herder.path[herder.i]);
    }
    expect([TERRAIN.sea, TERRAIN.marsh]).not.toContain(COAST.terrain[herder.path[herder.i]] as never);
  }
  expect(out).toBeGreaterThanOrEqual(6);
  expect(days / (6 * MONTH)).toBeGreaterThan(0.3);
  expect(days / (6 * MONTH)).toBeLessThan(0.95);
});

test('a near landing brings 140 fish in 20 trips from March to October', () => {
  const t = coast();
  const landing = ready(t, 'landing', ...PLACES.landing);
  expect(yieldAt(t, 'landing', 9, BANK)!.units).toBe(70);
  const year = collect(t, landing, 11, 'fish');
  expect(sum(year)).toBe(140);
  // The last boat of October may land in November.
  expect(year.slice(9)).toEqual([0, 0]);
  expect(landing.season!.given).toBe(140);
  expect([boatsAshore(t, landing), jobsOf(t, landing)]).toEqual([2, 0]);
  expect(waiting(t, landing)).toContain('March');
  collect(t, landing, 1, 'fish');
  expect(jobsOf(t, landing)).toBe(5);
  expect(sum(collect(t, landing, 12, 'fish'))).toBe(140);
});

test('far fish is less fish, and too far is none', () => {
  expect([fishAt(0), fishAt(6), fishAt(15)]).toEqual([140, 140, 90]);
  expect(fishAt(10)).toBeLessThan(140);
  const t = coast();
  // The fish lies 3 steps below the first row of water, and at x = 6 to 8.
  const spot = Array.from({ length: 30 }, (_, i) => i + 9)
    .filter((x) => !placeProblem(t, 'landing', x, BANK))
    .pop()!;
  expect(whyNot(t, 'landing', spot + 1, BANK)).toContain('15');
  expect(yieldAt(t, 'landing', spot, BANK)!.units).toBe(90);
  const landing = ready(t, 'landing', spot, BANK);
  let empty = 0;
  let full = 0;
  const seen = new Set<number>();
  for (let i = 0; i < 9 * MONTH; i++) {
    live(t);
    for (const w of t.state.walkers) {
      if (w.job !== 'boat' || w.left !== 1 || seen.has(w.id)) continue;
      seen.add(w.id);
      if (w.units) full++;
      else empty++;
    }
    if (has(landing, 'fish') > 40) landing.stock.fish = 0;
  }
  expect(empty + full).toBe(FISHING.trips);
  expect(empty).toBeGreaterThan(4);
  expect(landing.season!.given).toBe(90);
});

test('all landings of one fish ground bring at most 210', () => {
  const t = coast();
  const first = ready(t, 'landing', 6, BANK);
  const note = yieldAt(t, 'landing', 9, BANK)!;
  expect(note.units).toBe(70);
  expect(note.shares).toEqual([{ id: first.id, tiles: 6, loses: 0 }]);
  const second = ready(t, 'landing', 9, BANK);
  const third = ready(t, 'landing', 12, BANK);
  let units = 0;
  for (let month = 0; month < 10; month++) {
    for (let i = 0; i < MONTH; i++) live(t);
    for (const b of [first, second, third]) {
      units += has(b, 'fish');
      b.stock.fish = 0;
    }
  }
  expect(units).toBe(FISHING.ground);
  expect([first, second, third].map((b) => b.season!.given)).toEqual([140, 70, 0]);
  runTo(t, 6);
  expect(waiting(t, third)).toContain('Nearer boats');
});
function runTo(t: Town, month: number) {
  while (today(t).month !== month) live(t);
}

test('a forester fells one tree every two months, and 36 trees last for ever', () => {
  const t = coast();
  const hut = ready(t, 'forester', ...PLACES.forester);
  expect(yieldAt(t, 'forester', 4, 18)!.units).toBe(120);
  collect(t, hut, 12, 'wood');
  const years: number[] = [];
  for (let year = 0; year < 9; year++) years.push(sum(collect(t, hut, 12, 'wood')));
  for (const units of years) expect(units).toBeGreaterThanOrEqual(200);
  expect(sum(years)).toBeGreaterThanOrEqual(9 * 240 - 2 * TREES.wood);
  expect(Object.keys(t.state.freePlay!.felled).length).toBeLessThanOrEqual(36);
});

test('a forester leaves the oaks of the pigs, and says when the next tree is grown', () => {
  const t = coast();
  const huts = [ready(t, 'pigs', 10, 18), ready(t, 'pigs', 4, 18)];
  const oaks = huts.flatMap((b) => b.land!);
  const forester = ready(t, 'forester', ...PLACES.forester);
  // 20 trees are left for him: 133 units a year in the long run.
  const note = yieldAt(t, 'forester', 7, 18);
  expect(note!.shares.map(({ id }) => id)).toEqual(expect.arrayContaining(huts.map(({ id }) => id)));
  collect(t, forester, 44, 'wood');
  expect(oaks.every((tile) => !(tile in t.state.freePlay!.felled))).toBe(true);
  expect(Object.keys(t.state.freePlay!.felled).length).toBe(20);
  expect(waiting(t, forester)).toMatch(/next one is grown in \w+ \d+ BCE/);
  // A new pig hut there finds nothing now.
  expect(placeProblem(t, 'pigs', 13, 18)).toBe('oaks');
  expect(sum(collect(t, forester, 36, 'wood'))).toBeGreaterThan(0);
});

test('a pig hut in the wood of a forester takes trees from him, and the note says how much', () => {
  const t = coast();
  const forester = ready(t, 'forester', ...PLACES.forester);
  const note = yieldAt(t, 'pigs', ...PLACES.pigs)!;
  expect(note.units).toBe(100);
  expect(note.shares).toEqual([{ id: forester.id, tiles: 8, loses: 54 }]);
});

test('a weaver makes ten wool into ten cloth each month', () => {
  const t = coast();
  const weaver = ready(t, 'weaver', 24, 18);
  weaver.stock.wool = 40;
  const months = collect(t, weaver, 5, 'cloth');
  expect(months).toEqual([10, 10, 10, 10, 0]);
  expect(has(weaver, 'wool')).toBe(0);
  expect(waiting(t, weaver)).toContain('wool');
});

/** Everything at once, with goods that pile up on the own shelves. */
function busyCoast() {
  const t = coast(16);
  const made = {} as Record<keyof typeof PLACES, Bld>;
  for (const kind of Object.keys(PLACES) as (keyof typeof PLACES)[])
    made[kind] = put(t, kind, PLACES[kind][0], PLACES[kind][1]);
  put(t, 'store', 13, 17);
  put(t, 'granary', 23, 17);
  return { t, made };
}

test(
  'a saved town goes on exactly the same, whatever the moment',
  inOldTown(() => {
    const { t } = busyCoast();
    const copies: { copy: Town; from: number }[] = [];
    const jobs = new Set<string>();
    for (let i = 0; i < 14 * MONTH; i++) {
      live(t);
      for (const w of t.state.walkers) if (w.left !== undefined) jobs.add(`${w.job}${w.left}`);
      if (i % 1307 === 0) copies.push({ copy: copyOf(t), from: i });
    }
    expect([...jobs]).toEqual(expect.arrayContaining(['boat1', 'woodman1', 'woodman2', 'herder1']));
    for (const { copy, from } of copies) {
      for (let i = from + 1; i < 14 * MONTH; i++) live(copy);
      expect(text(copy) === text(t), `saved at ${from}`).toBe(true);
    }
  }),
);

test(
  'no unit is made or lost without account while the player builds and pulls down',
  inOldTown(() => {
    const { t, made } = busyCoast();
    const books = new Books(t);
    const goods: Good[] = ['beans', 'pork', 'fish', 'wool', 'wood', 'cloth'];
    const kinds = Object.keys(PLACES) as (keyof typeof PLACES)[];
    for (let round = 0; round < 60; round++) {
      for (const b of t.state.blds) if (b.kind === 'plot') feed(b);
      books.run(MONTH / 2 + ((round * 97) % 300));
      const kind = kinds[round % kinds.length];
      const [x, y] = PLACES[kind];
      const step = round % 4;
      if (step === 0) t.remove(at(x, y));
      if (step === 1) t.undo();
      if (step === 2) t.pave([at(12, 19 - (round % 5))]);
      if (step === 3 && !placeProblem(t, kind, x, y)) t.place(kind, x, y);
      for (const g of goods) {
        const { there, should } = books.check(g);
        expect(`${round} ${g} ${there}`).toBe(`${round} ${g} ${should}`);
      }
      for (const b of t.state.blds)
        for (const units of Object.values(b.stock)) expect(units).toBeGreaterThanOrEqual(0);
    }
    expect(Object.keys(made).every((kind) => t.state.flows[good(kind as 'pigs')])).toBe(true);
  }),
);

test('a building that comes back after a long time does not remember an old season', () => {
  const t = coast();
  const fold = ready(t, 'sheep', ...PLACES.sheep);
  collect(t, fold, 13, 'wool');
  t.remove(at(PLACES.sheep[0], PLACES.sheep[1]));
  for (let i = 0; i < 6 * MONTH; i++) live(t);
  t.undo();
  const back = t.state.blds.find((b) => b.kind === 'sheep')!;
  // October until May are 8 of 12 months.
  const wool = sum(collect(t, back, 8, 'wool'));
  expect(wool).toBeGreaterThan(70);
  expect(wool).toBeLessThan(90);
});

for (const map of FREE_MAPS)
  test(`${map.key}: the land gives a full year at some places and less at others`, () => {
    const t = new Town(map);
    t.state.money = 100000;
    // A street everywhere but on meadow, so that only the land decides.
    t.pave(
      Array.from(map.terrain, (kind, tile) => (kind === TERRAIN.meadow || tile % 5 ? -1 : tile)).filter(
        (tile) => tile >= 0,
      ),
    );
    for (const kind of ['pigs', 'sheep', 'landing', 'forester'] as const) {
      const units = new Set<number>();
      for (let y = 0; y < map.size - 1; y++)
        for (let x = 0; x < map.size - 1; x++)
          if (!placeProblem(t, kind, x, y)) units.add(yieldAt(t, kind, x, y)!.units);
      expect(Math.max(...units), kind).toBe(YIELDS[kind]!.units);
      expect(units.size, kind).toBeGreaterThan(2);
      expect(Math.min(...units), kind).toBeGreaterThanOrEqual(0);
    }
  });

// ---------- what Codex found: docs/review/11-codex-economy.md ----------
test('review 9: two folds cannot live from the same meadow in one year', () => {
  const t = coast();
  const [first, second] = [ready(t, 'sheep', 14, 18), ready(t, 'sheep', 22, 18)];
  // Streets over the meadow leave sixteen tiles, all of them nearer to the second fold.
  t.pave(
    all.filter((tile) => COAST.terrain[tile] === TERRAIN.meadow && (tile % SIZE < 20 || tile < at(0, 13))),
  );
  expect([first.land!.length, second.land!.length]).toEqual([0, 16]);
  while (t.state.tick < 14 * MONTH + 600) {
    live(t);
    // Somebody takes the wool away.
    if (has(second, 'wool') > 20) second.stock.wool = 0;
  }
  const before = second.season!.given;
  expect(before).toBeGreaterThan(60);
  t.remove(at(22, 18));
  expect(first.land!.length).toBe(16);
  while (today(t).month !== 6) live(t);
  // The first one had the meadow for some days, and not for a year.
  expect(first.season!.given).toBeLessThan(10);
});

test('review 10: a net holds 7 fish, and a ground gives 210 a year, whoever fishes there', () => {
  for (const pauseAfter of [5, 6]) {
    const t = coast();
    const [near, far] = [ready(t, 'landing', 6, BANK), ready(t, 'landing', 9, BANK)];
    let most = 0;
    let caught = 0;
    const seen = new Set<number>();
    for (let i = 0; i < 9 * MONTH; i++) {
      if (i === pauseAfter * MONTH) t.pause(near.id, true);
      live(t);
      for (const w of t.state.walkers) {
        if (w.job !== 'boat' || !w.units || seen.has(w.id)) continue;
        seen.add(w.id);
        most = Math.max(most, w.units);
        caught += w.units;
      }
      for (const b of [near, far]) if (has(b, 'fish') > 20) b.stock.fish = 0;
    }
    expect(most).toBe(FISHING.net);
    expect(caught).toBeLessThanOrEqual(FISHING.ground);
    expect(near.season!.given + far.season!.given).toBe(caught);
    // After the winter the ground is full again.
    while (today(t).month !== 3) live(t);
    live(t);
    live(t);
    expect(t.state.freePlay!.fished).toEqual({});
  }
});

test('review 13: a quay needs a way to the edge of the map, and a landing a way to the fish', () => {
  const places = FREE_MAPS.map((map) => {
    const t = new Town(map);
    t.state.money = 1e6;
    t.pave(Array.from(map.terrain.keys()).filter((tile) => xyOf(t, tile)[1] % 3 === 0));
    const found = { ok: 0, noExit: 0 };
    for (let tile = 0; tile < map.terrain.length; tile++) {
      const [x, y] = xyOf(t, tile);
      const problem = placeProblem(t, 'quay', x, y);
      // Since plan 38 a pool has its own words.
      if (problem === 'noExit' || problem === 'pool') found.noExit++;
      if (problem) continue;
      found.ok++;
      expect(wayToEdge(t, { id: 0, x, y })).not.toBeNull();
    }
    return found;
  });
  for (const { ok } of places) expect(ok).toBeGreaterThan(0);
  expect(places.some(({ noExit }) => noExit > 0)).toBe(true);
  expect(whyNot(coast(), 'landing', 40, BANK)).toContain('fish');
});

test('review 15: a landing without workers takes no fish from one that works', () => {
  const t = coast();
  const far = ready(t, 'landing', 9, BANK);
  const near = ready(t, 'landing', 6, BANK);
  expect(shareFish(t).get(far.id)!.units).toBe(70);
  near.staffed = false;
  expect(shareFish(t).get(far.id)!.units).toBe(140);
  // Its own panel still tells what it would bring.
  expect(landYear(t, near)).toContain('140 fish');
  near.staffed = true;
  t.pause(near.id, true);
  expect(shareFish(t).get(far.id)!.units).toBe(140);
});

test('review 16: the note names the granary that takes the good, and not one that refuses it', () => {
  const t = coast();
  const near = ready(t, 'granary', 24, 17);
  const far = ready(t, 'granary', 4, 17);
  const note = () => yieldAt(t, 'farm', 30, 17)!;
  expect(note()).toMatchObject({ units: 240, store: { id: near.id } });
  t.setOrder(near.id, 'grain', { kind: 'refuses', loads: 0 });
  expect(note().store!.id).toBe(far.id);
  expect(note().units).toBeLessThan(240);
  t.pause(far.id, true);
  expect(note().store?.id).not.toBe(far.id);
});

test('review 20: plots do not slow the land down', () => {
  const t = coast();
  ready(t, 'landing', ...PLACES.landing);
  ready(t, 'sheep', ...PLACES.sheep);
  stepLand(t, 1);
  let visits = 0;
  t.state.blds = new Proxy(t.state.blds, {
    get(list, key) {
      if (typeof key === 'string' && /^\d+$/.test(key)) visits++;
      return Reflect.get(list, key);
    },
  });
  for (let tick = 2; tick < MONTH; tick++) if (tick % 40 !== 4) stepLand(t, tick);
  expect(visits).toBe(0);
});

test('a street before the meadow costs a herd nothing, and one over it costs what was said', () => {
  const t = coast();
  const fold = ready(t, 'sheep', ...PLACES.sheep);
  const before = all.filter((tile) => xyOf(t, tile)[1] === 17 && tile % SIZE > 2 && tile % SIZE < 37);
  expect(losersOf(t, before, true)).toEqual([]);
  // A row of houses there would shut the sheep in.
  expect(losersOf(t, before).map(({ id }) => id)).toEqual([fold.id]);
  t.pave(before);
  expect(fold.land!.length).toBe(16);
  const over = all.filter((tile) => COAST.terrain[tile] === TERRAIN.meadow && xyOf(t, tile)[1] > 13);
  const said = losersOf(t, over, true)[0]?.loses ?? 0;
  t.pave(over);
  expect(120 - Math.floor((120 * fold.land!.length) / 16)).toBe(said);
});

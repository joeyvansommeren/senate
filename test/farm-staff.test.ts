// Who works where must be settled in one go: the same town always gives the same answer, whoever worked there a moment ago.
import { expect, test } from 'bun:test';
import { gunzipSync } from 'node:zlib';
import { BUILDINGS, FIRST_STAFF_ORDER, STAFF_GROUPS } from '../src/data/buildings';
import { FREE_MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { crossingLine, crossingsOf } from '../src/sim/crossingLine';
import { buildCrossing, closeCrossing } from '../src/sim/crossings';
import { digDitch } from '../src/sim/ditches';
import { fieldAt, fieldsOf, harvestOf, layFarm, previewFields, restOf, sowFields } from '../src/sim/fields';
import { doorsOf, gapTo, isJoined, neighbours, tileAt, tilesIn, xyOf } from '../src/sim/ground';
import { buildQuarry, facesNow, proposeQuarry, yardNear } from '../src/sim/quarryPlan';
import { loadTown, saveTown } from '../src/sim/save';
import { countWorkers, filledJobs, jobsOf, planStaff, shareWorkers, winterHelpers } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import type { Bld, Crossing, Kind, StaffGroup } from '../src/sim/types';
import { during } from './switches';

const rect = (t: Town, x: number, y: number, w: number, h: number) =>
  Array.from({ length: w * h }, (_, i) => tileAt(t, x + (i % w), y + Math.floor(i / w)));
function begin(map = RIVER_MOUTH) {
  const t = new Town({ ...map, terrain: map.terrain.slice() }, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.money = 100000;
  return t;
}
function ready(t: Town, kind: Kind, x: number, y: number) {
  const b = t.place(kind, x, y);
  if (b) b.site = 0;
  return b;
}
/** Homes with one floor each: three workers. */
function settle(t: Town, places: [x: number, y: number][], homes: number) {
  for (const [x, y] of places) {
    if (homes <= 0) return;
    const b = ready(t, 'plot', x, y);
    if (!b) continue;
    Object.assign(b, { live: true, floors: 1, pantry: { grain: 1000 } });
    homes--;
  }
}
/** Everybody's place, without the money. */
const crew = (t: Town) =>
  JSON.stringify([
    t.state.blds.filter((b) => b.staffed).map((b) => [b.id, b.helpers, b.work?.crew]),
    crossingsOf(t).map((c) => c.staffed),
    t.state.freePlay!.gardeners,
    t.state.freePlay!.pay.hands,
  ]);

/** The river mouth with a farmhouse on the bank, and its only field behind a ferry. */
function acrossTheRiver() {
  const t = begin();
  t.pave([...rect(t, 38, 28, 14, 1), ...rect(t, 51, 29, 1, 4), ...rect(t, 38, 33, 23, 1)]);
  t.pause(1, true);
  settle(
    t,
    [31, 34].flatMap((y) => [51, 53, 55, 57, 59].map((x): [number, number] => [x, y])),
    4,
  );
  ready(t, 'granary', 47, 25);
  t.rebuild(true);
  const ferry = buildCrossing(t, tileAt(t, 30, 21), tileAt(t, 34, 21), 'ferry')!;
  const farm = ready(t, 'farmhouse', 29, 22)!;
  return { t, ferry, farm, field: tileAt(t, 34, 20) };
}

test('a farmhouse does not work behind a ferry, so its people and the ferrymen never wait for each other', () => {
  const { t, ferry, farm, field } = acrossTheRiver();
  expect(countWorkers(t)).toBe(12);
  expect(ferry.staffed).toBe(true);
  expect(previewFields(t, 'wheat', [field]).tiles[0].lack).toBe('hands');
  // As in a town from before this rule.
  t.state.freePlay!.fields![field] = { crop: 'wheat', farm: farm.id, grown: 0, made: 0 };
  t.rebuild(true);
  expect(fieldAt(t, field)!.farm).toBe(0);
  for (let i = 0; i < 100; i++) t.step();
  expect(ferry.staffed).toBe(true);
});

test('a town that could not be opened because of this opens again, and goes on', async () => {
  // Written by the game of 28 December 2026.
  const file = Bun.file(new URL('./fixtures/farm-ferry-save.json.gz', import.meta.url));
  const text = gunzipSync(await file.arrayBuffer()).toString();
  const { town } = loadTown(text);
  expect(town).not.toBeNull();
  for (let i = 0; i < 2000; i++) town!.step();
  expect(loadTown(saveTown(town!)).town).not.toBeNull();
});

/** Arretium with a wheel, and beds that live from it. */
function atTheWheel(homes: number) {
  const t = begin(VALLEY);
  const at = (x: number, y: number) => tileAt(t, x, y);
  t.pave(gapTo(t, new Set(tilesIn(t, 21, 29, 3)))!);
  t.pave([...rect(t, 22, 27, 4, 1), ...rect(t, 25, 28, 1, 7), at(24, 34)]);
  t.pause(1, true);
  settle(
    t,
    [10, 12, 14, 16, 18].map((x): [number, number] => [x, 22]),
    homes,
  );
  const farm = ready(t, 'farmhouse', 21, 29)!;
  const wheel = ready(t, 'pump', 22, 34)!;
  t.rebuild(true);
  digDitch(t, [at(21, 34), at(20, 34), at(20, 33), at(20, 32)]);
  sowFields(t, 'vegetables', restOf(t, farm.id, 'vegetables'));
  return { t, farm, wheel };
}

test('beds beside a wheel: who grows them is paid, and nobody changes his work every some days', () => {
  const { t, farm, wheel } = atTheWheel(5);
  const granary = ready(t, 'granary', 13, 25)!;
  t.rebuild(true);
  expect(countWorkers(t)).toBe(15);
  while (today(t).month < 5) t.step();
  const beds = fieldsOf(t, farm.id);
  expect(beds.length).toBeGreaterThan(10);
  const seen = new Set<string>();
  const grown = () => beds.reduce((sum, tile) => sum + fieldAt(t, tile)!.made, 0);
  const before = grown();
  for (let i = 0; i < 800; i++) {
    t.step();
    seen.add([granary, farm, wheel].map((b) => Number(b.staffed)).join(''));
  }
  // Enough for the granary and the wheel, and then not for the house.
  expect([...seen]).toEqual(['101']);
  expect(grown()).toBe(before);
  // One home more, and all three work.
  t.state.blds.find((b) => b.kind === 'plot')!.floors = 2;
  t.rebuild(true);
  expect([granary, farm, wheel].map((b) => b.staffed)).toEqual([true, true, true]);
});

test('a house with dry fields goes before the wheel, and one with only beds of the wheel after it', () => {
  const { t, farm, wheel } = atTheWheel(4);
  while (today(t).month < 5) t.step();
  const staff = () => [farm.staffed, wheel.staffed];
  expect(staff()).toEqual([true, true]);
  // Ten people are enough for one of the two.
  const only = [farm.id, wheel.id];
  for (const b of t.state.blds) if (!only.includes(b.id) && b.kind !== 'plot') b.paused = true;
  const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.floors);
  homes[0].floors = 0;
  shareWorkers(t);
  expect([countWorkers(t), ...staff()]).toEqual([9, false, true]);
  homes[0].floors = 2 / 3;
  shareWorkers(t);
  expect([countWorkers(t), ...staff()]).toEqual([11, false, true]);
  expect(sowFields(t, 'wheat', restOf(t, farm.id, 'wheat').slice(0, 1))).toBe(true);
  shareWorkers(t);
  expect(staff()).toEqual([true, false]);
});

test('nobody helps with the harvest of a house that no street joins with the homes', () => {
  const t = begin();
  t.pave([...rect(t, 38, 28, 14, 1), ...rect(t, 51, 29, 1, 4), ...rect(t, 38, 33, 23, 1)]);
  t.pause(1, true);
  settle(
    t,
    [31, 34].flatMap((y) => [51, 53, 55, 57, 59].map((x): [number, number] => [x, y])),
    9,
  );
  ready(t, 'granary', 47, 25);
  ready(t, 'granary', 46, 29);
  const farm = ready(t, 'farmhouse', 40, 25)!;
  t.rebuild(true);
  sowFields(t, 'wheat', restOf(t, farm.id, 'wheat'));
  while (today(t).month < 5) t.step();
  const lacks = () => harvestOf(t, farm.id)[0].lacks;
  expect(lacks()).not.toBe('street');
  // The street between the homes and the farm goes.
  t.remove(tileAt(t, 50, 28));
  expect(lacks()).toBe('street');
  const hands = () => t.state.walkers.some((w) => w.job === 'hand' && w.place === farm.id);
  let most = 0;
  let came = false;
  const until = (month: number, days: number) => {
    while (today(t).month !== month || today(t).part < days / 30) {
      t.step();
      most = Math.max(most, farm.helpers ?? 0);
      came ||= hands();
    }
  };
  until(6, 10);
  expect([farm.staffed, most, came]).toEqual([true, 0, false]);
  t.pave([tileAt(t, 50, 28)]);
  until(6, 25);
  expect(most).toBeGreaterThan(5);
  expect(came).toBe(true);
}, 20000);

// ---------- any town ----------
const KINDS: Kind[] = [
  ...([
    'farmhouse',
    'farmhouse',
    'pump',
    'granary',
    'store',
    'claypit',
    'kiln',
    'forester',
    'quarry',
  ] as const),
  ...(['food', 'goods', 'watch', 'landing', 'weaver', 'sheep'] as const),
];
/** A quarry on open land, with its own rock. */
function quarryNear(t: Town, x: number, y: number) {
  const { size, terrain } = t.map;
  if (x < 1 || y < 1 || x > size - 5 || y > size - 5) return;
  const middle = tileAt(t, x + 1, y + 1);
  if (
    !(terrain[middle] === TERRAIN.grass || terrain[middle] === TERRAIN.meadow) ||
    t.state.roads[middle] ||
    t.buildingAt[middle]
  )
    return;
  const before = terrain[middle];
  terrain[middle] = TERRAIN.rock;
  if (!ready(t, 'quarry', x, y)) terrain[middle] = before;
}
const orders = (list: StaffGroup[]): StaffGroup[][] =>
  list.length < 2
    ? [list]
    : list.flatMap((one) => orders(list.filter((o) => o !== one)).map((rest) => [one, ...rest]));

test('any town with few hands, in all orders of the groups: one plan, whoever worked before, and it ends at once', () => {
  let seed = 20261228;
  const roll = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * n);
  };
  const seen = { ferries: 0, behind: 0, quarries: 0, beds: 0, plans: 0 };
  const all = orders(FIRST_STAFF_ORDER);
  for (let town = 0; town < 36; town++) {
    // Every third one has a wheel and beds.
    const hasWheel = town % 3 === 1;
    // Both kinds of quarry: the rock of the older one can lie behind a ferry, and a town keeps the rule of its first day.
    const t = during({ pit: town % 2 === 1 }, () =>
      hasWheel ? atTheWheel(3).t : begin(FREE_MAPS[town % FREE_MAPS.length]),
    );
    if (hasWheel) seen.beds++;
    const { size } = t.map;
    // Everything lies round some ferries: there the ways depend on who works.
    const lines: [number, number][] = [];
    for (
      let from = roll(size * size), i = 0;
      i < size * size && lines.length < 2;
      i++, from = (from + 7) % (size * size)
    )
      for (const step of [1, size])
        for (let width = 3; width <= 6 && lines.length < 2; width++)
          if (crossingLine(t.map, from, from + step * (width + 1), 'ferry'))
            lines.push([from, from + step * (width + 1)]);
    const ferries: Crossing[] = [];
    for (const [from, to] of lines) {
      const c = buildCrossing(t, from, to, 'ferry');
      if (c) ferries.push(c);
    }
    for (const { from, to } of ferries)
      for (const end of [from, to]) {
        for (const next of neighbours(t, end)) t.pave([next]);
        const [x, y] = [end % size, Math.floor(end / size)];
        const join = gapTo(t, new Set(tilesIn(t, x, y, 1)));
        if (join && roll(3)) t.pave(join);
        for (let i = 0; i < 30; i++) quarryNear(t, x - 6 + roll(12), y - 6 + roll(12));
        for (let i = 0; i < 9; i++) {
          const [a, b] = [x - 6 + roll(12), y - 6 + roll(12)];
          const kind = KINDS[roll(KINDS.length)];
          ready(t, kind, a, b);
        }
      }
    t.rebuild(true);
    for (const b of t.state.blds.filter(({ kind }) => kind === 'farmhouse')) {
      const near = tilesIn(t, Math.max(0, b.x - 4), Math.max(0, b.y - 4), 11);
      for (const tile of near)
        if (!roll(6) && previewFields(t, 'wheat', [tile]).cost) sowFields(t, 'wheat', [tile]);
      const beds = restOf(t, b.id, 'vegetables');
      if (beds.length) sowFields(t, 'vegetables', beds);
      seen.beds += beds.length;
    }
    seen.ferries += ferries.length;
    if (ferries.length && !roll(4)) closeCrossing(t, ferries[0], true);
    const home =
      t.state.blds.find(({ kind }) => kind === 'plot') ?? ready(t, 'plot', t.map.start[0] % size, 3);
    const quarries = t.state.blds.filter(({ kind }) => kind === 'quarry');
    seen.quarries += quarries.length;
    for (const order of all) {
      t.state.freePlay!.staffOrder = order;
      t.state.tick = roll(12) * 960 + 5;
      if (home) Object.assign(home, { live: true, site: 0, floors: 1 + roll(9) });
      // Whoever worked here before.
      for (const b of t.state.blds) if (!b.site && b.kind !== 'plot') b.staffed = !roll(2);
      for (const c of ferries) c.staffed = !roll(2);
      t.rebuild(true);
      const first = crew(t);
      const plan = planStaff(t);
      seen.plans++;
      for (let i = 0; i < 2; i++) {
        shareWorkers(t);
        expect(crew(t), `town ${town}, ${order}`).toBe(first);
      }
      for (const b of t.state.blds) if (!b.site && b.kind !== 'plot') b.staffed = !b.staffed;
      for (const c of ferries) c.staffed = !c.staffed;
      t.rebuild(true);
      expect(crew(t), `town ${town}, ${order}, the other way round`).toBe(first);
      expect([...planStaff(t).staffed]).toEqual([...plan.staffed]);
      expect(filledJobs(t)).toBeLessThanOrEqual(countWorkers(t));
      // Who is paid can do his work.
      for (const b of quarries)
        if (b.staffed && jobsOf(t, b)) expect(isJoined(t, [t.map.gate], doorsOf(t, b), true)).toBe(true);
      if (quarries.some((b) => !isJoined(t, [t.map.gate], doorsOf(t, b), true))) seen.behind++;
    }
  }
  for (const [what, n] of Object.entries(seen)) expect(n, what).toBeGreaterThan(5);
  expect(Object.keys(STAFF_GROUPS).sort()).toEqual([...FIRST_STAFF_ORDER].sort());
}, 60000);

test('a quarry promises only the winter helpers that come: a farmhouse with beans keeps its people', () => {
  for (const map of FREE_MAPS) {
    const t = begin(map);
    for (const b of t.state.blds) if (b.kind === 'family') b.paused = true;
    t.state.tick = ((12 - today(t).month) % 12) * MONTH;
    const plan = facesNow(t)
      .map((face) => yardNear(t, face))
      .map((yard) => yard && proposeQuarry(t, yard.x, yard.y))
      .find((one) => one && !one.problem)!;
    const quarry = buildQuarry(t, plan)!;
    const streets = t.state.roads.flatMap((level, tile) => (level ? [xyOf(t, tile)] : []));
    const side = BUILDINGS.farmhouse.size;
    const places = streets.flatMap(([x, y]) => [
      [x + 1, y],
      [x, y + 1],
      [x - side, y],
      [x, y - side],
    ]);
    let house: Bld | null = null;
    for (const [x, y] of places) house ??= layFarm(t, x, y, 'beans');
    if (!house) throw new Error(`No farmhouse on ${map.key}`);
    settle(
      t,
      streets.flatMap(([x, y]): [number, number][] => [
        [x + 1, y],
        [x, y + 1],
      ]),
      4,
    );
    for (const b of t.state.blds) b.site = 0;
    t.rebuild(true);
    const now = planStaff(t);
    expect([map.key, countWorkers(t), jobsOf(t, house), jobsOf(t, quarry)]).toEqual([map.key, 12, 4, 4]);
    expect([winterHelpers(t), now.hands.get(quarry.id)]).toEqual([4, 4]);
  }
});

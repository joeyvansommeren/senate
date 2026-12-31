// What Codex found in the vines and the olive trees the second time. Each of these was wrong once.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { canBurn } from '../src/data/fire';
import { FREE_MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { GROVE, PLANTS } from '../src/data/vines';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { crossingsOf } from '../src/sim/crossingLine';
import { buildCrossing } from '../src/sim/crossings';
import { buildTrough, digDitch, previewDitch } from '../src/sim/ditches';
import { hasCartRoadNow } from '../src/sim/ferryRoads';
import { stockOf } from '../src/sim/goods';
import {
  canPave,
  doorsOf,
  gapTo,
  groundFor,
  neighbours,
  placeProblem,
  tileAt,
  tilesIn,
} from '../src/sim/ground';
import {
  clearGrove,
  groveAt,
  isHill,
  layPress,
  plantGrove,
  plantsOf,
  pressHands,
  previewPress,
  waitOfPress,
} from '../src/sim/groves';
import { burnDown } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { Bld, Kind, MapDef } from '../src/sim/types';
import { TownLaw } from './law';
import { LAWS } from './laws';
import { buildPress, type PressKind } from './players/vines';
import { playWith } from './switches';

playWith({ water: true, fields: true, vines: true });
const KINDS = ['winePress', 'olivePress'] as const;

function begin(map: MapDef = VALLEY) {
  const t = new Town(map, 'freePlay');
  t.state.money = 100000;
  t.state.freePlay!.card = -1;
  t.pause(1, true);
  return t;
}
/** Its people are always there when it wants them. */
function live(t: Town, ticks: number, each?: () => void) {
  for (let i = 0; i < ticks; i++) {
    for (const b of t.state.blds) if (b.press || b.kind.endsWith('Press')) b.staffed = pressHands(t, b) > 0;
    t.step();
    t.news.length = 0;
    each?.();
  }
}
function until(t: Town, month: number, each?: () => void) {
  while (today(t).month !== month) live(t, 1, each);
}
const goodOf = (kind: PressKind) => PLANTS[kind === 'winePress' ? 'vine' : 'olive'].good;

test('1. a ruin may lie wherever its building was allowed to stand, for every kind that can burn', () => {
  let tried = 0;
  for (const map of FREE_MAPS)
    for (const kind of (Object.keys(BUILDINGS) as Kind[]).filter(canBurn)) {
      for (const soil of new Set(groundFor(kind))) {
        const t = begin(map);
        const { size } = BUILDINGS[kind];
        const at = [...map.terrain.keys()].find((tile) => {
          const [x, y] = [tile % map.size, Math.floor(tile / map.size)];
          if (map.terrain[tile] !== soil || x + size > map.size || y + size > map.size) return false;
          const why = placeProblem(t, kind, x, y);
          return !why || (why === 'street' && !!gapTo(t, new Set(tilesIn(t, x, y, size))));
        });
        if (at === undefined) continue;
        const [x, y] = [at % map.size, Math.floor(at / map.size)];
        const gap = gapTo(t, new Set(tilesIn(t, x, y, size)));
        if (gap?.length) t.pave(gap);
        const b = t.place(kind, x, y);
        if (!b) continue;
        b.site = 0;
        t.rebuild();
        burnDown(t, b);
        expect(loadTown(saveTown(t)).town, `${map.key} ${kind} on ${soil}`).toBeTruthy();
        tried++;
      }
    }
  expect(tried).toBeGreaterThan(40);
  for (const kind of KINDS) expect(groundFor(kind)).toContain(TERRAIN.farmland);
}, 60000);

test('2. two Undos later nobody picks the same olives again', () => {
  for (const map of FREE_MAPS) {
    const t = begin(map);
    const b = Object.assign(buildPress(t, 'olivePress')!, { site: 0 });
    for (const one of Object.values(t.state.freePlay!.groves!)) one.since -= 36;
    t.rebuild();
    until(t, 10);
    const watch = new TownLaw(t, LAWS);
    const road = [...t.state.roads.keys()].find(
      (tile) =>
        !t.state.roads[tile] && canPave(t, tile) && neighbours(t, tile).some((next) => t.state.roads[next]),
    )!;
    expect(t.pave([road])).toBe(true);
    const isLawful = () => expect(watch.check()).toEqual([]);
    isLawful();
    until(t, 11, isLawful);
    const picked = () =>
      plantsOf(t, b.id).filter((tile) => groveAt(t, tile)!.picked === t.month() - (today(t).month - 11));
    while (picked().length < 7) live(t, 1, isLawful);
    const before = picked().length;
    clearGrove(t, plantsOf(t, b.id));
    isLawful();
    until(t, 12, isLawful);
    for (let i = 0; i < 2; i++) {
      expect(t.undo()).toBe(true);
      isLawful();
    }
    expect(picked().length).toBe(before);
    until(t, 2, isLawful);
  }
}, 60000);

test('3. five people in the press leave nobody for the ferry, so the press waits', () => {
  const t = begin(RIVER_MOUTH);
  const at = (x: number, y: number) => tileAt(t, x, y);
  const row = (x: number, y: number, n: number) => Array.from({ length: n }, (_, i) => at(x + i, y));
  const column = (x: number, y: number, n: number) => Array.from({ length: n }, (_, i) => at(x, y + i));
  t.pave([...row(38, 28, 14), ...column(51, 29, 4), ...row(38, 33, 23)]);
  for (let x = 51, homes = 0; x < 61 && homes < 2; x += 2) {
    const home = t.place('plot', x, 31);
    if (!home) continue;
    Object.assign(home, { live: true, floors: 1, site: 0, pantry: { grain: 9999 } });
    homes++;
  }
  t.rebuild(true);
  buildCrossing(t, at(30, 21), at(34, 21), 'ferry');
  const b = layPress(t, 'winePress', 29, 22)!;
  expect(b).toBeTruthy();
  b.site = 0;
  for (const one of Object.values(t.state.freePlay!.groves!)) one.since -= 24;
  t.setStaffOrder(['workshops', 'works', 'stores', 'services', 'food']);
  const watch = new TownLaw(t, LAWS);
  let alone = 0;
  for (let i = 0; i < 12 * MONTH; i++) {
    t.step();
    t.news.length = 0;
    expect(watch.check()).toEqual([]);
    if (b.staffed && !hasCartRoadNow(t, b)) alone++;
  }
  expect(crossingsOf(t).length + doorsOf(t, b).length).toBeGreaterThan(1);
  // The plan of the staff is made some times a month, and nobody waits longer than that at the wrong bank.
  expect(alone).toBeLessThan(MONTH);
}, 30000);

test('4. the card of a press promises the harvest that its people can still bring in', () => {
  for (const kind of KINDS)
    for (const month of kind === 'winePress' ? [8, 9, 10, 11] : [10, 11, 12, 1, 2]) {
      const t = begin();
      const old = Object.assign(buildPress(t, kind)!, { site: 0 });
      for (const one of Object.values(t.state.freePlay!.groves!)) one.since -= 60;
      t.rebuild();
      live(t, 6 * MONTH);
      until(t, month);
      live(t, 700);
      t.remove(tileAt(t, old.x, old.y));
      const plan = previewPress(t, kind, old.x, old.y);
      const { months } = waitOfPress(t, kind, plan.cost, plan.harvest);
      const good = goodOf(kind);
      for (const b of t.state.blds) b.stock[good] = 0;
      expect(layPress(t, kind, old.x, old.y)).toBeTruthy();
      const from = t.month();
      const watched = () => stockOf(t, good) > 0;
      while (!watched() && t.month() - from < 30) live(t, 1);
      const came = t.month() - from;
      expect(
        Math.abs(came - months),
        `${kind} laid in ${month}: ${months} promised, ${came} came`,
      ).toBeLessThan(2);
    }
}, 90000);

test('5. a press comes with the plants of its card, or it does not come at all', () => {
  for (const kind of KINDS) {
    const t = begin();
    const [x, y] = (({ x, y }: Bld) => [x, y] as const)(buildPress(t, kind)!);
    t.undo();
    const { cost, plants } = previewPress(t, kind, x, y);
    t.state.money = t.creditLimit + cost - 1;
    const before = [t.state.money, t.state.blds.length];
    expect(layPress(t, kind, x, y)).toBeNull();
    expect([t.state.money, t.state.blds.length]).toEqual(before);
    t.state.money++;
    const b = layPress(t, kind, x, y)!;
    expect(plantsOf(t, b.id)).toHaveLength(plants.length);
    expect(t.state.money).toBe(t.creditLimit);
  }
});

test('6. a ditch names the trees that bear less on its wet land, and a trough the one that it takes', () => {
  const t = begin();
  const join = (x: number, y: number, size: number) =>
    t.pave(gapTo(t, new Set(tilesIn(t, x, y, size))) ?? []);
  join(21, 29, 3);
  const at = (x: number, y: number) => tileAt(t, x, y);
  t.pave([
    ...[22, 23, 24, 25].map((x) => at(x, 27)),
    ...[28, 29, 30, 31, 32, 33, 34].map((y) => at(25, y)),
    at(24, 34),
  ]);
  const b = layPress(t, 'olivePress', 21, 29)!;
  b.site = 0;
  Object.assign(t.place('pump', 22, 34)!, { site: 0 });
  const line = [tileAt(t, 21, 34), tileAt(t, 20, 34), tileAt(t, 20, 33), tileAt(t, 20, 32)];
  const plan = previewDitch(t, line);
  expect(plan.why).toBe('');
  const onHill = plantsOf(t, b.id).filter((tile) => isHill(t, tile));
  expect(plan.drowned.sort()).toEqual(
    onHill.filter((tile) => plan.wet.includes(tile) && !line.includes(tile)).sort(),
  );
  expect(plan.drowned.length + plan.crops.under.length).toBeGreaterThan(0);
  const before = Object.keys(t.state.freePlay!.groves!).length;
  expect(digDitch(t, line)).toBe(true);
  expect(before - Object.keys(t.state.freePlay!.groves!).length).toBe(plan.crops.under.length);
  // A trough beside the ditch, on a tile with a tree.
  const tree = line.flatMap((tile) => neighbours(t, tile)).find((tile) => groveAt(t, tile));
  if (tree === undefined) return;
  const has = Object.keys(t.state.freePlay!.groves!).length;
  if (buildTrough(t, tree)) expect(Object.keys(t.state.freePlay!.groves!).length).toBe(has - 1);
});

test('a plant that is laid again after Undo is a new one, and it costs again', () => {
  const t = begin();
  const b = Object.assign(buildPress(t, 'winePress')!, { site: 0 });
  const tiles = plantsOf(t, b.id);
  live(t, 5 * MONTH);
  clearGrove(t, tiles);
  const { money } = t.state;
  expect(plantGrove(t, 'vine', tiles)).toBe(true);
  expect(money - t.state.money).toBe(GROVE.most * PLANTS.vine.coins);
  t.undo();
  t.undo();
  expect(plantsOf(t, b.id)).toHaveLength(GROVE.most);
  expect(groveAt(t, tiles[0])!.since).toBe(0);
});

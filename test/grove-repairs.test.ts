// What Codex found in the vines and the olive trees on 28 December 2026. Each of these was wrong once.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { GOOD_DEFS, LOAD, SMALLEST_TRIP } from '../src/data/goods';
import { FREE_MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { GROVE } from '../src/data/vines';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { buildCrossing } from '../src/sim/crossings';
import { cropsLost } from '../src/sim/ditchCrops';
import { fieldAt, fieldsOf, restOf, sowFields } from '../src/sim/fields';
import { flow, stockOf } from '../src/sim/goods';
import { doorsOf, gapTo, placeProblem, tileAt, tilesIn, xyOf } from '../src/sim/ground';
import {
  ageOf,
  clearGrove,
  groveAt,
  layPress,
  plantGrove,
  plantsOf,
  pressHands,
  previewGrove,
  previewPress,
} from '../src/sim/groves';
import { yearAhead } from '../src/sim/outlook';
import { sendRound } from '../src/sim/people';
import { lostWith } from '../src/sim/places';
import { burnDown } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { countWorkers } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import type { Bld, Kind, MapDef } from '../src/sim/types';
import { compareFuture } from './law';
import { buildPress, type PressKind, sellJars } from './players/vines';
import { OLD_MONEY, playWith, setRules } from './switches';

playWith({ water: true, fields: true, vines: true });
const GOOD_OF = { winePress: 'wine', olivePress: 'oil' } as const;
const KINDS = ['winePress', 'olivePress'] as const;

function begin(map: MapDef = VALLEY) {
  const t = new Town(map, 'freePlay');
  t.state.money = 100000;
  t.state.freePlay!.card = -1;
  t.pause(1, true);
  return t;
}
/** The nearest free place to the gate, joined to it. */
function near(t: Town, kind: Kind, isGood: (x: number, y: number) => boolean = () => true): Bld {
  const [gx, gy] = xyOf(t, t.map.gate);
  for (let r = 1; r < t.map.size; r++)
    for (let y = Math.max(0, gy - r); y <= Math.min(t.map.size - 1, gy + r); y++)
      for (let x = Math.max(0, gx - r); x <= Math.min(t.map.size - 1, gx + r); x++) {
        if (Math.max(Math.abs(x - gx), Math.abs(y - gy)) !== r || !isGood(x, y)) continue;
        const why = placeProblem(t, kind, x, y);
        if (why && why !== 'street') continue;
        const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)));
        if (!gap || (gap.length && !t.pave(gap))) continue;
        const b = t.place(kind, x, y);
        if (b) return Object.assign(b, { site: 0 });
      }
  throw new Error(`no place for ${kind}`);
}
/** Four homes with twelve workers who never go hungry. */
function people(t: Town, homes = 4) {
  for (let i = 0; i < homes; i++)
    Object.assign(near(t, 'plot'), { live: true, floors: 1, pantry: { grain: 9999 } });
  t.rebuild(true);
}
function pressTown(kind: PressKind, map: MapDef = VALLEY, homes = 4) {
  const t = begin(map);
  people(t, homes);
  const b = Object.assign(buildPress(t, kind)!, { site: 0 });
  t.rebuild();
  return { t, b, tile: tileAt(t, b.x, b.y) };
}
const go = (t: Town, ticks: number) => {
  for (let i = 0; i < ticks; i++) t.step();
  t.news.length = 0;
};
const until = (t: Town, month: number) => {
  do go(t, MONTH - (t.state.tick % MONTH));
  while (today(t).month !== month);
};
const isOpen = (t: Town) => (loadTown(saveTown(t)).town ? 'open' : 'damaged');

test('1. a press that burns leaves its plants alone, and the town opens', () => {
  for (const map of FREE_MAPS) {
    const { t, b } = pressTown('winePress', map);
    const plants = plantsOf(t, b.id);
    burnDown(t, b);
    expect(plants.every((tile) => groveAt(t, tile)!.press === 0)).toBe(true);
    expect(isOpen(t), map.key).toBe('open');
    // The same as after a rebuild.
    const before = JSON.stringify(t.state.freePlay!.groves);
    t.rebuild();
    expect(JSON.stringify(t.state.freePlay!.groves)).toBe(before);
  }
}, 30000);

test('2. a town that was opened again brings in the same harvest, tick by tick', () => {
  for (const kind of KINDS) {
    const { t, b } = pressTown(kind);
    go(t, (kind === 'winePress' ? 17 : 31) * MONTH + 700);
    const { town } = loadTown(saveTown(t));
    expect(plantsOf(town!, b.id)).toEqual(plantsOf(t, b.id));
    expect(compareFuture(t, 4 * MONTH)?.wrong).toBeUndefined();
    expect(flow(t, GOOD_OF[kind]).made + (b.press!.jars ?? 0)).toBeGreaterThan(30);
  }
}, 30000);

test('3. nobody tends a plant behind a ferry, and the ferry and the harvest never wait for each other', () => {
  const t = begin(RIVER_MOUTH);
  const row = (x: number, y: number, w: number, h: number) =>
    Array.from({ length: w * h }, (_, i) => tileAt(t, x + (i % w), y + Math.floor(i / w)));
  t.pave([...row(38, 28, 14, 1), ...row(51, 29, 1, 4), ...row(38, 33, 23, 1)]);
  let homes = 0;
  for (const x of [51, 53, 55, 57, 59]) {
    const home = homes < 2 && t.place('plot', x, 31);
    if (!home) continue;
    Object.assign(home, { live: true, floors: 1, site: 0, pantry: { grain: 9999 } });
    homes++;
  }
  t.rebuild(true);
  buildCrossing(t, tileAt(t, 30, 21), tileAt(t, 34, 21), 'ferry');
  const b = Object.assign(t.place('winePress', 29, 22)!, { site: 0 });
  t.setStaffOrder(['workshops', 'works', 'stores', 'services', 'food']);
  const vine = tileAt(t, 34, 20);
  expect(countWorkers(t)).toBe(6);
  expect(previewGrove(t, 'vine', [vine]).tiles[0].lack).toBe('hands');
  t.state.freePlay!.groves = { [vine]: { plant: 'vine', press: b.id, since: 0 } };
  t.rebuild(true);
  expect(groveAt(t, vine)!.press).toBe(0);
  go(t, 19 * MONTH);
  expect(isOpen(t)).toBe('open');
}, 30000);

test('4. Undo gives a plant back as old as it was, and not a day older', () => {
  for (const map of FREE_MAPS) {
    const { t, b } = pressTown('olivePress', map);
    go(t, 3 * MONTH);
    const plants = plantsOf(t, b.id);
    const ages = plants.map((tile) => ageOf(t, tile));
    clearGrove(t, plants);
    go(t, 32 * MONTH);
    t.undo();
    expect(plants.map((tile) => ageOf(t, tile))).toEqual(ages);
    go(t, 3 * MONTH);
    expect(stockOf(t, 'oil')).toBe(0);
    expect(isOpen(t)).toBe('open');
  }
  // Plants that never went away go on growing, and what was picked stays picked.
  const { t, b } = pressTown('winePress');
  go(t, 17 * MONTH);
  const [cut, ...rest] = plantsOf(t, b.id);
  clearGrove(t, [cut]);
  go(t, 3 * MONTH);
  const before = rest.map((tile) => ({ ...groveAt(t, tile)! }));
  expect(before.every(({ picked }) => picked !== undefined)).toBe(true);
  t.undo();
  expect(rest.map((tile) => ({ ...groveAt(t, tile)! }))).toEqual(before);
  expect(ageOf(t, cut)).toBe(17);
}, 30000);

test('4. a press that comes back has no care from another year and no jars that wait for ever', () => {
  const { t, b, tile } = pressTown('winePress');
  const { id } = b;
  until(t, 7);
  expect(b.press!.tended).toBeGreaterThan(3);
  t.remove(tile);
  go(t, 6 * MONTH);
  t.undo();
  expect(t.bld(id)!.press!.tended).toBe(0);
  // The jars of last autumn were closed when it went. When it comes back in May they are open.
  go(t, 14 * MONTH);
  while (today(t).month !== 2) go(t, 40);
  const { jars } = t.bld(id)!.press!;
  const open = t.bld(id)!.stock.wine ?? 0;
  expect(jars).toBeGreaterThan(0);
  t.remove(tile);
  until(t, 5);
  const { made } = flow(t, 'wine');
  t.undo();
  expect(t.bld(id)!.press!.jars).toBe(0);
  expect(t.bld(id)!.stock.wine).toBe(open + jars);
  expect(flow(t, 'wine').made - made).toBe(jars);
  expect(isOpen(t)).toBe('open');
}, 30000);

test('5. a press never plants itself over a crop, and the brush says what goes', () => {
  let tries = 0;
  for (const map of FREE_MAPS) {
    const t = begin(map);
    people(t, 6);
    const farm = near(t, 'farmhouse');
    sowFields(t, 'wheat', restOf(t, farm.id, 'wheat'));
    const wheat = fieldsOf(t, farm.id).length;
    expect(wheat).toBeGreaterThan(10);
    for (let y = farm.y - 6; y <= farm.y + 6; y++)
      for (let x = farm.x - 6; x <= farm.x + 6; x++) {
        if (placeProblem(t, 'winePress', x, y)) continue;
        tries++;
        const under = tilesIn(t, x, y, BUILDINGS.winePress.size).filter((tile) => fieldAt(t, tile)).length;
        expect(previewPress(t, 'winePress', x, y).plants.some((tile) => fieldAt(t, tile))).toBe(false);
        expect(layPress(t, 'winePress', x, y)).not.toBeNull();
        expect(fieldsOf(t, farm.id).length).toBe(wheat - under);
        t.undo();
      }
  }
  expect(tries).toBeGreaterThan(2);
  const { t: other, b } = pressTown('winePress');
  const [tile] = plantsOf(other, b.id);
  clearGrove(other, [tile]);
  other.state.freePlay!.fields![tile] = { crop: 'wheat', farm: 0, grown: 0, made: 0 };
  other.rebuild();
  expect(previewGrove(other, 'vine', [tile]).crops).toEqual([['wheat', 1]]);
}, 30000);

test('6. a press that comes in the place of another one takes the old plants, and its card says so', () => {
  const { t, b, tile } = pressTown('winePress');
  go(t, 24 * MONTH + 100);
  expect(today(t).month).toBe(3);
  const { jars } = b.press!;
  expect(jars).toBe(2 * LOAD);
  // Closed jars go with the house, and whoever removes it reads it first.
  expect(lostWith(t, b)).toEqual([['wine', jars]]);
  t.remove(tile);
  const plan = previewPress(t, 'winePress', b.x, b.y);
  expect(plan.cost).toBe(BUILDINGS.winePress.cost);
  expect(plan.old).toBe(GROVE.most);
  expect(plan.plants).toHaveLength(0);
  // September of this year, and not of the next one.
  expect(plan.harvest.first).toBe(6);
  const before = t.state.money;
  const next = layPress(t, 'winePress', b.x, b.y)!;
  expect(before - t.state.money).toBe(plan.cost);
  go(t, 8 * MONTH);
  // The new house is ready some days later, so a little care is missing. The card knows it to the last jar.
  expect(next.press!.jars).toBe(plan.harvest.units);
  expect(next.press!.jars).toBeGreaterThan(70);
  // Olive trees are no use to it.
  t.remove(tile);
  const olives = previewPress(t, 'olivePress', b.x, b.y);
  expect(olives.old).toBe(0);
}, 30000);

test('7. nobody is paid at a press without a street, and nothing is made there', () => {
  for (const kind of KINDS) {
    const { t, b } = pressTown(kind);
    go(t, (kind === 'winePress' ? 18 : 32) * MONTH + 3);
    expect(pressHands(t, b)).toBe(BUILDINGS[kind].jobs);
    for (const door of [...doorsOf(t, b)]) t.remove(door);
    expect(pressHands(t, b)).toBe(0);
    go(t, 3 * MONTH);
    expect(b.staffed && pressHands(t, b) > 0).toBe(false);
    expect(flow(t, GOOD_OF[kind]).made + b.press!.jars).toBe(0);
    // A street that ends somewhere is none either.
    t.undo();
  }
}, 30000);

test('8. a shop with only wine, or with only oil, sends its hawker', () => {
  for (const [kind, good] of [
    ['food', 'wine'],
    ['goods', 'oil'],
  ] as const) {
    const t = begin();
    people(t);
    const shop = near(t, kind);
    t.rebuild(true);
    expect(shop.beats.length).toBeGreaterThan(0);
    shop.stock = { [good]: 20 };
    sendRound(t, shop, 0);
    const [hawker] = t.state.walkers.filter((w) => w.job === 'round' && w.bld === shop.id);
    expect(hawker?.carry, kind).toBe(good);
  }
}, 30000);

test('9. the look ahead knows the jars that will be opened and pressed, and the coins for them', () => {
  // A cart that comes a month later may name another price. This one counts the jars.
  const back = setRules(OLD_MONEY);
  for (const map of FREE_MAPS)
    for (const kind of KINDS) {
      const { t, b } = pressTown(kind, map, 6);
      const good = GOOD_OF[kind];
      near(t, 'store', (x, y) => Math.hypot(x - b.x, y - b.y) < 12);
      t.rebuild(true);
      sellJars(t);
      go(t, (kind === 'winePress' ? 24 : 31) * MONTH + 101);
      const plain = yearAhead(t);
      const trips = plain.trips.filter((trip) => trip.good === good);
      const sold = t.state.coins?.sold?.reduce((sum, coins) => sum + coins, 0) ?? 0;
      let earned = -sold;
      let last = t.state.coins?.sold?.at(-1) ?? 0;
      earned = 0;
      for (let i = 0; i < 12 * MONTH; i++) {
        go(t, 1);
        const now = t.state.coins?.sold?.at(-1) ?? 0;
        earned += Math.max(0, now - (now < last ? 0 : last));
        last = now;
      }
      expect(earned, kind).toBeGreaterThan(50);
      const promised = trips.reduce((sum, { units }) => sum + units, 0);
      expect(promised, kind).toBeGreaterThan(0);
      // It never promises more than what comes. What is left over is less than a cart that is worth the way.
      const smallest = (SMALLEST_TRIP * GOOD_DEFS[good].sells!) / LOAD;
      const says = `${map.key} ${kind}: ${plain.coins} and ${earned}`;
      expect(plain.coins, says).toBeLessThanOrEqual(earned + 0.01);
      expect(earned - plain.coins, says).toBeLessThanOrEqual(smallest);
    }
  back();
}, 120000);

test('a ditch through the vines counts them as lost, and digs', () => {
  const { t, b } = pressTown('winePress', RIVER_MOUTH);
  const [vine] = plantsOf(t, b.id);
  expect(cropsLost(t, [vine]).under).toEqual([vine]);
  expect(cropsLost(t, [vine]).units.size).toBe(0);
});

test('a ditch that cuts plants off from their press names them, and they are the ones that nobody tends then', () => {
  let cuts = 0;
  for (const map of FREE_MAPS)
    for (const kind of KINDS) {
      const { t, b } = pressTown(kind, map);
      const { size } = BUILDINGS[kind];
      const plants = plantsOf(t, b.id);
      // A line beside each wall of the house, longer than its land.
      for (const line of [
        Array.from({ length: 2 * GROVE.reach + size + 12 }, (_, i): [number, number] => [
          b.x - 1,
          b.y - 8 + i,
        ]),
        Array.from({ length: 2 * GROVE.reach + size + 12 }, (_, i): [number, number] => [
          b.x - 8 + i,
          b.y + size,
        ]),
      ]) {
        const tiles = line
          .filter(([x, y]) => x >= 0 && y >= 0 && x < t.map.size && y < t.map.size)
          .map(([x, y]) => tileAt(t, x, y))
          .filter((tile) => !t.buildingAt[tile] && !t.state.roads[tile]);
        const { under, alone } = cropsLost(t, tiles);
        // The same cut, as the ditch itself would make it.
        const copy = new Town(t.map, structuredClone(t.state));
        copy.state.freePlay!.irrigation = { ditches: [{ source: tiles[0], tiles }], troughs: [] };
        copy.rebuild(true);
        const left = plants.filter((tile) => groveAt(copy, tile)?.press === 0);
        expect([...alone].sort(), `${map.key} ${kind}`).toEqual([...left].sort());
        expect(plants.filter((tile) => !groveAt(copy, tile)).sort()).toEqual([...under].sort());
        cuts += alone.length;
      }
    }
  expect(cuts).toBeGreaterThan(5);
}, 30000);

test('10. olive trees do not live below the arches of an aqueduct', () => {
  const { t, b } = pressTown('olivePress');
  const [tree] = plantsOf(t, b.id);
  // The land of the water, as a new line of arches makes it.
  const [x, y] = xyOf(t, tree);
  const arches = { ...b, id: t.state.next++, kind: 'aqueduct' as const, x: x + 1, y: y + 1, line: [tree] };
  delete arches.press;
  Object.assign(arches, { x: 0, y: 0, work: { done: 0, got: {} } });
  t.state.blds.push(arches as Bld);
  t.rebuild();
  expect(groveAt(t, tree)).toBeUndefined();
  expect(plantsOf(t, b.id)).not.toContain(tree);
  expect(plantGrove(t, 'olive', [tree])).toBe(false);
}, 30000);

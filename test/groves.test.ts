import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { LOAD, ROOM } from '../src/data/goods';
import { FREE_MAPS, VALLEY } from '../src/data/maps';
import { LEAN_SEASON } from '../src/data/rules';
import { TERRAIN } from '../src/data/terrain';
import { FREE_LINES } from '../src/data/text/freePlay';
import { partnersOf } from '../src/data/trade';
import { GROVE, PLANTS } from '../src/data/vines';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { stepCarts } from '../src/sim/carts';
import { fieldsOf, layFarm, sowFields } from '../src/sim/fields';
import { countMade, countUsed, flow, stockOf } from '../src/sim/goods';
import { gapTo, neighbours, placeProblem, tilesIn, xyOf } from '../src/sim/ground';
import { hillNear, wayToPlant } from '../src/sim/groveLand';
import {
  ageOf,
  ageStep,
  clearGrove,
  groveAt,
  hasFruit,
  isHill,
  layPress,
  monthsToFirst,
  nextHarvest,
  plantGrove,
  plantOf,
  plantsOf,
  pressHands,
  pressLook,
  pressWait,
  pressYear,
  previewGrove,
  previewPress,
  reachOfPress,
  treeWithBench,
  waitOfPress,
} from '../src/sim/groves';
import { hasNeed } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
import { countWorkers } from '../src/sim/staff';
import { freePlayTools } from '../src/sim/story/tools';
import { newBuilding, Town } from '../src/sim/town';
import { exportsLeft, leftThisYear, mostExports, mostLoads } from '../src/sim/trade';
import type { Bld, Good, MapDef } from '../src/sim/types';
import { wayAlong } from '../src/sim/ways';
import { during, inOldMoney, playWith } from './switches';

// It counts coins to the last one, at prices and taxes that stand still.

playWith({ water: true, fields: true, vines: true });

type Press = 'winePress' | 'olivePress';
/** The place with most hill round it near the start, joined to the gate. */
function bestHill(t: Town, kind: Press): [number, number] {
  const [fx, fy] = xyOf(t, t.map.places.family ?? t.map.gate);
  let best: { at: [number, number]; hill: number } | undefined;
  for (let y = Math.max(0, fy - 22); y <= fy + 22; y += 1)
    for (let x = Math.max(0, fx - 22); x <= fx + 22; x += 1) {
      const { hill } = previewPress(t, kind, x, y);
      if (hill <= (best?.hill ?? 0)) continue;
      if (!gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS.winePress.size)))) continue;
      const copy = new Town(t.map, structuredClone(t.state));
      copy.state.money = 1e6;
      copy.pave(gapTo(copy, new Set(tilesIn(copy, x, y, BUILDINGS.winePress.size)))!);
      if (copy.place(kind, x, y)) best = { at: [x, y], hill };
    }
  return best!.at;
}
function pressTown(kind: Press = 'winePress', map: MapDef = VALLEY) {
  const t = new Town(map, 'freePlay');
  t.state.money = 20000;
  t.state.freePlay!.card = -1;
  const [x, y] = bestHill(t, kind);
  t.pave(gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS.winePress.size)))!);
  const b = layPress(t, kind, x, y)!;
  b.site = 0;
  t.rebuild();
  return { t, b };
}
/** Its people are there in each month in which it wants some, and nobody else matters. */
function live(t: Town, months: number, each?: () => void) {
  for (let m = 0; m < months; m++) {
    for (let i = 0; i < MONTH; i++) {
      for (const b of t.state.blds) if (b.kind.endsWith('Press')) b.staffed = pressHands(t, b) > 0;
      t.step();
    }
    t.news.length = 0;
    each?.();
  }
}

/** Carts take everything away at the end of each month. Gives what they took so far. */
function carts(t: Town, b: Bld) {
  const taken = { units: 0, load: () => {} };
  taken.load = () => {
    const [good, units] = Object.entries(b.stock).find(([, some]) => some) ?? [];
    if (!good) return;
    taken.units += units!;
    b.stock[good as Good] = 0;
    countUsed(t, good as Good, units!);
  };
  return taken;
}

test('a hill is dry ground or grass above the plain near a step, and each start has enough of it', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    const [x, y] = bestHill(t, 'winePress');
    expect(previewPress(t, 'winePress', x, y).hill).toBeGreaterThanOrEqual(GROVE.most);
    const low = map.terrain.findIndex((land, tile) => land === 0 && map.height[tile] === 0);
    expect(isHill(t, low)).toBe(false);
  }
});

test('one click lays the press with twenty plants on the hill, and one Undo takes all of it back', () => {
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = 5000;
  const [x, y] = bestHill(t, 'winePress');
  t.pave(gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS.winePress.size)))!);
  const before = [t.state.money, t.state.blds.length];
  const { cost, plants } = previewPress(t, 'winePress', x, y);
  expect(plants).toHaveLength(GROVE.most);
  const b = layPress(t, 'winePress', x, y)!;
  expect(before[0] - t.state.money).toBe(cost);
  expect(cost).toBe(BUILDINGS.winePress.cost + GROVE.most * PLANTS.vine.coins);
  expect(plantsOf(t, b.id)).toHaveLength(GROVE.most);
  // Its hands are full, and an olive wants another house.
  const free = reachOfPress(t, b.id).find((tile) => !groveAt(t, tile))!;
  expect(previewGrove(t, 'vine', [free]).tiles[0].lack).toBe('hands');
  expect(previewGrove(t, 'olive', [free]).tiles[0].lack).toBe('press');
  expect(t.undo()).toBe(true);
  expect([t.state.money, t.state.blds.length]).toEqual(before as [number, number]);
  expect(t.state.freePlay!.groves).toBeUndefined();
});

test('vines bear half in the second autumn and all in the third, and their jars open in April', () => {
  const { t, b } = pressTown('winePress');
  expect(today(t).month).toBe(3);
  expect(monthsToFirst(t, 'vine', t.month())).toBe(18);
  const made: Record<number, number> = {};
  const cart = carts(t, b);
  live(t, 40, () => {
    const units = flow(t, 'wine').made;
    if (units) made[t.month()] = units;
    cart.load();
  });
  const [first] = Object.keys(made).map(Number);
  // Planted in March of the first year, picked in the second autumn, opened in April of the third year.
  expect(first).toBe(26);
  expect(made[26]).toBe(PLANTS.vine.units * GROVE.most * 0.5);
  expect(made[38]).toBe(PLANTS.vine.units * GROVE.most);
  expect(nextHarvest(t, b).units).toBe(PLANTS.vine.units * GROVE.most);
});

test('olive trees bear half in the third winter and all in the fifth', () => {
  const { t, b } = pressTown('olivePress');
  const cart = carts(t, b);
  const winters: number[] = [];
  for (let year = 0; year < 5; year++) {
    const before = cart.units;
    // From March to February: one winter in each.
    live(t, 12, cart.load);
    winters.push(cart.units - before);
  }
  const full = PLANTS.olive.units * GROVE.most;
  expect(winters).toEqual([0, 0, full / 2, full / 2, full]);
});

test('people come only in the months of work, and never for a harvest that is not there', () => {
  const { t, b } = pressTown('winePress');
  expect(pressYear(t, b)).toEqual([0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0]);
  live(t, 20);
  expect(pressYear(t, b)).toEqual([0, 1, 1, 1, 1, 1, 0, 0, 5, 5, 0, 0]);
});

test('vines that nobody tends give half, and a harvest without hands is lost', () => {
  const { t, b } = pressTown('winePress');
  const cart = carts(t, b);
  const alone = (months: number) => {
    for (let i = 0; i < months * MONTH; i++) {
      b.staffed = false;
      t.step();
    }
    cart.load();
  };
  const full = PLANTS.vine.units * GROVE.most;
  // The young harvest opens in April. From February to July nobody comes.
  live(t, 23, cart.load);
  alone(6);
  expect(cart.units).toBe(full / 2);
  live(t, 9, cart.load);
  expect(cart.units).toBe(full / 2 + full * GROVE.wild);
  // In September and October of the next year everybody is away.
  alone(8);
  live(t, 8, cart.load);
  expect(cart.units).toBe(full / 2 + full * GROVE.wild);
});

test('plants, crops, streets and houses keep off each other, and only the player clears them', () => {
  const { t, b } = pressTown('winePress');
  const [tile] = plantsOf(t, b.id);
  expect(sowFields(t, 'wheat', [tile])).toBe(false);
  expect(t.place('well', ...xyOf(t, tile))).toBeNull();
  live(t, 14);
  expect(ageOf(t, tile)).toBe(14);
  expect(t.remove(tile)).toBe(true);
  expect(groveAt(t, tile)).toBeUndefined();
  expect(t.undo()).toBe(true);
  expect(ageOf(t, tile)).toBe(14);
  // A street takes the vine, and Undo gives it back with its age.
  expect(clearGrove(t, [tile])).toBe(true);
  expect(plantGrove(t, 'vine', [tile])).toBe(true);
  expect(ageOf(t, tile)).toBe(0);
});

test('a full yard stops the harvest, and nobody is paid for it', () => {
  const { t, b } = pressTown('olivePress');
  live(t, 32);
  b.stock.oil = ROOM.olivePress!.oil! - 1;
  expect(today(t).month).toBe(11);
  expect(pressHands(t, b)).toBe(0);
  expect(pressWait(t, b)?.why).toBe('room');
  b.stock.oil = 0;
  expect(pressHands(t, b)).toBe(BUILDINGS.olivePress.jobs);
});

test(
  'jars have places of their own: a town that sold all it may sell still sells its wine',
  inOldMoney(() => {
    const { t } = pressTown('winePress');
    const { done } = t.state.freePlay!.trade;
    const partner = partnersOf(t.map).find((one) => mostLoads(t, one, 'wine', 'sell'))!;
    t.state.freePlay!.trade.year = today(t).year;
    done[partner].sold = { pottery: mostExports(t) * LOAD };
    expect(exportsLeft(t)).toBe(0);
    expect(leftThisYear(t, partner, 'sell', 'pottery')).toBe(0);
    expect(leftThisYear(t, partner, 'sell', 'wine')).toBe(2 * LOAD);
    done[partner].sold.wine = 2 * LOAD;
    expect(leftThisYear(t, partner, 'sell', 'wine')).toBe(0);
    expect(exportsLeft(t)).toBe(0);
  }),
);

test('a plant without its press waits for another one', () => {
  const { t, b } = pressTown('winePress');
  const [tile] = plantsOf(t, b.id);
  t.remove(b.y * t.map.size + b.x);
  expect(groveAt(t, tile)?.press).toBe(0);
  const again = t.place('winePress', b.x, b.y)!;
  expect(groveAt(t, tile)?.press).toBe(again.id);
  expect(plantsOf(t, again.id)).toHaveLength(GROVE.most);
});

test('oil takes the place of the third food, and takes nothing from a home that has three', () => {
  const t = new Town(VALLEY, 'freePlay');
  const home = {
    ...t.state.blds[0],
    kind: 'plot',
    live: true,
    floors: 4,
    q: 4,
    meals: ['bread', 'beans'],
  } as Bld;
  expect(hasNeed(t, home, 'thirdFood')).toBe(false);
  home.oil = 3;
  expect(hasNeed(t, home, 'thirdFood')).toBe(true);
  home.oil = 0;
  home.meals = ['bread', 'beans', 'fish'];
  expect(hasNeed(t, home, 'thirdFood')).toBe(true);
});

test('the save opens the same in each quarter, and without the switch there is no press at all', () => {
  const { t } = pressTown('winePress');
  live(t, 27, () => {
    const text = saveTown(t);
    const again = loadTown(text).town;
    expect(again && saveTown(again)).toBe(text);
  });
  expect(stockOf(t, 'wine')).toBeGreaterThan(LOAD);
  const text = saveTown(t);
  during({ vines: false }, () => {
    expect(loadTown(text).town).toBeNull();
    const plain = new Town(VALLEY, 'freePlay');
    expect(freePlayTools(plain)).not.toContain('winePress');
    expect(plain.rules.goods).not.toContain('wine');
    expect(plain.place('winePress', 20, 20)).toBeNull();
  });
  expect(freePlayTools(t)).toContain('olivePress');
  // A broken age or a plant that belongs to nobody's press is refused.
  const bad = JSON.parse(text) as {
    state: { freePlay: { groves: Record<string, { since: number; press: number }> } };
  };
  const [key] = Object.keys(bad.state.freePlay.groves);
  bad.state.freePlay.groves[key].since = 999;
  expect(loadTown(JSON.stringify(bad)).town).toBeNull();
});

test('a farmhouse and a press share a hill without taking plants from each other', () => {
  for (const map of FREE_MAPS)
    for (const kind of ['winePress', 'olivePress'] as const) {
      const { t, b } = pressTown(kind, map);
      const before = plantsOf(t, b.id).length;
      // The nearest place, with a street of its own. Its fields then want the ground of the plants.
      const near = Array.from({ length: 28 * 28 }, (_, i) => [
        b.x - 14 + (i % 28),
        b.y - 14 + Math.floor(i / 28),
      ])
        .filter(([x, y]) => placeProblem(t, 'farmhouse', x, y) === 'street')
        .sort(([x, y], [v, w]) => Math.hypot(x - b.x, y - b.y) - Math.hypot(v - b.x, w - b.y));
      let farm: Bld | null = null;
      for (const [x, y] of near) {
        const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS.farmhouse.size)));
        if (!gap?.length || gap.some((tile) => groveAt(t, tile)) || !t.pave(gap)) continue;
        farm = layFarm(t, x, y);
        if (farm && fieldsOf(t, farm.id).length) break;
      }
      const where = `${map.key}, ${kind}`;
      const fields = farm ? fieldsOf(t, farm.id) : [];
      expect(fields.length, where).toBeGreaterThan(0);
      expect(
        fields.every((tile) => !groveAt(t, tile)),
        where,
      ).toBe(true);
      expect(plantsOf(t, b.id), where).toHaveLength(before);
      expect(countWorkers(t)).toBe(0);
    }
}, 30000);

test('pickers walk round what stands in their way, also outside the land of the press', () => {
  // Every tile of a way has the one before it, up to the door.
  for (const map of FREE_MAPS)
    for (const kind of ['winePress', 'olivePress'] as const) {
      const { t, b } = pressTown(kind, map);
      const ways = wayToPlant(t, b.id)!;
      for (const tile of plantsOf(t, b.id)) expect(wayAlong(ways, tile).at(-1)).toBe(tile);
      for (const tile of ways.keys()) expect(wayAlong(ways, tile)[0]).toBeGreaterThanOrEqual(0);
    }
}, 30000);

test('a press sends whole carts, and takes the quiet from no home', () => {
  const { t, b } = pressTown('winePress');
  let store: Bld | null = null;
  for (let tile = 0; tile < t.map.size ** 2; tile++) {
    const [a, c] = xyOf(t, tile);
    if (Math.abs(a - b.x) > 14 || Math.abs(c - b.y) > 14) continue;
    if (store) break;
    const gap = gapTo(t, new Set(tilesIn(t, a, c, BUILDINGS.store.size)));
    if (gap?.length) t.pave(gap);
    store = t.place('store', a, c);
  }
  Object.assign(store!, { site: 0, staffed: true });
  t.rebuild();
  store!.staffed = true;
  b.stock.wine = 40;
  countMade(t, 'wine', 40);
  stepCarts(t, b);
  const [cart] = t.state.walkers.filter((w) => w.carry === 'wine');
  expect(cart.units).toBeGreaterThanOrEqual(LOAD);
  // The store sends its own carts to the gate, and the press adds no way of its own.
  expect(t.carts.has(store!.id)).toBe(true);
  expect(t.carts.has(b.id)).toBe(false);
});

test('the picture can ask for the age, the fruit, the tub, the mill, the jars, the sheep and the bench', () => {
  const wine = pressTown('winePress');
  const [vine] = plantsOf(wine.t, wine.b.id);
  const cart = carts(wine.t, wine.b);
  const seen: Record<number, [age: number, fruit: boolean, treads: boolean, closed: number]> = {};
  live(wine.t, 32, () => {
    const { isPressing, closed } = pressLook(wine.t, wine.b);
    seen[wine.t.month()] = [ageStep(wine.t, vine), hasFruit(wine.t, vine), isPressing, closed];
    cart.load();
  });
  // July and August of the second year, October, November, March, and April with open jars.
  expect(seen[16]).toEqual([0, true, false, 0]);
  expect(seen[19].slice(0, 3)).toEqual([1, false, true]);
  expect(seen[20]).toEqual([1, false, false, 2]);
  expect(seen[24][3]).toBe(2);
  expect(seen[26][3]).toBe(0);
  expect(seen[30][0]).toBe(2);

  const oil = pressTown('olivePress');
  const [tree, other] = plantsOf(oil.t, oil.b.id);
  const mill: number[] = [];
  live(oil.t, 36, () => {
    if (pressLook(oil.t, oil.b).isPressing) mill.push(today(oil.t).month);
  });
  expect(mill).toEqual([12, 1]);
  expect(ageStep(oil.t, tree)).toBe(1);
  expect(treeWithBench(oil.t, oil.b)).toBeUndefined();
  groveAt(oil.t, other)!.since -= GROVE.old;
  expect(ageStep(oil.t, other)).toBe(3);
  expect(treeWithBench(oil.t, oil.b)).toBe(other);
}, 30000);

test('sheep graze below the olive trees and not among the vines', () => {
  const grazed = (kind: Press) => {
    const { t, b } = pressTown(kind);
    for (let tile = 0; tile < t.map.size ** 2; tile++) {
      const [x, y] = xyOf(t, tile);
      if (Math.abs(x - b.x) > 5 || Math.abs(y - b.y) > 5) continue;
      const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS.sheep.size)));
      if (gap?.length) t.pave(gap);
      const fold = t.place('sheep', x, y);
      if (fold) return (t.bld(fold.id)!.land ?? []).filter((one) => groveAt(t, one)).length;
    }
    return -1;
  };
  expect(grazed('olivePress')).toBeGreaterThan(0);
  expect(grazed('winePress')).toBe(0);
});

test('meadow, wet banks and a few lonely tiles are no hill', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    const hill = [...map.terrain.keys()].filter((tile) => isHill(t, tile));
    expect(hill.every((tile) => [TERRAIN.grass, TERRAIN.dry].includes(map.terrain[tile] as 0))).toBe(true);
    const wet = (tile: number) =>
      [TERRAIN.water, TERRAIN.fish, TERRAIN.ford].includes(map.terrain[tile] as 1);
    for (const tile of hill) {
      const [x, y] = xyOf(t, tile);
      if (map.terrain[tile] === TERRAIN.dry) continue;
      for (const [i, j] of [
        [0, 1],
        [0, 2],
        [1, 1],
        [1, 0],
        [2, 0],
      ])
        for (const [a, b] of [
          [x + i, y + j],
          [x - i, y - j],
          [x + j, y - i],
          [x - j, y + i],
        ])
          if (a >= 0 && b >= 0 && a < map.size && b < map.size) expect(wet(b * map.size + a)).toBe(false);
    }
    const left = new Set(hill);
    for (const start of hill) {
      if (!left.delete(start)) continue;
      const patch = [start];
      for (const tile of patch)
        for (const next of neighbours(t, tile)) if (left.delete(next)) patch.push(next);
      expect(patch.length).toBeGreaterThanOrEqual(GROVE.patch);
    }
  }
});

test('after the first wheat, with a full chest and a hill near, he speaks once of his father', () => {
  const t = new Town(VALLEY, 'freePlay');
  t.state.freePlay!.card = -1;
  const said = () => t.state.freePlay!.seen.includes('hillVines');
  const month = () => {
    for (let i = 0; i < MONTH; i++) t.step();
  };
  t.state.money = 2000;
  month();
  // Nobody has cut anything yet.
  expect(said()).toBe(false);
  t.state.blds.push({ ...newBuilding(9001, 'farmhouse', 20, 20), bits: { grain: 1 } });
  t.rebuild();
  t.state.money = 2000;
  month();
  // The card of the press would say that it is too early: there is no bread yet.
  expect(said()).toBe(false);
  t.state.flows.bread.made[11] = 5;
  t.state.money = 100;
  month();
  // Or that too little stays in the chest.
  expect(said()).toBe(false);
  t.state.money = 2000;
  month();
  expect(said()).toBe(true);
  expect(FREE_LINES.hillVines).toContain('He complained for two years, and then he sang.');
  for (const map of FREE_MAPS) {
    const hill = hillNear({ map });
    expect(hill, map.key).toBeDefined();
    expect(isHill({ map }, hill!) || map.height[hill!] > 0).toBe(true);
  }
});

test('olive trees stand apart as long as there is room, and lose no harvest by it', () => {
  const beside = (kind: Press) => {
    const { t, b } = pressTown(kind);
    const own = new Set(plantsOf(t, b.id));
    const pairs = [...own].reduce(
      (sum, tile) => sum + neighbours(t, tile).filter((n) => own.has(n)).length,
      0,
    );
    return { pairs: pairs / 2, hill: [...own].filter((tile) => isHill(t, tile)).length };
  };
  const [vines, olives] = [beside('winePress'), beside('olivePress')];
  expect(olives.hill).toBe(GROVE.most);
  expect(olives.pairs).toBeLessThan(vines.pairs / 2);
});

test('a press in the hand tells what the wait costs, and warns a town without bread or without a reserve', () => {
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = 2000;
  const { cost } = previewPress(t, 'winePress', ...bestHill(t, 'winePress'));
  const wine = waitOfPress(t, 'winePress', cost);
  // March to April two years later. Nine months of care before the harvest and two after it, two of picking, and repairs.
  expect(wine.months).toBe(25);
  const usual = cost + 11 + 2 * BUILDINGS.winePress.jobs + (40 * 0.05 * 25) / 12;
  // The house has to be built first, and who is done with the vines goes home before the month is over.
  expect(wine.coins).toBeLessThanOrEqual(Math.round(usual));
  expect(wine.coins).toBeGreaterThan(usual - 3);
  expect(wine.worry).toBe('bread');
  t.state.flows.bread.made[11] = 5;
  expect(waitOfPress(t, 'winePress', cost).worry).toBeUndefined();
  t.state.money = LEAN_SEASON + wine.coins;
  expect(waitOfPress(t, 'winePress', cost).worry).toBeUndefined();
  t.state.money--;
  expect(waitOfPress(t, 'winePress', cost)).toMatchObject({ worry: 'chest', left: LEAN_SEASON - 1 });
});

test('the coins of the wait are the hands that the press asks for until the first jar', () => {
  for (const kind of ['winePress', 'olivePress'] as const) {
    const { t, b } = pressTown(kind);
    const { months, coins } = waitOfPress(t, kind, 0);
    let hands = 0;
    for (let m = 0; m < months; m++) {
      for (let i = 0; i < MONTH; i++) {
        b.staffed = pressHands(t, b) > 0;
        hands += pressHands(t, b) / MONTH;
        t.step();
      }
    }
    const repairs = (BUILDINGS[kind].cost * 0.05 * months) / 12;
    // The house that he thinks of must still be built.
    expect(Math.abs(coins - hands - repairs), kind).toBeLessThan(1.5);
    // Now there is the first one to sell, or it comes within this month.
    live(t, 1);
    expect(stockOf(t, PLANTS[plantOf(b)].good), kind).toBeGreaterThan(0);
  }
});

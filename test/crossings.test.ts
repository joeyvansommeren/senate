import { expect, test } from 'bun:test';
import type { CrossingKind } from '../src/data/crossings';
import { ARRETIUM } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { CROSSING_WORDS } from '../src/data/text';
import { MONTH } from '../src/data/year';
import { repairOf } from '../src/sim/crossingSites';
import {
  bays,
  buildCrossing,
  closeCrossing,
  crossingOffers,
  crossingSentence,
  damageCrossing,
  mendCrossing,
} from '../src/sim/crossings';
import { flow } from '../src/sim/goods';
import { pathBetween } from '../src/sim/ground';
import { usualIncome } from '../src/sim/money';
import { send } from '../src/sim/people';
import { countJobs, filledJobs, staffRows } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import { ready, river, run } from './crossing-town';

test('the story never has crossings', () => {
  const t = new Town(ARRETIUM, 'story');
  expect(crossingOffers(t, 1, 6)).toEqual([]);
  expect(buildCrossing(t, 1, 6, 'timberLow')).toBeNull();
});

test('one to twenty water tiles in four directions have symmetric bays and the right choices', () => {
  for (let w = 1; w <= 20; w++) {
    const spans = bays(w);
    expect(spans).toEqual([...spans].reverse());
    expect(spans.reduce((a, b) => a + b, 0)).toBe(w);
    expect(spans.every((n) => [1, 2, 3].includes(n))).toBe(true);
    if (w > 2) {
      expect(spans[0]).toBe([3, 2, 1][w % 3]);
      expect(spans.slice(1, -1).every((n) => n === 3)).toBe(true);
    } else expect(spans).toEqual([w]);
    for (const vertical of [false, true]) {
      const { t, from, to } = river(w, vertical);
      for (const [a, b] of [
        [from, to],
        [to, from],
      ]) {
        const offers = crossingOffers(t, a, b).filter((o) => !o.why);
        expect(offers.map((o) => o.kind)).toEqual(
          w < 3 ? ['planks', 'timberLow'] : w <= 8 ? ['timberLow', 'timberHigh', 'ferry'] : ['ferry'],
        );
        for (const offer of offers) {
          const { kind, cost, wood, months } = offer;
          if (kind === 'ferry') expect([cost, wood, months, offer.steps]).toEqual([120, 0, 0, 2 * w + 1]);
          else {
            expect(cost).toBe(w * (kind === 'planks' ? 15 : kind === 'timberHigh' ? 35 : 20));
            expect(wood).toBe(w * (kind === 'timberHigh' ? 0.75 : 0.5));
            if (kind !== 'planks') expect(months).toBe(Math.ceil(w / 4));
          }
        }
      }
    }
  }
});

test('straight banks only, and the ramp needs a clear tile for each level', () => {
  const { t, from, to } = river(5);
  const reason = (a: number, b: number) => crossingOffers(t, a, b)[0].why;
  expect(reason(from, to + 40)).toMatch(/straight/);
  expect(reason(from, to - 1)).toMatch(/bank/);
  expect(reason(from, to + 1)).toMatch(/water/);
  const wide = river(21);
  expect(crossingOffers(wide.t, wide.from, wide.to)[0].why).toMatch(/wide/);
  t.map.height[to] = 3;
  expect(crossingOffers(t, from, to)[0].line?.ends.map((e) => e.level)).toEqual([2, 1, 0, 3]);
  t.map.terrain[from - 2] = TERRAIN.rock;
  expect(reason(from, to)).toMatch(/ramp/);
  expect(crossingOffers(t, from, to).find((o) => o.kind === 'ferry')?.why).toBe('');
});

test('one payment, six hands, work stops and starts, then one bay is mended', () => {
  const { t, from, to, store } = river(4);
  const money = t.state.money;
  const jobs = countJobs(t);
  const c = buildCrossing(t, from, to, 'timberLow')!;
  expect(t.state.money).toBe(money - 80);
  expect(store.stock.wood).toBe(160);
  expect(countJobs(t)).toBe(jobs + 6);
  expect(staffRows(t).find((r) => r.group === 'works')?.filled).toBe(6);
  expect(t.state.roads[from + 1]).toBe(0);
  run(t, 10);
  expect(c.ticksLeft).toBe(MONTH - 10);
  closeCrossing(t, c, true);
  run(t, 10);
  expect(c.ticksLeft).toBe(MONTH - 10);
  expect(filledJobs(t)).toBe(jobs);
  closeCrossing(t, c, false);
  run(t, c.ticksLeft);
  expect(t.state.roads[from + 1]).toBeTruthy();
  expect(countJobs(t)).toBe(jobs);
  expect(damageCrossing(t, c, 1)).toBe(true);
  expect(repairOf(t, c).coins).toBe(40);
  expect(crossingSentence(t, c)).toBe(CROSSING_WORDS.broken);
  expect(mendCrossing(t, c)).toBe('');
  expect(c.ticksLeft).toBe(MONTH);
  expect(store.stock.wood).toBe(140);
  run(t, MONTH);
  expect(c.damagedBay).toBeUndefined();
  expect(c.ticksLeft).toBe(0);
});

test('offers check credit, outstanding promises, street access and new obstacles again at purchase', () => {
  const { t, from, to, store } = river(5);
  const before = t.state.money;
  const buy = () => buildCrossing(t, from, to, 'timberHigh');
  const why = () => crossingOffers(t, from, to).find((o) => o.kind === 'timberHigh')!.why;
  expect(why()).toBe('');
  t.state.money = t.creditLimit + 174;
  expect(why()).toBe('1 coin short');
  expect(buy()).toBeNull();
  t.state.money = before;
  store.stock.wood = 75;
  send(t, 'cart', store.id, [from], { place: store.id, carry: 'wood', wanted: 1 });
  expect(why()).toContain('wood');
  expect(buy()).toBeNull();
  t.state.walkers = [];
  t.state.roads[from - 3] = 0;
  t.rebuild(true);
  expect(why()).toContain('wood');
  t.pave([from - 3]);
  expect(why()).toBe('');
  t.buildingAt[to + 1] = store.id;
  expect(why()).toContain('2 clear');
  expect(buy()).toBeNull();
  expect(store.stock.wood).toBe(75);
});

test('removal at any part keeps earlier streets; undo restores the site without undoing time', () => {
  const { t, from, to, store } = river(5);
  const money = t.state.money;
  const c = buildCrossing(t, from, to, 'timberHigh')!;
  expect(store.stock.wood).toBe(125);
  expect(buildCrossing(t, to, from, 'ferry')).toBeNull();
  expect(t.state.money).toBe(money - 175);
  run(t, 20);
  const beforeRemoval = t.state.money;
  const left = c.ticksLeft;
  expect(t.remove(to + 1)).toBe(true);
  expect(t.state.roads[from]).toBe(1);
  expect(t.state.roads[to]).toBe(0);
  expect(t.state.money).toBeCloseTo(beforeRemoval + 87);
  t.undo();
  expect(t.state.freePlay!.crossings).toEqual([c]);
  expect(t.state.roads[to + 1]).toBe(1);
  expect(c.ticksLeft).toBe(left);
  t.undo();
  expect(store.stock.wood).toBe(200);
  expect(t.state.roads[to + 1]).toBe(0);
  expect(t.state.roads[from]).toBe(1);
  expect(flow(t, 'wood').used).toBe(0);
});

test('the ferry pays wages per tick and upkeep even when closed; staff order can stop and restart it', () => {
  const { t, from, to, home } = river(5);
  const base = usualIncome(t);
  const c = buildCrossing(t, from, to, 'ferry')!;
  expect(usualIncome(t)).toBeCloseTo(base - 4 - (120 * 0.05) / 12);
  expect(t.state.freePlay!.pay.hands).toBe(8);
  closeCrossing(t, c, true);
  expect(usualIncome(t)).toBeCloseTo(base - 0.5);
  expect(t.state.roads[from + 1]).toBe(0);
  t.undo();
  expect(t.state.roads[from + 1]).toBe(1);
  home.floors = 2;
  t.rebuild();
  expect(c.staffed).toBe(false);
  expect(crossingSentence(t, c)).toContain('4 workers');
  expect(t.state.roads[from + 1]).toBe(0);
  t.setStaffOrder(['works', 'food', 'stores', 'workshops', 'services']);
  expect(c.staffed).toBe(true);
  expect(t.state.roads[from + 1]).toBe(1);
  expect(t.state.freePlay!.pay.hands).toBe(4);
});

test('planks take days without workers; six hands can finish timber only while available', () => {
  const { t, home, from, to } = river(2);
  const planks = buildCrossing(t, from, to, 'planks')!;
  expect(planks.ticksLeft).toBeGreaterThan(0);
  expect(planks.ticksLeft).toBeLessThan(MONTH);
  run(t, planks.ticksLeft);
  expect(t.state.roads[from + 1]).toBe(1);
  t.undo();
  const bridge = buildCrossing(t, from, to, 'timberLow')!;
  home.floors = 2;
  t.rebuild();
  run(t, 100);
  expect(bridge.ticksLeft).toBe(MONTH);
  expect(crossingSentence(t, bridge)).toContain('6 workers');
  home.floors = 4;
  t.rebuild();
  run(t, 5);
  expect(bridge.ticksLeft).toBe(MONTH - 5);
});

test('undo after work finishes restores the broken bay, and damage never takes two bays or a ferry', () => {
  const { t, c, store, from, to } = ready('timberHigh', 5);
  expect(damageCrossing(t, c, 3)).toBe(false);
  expect(damageCrossing(t, c, 1)).toBe(true);
  expect(damageCrossing(t, c, 2)).toBe(false);
  const wood = store.stock.wood!;
  expect(mendCrossing(t, c)).toBe('');
  expect(store.stock.wood).toBe(wood - 45);
  run(t, MONTH);
  expect(pathBetween(t, [from], [to], true)).not.toBeNull();
  t.undo();
  expect(c.damagedBay).toBe(1);
  expect(store.stock.wood).toBe(wood);
  expect(pathBetween(t, [from], [to], true)).toBeNull();
  const ferry = ready('ferry');
  expect(damageCrossing(ferry.t, ferry.c, 0)).toBe(false);
});

test('a busy line drops planks below timber and leaves a warning about carts', () => {
  const { t, from, to } = river(2);
  // A longer cart way over a ford.
  for (let x = 11; x <= 12; x++) t.map.terrain[19 * 40 + x] = TERRAIN.ford;
  t.pave([from + 40, from + 80, from + 120, from + 121, from + 122, to + 120, to + 80, to + 40, to]);
  const way = pathBetween(t, [from], [to], true)!;
  t.carts.set(100, way);
  const offers = crossingOffers(t, from, to);
  expect(offers[0].kind).toBe('timberLow');
  const planks = offers.at(-1)!;
  expect([planks.kind, planks.carts]).toEqual(['planks', 1]);
  expect(planks.warnings.join()).toContain('1 trip');
});

test('both directions work over every bank height and no ramp changes the map', () => {
  for (let low = 0; low <= 3; low++)
    for (let high = low; high <= 3; high++)
      for (const reverse of [false, true]) {
        const { t, from, to } = river(5);
        t.map.height[from] = low;
        t.map.height[to] = high;
        for (let i = 1; i <= 3; i++) {
          t.map.height[from - i] = low;
          t.map.height[to + i] = high;
        }
        const before = t.map.height.slice();
        const [a, b] = reverse ? [to, from] : [from, to];
        const offer = crossingOffers(t, a, b).find((o) => o.kind === 'timberHigh')!;
        expect(offer.line?.deck).toBe(Math.max(2, high));
        const c = buildCrossing(t, a, b, 'timberHigh')!;
        c.ticksLeft = 0;
        t.rebuild(true);
        for (const direction of [
          [a, b],
          [b, a],
        ]) {
          const way = pathBetween(t, [direction[0]], [direction[1]], true)!;
          expect(way).toHaveLength(7);
        }
        expect(t.map.height).toEqual(before);
      }
});

test('undo returns the wood to another store when the first one has filled up', () => {
  const { t, from, to, store } = river(5);
  const spare = t.place('store', 2, 13)!;
  spare.site = 0;
  t.rebuild();
  expect(buildCrossing(t, from, to, 'timberLow')).not.toBeNull();
  store.stock = { wood: 480 };
  t.undo();
  expect(store.stock.wood).toBe(480);
  expect(spare.stock.wood).toBe(50);
  expect(flow(t, 'wood').used).toBe(0);
});

test('a later street undo cannot put an open hole back in a finished bridge', () => {
  const { t, from, to } = river(5);
  const c = buildCrossing(t, from, to, 'timberLow')!;
  t.pave([to + 1]);
  c.ticksLeft = 1;
  run(t, 1);
  t.undo();
  expect(t.state.roads[to + 1]).toBe(0);
  expect(pathBetween(t, [from], [to], true)).toHaveLength(7);
});

test('the first bridge is a deed, and a ferry is not', () => {
  const isSaid = (kind: CrossingKind) => {
    const { t } = ready(kind);
    run(t, 3 * MONTH);
    const { wall, queue } = t.state.freePlay!;
    return [...wall, ...queue].some(({ key }) => key === 'deed-bridge');
  };
  expect((['timberLow', 'timberHigh', 'ferry'] as const).map(isSaid)).toEqual([true, true, false]);
});

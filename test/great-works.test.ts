import { readdirSync } from 'node:fs';
import { join } from 'node:path';
// The great works: stakes, the camp, its people and masters, pieces one by one, and every reason to wait.

import { expect, test } from 'bun:test';
import { sizeOf } from '../src/data/footprint';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import {
  CAMP,
  GREAT,
  GREAT_WORKS,
  isGiant,
  MASTER_COMES,
  STAKES_FROM,
  WORKS_FOR,
} from '../src/data/greatWorks';
import { handbook } from '../src/data/handbook';
import { COMUM, FREE_MAPS, VALLEY } from '../src/data/maps';
import { MODES } from '../src/data/modes';
import { SCENARIOS } from '../src/data/scenarios';
import { GOOD_ICONS } from '../src/data/text';
import { GREAT_NAMES } from '../src/data/text/greatNames';
import { GREAT_STAGES } from '../src/data/text/greatWorks';
import { BUILDING_NAMES, STAGE_PROBLEMS } from '../src/data/text/rules';
import { partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { beautyAt, beautyBeside, beautyDetails } from '../src/sim/beauty';
import { familyArrives } from '../src/sim/elite';
import { likesPlace } from '../src/sim/gods';
import { stockOf } from '../src/sim/goods';
import {
  campJobs,
  goodAtRest,
  greatBeauty,
  greatHands,
  isStaked,
  nextPlace,
  partDone,
  peopleAt,
  restOf,
  stageNow,
  startGreat,
  whyNotBegin,
} from '../src/sim/greatWorks';
import { doorsOf, gapTo, placeProblem, tileAt, tilesIn } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
import { rulesOfScenario } from '../src/sim/scenario';
import { paidHands } from '../src/sim/staff';
import { freePlayTools } from '../src/sim/story/tools';
import { Town } from '../src/sim/town';
import { mostLoads } from '../src/sim/trade';
import type { Bld, Kind } from '../src/sim/types';
import { isOnFoot } from '../src/sim/ways';
import { isWhole } from '../src/sim/whole';
import { lackingGoods } from '../src/sim/works';
import { placeSays } from '../src/ui/surroundings';
import { artName } from '../src/view/artName';
import { lackOfWork } from '../src/view/marks';
import { build, fill, greatTown, live, withChannel } from './great-town';
import { compareFuture } from './law';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

/** Ground with a street, a camp and a full store. */
function ready() {
  const town = greatTown();
  const { t, near, store } = town;
  const b = build(t, 'greatBronze', near);
  const camp = build(t, 'camp', near);
  fill(store);
  t.rebuild(true);
  return { ...town, b, camp };
}
/** Everything until this stage is built. */
function atStage(done: number, answer?: string) {
  const all = ready();
  Object.assign(all.b.work!, { done, ...(answer && { answer }) });
  all.t.rebuild();
  return all;
}

/** Until the first load is there and the people have come. */
function untilWork(t: Town, b: Bld) {
  for (let i = 0; i < 2 * MONTH && !peopleAt(t, b); i++) t.step();
  for (let i = 0; i < 45; i++) t.step();
}

test('stakes are free from 300 people on, hold the ground, and keep nobody out', () => {
  const { t, near } = greatTown({ homes: 8 });
  expect(countPeople(t)).toBeLessThan(STAKES_FROM);
  expect(freePlayTools(t)).not.toContain('greatBronze');
  expect(placeProblem(t, 'greatBronze', near[0] + 20, near[1])).toBe('stakes');
  const big = greatTown();
  expect(freePlayTools(big.t)).toContain('greatBronze');
  const { money } = big.t.state;
  const b = build(big.t, 'greatBronze', big.near);
  expect(isStaked(b)).toBe(true);
  // Nobody has begun, so nothing waits, and the town opens again.
  expect(restOf(big.t, b)).toBeUndefined();
  expect(loadTown(saveTown(big.t)).town).not.toBeNull();
  const tile = tileAt(big.t, b.x + 1, b.y + 1);
  expect(placeProblem(big.t, 'plot', b.x, b.y)).toBe('taken');
  expect(big.t.pave([tile])).toBe(false);
  expect(isOnFoot(big.t, tile)).toBe(true);
  expect(greatBeauty(big.t, tile)).toBe(0);
  // One of each, and the cord goes for nothing.
  expect(placeProblem(big.t, 'greatBronze', b.x + 4, b.y)).toBe('oneWork');
  big.t.remove(tile);
  expect(big.t.bld(b.id)).toBeUndefined();
  expect(big.t.state.money).toBeGreaterThan(money - 200);
});

test('the bronze belongs to three maps, and to no episode, scenario or older town', () => {
  const on = FREE_MAPS.filter((map) => GREAT.greatBronze.maps.includes(map.key));
  expect(on).toHaveLength(3);
  const lake = greatTown({ map: COMUM });
  expect(placeProblem(lake.t, 'greatBronze', 100, 60)).toBe('notThisLand');
  for (const { id } of SCENARIOS) expect(rulesOfScenario(id).greatWorks).toBe(false);
  const old = new Town(VALLEY, 'freePlay');
  delete old.state.freePlay!.fields;
  expect(placeProblem(old, 'camp', 60, 60)).toBe('closed');
});

test('a stage begins with people, a camp, a street and an answer', () => {
  const { t, near } = greatTown({ homes: 13 });
  const b = build(t, 'greatBronze', near);
  expect(countPeople(t)).toBeLessThan(450);
  expect(whyNotBegin(t, b)).toContain('450');
  const big = greatTown();
  const c = build(big.t, 'greatBronze', big.near);
  expect(whyNotBegin(big.t, c)).toContain('camp');
  build(big.t, 'camp', big.near);
  expect(whyNotBegin(big.t, c)).toBe('');
  c.work!.done = 2;
  expect(big.t.startStage(c.id)).toBe(STAGE_PROBLEMS.answer);
  expect(big.t.startStage(c.id, undefined, 'a king')).toBe(STAGE_PROBLEMS.answer);
  expect(big.t.startStage(c.id, undefined, 'potter')).toBe('');
  expect(c.work!.answer).toBe('potter');
  expect(big.t.startStage(c.id)).toBe(STAGE_PROBLEMS.running);
});

test('the surveyors come by road two months later, and go when their stage is done', () => {
  const { t, b, camp } = ready();
  expect(t.startStage(b.id)).toBe('');
  expect(restOf(t, b)?.why).toBe('master');
  expect(campJobs(t, camp)).toBe(0);
  live(t, MASTER_COMES - 0.5);
  expect(t.state.walkers.some((w) => w.job === 'master')).toBe(false);
  let walked = false;
  live(t, 1.5, () => {
    walked ||= t.state.walkers.some((w) => w.job === 'master' && !w.left);
  });
  expect(walked).toBe(true);
  expect(b.work!.master?.here).toBe(true);
  live(t, 1);
  expect(b.work!.done).toBe(1);
  expect(b.work!.master).toBeUndefined();
  expect(isWhole(t.state, t.map)).toBe(true);
});

test('one load is one piece: coins and goods go piece by piece, and a missing load stops the work', () => {
  const { t, b, store } = atStage(1);
  Object.assign(store.stock, { stone: LOAD, brick: 0 });
  const { money } = t.state;
  t.startStage(b.id);
  expect(t.state.money).toBe(money);
  live(t, 3);
  // One of six pieces stands, and the second waits.
  const done = () => 1 - b.work!.ticksLeft / (10 * 2 * MONTH);
  expect(restOf(t, b)).toEqual({ why: 'goods', good: 'brick', loads: 4 });
  expect(done()).toBeCloseTo(1 / 6, 5);
  expect(b.work!.paid).toBe(1);
  store.stock.brick = 4 * LOAD;
  live(t, 3);
  expect(restOf(t, b)).toEqual({ why: 'goods', good: 'stone', loads: 1 });
  expect(done()).toBeCloseTo(5 / 6, 5);
  store.stock.stone = LOAD;
  live(t, 2);
  expect(b.work!.done).toBe(2);
  const spent = t.state.coins!.works!.reduce((sum, coins) => sum + coins, 0);
  expect(spent).toBe(-GREAT.greatBronze.stages[1].coins);
  expect(stockOf(t, 'stone') + stockOf(t, 'brick')).toBe(0);
});

test('six builders and who is free: fewer people take longer, and everybody is paid', () => {
  const { t, b, camp } = atStage(1);
  t.startStage(b.id);
  untilWork(t, b);
  expect(camp.staffed).toBe(true);
  expect(peopleAt(t, b)).toBe(10);
  expect(greatHands(t)).toBe(4);
  expect(t.state.freePlay!.pay.hands).toBe(paidHands(t) + 4);
  // Nobody has time any more: the six go on alone.
  for (const home of t.state.blds)
    while (home.kind === 'plot' && home.floors > 0 && peopleAt(t, b) === 10) {
      home.floors--;
      t.rebuild();
    }
  expect(peopleAt(t, b)).toBeLessThan(10);
  expect(peopleAt(t, b)).toBeGreaterThanOrEqual(6);
});

test('a cart that is full of grain keeps room for one load that the work waits for', () => {
  const brings = (waits: boolean) => {
    const { t, b, store, granary } = atStage(3);
    store.stock.bronze = 0;
    granary.stock.grain = 0;
    t.state.money = 20000;
    t.setOrder(store.id, 'bronze', { kind: 'takes', loads: 4 });
    t.setTrade('pisae', 'grain', { kind: 'buy', loads: mostLoads(t, 'pisae', 'grain', 'buy') });
    t.setTrade('pisae', 'bronze', { kind: 'buy', loads: 2 });
    if (waits) {
      t.startStage(b.id);
      const { master } = b.work!;
      delete master!.due;
      master!.here = true;
      b.work!.ticksLeft = Math.round((b.work!.ticksLeft * 5) / 6) - 1;
      b.work!.got = { wood: LOAD };
      expect(goodAtRest(t)).toBe('bronze');
    }
    let found = 0;
    live(t, 1, () => {
      // On the cart with the grain. A second cart is another question: see second-cart.test.ts.
      for (const { trip } of t.state.walkers)
        if (trip?.stops.some(({ good }) => good === 'grain'))
          for (const stop of trip.stops) if (stop.good === 'bronze') found = Math.max(found, stop.units);
    });
    return found;
  };
  expect(brings(false)).toBe(0);
  expect(brings(true)).toBe(LOAD);
});

test('the player says when: in winter, or first', () => {
  const { t, b } = atStage(1);
  t.startStage(b.id);
  t.buildWhen(b.id, 'winter');
  expect(restOf(t, b)?.why).toBe('season');
  t.undo();
  expect(b.work!.when).toBeUndefined();
  t.buildWhen(b.id, 'first');
  untilWork(t, b);
  expect(b.staffed).toBe(true);
  expect(greatHands(t)).toBe(0);
  expect(peopleAt(t, b)).toBe(10);
});

test('coins, a cut street, no camp and an empty granary each stop it with their own word', () => {
  const { t, b, camp, granary } = atStage(1);
  t.startStage(b.id);
  t.state.money = t.creditLimit;
  live(t, 0.2);
  expect(restOf(t, b)?.why).toMatch(/coins|goods/);
  t.state.money = 5000;
  live(t, 0.3);
  expect(restOf(t, b)).toBeUndefined();
  t.pause(b.id, true);
  expect(restOf(t, b)?.why).toBe('paused');
  t.pause(b.id, false);
  t.remove(tileAt(t, camp.x, camp.y));
  expect(restOf(t, b)?.why).toBe('noCamp');
  t.undo();
  expect(restOf(t, b)?.why).not.toBe('noCamp');
  // The masters eat what the town eats, and leave when there is nothing.
  const other = atStage(2, 'wheat');
  other.t.startStage(other.b.id, undefined, 'wheat');
  other.b.work!.master = { here: true };
  for (const place of other.t.state.blds)
    for (const good of ['grain', 'bread'] as const) delete place.stock[good];
  granary.stock.grain = 0;
  live(other.t, 2.2);
  expect(restOf(other.t, other.b)?.why).toBe('hunger');
  other.t.state.blds.find(({ kind }) => kind === 'granary')!.stock.grain = 30 * LOAD;
  live(other.t, 4);
  expect(other.b.work!.master?.here ?? other.b.work!.done > 2).toBe(true);
});

test('undo gives back coins and goods of a running stage, and nothing of a finished one', () => {
  const { t, b, store } = atStage(1);
  const before = { money: t.state.money, stone: stockOf(t, 'stone'), brick: stockOf(t, 'brick') };
  t.startStage(b.id);
  live(t, 0.6);
  expect(b.work!.paid).toBeGreaterThan(0);
  const wages = t.state.money + 20 * b.work!.paid! - before.money;
  t.undo();
  expect(b.work!.running).toBe(false);
  expect(t.state.money).toBe(before.money + wages);
  expect(stockOf(t, 'stone')).toBe(before.stone);
  expect(store.stock.brick).toBe(before.brick);
  expect(isWhole(t.state, t.map)).toBe(true);
});

test('from stakes to garland: the whole bronze, and homes near it see it', () => {
  const { t, b, store } = ready();
  const tile = tileAt(t, b.x - 2, b.y);
  const before = beautyAt(t, tile);
  const months: number[] = [];
  for (const { asks } of GREAT.greatBronze.stages) {
    expect(t.startStage(b.id, undefined, asks?.[0])).toBe('');
    const { done } = b.work!;
    const from = t.state.tick;
    while (b.work!.done === done) {
      fill(store);
      t.step();
      t.news.length = 0;
      if (t.state.tick - from > 24 * MONTH) throw new Error(`stage ${done}: ${JSON.stringify(restOf(t, b))}`);
    }
    months.push(Math.round((t.state.tick - from) / MONTH));
  }
  expect(months.reduce((sum, n) => sum + n, 0)).toBeLessThan(24);
  expect(stageNow(b)).toBeUndefined();
  expect(b.work!.answer).toBe('wheat');
  expect(beautyAt(t, tile)).toBe(before + 8);
  expect(t.startStage(b.id)).toBe(STAGE_PROBLEMS.finished);
  expect(startGreat(t, b)).toBe(STAGE_PROBLEMS.finished);
  expect(t.state.blds.some((one: Bld) => one.kind === 'camp' && one.staffed)).toBe(false);
}, 30000);

test('the finished bronze counts the same for a home, for the panel that explains it and for Venus', () => {
  const { t, b } = ready();
  const beside = tileAt(t, b.x - 2, b.y);
  const spot = { kind: 'venus' as const, x: b.x - 4, y: b.y - 1 };
  const seen = () => {
    const now = beautyDetails(t, beside)!;
    expect(now.points).toBe(beautyAt(t, beside));
    return {
      tile: now.points,
      bronze: now.bronze ?? 0,
      venus: beautyBeside(t, spot),
      likes: likesPlace(t, 'venus', spot),
    };
  };
  const before = seen();
  expect(before).toMatchObject({ bronze: 0, likes: false });
  b.work!.done = GREAT.greatBronze.stages.length;
  t.rebuild(true);
  const after = seen();
  expect(after.bronze).toBe(8);
  expect(after.tile).toBe(before.tile + 8);
  // The nearest tile of her ground touches the bronze.
  expect(after.venus).toBeGreaterThanOrEqual(before.venus + 8);
  expect(after.likes).toBe(true);
  expect(placeSays(t, beside)).toContain('The great bronze');
  t.remove(tileAt(t, b.x, b.y));
  expect(seen()).toEqual(before);
});

test('the sign over a work shows what stops it now, and nothing while people build', () => {
  const { t, b, store } = atStage(1);
  Object.assign(store.stock, { stone: LOAD, brick: 0 });
  t.startStage(b.id);
  untilWork(t, b);
  // The first stone is laid. Bricks are asked for later, and nobody waits for them yet.
  expect(peopleAt(t, b)).toBeGreaterThan(0);
  expect(lackingGoods(b).map(([good]) => good)).toContain('brick');
  expect(lackOfWork(t, b)).toBeUndefined();
  live(t, 3);
  expect(restOf(t, b)).toMatchObject({ why: 'goods', good: 'brick' });
  expect(lackOfWork(t, b)).toBe(GOOD_ICONS.brick);
  const other = atStage(1);
  for (const home of other.t.state.blds) if (home.kind === 'plot') home.floors = 0;
  other.t.startStage(other.b.id);
  other.b.work!.got = { stone: LOAD };
  other.t.rebuild();
  expect(restOf(other.t, other.b)?.why).toBe('hands');
  expect(lackOfWork(other.t, other.b)).toBe('hands');
});

test('a save in the middle of a stage goes on the same, and a false one is refused', () => {
  const { t, b } = atStage(2, 'wheat');
  t.startStage(b.id, undefined, 'wheat');
  live(t, 3.3);
  const { town } = loadTown(saveTown(t));
  expect(town?.state).toEqual(t.state);
  expect(compareFuture(t, MONTH)?.wrong).toBeUndefined();
  for (const wrong of [
    { hands: 99 },
    { paid: -1 },
    { when: 'now' },
    { answer: 'king' },
    { master: { here: true, due: 3 } },
    { ticksLeft: 1e9 },
  ]) {
    const lie = structuredClone(t.state);
    Object.assign(lie.blds.find(({ id }) => id === b.id)!.work!, wrong);
    expect(isWhole(lie, t.map), JSON.stringify(wrong)).toBe(false);
  }
  expect(doorsOf(t, b).length).toBeGreaterThan(0);
  expect(CAMP.reach).toBe(24);
});

// The giants have a file of their own.
test('a town may be saved in every moment of every great work', () => {
  for (const kind of GREAT_WORKS.filter((one) => !isGiant(one))) {
    const map = FREE_MAPS.find(({ key }) => GREAT[kind].maps.includes(key))!;
    const { t, near, store, granary } = greatTown({ map, homes: Math.max(40, GREAT[kind].people / 30 + 2) });
    t.state.freePlay!.rank = 4;
    t.state.freePlay!.deeds.push('founded');
    const { x, y } = { x: near[0], y: near[1] };
    if (kind === 'fountainWall') withChannel(t, near);
    if (kind === 'greatSundial') build(t, 'quay', near);
    if (kind === 'roundTomb') {
      t.state.freePlay!.rank = 4;
      const house = build(t, 'elite', near);
      familyArrives(t, house);
      house.house!.level = 3;
    }
    let b: Bld | null = null;
    // The nearest ground that carries it, level or not.
    for (let r = 0; r < t.map.size && !b; r++)
      for (let j = Math.max(0, y - r); j <= y + r && !b; j++)
        for (let i = Math.max(0, x - r); i <= x + r && !b; i++)
          if (!placeProblem(t, kind, i, j)) {
            const gap = gapTo(t, new Set(tilesIn(t, i, j, sizeOf({ kind }))));
            if (gap && (!gap.length || t.pave(gap))) b = t.place(kind, i, j);
          }
    if (!b) throw new Error(`no ground for ${kind}`);
    build(t, 'camp', [b.x, b.y]);
    let seen = 0;
    for (const [i, { asks }] of GREAT[kind].stages.entries()) {
      for (const good of t.rules.goods) if (KEEPS.includes(good)) store.stock[good] = 80;
      t.state.money = 50000;
      expect(t.startStage(b.id, undefined, asks?.[0]), `${kind} ${i}`).toBe('');
      let isOpened = false;
      for (let step = 0; step < 500 && b.work!.running; step++) {
        for (const good of t.rules.goods) if (KEEPS.includes(good)) store.stock[good] = 80;
        for (const home of t.state.blds)
          if (home.kind === 'plot') Object.assign(home, { floors: 3, q: 2, bad: 0, hungry: 0 });
        granary.stock.grain = 100;
        live(t, 0.31);
        if (Object.keys(b.work!.got).length) seen++;
        expect(isWhole(t.state, t.map), `${kind}, stage ${i + 1}: ${JSON.stringify(b.work)}`).toBe(true);
        // Once in each stage it is really saved and opened, and both towns live on. That no load is lost on the way is asked in
        // great-trust.test.ts: here the store is filled again and again.
        if (isOpened || !b.work!.running || partDone(b) < 0.3) continue;
        isOpened = true;
        expect(loadTown(saveTown(t)).town?.state, `${kind}, stage ${i + 1}`).toEqual(t.state);
        expect(compareFuture(t, MONTH / 2)?.wrong, `${kind}, stage ${i + 1}`).toBeUndefined();
      }
      expect(isOpened, `${kind}, stage ${i + 1}`).toBe(true);
      expect(b.work!.done, `${kind}, stage ${i + 1}: ${JSON.stringify([b.work, restOf(t, b)])}`).toBe(i + 1);
    }
    expect(seen).toBeGreaterThan(10);
  }
}, 120000);
const KEEPS = ['stone', 'brick', 'wood', 'clay', 'bronze', 'pottery', 'wine', 'oil', 'cloth', 'marble'];

test('a partner has two loads of stone a year: dearer than an own one, by road only, and the cart carries nothing else', () => {
  for (const map of FREE_MAPS) {
    const { t, store, granary } = greatTown({ map, homes: 14 });
    const sellers = partnersOf(map).filter((one) => mostLoads(t, one, 'stone', 'buy'));
    expect(sellers).toHaveLength(1);
    const [seller] = sellers;
    // Who buys ours sells none, so nobody trades a block in circles.
    expect(mostLoads(t, seller, 'stone', 'sell')).toBe(0);
    expect(GOOD_DEFS.stone.costs!).toBeGreaterThan(2 * GOOD_DEFS.stone.sells!);
    granary.stock.grain = 0;
    t.setOrder(store.id, 'stone', { kind: 'takes', loads: 6 });
    expect(t.setTrade(seller, 'stone', { kind: 'buy', loads: 2 })).toBe('');
    let most = 0;
    live(t, 24, () => {
      t.state.money = 5000;
      for (const { trip } of t.state.walkers) {
        const brings = trip?.stops.filter(({ way }) => way === 'in') ?? [];
        if (brings.some(({ good }) => good === 'stone')) expect(brings).toHaveLength(1);
      }
      most = Math.max(most, t.state.freePlay!.trade.done[seller]?.bought.stone ?? 0);
    });
    expect(most, map.key).toBe(2 * LOAD);
    expect(stockOf(t, 'stone')).toBeGreaterThanOrEqual(2 * LOAD);
    expect(isWhole(t.state, t.map)).toBe(true);
  }
}, 60000);

test('the town hears what opens the next place, and nothing when there is none left', () => {
  const { t, near } = greatTown({ homes: 40 });
  expect(nextPlace(t)).toEqual({ nth: 1, people: WORKS_FOR[0] });
  // Stakes take no place.
  const b = build(t, 'greatBronze', near);
  expect(nextPlace(t)?.nth).toBe(1);
  for (const [i, kind] of (
    ['greatBronze', 'greatTemple', 'circus', 'greatArch', 'fountainWall'] as const
  ).entries()) {
    if (i) t.state.blds.push({ ...structuredClone(b), id: 9000 + i, kind, x: -50, y: -50 });
    t.state.blds.find((one) => one.kind === kind)!.work!.done = 1;
    expect(nextPlace(new Town(t.map, t.state))).toEqual(
      i < 4 ? { nth: i + 2, people: WORKS_FOR[i + 1] } : undefined,
    );
  }
});

test('a work that has only pictures is offered and named nowhere', () => {
  const drawn = readdirSync(join(import.meta.dir, '../art/out/works')).map((file) =>
    file.replace('.json', ''),
  );
  const ours = GREAT_WORKS.map((kind) => artName(kind));
  const later = drawn.filter((name) => !ours.includes(name));
  for (const name of ours) expect(drawn).toContain(name);
  const words = JSON.stringify([
    handbook(MODES.freePlay),
    BUILDING_NAMES,
    GREAT_NAMES,
    GREAT_STAGES,
  ]).toLowerCase();
  // "great_sundial": nobody speaks of a sundial.
  for (const name of later)
    for (const word of name.split('_').filter((one) => !['great', 'round', 'circus', 'forum'].includes(one)))
      expect(words.includes(word), word).toBe(false);
  for (const map of FREE_MAPS) {
    const { t } = greatTown({ map, homes: 110 });
    t.state.freePlay!.rank = 4;
    const tools = freePlayTools(t) as string[];
    for (const kind of GREAT_WORKS)
      expect(tools.includes(kind), `${map.key} ${kind}`).toBe(
        GREAT[kind].maps.includes(map.key) && !isGiant(kind),
      );
    for (const tool of tools) expect(later).not.toContain(artName(tool as Kind));
  }
});

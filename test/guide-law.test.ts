// The law of the guide: who only obeys may be slow, but he is never ruined, and never stands for a year before a sentence that helps nothing.
import { describe, expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { LOAD } from '../src/data/goods';
import { TENTS_WORDS } from '../src/data/text/fire';
import { CLOSE_WORK } from '../src/data/text/freePlay';
import { STREET_WORDS } from '../src/data/text/goodStreet';
import { WAIT_WORDS } from '../src/data/text/story';
import { MONTH } from '../src/data/year';
import { tentsFirst } from '../src/sim/burntPlace';
import type { Free } from '../src/sim/freePlay';
import { openAgain } from '../src/sim/goodStreet';
import { doorsAt, doorsOf, placeProblem, tileAt, tilesBetween, xyOf } from '../src/sim/ground';
import { upkeepRate } from '../src/sim/money';
import { yearAhead } from '../src/sim/outlook';
import { pauseAdvice } from '../src/sim/pauseAdvice';
import { placeThatServes } from '../src/sim/rankActs';
import { wakeAdvice } from '../src/sim/resting';
import { burnDown, rebuildPrice, ruinsOf } from '../src/sim/ruins';
import { wageNow } from '../src/sim/silver';
import { spotFor } from '../src/sim/spots';
import { foundNow, noteSaid, steady } from '../src/sim/steady';
import { guide } from '../src/sim/story';
import { moreOf } from '../src/sim/story/advice';
import { sceneOf } from '../src/sim/story/facts';
import type { Town } from '../src/sim/town';
import type { GuideStep, Kind } from '../src/sim/types';
import { canPayYear, closeAdvice, earnsItsWages, isSpare, yearShort } from '../src/sim/yearPay';
import { familyOf, finishSites, put, runMonths, settlers, valley, village } from './small-valley';

const pottery = () => {
  const t = valley('freePlay');
  settlers(t, 8, 2);
  const [store, pit] = (
    [
      ['store', 10, 17],
      ['claypit', 5, 21],
    ] as [Kind, number, number][]
  ).map(([kind, x, y]) => put(t, kind, x, y));
  store.site = pit.site = 0;
  t.rebuild();
  store.stock.wood = 2 * LOAD;
  return { t, store, pit, house: familyOf(t) };
};

test('who paused the clay pit hears of it when the clay is gone, and where it is', () => {
  const { t, store, pit, house } = pottery();
  house.stock = { wood: LOAD };
  store.stock.clay = 4 * LOAD;
  pit.paused = true;
  expect(wakeAdvice(t)).toBeUndefined();
  store.stock.clay = 0;
  expect(wakeAdvice(t)).toMatchObject({
    task: STREET_WORDS.start('claypit'),
    place: tileAt(t, pit.x, pit.y),
  });
  // Nobody burns anything either, so nobody waits for clay.
  house.paused = true;
  expect(wakeAdvice(t)).toBeUndefined();
  // A partner buys pottery, and there is none. But the kiln has nothing to burn: first the pit, and not the kiln.
  t.state.freePlay!.trade.orders.pisae = { pottery: { kind: 'sell', loads: 1 } };
  expect(wakeAdvice(t)).toMatchObject({ place: tileAt(t, pit.x, pit.y) });
  store.stock.clay = 2 * LOAD;
  expect(wakeAdvice(t)).toMatchObject({ place: tileAt(t, house.x, house.y) });
});

test('a pit does not open and close in turn: who follows each sentence for a while hears of it once', () => {
  const { t, store, pit, house } = pottery();
  const second = put(t, 'claypit', 2, 21);
  second.site = 0;
  t.rebuild();
  t.state.freePlay!.rank = 3;
  t.state.flows.clay = { made: [], used: [40] };
  store.stock.clay = 180;
  house.stock.clay = 20;
  for (const b of [pit, second]) b.staffed = true;
  t.state.money = -60;
  let clicks = 0;
  for (let i = 0; i < 6; i++) {
    const now = pauseAdvice(t) ?? wakeAdvice(t) ?? openAgain({ ...sceneOf(t), t, food: 20 } as Free);
    const b = now && t.bld(t.buildingAt[now.place!]);
    if (b?.kind !== 'claypit') break;
    b.paused = !b.paused;
    clicks++;
  }
  expect(clicks).toBeLessThanOrEqual(1);
  // And what lies beside a pit that rests helps no kiln.
  pit.paused = second.paused = true;
  store.stock.clay = house.stock.clay = 0;
  pit.stock.clay = 57;
  expect(wakeAdvice(t)?.place).toBeDefined();
});

test('"the clay pit is paused" is a task with a place, and no remark', () => {
  const { t, pit } = pottery();
  pit.paused = true;
  const help = moreOf(sceneOf(t), 'clay');
  expect(help).toMatchObject({ why: 'paused', place: tileAt(t, pit.x, pit.y) });
  expect(help.say).toBe('Open the clay pit again.');
});

test('a shop is asked for only where its cart reaches what it sells', () => {
  const t = valley('freePlay');
  const homes = settlers(t, 8, 2);
  const store = put(t, 'store', 8, 21);
  store.site = 0;
  t.rebuild();
  expect(placeThatServes(t, 'goods', homes, 1, true)).toBeDefined();
  expect(placeThatServes(t, 'goods', homes, 1)).toBeUndefined();
  const near = put(t, 'store', 28, 21);
  near.site = 0;
  t.rebuild();
  const place = placeThatServes(t, 'goods', homes, 1)!;
  const doors = doorsAt(t, ...xyOf(t, place), BUILDINGS.goods.size);
  expect(tilesBetween(t, doorsOf(t, near), doors, true)).toBeLessThanOrEqual(BUILDINGS.goods.fetch!);
});

test('a free place beside a street comes before one that needs a new street, if it only has to stand somewhere near', () => {
  const t = valley('freePlay');
  // A row of wells stands at the street, with one gap. Through it, one tile of street would open a place behind them.
  for (let x = 8; x <= 22; x++)
    for (const y of [19, 21]) if (x !== 15 && !placeProblem(t, 'well', x, y)) put(t, 'well', x, y);
  const spot = spotFor(t, 'granary', tileAt(t, 15, 15))!;
  expect(spot.street).toBe(0);
  expect(placeProblem(t, 'granary', ...xyOf(t, spot.tile))).toBeUndefined();
  // Where the ground decides what comes home, a short street may be worth it.
  expect(spotFor(t, 'pigs', tileAt(t, 16, 27))).toBeDefined();
});

/** Two food shops on one street with the same round, and enough coins for a while. */
function twoShops() {
  const t = village('freePlay');
  finishSites(t);
  runMonths(t, 1);
  for (const b of t.state.blds)
    if (b.kind === 'plot') Object.assign(b, { live: true, floors: 2, hungry: -100 });
  t.rebuild();
  return t;
}
test('a town that loses coins hears which shop has no work, and not that shop which feeds somebody alone', () => {
  const t = twoShops();
  const shops = t.state.blds.filter((b) => b.kind === 'food');
  for (const shop of shops) shop.staffed = true;
  const [first, second] = shops;
  // Both walk the same way now.
  second.beats = [...first.beats];
  t.customers.clear();
  const advice = closeAdvice(t)!;
  expect(advice.task).toBe(CLOSE_WORK.twice('food', 3));
  expect(shops.map((b) => tileAt(t, b.x, b.y))).toContain(advice.place!);
  // Who does as he says does not hear the next day that it should open again.
  const rests = t.bld(t.buildingAt[advice.place!])!;
  rests.paused = true;
  expect(isSpare(t, rests)).toBe(true);
  expect(closeAdvice(t)).toBeUndefined();
  // The other one is gone: now it is missed.
  shops.find((b) => b !== rests)!.paused = true;
  expect(isSpare(t, rests)).toBe(false);
});

test('he asks if the chest stays above zero in each month of the next year, with the new wages in it', () => {
  const t = twoShops();
  const { jobs, cost } = BUILDINGS.watch;
  const more = jobs * wageNow(t) + (cost * upkeepRate(t)) / 12;
  const ahead = yearAhead(t).purse.map((coins, month) => coins - t.state.money - more * (month + 1));
  const short = Math.ceil(Math.max(0, -Math.min(...ahead)));
  expect(yearShort(t, 'watch')).toBe(short);
  // The worst month counts, and that is no less than the last one.
  expect(short).toBeGreaterThanOrEqual(Math.ceil(-ahead.at(-1)!));
  // A well costs no wages, and a clay pit brings its own.
  expect(yearShort(t, 'well')).toBe(0);
  expect(earnsItsWages('claypit')).toBe(true);
  expect(canPayYear(t, 'watch')).toBe(t.state.money - cost >= short);
});

test('a family in a tent is a task after a month, and within a year nothing else comes before it', () => {
  const t = twoShops();
  const home = t.state.blds.find((b) => b.kind === 'plot' && b.live)!;
  const { x, y, floors } = home;
  burnDown(t, home);
  const ruin = ruinsOf(t)[0];
  const coins = rebuildPrice(ruin).coins;
  expect(tentsFirst(t)).toBeUndefined();
  ruin.month -= 1;
  const store = t.state.blds.find((b) => b.kind === 'store')!;
  store.stock.wood = 2 * LOAD;
  expect(tentsFirst(t)).toMatchObject({
    id: 'build-again',
    place: tileAt(t, x, y),
    task: TENTS_WORDS.again(coins),
  });
  expect(tentsFirst(t)!.say).toContain(`${floors * 10} people`);
  // Without a coin he waits for a while, and in the end he says what it takes.
  t.state.money = 0;
  expect(tentsFirst(t)).toBeUndefined();
  ruin.month -= 11;
  expect(guide(t)).toMatchObject({ id: 'tents', task: TENTS_WORDS.coins(coins) });
});

describe('one sentence at a time', () => {
  const say = (id: string, task: string, more: Partial<GuideStep> = {}): GuideStep => ({
    id,
    say: '',
    task,
    done: false,
    ...more,
  });
  const [shelf, round] = [say('hunger', 'Check the food on the shelves.'), say('hunger', 'Check the round.')];
  const goal = say('rank-goods', 'Place a pottery shop.', { tool: 'goods', place: 1 });
  /** The clock goes on to the next note, and he finds this to say. */
  const later = (t: Town, ticks: number, now: GuideStep | null) => {
    t.state.tick += ticks;
    noteSaid(t, now);
    return steady(t, now)?.task;
  };

  test('two sentences about the same thing do not take turns, and a month later the other one may come', () => {
    const t = valley('freePlay');
    expect(later(t, 0, shelf)).toBe(shelf.task);
    for (let i = 0; i < 8; i++) expect(later(t, 100, i % 2 ? shelf : round)).toBe(shelf.task);
    expect(later(t, 100, round)).toBe(round.task);
  });
  test('hunger comes at once, and goes before the rest for its month', () => {
    const t = valley('freePlay');
    later(t, 0, goal);
    expect(later(t, 100, shelf)).toBe(shelf.task);
    expect(later(t, 100, goal)).toBe(shelf.task);
  });
  test('what the player does is heard at once, but the sentence of a moment ago does not come back within the month', () => {
    const t = valley('freePlay');
    later(t, 0, goal);
    put(t, 'well', 10, 19);
    const next = say('rank-shrine', 'Place a shrine.', { tool: 'shrine', place: 2 });
    expect(steady(t, next)?.task).toBe(next.task);
    expect(later(t, 100, next)).toBe(next.task);
    put(t, 'well', 12, 19);
    expect(later(t, 100, goal)).toBeUndefined();
    expect(later(t, MONTH, goal)).toBe(goal.task);
  });
  test('what he said is looked at again: too dear by now, also a roof', () => {
    const t = valley('freePlay');
    const pigs = say('hunger', 'Add: pigs.', { offers: [{ tool: 'pigs', place: tileAt(t, 20, 16) }] });
    const other = say('hunger', 'Add: beans.', { good: 'beans' });
    t.state.money = 200;
    later(t, 0, pigs);
    expect(later(t, 100, other)).toBe(pigs.task);
    t.state.money = BUILDINGS.pigs.cost - 1;
    expect(steady(t, other)?.task).toBe(other.task);
    // A roof has its price too.
    const s = twoShops();
    const home = s.state.blds.find((b) => b.kind === 'plot' && b.live)!;
    const place = tileAt(s, home.x, home.y);
    burnDown(s, home);
    const roof = say('build-again', 'Click the burnt home.', { place });
    s.state.money = 500;
    later(s, 0, roof);
    expect(later(s, 100, shelf)).toBe(roof.task);
    s.state.money = rebuildPrice(ruinsOf(s)[0]).coins - 1;
    expect(steady(s, shelf)?.task).toBe(shelf.task);
  });
  test('after an Undo nothing was said yet, so no advice is an echo', () => {
    const u = valley('freePlay');
    u.state.money = 2000;
    later(u, 0, goal);
    put(u, 'well', 10, 19);
    later(u, 100, say('rank-shrine', 'Place a shrine.', { tool: 'shrine', place: 2 }));
    u.undo();
    expect(later(u, 100, goal)).toBe(goal.task);
  });
  test('another aim is another answer, also while the clock stands', () => {
    const t = valley('freePlay');
    let looks = 0;
    const find = () => say(`aim-${looks++}`, 'The port.');
    foundNow(t, find);
    t.state.freePlay!.aim = { past: [], now: { id: 'harbour', since: 0, done: [], held: {} } } as never;
    expect(foundNow(t, find)?.id).toBe('aim-1');
  });
  test('a look changes nothing, and a number waits for the next month', () => {
    const t = valley('freePlay');
    const loses = (n: number) => say('earn', `The town loses ${n} coins a month.`);
    later(t, 0, loses(1));
    for (let i = 0; i < 20; i++) steady(t, i % 2 ? round : goal);
    expect(later(t, 100, loses(13))).toBe(loses(1).task);
    expect(later(t, MONTH, loses(13))).toBe(loses(13).task);
  });
  test('a price is that of today', () => {
    const t = valley('freePlay');
    const costs = (n: number) =>
      say('rank-table', `Buy beans from Cortona for ${n} coins.`, { good: 'beans' });
    later(t, 0, costs(30));
    expect(later(t, 100, costs(32))).toBe(costs(32).task);
  });
  test('the town and its panels look for the words once in a tick, and again after a click', () => {
    const t = valley('freePlay');
    let looks = 0;
    const find = () => {
      looks++;
      return goal;
    };
    for (let i = 0; i < 5; i++) foundNow(t, find);
    expect(looks).toBe(1);
    put(t, 'well', 10, 19);
    foundNow(t, find);
    t.state.money--;
    foundNow(t, find);
    expect(looks).toBe(3);
  });
  test('the builders need no words of his after the first steps', () => {
    const t = valley('freePlay');
    expect(later(t, 0, say('rank-make', 'The clay pit is unfinished.'))).toBeUndefined();
    expect(later(t, 100, say('conduit', WAIT_WORDS.site))).toBe(WAIT_WORDS.site);
  });
});

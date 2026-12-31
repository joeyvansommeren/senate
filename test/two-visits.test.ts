// The boatman at the quay and the wolf at the gate: when they come, who stops, what the lamp and the buckets do, and that a town that
// does not answer goes on as before.
import { expect, test } from 'bun:test';
import { EVENTS, NEWS } from '../src/data/events';
import { FIRE } from '../src/data/fire';
import { LOAD } from '../src/data/goods';
import type { Level } from '../src/data/levels';
import { VALLEY } from '../src/data/maps';
import { scenarioOf } from '../src/data/scenarios';
import { NOTICE_GAP } from '../src/data/story';
import { HARBOUR_WORDS, WOLF_WORDS } from '../src/data/text/visits';
import { BARGE, OX_CART, PARTNER_DEFS } from '../src/data/trade';
import { BOATMAN, WOLF } from '../src/data/visits';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { bargeDocks, eventOf, heardThisMonth, isNewsTrue, stepNews, stepWolfVisit } from '../src/sim/events';
import { fireStage, watchAt } from '../src/sim/fire';
import { freeNoticeNow, stepFreePlay } from '../src/sim/freePlay';
import { doorsOf, placeProblem, tileAt, xyOf } from '../src/sim/ground';
import { bargeSails, boatmanAt, isLampOffered, lampMonth, lightLamp } from '../src/sim/harbour';
import { yearAhead } from '../src/sim/outlook';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { spotFor } from '../src/sim/spots';
import { addNotice, noticeText } from '../src/sim/story/wall';
import { Town } from '../src/sim/town';
import type { Bld, Kind, State } from '../src/sim/types';
import { stopsFor, whoStops, whoWaitsForSnake } from '../src/sim/visits';
import { isWhole } from '../src/sim/whole';
import { areBucketsOffered, callNeighbours, stepBuckets, wolfAt } from '../src/sim/wolf';

const NO_ORDER = { ended: () => undefined, ask: () => undefined };
/** The town begins in March: September of the second year. */
const SEPTEMBER = 18;
/** March of the fourth year, the first month in which the test sets a roof on fire. */
const MARCH = 36;

function town(level: Level = 'roman') {
  const t = new Town(VALLEY, 'freePlay', level);
  t.state.freePlay!.card = -1;
  const dir = VALLEY.start[1] - VALLEY.start[0];
  t.pave(Array.from({ length: 24 }, (_, i) => VALLEY.gate + dir * i));
  t.state.money = 5000;
  return { t, dir };
}
function put(t: Town, kind: Kind, near: number): Bld {
  const spot = spotFor(t, kind, near)!;
  const b = t.place(kind, ...xyOf(t, spot.tile))!;
  b.site = 0;
  b.staffed = true;
  t.rebuild();
  return b;
}
function goTo(t: Town, month: number, tick = NEWS.at) {
  t.state.tick = month * MONTH + tick;
  t.state.freePlay!.trade.year = today(t).year;
}
const book = (t: Town) => t.state.freePlay!.news!.events;

/** The first place on the map that takes this building. */
function anywhere(t: Town, kind: Kind): Bld {
  const { size } = VALLEY;
  const at = (i: number) => [i % size, Math.floor(i / size)] as const;
  const tile = Array.from({ length: size ** 2 }, (_, i) => i).find((i) => !placeProblem(t, kind, ...at(i)))!;
  const b = t.place(kind, ...at(tile))!;
  b.site = 0;
  t.rebuild();
  return b;
}
/** A quay of the valley with a barge that has just touched it. */
function docked(month = SEPTEMBER, level: Level = 'roman') {
  const { t } = town(level);
  const { size } = VALLEY;
  // Streets on each fourth row, and one across that joins them, so that some place at the river has one.
  t.state.money = 1e6;
  const all = Array.from({ length: size ** 2 }, (_, i) => i);
  t.pave(all.filter((i) => Math.floor(i / size) % 4 === 0 || i % size === 8));
  t.state.money = 5000;
  const quay = anywhere(t, 'quay');
  quay.staffed = true;
  goTo(t, month, 100);
  book(t).boatman = { cycle: today(t).year, state: 'waits', at: month, until: month };
  bargeDocks(t, quay);
  return { t, quay };
}

test('a barge can dock while the river rises or the wind blows, but the visitor waits', () => {
  const { t, quay } = docked(SEPTEMBER + 2);
  const month = SEPTEMBER + 13;
  goTo(t, month, 100);
  book(t).boatman = { cycle: today(t).year, state: 'waits', at: month, until: month };
  const free = t.state.freePlay!;
  free.flood = { last: month - 1 };
  bargeDocks(t, quay);
  expect(eventOf(t, 'boatman')?.state).toBe('waits');
  free.flood = {};
  free.storm = { last: month };
  for (const tick of [100, MONTH / 2]) {
    goTo(t, month, tick);
    bargeDocks(t, quay);
    expect(eventOf(t, 'boatman')?.state).toBe('waits');
  }
  goTo(t, month, MONTH - 1);
  bargeDocks(t, quay);
  expect(eventOf(t, 'boatman')?.state).toBe('said');
});

test('he comes with a working quay in the sailing season, once, outside the queue for questions', () => {
  const { t, quay } = docked();
  expect(eventOf(t, 'boatman')).toMatchObject({
    state: 'said',
    at: SEPTEMBER,
    bld: quay.id,
    tick: t.state.tick,
  });
  expect(boatmanAt(t)).toBe(0);
  expect(isWhole(structuredClone(t.state) as State, t.map)).toBe(true);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  expect(heardThisMonth(t)).toBe(false);
  expect(t.state.freePlay!.news!.asked).toBeUndefined();
  goTo(t, SEPTEMBER + 12);
  stepNews(t, NO_ORDER);
  bargeDocks(t, quay);
  expect(eventOf(t, 'boatman')).toMatchObject({ state: 'over', at: SEPTEMBER });
  const { t: other, quay: otherQuay } = docked(SEPTEMBER + 2);
  expect(eventOf(other, 'boatman')?.state).toBe('waits');
  // No barge came before the window closed.
  goTo(other, SEPTEMBER + 3);
  stepNews(other, NO_ORDER);
  expect(eventOf(other, 'boatman')!.state).toBe('skipped');
  // A report that already came and a town using its credit leave the quay scene alone.
  const late = SEPTEMBER + 1;
  goTo(other, late, 100);
  book(other).boatman = { cycle: today(other).year, state: 'waits', at: late, until: late };
  book(other).road = { cycle: today(other).year, state: 'said', at: late, until: late, partner: 'pisae' };
  other.state.freePlay!.news!.asked = late - 1;
  other.state.money = -1;
  otherQuay.paused = true;
  bargeDocks(other, otherQuay);
  expect(eventOf(other, 'boatman')?.state).toBe('waits');
  otherQuay.paused = false;
  bargeDocks(other, otherQuay);
  expect(eventOf(other, 'boatman')?.state).toBe('said');
  expect(other.state.freePlay!.news!.asked).toBe(late - 1);
  expect(lightLamp(other)).toBe('');
  expect(lampMonth(other)).toBe(late + 1);
});

test('the barge waits as long as he holds the rope, and those who stand near look at him', () => {
  const { t, quay } = docked();
  const door = tileAt(t, quay.x, quay.y + 2);
  const walker = { id: 9001, job: 'cart' as const, bld: 0, path: [door, door + 1], i: 0, t: 0, wait: 0 };
  const barge = { ...walker, id: 9002, job: 'barge' as const, bld: quay.id };
  t.state.tick += 25;
  expect(stopsFor(t, walker)).toBe('boatman');
  expect(whoWaitsForSnake(t)).toBeUndefined();
  expect([whoStops(t)!(barge), whoStops(t)!({ ...barge, bld: 0 })]).toEqual([true, false]);
  t.state.tick += BOATMAN.hush[1] - 25;
  expect(whoStops(t)?.(barge)).toBe(false);
  t.state.tick += BOATMAN.scene;
  expect([whoStops(t), boatmanAt(t)]).toEqual([undefined, undefined]);
});

test('a lamp costs coins and brings one barge in November, for the carts, the look ahead and the page', () => {
  const { t, quay } = docked();
  const partner = 'pisae' as const;
  expect(PARTNER_DEFS[partner].hasBarge).toBe(true);
  const NOVEMBER = 2;
  expect([bargeSails(t, 1), bargeSails(t, NOVEMBER), bargeSails(t, 3)]).toEqual([true, false, false]);
  const [money, tick] = [t.state.money, t.state.tick];
  expect(lightLamp(t)).toBe('');
  expect(t.state.money).toBe(money - BOATMAN.coins);
  expect([lampMonth(t), isLampOffered(t)]).toEqual([SEPTEMBER + NOVEMBER, false]);
  expect([bargeSails(t, NOVEMBER), bargeSails(t, 3), bargeSails(t, NOVEMBER + 12)]).toEqual([
    true,
    false,
    false,
  ]);
  // Undo in the same month gives the coins back.
  t.undo();
  expect([t.state.money, lampMonth(t)]).toEqual([money, undefined]);
  lightLamp(t);
  // A month later the oil is bought, and Undo means what the player did before.
  const later = docked().t;
  lightLamp(later);
  goTo(later, SEPTEMBER + 1);
  const { money: left } = later.state;
  later.undo();
  expect(eventOf(later, 'boatman')!.taken).toBe(SEPTEMBER);
  expect(later.state.money).not.toBe(left + BOATMAN.coins);
  t.state.tick = tick;
  // What waits at the quay leaves with the barge, more than a cart can carry.
  t.setTrade(partner, 'pottery', { kind: 'sell', loads: 0 });
  Object.assign(anywhere(t, 'plot'), { live: true, floors: 100 });
  const store = put(t, 'store', t.map.gate);
  store.staffed = true;
  store.stock.pottery = 8 * LOAD;
  const inNovember = () =>
    yearAhead(t)
      .trips.filter((trip) => trip.partner === partner && trip.after === 1)
      .reduce((sum, { units }) => sum + units, 0);
  // October has already passed its sailing day. All four loads still count for November.
  goTo(t, SEPTEMBER + 1, 400);
  t.state.freePlay!.trade.done[partner].sold = {};
  const byLamp = inNovember();
  delete eventOf(t, 'boatman')!.taken;
  expect(byLamp).toBe(BARGE);
  expect(inNovember()).toBe(OX_CART);
  expect(BARGE).toBeGreaterThan(OX_CART);
  eventOf(t, 'boatman')!.taken = SEPTEMBER;
  quay.stock.pottery = 3 * LOAD;
  goTo(t, SEPTEMBER + NOVEMBER, PARTNER_DEFS[partner].comes - 1);
  quay.staffed = true;
  const withoutLamp = new Town(t.map, structuredClone(t.state));
  delete book(withoutLamp).boatman!.taken;
  withoutLamp.step();
  t.step();
  const visited = t.state.walkers.find(({ trip }) => trip?.partner === partner);
  const ordinary = withoutLamp.state.walkers.find(({ trip }) => trip?.partner === partner);
  expect(visited?.job).toBe('barge');
  expect(ordinary?.job).toBe('merchant');
  const promised = (one: typeof visited) => one?.trip?.stops.reduce((sum, stop) => sum + stop.units, 0) ?? 0;
  expect(promised(visited)).toBeGreaterThan(promised(ordinary));
});

test('the lamp brings a November barge on Stern but no December cart', () => {
  for (const level of ['roman', 'stern'] as const) {
    const { t, quay } = docked(SEPTEMBER, level);
    expect(lightLamp(t)).toBe('');
    t.setTrade('pisae', 'pottery', { kind: 'sell', loads: 0 });
    Object.assign(anywhere(t, 'plot'), { live: true, floors: 2 });
    const store = put(t, 'store', t.map.gate);
    quay.staffed = true;
    store.stock.pottery = 4 * LOAD;
    quay.stock.pottery = 4 * LOAD;
    const visitor = (month: number) => {
      const copy = new Town(t.map, structuredClone(t.state));
      goTo(copy, month, PARTNER_DEFS.pisae.comes - 1);
      copy.step();
      return copy.state.walkers.find((w) => w.trip?.partner === 'pisae')?.job;
    };
    expect(visitor(SEPTEMBER + 2)).toBe('barge');
    expect(visitor(SEPTEMBER + 3)).toBe(level === 'stern' ? undefined : 'merchant');
  }
});

test('the winter notice says the November barge can come by the lamp', () => {
  const { t } = docked();
  const plain = docked().t;
  expect(lightLamp(t)).toBe('');
  const winterNotice = (one: Town) => {
    goTo(one, SEPTEMBER + 2, 1);
    stepFreePlay(one, 1);
    const { queue, wall } = one.state.freePlay!;
    return [...wall, ...queue].find(({ key }) => key === 'quayWinter')!;
  };
  const ordinary = winterNotice(plain);
  expect(ordinary.text).toContain('From November to February');
  expect(freeNoticeNow(t, ordinary)).toContain('In November the lamp can bring a barge');
  const withLamp = winterNotice(t);
  expect(withLamp.text).toContain('In November the lamp can bring a barge');
  expect(freeNoticeNow(t, ordinary)).toBe(withLamp.text);
  goTo(t, SEPTEMBER + 4, 1);
  expect(freeNoticeNow(t, ordinary)).toBe(withLamp.text);
  goTo(t, SEPTEMBER + 14, 1);
  expect(freeNoticeNow(t, ordinary)).toBe(ordinary.text);
});

test('the Stern winter road notice names the lit November barge and the months without carts', () => {
  const { t } = docked(SEPTEMBER, 'stern');
  stepFreePlay(t, 100);
  const { queue, wall } = t.state.freePlay!;
  const notice = [...wall, ...queue].find(({ key }) => key.startsWith('winterRoad-'))!;
  expect(notice.text).toContain('Barges stop in November.');
  expect(lightLamp(t)).toBe('');
  const withLamp = freeNoticeNow(t, notice);
  expect(withLamp).toContain('In November the lamp can bring a barge with room for 4 loads.');
  expect(withLamp).toContain('Partner carts stop in December and return in March.');
  goTo(t, SEPTEMBER + 4, 1);
  expect(freeNoticeNow(t, notice)).toBe(withLamp);
  goTo(t, SEPTEMBER + 14, 1);
  expect(freeNoticeNow(t, notice)).toBe(notice.text);
});

/** A home near the gate smells of smoke for the first time, and a well stands in the street. */
function smells({ far = 8, chance = true, level = 'roman' as Level } = {}) {
  const { t, dir } = town(level);
  const near = VALLEY.gate + dir * far;
  put(t, 'well', near);
  const home = put(t, 'plot', near);
  Object.assign(home, { live: true, floors: 1, heat: FIRE.limit, q: 1 });
  goTo(t, MARCH);
  t.state.freePlay!.fire = { month: MARCH, id: home.id };
  // Another start draws another year.
  if (chance) {
    for (let start = 0; start < 99; start++) {
      t.state.freePlay!.start = start;
      delete book(t).wolf;
      stepNews(t, NO_ORDER);
      if (eventOf(t, 'wolf')?.state === 'waits') break;
    }
    goTo(t, MARCH, WOLF.delay);
    stepWolfVisit(t);
  }
  return { t, home };
}

function firstWolfOnStern() {
  const { t, home } = smells({ chance: false, level: 'stern' });
  const free = t.state.freePlay!;
  free.news!.asked = MARCH;
  addNotice(t, free, 'important', 'fire-smell', 'A beam is hot.', tileAt(t, home.x, home.y));
  goTo(t, MARCH, NEWS.at - 1);
  const chance = EVENTS.wolf.chance;
  EVENTS.wolf.chance = 1;
  try {
    t.step();
  } finally {
    EVENTS.wolf.chance = chance;
  }
  return { t, home };
}

test('on Stern the wolf waits for quiet, and the wall speaks while he walks', () => {
  const { t, home } = firstWolfOnStern();
  expect(wolfAt(t)).toBeUndefined();
  const lastThird = MARCH * MONTH + Math.floor((2 * MONTH * 2) / 3);
  while (!wolfAt(t) && t.state.tick < lastThird) t.step();
  expect(t.state.tick).toBeGreaterThanOrEqual(MARCH * MONTH + NOTICE_GAP);
  expect(t.state.tick).toBeLessThan(lastThird);
  expect(wolfAt(t)?.does).toBe('goes');
  const { cycle } = eventOf(t, 'wolf')!;
  expect(noticeText(t, `news-wolf-${cycle}`)).toContain('A wolf came');
  expect(areBucketsOffered(t, home)).toBe(true);
  expect(callNeighbours(t)).toBe('');
  for (let i = 0; i < WOLF.arrives + NEWS.at; i++) t.step();
  expect(fireStage(t, home)).toBeUndefined();
});

test('the wolf misses his chance if the wall stays busy through the first two thirds of the warning', () => {
  const { t } = firstWolfOnStern();
  const free = t.state.freePlay!;
  const lastThird = MARCH * MONTH + Math.floor((2 * MONTH * 2) / 3);
  while (t.state.tick < lastThird) {
    if (!free.queue.length) addNotice(t, free, 'news', 'other-report', 'Look down the street.');
    t.step();
  }
  free.queue = [];
  free.wall = [];
  for (let i = 0; i < NEWS.at; i++) t.step();
  expect(eventOf(t, 'wolf')?.state).toBe('skipped');
  expect(wolfAt(t)).toBeUndefined();
});

test('a late March wolf leaves time to buy buckets through the first news of April on Stern', () => {
  const { t, home } = firstWolfOnStern();
  const { freePlay } = t.state;
  freePlay!.queue = [];
  freePlay!.wall = [
    { key: 'other-report', kind: 'important', text: 'Look down the street.', tick: MARCH * MONTH + 420 },
  ];
  goTo(t, MARCH, 819);
  t.step();
  expect(wolfAt(t)?.does).toBe('goes');
  while (t.state.tick < (MARCH + 1) * MONTH + NEWS.at) t.step();
  expect(wolfAt(t)?.does).toBe('goes');
  expect(callNeighbours(t)).toBe('');
  expect(t.undo()).toBe(true);
  expect(callNeighbours(t)).toBe('');
  for (let i = 0; i < WOLF.arrives + NEWS.at; i++) t.step();
  expect(fireStage(t, home)).toBeUndefined();
});

test('a late popup cannot announce a wolf who has finished walking', () => {
  const { t } = smells();
  const key = `news-wolf-${eventOf(t, 'wolf')!.cycle}`;
  expect(wolfAt(t)).toBeDefined();
  expect(isNewsTrue(t, key)).toBe(true);
  t.state.tick += 2 * WOLF.steps * WOLF.tile + WOLF.looks;
  expect(wolfAt(t)).toBeUndefined();
  expect(isNewsTrue(t, key)).toBe(false);
});

test('a wolf comes only with the first smell of a town, one time in two, and to a door that is near', () => {
  const { t, home } = smells();
  expect(eventOf(t, 'wolf')).toMatchObject({ state: 'said', at: MARCH, bld: home.id });
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  const draws = Array.from({ length: 40 }, (_, start) => {
    const { t } = smells({ chance: false });
    t.state.freePlay!.start = start * 7919;
    stepNews(t, NO_ORDER);
    return eventOf(t, 'wolf')!.state;
  });
  const drawn = draws.filter((state) => state === 'waits').length;
  expect(drawn).toBeGreaterThan(8);
  expect(drawn).toBeLessThan(32);
  // Who had no wolf at the first one never has one.
  const none = smells({ chance: false }).t;
  book(none).wolf = { cycle: today(none).year, state: 'skipped', at: MARCH, until: MARCH };
  goTo(none, MARCH + 30);
  none.state.freePlay!.fire!.month = MARCH + 30;
  stepNews(none, NO_ORDER);
  expect(eventOf(none, 'wolf')!.state).toBe('skipped');
  // The watch swept the first roof before the sign writer looked.
  const cooled = smells({ chance: false }).t;
  cooled.state.freePlay!.fire = { month: MARCH };
  stepNews(cooled, NO_ORDER);
  expect(eventOf(cooled, 'wolf')).toMatchObject({ state: 'skipped', at: MARCH });
});

test('he goes to the door, looks and goes back in this month, and who is near him stops until he has passed', () => {
  const { t, home } = smells();
  const does: string[] = [];
  const stops: boolean[] = [];
  const [door] = doorsOf(t, home);
  const cart = { id: 9001, job: 'cart' as const, bld: 0, path: [door, door + 1], i: 0, t: 0, wait: 0 };
  for (; t.month() === MARCH; t.state.tick++) {
    const wolf = wolfAt(t);
    if (wolf && does.at(-1) !== wolf.does) does.push(wolf.does);
    const isStill = !!whoStops(t)?.(cart);
    if (isStill !== stops.at(-1)) stops.push(isStill);
  }
  expect(does).toEqual(['goes', 'looks', 'returns']);
  expect(stops).toEqual([false, true, false]);
  expect(2 * WOLF.steps * WOLF.tile + WOLF.looks + WOLF.delay).toBeLessThan(MONTH);
});

test('buckets end the smoke when they are there, leave the roof hot, and are taken back only before that', () => {
  const { t, home } = smells();
  const { money } = t.state;
  expect(areBucketsOffered(t, home)).toBe(true);
  expect(callNeighbours(t)).toBe('');
  expect(t.state.money).toBe(money - WOLF.coins);
  expect(fireStage(t, home)).toBe('smell');
  t.undo();
  expect([t.state.money, areBucketsOffered(t, home)]).toEqual([money, true]);
  callNeighbours(t);
  t.state.tick += WOLF.arrives;
  stepBuckets(t);
  expect(fireStage(t, home)).toBeUndefined();
  expect(home.heat).toBe(FIRE.hot);
  expect(t.state.freePlay!.fire).toEqual({ month: MARCH });
  // Undo goes on to what was built before that, and the water stays where it is.
  t.undo();
  expect(eventOf(t, 'wolf')!.taken).toBe(MARCH);
  expect(callNeighbours(t)).toBe(WOLF_WORDS.gone);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
});

for (const why of ['removed', 'watched'] as const) {
  test(`one bucket refund is due when the roof is ${why} before the water comes`, () => {
    const { t, home } = smells();
    expect(callNeighbours(t)).toBe('');
    if (why === 'removed') {
      expect(t.remove(tileAt(t, home.x, home.y))).toBe(true);
    } else {
      watchAt(t, doorsOf(t, home)[0]);
    }
    const paid = t.state.money;
    for (let i = 0; i < WOLF.arrives + NEWS.at; i++) t.step();
    expect(t.state.money - paid).toBeCloseTo(WOLF.coins, 6);
    const free = t.state.freePlay!;
    const reports = () => [...free.queue, ...free.wall].filter(({ text }) => text.includes('60 coins back'));
    expect(reports()).toHaveLength(1);
    const loaded = loadTown(saveTown(t)).town!;
    const balance = loaded.state.money;
    for (let i = 0; i < WOLF.arrives + NEWS.at; i++) loaded.step();
    expect(loaded.state.money).toBeCloseTo(balance, 6);
  });
}

test('loading a town without visits drops a stray bucket settlement report', () => {
  const { t, home } = smells();
  expect(callNeighbours(t)).toBe('');
  watchAt(t, doorsOf(t, home)[0]);
  for (let i = 0; i < NEWS.at; i++) t.step();
  const free = t.state.freePlay!;
  const reports = () => [...free.queue, ...free.wall].filter(({ key }) => key === 'wolf-buckets-settled');
  expect(reports()).toHaveLength(1);
  delete free.visits;
  const old = loadTown(saveTown(t)).town!.state.freePlay!;
  expect([...old.queue, ...old.wall].some(({ key }) => key === 'wolf-buckets-settled')).toBe(false);
});

test('when the paid for roof burns before the buckets arrive, the coins stay spent and the wall says so', () => {
  const { t, home } = smells();
  goTo(t, MARCH, MONTH - 1);
  const ignored = new Town(t.map, structuredClone(t.state));
  expect(callNeighbours(t)).toBe('');
  // Move the fire clock on both copies so that the roof comes down while the buckets are on their way.
  for (const town of [t, ignored]) town.state.freePlay!.fire!.month = MARCH - 3;
  for (let i = 0; i < WOLF.arrives + NEWS.at; i++) {
    t.step();
    ignored.step();
  }
  expect(t.bld(home.id)).toBeUndefined();
  expect(ignored.state.money - t.state.money).toBeCloseTo(WOLF.coins, 6);
  const free = t.state.freePlay!;
  expect([...free.queue, ...free.wall].map(({ text }) => text)).toContain(
    'The roof burnt before the water came. The neighbours kept the 60 coins.',
  );
});

test('buckets paid for on the last day still arrive in the next month', () => {
  const { t, home } = smells();
  goTo(t, MARCH, MONTH - 1);
  expect(callNeighbours(t)).toBe('');
  goTo(t, MARCH + 1);
  stepNews(t, NO_ORDER);
  expect(t.undo()).toBe(true);
  expect(eventOf(t, 'wolf')?.taken).toBeUndefined();
  expect(fireStage(t, home)).toBeDefined();
  const second = smells();
  goTo(second.t, MARCH, MONTH - 1);
  expect(callNeighbours(second.t)).toBe('');
  goTo(second.t, MARCH + 1);
  stepNews(second.t, NO_ORDER);
  goTo(second.t, MARCH + 1, WOLF.arrives);
  stepBuckets(second.t);
  expect(fireStage(second.t, second.home)).toBeUndefined();
  expect(second.home.heat).toBe(FIRE.hot);
});

test('without water, coins or a quay there is no offer, and old towns and scenarios know nobody of them', () => {
  const dry = smells();
  dry.t.state.blds = dry.t.state.blds.filter(({ kind }) => kind !== 'well');
  dry.t.rebuild();
  expect(areBucketsOffered(dry.t, dry.home)).toBe(false);
  const poor = docked().t;
  poor.state.money = poor.creditLimit + 3;
  expect(lightLamp(poor)).toBe(HARBOUR_WORDS.short);
  expect(eventOf(poor, 'boatman')!.taken).toBeUndefined();
  expect(buildScenario(scenarioOf('creditor')).town.state.freePlay!.visits).toBeUndefined();
  const { t } = smells({ chance: false });
  delete t.state.freePlay!.visits;
  const old = loadTown(saveTown(t)).town!;
  expect(old.state.freePlay!.visits).toBeUndefined();
  goTo(old, MARCH);
  stepNews(old, NO_ORDER);
  expect(eventOf(old, 'wolf')).toBeUndefined();
});

test('a save keeps valid visits and drops stray records', () => {
  const broken = (make: () => Town, id: 'boatman' | 'wolf', change: object) => {
    const t = make();
    Object.assign(eventOf(t, id)!, change);
    return loadTown(saveTown(t)).town;
  };
  const quay = () => docked().t;
  const wolf = () => smells().t;
  expect(broken(quay, 'boatman', {})).not.toBeNull();
  expect(broken(wolf, 'wolf', {})).not.toBeNull();
  expect(eventOf(broken(quay, 'boatman', { tick: 1e9 })!, 'boatman')).toBeUndefined();
  expect(eventOf(broken(quay, 'boatman', { bld: 0 })!, 'boatman')).toBeUndefined();
  expect(eventOf(broken(quay, 'boatman', { saved: 1 })!, 'boatman')).toBeUndefined();
  expect(eventOf(broken(wolf, 'wolf', { tick: MARCH * MONTH + 30 })!, 'wolf')).toBeUndefined();
  const extra = quay();
  Object.assign(book(extra), { 'boatman-pisae': { ...book(extra).boatman, partner: 'pisae' } });
  expect(book(loadTown(saveTown(extra)).town!)).toHaveProperty('boatman');
  expect(book(loadTown(saveTown(extra)).town!)).not.toHaveProperty('boatman-pisae');
  const old = quay();
  delete old.state.freePlay!.visits;
  const loaded = loadTown(saveTown(old)).town!;
  expect(loaded.state.freePlay!.visits).toBeUndefined();
  expect(eventOf(loaded, 'boatman')).toBeUndefined();
});

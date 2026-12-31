// The brewer from over the pass: when he asks, what a yes and a no bring, his house, his beer, and what a save may say.
import { expect, test } from 'bun:test';
import { BEER_MONTHS, BREW, BREW_YEAR, BREWER } from '../src/data/beer';
import { BUILDINGS } from '../src/data/buildings';
import { EVENTS, NEWS } from '../src/data/events';
import { LOAD } from '../src/data/goods';
import { COMUM, FREE_MAPS } from '../src/data/maps';
import { BUILDING_CARDS } from '../src/data/text/cards';
import { MONTH } from '../src/data/year';
import { barleyUsed, isBarleyLeft, isTooMuchBarley } from '../src/sim/barleyUse';
import { brewWait, brewYear, granaryForBrewer, hasBrewer } from '../src/sim/brewer';
import { today } from '../src/sim/calendar';
import { isDrySpring, isDryYear } from '../src/sim/drought';
import { answerNews, eventOf, mayAnswer, newsEntries, stepNews } from '../src/sim/events';
import { flow, stockOf, waitOf } from '../src/sim/goods';
import { doorsOf, gapTo, placeProblem, tilesIn, xyOf } from '../src/sim/ground';
import { townFloors } from '../src/sim/hawkers';
import { countPeople } from '../src/sim/homes';
import { yearAhead } from '../src/sim/outlook';
import { sendRound } from '../src/sim/people';
import { burnDown } from '../src/sim/ruins';
import { loadTown, saveTown } from '../src/sim/save';
import { jobsOf } from '../src/sim/staff';
import { freePlayTools } from '../src/sim/story/tools';
import { Town } from '../src/sim/town';
import { mostLoads, setTrade } from '../src/sim/trade';
import type { Bld, Kind, MapDef } from '../src/sim/types';
import { compareFuture, TownLaw } from './law';
import { LAWS } from './laws';
import { during, playWith } from './switches';

playWith({ water: true, fields: true, barley: true, news: true, vines: true });
const NO_ORDER = { ended: () => undefined, ask: () => undefined };
/** May of the third year. */
const MAY = 26;

function near(t: Town, kind: Kind): Bld {
  const [gx, gy] = xyOf(t, t.map.places.family ?? t.map.gate);
  for (let r = 1; r < t.map.size; r++)
    for (let y = Math.max(0, gy - r); y <= Math.min(t.map.size - 1, gy + r); y++)
      for (let x = Math.max(0, gx - r); x <= Math.min(t.map.size - 1, gx + r); x++) {
        if (Math.max(Math.abs(x - gx), Math.abs(y - gy)) !== r) continue;
        const why = placeProblem(t, kind, x, y);
        if (why && why !== 'street' && why !== 'well') continue;
        const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)));
        if (!gap || (gap.length && !t.pave(gap))) continue;
        const b = t.place(kind, x, y);
        if (b) return Object.assign(b, { site: 0 });
      }
  throw new Error(`no place for ${kind}`);
}
/** A town of so many people with barley in its granary. */
function grown({ map = COMUM as MapDef, homes = 11, barley = 200 } = {}) {
  const t = new Town(map, 'freePlay');
  t.state.money = 20000;
  t.state.freePlay!.card = -1;
  t.pause(1, true);
  for (let i = 0; i < homes; i++)
    Object.assign(near(t, 'plot'), { live: true, q: 2, floors: 3, pantry: { bread: 9999, beans: 9999 } });
  const granary = Object.assign(near(t, 'granary'), { staffed: true });
  granary.stock.barley = barley;
  t.rebuild(true);
  t.state.tick = MAY * MONTH + NEWS.at;
  t.state.freePlay!.trade.year = today(t).year;
  t.state.freePlay!.seen.push('order-first');
  // The next town begins its Undo here.
  const now = new Town(t.map, structuredClone(t.state));
  return { t: now, granary: now.bld(granary.id)! };
}
const month = (t: Town, count = 1) => {
  for (let i = 0; i < count; i++) {
    t.state.tick += MONTH;
    t.state.freePlay!.trade.year = today(t).year;
    stepNews(t, NO_ORDER);
  }
};
/** He has asked, and the town said yes. */
function welcomed() {
  const { t, granary } = grown({ homes: 14 });
  stepNews(t, NO_ORDER);
  expect(answerNews(t, 'brewer', true)).toBe(true);
  return { t, granary };
}

test('he comes only to Comum, to 400 people with two loads of barley, and stops at that granary', () => {
  const { t, granary } = grown();
  expect(countPeople(t)).toBeLessThan(BREWER.people);
  expect(granaryForBrewer(t)).toBeUndefined();
  const large = grown({ homes: 14 });
  expect(countPeople(large.t)).toBeGreaterThanOrEqual(BREWER.people);
  expect(granaryForBrewer(large.t)).toBe(large.granary);
  // He does not ask a town that cannot pay for his house.
  large.t.state.money = BREWER.coins - 1;
  expect(granaryForBrewer(large.t)).toBeUndefined();
  large.t.state.money = BREWER.coins;
  expect(granaryForBrewer(large.t)).toBe(large.granary);
  large.granary.stock.barley = BREWER.barley - 1;
  expect(granaryForBrewer(large.t)).toBeUndefined();
  granary.stock.barley = 0;
  for (const map of FREE_MAPS.filter((one) => one !== COMUM)) {
    const other = grown({ map, homes: 14 });
    for (let i = 0; i < 24; i++) month(other.t);
    expect(eventOf(other.t, 'brewer'), map.key).toBeUndefined();
  }
});

test('he waits three months for an answer, on the wall and on the page', () => {
  const { t } = grown({ homes: 14 });
  stepNews(t, NO_ORDER);
  const asked = () => [mayAnswer(t, 'brewer'), newsEntries(t).some(({ id }) => id === 'brewer')];
  expect(eventOf(t, 'brewer')).toMatchObject({ state: 'said', at: MAY, partner: 'clavenna' });
  for (let i = 0; i < 2; i++) {
    expect(asked()).toEqual([true, true]);
    expect(loadTown(saveTown(t)).town).not.toBeNull();
    month(t);
  }
  expect(asked()).toEqual([true, true]);
  month(t);
  expect(asked()).toEqual([false, false]);
  expect(eventOf(t, 'brewer')).toMatchObject({ state: 'over', outcome: 'passed' });
});

test('after a no, or after silence, he comes once more three years later, and then never', () => {
  for (const isSaid of [true, false]) {
    const { t, granary } = grown({ homes: 14 });
    stepNews(t, NO_ORDER);
    if (isSaid) answerNews(t, 'brewer', false);
    let second = 0;
    for (let i = 1; i <= 100; i++) {
      granary.stock.barley = 200;
      month(t);
      if (!second && mayAnswer(t, 'brewerAgain')) second = i;
      expect(mayAnswer(t, 'brewer') && i > 3).toBe(false);
    }
    expect(second).toBeGreaterThanOrEqual(BREWER.again);
    expect(second).toBeLessThanOrEqual(BREWER.again + 14);
    expect(eventOf(t, 'brewerAgain')).toMatchObject({ state: 'over', outcome: 'passed' });
    expect(hasBrewer(t.state.freePlay)).toBe(false);
  }
  // And a yes to the second question is as good as to the first.
  const { t, granary } = grown({ homes: 14 });
  stepNews(t, NO_ORDER);
  answerNews(t, 'brewer', false);
  while (!mayAnswer(t, 'brewerAgain')) {
    granary.stock.barley = 200;
    month(t);
  }
  answerNews(t, 'brewerAgain', true);
  expect(freePlayTools(t)).toContain('brewhouse');
  expect(loadTown(saveTown(t)).town).not.toBeNull();
});

test('only a yes brings the house, the beer and the buyer, and Undo takes them away again', () => {
  const { t } = welcomed();
  expect(freePlayTools(t)).toContain('brewhouse');
  expect(t.rules.goods).toContain('beer');
  expect(mostLoads(t, 'clavenna', 'beer', 'sell')).toBe(2);
  expect(mostLoads(t, 'mediolanum', 'beer', 'sell')).toBe(0);
  t.undo();
  expect(freePlayTools(t)).not.toContain('brewhouse');
  expect(t.rules.goods).not.toContain('beer');
  expect(mostLoads(t, 'clavenna', 'beer', 'sell')).toBe(0);
  expect(placeProblem(t, 'brewhouse', 20, 20)).toBe('closed');
  // And a save cannot have it without him.
  const { t: other } = welcomed();
  near(other, 'brewhouse');
  const save = JSON.parse(saveTown(other));
  expect(loadTown(JSON.stringify(save)).town).not.toBeNull();
  delete save.state.freePlay.news.events.brewer;
  expect(loadTown(JSON.stringify(save)).town).toBeNull();
});

test('his kettle wants water: a well down the street, or the lake', () => {
  const { t } = welcomed();
  let dry: [number, number] | undefined;
  for (let tile = 0; tile < t.map.size ** 2 && !dry; tile++) {
    const [x, y] = xyOf(t, tile);
    if (placeProblem(t, 'brewhouse', x, y) === 'well') dry = [x, y];
  }
  expect(dry).toBeDefined();
  const [x, y] = dry!;
  const own = tilesIn(t, x, y, BUILDINGS.brewhouse.size);
  // A well on one of the tiles around it that also touches the street.
  let well: Bld | null = null;
  for (let b = y - 4; b <= y + 5 && !well; b++)
    for (let a = x - 4; a <= x + 5 && !well; a++)
      if (!own.includes(b * t.map.size + a) && !placeProblem(t, 'well', a, b)) well = t.place('well', a, b);
  expect(well).not.toBeNull();
  expect(placeProblem(t, 'brewhouse', x, y)).toBe('well');
  well!.site = 0;
  expect(placeProblem(t, 'brewhouse', x, y)).toBeUndefined();
  const house = Object.assign(t.place('brewhouse', x, y)!, { site: 0, staffed: true });
  while (today(t).month !== 10) t.step();
  house.staffed = true;
  expect(brewWait(t, house)?.why).not.toBe('land');
  well!.site = 1;
  expect(brewWait(t, house)?.why).toBe('land');
});

test('he brews from October to March, a load at a time, from barley and wood', () => {
  const { t, granary } = welcomed();
  const store = Object.assign(near(t, 'store'), { staffed: true });
  store.stock.wood = 40;
  const house = near(t, 'brewhouse');
  t.rebuild(true);
  const law = new TownLaw(t, LAWS);
  const live = (until: number) => {
    do {
      house.staffed = store.staffed = granary.staffed = true;
      t.step();
      t.news.length = 0;
      expect(law.check()).toEqual([]);
    } while (today(t).month !== until);
  };
  expect(jobsOf(t, house)).toBe(0);
  expect(waitOf(t, house).why).toBe('rest');
  live(10);
  // His barley came in summer already.
  expect(house.stock.barley).toBeGreaterThanOrEqual(BREW.needs.barley!);
  expect(stockOf(t, 'beer')).toBe(0);
  expect(jobsOf(t, house)).toBe(BUILDINGS.brewhouse.jobs);
  const barley = flow(t, 'barley').used;
  live(5);
  const { made } = flow(t, 'beer');
  expect(made).toBeGreaterThanOrEqual(3 * LOAD);
  expect(made).toBeLessThanOrEqual(5 * LOAD);
  expect(flow(t, 'barley').used - barley).toBeGreaterThanOrEqual(made - 1);
  expect(jobsOf(t, house)).toBe(house.fire ? BUILDINGS.brewhouse.jobs : 0);
  expect(compareFuture(t, 2 * MONTH)?.wrong).toBeUndefined();
}, 30000);

test('Plain and Decent homes drink it, and it makes the next loss wait a month', () => {
  const { t } = welcomed();
  const shop = near(t, 'food');
  t.rebuild(true);
  expect(shop.beats.length).toBeGreaterThan(0);
  shop.stock = { beer: 20 };
  sendRound(t, shop, 0);
  const [hawker] = t.state.walkers.filter((w) => w.bld === shop.id && w.job === 'round');
  expect(hawker?.carry).toBe('beer');
  const homes = () => t.state.blds.filter((b) => b.kind === 'plot');
  for (let i = 0; i < 2 * MONTH; i++) t.step();
  const drank = homes().filter((b) => b.beer);
  expect(drank.length).toBeGreaterThan(0);
  expect(drank.every((b) => b.beer! <= BEER_MONTHS && b.q > 0 && b.q <= 2)).toBe(true);
});

test('the look ahead knows his beer and the coins of Clavenna', () => {
  const { t, granary } = welcomed();
  const store = Object.assign(near(t, 'store'), { staffed: true });
  Object.assign(store.stock, { wood: 40, beer: 40 });
  const house = Object.assign(near(t, 'brewhouse'), { staffed: true });
  granary.stock.barley = 400;
  t.rebuild(true);
  house.staffed = store.staffed = granary.staffed = true;
  expect(setTrade(t, 'clavenna', 'beer', { kind: 'sell', loads: 0 })).toBe('');
  const trips = yearAhead(t).trips.filter(({ good }) => good === 'beer');
  expect(trips.reduce((sum, { units }) => sum + units, 0)).toBeGreaterThanOrEqual(2 * LOAD);
});

test('a town from before him, and one without barley, never hears of him', () => {
  during({ barley: false }, () => {
    const { t } = grown({ homes: 14, barley: 0 });
    for (let i = 0; i < 20; i++) month(t);
    expect(eventOf(t, 'brewer')?.state ?? 'skipped').toBe('skipped');
    expect(t.rules.goods).not.toContain('beer');
  });
});

test('in random towns no unit of barley, wood or beer is lost, and a save lives on as the town does', () => {
  for (let seed = 1; seed <= 6; seed++) {
    let last = seed * 7919;
    const roll = (n: number) => {
      last = (Math.imul(last, 1664525) + 1013904223) >>> 0;
      return Math.floor((last / 2 ** 32) * n);
    };
    const { t, granary } = welcomed();
    const store = near(t, 'store');
    store.stock = { wood: 80, beer: 20 };
    granary.stock.barley = 300;
    t.rebuild(true);
    const law = new TownLaw(t, LAWS);
    const houses = () => t.state.blds.filter((b) => b.kind === 'brewhouse');
    const some = <T>(list: T[]) => list[roll(list.length)];
    const ready = (kind: Kind) => {
      near(t, kind);
      t.rebuild(true);
    };
    const moves: Record<string, () => unknown> = {
      house: () => houses().length < 3 && ready('brewhouse'),
      shop: () => t.state.blds.filter((b) => b.kind === 'food').length < 3 && ready('food'),
      raze: () => houses().length > 1 && t.remove(some(houses()).y * t.map.size + some(houses()).x),
      burn: () => {
        const b = some(houses().filter((one) => !one.site));
        if (b && !roll(3)) burnDown(t, b);
      },
      pause: () => houses().length && t.pause(some(houses()).id, !!roll(2)),
      street: () => houses().length && t.remove(some(doorsOf(t, some(houses())))),
      sell: () => setTrade(t, 'clavenna', 'beer', { kind: roll(4) ? 'sell' : 'none', loads: 0 }),
      orders: () =>
        t.setOrder(store.id, 'beer', {
          kind: some(['takes', 'fetches', 'refuses', 'clears'] as const),
          loads: roll(8),
        }),
      undo: () => t.undo(),
    };
    moves.house();
    moves.shop();
    for (let step = 0; step < 24; step++) {
      const what = some(Object.keys(moves));
      moves[what]();
      t.news.length = 0;
      // The laws look after the player too, and not only after time.
      expect(law.check(true), `seed ${seed}, step ${step}, ${what}`).toEqual([]);
      const until = roll(3) ? roll(90) : roll(4 * MONTH);
      for (let i = 0; i < until; i++) {
        t.step();
        t.news.length = 0;
        const wrong = law.check();
        if (wrong.length) throw new Error(`seed ${seed}, step ${step}, ${what}: ${wrong}`);
      }
      expect(law.check(true), `seed ${seed}, step ${step}, ${what}`).toEqual([]);
    }
    expect(compareFuture(t, MONTH)?.wrong, `seed ${seed}`).toBeUndefined();
  }
}, 60000);

test('no trouble is told in a dry spring, and the brewer comes when it is over', () => {
  during({ drought: true }, () => {
    const { t, granary } = grown({ homes: 14 });
    // A town whose third spring stays dry.
    for (let i = 0; !isDryYear(t, 2); i++) t.state.freePlay!.start = i;
    let heard = 0;
    for (let i = 0; i < 4; i++) {
      t.state.freePlay!.drought = isDryYear(t, Math.floor(t.month() / 12)) ? { first: 25, last: 25 } : {};
      granary.stock.barley = 200;
      stepNews(t, NO_ORDER);
      for (const { id, event } of newsEntries(t))
        if (event.at === t.month() && !EVENTS[id].helps) {
          heard++;
          expect(isDrySpring(t), id).toBe(false);
        }
      t.state.tick += MONTH;
      t.state.freePlay!.trade.year = today(t).year;
    }
    expect(heard).toBeGreaterThan(0);
  });
});

test('his card and his panel name the same loads and coins as the rules', () => {
  const { t } = welcomed();
  expect(brewYear(t)).toEqual({ barley: 4, beer: 4, costs: 15, sold: 2, earns: 160 });
  const { about } = BUILDING_CARDS.brewhouse!;
  for (const part of ['up to 4 loads', 'costs 15 coins', 'pays 160 for two loads'])
    expect(about).toContain(part);
});

test('a town that is poor all year is asked in the next one', () => {
  const { t, granary } = grown({ homes: 14 });
  t.state.money = 0;
  for (let i = 0; i < 6; i++) {
    stepNews(t, NO_ORDER);
    expect(mayAnswer(t, 'brewer')).toBe(false);
    month(t);
  }
  t.state.money = BREWER.coins;
  let waited = 0;
  while (!mayAnswer(t, 'brewer') && waited < 24) {
    granary.stock.barley = 200;
    month(t);
    waited++;
  }
  expect(waited).toBeLessThanOrEqual(12);
});

// ---------- what the review found ----------
const opens = (t: Town) => !!loadTown(saveTown(t)).town;
const beerIn = (t: Town) => /beer/.test(JSON.stringify([t.state.blds, t.state.freePlay!.trade]));

test('Undo of the order keeps the yes, and Undo of the yes takes everything of beer with it', () => {
  const { t } = welcomed();
  const store = near(t, 'store');
  t.rebuild(true);
  t.setTrade('clavenna', 'beer', { kind: 'sell', loads: 0 });
  t.setOrder(store.id, 'beer', { kind: 'refuses', loads: 0 });
  expect(opens(t)).toBe(true);
  t.undo();
  expect(store.orders?.beer).toBeUndefined();
  t.undo();
  // Only the last thing goes: the order. The yes stands.
  expect(t.state.freePlay!.trade.orders.clavenna.beer).toBeUndefined();
  expect(hasBrewer(t.state.freePlay)).toBe(true);
  expect(opens(t)).toBe(true);
  // The store and its street go, and then the yes.
  for (let i = 0; i < 6 && hasBrewer(t.state.freePlay); i++) t.undo();
  expect(hasBrewer(t.state.freePlay)).toBe(false);
  expect(beerIn(t)).toBe(false);
  expect(opens(t)).toBe(true);
  // The same for orders that no Undo knows of.
  const other = welcomed().t;
  setTrade(other, 'clavenna', 'beer', { kind: 'sell', loads: 0 });
  other.undo();
  expect(beerIn(other)).toBe(false);
  expect(opens(other)).toBe(true);
  for (let i = 0; i < 50; i++) other.step();
});

test('a town that has beer cannot take back the yes', () => {
  const { t } = welcomed();
  t.state.blds.find((b) => b.kind === 'plot')!.beer = 6;
  t.undo();
  expect(hasBrewer(t.state.freePlay)).toBe(true);
  expect(opens(t)).toBe(true);
});

test('a save with orders for a good that its town does not know opens without them', () => {
  const { t } = grown({ homes: 14 });
  const store = near(t, 'store');
  t.rebuild(true);
  const save = JSON.parse(saveTown(t));
  const { trade } = save.state.freePlay;
  trade.orders.clavenna.beer = { kind: 'sell', loads: 0 };
  trade.before = [{ partner: 'clavenna', good: 'beer', kind: 'sell', loads: 0, month: 26 }];
  save.state.blds.find((b: Bld) => b.id === store.id).orders = { beer: { kind: 'takes', loads: 2 } };
  const { town } = loadTown(JSON.stringify(save));
  expect(town).not.toBeNull();
  expect(beerIn(town!)).toBe(false);
  expect(town!.state.freePlay!.trade.before).toBeUndefined();
  // Beer itself is no order. A town that never had a brewer cannot have it.
  save.state.blds.find((b: Bld) => b.id === store.id).stock.beer = 5;
  expect(loadTown(JSON.stringify(save)).town).toBeNull();
});

test('the second visit waits until the town can receive him, and comes once', () => {
  const { t, granary } = grown({ homes: 14 });
  stepNews(t, NO_ORDER);
  answerNews(t, 'brewer', false);
  t.state.money = 0;
  granary.stock.barley = 0;
  // Years without coins and barley.
  for (let i = 0; i < 80; i++) {
    month(t);
    expect(mayAnswer(t, 'brewerAgain')).toBe(false);
  }
  expect(opens(t)).toBe(true);
  t.state.money = 20000;
  granary.stock.barley = 200;
  let waited = 0;
  while (!mayAnswer(t, 'brewerAgain') && waited < 12) {
    month(t);
    waited++;
  }
  expect(waited).toBeLessThan(6);
  let visits = 0;
  for (let i = 0; i < 60; i++) {
    granary.stock.barley = 200;
    if (eventOf(t, 'brewerAgain')?.at === t.month()) visits++;
    month(t);
  }
  expect(visits).toBeLessThanOrEqual(1);
  expect(mayAnswer(t, 'brewerAgain')).toBe(false);
});

test('a winter has four kettles and never five', () => {
  const { t, granary } = welcomed();
  const store = Object.assign(near(t, 'store'), { staffed: true });
  store.stock.wood = 80;
  const house = near(t, 'brewhouse');
  t.rebuild(true);
  const winters: number[] = [];
  let made = 0;
  for (let i = 0; i < 40 * MONTH; i++) {
    house.staffed = store.staffed = granary.staffed = true;
    granary.stock.barley = 200;
    // Nothing stops him: his beer goes at once.
    const before = house.stock.beer ?? 0;
    t.step();
    t.news.length = 0;
    if ((house.stock.beer ?? 0) > before) made++;
    for (const b of t.state.blds) delete b.stock.beer;
    if (today(t).month === 7 && t.state.tick % MONTH === 0) {
      winters.push(made);
      made = 0;
    }
  }
  expect(winters.slice(1)).toEqual([4, 4, 4]);
  expect(BREW_YEAR.beer).toBe(4);
}, 60000);

test('who sows more barley than the town uses hears it before the click, and once when it lies there', () => {
  // All these homes eat bread, so nobody cooks.
  const { t, granary } = grown({ homes: 14, barley: 0 });
  expect(townFloors(t).grain).toBe(0);
  expect(barleyUsed(t)).toBe(0);
  expect(isTooMuchBarley(t, 8)).toBe(true);
  const { t: brewing } = welcomed();
  near(brewing, 'brewhouse');
  brewing.rebuild(true);
  expect(barleyUsed(brewing)).toBe(BREW_YEAR.barley * LOAD);
  expect(isTooMuchBarley(brewing, 4 * LOAD)).toBe(false);
  expect(isTooMuchBarley(brewing, 4 * LOAD + 8)).toBe(true);
  // A good store is no reason to speak.
  granary.stock.barley = 6 * LOAD;
  expect(isBarleyLeft(t)).toBe(false);
  granary.stock.barley = 10 * LOAD;
  expect(isBarleyLeft(t)).toBe(true);
  const seen = () => t.state.freePlay!.seen.includes('barleyLeft');
  for (let i = 0; i < 6 * MONTH && !seen(); i++) {
    granary.stock.barley = 10 * LOAD;
    t.step();
  }
  expect(seen()).toBe(true);
});

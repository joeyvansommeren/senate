// The town council: when it asks, what it may ask for, what an answer changes, and what each of the three remembers.
import { expect, setDefaultTimeout, test } from 'bun:test';
import { WORDS } from '../src/data/beauty';
import { BUILDINGS } from '../src/data/buildings';
import { COUNCIL, COUNCIL_MEMBERS, COUNCIL_WANTS, SAME_KIND, STAGE_WORKS } from '../src/data/council';
import { LOAD } from '../src/data/goods';
import { YIELDS } from '../src/data/land';
import { FREE_MAPS } from '../src/data/maps';
import { STORY_EVERY } from '../src/data/story';
import { COUNCIL_NAMES, COUNCIL_NOTICES, COUNCIL_WORDS, councilAsk } from '../src/data/text';
import { ORDERS } from '../src/data/townOrder';
import { ALTAR, WORKS } from '../src/data/works';
import { MONTH } from '../src/data/year';
import { beautyOf, beautyWord } from '../src/sim/beauty';
import { buildDesign } from '../src/sim/beautyBuildings';
import { piecesOf } from '../src/sim/beautyLayout';
import { proposeLine } from '../src/sim/beautyPlans';
import { canOffer, hallPlan, isTime } from '../src/sim/bigPlans';
import {
  callCouncil,
  canCall,
  councilOf,
  doCouncilWork,
  offerOf,
  refuseCouncil,
  stepCouncil,
  stonesOf,
} from '../src/sim/council';
import { COUNCIL_WORKS } from '../src/sim/councilWorks';
import { crossingsOf } from '../src/sim/crossingLine';
import { warningOf } from '../src/sim/fire';
import { isFreeNoticeTrue } from '../src/sim/freePlay';
import { doorsAt, doorsOf, gapTo, stepsAround, tileAt, tilesIn, xyOf } from '../src/sim/ground';
import { losersOf } from '../src/sim/land';
import { loadTown, saveTown } from '../src/sim/save';
import { spotFor } from '../src/sim/spots';
import { wall } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { nextOrder } from '../src/sim/townOrder';
import type {
  Council,
  CouncilAsk,
  CouncilMember,
  CouncilWork,
  Kind,
  State,
  TownOrder,
} from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { river } from './crossing-town';
import { freeTown } from './free-town';
import { Steward, TRADES } from './players/steward';
import { during, OLD_MONEY } from './switches';

setDefaultTimeout(60000);
const [VALLEY] = FREE_MAPS;
const copyOf = (t: Town) => new Town(t.map, structuredClone(t.state) as State);

/** A large town of the test player on the day before the council sits for the first time. */
function dayBefore(plan: keyof typeof TRADES) {
  // These fixtures are for council rules alone, and what the council wants depends on every coin. The shared turn is exercised in favours.test.ts.
  const player = during(
    { favours: false, shore: false, ...OLD_MONEY },
    () => new Steward(VALLEY!, TRADES[plan], { hearsCouncil: false }, 'roman'),
  );
  const { t } = player;
  while (!councilOf(t)) {
    if (t.state.tick % player.ways.pause === 0) player.act();
    t.step();
    t.news.length = 0;
  }
  return t;
}
const START = dayBefore('wheat');
/** This one lacks a garden before all else. */
const PLAIN = dayBefore('mixed');
/** Goes on without a player until the council has this state. */
function until(t: Town, state: Council['state'], months = 14) {
  for (let i = 0; i < months * MONTH && councilOf(t)!.state !== state; i++) {
    t.step();
    t.news.length = 0;
    // An order of a partner waits for nobody here.
    const { order } = t.state.freePlay!;
    if (order?.state === 'asked') order.state = 'refused';
  }
  expect(councilOf(t)!.state).toBe(state);
  return councilOf(t)!;
}
/** Without a full chest they wait for the next year. */
function nextYear(t: Town) {
  const council = councilOf(t)!;
  for (let i = 0; i < 14 * MONTH && council.state !== 'asked'; i++) {
    t.state.money = COUNCIL.rich.coins - 100;
    t.step();
    t.news.length = 0;
    const { order } = t.state.freePlay!;
    if (order?.state === 'asked') order.state = 'refused';
  }
  expect(council.state).toBe('asked');
  return council;
}
const asked = () => {
  const t = copyOf(PLAIN);
  t.state.money = 3000;
  until(t, 'asked');
  return t;
};
const ASKED = asked();

test('nobody asks before the rank with a council, and one rank earlier there is only a word', () => {
  const t = copyOf(START);
  const book = t.state.freePlay!;
  delete book.council;
  book.rank = COUNCIL.rank - 1;
  book.seen = book.seen.filter((key) => key !== 'council-early');
  book.queue = [];
  t.state.tick = Math.floor(t.state.tick / MONTH) * MONTH + COUNCIL.sitsAt;
  t.state.money = 1000;
  stepCouncil(t);
  stepCouncil(t);
  expect(book.queue.map(({ text }) => text)).toEqual([COUNCIL_NOTICES.early]);
  expect(book.council).toBeUndefined();
});

test('the first question comes soon, with one reason, a price and a place, and costs nothing', () => {
  const { asks } = councilOf(ASKED)!;
  expect(asks).toHaveLength(1);
  const offer = offerOf(ASKED, asks[0])!;
  expect(offer.why).toBe('');
  expect(offer.gives).not.toBe('');
  expect(ASKED.state.money - offer.coins).toBeGreaterThanOrEqual(COUNCIL.keeps);
  expect(ASKED.state.freePlay!.wall.concat(ASKED.state.freePlay!.queue).map(({ text }) => text)).toContain(
    COUNCIL_NOTICES.first(asks[0]),
  );
});

test('"we do it" builds what was promised, and then there is a sentence, a stone and a line in the annals', () => {
  const t = copyOf(ASKED);
  // The rank, the growth and the deeds of this year have their lines already.
  const book = t.state.freePlay!;
  // So have a thousand people and the first barge: the town may see them in the same year.
  book.annals!.at(-1)!.line = 'municipium';
  book.annals!.at(-2)!.line = 'thousand';
  book.annals!.at(-3)!.line = 'barge';
  for (const list of [book.wall, book.queue]) for (const notice of list) notice.key = '';
  const [ask] = councilOf(t)!.asks;
  const offer = offerOf(t, ask)!;
  const word = (town: Town) =>
    town.state.blds
      .filter((b) => b.kind === 'plot' && b.live)
      .map((b) => WORDS.indexOf(beautyWord(beautyOf(town, b))));
  const [before, money] = [word(t), t.state.money];
  expect(doCouncilWork(t, 0)).toBe('');
  expect(money - t.state.money).toBeCloseTo(offer.coins, 5);
  expect(councilOf(t)!.state).toBe('taken');
  expect(ask.work).toBe('garden');
  expect(word(t).filter((now, i) => now > before[i]).length).toBe(offer.worth);
  const council = until(t, 'done', 2);
  expect(council.memory[ask.member]?.got).toBe('done');
  expect(stonesOf(t).map(({ member, work }) => [member, work])).toEqual([[ask.member, ask.work]]);
  for (let i = 0; i < MONTH; i++) t.step();
  expect(wall(t).map(({ text }) => text)).toContain(COUNCIL_NOTICES.done(ask));
  // The page of the January that comes after it, whenever the year ends.
  const years = book.annals!.length;
  while (book.annals!.length === years) t.step();
  expect(book.annals![years].line).toBe('councilGarden');
});

test('"not this year" costs nothing, can still become a yes, and is remembered', () => {
  const t = copyOf(ASKED);
  const { money } = t.state;
  refuseCouncil(t);
  expect([councilOf(t)!.state, t.state.money]).toEqual(['refused', money]);
  const yes = copyOf(t);
  expect(doCouncilWork(yes, 0)).toBe('');
  const [{ member }] = councilOf(t)!.asks;
  until(t, 'asked');
  expect(councilOf(t)!.memory[member]?.got).toBe('refused');
  // Somebody else has a turn now.
  expect(councilOf(t)!.asks[0].member).not.toBe(member);
});

test('Undo opens the question again, and what the player builds in a place of his own is an answer too', () => {
  const t = copyOf(ASKED);
  expect(doCouncilWork(t, 0)).toBe('');
  t.undo();
  until(t, 'asked', 1);
  const [ask] = councilOf(t)!.asks;
  // The same garden, but by hand.
  const ids = COUNCIL_WORKS[ask.work].build(t, ask);
  expect(ids.length).toBeGreaterThan(0);
  expect(until(t, 'taken', 1).made.length).toBeGreaterThanOrEqual(COUNCIL.pieces);
});

test('undo of the second wish leaves a question that can be saved, also when only the first wish stays', () => {
  const t = copyOf(ASKED);
  doCouncilWork(t, 0);
  until(t, 'done', 2);
  const council = nextYear(t);
  expect(council.asks).toHaveLength(2);
  expect(doCouncilWork(t, 1)).toBe('');
  t.undo();
  until(t, 'asked', 1);
  council.asks.pop();
  expect(council.chosen).toBe(0);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  // A save from before this repair still points at the second wish.
  council.chosen = 1;
  expect(councilOf(loadTown(saveTown(t)).town!)!.chosen).toBe(0);
});

test('two ask, one gets it, and the other one remembers who did', () => {
  const t = copyOf(ASKED);
  doCouncilWork(t, 0);
  until(t, 'done', 2);
  const council = nextYear(t);
  expect(council.asks).toHaveLength(2);
  const [one, other] = council.asks;
  expect(one.member).not.toBe(other.member);
  expect(one.work).not.toBe(other.work);
  expect(doCouncilWork(t, 1)).toBe('');
  until(t, 'done');
  expect(councilOf(t)!.memory[one.member]).toMatchObject({ got: 'passed', other: other.member });
  // After that the player may ask for one more wish, and who waited goes first.
  expect(canCall(t)).toBe(true);
  // One question at a time: a partner waits for his answer.
  t.state.freePlay!.order = {
    ...{ partner: 'cortona', good: 'pottery', units: 40, sent: 0, due: t.month() + 9, state: 'asked' },
  };
  expect(canCall(t)).toBe(false);
  delete t.state.freePlay!.order;
  t.state.money = 3000;
  expect(callCouncil(t)).toBe(true);
  expect(councilOf(t)!.asks.map(({ member }) => member)).toEqual([one.member]);
  expect(canCall(t)).toBe(false);
});

test('an empty chest, a debt and an open letter keep the council silent', () => {
  const silent = (change: (t: Town) => void) => {
    const t = copyOf(START);
    t.state.tick = (Math.floor(t.state.tick / MONTH) + 2) * MONTH + COUNCIL.sitsAt;
    t.state.freePlay!.queue = [];
    t.state.freePlay!.order!.state = 'done';
    t.state.money = 3000;
    change(t);
    stepCouncil(t);
    return councilOf(t)!.state === 'quiet';
  };
  expect(silent(() => {})).toBe(false);
  expect(silent((t) => (t.state.money = COUNCIL.keeps))).toBe(true);
  expect(silent((t) => (t.state.money = -1))).toBe(true);
  const fireAgo = (months: number) => (t: Town) => {
    // The fire book dates the first warning. The roof falls a month after the flames appear.
    const free = t.state.freePlay!;
    free.fire = { month: t.month() - months - warningOf(free) - 1, burnt: 1 };
  };
  expect(silent(fireAgo(1))).toBe(true);
  expect(silent(fireAgo(COUNCIL.afterFire - 1))).toBe(true);
  expect(silent(fireAgo(COUNCIL.afterFire))).toBe(false);
  expect(silent((t) => (t.state.freePlay!.order!.state = 'asked'))).toBe(true);
});

test('a council work that was removed waits for a neighbour to finish asking', () => {
  const t = copyOf(ASKED);
  const council = councilOf(t)!;
  Object.assign(council, { state: 'taken', made: [0] });
  const asked = t.month();
  t.state.freePlay!.favours = {
    now: { id: 'winter', state: 'asked', asked, due: asked + 6, wants: 5 },
    past: [],
  };
  stepCouncil(t);
  expect(council.state).toBe('taken');
  delete t.state.freePlay!.favours.now;
  stepCouncil(t);
  expect(council.state).toBe('asked');
});

test('where homes are hungry nobody asks for a garden: a food shop, or nothing', () => {
  const t = copyOf(START);
  t.state.tick = (Math.floor(t.state.tick / MONTH) + 2) * MONTH + COUNCIL.sitsAt;
  Object.assign(t.state.freePlay!, { queue: [] });
  t.state.freePlay!.order!.state = 'done';
  t.state.money = 3000;
  for (const home of t.state.blds.filter((b) => b.live).slice(0, COUNCIL.hungry)) home.hungry = 1;
  stepCouncil(t);
  expect(councilOf(t)!.asks.every(({ work }) => work === 'food')).toBe(true);
});

const PLAN = { homes: 40, makers: [], granaries: 1, stores: 1, bakeries: 0, kilns: 0 };
test('fountains, baths and the watch go where homes miss them, and those homes get them', () => {
  for (const work of ['fountain', 'baths', 'watch'] as const) {
    const t = freeTown(VALLEY!, PLAN);
    t.setAuto(true);
    for (const b of [...t.state.blds]) if (b.kind === work) t.remove(b.y * t.map.size + b.x);
    for (const b of t.state.blds) if (b.kind === 'plot') Object.assign(b, { live: true, floors: 3, q: 2 });
    t.rebuild();
    const [best] = COUNCIL_WORKS[work].find(t);
    expect(best, work).toBeDefined();
    const { worth, coins } = COUNCIL_WORKS[work].offer(t, best)!;
    expect(worth).toBeGreaterThanOrEqual(COUNCIL.homes.building);
    const { money } = t.state;
    expect(COUNCIL_WORKS[work].build(t, best)).toHaveLength(1);
    expect(money - t.state.money).toBe(coins);
  }
});

test('they ask for a food shop only where a cart can fill it, and thank for it when food lies in it', () => {
  const t = freeTown(VALLEY!, PLAN);
  t.setAuto(true);
  for (const b of [...t.state.blds]) if (b.kind === 'food') t.remove(b.y * t.map.size + b.x);
  for (const b of t.state.blds) {
    Object.assign(b, { site: 0, staffed: true });
    if (b.kind === 'plot') Object.assign(b, { live: true, floors: 3, q: 2, hungry: 1 });
    // The house of the family is at the far end, and has enough for everybody.
    if (b.kind === 'family') b.stock = { grain: 2000 };
  }
  const granary = t.state.blds.find((b) => b.kind === 'granary')!;
  granary.stock = { bread: 400 };
  t.rebuild();
  const food = COUNCIL_WORKS.food;
  granary.paused = true;
  expect(food.find(t)).toEqual([]);
  granary.paused = false;
  granary.stock = {};
  expect(food.find(t)).toEqual([]);
  granary.stock = { bread: 400 };
  const [ask] = food.find(t);
  expect(ask).toBeDefined();
  const ids = food.build(t, ask);
  expect(ids).toHaveLength(1);
  const shop = t.bld(ids[0])!;
  Object.assign(shop, { site: 0, staffed: true });
  t.rebuild();
  // Nobody has brought anything yet.
  granary.paused = true;
  expect([food.isDone(t, ask, ids), food.isIdle!(t, ask, ids)]).toEqual([false, false]);
  granary.paused = false;
  for (let i = 0; i < MONTH && !shop.stock.bread; i++) {
    for (const b of [shop, granary]) b.staffed = true;
    t.step();
  }
  expect(food.isDone(t, ask, ids)).toBe(true);
});

test('a bridge is for carts that go around, and one that stops boats is never asked for', () => {
  const { t, from, to, at } = river(3);
  const wanted = () => COUNCIL_WORKS.bridge.find(t);
  expect(wanted()).toEqual([]);
  // A street around the river does not exist on this map, so the carts are written down by hand.
  for (let x = 14; x <= 20; x++) t.state.roads[at(x, 16)] = 1;
  t.rebuild(true);
  const way = [at(8, 16), at(16, 16)];
  const around = [way[0], ...Array.from({ length: 30 }, (_, i) => at(8, 15 - (i % 10))), way[1]];
  for (const id of [901, 902]) t.carts.set(id, around);
  const [best] = wanted();
  expect([best?.place, best?.to]).toEqual([from, to]);
  expect(COUNCIL_WORKS.bridge.build(t, best)).toEqual(crossingsOf(t).map(({ id }) => id));
  expect(crossingsOf(t)).toHaveLength(1);
  const [bridge] = crossingsOf(t);
  bridge.ticksLeft = 0;
  t.rebuild(true);
  expect(COUNCIL_WORKS.bridge.isDone(t, best, [bridge.id])).toBe(false);
  t.carts.set(
    901,
    Array.from({ length: 9 }, (_, i) => at(8 + i, 16)),
  );
  expect(COUNCIL_WORKS.bridge.isDone(t, best, [bridge.id])).toBe(true);
});

test('the council asks for a temple only where homes can walk to it', () => {
  for (const start of [START, PLAIN]) {
    const t = copyOf(start);
    t.state.money = 5000;
    t.state.blds = t.state.blds.filter(({ kind }) => kind !== 'temple');
    t.rebuild();
    const [ask] = COUNCIL_WORKS.temple.find(t);
    const near = stepsAround(t, doorsAt(t, ...xyOf(t, ask.place), BUILDINGS.temple.size), ALTAR.reach);
    const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live);
    expect(homes.filter((b) => doorsOf(t, b).some((door) => near.has(door))).length).toBeGreaterThan(5);
  }
});

test('a wish for a temple that waited takes no coins when no home can walk there any more', () => {
  const start = copyOf(START);
  start.state.money = 5000;
  start.state.blds = start.state.blds.filter(({ kind }) => kind !== 'temple');
  start.rebuild();
  const [fresh] = COUNCIL_WORKS.temple.find(start);
  // The altar stands already in the second one, and the council asks for the platform.
  for (const stage of [0, 1]) {
    const t = copyOf(start);
    let wish = fresh;
    if (stage) {
      const temple = t.bld(COUNCIL_WORKS.temple.build(t, fresh)[0])!;
      Object.assign(temple, { site: 0 });
      Object.assign(temple.work!, { done: 1, running: false, got: {} });
      t.rebuild();
      [wish] = COUNCIL_WORKS.temple.find(t);
      expect(wish.stage).toBe(1);
    }
    const council = councilOf(t)!;
    Object.assign(council, { state: 'asked', asks: [{ member: 'herennia', nth: 0, ...wish }] });
    expect(offerOf(t, council.asks[0])!.why).toBe('');
    // All who lived near it move away. The wish waits, also in a save.
    const { size } = BUILDINGS.temple;
    const near = stepsAround(t, doorsAt(t, ...xyOf(t, wish.place), size), ALTAR.reach);
    for (const b of t.state.blds)
      if (b.kind === 'plot' && doorsOf(t, b).some((door) => near.has(door))) b.live = false;
    t.rebuild();
    const town = copyOf(t);
    const { money } = town.state;
    expect(offerOf(town, council.asks[0])!.why).toBe(COUNCIL_WORDS.noHomes);
    expect(doCouncilWork(town, 0)).toBe(COUNCIL_WORDS.noHomes);
    expect(town.state.money).toBe(money);
    expect(councilOf(town)!.state).toBe('asked');
    expect(COUNCIL_WORKS.temple.find(town).filter(({ place }) => place === wish.place)).toEqual([]);
  }
});

test('each stage of the temple is asked for once, and only when its goods can be there', () => {
  const t = copyOf(START);
  t.state.money = 5000;
  const [first] = COUNCIL_WORKS.temple.find(t);
  expect(first.stage).toBe(0);
  const [id] = COUNCIL_WORKS.temple.build(t, first);
  const temple = t.bld(id)!;
  Object.assign(temple, { site: 0 });
  Object.assign(temple.work!, { done: 1, running: false });
  const [second] = COUNCIL_WORKS.temple.find(t);
  expect(second.stage).toBe(1);
  expect(COUNCIL_WORKS.temple.offer(t, second)?.why).toBe('');
  for (const b of t.state.blds) delete b.stock.clay;
  t.state.flows.clay.made.fill(0);
  expect(COUNCIL_WORKS.temple.offer(t, second)).toBeUndefined();
  temple.work!.done = WORKS.temple.length;
  expect(COUNCIL_WORKS.temple.offer(t, { ...second, stage: WORKS.temple.length })).toBeUndefined();
});

test('in ten years each question can be answered on that day, and after each work the words are new', () => {
  // Not the sheep town of the river mouth any more. That player takes away his quay for a quiet street. Then one ox cart a
  // month brings him grain and nothing else, his homes get no second food, and he never has the rank with a council.
  const player = new Steward(VALLEY!, TRADES.wheat, {}, 'roman');
  const { t } = player;
  const said: { line: string; nth: number }[] = [];
  const works = new Set<CouncilWork>();
  let met = -1;
  for (let i = 0; i < 14 * 12 * MONTH; i++) {
    const council = councilOf(t);
    if (council?.state === 'asked' && council.met !== met) {
      met = council.met;
      for (const ask of council.asks) {
        expect(offerOf(t, ask)?.why).toBe('');
        said.push({ line: councilAsk(ask), nth: ask.nth });
        works.add(ask.work);
      }
    }
    if (i % player.ways.pause === 0) player.act();
    t.step();
    t.news.length = 0;
  }
  // Three years after the first one. In a year in which the town lacks nothing that they can name they stay silent.
  expect(met).toBeGreaterThanOrEqual(3);
  expect(works.size).toBeGreaterThan(2);
  // Who did not get it may ask the same again. After a work that was done he has other words.
  expect(said.filter(({ line, nth }, i) => line === said[i - 1]?.line && nth !== said[i - 1].nth)).toEqual(
    [],
  );
  expect(loadTown(saveTown(t)).town).not.toBeNull();
});

test('a large town hears a small order when it has the last rank, and keeps its goods while it climbs', () => {
  const t = copyOf(START);
  // A few loads to spare, whatever the last cart took.
  const store = t.state.blds.find((b) => b.kind === 'store')!;
  store.stock.pottery = (store.stock.pottery ?? 0) + 2 * LOAD;
  const order = nextOrder(t);
  expect(order?.good).toBe('pottery');
  expect(order!.units / LOAD).toBeLessThanOrEqual(ORDERS.small.most);
  t.state.freePlay!.rank = COUNCIL.rank - 1;
  const { partner, good, units } = order!;
  const lastAsked = (due: number): TownOrder => ({ partner, good, units, sent: 0, due, state: 'refused' });
  t.state.freePlay!.order = lastAsked(t.month() - 3);
  expect(nextOrder(t)).toBeUndefined();
  // But after a whole year in which nobody asked, a small wish is welcome.
  t.state.freePlay!.order = lastAsked(t.month() - 15);
  expect(nextOrder(t)?.units).toBeLessThanOrEqual(ORDERS.small.most * LOAD);
});

/** The stages that somebody asks for. */
const STAGES: Partial<Record<CouncilWork, number[]>> = {
  temple: [0, 1, 2, 3, 4],
  marketHall: [0, 1, 2, 3],
  aqueduct: [0, 1, 2, 4],
  pipe: [3],
};
test('each of the three has words for each wish, and all of them fit the card', () => {
  const count = (text: string) => text.split(/\s+/).length;
  for (const member of COUNCIL_MEMBERS)
    for (const work of COUNCIL_WANTS[member])
      for (const stage of STAGES[work] ?? [undefined])
        for (let nth = 0; nth < 3; nth++) {
          const ask: CouncilAsk = { member, work, place: 1, nth, stage };
          const [why, thanks] = [councilAsk(ask), COUNCIL_NOTICES.done(ask)];
          expect(count(why), `${member} ${work}`).toBeGreaterThan(4);
          expect(count(why), why).toBeLessThanOrEqual(30);
          expect(count(thanks), thanks).toBeGreaterThan(count(COUNCIL_NAMES[member].name) + 4);
          expect(count(thanks), thanks).toBeLessThanOrEqual(30);
        }
});

test('a save with a council opens again, an older one too, and a broken one does not', () => {
  expect(isWhole(ASKED.state, ASKED.map)).toBe(true);
  const old = copyOf(ASKED);
  delete old.state.freePlay!.council;
  expect(isWhole(old.state, old.map)).toBe(true);
  const isOpen = (change: (council: Council) => void) => {
    const t = copyOf(ASKED);
    change(councilOf(t)!);
    return isWhole(t.state, t.map);
  };
  expect(isOpen(() => {})).toBe(true);
  expect(isOpen((c) => Object.assign(c, { state: 'voting' }))).toBe(false);
  expect(isOpen((c) => Object.assign(c.asks[0], { member: 'nobody' }))).toBe(false);
  expect(isOpen((c) => Object.assign(c.asks[0], { work: 'constructor' }))).toBe(false);
  expect(isOpen((c) => Object.assign(c.asks[0], { place: -1 }))).toBe(false);
  expect(isOpen((c) => Object.assign(c.asks[0], { form: '<b>' }))).toBe(false);
  expect(isOpen((c) => Object.assign(c, { chosen: 7 }))).toBe(false);
  expect(isOpen((c) => Object.assign(c, { asks: [] }))).toBe(false);
  expect(
    isOpen((c) => Object.assign(c.memory, { petronius: { month: 1, work: 'garden', got: 'lost' } })),
  ).toBe(false);
  expect(
    isOpen((c) => Object.assign(c, { stones: [{ member: 'avillius', work: 'food', ids: [], month: 1 }] })),
  ).toBe(false);
});

test('a garden or a square that they ask for has no holes, and one of hedges alone is an answer of the player', () => {
  const t = copyOf(PLAIN);
  t.state.money = 5000;
  // A garden costs pottery and wood too, and the last cart may have taken them.
  for (const b of t.state.blds) if (b.kind === 'store') Object.assign(b.stock, { pottery: 60, wood: 60 });
  for (const work of ['garden', 'square'] as const)
    for (const ask of COUNCIL_WORKS[work].find(t)) {
      const side = Math.round((ask.to! - ask.place) / (t.map.size + 1)) + 1;
      const before = piecesOf(t).length;
      expect(COUNCIL_WORKS[work].build(t, ask), work).toHaveLength(side ** 2);
      expect(COUNCIL_WORKS[work].own(t, ask, t.state.next - side ** 2).length).toBeGreaterThan(0);
      t.undo();
      expect(piecesOf(t)).toHaveLength(before);
    }
  const from = t.state.next;
  const [free] = COUNCIL_WORKS.garden.find(t);
  const hedge = proposeLine(t, free.place, free.place + 4, 'hedge');
  expect(buildDesign(t, hedge)).toBeTruthy();
  const made = COUNCIL_WORKS.garden.own(t, free, from);
  expect(made.length).toBeGreaterThanOrEqual(COUNCIL.pieces);
  for (const home of t.state.blds) if (home.kind === 'plot') home.live = false;
  expect(COUNCIL_WORKS.garden.isDone(t, free, made)).toBe(false);
  expect(COUNCIL_WORKS.garden.own(t, free, from)).toEqual([]);
});

test('the lower street has the name that the player gave to its ground', () => {
  const ask: CouncilAsk = { member: 'avillius', work: 'watch', place: 1, nth: 0 };
  expect(councilAsk(ask)).toStartWith('The lower street has the most lamps');
  expect(councilAsk(ask, 'Velabrus')).toStartWith('Velabrus has the most lamps');
  expect(councilAsk({ ...ask, work: 'fountain' }, 'Velabrus')).toStartWith('In Velabrus they carry water');
});

// ---------- the great works ----------
/** The large town with a ready old channel, whose water is nearly used up. */
function thirsty() {
  const t = copyOf(START);
  t.state.money = 9000;
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
  for (const kind of ['store', 'granary'] as const)
    for (const b of t.state.blds) if (b.kind === kind) Object.assign(b.stock, { pottery: 60, wood: 60 });
  t.rebuild();
  for (let i = 0; i < 40 && !isTime(t, 'aqueduct'); i++) {
    const home = t.state.blds.filter((b) => b.kind === 'plot')[i * 3];
    const spot = home && spotFor(t, 'fountain', tileAt(t, home.x, home.y));
    if (spot && !spot.street) t.place('fountain', ...xyOf(t, spot.tile));
  }
  expect(isTime(t, 'aqueduct')).toBe(true);
  return t;
}
const askOf = (t: Town, member: CouncilMember, wanted: Omit<CouncilAsk, 'member' | 'nth'>) => {
  const council = councilOf(t)!;
  Object.assign(council, {
    asks: [{ member, nth: 0, ...wanted }],
    state: 'asked',
    made: [],
    chosen: 0,
    from: t.state.next,
  });
  return council;
};

test('Herennia asks for an aqueduct: the player chooses its place, and each stage is a work of the council', () => {
  const t = thirsty();
  const [wanted] = COUNCIL_WORKS.aqueduct.find(t);
  const council = askOf(t, 'herennia', wanted);
  const offer = offerOf(t, council.asks[0])!;
  expect([offer.isByHand, offer.why]).toEqual([true, '']);
  expect(canOffer(t, 'aqueduct')).toBe(true);
  // "We do it" builds nothing here.
  const { money } = t.state;
  expect(doCouncilWork(t, 0)).not.toBe('');
  expect(t.state.money).toBe(money);
  const b = t.place('aqueduct', ...xyOf(t, wanted.place))!;
  b.site = 0;
  t.rebuild();
  stepCouncil(t);
  // A tower without a stage is no answer yet, and nobody forgets the question.
  expect(council.state).toBe('asked');
  expect(offerOf(t, council.asks[0])?.isByHand).toBeUndefined();
  expect(doCouncilWork(t, 0)).toBe('');
  expect([council.state, council.made, b.work!.running]).toEqual(['taken', [b.id], true]);
  // Undo takes the stage back, and the question is open again.
  t.undo();
  stepCouncil(t);
  expect([council.state, b.work!.running]).toEqual(['asked', false]);
  expect(doCouncilWork(t, 0)).toBe('');
  Object.assign(b.work!, { done: 1, running: false, ticksLeft: 0 });
  t.state.tick = Math.floor(t.state.tick / MONTH) * MONTH + COUNCIL.sitsAt;
  stepCouncil(t);
  expect(council.state).toBe('done');
  const [next] = COUNCIL_WORKS.aqueduct.find(t);
  expect([next.stage, next.bld]).toEqual([1, b.id]);
  expect(isWhole(t.state, t.map)).toBe(true);
});

test('who drinks first is the question of Avillius, and only his answer counts', () => {
  const t = thirsty();
  const [wanted] = COUNCIL_WORKS.aqueduct.find(t);
  const b = t.place('aqueduct', ...xyOf(t, wanted.place))!;
  Object.assign(b, { site: 0 });
  Object.assign(b.work!, { done: 3 });
  t.rebuild();
  expect(COUNCIL_WORKS.aqueduct.find(t)).toEqual([]);
  const [first] = COUNCIL_WORKS.pipe.find(t);
  expect(first).toMatchObject({ stage: 3, bld: b.id });
  const council = askOf(t, 'avillius', first);
  t.startStage(b.id, undefined, 'baths');
  stepCouncil(t);
  expect(council.state).toBe('asked');
  t.undo();
  expect(doCouncilWork(t, 0)).toBe('');
  expect(b.work!.answer).toBe('streets');
  // Her stone and his stand on the same tower.
  council.stones = [{ member: 'herennia', work: 'aqueduct', ids: [b.id], month: 1 }];
  Object.assign(b.work!, { done: 4, running: false, ticksLeft: 0 });
  t.state.tick = Math.floor(t.state.tick / MONTH) * MONTH + COUNCIL.sitsAt;
  stepCouncil(t);
  expect(council.stones.map(({ member }) => member)).toEqual(['herennia', 'avillius']);
});

/** A street with so many homes and shops, each shop on a round past all doors, and a store with what a hall is built of. */
function shopStreet(homes: number, shops: number) {
  const t = new Town(VALLEY!, 'freePlay');
  t.state.money = 9000;
  const street = Array.from({ length: 43 }, (_, i) => tileAt(t, 2 + i, 24));
  t.pave(street);
  const put = (kind: Kind, x: number, y: number) => Object.assign(t.place(kind, x, y)!, { site: 0 });
  for (let i = 0; i < homes; i++)
    Object.assign(put('plot', 14 + 2 * (i % 15), i < 15 ? 22 : 25), { live: true, q: 2, floors: 3 });
  for (let i = 0; i < shops; i++) put(i % 2 ? 'goods' : 'food', 30 + i, 25);
  put('store', 40, 25).stock = { pottery: 60, wood: 60 };
  t.rebuild();
  const past = street.slice(4, 42);
  for (let i = 0; i < Math.ceil(shops / 2); i++) t.addBeat([...past, ...past.slice(1, -1).reverse()]);
  t.rebuild();
  return t;
}
test('Petronius asks for a hall only where it saves hands, and then for its stages with beds', () => {
  const asks = COUNCIL_WORKS.marketHall.find(shopStreet(22, 4));
  expect(asks.length).toBeGreaterThan(0);
  const busy = shopStreet(22, 4);
  for (const ask of asks) {
    const { shops, homes } = hallPlan(busy, ...xyOf(busy, ask.place));
    expect(shops.length).toBeGreaterThanOrEqual(COUNCIL.hall.shops);
    expect(homes.length).toBeGreaterThanOrEqual(COUNCIL.hall.homes);
  }
  // With fewer shops or fewer homes it saves too little, and he keeps quiet.
  expect(COUNCIL_WORKS.marketHall.find(shopStreet(22, COUNCIL.hall.shops - 1))).toEqual([]);
  expect(COUNCIL_WORKS.marketHall.find(shopStreet(COUNCIL.hall.homes - 1, 4))).toEqual([]);

  const t = copyOf(START);
  t.state.money = 9000;
  for (const b of t.state.blds) if (b.kind === 'store') Object.assign(b.stock, { pottery: 60, wood: 60 });
  const home = t.state.blds.find((b) => b.kind === 'plot')!;
  const spot = spotFor(t, 'marketHall', doorsOf(t, home)[0])!;
  // The street to it comes first.
  if (spot.street) t.pave(gapTo(t, new Set(tilesIn(t, ...xyOf(t, spot.tile), BUILDINGS.marketHall.size)))!);
  const hall = t.place('marketHall', ...xyOf(t, spot.tile))!;
  Object.assign(hall, { site: 0 });
  Object.assign(hall.work!, { done: 3 });
  t.rebuild();
  const [beds] = COUNCIL_WORKS.marketHall.find(t);
  expect(beds).toMatchObject({ stage: 3, bld: hall.id });
  expect(COUNCIL_WORKS.marketHall.build(t, beds)).toEqual([hall.id]);
  expect(hall.work!.answer).toBe('beds');
});

test('a full chest brings them together sooner, and nobody comes back with the same wish in three years', () => {
  const t = copyOf(ASKED);
  const seen: { member: CouncilMember; kind: CouncilWork; month: number }[] = [];
  let [last, sooner] = [-1, 0];
  const council = councilOf(t)!;
  for (let i = 0; i < 8 * 12 * MONTH; i++) {
    t.state.money = Math.max(t.state.money, 5000);
    if (council.state === 'asked') {
      const month = t.month();
      if (last >= 0 && month - last < 11) sooner++;
      last = month;
      for (const { member, work } of council.asks) {
        const kind = SAME_KIND[work] ?? work;
        if (STAGE_WORKS.includes(work) || work === 'food') continue;
        const before = seen.filter((one) => one.member === member && one.kind === kind).at(-1);
        expect(month - (before?.month ?? -99), `${member} ${work}`).toBeGreaterThanOrEqual(COUNCIL.again);
        seen.push({ member, kind, month });
      }
      if (doCouncilWork(t, 0)) refuseCouncil(t);
    }
    t.step();
    t.news.length = 0;
    const { order } = t.state.freePlay!;
    if (order?.state === 'asked') order.state = 'refused';
  }
  expect(seen.length).toBeGreaterThan(3);
  expect(sooner).toBeGreaterThan(0);
});

test('nobody asks for a hall, a temple or a garden on the meadow of a herd', () => {
  // At the river mouth the nearest place for the hall was the meadow of both folds, and the town had no cloth any more.
  const player = new Steward(FREE_MAPS[1]!, TRADES.mixed, { people: 1000, hearsCouncil: false });
  const { t } = player;
  for (let i = 0; i < 80 * MONTH; i++) {
    if (t.state.tick % player.ways.pause === 0) player.act();
    t.step();
    t.news.length = 0;
  }
  t.state.money = 9000;
  for (const b of t.state.blds) if (b.kind === 'store') Object.assign(b.stock, { pottery: 60, wood: 60 });
  // The second fold came too late, and all the meadow belongs to the first one.
  expect(Math.max(...t.state.blds.map((b) => (b.kind === 'sheep' ? b.land!.length : 0)))).toBeGreaterThan(9);
  const found = (['marketHall', 'temple', 'garden', 'square'] as const).flatMap((work) =>
    COUNCIL_WORKS[work].find(t),
  );
  expect(found.length).toBeGreaterThan(3);
  for (const { work, place, to = place } of found) {
    const size = work === 'marketHall' || work === 'temple' ? BUILDINGS[work].size : 0;
    const [x, y] = xyOf(t, place);
    const [x1, y1] = size ? [x + size - 1, y + size - 1] : xyOf(t, to);
    const tiles: number[] = [];
    for (let b = y; b <= y1; b++) for (let a = x; a <= x1; a++) tiles.push(tileAt(t, a, b));
    // A bed at the edge may cost a little, and never more than a tenth of the year.
    for (const { loses } of losersOf(t, tiles))
      expect(loses, work).toBeLessThanOrEqual(YIELDS.sheep!.units / 10);
  }
});

test('the first meeting has the same vote after a load with no remembered searches', () => {
  const warm = copyOf(PLAIN);
  const start = councilOf(warm)!.since * MONTH;
  warm.state.money = 3000;
  warm.state.freePlay!.queue = [];
  delete warm.state.freePlay!.order;
  for (let tick = STORY_EVERY; tick < COUNCIL.sitsAt; tick += STORY_EVERY) {
    warm.state.tick = start + tick;
    stepCouncil(warm);
  }
  const cold = copyOf(warm);
  for (const t of [warm, cold]) {
    t.state.tick = start + COUNCIL.sitsAt;
    stepCouncil(t);
    expect(councilOf(t)!.state).toBe('asked');
  }
  expect(warm.state).toEqual(cold.state);
});
test('a council request waiting behind the anniversary expires on an answer or changed ballot', () => {
  const t = copyOf(ASKED);
  const notice = [...wall(t), ...t.state.freePlay!.queue].find((n) => n.key.startsWith('council-asked-'))!;
  expect(isFreeNoticeTrue(t, notice)).toBe(true);
  const next = copyOf(t);
  councilOf(next)!.asks = [];
  expect(isFreeNoticeTrue(next, notice)).toBe(false);
  const yes = copyOf(t);
  expect(doCouncilWork(yes, 0)).toBe('');
  expect(isFreeNoticeTrue(yes, notice)).toBe(false);
  refuseCouncil(t);
  expect(isFreeNoticeTrue(t, notice)).toBe(false);
  expect(isFreeNoticeTrue(t, { ...notice, key: 'deed-years' })).toBe(true);
});
// docs/review/49-code-stories.md, the small findings.
test('the council meets for the first time once, also when its first wish goes away', () => {
  const t = copyOf(ASKED);
  const council = councilOf(t)!;
  const works = Object.keys(COUNCIL_WORKS) as CouncilAsk['work'][];
  const gone = works.map((work) => ({ ...council.asks[0], work })).find((ask) => !offerOf(t, ask))!;
  council.asks = [gone];
  council.asked!.at(-1)!.work = gone.work;
  // By the notice: twice the same words are two meetings.
  const texts = new Map<string, string>();
  const listen = () => {
    const { queue, wall: notices } = t.state.freePlay!;
    for (const { key, text } of [...queue, ...notices])
      if (key.startsWith('council-asked-')) texts.set(key, text);
  };
  t.state.money = 3000;
  listen();
  // The wish goes, and in the same month or later they think of something else.
  for (let i = 0; i < 20 * MONTH && texts.size < 2; i++) {
    t.step();
    listen();
  }
  expect(texts.size).toBe(2);
  expect([...texts.values()].filter((text) => text.includes('for the first time'))).toHaveLength(1);
});

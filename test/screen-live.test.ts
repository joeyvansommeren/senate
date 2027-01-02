import { expect, test } from 'bun:test';
import { FIRE } from '../src/data/fire';
import { LOAD } from '../src/data/goods';
import { GROUP_NAMES, LENS_NAMES, PAGE_NAMES } from '../src/data/text';
import { FACT } from '../src/data/text/screen';
import { MONTH } from '../src/data/year';
import { note } from '../src/sim/coins';
import { stillHungry } from '../src/sim/doorShop';
import { warningOf } from '../src/sim/fire';
import type { TradeTrip } from '../src/sim/types';
import { newWarBook } from '../src/sim/war/book';
import { alarms, spring } from '../src/ui/alarms';
import { manifests, onRoad } from '../src/ui/cargo';
import { Discovery } from '../src/ui/discovery';
import { GROUPS } from '../src/ui/groups';
import { promiseDate, promises } from '../src/ui/promises';
import { facts } from '../src/ui/subjectFacts';
import { serviceSigns } from '../src/view/servicePlans';
import { put, settlers, valley } from './small-valley';

const visible = new Set(GROUPS.map((g) => g.name));
test('a visit ends hunger immediately, an empty shelf alone never starts it', () => {
  const t = valley('freePlay');
  const plots = settlers(t, 4);
  for (const [i, b] of plots.entries()) {
    b.hungry = i % 2;
    b.got.food = i >= 2 ? 1 : 0;
  }
  for (const hungry of [1, 0]) {
    expect(plots.filter(stillHungry)).toHaveLength(hungry);
    expect(alarms(t, visible).has('food')).toBe(!!hungry);
    for (const subject of ['food', 'homes'] as const)
      expect(facts(t, subject)[0].slice(0, 2)).toEqual([FACT.hungry, String(hungry)]);
    expect(serviceSigns(t, 'meals').filter((s) => s.mark === '!')).toHaveLength(hungry);
    plots[1].got.food = 1;
  }
});
test('a calm roof, an unbuilt channel and a distant order stay quiet', () => {
  const t = valley('freePlay');
  const marks = () => alarms(t, visible);
  expect(spring(t).short).toBe(false);
  expect(marks().size).toBe(0);
  t.state.freePlay!.order = {
    partner: 'pisae' as const,
    good: 'pottery' as const,
    state: 'asked' as const,
    units: 300,
    sent: 0,
    due: 9,
  };
  const order = t.state.freePlay!.order;
  expect(marks().has('trade')).toBe(false);
  t.state.tick = MONTH;
  expect(marks().has('trade')).toBe(true);
  Object.assign(order, { state: 'taken', sent: 300 });
  expect(marks().has('trade')).toBe(false);
  const [home] = settlers(t, 1);
  home.heat = FIRE.warm;
  expect(marks().has('safety')).toBe(false);
  home.heat = FIRE.hot;
  home.hungry = 2;
  home.got.food = 0;
  delete home.at.water;
  t.state.money = -5;
  expect([...marks()]).toEqual(['safety', 'food', 'water']);
});
test('a guide, the first shop and the first workshop admit at most two new subjects together', () => {
  const t = valley('freePlay');
  const d = new Discovery();
  const refresh = () => d.update(t, 'today', []);
  refresh();
  expect([...d.shown]).toEqual(['today', 'homes', 'water']);
  put(t, 'food', 15, 19);
  put(t, 'kiln', 12, 21);
  for (let i = 0; i < 50; i++) refresh();
  expect(d.shown.size).toBe(5);
  expect(d.shown.has('food')).toBe(true);
  expect(d.shown.has('trade')).toBe(true);
  t.state.tick += MONTH / 4;
  d.update(t, 'today', ['gods']);
  expect(d.shown.has('work')).toBe(true);
  expect(d.shown.has('gods')).toBe(true);
  t.state.tick += MONTH;
  refresh();
  expect(d.fresh.size).toBe(0);
});
test('Italy and Trade count cargo, excluding empty returns and uncollected sales', () => {
  const t = valley('freePlay');
  const trip: TradeTrip = { year: 1, partner: 'pisae', stops: [], load: {} };
  const add = (trip: TradeTrip) =>
    t.state.walkers.push({
      job: 'merchant',
      bld: 0,
      id: t.state.next++,
      path: [],
      i: 0,
      t: 0,
      wait: 0,
      trip,
    });
  add(trip);
  add({ ...trip, load: {}, stops: [{ way: 'out', place: 1, good: 'pottery', units: 3 * LOAD }] });
  expect(onRoad(t)).toBe('0');
  trip.load.clay = 2 * LOAD;
  trip.stops.push({ way: 'in', place: 1, good: 'grain', units: LOAD });
  expect(manifests(t)).toHaveLength(1);
  expect(onRoad(t)).toBe('3 loads');
  expect(facts(t, 'trade')[0]).toEqual([FACT.trips, '3 loads']);
  trip.load.clay = LOAD / 2;
  expect(onRoad(t)).toBe('1.5 loads');
});
test('page references in the guide, letters and scenarios use the same names as the ledger', async () => {
  expect(PAGE_NAMES.goods).toBe('Goods and trade');
  expect(PAGE_NAMES.goals).toBe('Goals and council');
  const old =
    /Prices and orders|Harvest and stores|Feasts and shows|Stages and builders|Who drinks where|Roofs and watchmen|Income and costs|\b(?:Open|under|page|See|then) Town\b/;
  for (const path of new Bun.Glob('src/data/{text,scenarios,sagas,handbook}/**/*.{ts,yaml}').scanSync('.')) {
    const lines = (await Bun.file(path).text()).split('\n').filter((line) => !line.trim().startsWith('/'));
    expect(
      lines.filter((line) => old.test(line)),
      path,
    ).toEqual([]);
  }
});

test('each subject, view or page after "under" is one that the player can find', async () => {
  const names = new Set<string>([GROUP_NAMES, PAGE_NAMES, LENS_NAMES].flatMap((list) => Object.values(list)));
  for (const path of new Bun.Glob('src/data/{text,scenarios,sagas,handbook}/**/*.{ts,yaml}').scanSync('.')) {
    const text = (await Bun.file(path).text()).replace(/^\s*(?:\/\/|\/?\*).*$/gm, '');
    for (const [, name] of text.matchAll(
      /\b(?:[Ll]ook|[A-Z]\w+) under ([A-Z]\w+(?: (?:and \w+|works|risk))?)/g,
    ))
      expect(names.has(name), `${path}: under ${name}`).toBe(true);
  }
});

test('money is a subject from the first tax or from 100 people on', () => {
  for (const comes of ['tax', 'people'] as const) {
    const t = valley('freePlay');
    const d = new Discovery();
    const has = () => {
      d.update(t, 'today', []);
      return d.shown.has('money');
    };
    for (const b of settlers(t, 3)) b.floors = 3;
    expect(has()).toBe(false);
    if (comes === 'tax') note(t, 'taxes', 4);
    else settlers(t, 5)[4].floors = 2;
    expect(has(), comes).toBe(true);
  }
});

test('the red number for food marks Food, and every raid that is announced marks Safety', () => {
  const t = valley('freePlay');
  const marks = () => alarms(t, visible);
  for (const b of settlers(t, 4)) b.got.food = 1;
  for (const b of t.state.blds) b.stock = {};
  expect(marks().has('food')).toBe(true);
  t.state.blds.find((b) => b.kind === 'family')!.stock.grain = 9999;
  expect(marks().has('food')).toBe(false);
  const book = newWarBook('raids');
  t.state.freePlay!.war = book;
  expect(marks().has('safety')).toBe(false);
  const aim = t.state.blds[0].id;
  book.coming = { who: 'road', seed: 1, told: t.month(), due: t.month() + 10, men: 9, aim };
  expect(marks().has('safety')).toBe(true);
  book.coming.answer = 'go';
  expect(marks().has('safety')).toBe(true);
});

test('a raid has a month and no day, and no month at all while it stands before the gate', () => {
  const t = valley('freePlay');
  const book = newWarBook('raids');
  t.state.freePlay!.war = book;
  const aim = t.state.blds[0].id;
  book.coming = { who: 'road', seed: 1, told: 0, due: t.month() + 1, men: 9, aim, seen: true };
  const line = () => promises(t).find((one) => one.subject === 'safety')!;
  expect(promiseDate(line(), t)).toBe('April');
  book.coming.waits = t.state.tick + 500;
  expect([line().what, promiseDate(line(), t)]).toEqual(['The raid is at the gate', '']);
  expect(facts(t, 'safety')[0].slice(0, 2)).toEqual([FACT.raid, 'The raid is at the gate']);
});

test('a burning home has the name of its family', () => {
  const t = valley('freePlay');
  const [home] = settlers(t, 1);
  home.family = 0;
  const book = t.state.freePlay!;
  book.fire = { month: t.month() - warningOf(book), id: home.id };
  expect(facts(t, 'safety')[0][1]).toContain('Perennii');
});

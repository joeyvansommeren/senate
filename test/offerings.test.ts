// An offering: one payment and one favour, one at a time in the whole town, and 24 months until the next. Nobody has to give.
// The feasts of the year are here too.
import { expect, test } from 'bun:test';
import { FAVOUR_LASTS, GOD_IDS, GODS, type God, OFFERING } from '../src/data/gods';
import { LOAD } from '../src/data/goods';
import { BAD_MONTHS } from '../src/data/homes';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { giftOf, isOpenTemple } from '../src/sim/gods';
import { tileAt } from '../src/sim/ground';
import { bargeSails } from '../src/sim/harbour';
import { countPeople } from '../src/sim/homes';
import { favourNow, favourRuns, giveOffering, nextOffering, offeringProblem } from '../src/sim/offerings';
import type { Town } from '../src/sim/town';
import { mostExports, saleLimit } from '../src/sim/trade';
import type { Bld } from '../src/sim/types';
import { add, godTown, raise } from './god-town';
import { MAIN, runFed, runMonths, runTo } from './small-valley';
import { playWith } from './switches';

playWith({ gods: true });

/** A town with everything that each god could take, and an open temple. */
function offeringTown(god: God) {
  const { t, homes } = godTown();
  const store = add(t, 'store', 26, MAIN + 1, { stock: { cloth: 40, pottery: 100, wood: 100, clay: 100 } });
  const granary = add(t, 'granary', 29, MAIN + 1, {
    stock: { grain: 100, pork: 60, fish: 60, beans: 60, bread: 60 },
  });
  const temple = raise(t, god, { x: 8 });
  return { t, homes, store, granary, temple };
}
/** Makes the favour of this god useful. */
function need(t: Town, god: God, homes: Bld[]) {
  const [home] = homes;
  if (god === 'jupiter') home.q = 1;
  if (god === 'minerva') add(t, 'bakery', 15, MAIN + 1);
  if (god === 'venus') home.cloth = 5;
  if (god === 'diana')
    for (const [tile, ground] of t.map.terrain.entries())
      if (ground === TERRAIN.wood) t.state.freePlay!.felled[tile] = 0;
  if (god === 'hercules') {
    const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
    Object.assign(conduit.work!, { running: true, ticksLeft: 401 });
    conduit.staffed = true;
  }
  if (god === 'mercury') t.setTrade('cortona', 'pottery', { kind: 'sell', loads: 2 });
}

test('the button is off when the favour would do nothing, and says why', () => {
  for (const god of GOD_IDS) {
    if (god === 'portunus' || god === 'vulcan') continue;
    const { t, homes, temple } = offeringTown(god);
    expect(offeringProblem(t, temple), god).not.toBe('');
    expect(giveOffering(t, temple.id)).not.toBe('');
    expect(t.state.freePlay!.gods).toBeUndefined();
    need(t, god, homes);
    expect(offeringProblem(t, temple), god).toBe('');
  }
});

test('it takes the goods and the coins, and no credit', () => {
  const { t, homes, temple, store } = offeringTown('venus');
  need(t, 'venus', homes);
  t.state.money = OFFERING.coins - 1;
  expect(giveOffering(t, temple.id)).not.toBe('');
  t.state.money = OFFERING.coins;
  expect(giveOffering(t, temple.id)).toBe('');
  expect([t.state.money, store.stock.cloth]).toEqual([0, 40 - LOAD]);
  const other = offeringTown('venus');
  need(other.t, 'venus', other.homes);
  other.store.stock.cloth = LOAD - 1;
  expect(giveOffering(other.t, other.temple.id)).not.toBe('');
});

test('one at a time in the whole town, and the next one after 24 months, to any god', () => {
  const { t, homes, temple } = offeringTown('venus');
  need(t, 'venus', homes);
  need(t, 'mercury', homes);
  const mercury = raise(t, 'mercury', { x: 13 });
  expect(giveOffering(t, temple.id)).toBe('');
  expect(offeringProblem(t, mercury)).not.toBe('');
  expect(nextOffering(t)).toBe(t.month() + OFFERING.rest);
  t.state.tick += (OFFERING.rest - 1) * MONTH;
  expect(offeringProblem(t, mercury)).not.toBe('');
  t.state.tick += MONTH;
  expect(offeringProblem(t, mercury)).toBe('');
});

test('Undo in the same month gives all of it back, until the favour has given something', () => {
  const { t, homes, temple, store } = offeringTown('venus');
  need(t, 'venus', homes);
  const money = t.state.money;
  giveOffering(t, temple.id);
  t.undo();
  expect([t.state.money, store.stock.cloth, favourNow(t)]).toEqual([money, 40, undefined]);
  expect(offeringProblem(t, temple)).toBe('');
  // An even month wears the cloth out, and the odd one is the gift.
  while (t.month() % 2 === 0) runFed(t, homes, 1);
  homes[0].cloth = 5;
  expect(giveOffering(t, temple.id)).toBe('');
  runFed(t, homes, 0.5);
  t.undo();
  expect(favourRuns(t, 'venus')).toBe(true);
  const { t: other, homes: his, temple: diana } = offeringTown('diana');
  need(other, 'diana', his);
  giveOffering(other, diana.id);
  const left = Object.keys(other.state.freePlay!.felled).length;
  other.undo();
  expect(Object.keys(other.state.freePlay!.felled)).toHaveLength(left);
});

test('what each favour does', () => {
  const given = (god: God) => {
    const town = offeringTown(god);
    need(town.t, god, town.homes);
    const before = {
      felled: Object.keys(town.t.state.freePlay!.felled).length,
      exports: mostExports(town.t),
      pottery: saleLimit(town.t, 'cortona', 'pottery'),
    };
    if (god === 'vulcan') town.t.state.tick = 30 * MONTH;
    if (god === 'portunus') {
      // Its rules ask only for the calendar here. A barge needs a coast: see god-powers.test.ts.
      town.t.state.freePlay!.gods = { rest: {}, favour: { god, since: 0, until: 12 } };
    } else expect(giveOffering(town.t, town.temple.id), god).toBe('');
    return { ...town, before };
  };
  expect(giftOf(given('minerva').t, 'bread')).toBe(10);
  const diana = given('diana');
  expect(diana.before.felled - Object.keys(diana.t.state.freePlay!.felled).length).toBe(12);
  expect(given('hercules').t.state.blds.find((b) => b.kind === 'conduit')!.work!.ticksLeft).toBe(201);
  const mercury = given('mercury');
  expect(mostExports(mercury.t) - mercury.before.exports).toBe(3);
  expect(saleLimit(mercury.t, 'cortona', 'pottery') - mercury.before.pottery).toBe(1);
  // From March on: December and February have barges too, and next March is an ordinary one.
  const { t } = given('portunus');
  expect([9, 11].map((after) => bargeSails(t, after))).toEqual([true, true]);
  expect(bargeSails(t, 21)).toBe(false);

  const vulcan = given('vulcan');
  const fire = () => vulcan.t.state.freePlay!.fire;
  for (const home of vulcan.homes) home.heat = 100;
  runTo(vulcan.t, 7);
  expect(fire()?.id).toBeUndefined();
});

test('a roof that smells of smoke cools at once', () => {
  const { t, homes, temple } = offeringTown('vulcan');
  t.state.tick = 28 * MONTH;
  homes[0].heat = 100;
  t.state.freePlay!.fire = { month: 28, id: homes[0].id };
  expect(giveOffering(t, temple.id)).toBe('');
  expect(homes[0].heat).toBe(0);
  expect(t.state.freePlay!.fire?.id).toBeUndefined();
});

test('after an oath to Jupiter a home waits one month longer', () => {
  const monthsUntilDown = (gives: boolean) => {
    const { t, homes, temple } = offeringTown('jupiter');
    const [home] = homes;
    home.q = 1;
    home.calm = 0;
    if (gives) expect(giveOffering(t, temple.id)).toBe('');
    let months = 0;
    while (home.q === 1 && months < 12) {
      runFed(t, homes, 1);
      months++;
    }
    return months;
  };
  expect(monthsUntilDown(false)).toBeGreaterThanOrEqual(BAD_MONTHS);
  expect(monthsUntilDown(true) - monthsUntilDown(false)).toBe(OFFERING.patience);
});

test('a favour ends by itself with one line, and with its temple', () => {
  const { t, homes, temple } = offeringTown('venus');
  need(t, 'venus', homes);
  giveOffering(t, temple.id);
  expect(favourRuns(t, 'venus')).toBe(true);
  t.remove(tileAt(t, temple.x, temple.y));
  expect(favourRuns(t, 'venus')).toBe(false);
  t.undo();
  expect(favourRuns(t, 'venus')).toBe(true);
  t.state.freePlay!.queue = [];
  const said: string[] = [];
  for (let i = 0; i < FAVOUR_LASTS.venus! * MONTH + 5; i++) {
    t.step();
    said.push(...[...t.state.freePlay!.queue, ...t.state.freePlay!.wall].map(({ key }) => key));
  }
  expect(t.state.freePlay!.gods!.favour).toBeUndefined();
  expect(new Set(said.filter((key) => key.startsWith('god-favour')))).toEqual(
    new Set([`god-favour-venus-${FAVOUR_LASTS.venus}`]),
  );
});

test('three temples with a feast in August hold them one after the other, each with its own guests', () => {
  const { t, homes } = godTown();
  for (const [i, god] of (['hercules', 'diana', 'vulcan'] as const).entries())
    raise(t, god, { x: 8 + 5 * i, y: MAIN + 1 });
  runTo(t, 8);
  const feasts: [string, number][] = [];
  for (let i = 0; i < MONTH; i++) {
    if (i % 100 === 0) for (const home of homes) home.got.food = 3;
    t.news = [];
    t.step();
    for (const { what, id } of t.news)
      if (what === 'feast') feasts.push([t.bld(id)!.kind, 1 + Math.floor((t.state.tick % MONTH) / 28)]);
  }
  expect(feasts.map(([god]) => god)).toEqual(['hercules', 'diana', 'vulcan']);
  expect(feasts[0][1]).toBe(GODS.hercules.feast.day);
  expect(feasts[2][1]).toBe(GODS.vulcan.feast.day);
  expect(feasts[1][1]).toBe(GODS.diana.feast.day);
  expect(today(t).month).toBe(9);
  // Nobody was sent away or paid for it.
  expect(countPeople(t)).toBeGreaterThan(0);
  expect(t.state.blds.filter(isOpenTemple)).toHaveLength(3);
  t.news = [];
  runMonths(t, 2);
  expect(t.news.some(({ what }) => what === 'feast')).toBe(false);
});

test('no feast falls in the harvest', () => {
  for (const god of GOD_IDS) expect([6, 7]).not.toContain(GODS[god].feast.month);
});

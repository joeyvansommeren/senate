// Faults that a review found in the temples of the gods: docs/review/35-codex-gods-and-rich-houses.md.
import { expect, test } from 'bun:test';
import { OFFERING } from '../src/data/gods';
import { LOAD, ROOM } from '../src/data/goods';
import { PARTNER_DEFS, partnersOf } from '../src/data/trade';
import { GROVE, PLANTS } from '../src/data/vines';
import { MONTH, SCHEDULE } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { freeNoticeNow } from '../src/sim/freePlay';
import { gift } from '../src/sim/gods';
import { countMade, flow } from '../src/sim/goods';
import { stepGroves } from '../src/sim/groves';
import { giveOffering, offeringProblem } from '../src/sim/offerings';
import { foodOfLand, yearAhead } from '../src/sim/outlook';
import { holdFeast } from '../src/sim/people';
import { loadTown, saveTown } from '../src/sim/save';
import { sceneOf } from '../src/sim/story/facts';
import type { Town } from '../src/sim/town';
import { mostLoads, saleLimit } from '../src/sim/trade';
import { planSelling } from '../src/sim/traders';
import type { TradeTrip, Walker } from '../src/sim/types';
import { hasFeast } from '../src/view/gods';
import { add, godTown, raise, savedGodTown } from './god-town';
import { GROVE_JARS } from './groveLaw';
import { TownLaw } from './law';
import { buildPress } from './players/vines';
import { BANK, MAIN as COAST_STREET, coast, ready } from './small-coast';
import { MAIN, runTo } from './small-valley';
import { during, OLD_MONEY, playWith } from './switches';

playWith({ gods: true });

// ---------- Minerva in the press ----------
test('Minerva fills a press to its last place, and not further', () => {
  const { t } = godTown();
  raise(t, 'minerva');
  const press = add(t, 'winePress', 26, MAIN + 1);
  const open = (jars: number, wine: number) => {
    press.press = { tended: 0, work: 0, bits: 0, jars };
    press.stock.wine = wine;
    const before = flow(t, 'wine').made;
    stepGroves(t, SCHEDULE.fieldAt);
    const made = flow(t, 'wine').made - before;
    expect(press.stock.wine).toBe(wine + made);
    return made;
  };
  runTo(t, GROVE.opens);
  expect(t.state.tick % MONTH).toBeLessThan(SCHEDULE.fieldAt);
  const room = ROOM.winePress!.wine!;
  // All that one press can pick in a year finds room with her gift.
  const most = GROVE.most * PLANTS.vine.units;
  const all = open(most, 0);
  expect(all).toBeGreaterThan(most);
  expect(all).toBeLessThanOrEqual(room);
  expect(open(most, room - most)).toBe(most);
});

test('an almost full oil mill takes what still fits, with or without her gift', () => {
  const { t } = savedGodTown();
  const mill = Object.assign(buildPress(t, 'olivePress')!, { site: 0 });
  raise(t, 'minerva', { y: 20 });
  for (const tree of Object.values(t.state.freePlay!.groves!)) tree.since -= PLANTS.olive.full + 12;
  const room = ROOM.olivePress!.oil!;
  while (today(t).month !== PLANTS.olive.picks[0]) t.step();
  mill.press = { tended: PLANTS.olive.care, work: 0, bits: 0, jars: 0 };
  // The next olives bring her whole unit.
  t.state.freePlay!.gods = { rest: { oil: 90 } };
  mill.stock.oil = room - PLANTS.olive.units;
  const before = flow(t, 'oil').made;
  while (flow(t, 'oil').made === before) {
    mill.staffed = true;
    t.step();
  }
  expect(mill.stock.oil).toBe(room);
});

test('the law of the jars knows her gift, and nothing beyond it', () => {
  const { t } = godTown();
  raise(t, 'minerva');
  const press = add(t, 'winePress', 26, MAIN + 1);
  runTo(t, GROVE.opens);
  press.press = { tended: 0, work: 0, bits: 0, jars: 20 };
  const law = new TownLaw(t, [GROVE_JARS]);
  while (press.press.jars) t.step();
  expect(press.stock.wine).toBe(24);
  expect(law.check()).toEqual([]);
  countMade(t, 'wine', 1);
  press.stock.wine = ROOM.winePress!.wine! + 1;
  expect(law.check()).toEqual([
    `jars: press ${press.id} holds 101 wine`,
    'jars: 1 wine came from 0 open jars',
  ]);
});

test('the forecast sells no more wine and oil than there is, when no new ones come', () => {
  for (const [kind, good] of [
    ['winePress', 'wine'],
    ['olivePress', 'oil'],
  ] as const) {
    const sold = [false, true].map((minerva) => {
      const { t } = godTown();
      if (minerva) raise(t, 'minerva');
      add(t, 'store', 26, MAIN + 1);
      add(t, kind, 29, MAIN + 1, { staffed: true, stock: { [good]: 50 } });
      for (const partner of partnersOf(t.map))
        if (mostLoads(t, partner, good, 'sell')) t.setTrade(partner, good, { kind: 'sell', loads: 0 });
      const trips = yearAhead(t).trips.filter((trip) => trip.good === good);
      return trips.reduce((sum, { units }) => sum + units, 0);
    });
    expect(sold[0], good).toBeGreaterThan(0);
    expect(sold[0], good).toBeLessThanOrEqual(50);
    expect(sold[1], good).toBe(sold[0]);
  }
});

// ---------- an offering that gave nothing yet ----------
/** Mercury got his offering, and Cortona may buy pottery. */
function offeredTown(stock: number) {
  const { t, homes } = godTown();
  add(t, 'store', 26, MAIN + 1, { stock: { pottery: stock } });
  const temple = raise(t, 'mercury', { x: 8 });
  t.setTrade('cortona', 'pottery', { kind: 'sell', loads: 0 });
  t.clearUndo();
  expect(giveOffering(t, temple.id)).toBe('');
  return { t, homes, temple };
}
const isSpent = (t: Town) => !!t.state.freePlay!.gods?.favour?.used;
/** One visit from Cortona, who may take so many units. */
function visit(t: Town, room: number) {
  const trip: TradeTrip = { partner: 'cortona', year: t.state.freePlay!.trade.year, stops: [], load: {} };
  planSelling(t, trip, room);
  return trip.stops.reduce((sum, { units }) => sum + units, 0);
}

test('a load that Cortona buys each year leaves the offering to Mercury whole', () => {
  const { t, temple } = offeredTown(400);
  const coins = t.state.money;
  expect(visit(t, 2 * LOAD)).toBe(2 * LOAD);
  expect(isSpent(t)).toBe(false);
  expect(t.undo()).toBe(true);
  expect(t.state.money).toBe(coins + OFFERING.coins);
  expect(offeringProblem(t, temple)).toBe('');
});

test('a load over the limit of the year, or a better price for it, spends the offering', () => {
  const { t } = offeredTown(400);
  // All that he buys without the help of Mercury.
  const usual = (saleLimit(t, 'cortona', 'pottery') - OFFERING.sales.each) * LOAD;
  during(OLD_MONEY, () => {
    expect(visit(t, usual)).toBe(usual);
    expect(isSpent(t)).toBe(false);
    expect(visit(t, LOAD)).toBe(LOAD);
    expect(isSpent(t)).toBe(true);
  });
  const { t: other } = offeredTown(400);
  visit(other, 2 * LOAD);
  expect(isSpent(other)).toBe(false);
  // Mercury makes his shelf look emptier, so he pays more for the next one.
  visit(other, LOAD);
  expect(isSpent(other)).toBe(true);
});

test('an empty barge that never sails in winter leaves the offering to Portunus whole', () => {
  const sail = (wool: number) => {
    const t = coast();
    t.state.freePlay!.card = -1;
    t.state.freePlay!.rank = 4;
    const quay = ready(t, 'quay', 12, BANK);
    raise(t, 'portunus', { x: 16, y: COAST_STREET - 3 });
    t.rebuild();
    t.setTrade('pisae', 'wool', { kind: 'sell', loads: 0 });
    runTo(t, 12);
    quay.stock = { wool };
    const month = t.month();
    t.state.freePlay!.gods = { rest: {}, favour: { god: 'portunus', since: month, until: month + 12 } };
    while (t.state.tick % MONTH < PARTNER_DEFS.pisae.comes + 2) t.step();
    return { barge: t.state.walkers.some(({ job }) => job === 'barge'), spent: isSpent(t) };
  };
  expect(sail(0)).toEqual({ barge: false, spent: false });
  expect(sail(80)).toEqual({ barge: true, spent: true });
});

test('the winter notice knows that Portunus lets the barges sail on', () => {
  const t = coast();
  t.state.freePlay!.card = -1;
  t.state.freePlay!.rank = 4;
  raise(t, 'portunus', { x: 16, y: COAST_STREET - 3 });
  t.rebuild();
  runTo(t, 10);
  const says = (key: string) => freeNoticeNow(t, { key, text: 'as it was', kind: 'important', tick: 0 });
  const road = `winterRoad-${sceneOf(t).year}`;
  expect(says('quayWinter')).not.toContain('Portunus');
  const month = t.month();
  const favour = (months: number) => {
    t.state.freePlay!.gods = { rest: {}, favour: { god: 'portunus', since: month, until: month + months } };
  };
  favour(12);
  expect(says('quayWinter')).toContain('Portunus');
  expect(says('quayWinter')).not.toContain('carts carry');
  expect(says(road)).toContain('Portunus');
  expect(says('quayWinter')).toContain('until the end of February');
  // From October on, for three months.
  favour(3);
  expect(says('quayWinter')).toContain('until the end of December');
});

// ---------- two temples of one god, in a save of another version ----------
test('a second temple of Diana brings no pork, in the forecast as in the yard', () => {
  const pork = [1, 2].map((temples) => {
    const { t } = savedGodTown();
    add(t, 'granary', 26, 25);
    for (let i = 0; i < temples; i++) raise(t, 'diana', { x: 8 + 5 * i, y: 20, whole: false });
    const { town } = loadTown(saveTown(t));
    const year = foodOfLand(town!);
    const before = flow(town!, 'pork').made;
    for (let i = 0; i < 12 * MONTH; i++) town!.step();
    return { year, made: flow(town!, 'pork').made - before };
  });
  expect(pork[0]).toEqual({ year: 36, made: 36 });
  expect(pork[1]).toEqual(pork[0]);
});

// ---------- what an offering leaves behind ----------
/** An open temple of Minerva with a clear street, and a bakery at work. */
function bakingTown() {
  const { t } = godTown();
  add(t, 'store', 26, MAIN + 1, { stock: { cloth: 40 } });
  add(t, 'bakery', 15, MAIN + 1);
  const temple = raise(t, 'minerva', { x: 8 });
  return { t, temple };
}

test('Undo of an offering takes the part of a loaf back too', () => {
  for (const rest of [undefined, 30]) {
    const { t, temple } = bakingTown();
    t.state.freePlay!.gods = { rest: rest === undefined ? {} : { bread: rest } };
    const before = structuredClone(t.state.freePlay!.gods);
    expect(giveOffering(t, temple.id)).toBe('');
    expect(gift(t, 'bread', 6)).toBe(0);
    expect(t.undo()).toBe(true);
    expect(t.state.freePlay!.gods).toEqual(before);
  }
});

test('somebody whom nobody knows comes after each offering, and not after one that was refused or taken back', () => {
  const { t, temple } = bakingTown();
  const strangers = () => t.state.walkers.filter(({ job }) => job === 'stranger');
  t.state.money = 0;
  expect(giveOffering(t, temple.id)).not.toBe('');
  expect(strangers()).toHaveLength(0);
  t.state.money = 1000;
  expect(giveOffering(t, temple.id)).toBe('');
  expect(strangers().map(({ bld }) => bld)).toEqual([temple.id]);
  t.undo();
  expect(strangers()).toHaveLength(0);
  expect(giveOffering(t, temple.id)).toBe('');
  expect(strangers()).toHaveLength(1);
});

// ---------- what one sees ----------
test('guests of Vulcan hang no garlands on Hercules across the street, before and after a save', () => {
  const { t } = savedGodTown();
  const vulcan = raise(t, 'vulcan', { x: 14, y: 21 });
  const hercules = raise(t, 'hercules', { x: 14, y: 25 });
  const feasts = (town: Town) => [vulcan, hercules].map(({ id }) => hasFeast(town, town.bld(id)!));
  const isBack = (w: Walker) => w.stays !== undefined && w.place === undefined;
  holdFeast(t, vulcan);
  let town = t;
  let seen = 0;
  for (let i = 0; i < 2 * MONTH && town.state.walkers.some(({ stays }) => stays); i++) {
    town.step();
    if (!town.state.walkers.some(({ stays }) => stays)) break;
    expect(feasts(town), `tick ${i}`).toEqual([true, false]);
    if (!town.state.walkers.some(isBack) || seen++ !== 50) continue;
    town = loadTown(saveTown(town)).town!;
    expect(feasts(town)).toEqual([true, false]);
  }
  expect(seen).toBeGreaterThan(50);
});

test('the forecast of the bread ends the favour of Minerva with its last month', () => {
  const foodWith = (left: number | undefined) => {
    const { t } = bakingTown();
    add(t, 'granary', 20, MAIN + 1, { stock: { grain: 200 } });
    const bakery = t.state.blds.find(({ kind }) => kind === 'bakery')!;
    bakery.staffed = true;
    for (const b of t.state.blds) if (b.kind === 'plot') Object.assign(b, { q: 2 });
    t.state.tick += 20 * MONTH;
    const until = t.month() + (left ?? 0);
    if (left !== undefined)
      t.state.freePlay!.gods = { rest: {}, favour: { god: 'minerva', since: until - 12, until } };
    t.state.blds.find(({ kind }) => kind === 'minerva')!.god!.opened = 0;
    return yearAhead(t).food;
  };
  const [none, two, all] = [foodWith(undefined), foodWith(2), foodWith(12)];
  const more = (one: number[], at: number) => one[at] - none[at];
  expect(more(two, 1)).toBeCloseTo(more(all, 1));
  expect(more(two, 1)).toBeGreaterThan(5);
  // From the third month on ten loaves are ten again. Some of the eleventh ones spoil.
  for (const at of [2, 4, 7]) expect(Math.abs(more(two, at) - more(two, 1))).toBeLessThan(0.5);
  expect(more(all, 7)).toBeGreaterThan(more(two, 7) + 10);
});

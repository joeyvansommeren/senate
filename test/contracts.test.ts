import { expect, test } from 'bun:test';
import { CONTRACT } from '../src/data/contracts';
import { LOAD } from '../src/data/goods';
import { guides } from '../src/data/handbook/guides';
import type { Level } from '../src/data/levels';
import { VALLEY } from '../src/data/maps';
import { WINTER_CARD } from '../src/data/text/cards';
import { TOWN_ORDER } from '../src/data/text/townOrder';
import { ORDERS } from '../src/data/townOrder';
import { MONTH } from '../src/data/year';
import { annalWords, writeYear } from '../src/sim/annals';
import { today } from '../src/sim/calendar';
import { canSign, contractLine, currentDeal, signContract } from '../src/sim/contracts';
import { yearAhead } from '../src/sim/outlook';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { answerOrder, onCarts, orderOfYear, promisedForOrder, smallerPledge } from '../src/sim/townOrder';
import { goodsToTrade, tradeRows } from '../src/sim/trade';
import { orderChoices, terms, winterReceipt } from '../src/ui/contracts';
import { bookRules } from '../src/ui/handbook/rules';
import { keyOf, putTown, type Store } from '../src/ui/places';
import { furtherSave, placeOf } from '../src/ui/saveNames';
import { packTowns, unpackTowns } from '../src/ui/townFile';
import { answerBuyer } from '../tools/random-player';
import { WINTER_BARGAIN } from './contractLaw';
import { TownLaw } from './law';
import { NEWS_BOOK } from './newsLaw';
import { during } from './switches';

const spring = 4 * 12;
const due = spring + 9;
function offer(grain = 0, level: Level = 'stern') {
  const town = new Town(VALLEY, 'freePlay', level);
  town.pave(Array.from({ length: 16 }, (_, i) => 24 * VALLEY.size + i + 3));
  const store = town.place('store', 6, 25)!;
  store.site = 0;
  for (const x of [13, 15]) {
    const home = town.place('plot', x, 22)!;
    Object.assign(home, { site: 0, live: true, q: 3, floors: 3, pantry: { grain: 90 } });
  }
  store.stock.pottery = 4 * LOAD;
  town.state.blds.find((b) => b.kind === 'family')!.stock.grain = grain;
  town.rebuild();
  town.clearUndo();
  town.state.tick = spring * MONTH + ORDERS.asksAt;
  const free = town.state.freePlay!;
  free.trade.year = today(town).year;
  free.order = { partner: 'pisae', good: 'pottery', state: 'asked', due, units: 2 * LOAD, sent: 0 };
  free.news!.events.order = {
    partner: 'pisae',
    good: 'pottery',
    state: 'said',
    cycle: free.trade.year,
    at: spring,
    until: spring + 2,
  };
  return town;
}
function until(t: Town, month: number, tick = ORDERS.asksAt) {
  while (t.state.tick < month * MONTH + tick) t.step();
}
test('only the grain seller can offer two years, from the fifth spring, in a new free town', () => {
  const t = offer();
  const f = t.state.freePlay!;
  const order = f.order!;
  expect(canSign(t)).toBe(true);
  order.partner = 'cortona';
  expect(canSign(t)).toBe(false);
  order.partner = 'pisae';
  order.due -= 12;
  t.state.tick -= 12 * MONTH;
  expect(canSign(t)).toBe(false);
  order.due += 12;
  t.state.tick += 12 * MONTH;
  t.setTrade('cortona', 'grain', { kind: 'sell', loads: 3 });
  expect(canSign(t)).toBe(false);
  t.undo();
  expect(canSign(t)).toBe(true);
  delete f.contracts;
  expect(canSign(t)).toBe(false);
  expect(loadTown(saveTown(t)).town!.state.freePlay!.contracts).toBeUndefined();
  expect(during({ contracts: false }, offer).state.freePlay!.contracts).toBeUndefined();
});
test('undo returns the question before time moves, then the ordinary one-year answer stays possible', () => {
  const t = offer();
  signContract(t);
  expect(orderOfYear(t)?.state).toBe('taken');
  expect(t.setTrade('cortona', 'grain', { kind: 'sell', loads: 0 })).not.toBe('');
  t.undo();
  expect(canSign(t)).toBe(true);
  answerOrder(t, true);
  signContract(t);
  expect(currentDeal(t)).toBeUndefined();
});
test('two actual autumn visits, one receipt and the same order next March without asking', () => {
  const t = offer();
  const f = t.state.freePlay!;
  signContract(t);
  const deal = currentDeal(t)!;
  until(t, due - 2, 3);
  expect(deal.received).toEqual([0, 0]);
  const stop = t.state.walkers.flatMap((w) => w.trip?.stops ?? []).find((s) => s.winter === due);
  expect(stop?.units).toBe(CONTRACT.perVisit);
  expect(stop?.price).toBe(CONTRACT.price);
  const copy = loadTown(saveTown(t)).town!;
  expect(copy.state).toEqual(t.state);
  until(t, due);
  until(copy, due);
  expect(copy.state).toEqual(t.state);
  expect(deal.received).toEqual([2 * CONTRACT.perVisit, 0]);
  expect(f.trade.done.pisae.bought.grain).toBe(2 * CONTRACT.perVisit);
  expect(t.state.coins!.bought!.reduce((a, b) => a + b, 0)).toBe(-4 * CONTRACT.price);
  expect(f.order?.state).toBe('done');
  until(t, due + 3);
  expect(f.order).toMatchObject({
    partner: 'pisae',
    good: 'pottery',
    units: 2 * LOAD,
    sent: 0,
    state: 'taken',
    due: due + 12,
  });
  expect(f.news!.events.order?.cycle).toBe(today(t).year);
  expect(canSign(t)).toBe(false);
  until(t, due + 12);
  expect(deal.received).toEqual([80, 80]);
  expect(f.contracts!.kept).toBe(due + 12);
  expect(currentDeal(t)).toBeUndefined();
});
test('a second visitor waits for April when the promised order returns in March', () => {
  const town = offer();
  signContract(town);
  until(town, due + 3, 0);
  town.setTrade('pisae', 'grain', { kind: 'buy', loads: 6 });
  const events = town.state.freePlay!.news!.events;
  events['thanks-pisae'] = {
    cycle: due,
    state: 'waits',
    at: due + 3,
    until: due + 4,
    partner: 'pisae',
    good: 'grain',
  };
  const news = new TownLaw(town, [NEWS_BOOK]);
  until(town, due + 3);
  expect(events.order).toMatchObject({ state: 'said', at: due + 3 });
  expect(events['thanks-pisae'].state).toBe('waits');
  expect(news.check()).toEqual([]);
  until(town, due + 4);
  expect(events['thanks-pisae']).toMatchObject({ state: 'said', at: due + 4 });
  expect(news.check()).toEqual([]);
});

test('one slow cart cannot fulfil both years of the same bargain', () => {
  const town = offer();
  const store = town.state.blds.find((b) => b.kind === 'store')!;
  store.stock.pottery = 0;
  signContract(town);
  until(town, due - 1, 2);
  store.stock.pottery = 2 * LOAD;
  while (town.month() < due && !onCarts(town, orderOfYear(town)!)) town.step();
  const last = town.state.walkers.find((w) => w.trip?.ordered)!;
  expect(last.trip?.ordered?.units).toBe(40);
  // Hold the November cart on its return journey through the March renewal.
  while (town.state.tick < (due + 3) * MONTH + ORDERS.asksAt) {
    last.wait = 2;
    town.step();
  }
  const second = orderOfYear(town)!;
  expect(second.due).toBe(due + 12);
  expect(promisedForOrder(town, second)).toBe(0);
  expect(onCarts(town, second)).toBe(0);
  until(town, due + 12);
  expect(second.sent).toBe(0);
  expect(town.state.freePlay!.contracts!.broken).toBe(due + 12);
});

test('a late shipment ends the bargain and the partner waits two years', () => {
  const t = offer();
  t.state.blds.find((b) => b.kind === 'store')!.stock.pottery = 0;
  signContract(t);
  until(t, due);
  expect(t.state.freePlay!.contracts!.broken).toBe(due);
  expect(currentDeal(t)).toBeUndefined();
  const order = orderOfYear(t)!;
  for (const year of [1, 2, 3]) {
    order.state = 'asked';
    order.due = due + year * 12;
    t.state.tick = (order.due - 9) * MONTH + ORDERS.asksAt;
    expect(canSign(t)).toBe(year === 3);
  }
});

test('a late receipt on Calm still tells the truth once the two years have passed', () => {
  const town = offer(0, 'calm');
  town.state.blds.find((b) => b.kind === 'store')!.stock.pottery = 0;
  signContract(town);
  until(town, due + 25);
  const order = orderOfYear(town)!;
  expect(order).toMatchObject({ due, state: 'late' });
  expect(order.letDown).toBeUndefined();
  expect(town.state.freePlay!.contracts!.broken).toBe(due);
  expect(currentDeal(town)).toBeUndefined();
  const receipt = winterReceipt(town, order);
  expect(receipt).toContain('2 years');
  expect(receipt).not.toContain('we can take only single orders');
});

test('the last visit counts only the grain that fits and Stern sends no new cart in winter', () => {
  const t = offer();
  signContract(t);
  const family = t.state.blds.find((b) => b.kind === 'family')!;
  until(t, due - 1, 2);
  family.stock.grain = 15 * LOAD - 12;
  t.step();
  const incoming = t.state.walkers.flatMap((w) => w.trip?.stops ?? []).find((s) => s.winter === due)!;
  expect(incoming.units).toBe(12);
  family.stock.grain = 15 * LOAD - 7;
  const before = t.state.money;
  until(t, due - 1, 600);
  expect(currentDeal(t)!.received[0]).toBe(CONTRACT.perVisit + 7);
  expect(before - t.state.money).toBeCloseTo((7 * CONTRACT.price) / LOAD);
  until(t, due + 2, 500);
  expect(t.state.walkers.some((w) => w.trip)).toBe(false);
});

test('each month of both years opens with the same promise and paid grain', () => {
  const t = offer();
  signContract(t);
  for (let month = spring + 1; month <= due + 15; month++) {
    for (const tick of [0, ORDERS.asksAt, 150]) {
      until(t, month, tick);
      const copy = loadTown(saveTown(t)).town;
      expect(copy?.state.freePlay?.contracts, `month ${month} tick ${tick}`).toEqual(
        t.state.freePlay!.contracts,
      );
    }
  }
});

test('a copy from a file pays once for a cart already on the road', async () => {
  const town = offer();
  signContract(town);
  until(town, due - 1, 3);
  const text = saveTown(town, { town: 'first', revision: 4, waiting: [] });
  const saves = [{ name: placeOf(town), text }];
  const file = await unpackTowns(await packTowns({ towns: [{ saves, pictures: [] }], marks: {} }));
  if (typeof file === 'string') throw Error(file);
  const keys = new Map<string, string>();
  const store: Store = {
    get: (key) => keys.get(key) ?? null,
    set: (key, value) => {
      keys.set(key, value);
      return true;
    },
    remove: (key) => keys.delete(key),
    keys: (prefix) => [...keys.keys()].filter((key) => key.startsWith(prefix)),
  };
  const place = furtherSave(town.state.map, 'copy');
  expect(putTown(store, place, file.towns[0].saves, 'second', true)).toBe(true);
  const read = loadTown(store.get(keyOf(store, place))!);
  if (!read.town) throw Error(read.problem);
  expect(read.stamp.town).toBe('second');
  const copy = read.town;
  expect(copy.state).toEqual(town.state);
  until(copy, due);
  expect(currentDeal(copy)?.received).toEqual([80, 0]);
  expect(copy.state.coins!.bought!.reduce((sum, paid) => sum + paid, 0)).toBe(-96);
  expect(currentDeal(town)?.received).toEqual([40, 0]);
  until(town, due);
  expect(copy.state).toEqual(town.state);
});

test('unreadable terms and stray winter marks drop without losing a town or an ordinary order', () => {
  const town = offer();
  signContract(town);
  until(town, due - 2, 3);
  const free = town.state.freePlay!;
  for (const stale of [
    false,
    null,
    [],
    { unknown: true },
    { broken: due + 120 },
    { deal: { ...currentDeal(town), partner: 'clavenna' } },
    { deal: { ...currentDeal(town), good: { toString: null } } },
    { deal: { ...currentDeal(town), received: [400, 0] } },
    { deal: { ...currentDeal(town), firstDue: due + 12 } },
  ]) {
    const raw = JSON.parse(saveTown(town));
    raw.state.freePlay.contracts = stale;
    const opened = loadTown(JSON.stringify(raw)).town!;
    expect(opened.state.freePlay?.contracts).toBeUndefined();
    expect(opened.state.freePlay?.order).toEqual(free.order);
    expect(opened.state.walkers.some((w) => w.trip?.stops.some((s) => s.winter !== undefined))).toBe(false);
  }
});

test('a stale memory cannot turn one receipt into two or a missed order into a kept word', () => {
  const town = offer();
  signContract(town);
  until(town, due);
  const free = town.state.freePlay!;
  expect(free.order!.state).toBe('done');
  const readWith = (memory: object) => {
    const raw = JSON.parse(saveTown(town));
    raw.state.freePlay.contracts = memory;
    const opened = loadTown(JSON.stringify(raw)).town!;
    expect(opened.state.freePlay!.order).toEqual(free.order);
    expect(opened.state.freePlay!.contracts).toBeUndefined();
    expect(winterReceipt(opened, orderOfYear(opened)!)).toBe('');
  };
  readWith({ ...free.contracts, broken: due });
  town.state.blds.find((b) => b.kind === 'store')!.stock.pottery = 0;
  until(town, due + 12);
  expect(free.order!.state).toBe('late');
  readWith({ deal: free.contracts!.deal, kept: due + 12 });
  readWith({ kept: due + 12 });
});

test('a saved buyer cannot break off in year one and thank us for both years', () => {
  const town = offer();
  signContract(town);
  until(town, due + 12);
  const raw = JSON.parse(saveTown(town));
  const book = raw.state.freePlay.contracts;
  expect(book.kept).toBe(due + 12);
  book.broken = due;
  const opened = loadTown(JSON.stringify(raw)).town!;
  expect(opened.state.freePlay!.contracts).toBeUndefined();
  expect(orderOfYear(opened)).toEqual(orderOfYear(town));
});

test('a winter receipt needs a visit and matching purchases in the open year', () => {
  const town = offer();
  signContract(town);
  const family = town.state.blds.find((b) => b.kind === 'family')!;
  until(town, due - 2, 2);
  family.stock.grain = 15 * LOAD;
  for (const tick of [2, 300]) {
    until(town, due - 2, tick);
    expect(town.state.freePlay!.trade.done.pisae.bought.grain ?? 0).toBe(0);
    const raw = JSON.parse(saveTown(town));
    raw.state.freePlay.contracts.deal.received[0] = 40;
    const opened = loadTown(JSON.stringify(raw)).town!;
    expect(opened.state.freePlay!.contracts).toBeUndefined();
    expect(opened.state.money).toBe(town.state.money);
  }
});

test('the random player can sign and Undo until the first reservation, even while the clock runs', () => {
  const t = offer();
  expect(answerBuyer(t, () => 3)).toBe('contract');
  t.step();
  t.undo();
  expect(canSign(t)).toBe(true);
  signContract(t);
  until(t, spring + 1, 3);
  t.undo();
  expect(orderOfYear(t)?.state).toBe('taken');
  expect(currentDeal(t)).toBeDefined();
});
test('the law sees the paid loads, a false receipt and a second buyer', () => {
  const t = offer();
  signContract(t);
  const law = new TownLaw(t, [WINTER_BARGAIN]);
  while (t.month() < due + 12) {
    t.step();
    const wrong = law.check();
    if (wrong.length) throw Error(wrong.join(', '));
  }
  const deal = currentDeal(t)!;
  deal.received[1]++;
  const faults = law.check().join();
  expect(faults).toContain('too much');
  expect(faults).toContain('no matching grain or payment');
  orderOfYear(t)!.partner = 'cortona';
  expect(law.check().join()).toContain('another order');
});

test('stale prices and loads in excess of the visit lose their mark on opening', () => {
  const t = offer();
  signContract(t);
  until(t, due - 2, 3);
  const stop = t.state.walkers.flatMap((w) => w.trip?.stops ?? []).find((s) => s.winter === due)!;
  for (const change of [
    { price: -1 },
    { winter: due + 12 },
    { winter: { toString: null } },
    { units: CONTRACT.perVisit + 1 },
  ]) {
    const old = { ...stop };
    Object.assign(stop, change);
    // Keep the ordinary trade ledger sound. Only the winter mark should fail.
    t.state.freePlay!.trade.done.pisae.bought.grain = stop.units;
    const opened = loadTown(saveTown(t)).town!;
    expect(opened.state.freePlay!.contracts).toEqual(t.state.freePlay!.contracts);
    const cart = opened.state.walkers.flatMap((w) => w.trip?.stops ?? []).find((s) => s.good === 'grain')!;
    expect(cart.winter).toBeUndefined();
    expect(cart.price).toBeUndefined();
    Object.assign(stop, old);
    t.state.freePlay!.trade.done.pisae.bought.grain = stop.units;
  }
  currentDeal(t)!.received[0] = 1;
  expect(loadTown(saveTown(t)).town!.state.walkers.some((w) => w.trip?.stops.some((s) => s.winter))).toBe(
    false,
  );
});

test('neither the last coins on credit nor the annual limit can be spent twice', () => {
  const town = offer();
  signContract(town);
  until(town, due - 2, 2);
  const bought = town.state.freePlay!.trade.done.pisae.bought;
  const limit = town.rules.partners.pisae.sells.grain! * LOAD;
  bought.grain = limit - LOAD;
  town.step();
  expect(bought.grain).toBe(limit);
  town.state.money = town.creditLimit + CONTRACT.price / 2;
  until(town, due - 2, 600);
  expect(currentDeal(town)?.received[0]).toBe(LOAD / 2);
  expect(bought.grain).toBe(limit - LOAD / 2);
  expect(town.state.money).toBe(town.creditLimit);
});

test('a refusal costs no trust, and a missed second order leaves the first winter on the receipt', () => {
  const town = offer();
  answerOrder(town, false);
  expect(town.state.freePlay!.contracts).toEqual({});
  expect(canSign(town)).toBe(true);
  signContract(town);
  until(town, due);
  town.state.blds.find((b) => b.kind === 'store')!.stock.pottery = 0;
  until(town, due + 12);
  const book = town.state.freePlay!.contracts!;
  expect(book.broken).toBe(due + 12);
  expect(book.kept).toBeUndefined();
  expect(book.deal?.received[0]).toBe(2 * CONTRACT.perVisit);
  expect(currentDeal(town)).toBeUndefined();
  expect(loadTown(saveTown(town)).town?.state.freePlay?.contracts).toEqual(book);
});

const linesOf = (text: string) => [...text.matchAll(/<p[^>]*>(.*?)<\/p>/g)].map((match) => match[1]);
test('one question: a line for each answer, and one for what the second costs', () => {
  const town = offer();
  const order = orderOfYear(town)!;
  for (const state of ['asked', 'refused'] as const) {
    order.state = state;
    expect(orderChoices(town, order).two).toBe(true);
    const lines = linesOf(terms(town, order));
    if (state === 'refused') expect(lines.shift()).toContain('1 June');
    expect(lines).toHaveLength(3);
    // Two words more for the label.
    for (const line of lines) expect(line.split(' ').length, line).toBeLessThanOrEqual(18);
    const [one, two, price] = lines;
    // Both years he pays the bonus only if all of it is there in time, and this date stands beside it.
    expect(one).toContain('2 loads of pottery before December, for 154 coins');
    expect(two).toContain('4 loads of grain at 24 coins, not 30');
    expect(price).toContain('no grain sales and no order from Cortona');
    expect(price).toContain('One late order ends it');
  }
  expect(winterReceipt(town, order)).toBe('');
  signContract(town);
  expect(winterReceipt(town, order)).toContain('Year 1 of 2');
  expect(winterReceipt(town, order)).toContain('October and November');
  until(town, due);
  expect(winterReceipt(town, order)).toContain('4 loads of grain, for 96 coins');
  expect(winterReceipt(town, order)).not.toContain('October');
  until(town, due + 3);
  expect(winterReceipt(town, orderOfYear(town)!)).toContain('Year 2 of 2');
  expect(winterReceipt(town, orderOfYear(town)!)).toContain('October');
  until(town, due + 12);
  expect(winterReceipt(town, orderOfYear(town)!)).toContain('We kept our word');
  expect(winterReceipt(town, orderOfYear(town)!)).toContain('8 loads of grain, for 192 coins');
});
test('a refused fish order keeps both its warning and deadline within four lines', () => {
  const town = offer();
  const order = orderOfYear(town)!;
  const lines = linesOf(terms(town, { ...order, good: 'fish', state: 'refused' }, TOWN_ORDER.fish));
  expect(lines).toHaveLength(4);
  expect(lines[0]).toContain(TOWN_ORDER.refused);
  expect(lines[0]).toContain(TOWN_ORDER.fish);
});
test('who cannot send the first order in time gets the ordinary question, until he can', () => {
  const town = offer();
  const order = orderOfYear(town)!;
  const store = town.state.blds.find((b) => b.kind === 'store')!;
  for (const [stock, isOffered] of [
    [LOAD, false],
    [4 * LOAD, true],
  ] as const) {
    store.stock.pottery = stock;
    town.revision++;
    const smaller = smallerPledge(town, order);
    expect(!!smaller).toBe(!isOffered);
    const choices = orderChoices(town, order);
    expect(choices.two).toBe(isOffered);
    expect(choices.less).toEqual(smaller);
  }
});

test('years later only this buyer speaks about the last bargain, even after opening a save', () => {
  const town = offer();
  const next = { ...orderOfYear(town)!, due: due + 12 * 7 };
  signContract(town);
  until(town, due + 12);
  const kept = loadTown(saveTown(town)).town!;
  expect(contractLine(kept, next, 'asked')).toContain('kept your word');
  expect(contractLine(kept, { ...next, partner: 'cortona' }, 'asked')).toBeUndefined();
  const book = kept.state.freePlay!.contracts!;
  book.broken = due + 12 * 4;
  kept.state.tick = (next.due - 9) * MONTH + ORDERS.asksAt;
  expect(contractLine(kept, next, 'asked')).toContain('ran short');
  expect(winterReceipt(kept, next)).toBe('');
});

test('the Annals recognise both outcomes and never credit a later ordinary order to a broken bargain', () => {
  for (const late of [false, true]) {
    const town = offer();
    if (late) town.state.blds.find((b) => b.kind === 'store')!.stock.pottery = 0;
    signContract(town);
    until(town, due + (late ? 1 : 13));
    const free = town.state.freePlay!;
    const year = free.annals!.at(-1)!;
    expect(year.line).toBe(late ? 'contractBroken' : 'contractKept');
    expect(annalWords(year, town.map)).toContain('Pisae');
    if (!late) continue;
    town.state.tick = (due + 13) * MONTH + 1;
    const ordinary = { ...free.order!, due: due + 12, state: 'done' as const, sent: free.order!.units };
    free.order = ordinary;
    expect(winterReceipt(town, ordinary)).toBe('');
    writeYear(town, today(town).year - 1);
    expect(free.annals!.at(-1)?.line).not.toBe('contractKept');
  }
});
test('the card and handbook use the price of the visit, and an old town never sees the bargain', () => {
  const town = offer();
  const trade = () =>
    guides(bookRules(town)!)
      .find((p) => p.id === 'trade')!
      .paragraphs!.join(' ');
  expect(trade()).toContain('96 coins');
  delete town.state.freePlay!.contracts;
  expect(trade()).not.toContain('bargain');
  expect(WINTER_CARD.about).toContain(`${CONTRACT.price} coins`);
  expect(WINTER_CARD.about.split(' ').length).toBeLessThanOrEqual(30);
  expect(WINTER_CARD.says.any).toHaveLength(6);
  for (const sentence of WINTER_CARD.says.any!) expect(sentence.split(' ').length).toBeLessThanOrEqual(12);
});

test('the forecast counts both visits, and Undo cannot make the grain go back out', () => {
  const town = offer();
  town.setTrade('cortona', 'grain', { kind: 'sell', loads: 1 });
  town.setTrade('cortona', 'grain', { kind: 'none', loads: 0 });
  signContract(town);
  const trips = yearAhead(town).trips.filter((trip) => trip.good === 'grain');
  expect(trips.map((trip) => [trip.after, trip.units])).toEqual([
    [7, 40],
    [8, 40],
  ]);
  until(town, spring + 1);
  town.undo();
  expect(town.lastUndo.skipped).toBe(1);
  expect(currentDeal(town)).toBeDefined();
  const sale = tradeRows(town).find((row) => row.good === 'grain' && row.way === 'sell')!;
  expect(sale.order.kind).toBe('none');
  expect(goodsToTrade(town, 'cortona', 'sell')).not.toContain('grain');
  expect(yearAhead(town).trips.some((trip) => trip.partner === 'cortona' && trip.good === 'grain')).toBe(
    false,
  );
  until(town, due);
  expect(town.state.freePlay!.trade.done.cortona.sold.grain ?? 0).toBe(0);
});
test('a winter visit uses the cart once even with ordinary grain purchases on', () => {
  const town = offer();
  signContract(town);
  until(town, due - 2, 2);
  town.setTrade('pisae', 'grain', { kind: 'buy', loads: 12 });
  town.step();
  const stops = town.state.walkers.flatMap((w) => w.trip?.stops ?? []).filter((s) => s.good === 'grain');
  expect(stops).toHaveLength(1);
  expect(stops[0]).toMatchObject({ winter: due, units: CONTRACT.perVisit, price: CONTRACT.price });
});

test('the forecast keeps the cost and grain between the gate and the store', () => {
  const town = offer();
  signContract(town);
  until(town, due - 2, 2);
  const before = yearAhead(town, 0, 2);
  expect(before.coins).toBe(-96);
  town.step();
  const cart = yearAhead(town, 0, 2);
  expect(cart.coins).toBe(-96);
  expect(cart.food.at(-1)).toBeCloseTo(before.food.at(-1)!, 2);
  expect(currentDeal(town)!.received[0]).toBe(0);
  until(town, due - 2, 600);
  expect(yearAhead(town, 0, 2).coins).toBe(-48);
  expect(currentDeal(town)!.received[0]).toBe(40);
});

test('the two-year forecast earns the second winter only if the first order can leave', () => {
  const town = offer();
  signContract(town);
  const forecast = () => yearAhead(town, 0, 24).trips.map(({ good, units, after }) => [good, units, after]);
  expect(forecast()).toEqual([
    ['pottery', 40, 1],
    ['grain', 40, 7],
    ['grain', 40, 8],
    ['pottery', 40, 13],
    ['grain', 40, 19],
    ['grain', 40, 20],
  ]);
  town.state.blds.find((b) => b.kind === 'store')!.stock.pottery = 0;
  expect(forecast()).toEqual([
    ['grain', 40, 7],
    ['grain', 40, 8],
  ]);
  expect(orderOfYear(town)).toMatchObject({ state: 'taken', sent: 0, due });
});

test('after the first receipt the forecast keeps next spring for the same buyer', () => {
  const town = offer();
  signContract(town);
  until(town, due);
  const ahead = yearAhead(town);
  const promised = ahead.trips.filter((trip) => trip.forOrder);
  expect(promised.map((trip) => [trip.partner, trip.good, trip.units, trip.after])).toEqual([
    ['pisae', 'pottery', 40, 4],
  ]);
  expect(orderOfYear(town)?.due).toBe(due);
  expect(orderOfYear(town)?.state).toBe('done');
});

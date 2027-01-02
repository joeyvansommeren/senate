import { expect, test } from 'bun:test';
import { PIECES } from '../src/data/beauty';
import { brewCosts } from '../src/data/beer';
import { BUILDINGS } from '../src/data/buildings';
import { EPISODES } from '../src/data/episodes';
import { LOAD } from '../src/data/goods';
import { handbook } from '../src/data/handbook';
import { LEVELS } from '../src/data/levels';
import { COMUM, FREE_MAPS } from '../src/data/maps';
import { scenarioOf } from '../src/data/scenarios';
import { BUILDING_CARDS, PEOPLE_CARDS, THING_CARDS } from '../src/data/text/cards';
import { buyerReply, EVENT_WORDS, NEWS_WORDS } from '../src/data/text/events';
import { FAVOUR, FAVOUR_LINES, FAVOUR_WORDS } from '../src/data/text/favours';
import { FIRE_NEWS } from '../src/data/text/fire';
import { STREET_WORDS } from '../src/data/text/goodStreet';
import { LEVEL_START_LINES } from '../src/data/text/levels';
import { RANK_ACT_WORDS } from '../src/data/text/rankActs';
import { END_WORDS } from '../src/data/text/story';
import { ORDER_LINES, orderWhy } from '../src/data/text/townOrder';
import { GROUP_NAMES } from '../src/data/text/ui';
import { HARBOUR_WORDS, WOLF_WORDS } from '../src/data/text/visits';
import { BUYERS, OWN_REASONS, REASONS } from '../src/data/townOrder';
import { PARTNER_DEFS } from '../src/data/trade';
import { BOATMAN, WOLF } from '../src/data/visits';
import { MONTH } from '../src/data/year';
import { annalWords, writeYear } from '../src/sim/annals';
import { doorsAt, doorsOf, tileAt, tilesBetween, xyOf } from '../src/sim/ground';
import {
  answerLetter,
  bookOf,
  letterNow,
  scenarioGoals,
  scenarioGuide,
  whyNotAnswer,
} from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { noticeNow, openingCard } from '../src/sim/story';
import { doorsWithoutFood } from '../src/sim/story/advice';
import { sceneOf } from '../src/sim/story/facts';
import { toolsOfSteps } from '../src/sim/story/tools';
import { Town } from '../src/sim/town';
import { tradeRows } from '../src/sim/trade';
import type { Good, Partner } from '../src/sim/types';
import { groupOf } from '../src/ui/groups';
import { bookRules } from '../src/ui/handbook/rules';
import { placeOf } from '../src/ui/saveNames';
import { put, settlers, valley } from './small-valley';

function start(id: string) {
  const { town } = buildScenario(scenarioOf(id));
  while (openingCard(town)) town.nextCard();
  return town;
}

test('a warning about the army leaves room for the soldiers to buy elsewhere', () => {
  const facts = {
    partner: 'mediolanum',
    good: 'grain',
    about: 'grain',
    from: 9,
    to: 11,
    price: 35,
    usual: 30,
  } as const;
  const town = new Town(COMUM, 'freePlay');
  const text = EVENT_WORDS.army.wall!(facts);
  expect(text).toContain('In September a load costs 35 coins');
  const notice = noticeNow(town, { key: 'news-army-1', kind: 'news', text, tick: 0 });
  expect(notice).toContain('may cost 35 coins in September');
  expect(notice.split(/\s+/).length).toBeLessThanOrEqual(25);
  expect(EVENT_WORDS.army.so(facts)).toContain('may cost 35');
  expect(EVENT_WORDS.army.says(facts)).not.toContain('buy our grain');
  expect(EVENT_WORDS.army.spared!(facts)).toContain('30 coins');
});

test('every buyer gives one short reason beside the deadline, also in a saved request', () => {
  const town = new Town(FREE_MAPS[0], 'freePlay');
  for (const partner of Object.keys(BUYERS) as Partner[]) {
    // Who comes to an inn or a port writes no such letter.
    if (PARTNER_DEFS[partner].guest) continue;
    for (const good of Object.keys(REASONS) as Good[]) {
      const order = { partner, good, units: LOAD, sent: 0, due: 9, state: 'asked' } as const;
      for (const need of [...REASONS[good]!, ...(OWN_REASONS[partner] ?? [])]) {
        const reason = orderWhy(need, order);
        // It has a line of its own under the offer.
        expect(reason.split(/\s+/).length, reason).toBeLessThanOrEqual(16);
        const text = ORDER_LINES.asked({ ...order, need });
        const shown = noticeNow(town, { key: 'order-asked-1', text, tick: 0, kind: 'important' });
        expect(shown).toEndWith(reason);
        expect(shown.split(/\s+/).length, shown).toBeLessThanOrEqual(25);
      }
    }
  }
});

test('a buyer gives no earlier wedding deadline or invented months without carts', () => {
  const order = { units: 2 * LOAD, sent: 0, due: 9, state: 'asked' } as const;
  for (const partner of ['pisae', 'mediolanum'] as const) {
    const request = { ...order, partner, need: 'feast', good: 'cloth' } as const;
    expect(ORDER_LINES.asked(request)).toMatch(/October|November/);
    expect(orderWhy(request.need, request)).not.toMatch(/October|November/);
  }
  const pass = { ...order, partner: 'clavenna', good: 'pottery', need: 'pass' } as const;
  expect(orderWhy(pass.need, pass)).not.toContain('until May');
});

test('a late cart cannot have fed the buyer while it is still in town', () => {
  const late = { partner: 'cortona', good: 'fish', state: 'late', sent: 0 } as const;
  expect(buyerReply(late, 2 * LOAD)).toContain('still waiting');
  expect(buyerReply(late, 0)).toContain('No fish came');
  expect(buyerReply({ ...late, sent: LOAD }, LOAD)).toContain('shared the fish');
  expect(buyerReply({ ...late, letDown: true }, LOAD)).toContain('somebody else');
  expect(NEWS_WORDS.onRoad('2')).not.toContain('it leaves');
});

test('the December receipt promises no pay for an order with nothing sent', () => {
  const order = {
    partner: 'cortona',
    good: 'pottery',
    need: 'builders',
    units: 2 * LOAD,
    due: 9,
    state: 'late',
  } as const;
  const town = new Town(FREE_MAPS[0], 'freePlay');
  const receipt = (sent: number) => {
    const text = ORDER_LINES.late({ ...order, sent });
    expect(text).toContain('keep the pay');
    return noticeNow(town, { key: 'order-late-1', text, tick: 0, kind: 'important' });
  };
  expect(receipt(0)).toContain('No pay yet');
  expect(receipt(LOAD)).toContain('keep the pay');
});

test('the creditor takes a full instalment or the smaller balance, never a part chosen by the player', () => {
  const t = start('creditor');
  const book = bookOf(t)!;
  t.state.money = 499;
  expect(t.payLoan()).toContain('499 coins');
  expect(book.loan!.left).toBe(3500);
  expect(scenarioOf('creditor').cards[2]).toContain('Pay 500 coins at a time');
  t.state.money = 3450;
  book.letter = 'smallPayment';
  expect(t.answerLetter('pay')).toBe(true);
  for (let i = 0; i < 3; i++) expect(t.payLoan()).toBe('');
  for (const { partner, good, way } of tradeRows(t))
    if (good === 'pottery' && way === 'sell') t.setTrade(partner, good, { kind: 'sell', loads: 0 });
  expect(scenarioGuide(t)?.task).toContain('Pay 500');
  for (let i = 0; i < 3; i++) expect(t.payLoan()).toBe('');
  expect(book.loan!.left).toBe(200);
  expect(t.payLoan()).toBe('');
  expect([t.state.money, book.loan!.left]).toEqual([0, 0]);
});

test('the creditor names the actual day after the loan changes hands, even with one month left', () => {
  const t = start('creditor');
  const book = bookOf(t)!;
  book.letter = 'sold';
  expect(answerLetter(t)).toBe(true);
  book.loan!.left = 1200;
  book.loan!.holdsStreet = false;
  t.state.tick = (book.ends - 1) * MONTH;
  expect(scenarioGuide(t)?.say).toContain('1 September 22 BCE');
});

test('Rufa can receive grain but no bread. The lamp names what was sent', () => {
  const t = start('the-mark');
  const book = bookOf(t)!;
  book.letter = 'dear';
  const send = letterNow(t)!.choices[0];
  for (const b of t.state.blds) b.stock = {};
  const bin = t.state.blds.find((b) => b.kind === 'granary')!;
  bin.stock.bread = 3 * LOAD;
  expect(whyNotAnswer(t, send)).toBeTruthy();
  bin.stock.grain = 3 * LOAD;
  expect(answerLetter(t, send.id)).toBe(true);
  expect(bin.stock.bread).toBe(3 * LOAD);
  expect(scenarioGoals(t).find((g) => g.id === 'bread')?.text).toContain('Food');
});

test('an open temple in the old count says nothing about a feast in August', () => {
  const t = start('the-mark');
  const book = bookOf(t)!;
  book.letter = 'home';
  book.home = {
    family: 'Figulus',
    town: 'Arretium',
    kilns: 1,
    people: 300,
    foodMonths: 8,
    orderMet: false,
    templeOpen: true,
    paidDebt: true,
  };
  const text = letterNow(t)!.says;
  expect(text).toContain('temple');
  expect(text).not.toContain('had her feast');
});

test('the last guide at the mouth asks for a sale through October, not a full quay', () => {
  const t = start('the-mark');
  expect(t.place('quay', 37, 24)).toBeTruthy();
  for (const kind of ['kiln', 'kiln', 'forester', 'claypit'] as const) {
    t.state.blds.push({ ...t.state.blds[0], id: t.state.next++, kind });
  }
  for (const home of t.state.blds.filter((b) => b.live)) {
    home.floors = 3;
    home.q = 2;
  }
  t.state.tick = 7 * MONTH;
  const step = scenarioGuide(t)!;
  expect(step.task).toContain('October');
  expect(step.task).not.toContain('quay full');
  expect(step.say).toContain('store');
});

test('the guide stops asking for four more plots while the first street fills', () => {
  const t = start('the-mark');
  for (const kind of ['kiln', 'forester', 'claypit', 'quay'] as const) {
    t.state.blds.push({ ...t.state.blds[0], id: t.state.next++, kind });
  }
  expect(scenarioGuide(t)?.tool).toBe('plot');
  expect(t.place('plot', 51, 36)).toBeTruthy();
  // It looks at what these plots miss, and asks for that one thing at its place.
  expect(scenarioGuide(t)).toMatchObject({ tool: 'well', place: tileAt(t, 51, 36) });
  expect(scenarioGuide(t)?.task).toContain('no water');
  expect(t.place('well', 50, 37)).toBeTruthy();
  expect(scenarioGuide(t)?.tool).toBeUndefined();
});

test('the first two episodes teach only what their tools can build', () => {
  const pages = handbook();
  const page = (id: string) => JSON.stringify(pages.find((p) => p.id === id));
  expect(EPISODES[2].start).toMatchObject({ month: 3, year: -27 });
  expect(EPISODES[2].cards[0]).toContain('March 27 BCE');
  expect(END_WORDS[2].you.both).toContain('temple');
  expect(toolsOfSteps(2)).not.toContain('baths');
  expect(page('growth')).toContain('Decent in the second');
  expect(page('home-3')).not.toContain('In the episodes');
  expect(page('modes')).toContain('two partners');
  expect(page('modes')).toContain('Calm');
  expect(placeOf(start('the-mark'))).toBe('scenario-the-mark');
  expect(page('saving')).toContain('The third has its own');
});

test('winter closes partner roads and a blocked home needs more than time', () => {
  expect(LEVEL_START_LINES.stern).toContain('Partner carts');
  for (const task of [RANK_ACT_WORDS.noRoom('shrine'), RANK_ACT_WORDS.noGarden]) {
    expect(task).not.toContain('Wait');
    expect(task).toContain('room');
  }
});

test('the first year can pass without a street, and a food warning can leave grain', () => {
  for (const warning of [false, true]) {
    const t = new Town(FREE_MAPS[0], 'freePlay');
    t.state.tick = 10 * MONTH + 1;
    if (warning)
      t.state.freePlay!.wall.push({ key: 'foodLast', text: '', tick: 6 * MONTH, kind: 'important' });
    writeYear(t, -27);
    const year = t.state.freePlay!.annals![0];
    expect(year.line).toBe(warning ? 'hunger' : 'first');
    expect(annalWords(year)).not.toMatch(/street, a well|food ended/);
  }
});

test('a quiet year or news from Rome needs no local building', () => {
  for (const year of [-22, -17, -13, -12]) {
    const text = annalWords({ line: 'rome', year });
    expect(text).not.toMatch(/our own granary|held the market|behind the shrine|let the fountain/);
  }
  expect(annalWords({ line: 'quietWell', year: -21 })).not.toContain('the well');
  expect(annalWords({ line: 'quietStreet', year: -21 })).not.toContain('The street');
});

test('a better year of sales can still fall short of an earlier year', () => {
  const t = new Town(FREE_MAPS[0], 'freePlay');
  t.state.tick = 34 * MONTH + 1;
  const book = t.state.freePlay!;
  book.annals = [
    { year: -27, sold: 400, line: 'first', people: 0, coins: 100 },
    { year: -26, sold: 100, line: 'quietWell', people: 0, coins: 100 },
  ];
  book.trade.done.pisae.sold = { pottery: 160 };
  writeYear(t, -25);
  const year = book.annals.at(-1)!;
  expect(year.line).toBe('sold');
  expect(annalWords(year)).toContain('last year');
});

test('a town on credit can still order oil and water, and a late delivery can be spared', () => {
  const t = new Town(FREE_MAPS[0], 'freePlay');
  t.state.money = -1;
  expect(t.state.money - WOLF.coins - BOATMAN.coins).toBeGreaterThan(t.creditLimit);
  for (const reason of [WOLF_WORDS.short, HARBOUR_WORDS.short]) expect(reason).toContain('credit');
  expect(NEWS_WORDS.halfOnly).toContain('may');
});

test('the trading cards work on the lake too, including a November sailing', () => {
  const town = new Town(COMUM, 'freePlay');
  expect(town.rules.partners.clavenna.hasBarge).toBe(true);
  for (const card of [BUILDING_CARDS.quay, PEOPLE_CARDS.barge, THING_CARDS.barge]) {
    expect(JSON.stringify(card)).not.toContain('Pisae');
  }
  expect(BUILDING_CARDS.quay!.about).toContain('November');
  expect(start('the-mark').state.freePlay!.visits).toBeUndefined();
  expect(BUILDING_CARDS.quay!.about).toContain('In free play');
});

test('the brewer’s yearly bill follows the cost of repairs in that town', () => {
  expect(BUILDING_CARDS.brewhouse!.about).toContain('On Steady a full year costs 15 coins');
  for (const level of ['calm', 'roman', 'stern'] as const) {
    const t = new Town(COMUM, 'freePlay', level);
    const rules = Object.assign(Object.create(bookRules(t)!), { beer: true, barley: true });
    const page = handbook(rules).find((p) => p.id === 'b-brewhouse')!;
    const bill = page.facts!.find(([k]) => k === 'Costs a year')![1];
    expect(bill).toBe(`${brewCosts(LEVELS[level].upkeep)} coins`);
  }
});

test('a shop 43 tiles from food gets a granary closer to it, but a cart can fetch it at 40', () => {
  for (const y of [10, 13]) {
    const t = valley('freePlay');
    const [home] = settlers(t, 1);
    const shop = put(t, 'food', 39, y);
    shop.site = 0;
    t.rebuild();
    shop.staffed = true;
    t.customers.set(shop.id, [home]);
    home.hungry = 2;
    const advice = doorsWithoutFood(sceneOf(t));
    if (y === 10) {
      expect(advice).toMatchObject({ tool: 'granary', task: RANK_ACT_WORDS.closer('food', 'granary') });
      const doors = doorsAt(t, ...xyOf(t, advice!.place!), BUILDINGS.granary.size);
      expect(tilesBetween(t, doorsOf(t, shop), doors, true)).toBeLessThanOrEqual(BUILDINGS.food.fetch!);
      expect(advice?.task?.split(/\s+/).length).toBeLessThanOrEqual(12);
    } else {
      expect(advice?.task).toContain('shelves');
      expect(advice?.place).toBe(tileAt(t, home.x, home.y));
    }
  }
});

test('a nearby granary only shortens the food trip when it can supply the shop', () => {
  const t = valley('freePlay');
  const [home] = settlers(t, 1);
  const shop = put(t, 'food', 39, 10);
  const store = put(t, 'granary', 27, 21);
  shop.site = store.site = 0;
  t.rebuild();
  shop.staffed = store.staffed = true;
  home.hungry = 2;
  t.customers.set(shop.id, [home]);
  const task = () => doorsWithoutFood(sceneOf(t))?.task;
  // It is near enough and empty, and your house is full: no second granary, but a cart.
  expect(task()).toBe(STREET_WORDS.fetch('granary', 'grain'));
  store.stock.fish = LOAD;
  expect(task()).toContain('shelves');
  store.paused = true;
  expect(task()).toBe(RANK_ACT_WORDS.closer('food', 'granary'));
});

test('a one-month warning can already mean debt and keeps its date when read again', () => {
  const town = new Town(COMUM, 'freePlay', 'stern');
  town.state.money = -19;
  const text = 'More goes out than comes in. In 1 month the chest is empty. The ledger says where it goes.';
  const warning = { kind: 'important', key: 'coinsLast', text, tick: 32 * MONTH + 1 } as const;
  town.state.tick = warning.tick;
  const first = noticeNow(town, warning);
  expect(first).toContain('November');
  expect(first).not.toContain('empty in');
  town.state.tick += 2 * MONTH;
  town.state.money = 300;
  expect(noticeNow(town, warning)).toBe(first);
  expect(noticeNow(town, { ...warning, tick: town.state.tick })).toContain('January');
  expect(warning.text).toBe(text);
});

test('the second loss in one fire is distinct in the notice and leaves the saved wall intact', () => {
  const town = new Town(FREE_MAPS[0], 'freePlay');
  const text = FIRE_NEWS.ruin(20, 6, { coins: 30, wood: 1 });
  const first = { kind: 'important', place: 17, tick: 2 * MONTH, key: 'fire-ruin', text } as const;
  const jump = { ...first, place: 19, key: 'fire-jumped', text: FIRE_NEWS.jumped };
  const last = { ...first, place: 19, tick: 3 * MONTH };
  town.state.freePlay!.wall = [first, jump, last];
  expect(noticeNow(town, first)).toBe(text);
  expect(noticeNow(town, last)).toContain('second roof');
  expect(noticeNow(town, last)).toContain('30 coins');
  expect(noticeNow(town, { ...last, place: 31 })).toBe(text);
  expect(noticeNow(town, { ...last, tick: 43 * MONTH })).toBe(text);
  expect(last.text).toBe(text);
});

test('favour receipts in older towns promise neither three particular doors nor exactly one working kiln', () => {
  const t = new Town(COMUM, 'freePlay');
  const read = (key: string, text: string) => noticeNow(t, { text, key, kind: 'news', tick: 0 });
  expect(FAVOUR_LINES.doors.done).toContain('three doors');
  expect(read('favour-done-doors-0', FAVOUR_LINES.doors.done)).toContain('counted the new neighbours');
  expect(FAVOUR_LINES.kilns.missed).toContain('One kiln');
  expect(read('favour-missed-kilns-0', FAVOUR_LINES.kilns.missed)).toStartWith('A kiln');
});

test('a favour gives permission to buy a Memorial, and Caesia counts only a working shop', () => {
  expect(FAVOUR.free).toContain(`${PIECES.trophy.coins} coins`);
  const table = { id: 'table', state: 'asked', asked: 15, due: 39, wants: 12 } as const;
  const task = FAVOUR_WORDS.table.what(table, 6);
  expect(task).toContain('staffed');
  expect(task).not.toContain('24 months');
  for (const { name, who, says } of Object.values(FAVOUR_WORDS))
    expect(`${name} ${who} ${says}`.split(/\s+/).length, name).toBeLessThanOrEqual(25);
});

test('the handbook points to the group with the Memorial tool', () => {
  const group = groupOf('trophy')!;
  expect(group).toBe('gardens');
  expect(
    handbook()
      .find((p) => p.id === 'favours')!
      .paragraphs!.join(' '),
  ).toContain(GROUP_NAMES[group]);
});

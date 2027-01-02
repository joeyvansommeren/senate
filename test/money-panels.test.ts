// The number on a panel is the number in the books. Each row opens one panel of a real town, lets the rule do what the panel says, and
// then reads the chest, the store or the book. The panels are asked as text: nobody draws them here.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { BEDS, MARKET_HALL } from '../src/data/bigTown';
import { GOOD_DEFS, LOAD, ROOM } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { PORT } from '../src/data/posts';
import { scenarioOf } from '../src/data/scenarios';
import { SILVER } from '../src/data/silver';
import { GOOD_NAMES, MONEY_PAGE, PARTNER_NAMES, TRADE } from '../src/data/text';
import { COIN_WORDS } from '../src/data/text/coin';
import { LOAN_WORDS } from '../src/data/text/money';
import { partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { wants } from '../src/sim/carts';
import { strikeCoin } from '../src/sim/coin';
import { coinTotal } from '../src/sim/coins';
import { xyOf } from '../src/sim/ground';
import { borrow, loansOf, payAll, stepLoans } from '../src/sim/lenders';
import { postStageDone, visitOf } from '../src/sim/posts';
import { buildScenario } from '../src/sim/scenarioTown';
import { startRun, stopRun } from '../src/sim/silver';
import { spotFor } from '../src/sim/spots';
import { Town } from '../src/sim/town';
import { paidFor } from '../src/sim/townOrder';
import { keptAtHome, loadsWith, mostExports, mostLoads, tradeOrder, tradeRows } from '../src/sim/trade';
import type { Good, State, TownOrder } from '../src/sim/types';
import { standInPage } from './page-view';
import { Steward, TRADES } from './players/steward';
import { GUEST_HARBOUR, harbour, ready, SEA } from './water-town';

/** Some panels look for their box as soon as they are loaded, so the page has to be there first. */
async function loadPanels() {
  const { game } = await import('../src/ui/game');
  const { loansHtml } = await import('../src/ui/lenders');
  const { loanHtml } = await import('../src/ui/loan');
  const { ordersHtml } = await import('../src/ui/orders');
  const { moneyPage } = await import('../src/ui/pageMoney');
  const { openRow, tradeTable } = await import('../src/ui/pageTrade');
  const { postHtml } = await import('../src/ui/posts');
  const { priceStrip } = await import('../src/ui/priceStrip');
  const { newsSection, orderAsked } = await import('../src/ui/townOrder');
  const { coinScreen } = await import('../src/ui/coin');
  const { silverHtml } = await import('../src/ui/silver');
  const { taxesHtml } = await import('../src/ui/taxes');
  return {
    game,
    loansHtml,
    loanHtml,
    ordersHtml,
    moneyPage,
    tradeTable,
    postHtml,
    priceStrip,
    silverHtml,
    taxesHtml,
    openRow,
    newsSection,
    orderAsked,
    coinScreen,
  };
}
let ui: Awaited<ReturnType<typeof loadPanels>>;
let before: Town;
let back = () => {};
/** A potter's town in the valley, 30 months old. */
let played: Town;
beforeAll(async () => {
  back = standInPage();
  ui = await loadPanels();
  before = ui.game.town;
  const player = new Steward(VALLEY, TRADES.pottery, { people: 400 });
  for (let i = 0; i < 30 * MONTH; i++) {
    if (i % player.ways.pause === 0) player.act();
    player.t.step();
  }
  played = player.t;
}, 60000);
afterAll(() => {
  back();
  ui.game.town = before;
});
const copy = (t = played) => new Town(t.map, structuredClone(t.state) as State);
/** Opens the panel of this town. The signs and the tags are gone, each number stands alone. */
function read(t: Town, panel: () => string) {
  ui.game.town = t;
  return panel()
    .replace(/<svg.*?<\/svg>/gs, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
}
/** The table with the row of this good open. */
function openRowOf(t: Town, good: Good) {
  ui.game.town = t;
  ui.openRow(good);
  return ui.tradeTable([good], () => '–');
}
const live = (t: Town, months: number) => {
  for (let i = 0; i < months * MONTH; i++) t.step();
};

/** The first number behind these words. */
function after(text: string, words: string): number {
  const at = text.indexOf(words);
  const [found] = at < 0 ? [] : (text.slice(at + words.length).match(/[−-]?\d[\d,]*(\.\d+)?/) ?? []);
  if (!found) throw new Error(`No number behind "${words}" in: ${text}`);
  return Number(found.replace(/,/g, '').replace('−', '-'));
}
/** The last number before these words. */
function ahead(text: string, words: string): number {
  const at = text.indexOf(words);
  const found =
    at < 0
      ? undefined
      : text
          .slice(0, at)
          .match(/[−-]?\d[\d,]*(\.\d+)?/g)
          ?.at(-1);
  if (!found) throw new Error(`No number before "${words}" in: ${text}`);
  return Number(found.replace(/,/g, '').replace('−', '-'));
}
/** A mint whose bronze is out, in the played town. */
function minting() {
  const t = copy();
  const free = t.state.freePlay!;
  free.coin = { state: 'struck', since: 0, picture: 'hare', names: ['petronius', 'herennia'] };
  t.state.money = 5000;
  const mint = t.place('mint', ...xyOf(t, spotFor(t, 'mint', t.map.gate)!.tile))!;
  mint.site = 0;
  const again = copy(t);
  return { t: again, mint: again.bld(mint.id)! };
}
/** An open port at the mouth of the river, with something on its shelves. */
function port() {
  const t = harbour(24, GUEST_HARBOUR);
  const b = ready(t, 'port', 30, SEA - 2);
  for (let i = 0; i < PORT.store; i++) {
    b.work!.done++;
    postStageDone(t, b);
  }
  b.stock = { pottery: 3 * LOAD, oil: LOAD };
  t.rebuild();
  return { t, b };
}
const scenario = () => {
  const { town } = buildScenario(scenarioOf('creditor'));
  town.state.money = 5000;
  return town;
};
/** A year of the lender, one first of the month after the other. Gives all that left the chest. */
function payBack(t: Town) {
  const { money } = t.state;
  while (loansOf(t)!.owe) {
    t.state.tick = (t.month() + 1) * MONTH + 1;
    stepLoans(t);
  }
  return money - t.state.money;
}

/** What the panel says, and what the books say. "within": each line of a table is rounded by itself. */
interface Row {
  panel: string;
  number: string;
  play: () => { said: number; true: number; within?: number };
}
const ROWS: Row[] = [
  {
    panel: 'money',
    number: 'together, in the last months',
    play: () => {
      const t = copy();
      t.state.coins = {};
      const { money } = t.state;
      live(t, 11);
      const text = read(t, () => ui.moneyPage().body);
      return { said: after(text, MONEY_PAGE.together), true: t.state.money - money, within: 6 };
    },
  },
  {
    panel: 'ledger',
    number: 'the answer above the page',
    play: () => {
      const t = copy();
      const all = Object.values(t.state.coins!).reduce(
        (sum, list) => sum + list.reduce((a, b) => a + b, 0),
        0,
      );
      return {
        said: after(
          read(t, () => ui.moneyPage().says),
          '',
        ),
        true: Math.abs(all),
        within: 6,
      };
    },
  },
  {
    panel: 'taxes',
    number: 'coins a year',
    play: () => {
      const t = copy();
      const said = ahead(read(t, ui.taxesHtml), 'coins a year');
      const had = coinTotal(t, 'taxes');
      t.state.coins = { taxes: new Array(12).fill(0) };
      while (!coinTotal(t, 'taxes')) t.step();
      expect(had).toBeGreaterThan(0);
      return { said, true: 12 * coinTotal(t, 'taxes'), within: 1 };
    },
  },
  {
    panel: 'lenders',
    number: 'all coins of a loan',
    play: () => {
      const t = copy();
      const text = read(t, ui.loansHtml);
      expect(borrow(t, after(text, LOAN_WORDS.borrow))).toBe(true);
      t.state.money += 5000;
      return { said: after(text, 'In all'), true: payBack(t) };
    },
  },
  {
    panel: 'lenders',
    number: 'what is still owed',
    play: () => {
      const t = copy();
      borrow(t, 400);
      const { money } = t.state;
      t.state.money += 5000;
      const said = after(read(t, ui.loansHtml), 'We owe');
      expect(payAll(t)).toBe(true);
      return { said, true: money + 5000 - t.state.money };
    },
  },
  {
    panel: 'loan of a scenario',
    number: 'the next payment',
    play: () => {
      const t = scenario();
      const said = after(read(t, ui.loanHtml), 'Pay');
      const { money } = t.state;
      t.payLoan();
      return { said, true: money - t.state.money };
    },
  },
  {
    panel: 'silver',
    number: 'coins for the silver of a run',
    play: () => {
      const { t, mint } = minting();
      const said = after(
        read(t, () => ui.silverHtml(mint)),
        'about',
      );
      startRun(t, 'full');
      const row = tradeRows(t).find(({ good }) => good === 'silver')!;
      return { said, true: (row.price * SILVER.needs.silver) / LOAD };
    },
  },
  {
    panel: 'coin',
    number: 'coins for the mint',
    play: () => {
      const t = copy();
      t.state.freePlay!.coin = { state: 'short', since: t.month() };
      t.state.money = 5000;
      const said = after(read(t, ui.coinScreen), COIN_WORDS.question.strike);
      strikeCoin(t, 'hare');
      const { money } = t.state;
      expect(t.place('mint', ...xyOf(t, spotFor(t, 'mint', t.map.gate)!.tile))).not.toBeNull();
      return { said, true: money - t.state.money };
    },
  },
  {
    panel: 'orders of a store',
    number: 'loads of pottery',
    play: () => {
      const t = copy();
      const store = t.state.blds.find((b) => b.stock.pottery && b.kind === 'store')!;
      return {
        said: after(
          read(t, () => ui.ordersHtml(store)),
          GOOD_NAMES.pottery,
        ),
        true: store.stock.pottery! / LOAD,
        within: 0.1,
      };
    },
  },
  {
    panel: 'trade',
    number: 'loads sold this year',
    play: () => {
      const t = copy();
      const text = read(t, () => ui.tradeTable(['pottery'], () => '–'));
      const { done } = t.state.freePlay!.trade;
      const sold = Object.values(done).reduce((sum, one) => sum + (one.sold.pottery ?? 0), 0);
      return {
        said: after(text, `Sell over ${tradeOrder(t, 'pisae', 'pottery').loads}`),
        true: sold / LOAD,
        within: 0.1,
      };
    },
  },
  {
    panel: 'trade',
    number: 'all that the town may sell in a year',
    play: () => {
      const t = copy();
      const text = read(t, () => ui.tradeTable(['pottery'], () => '–'));
      return { said: after(text.slice(text.lastIndexOf(' of ')), ' of '), true: mostExports(t) };
    },
  },
  {
    panel: 'price strip',
    number: 'the price of this month',
    play: () => {
      const t = copy();
      // He names it when he sets out at the gate.
      const leaves = () =>
        t.state.walkers.find(({ trip }) => trip?.partner === 'pisae' && trip.pays?.pottery);
      while (leaves()) t.step();
      let said = 0;
      while (!leaves()) {
        const row = tradeRows(t).find(
          (one) => one.partner === 'pisae' && one.good === 'pottery' && one.way === 'sell',
        )!;
        ui.game.town = t;
        // The first column is this month.
        said = Number(ui.priceStrip(row).match(/title="[^"]*?(\d+) coins/)![1]);
        t.step();
      }
      return { said, true: leaves()!.trip!.pays!.pottery! };
    },
  },
  {
    panel: 'order of the year',
    number: 'coins for all of it',
    play: () => {
      const t = copy();
      const order: TownOrder = {
        partner: 'pisae',
        good: 'pottery',
        units: 4 * LOAD,
        sent: 0,
        due: t.month() + 6,
        state: 'asked',
      };
      t.state.freePlay!.order = order;
      t.state.freePlay!.queue = [];
      const said = after(
        read(t, () => ui.orderAsked()!.says),
        ', for',
      );
      return { said, true: paidFor({ ...order, sent: order.units, state: 'done' }) };
    },
  },
  {
    panel: 'port',
    number: 'loads on its shelf',
    play: () => {
      const { t, b } = port();
      return {
        said: after(
          read(t, () => ui.postHtml(b)),
          GOOD_NAMES.pottery,
        ),
        true: b.stock.pottery! / LOAD,
      };
    },
  },
  {
    panel: 'port',
    number: 'loads that a guest carries',
    play: () => {
      const { t, b } = port();
      const [partner] = partnersOf(t.map).filter(
        (one) => visitOf(t, one, 0)?.post === b || visitOf(t, one, 5)?.post === b,
      );
      const visits = Array.from({ length: 12 }, (_, i) => visitOf(t, partner, i));
      const text = read(t, () => ui.postHtml(b));
      const said = Number(text.slice(text.indexOf(PARTNER_NAMES[partner])).match(/(\d+) loads?/)![1]);
      return { said, true: visits.find((visit) => visit?.post === b)!.room / LOAD };
    },
  },
];
for (const { panel, number: what, play } of ROWS)
  test(`${panel}: ${what}`, () => {
    const { said, true: real, within = 0.5 } = play();
    expect(Math.abs(said - real), `the panel says ${said}, the books ${real}`).toBeLessThanOrEqual(within);
    expect(real).toBeGreaterThan(0);
  }, 60000);

test('silver: what lies at the mint is paid, so another mixture costs nothing more', () => {
  const { t, mint } = minting();
  startRun(t, 'full');
  mint.stock = { ...mint.stock, silver: SILVER.needs.silver };
  expect(stopRun(t)).toBe(true);
  t.state.money = 10;
  ui.game.town = t;
  expect(ui.silverHtml(mint)).not.toContain('disabled');
  expect(read(t, () => ui.silverHtml(mint))).not.toContain('coins short');
  // One box is missing: he pays for one.
  mint.stock.silver = SILVER.needs.silver - LOAD;
  const row = tradeRows(t).find(({ good }) => good === 'silver')!;
  expect(
    after(
      read(t, () => ui.silverHtml(mint)),
      'about',
    ),
  ).toBe(row.price);
});

test('trade: no scenario speaks of the orders of a town, because none ever comes', () => {
  const says = (t: Town) => read(t, () => openRowOf(t, 'pottery'));
  expect(says(copy())).toContain(TRADE.more);
  const t = scenario();
  const good = tradeRows(t).find(({ way }) => way === 'sell')!.good;
  expect(read(t, () => openRowOf(t, good))).not.toContain(TRADE.more);
});

test('order of the year: the extra loads of next year are those of the limit then', () => {
  const t = copy();
  const due = 12 * Math.floor((t.month() + 2) / 12) + 9;
  const order: TownOrder = {
    partner: 'pisae',
    good: 'pottery',
    units: 4 * LOAD,
    sent: 0,
    due,
    state: 'asked',
  };
  Object.assign(t.state.freePlay!, { order, queue: [] });
  const more = after(
    read(t, () => ui.orderAsked()!.says),
    'takes up to',
  );
  const without = loadsWith(t, 'pisae', 'pottery', 'sell');
  order.state = 'done';
  order.sent = order.units;
  // The first day after New Year.
  t.state.tick = (due + 2) * MONTH;
  const with2 = loadsWith(t, 'pisae', 'pottery', 'sell');
  expect(more).toBe(with2 - without);
  const text = read(t, ui.newsSection);
  expect([after(text, 'can buy up to'), after(text, 'instead of')]).toEqual([with2, without]);
});

test('each seller has a shelf for what his shop uses up, so a new good is not sold from under it', () => {
  const t = copy();
  for (const kind of ['food', 'goods'] as const) {
    const shop = t.state.blds.find((b) => b.kind === kind && b.staffed && !b.site)!;
    for (const good of Object.keys(ROOM[kind]!) as Good[]) {
      if (GOOD_DEFS[good].family || !t.rules.goods.includes(good)) continue;
      shop.stock = {};
      t.state.tick++;
      expect([kind, good, keptAtHome(t, good) >= wants(t, shop, good)]).toEqual([kind, good, true]);
    }
  }
});

test('trade: beds add what the page says, after the prices have moved the limit too', () => {
  const t = copy();
  const hall = t.place('marketHall', ...xyOf(t, spotFor(t, 'marketHall', t.map.gate)!.tile))!;
  Object.assign(hall, { site: 0, staffed: true });
  Object.assign(hall.work!, { done: MARKET_HALL.length, answer: 'weights' });
  for (const good of BEDS.goods) {
    const limits = (answer: string) => {
      hall.work!.answer = answer;
      t.rebuild();
      hall.staffed = true;
      return partnersOf(t.map)
        .filter((one) => mostLoads(t, one, good, 'sell'))
        .map((one) => loadsWith(t, one, good, 'sell'));
    };
    const [without, withBeds] = [limits('weights'), limits('beds')];
    const adds = withBeds.map((loads, i) => loads - without[i]);
    for (const answer of ['weights', 'beds']) {
      limits(answer);
      const text = read(t, () => openRowOf(t, good));
      expect([good, after(text, 'market hall add')]).toEqual([good, Math.min(...adds)]);
      if (Math.max(...adds) > Math.min(...adds))
        expect(text).toContain(`${Math.min(...adds)} or ${Math.max(...adds)} loads`);
    }
  }
});

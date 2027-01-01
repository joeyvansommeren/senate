// The day of two towns: guests buy in our shops on the first of May, and then their town pays more for our goods for a year.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { GAMES, GREAT } from '../src/data/greatWorks';
import { partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { guestOf, stepGames, thanksFor } from '../src/sim/games';
import { priceNow, priceOfNext, priceParts } from '../src/sim/prices';
import { rememberBought, takeBought } from '../src/sim/resale';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { isWhole } from '../src/sim/whole';
import { build, greatTown, live } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });
function bowlTown(done: number = GREAT.amphitheatre.stages.length) {
  const all = greatTown({ homes: 40 });
  const { t, near } = all;
  const b = build(t, 'amphitheatre', near);
  Object.assign(b.work!, { done, ...(done > 2 && { answer: 'children' }) });
  const shop = build(t, 'goods', near);
  const open = (town: Town) => () => {
    const one = town.bld(shop.id)!;
    one.staffed = true;
    one.stock.pottery = 400;
  };
  open(t)();
  t.rebuild(true);
  return { ...all, b, shop, open };
}
const isEve = (t: Town) => today(t).month === GAMES.month && t.state.tick % MONTH === GAMES.start - 1;
function untilEve(t: Town, each: () => void) {
  do {
    t.step();
    t.news.length = 0;
    each();
  } while (!isEve(t));
}

test('the town that the player invites comes, buys pots, and pays more until the next May', () => {
  const { t, b, open } = bowlTown();
  const [first, second] = partnersOf(t.map);
  expect(guestOf(t, b)).toBe(first);
  t.inviteGuests(b.id, second);
  t.undo();
  expect(guestOf(t, b)).toBe(first);
  t.inviteGuests(b.id, second);
  untilEve(t, open(t));
  const again = loadTown(saveTown(t)).town!;
  const { money } = t.state;
  for (const town of [t, again]) live(town, 1 / MONTH, open(town));
  const last = b.games!.last!;
  expect(last).toMatchObject({ partner: second, strangers: GAMES.strangers.at(-1), thanks: true });
  expect(last.sales).toBeGreaterThan(GAMES.price.at(-1)!);
  expect(t.state.money).toBeGreaterThan(money);
  expect(again.bld(b.id)!.games).toEqual(b.games);
  expect(again.state.money).toBe(t.state.money);
  const why = (partner: typeof first) => priceParts(t, partner, 'pottery', 'sell').map((part) => part.why);
  expect(why(second)).toContain('guests');
  expect(why(first)).not.toContain('guests');
  expect(thanksFor(t, second, 11)).toBe(true);
  expect(thanksFor(t, second, 12)).toBe(false);
  // Next time it is the turn of another one.
  expect(guestOf(t, b)).not.toBe(second);
  // Undo does not call the guests back.
  t.undo();
  expect(b.games!.last).toEqual(last);
});

test('nobody comes when he wants nobody, and that holds for one year', () => {
  const { t, b, open } = bowlTown(1);
  t.inviteGuests(b.id, 'nobody');
  expect(guestOf(t, b)).toBeUndefined();
  untilEve(t, open(t));
  const { money } = t.state;
  stepGames(t, GAMES.start);
  expect(t.state.money).toBe(money);
  expect(b.games?.last).toBeUndefined();
  expect(guestOf(t, b)).toBeDefined();
  // From the first stage nobody owes us thanks.
  stepGames(t, GAMES.start);
  expect(b.games!.last!.thanks).toBeUndefined();
});

test('a false day in a save is refused', () => {
  const { t, b } = bowlTown();
  const wrong = (games: object) => {
    const state = structuredClone(t.state);
    Object.assign(state.blds.find(({ id }) => id === b.id)!, { games });
    return isWhole(state, t.map);
  };
  expect(wrong({ next: 'nobody' })).toBe(true);
  for (const games of [{}, { next: 'rome' }, { last: {} }, { last: null }, { next: 'nobody', more: 1 }])
    expect(wrong(games)).toBe(false);
});

test('a save with a day, guests or coins that cannot be is refused, and an older day is not', () => {
  const { t, b, open } = bowlTown(1);
  untilEve(t, open(t));
  live(t, 1 / MONTH, open(t));
  const { last } = b.games!;
  const whole = (more: object, done = 1) => {
    const state = structuredClone(t.state);
    const one = state.blds.find(({ id }) => id === b.id)!;
    Object.assign(one.work!, { done, ...(done > 2 && { answer: 'children' }) });
    one.games = { last: { ...last!, ...more } };
    return isWhole(state, t.map);
  };
  expect(whole({})).toBe(true);
  expect(whole({ tick: last!.tick - MONTH })).toBe(false);
  expect(whole({ strangers: 120 })).toBe(false);
  expect(whole({ sales: 99999 })).toBe(false);
  expect(whole({ thanks: true })).toBe(false);
  // Since that day the ring and its stairs were built.
  expect(whole({}, 4)).toBe(true);
  expect(whole({ strangers: GAMES.strangers[2] }, 4)).toBe(false);
  expect(whole({ strangers: GAMES.strangers[2], thanks: true }, 4)).toBe(true);
});

test('a town from before the prices moved has the thanks of its guests and the light for the ships too', () => {
  const { t, b } = bowlTown();
  const [guest, other] = partnersOf(t.map);
  const price = (partner = guest) => priceNow(t, partner, 'pottery', 'sell');
  const day = { tick: t.state.tick, partner: guest, strangers: 120, sales: 0, thanks: true as const };
  delete t.state.freePlay!.market;
  const usual = price();
  expect(price(other)).toBe(usual);
  b.games = { last: day };
  expect(price()).toBe(Math.round(usual * (1 + GAMES.thanks.part)));
  expect(price(other)).toBe(usual);
  expect(priceNow(t, guest, 'grain', 'buy')).toBe(priceNow(t, guest, 'grain', 'buy', t.month() + 60));
  delete b.games;
  expect(price()).toBe(usual);
});

test('who buys a load and sells it to his guests gets no thanks for it, and what the town made itself still gets them', () => {
  const { t, b } = bowlTown();
  const pisae = 'pisae';
  const games = {
    last: { tick: t.state.tick, partner: pisae, strangers: 120, sales: 0, thanks: true },
  } as const;
  const next = (isGuest: boolean) => {
    if (isGuest) b.games = { ...games };
    else delete b.games;
    return priceOfNext(t, pisae, 'beans', 'sell');
  };
  expect(next(true)).toBeGreaterThan(next(false));
  rememberBought(t, 'beans', LOAD);
  expect(next(true)).toBe(next(false));
  // Only so many loads as it bought.
  takeBought(t.state.freePlay!.trade.bought, 'beans', LOAD, t.month());
  expect(next(true)).toBeGreaterThan(next(false));
});

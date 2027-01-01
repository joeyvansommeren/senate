// What the look ahead says of the games in May is what comes: who arrives before them pays as before, and who arrives after them more. And
// a day that the town cannot pay brings nothing and costs nothing.
import { expect, test } from 'bun:test';
import { GAMES } from '../src/data/greatWorks';
import { PARTNER_DEFS, partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { dayOf, thanksFor } from '../src/sim/games';
import { balanceAhead, yearAhead } from '../src/sim/outlook';
import type { Town } from '../src/sim/town';
import type { Partner } from '../src/sim/types';
import { wholeGiant } from './giant-town';
import { build, greatTown } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

function bowls() {
  const { t, near } = greatTown({ homes: 40 });
  const b = build(t, 'amphitheatre', near);
  Object.assign(b.work!, { done: 4, answer: 'children', ready: 0 });
  t.rebuild(true);
  return [{ t, b }, wholeGiant()];
}
const go = (t: Town, month: number, tick: number) => {
  while (today(t).month !== month || t.state.tick % MONTH !== tick) {
    t.step();
    t.news.length = 0;
  }
};

test('from April, and in the hours before the games, each partner has the price of the day on which he comes', () => {
  for (const { t, b } of bowls())
    for (const [month, tick, after] of [
      [4, 30, 1],
      [5, GAMES.start - 2, 0],
    ] as const) {
      go(t, month, tick);
      t.state.money = 60000;
      const partners = partnersOf(t.map);
      const [early, late] = [true, false].map(
        (isEarly) => partners.find((one) => PARTNER_DEFS[one].comes < GAMES.start === isEarly)!,
      );
      for (const partner of [late, early] as Partner[]) {
        t.inviteGuests(b.id, partner);
        const said = thanksFor(t, partner, after);
        // The early one has come already when the games begin. From June on both pay more.
        expect(said, `${b.kind} ${partner} from month ${month}`).toBe(partner === late);
        expect(thanksFor(t, partner, after + 1)).toBe(true);
      }
      if (month === 5) {
        t.inviteGuests(b.id, late);
        go(t, 5, PARTNER_DEFS[late].comes);
        expect(thanksFor(t, late)).toBe(true);
      }
    }
}, 60000);

test('a day that the town cannot pay is no cost and no better price, and one coin more makes it both', () => {
  for (const { t, b } of bowls()) {
    go(t, 4, MONTH - 1);
    t.inviteGuests(b.id, partnersOf(t.map)[0]);
    const cost = dayOf(b).coins - dayOf(b).stalls;
    const purseWith = (money: number, isThere: boolean) => {
      t.state.money = money;
      const { done } = b.work!;
      if (!isThere) b.work!.done = 0;
      if (!isThere && b.kind === 'colosseum') b.games = { next: 'nobody' };
      const ahead = yearAhead(t).purse;
      b.work!.done = done;
      b.games = { next: partnersOf(t.map)[0] };
      return ahead[1];
    };
    for (const [money, isHeld] of [
      [t.creditLimit + cost - 1, false],
      [t.creditLimit + cost + 400, true],
    ] as const) {
      expect(purseWith(money, false) - purseWith(money, true), b.kind).toBeCloseTo(isHeld ? cost : 0, 5);
      t.state.money = money;
      expect(thanksFor(t, partnersOf(t.map)[0], 2)).toBe(isHeld);
    }
  }
}, 60000);

test('the balance of a year counts the games just as the chest does: not at all if it is too empty on that day', () => {
  for (const { t, b } of bowls()) {
    go(t, 4, MONTH - 1);
    t.inviteGuests(b.id, partnersOf(t.map)[0]);
    const cost = dayOf(b).coins - dayOf(b).stalls;
    const balances = (money: number) => {
      t.state.money = money;
      const { done } = b.work!;
      const withGames = balanceAhead(t);
      const { days } = yearAhead(t);
      b.work!.done = 0;
      b.games = { next: 'nobody' };
      const without = balanceAhead(t);
      b.work!.done = done;
      b.games = { next: partnersOf(t.map)[0] };
      return [(without - withGames) * 12, -days];
    };
    // One coin too few, and a sale on a later day of May does not help.
    for (const coins of balances(t.creditLimit + cost - 1)) expect(coins, b.kind).toBeCloseTo(0, 5);
    for (const coins of balances(t.creditLimit + cost + 400)) expect(coins, b.kind).toBeCloseTo(cost, 5);
  }
}, 60000);

test('a trader who came before the games and pays after them is no help for their price', () => {
  for (const { t, b } of bowls()) {
    go(t, 4, MONTH - 1);
    t.inviteGuests(b.id, partnersOf(t.map)[0]);
    const store = t.state.blds.find((one) => one.kind === 'store')!;
    const early = partnersOf(t.map).find((one) => PARTNER_DEFS[one].comes < GAMES.start)!;
    for (const partner of partnersOf(t.map)) t.setTrade(partner, 'pottery', { kind: 'sell', loads: 0 });
    store.stock.pottery = 200;
    t.rebuild();
    // He has loaded and is on his way out when the games begin.
    go(t, 5, PARTNER_DEFS[early].comes + 1);
    const cost = dayOf(b).coins - dayOf(b).stalls;
    t.state.money = t.creditLimit + cost - 1;
    expect(t.state.walkers.some(({ trip }) => trip?.partner === early)).toBe(true);
    const { last } = b.games ?? {};
    const ahead = yearAhead(t).days;
    go(t, 5, GAMES.start + 1);
    // What really happened is what the look ahead said.
    expect(b.games?.last).toBe(last);
    expect(ahead, b.kind).toBeCloseTo(0, 5);
  }
}, 60000);

// A played town whose mayor tries everything about money: rates, loans, orders that wait, and thin silver. All laws of the town hold on
// every tick, and a town that is saved in the middle goes on in the same way.
import { expect, test } from 'bun:test';
import { LENDS } from '../src/data/lenders';
import { COMUM, VALLEY } from '../src/data/maps';
import { RATES } from '../src/data/taxes';
import { partnersOf } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { xyOf } from '../src/sim/ground';
import { borrow, lend, loansOf, mostToBorrow, payAll } from '../src/sim/lenders';
import { copperOut, runOf, startRun, takeBack } from '../src/sim/silver';
import { spotFor } from '../src/sim/spots';
import { setRate } from '../src/sim/taxes';
import type { Town } from '../src/sim/town';
import { tradeRows } from '../src/sim/trade';
import type { Kind } from '../src/sim/types';
import { compareFuture, TownLaw } from './law';
import { LAWS } from './laws';
import { Steward, TRADES } from './players/steward';

function build(t: Town, kind: Kind) {
  const spot = spotFor(t, kind, t.map.gate);
  const b = spot && t.place(kind, ...xyOf(t, spot.tile));
  if (!b) throw Error(`No room for ${kind}`);
  return b;
}
/** As a town of 1,000 people would have them: its bronze is out, and a council sat for it. */
function openMint(t: Town) {
  const free = t.state.freePlay!;
  t.state.money += 1500;
  free.rank = Math.max(free.rank ?? 0, LENDS.rank);
  free.coin = { state: 'wanted', since: t.month(), picture: 'hare' };
  build(t, 'mint').site = 0;
  build(t, 'clerks').site = 0;
  free.coin = { state: 'struck', since: t.month(), picture: 'hare', names: ['petronius', 'herennia'] };
  free.council ??= {
    ...{
      since: t.month(),
      met: -1,
      asks: [],
      state: 'quiet',
      chosen: 0,
      from: 0,
      made: [],
      memory: {},
      stones: [],
    },
  };
  t.rebuild();
  t.clearUndo();
}

for (const map of [VALLEY, COMUM])
  test(`${map.key}: all laws hold while a mayor tries everything about money`, () => {
    const player = new Steward(map, TRADES.mixed, { people: 700 });
    const { t } = player;
    const play = (months: number, act: () => void, after = () => {}) => {
      for (const end = t.state.tick + months * MONTH; t.state.tick < end; ) {
        if (t.state.tick % player.ways.pause === 0) player.act();
        act();
        t.step();
        t.news.length = 0;
        after();
      }
    };
    play(42, () => {});
    openMint(t);
    let law = new TownLaw(t, LAWS);
    const did = new Set<string>();
    const tries: [name: string, act: () => boolean][] = [
      ['borrow', () => borrow(t, mostToBorrow(t))],
      ['silver', () => startRun(t, t.month() % 2 ? 'half' : 'quarter')],
      ['lend', () => lend(t, partnersOf(t.map)[0], LENDS.sums[0])],
      ['heavy', () => setRate(t, 'small', 'heavy')],
      ['rate', () => setRate(t, 'good', RATES[t.month() % 3])],
      ['pay', () => !!loansOf(t)!.owe && t.month() % 9 === 0 && payAll(t)],
      ['back', () => t.month() % 17 === 0 && takeBack(t)],
      [
        'waits',
        () => {
          const [row] = tradeRows(t).filter(({ order, way }) => order.kind === way && !order.when);
          return !!row && !t.setTrade(row.partner, row.good, { ...row.order, when: 'usual' });
        },
      ],
    ];
    let isSaved = false;
    // The laws look after the mayor and after the tick, so that they know which of the two did what.
    const check = (all = false) => {
      const wrong = law.check(all);
      if (wrong.length) throw Error(`tick ${t.state.tick}: ${wrong.join('\n')}`);
    };
    const act = () => {
      if (t.state.tick % 300 === 7) for (const [name, act] of tries) if (act()) did.add(name);
      check();
    };
    play(40, act, () => {
      check(t.state.tick % (4 * MONTH) === 400);
      if (isSaved || !runOf(t)?.worked || !loansOf(t)!.owe) return;
      isSaved = true;
      expect(compareFuture(t, 2 * MONTH)?.wrong).toBeUndefined();
      law = new TownLaw(t, LAWS);
    });
    expect([...did]).toEqual(expect.arrayContaining(['borrow', 'silver', 'heavy', 'rate', 'waits']));
    expect(copperOut(t)).toBeGreaterThan(0);
    expect(isSaved).toBe(true);
  }, 120_000);

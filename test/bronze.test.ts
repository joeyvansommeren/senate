import { expect, test } from 'bun:test';
import { COIN } from '../src/data/coin';
import { VALLEY } from '../src/data/maps';
import { COIN_WORDS } from '../src/data/text/coin';
import { MONTH, SCHEDULE } from '../src/data/year';
import { taxMissed } from '../src/sim/bronze';
import { askForCoin, coinQuestion, halveCoins } from '../src/sim/coin';
import { note, turnCoins } from '../src/sim/coins';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { varied } from './players/starts';

function shortage() {
  const t = varied(new Town(VALLEY, 'freePlay'), 8);
  bill(t, 0, 900);
  t.state.tick = COIN.asksAt;
  t.state.freePlay!.rank = 4;
  t.state.freePlay!.council = {
    since: 0,
    met: 0,
    asks: [],
    state: 'quiet',
    chosen: 0,
    from: 0,
    made: [],
    memory: {},
    stones: [],
  };
  t.state.freePlay!.coin = { state: 'short', since: 0 };
  return t;
}
function bill(t: Town, month: number, coins: number) {
  t.state.tick = month * MONTH + SCHEDULE.taxes;
  note(t, 'taxes', coins);
  turnCoins(t);
}

test('the first bill came before the shortage, the last before the merchants', () => {
  const t = shortage();
  expect(taxMissed(t)).toBe(0);
  for (let month = 1; month < COIN.short; month++) {
    t.state.tick = month * MONTH;
    const before = (5 * month * (month - 1)) / 2;
    expect(taxMissed(t)).toBe(before);
    bill(t, month, 95 * month);
    expect(taxMissed(t)).toBe(before + 5 * month);
    expect(coinQuestion(t)?.left).toBe(COIN.short - month);
  }
  bill(t, COIN.short, 400);
  expect(taxMissed(t)).toBeUndefined();
  t.state.tick += COIN.asksAt - SCHEDULE.taxes;
  askForCoin(t);
  expect(coinQuestion(t)?.isShort).toBe(false);
  expect(taxMissed(t)).toBeUndefined();
});

test('full bills between cutting coins and Undo stay full after loading', () => {
  const t = shortage();
  bill(t, 1, 95);
  expect(halveCoins(t)).toBe(true);
  bill(t, 2, 200);
  expect(taxMissed(t)).toBeUndefined();
  expect(t.undo()).toBe(true);
  expect(taxMissed(t)).toBe(5);
  const loaded = loadTown(saveTown(t)).town!;
  expect(loaded).not.toBeNull();
  bill(loaded, 3, 190);
  expect(taxMissed(loaded)).toBe(15);
});

test('Petronius keeps the total and the remaining wait on one short line', () => {
  const words = COIN_WORDS.question;
  for (const n of [0, 1, 141]) {
    const line = `${words.now(5, n)} ${words.ends(n === 1 ? 1 : 12)}`;
    expect(line.split(/\s+/).length).toBeLessThanOrEqual(16);
    expect(line).toContain(n === 1 ? '1 coin (5%)' : `${n} coins (5%)`);
    expect(line).toContain(n === 1 ? '1 month.' : '12 months.');
  }
});

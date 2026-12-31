import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { CREDIT, RUIN } from '../src/data/rules';
import { MONTH } from '../src/data/year';
import { note } from '../src/sim/coins';
import { Town } from '../src/sim/town';
import { playTicks } from '../tools/random-time';
import { firstStreets } from './players/free';

for (const why of ['gift', 'debt', 'ordinary'] as const)
  test(`the random player keeps the right Undo list after a ${why} month`, () => {
    const t = new Town(VALLEY, 'freePlay', 'calm');
    firstStreets(t);
    expect(t.canUndo).toBe(true);
    const history = ['street'];
    if (why === 'gift') t.state.money = CREDIT;
    if (why === 'debt') {
      t.state.tick = 10 * MONTH;
      t.state.money = -24;
      note(t, 'wages', -24);
    }
    let checks = 0;
    playTicks(t, 21, history, () => checks++);
    expect(checks).toBe(21);
    expect(t.canUndo).toBe(why === 'ordinary');
    expect(history).toEqual(why === 'ordinary' ? ['street'] : []);
  });

test('the random player checks the closing tick and never plays through the end screen', () => {
  const t = new Town(VALLEY, 'freePlay', 'roman');
  firstStreets(t);
  t.state.money = RUIN - 1;
  const start = t.state.tick;
  let checked = 0;
  playTicks(t, MONTH, [], () => checked++);
  expect(t.state.freePlay!.ruined).toBe(true);
  expect([t.state.tick - start, checked]).toEqual([1, 1]);
});

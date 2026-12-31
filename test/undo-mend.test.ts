import { expect, test } from 'bun:test';
import { TIMBER_LASTS } from '../src/data/crossings';
import { MONTH } from '../src/data/year';
import { damageCrossing, mendCrossing, stepCrossings } from '../src/sim/crossingSites';
import { ready, run } from './crossing-town';

test('Undo after the last plank restores the broken bay and the age it had before mending', () => {
  for (const worn of [true, false]) {
    const { t, c } = ready('timberHigh', 4);
    c.since = 0;
    t.state.tick = (worn ? TIMBER_LASTS : 1) * MONTH;
    if (worn) stepCrossings(t);
    else damageCrossing(t, c, 0);
    const { damagedBay, since } = c;
    expect(damagedBay).toBeDefined();
    expect(mendCrossing(t, c)).toBe('');
    run(t, c.ticksLeft);
    expect(c.damagedBay).toBeUndefined();
    expect(c.since).toBe(t.month());
    t.undo();
    expect(c.damagedBay).toBe(damagedBay);
    expect(c.since).toBe(since);
    expect(c.ticksLeft).toBe(0);
  }
});

import { expect, test } from 'bun:test';
import { COUNCIL } from '../src/data/council';
import { FIRE } from '../src/data/fire';
import { MONTH } from '../src/data/year';
import { isQuietDay } from '../src/sim/council';
import { lastBurnt, stepFire, warningOf, watchAt } from '../src/sim/fire';
import { ruinsOf } from '../src/sim/ruins';
import { Town } from '../src/sim/town';
import { ready } from './small-coast';
import { MAIN, SMALL } from './small-valley';
import { elbow } from './towns';

for (const level of ['calm', 'roman', 'stern'] as const)
  test(`the council waits three months from the fall of the roof on ${level}`, () => {
    const t = new Town(SMALL, 'freePlay', level);
    t.pave(elbow(t, 3, MAIN, 17, MAIN));
    const store = ready(t, 'store', 9, MAIN - 3);
    const free = t.state.freePlay!;
    t.state.tick = FIRE.safeMonths * MONTH;
    store.heat = FIRE.limit;
    stepFire(t);
    expect(free.fire?.id).toBe(store.id);
    for (let month = 0; month <= warningOf(free); month++) {
      t.state.tick += MONTH;
      stepFire(t);
    }
    expect(ruinsOf(t)).toHaveLength(1);
    expect(lastBurnt(t)).toBe(t.month());
    // The player has already read all notices. Only the fire should delay the meeting.
    free.queue = [];
    for (let i = 0; i < COUNCIL.afterFire; i++) {
      expect(isQuietDay(t)).toBe(false);
      t.state.tick += MONTH;
    }
    expect(isQuietDay(t)).toBe(true);
  });

for (const response of ['watch', 'remove', 'burn'] as const)
  test(`the last loss follows what happened to the neighbouring roof: ${response}`, () => {
    const t = new Town(SMALL, 'freePlay');
    t.pave(elbow(t, 3, MAIN, 17, MAIN));
    const first = ready(t, 'store', 9, MAIN - 3);
    const next = ready(t, 'store', 12, MAIN - 3);
    t.state.tick = (FIRE.safeMonths + 3) * MONTH;
    first.heat = next.heat = FIRE.limit;
    stepFire(t);
    for (let i = 0; i <= warningOf(t.state.freePlay!); i++) {
      t.state.tick += MONTH;
      stepFire(t);
    }
    const fell = t.month();
    expect(t.state.freePlay!.fire?.id).toBe(next.id);
    expect(lastBurnt(t)).toBe(fell);
    if (response === 'watch') watchAt(t, MAIN * t.map.size + 12);
    if (response === 'remove') expect(t.remove(next.y * t.map.size + next.x)).toBe(true);
    t.state.tick += MONTH;
    stepFire(t);
    expect(lastBurnt(t)).toBe(response === 'burn' ? fell + 1 : fell);
  });

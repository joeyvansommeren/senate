import { expect, test } from 'bun:test';
import { MONTH } from '../src/data/year';
import { tileAt } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import { gardenWaits, roofWarning } from '../src/ui/roofWarning';
import { SMALL, settlers } from './small-valley';

test('the Stern alarm keeps its September deadline and watch price until both roofs are safe', () => {
  const t = new Town(SMALL, 'freePlay', 'stern');
  t.state.money = 9000;
  const [home, other] = settlers(t, 2);
  const free = t.state.freePlay!;
  const hint = { key: 'gardens', tick: 34000, text: '', kind: 'hint' } as const;
  let roof = home;
  for (const [month, key] of ['fire-smell', 'fire-smoke', 'fire-burning', 'fire-jumped'].entries()) {
    if (month === 3) roof = other;
    free.fire = { month: month === 3 ? 41 : 40, id: roof.id, neighbour: month === 3 ? undefined : other.id };
    t.state.tick = (40 + month) * MONTH;
    const warning = {
      key,
      tick: t.state.tick,
      kind: 'important',
      place: tileAt(t, roof.x, roof.y),
      text: '',
    } as const;
    const line = roofWarning(t, warning)!;
    expect(line).toContain(month === 3 ? 'October' : 'September');
    expect(line).toContain('80 coins');
    expect(line.split(/\s+/).length).toBeLessThanOrEqual(25);
    expect(gardenWaits(t, hint)).toBe(true);
    expect(gardenWaits(t, warning)).toBe(false);
  }
  free.fire = { month: 41, burnt: 2 };
  expect(gardenWaits(t, hint)).toBe(false);
});

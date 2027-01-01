// The altar of peace: quiet streets for a few homes, no smoke beside it, and one day in January.
import { expect, test } from 'bun:test';
import { PEACE } from '../src/data/greatWorks';
import { COMUM } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { placeProblem } from '../src/sim/ground';
import { hasNeed } from '../src/sim/homes';
import { burnsForPeace, quietPlots } from '../src/sim/peace';
import { loadTown, saveTown } from '../src/sim/save';
import { isWhole } from '../src/sim/whole';
import { build, greatTown, live } from './great-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

function altarTown() {
  const all = greatTown({ map: COMUM, homes: 40 });
  const { t } = all;
  // The street with the most carts and homes.
  const loud = t.state.blds.filter((b) => b.kind === 'plot' && !hasNeed(t, b, 'quiet'));
  const b = build(t, 'peaceAltar', [loud[0].x, loud[0].y]);
  t.rebuild(true);
  return { ...all, b };
}

test('from the walls on it is quiet for the nearest homes beside the carts, and for twelve at most', () => {
  const { t, b } = altarTown();
  const loud = () => t.state.blds.filter((one) => one.kind === 'plot' && !hasNeed(t, one, 'quiet')).length;
  const before = loud();
  const would = quietPlots(t, b).length;
  expect(would).toBeGreaterThan(3);
  expect(would).toBeLessThanOrEqual(PEACE.homes);
  b.work!.done = PEACE.from - 1;
  t.rebuild(true);
  expect(loud()).toBe(before);
  b.work!.done = PEACE.from;
  t.rebuild(true);
  expect(loud()).toBe(before - would);
  // The carts still go there: only the homes hear nothing.
  expect(t.busy.some(Boolean)).toBe(true);
  const { town } = loadTown(saveTown(t));
  expect([...town!.peace].sort()).toEqual([...t.peace].sort());
  // Families come and go, and it stays with the same homes.
  const same = [...t.peace];
  live(t, 3, () => {
    if (t.state.tick % 97 === 0) expect([...t.peace]).toEqual(same);
  });
});

test('nobody puts it beside a kiln', () => {
  const { t } = greatTown({ map: COMUM, homes: 40 });
  const kiln = t.state.blds.find((b) => b.kind === 'store')!;
  const { x, y } = build(t, 'kiln', [kiln.x, kiln.y]);
  const seen = new Set<string | undefined>();
  for (let j = y - 9; j < y + 10; j++)
    for (let i = x - 9; i < x + 10; i++) {
      if (i < 0 || j < 0) continue;
      const why = placeProblem(t, 'peaceAltar', i, j);
      const gap = Math.max(i - x - 2, x - i - 4, j - y - 2, y - j - 4);
      if (gap < 3) expect(why).toBeDefined();
      seen.add(why);
    }
  expect(seen.has('inSmoke')).toBe(true);
  // Without the kiln, and far from the house of the old potters, the same ground is good.
  expect([...seen].some((why) => why === undefined || why === 'street')).toBe(true);
});

test('on 30 January the homes near it come, once a year, from the day on which there is a table', () => {
  for (const done of [1, 2, 5]) {
    const { t, b } = altarTown();
    b.work!.done = done;
    if (done > 3) b.work!.answer = 'trades';
    t.rebuild(true);
    let guests = 0;
    let fires = 0;
    const days = new Set<string>();
    live(t, 13, () => {
      const { month } = today(t);
      const come = t.state.walkers.filter((w) => w.stays !== undefined && w.place === b.id).length;
      guests = Math.max(guests, come);
      if (come) days.add(`${month}`);
      if (burnsForPeace(t)) {
        fires++;
        expect(month).toBe(PEACE.month);
      }
      if (t.state.tick % 211 === 0) expect(isWhole(t.state, t.map)).toBe(true);
    });
    expect(guests > 0).toBe(done >= PEACE.table);
    expect(fires).toBeLessThan(MONTH / 5);
    const news = [...t.state.freePlay!.wall, ...t.state.freePlay!.queue].filter(({ key }) =>
      key.startsWith('peace-'),
    );
    expect(news.length).toBe(done >= PEACE.table ? 1 : 0);
    if (days.size) expect([...days][0]).toBe('1');
  }
});

// What the sign writer says after a harvest must bring something, and a look ahead must not walk along each ditch for each field.
import { expect, test } from 'bun:test';
import { RIVER_MOUTH } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { fieldAt, fieldsOf, idleAfterHarvest, restOf, sowFields } from '../src/sim/fields';
import { flow } from '../src/sim/goods';
import { tileAt } from '../src/sim/ground';
import { waterLayout } from '../src/sim/irrigation';
import { yearAhead } from '../src/sim/outlook';
import { jobsOf } from '../src/sim/staff';
import { newBuilding, Town } from '../src/sim/town';
import type { Ditch } from '../src/sim/types';
import { at, coast, MAIN, ready, live as tick } from './small-coast';

const live = (t: Town) => {
  for (let i = 0; i < MONTH; i++) tick(t);
};
const square = (x: number, y: number, w: number, h: number) =>
  Array.from({ length: w * h }, (_, i) => at(x + (i % w), y + Math.floor(i / w)));
/** Wheat on the good soil, cut in June. */
function afterWheat() {
  const t = coast();
  const house = ready(t, 'farmhouse', 24, MAIN - 3);
  ready(t, 'granary', 11, MAIN - 3);
  for (const b of t.state.blds) if (b.kind === 'plot') b.pantry = { grain: 9999 };
  sowFields(t, 'wheat', square(28, MAIN - 4, 3, 2));
  while (today(t).month < 8) live(t);
  return { t, house };
}

test('the sign names a crop that can still give a harvest, or waits until it can', () => {
  const { t, house } = afterWheat();
  expect(fieldsOf(t, house.id).every((tile) => fieldAt(t, tile)!.cut)).toBe(true);
  const heard: number[] = [];
  let tip = idleAfterHarvest(t);
  for (; !tip; tip = idleAfterHarvest(t)) {
    heard.push(today(t).month);
    live(t);
    if (heard.length > 6) break;
  }
  // Millet is cut until the end of September. Whoever sows it in August pays ten people for an empty field.
  expect(heard).toEqual([8, 9]);
  expect(tip).toEqual({ farm: house.id, until: 3, crop: 'millet', months: 2 });
  sowFields(t, 'millet', restOf(t, house.id, 'millet'));
  const { made } = flow(t, 'grain');
  while (today(t).month !== 3) {
    expect(jobsOf(t, house), `month ${today(t).month}`).toBe(0);
    live(t);
  }
  for (let i = 0; i < 6; i++) live(t);
  expect(flow(t, 'grain').made - made).toBeGreaterThan(0);
});

test('a look ahead over forty farms with eighty ditches asks each ditch a few times, and not for each field', () => {
  const size = 112;
  const land = {
    ...RIVER_MOUTH,
    size,
    terrain: new Uint8Array(size * size).fill(TERRAIN.grass),
    height: new Uint8Array(size * size).fill(1),
  };
  const t = new Town(land, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.money = 100000;
  t.state.blds = [];
  const ditches: Ditch[] = [];
  t.state.freePlay!.irrigation = { ditches, troughs: [] };
  for (let n = 0; n < 40; n++) {
    const [x, y] = [7 + (n % 8) * 13, 10 + Math.floor(n / 8) * 13];
    const b = newBuilding(t.state.next++, 'farmhouse', x, y);
    b.site = 0;
    t.state.blds.push(b);
    t.state.roads[tileAt(t, x + 3, y)] = 1;
    for (const row of [y - 3, y + 5]) {
      const source = tileAt(t, x - 4, row);
      land.terrain[source] = TERRAIN.water;
      ditches.push({ source, tiles: Array.from({ length: 9 }, (_, i) => source + 1 + i) });
    }
  }
  t.rebuild(true);
  sowFields(
    t,
    'vegetables',
    t.state.blds.flatMap((b) => restOf(t, b.id, 'vegetables')),
  );
  expect(Object.keys(t.state.freePlay!.fields!).length).toBe(1600);
  yearAhead(t);
  const { lines } = waterLayout(t);
  let visits = 0;
  for (const line of lines) {
    const { line: ditch } = line;
    Object.defineProperty(line, 'line', {
      get: () => {
        visits++;
        return ditch;
      },
    });
  }
  // Another month, so nothing that he knows from before is good any more.
  live(t);
  visits = 0;
  yearAhead(t);
  expect(visits).toBeLessThan(80 * 50);
});

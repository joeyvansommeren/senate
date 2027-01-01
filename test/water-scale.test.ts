// The same frame budget as big-speed. Four long cuts water the crops of 24 farmhouses.
import { expect, test } from 'bun:test';
import { TERRAIN } from '../src/data/terrain';
import { MONTH, TICK_MS } from '../src/data/year';
import { digDitch } from '../src/sim/ditches';
import { countPeople } from '../src/sim/homes';
import { newBuilding } from '../src/sim/town';
import type { Field } from '../src/sim/types';
import { bigTown } from './big-town';
import { atMost, watch } from './clock';
import { playWith } from './switches';

playWith({ bigTown: true, water: true });

test('10,000 people, 192 tiles, 600 ditch tiles and 24 farms with all their crops fit a frame at speed four', () => {
  const t = bigTown(192, 10000)!;
  const { size, terrain, height } = t.map;
  // The large town has farms of the old kind. This one began later.
  const fields: Record<number, Field> = {};
  t.state.freePlay!.fields = fields;
  t.state.blds = t.state.blds.filter(({ kind }) => kind !== 'farm' && kind !== 'beans');
  const rows = [6, 13, 20, 27];
  for (const y of rows) {
    terrain.fill(TERRAIN.grass, (y - 3) * size, (y + 4) * size);
    height.fill(0, (y - 3) * size, (y + 4) * size);
    terrain[(y + 1) * size] = TERRAIN.water;
  }
  t.rebuild(true);
  for (const y of rows) {
    const cut = Array.from({ length: 150 }, (_, i) => (y + 1) * size + i + 1);
    expect(digDitch(t, cut)).toBe(true);
    for (const tile of cut) t.state.roads[tile - 4 * size] = 1;
    for (let x = 10; x < 150; x += 25) {
      const farm = t.state.next++;
      t.state.blds.push(newBuilding(farm, 'farmhouse', x, y - 2));
      // Beside the house and, over a plank, beyond the ditch.
      t.state.roads[(y + 1) * size + x + 3] = 1;
      const land = [y - 2, y - 1, y].flatMap((row) =>
        Array.from({ length: 9 }, (_, i) => row * size + x - 3 + i),
      );
      for (const row of [y + 2, y + 3])
        land.push(...Array.from({ length: 9 }, (_, i) => row * size + x - 3 + i));
      for (const [i, tile] of land.entries())
        fields[tile] = { crop: (['wheat', 'beans', 'vegetables'] as const)[i % 3], farm, grown: 0, made: 0 };
    }
  }
  t.rebuild(true);
  expect(countPeople(t)).toBe(10000);
  expect(Object.values(fields).filter(({ farm }) => farm).length).toBeGreaterThan(24 * 30);
  for (let i = 0; i < MONTH; i++) t.step();
  const frame = 1000 / 60;
  let extra = 0;
  const times = Array.from({ length: 300 }, () => {
    const start = watch();
    for (extra += 4 * frame; extra >= TICK_MS; extra -= TICK_MS) t.step();
    t.news.length = 0;
    return start();
  }).sort((a, b) => a - b);
  console.log('Water rules, ms per frame', { median: times[150], p99: times[297] });
  expect(times[297]).toBeLessThan(atMost(frame));
  expect(countPeople(t)).toBeGreaterThan(9500);
}, 20000);

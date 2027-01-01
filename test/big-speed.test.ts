// The scale fixture is already built. Give the same town working aqueducts and a market street.
// This measures the rules only. The matching browser check also includes drawing the town.
import { expect, test } from 'bun:test';
import { TERRAIN } from '../src/data/terrain';
import { MONTH, TICK_MS } from '../src/data/year';
import { dryPlaces, tileAt } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { stagesOf } from '../src/sim/works';
import { bigTown } from './big-town';
import { atMost, watch } from './clock';
import { playWith } from './switches';

playWith({ bigTown: true });

test('10,000 people on 192 tiles at speed four: the rules fit inside a frame at 60 pictures a second', () => {
  const t = bigTown(192, 10000)!;
  const left = t.map.tower.x + 3,
    top = t.map.tower.y + 3;
  // Its one large spring makes room for eight usual ones.
  const { x: ownX, y: ownY } = t.state.blds.find((b) => b.kind === 'aqueduct')!;
  expect(t.remove(tileAt(t, ownX, ownY))).toBe(true);
  // Flat ground north of the northern street, for the large sites and for eight short lines.
  for (let x = left; x < left + 45; x++)
    for (let y = top - 9; y < top; y++) {
      if (t.state.roads[tileAt(t, x, y)]) continue;
      const tile = tileAt(t, x, y);
      t.map.terrain[tile] = TERRAIN.grass;
      t.map.height[tile] = 0;
    }
  function finish(kind: 'aqueduct' | 'marketHall' | 'largeBaths', x: number, y: number) {
    const b = t.place(kind, x, y)!;
    b.site = 0;
    if (b.work) b.work.done = stagesOf(t, b).length;
  }
  // Each spring fills one aqueduct.
  t.map.springs = Array.from({ length: 8 }, (_, i) => ({
    tile: tileAt(t, left + 3 * i, top - 9),
    water: 72,
  }));
  for (let i = 0; i < 8; i++) finish('aqueduct', left + 3 * i, top - 2);
  finish('marketHall', left + 28, top - 5);
  finish('marketHall', left + 34, top - 5);
  finish('largeBaths', left + 40, top - 5);
  t.rebuild();
  expect(countPeople(t)).toBe(10000);
  expect(dryPlaces(t).size).toBe(0);
  for (const hall of t.state.blds.filter((b) => b.kind === 'marketHall')) expect(hall.beats).toHaveLength(2);
  for (let i = 0; i < MONTH; i++) t.step();
  const times: number[] = [];
  const frame = 1000 / 60;
  let leftOver = 0;
  for (let n = 0; n < 300; n++) {
    const start = watch();
    for (leftOver += frame * 4; leftOver >= TICK_MS; leftOver -= TICK_MS) t.step();
    times.push(start());
    t.news.length = 0;
  }
  times.sort((a, b) => a - b);
  console.log('Large town rules, ms per frame', { median: times[150], p99: times[297] });
  expect(times[297]).toBeLessThan(atMost(frame));
  expect(countPeople(t)).toBeGreaterThan(9500);
}, 20000);

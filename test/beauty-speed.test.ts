import { expect, test } from 'bun:test';
import { TERRAIN } from '../src/data/terrain';
import { beautyAt, recountBeauty } from '../src/sim/beauty';
import { buildDesign, placePiece } from '../src/sim/beautyBuildings';
import { countPeople } from '../src/sim/homes';
import { Town } from '../src/sim/town';
import { costOf, quickEnough, watch } from './clock';
import { SMALL } from './small-valley';

function largeTown() {
  const size = 192;
  const terrain = new Uint8Array(size * size);
  for (let i = 0; i < terrain.length; i++) {
    if (i % size < 6) terrain[i] = TERRAIN.water;
    else if (i % size > 160) terrain[i] = TERRAIN.wood;
  }
  const map = { ...SMALL, size, terrain, height: new Uint8Array(size * size), start: [0], fixed: [] };
  const t = new Town(map, 'freePlay');
  t.state.money = 1_000_000;
  t.pave([8 * size + 10]);
  const home = t.place('plot', 10, 6)!;
  home.floors = 1;
  home.live = true;
  for (let i = 1; i < 1000; i++)
    t.state.blds.push({ ...home, id: t.state.next++, x: 10 + (i % 50) * 3, y: 6 + Math.floor(i / 50) * 3 });
  t.rebuild();
  const pieces = Array.from({ length: 1000 }, (_, i) => ({
    kind: 'herbs' as const,
    tile: (80 + Math.floor(i / 50) * 3) * size + 10 + (i % 50) * 3,
  }));
  expect(buildDesign(t, { pieces, roads: [] })?.length).toBe(1000);
  return t;
}

test('192 by 192, 10,000 people and 1,000 beds: one building under 1 ms, full count under 20 ms', () => {
  const t = largeTown();
  expect(countPeople(t)).toBe(10000);
  const mid = 165 * t.map.size + 80;
  const costs = costOf(() => {
    const place: number[] = [];
    const count: number[] = [];
    for (let i = 0; i < 5; i++) {
      const counts = watch();
      recountBeauty(t);
      count.push(counts());
      expect(beautyAt(t, mid)).toBe(0);
      for (let n = 0; n < 10; n++) {
        const places = watch();
        const p = placePiece(t, 'herbs', mid);
        const points = beautyAt(t, mid);
        place.push(places());
        expect(p).toBeTruthy();
        expect(points).toBe(1);
        t.undo();
        expect(beautyAt(t, mid)).toBe(0);
      }
    }
    return { place, count };
  });
  for (const [name, limit] of [
    ['place', 0.05],
    ['count', 3.2],
  ] as const) {
    const values = costs[name];
    values.sort((a, b) => a - b);
    const median = values[Math.floor(values.length / 2)];
    const p95 = values[Math.floor(values.length * 0.95)];
    console.log(`Beauty ${name} (ms), median ${median.toFixed(3)}, p95 ${p95.toFixed(3)}`);
    // Each of them does the same work, so the middle one says it best.
    quickEnough(median, limit, name);
  }
});

test('extending an existing group of 8,000 trees stays local', () => {
  const costs = costOf(() => {
    const t = largeTown();
    t.undo();
    const pieces = Array.from({ length: 8000 }, (_, i) => ({
      tile: (80 + Math.floor(i / 100)) * t.map.size + 10 + (i % 100),
      kind: 'plane' as const,
    }));
    expect(buildDesign(t, { pieces, roads: [] })).toHaveLength(8000);
    recountBeauty(t);
    const extend: number[] = [];
    for (let y = 80; y < 160; y++) {
      const tile = y * t.map.size + 110;
      const spent = watch();
      const p = placePiece(t, 'plane', tile);
      const points = beautyAt(t, tile + 5);
      extend.push(spent());
      expect(p).toBeTruthy();
      expect(points).toBe(2);
    }
    return { extend };
  }, 5);
  const added = costs.extend;
  added.sort((a, b) => a - b);
  console.log(`Beauty extend (ms), median ${added[40].toFixed(3)}, p95 ${added[76].toFixed(3)}`);
  quickEnough(added[40], 0.028);
});

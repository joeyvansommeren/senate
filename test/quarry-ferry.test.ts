import { expect, test } from 'bun:test';
import { TERRAIN } from '../src/data/terrain';
import { buildCrossing } from '../src/sim/crossings';
import { tilesIn } from '../src/sim/ground';
import { planStaff } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import { river } from './crossing-town';
import { playWith } from './switches';

playWith({ pit: false });

// Seed 280403, Comum, step 122244. Six workers can run a ferry or cut stone, but cannot do both.
for (const route of ['only by ferry', 'by ferry or ford', 'on the near bank']) {
  test(`the quarry can take the ferry crew only if carts still have a road — ${route}`, () => {
    const { t: land, at, from, to } = river(5);
    const t = new Town({ ...land.map, key: 'comum' }, 'freePlay');
    const needsFerry = route === 'only by ferry';
    const x = route === 'on the near bank' ? 5 : 17;
    for (const tile of tilesIn(t, x, 17, 3)) t.map.height[tile] = 1;
    t.map.terrain[at(x + 1, 18)] = TERRAIN.rock;
    const home = t.place('plot', 1, 17)!;
    Object.assign(home, { live: true, floors: 2 });
    t.rebuild();
    const ferry = buildCrossing(t, from, to, 'ferry')!;
    t.pave([to, to + 1, to + 2]);
    if (route === 'by ferry or ford') {
      for (let x = 11; x <= 15; x++) t.map.terrain[at(x, 12)] = TERRAIN.ford;
      const bank = (x: number) => [16, 15, 14, 13, 12].map((y) => at(x, y));
      t.pave([...bank(10), ...[11, 12, 13, 14, 15].map((x) => at(x, 12)), ...bank(16).reverse()]);
    }
    const quarry = t.place('quarry', x, 17)!;
    quarry.site = 0;
    t.rebuild();
    expect(ferry.staffed).toBe(true);
    t.state.freePlay!.staffOrder = ['workshops', 'works', 'food', 'stores', 'services'];
    const plan = planStaff(t);
    expect(plan.staffed.has(ferry.id)).toBe(needsFerry);
    expect(plan.staffed.has(quarry.id)).toBe(!needsFerry);
    t.rebuild();
    expect(ferry.staffed).toBe(needsFerry);
    expect(quarry.staffed).toBe(!needsFerry);
    expect(t.state.roads[from + 1]).toBe(Number(needsFerry));
    home.floors = 3;
    t.rebuild();
    expect(ferry.staffed).toBe(true);
    expect(quarry.staffed).toBe(true);
  });
}

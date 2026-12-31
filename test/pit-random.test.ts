// Random mayors beside a field of rock. They open yards and pull them down, build and pave on the rock, plant, graze sheep,
// pause, undo, change orders and let roofs burn. After each step the town must be whole, no block may be there twice, and a
// loaded save must live on as the same town.
import { expect, test } from 'bun:test';
import { canBurn, FIRE } from '../src/data/fire';
import { ALL_GOODS } from '../src/data/goods';
import { MONTH } from '../src/data/year';
import { buildDesign } from '../src/sim/beautyBuildings';
import { proposeGarden } from '../src/sim/beautyPlans';
import { gapTo, tilesIn } from '../src/sim/ground';
import { floorOf, rockFieldsOf } from '../src/sim/pitLand';
import { buildQuarry, proposeQuarry } from '../src/sim/quarryPlan';
import { Town } from '../src/sim/town';
import type { State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { at, ROCKY, rockyVillage } from './pit-town';
import { Books } from './small-valley';
import { playWith } from './switches';

playWith({ pit: true, stone: true, beauty: true, bigTown: true });

/** Always the same numbers for the same seed. */
function dice(seed: number) {
  let now = seed;
  return (n: number) => {
    now = (now * 48271) % 2147483647;
    return now % n;
  };
}
const all = { yards: 0, gone: 0, floors: 0, onRock: 0, undone: 0, burnt: 0, loads: 0, two: 0, sheep: 0 };
for (const seed of [3, 808, 7117, 50021])
  test(`random mayor ${seed}: whole after every step, and the land remembers each floor`, () => {
    const t = rockyVillage();
    t.state.money = 1e6;
    const roll = dice(seed);
    const pick = <T>(list: readonly T[]): T | undefined => list[roll(list.length || 1)];
    const books = new Books(t, ALL_GOODS);
    const [field] = rockFieldsOf(ROCKY);
    const old = new Map<number, number>();
    for (let step = 0; step < 110; step++) {
      const what = roll(16);
      const yards = t.state.blds.filter((b) => b.kind === 'quarry');
      if (what < 3 && yards.length < 2) {
        const [x, y] = [24 + roll(18), roll(14)];
        const plan = proposeQuarry(t, x, y);
        if (plan && buildQuarry(t, plan)) all.yards++;
      }
      const yard = pick(yards);
      if (what === 3 && yard && roll(3) === 0 && t.remove(at(yard.x, yard.y))) all.gone++;
      if (what === 4 || what === 5) all.undone += Number(t.undo());
      if (what === 6 && t.pave(gapTo(t, new Set([pick(field.tiles)!])) ?? [])) all.onRock++;
      if (what === 7) {
        const tile = pick(field.tiles)!;
        if (t.place('plot', tile % ROCKY.size, Math.floor(tile / ROCKY.size))) all.onRock++;
      }
      if (what === 8) t.remove(pick(field.tiles)!);
      if (what === 9 && yard) t.pause(yard.id, !yard.paused);
      if (what === 10) {
        const plan = proposeGarden(t, at(28 + roll(8), roll(8)), at(34 + roll(6), 4 + roll(8)));
        if (plan && buildDesign(t, plan as never)) all.onRock++;
      }
      if (what === 11)
        for (let i = 0; i < 30; i++)
          if (t.place('sheep', 22 + roll(18), roll(14))) {
            all.sheep++;
            break;
          }
      if (what === 12) {
        const store = pick(t.state.blds.filter((b) => b.kind === 'store'));
        if (store)
          t.setOrder(store.id, 'stone', {
            kind: pick(['takes', 'refuses', 'clears'] as const)!,
            loads: roll(9),
          });
      }
      const b = pick(t.state.blds);
      if (what === 13 && b && canBurn(b.kind) && !b.site && (b.kind !== 'plot' || b.live)) {
        b.heat = FIRE.limit;
        all.burnt++;
      }
      // Building goes fast, so that the yards work.
      for (const one of t.state.blds) if (one.site > 5) one.site = 5;
      books.run(MONTH / 3 + roll(MONTH));
      if (t.state.blds.filter((one) => one.dig).length > 1) all.two++;

      const now = `step ${step}, after ${what}`;
      for (const good of ALL_GOODS) {
        const { there, should } = books.check(good);
        expect(`${now}: ${Math.round(there * 1e6)} ${good}`).toBe(
          `${now}: ${Math.round(should * 1e6)} ${good}`,
        );
      }
      const copy = JSON.parse(JSON.stringify(t.state)) as State;
      if (!isWhole(copy, ROCKY))
        throw new Error(
          `${now}: ${JSON.stringify(t.state.blds.filter((one) => one.dig).map((one) => one.dig))}`,
        );
      // Time and Undo never fill a pit, and nothing stands in it.
      for (const tile of field.tiles) {
        const floor = floorOf(t, tile);
        expect(floor ?? -1, now).toBeGreaterThanOrEqual(old.get(tile) ?? -1);
        if (floor === undefined) continue;
        old.set(tile, floor);
        expect(t.state.roads[tile], now).toBe(0);
        expect(
          t.state.blds.some((one) => tilesIn(t, one.x, one.y, 1).includes(tile)),
          now,
        ).toBeFalse();
        expect(
          t.state.blds.some((one) => one.land?.includes(tile)),
          now,
        ).toBeFalse();
      }
      if (step % 5) continue;
      const loaded = new Town(ROCKY, copy);
      for (let i = 0; i < 200; i++) loaded.step();
      books.run(200);
      expect(JSON.stringify(loaded.state) === JSON.stringify(t.state), now).toBeTrue();
    }
    all.floors += [...old.values()].reduce((a, b) => a + b, 0);
    all.loads += t.state.flows.stone?.made.reduce((a, b) => a + b, 0) ?? 0;
  }, 30000);

test('the mayors did all of it', () => {
  for (const [what, times] of Object.entries(all)) expect(times, what).toBeGreaterThan(2);
});

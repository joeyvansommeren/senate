// Random mayors in a town with a rocky hill and a river. They open and pull down quarries, change orders, pave, carve, build
// stone bridges and piers, sell, pause and undo, and now and then the watch comes too late. After each step the town must be
// whole, and every unit of goods accounted for.
import { expect, test } from 'bun:test';
import { canBurn, FIRE } from '../src/data/fire';
import { ALL_GOODS } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { buildCrossing, closeCrossing, removeCrossing } from '../src/sim/crossings';
import { callMasons } from '../src/sim/masons';
import { paveWithStone } from '../src/sim/paving';
import { buildAgain, ruinsOf } from '../src/sim/ruins';
import { Town } from '../src/sim/town';
import type { MapDef, State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { Books, SMALL, village } from './small-valley';
import { playWith } from './switches';

playWith({ stone: true, pit: false, bigTown: true, beauty: true });

const SIZE = SMALL.size;
const at = (x: number, y: number) => y * SIZE + x;
/** The small valley with a rocky hill in the east, one level high. */
function rockyMap(): MapDef {
  const [terrain, height] = [SMALL.terrain.slice(), SMALL.height.slice()];
  for (let y = 21; y < 28; y++) for (let x = 31; x < SIZE; x++) height[at(x, y)] = 1;
  for (const [x, y] of [
    [33, 23],
    [37, 22],
    [40, 25],
    [35, 26],
  ])
    terrain[at(x, y)] = TERRAIN.rock;
  return { ...SMALL, key: VALLEY.key, terrain, height };
}

/** Always the same numbers for the same seed. */
function dice(seed: number) {
  let now = seed;
  return (n: number) => {
    now = (now * 48271) % 2147483647;
    return now % n;
  };
}

const all = { cut: 0, paved: 0, bridges: 0, under: 0, sold: 0, burnt: 0 };
for (const seed of [2, 305, 5150, 40417])
  test(`random mayor ${seed}: whole after every step, and no block is lost without account`, () => {
    const map = rockyMap();
    const small = village('freePlay');
    const t = new Town(map, { ...structuredClone(small.state), map: map.key });
    const free = t.state.freePlay!;
    t.state.money = 1e6;
    t.state.tick = 27 * MONTH;
    free.trade.year += 2;
    free.deeds.push('first', 'barge', 'oaks');
    for (const b of t.state.blds) if (b.kind === 'plot') Object.assign(b, { live: true, floors: 3 });
    for (const b of t.state.blds) b.site = 0;
    t.rebuild(true);
    t.pave(Array.from({ length: 7 }, (_, i) => at(38, 21 + i)));
    t.pave(Array.from({ length: 12 }, (_, i) => at(31 + i, 24)));
    for (let y = 21; y < 29; y++) t.pave([at(30, y), at(30, 32), at(30, 33)]);
    const roll = dice(seed);
    const books = new Books(t, ALL_GOODS);
    const pick = <T>(list: T[]): T | undefined => list[roll(list.length || 1)];
    for (let step = 0; step < 90; step++) {
      const what = pick([0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15])!;
      const b = pick(t.state.blds.filter((o) => !t.isFixed(o)));
      const store = pick(t.state.blds.filter((o) => o.kind === 'store'));
      const quarry = pick(t.state.blds.filter((o) => o.kind === 'quarry'));
      const crossing = pick(free.crossings ?? []);
      const ruin = pick(ruinsOf(t));
      const deck = pick((free.crossings ?? []).filter((c) => c.kind === 'timberHigh'));
      if (deck && what > 9 && !callMasons(t, deck)) all.under++;
      if (what < 2) for (let i = 0; i < 60 && !t.place('quarry', 30 + roll(12), 20 + roll(8)); i++);
      if (what === 2) for (let i = 0; i < 60 && !t.place('store', roll(42), roll(28)); i++);
      if (what === 3 && store) {
        const kind = pick(['takes', 'fetches', 'clears', 'refuses'] as const)!;
        t.setOrder(store.id, 'stone', { kind, loads: roll(14) });
      }
      if (what === 4 && store) {
        // A gift from outside, so that there is something to build with.
        t.setOrder(store.id, 'stone', { kind: 'takes', loads: 14 });
        const room = Math.max(
          0,
          Math.min(200, 14 * 20 - Object.values(store.stock).reduce((a, n) => a + n, 0)),
        );
        store.stock.stone = (store.stock.stone ?? 0) + Math.floor(room);
        t.state.flows.stone ??= { made: Array(12).fill(0), used: Array(12).fill(0) };
        t.state.flows.stone.made[11] += Math.floor(room);
      }
      if (what === 5) {
        const [x, y] = [roll(30), pick([20, 14])!];
        const street = Array.from({ length: 1 + roll(9) }, (_, i) => at(x + i, y));
        if (paveWithStone(t, street)) all.paved++;
      }
      if (what === 7 || what === 8) {
        const x = 26 + roll(10);
        if (what === 7 && buildCrossing(t, at(x, 28), at(x, 32), 'stone')) all.bridges++;
        if (what === 8) buildCrossing(t, at(x, 28), at(x, 32), 'timberHigh');
      }
      if (what === 9 && crossing)
        roll(2) ? removeCrossing(t, crossing) : closeCrossing(t, crossing, !crossing.closed);
      if (what === 10) {
        const kind = pick(['sell', 'none'] as const)!;
        t.setTrade('cortona', 'stone', { kind, loads: roll(4) });
      }
      if (what === 11 && b && canBurn(b.kind) && !b.site && (b.kind !== 'plot' || b.live)) {
        b.heat = FIRE.limit;
        all.burnt++;
      }
      if (what === 12 && (quarry ?? b)) t.remove(at((quarry ?? b)!.x, (quarry ?? b)!.y));
      if (what === 13 || what === 14) t.undo();
      if (what === 15 && quarry) t.pause(quarry.id, !quarry.paused);
      if (what === 15 && ruin) roll(2) ? buildAgain(t, ruin.id) : t.remove(at(ruin.x, ruin.y));
      books.run(MONTH / 4 + roll(MONTH));

      const now = `step ${step}, after ${what}`;
      for (const good of ALL_GOODS) {
        const { there, should } = books.check(good);
        expect(`${now}: ${Math.round(there * 1e6)} ${good}`).toBe(
          `${now}: ${Math.round(should * 1e6)} ${good}`,
        );
      }
      const copy = JSON.parse(JSON.stringify(t.state)) as State;
      expect(isWhole(copy, t.map), now).toBe(true);
      const loaded = new Town(t.map, copy);
      expect([...t.busy], now).toEqual([...loaded.busy]);
      if (step % 3 === 0) {
        for (let i = 0; i < 300; i++) loaded.step();
        books.run(300);
        expect(JSON.stringify(loaded.state) === JSON.stringify(t.state), now).toBe(true);
      }
    }
    all.sold += free.trade.done.cortona.sold.stone ?? 0;
    all.cut += Object.values(free.cut ?? {}).reduce((sum, n) => sum + n, 0);
  }, 30000);

test('the mayors did all of it', () => {
  const { sold: _, ...did } = all;
  for (const [what, times] of Object.entries(did)) expect(times, what).toBeGreaterThan(0);
});

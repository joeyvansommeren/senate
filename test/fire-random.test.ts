// Random players in a town that burns all the time: build, pull down, undo, build again, clear, save and load, with carts
// on the way. After each step the town must be whole, and every unit of goods must be accounted for.
import { expect, test } from 'bun:test';
import { canBurn, FIRE } from '../src/data/fire';
import { GOODS } from '../src/data/goods';
import { MONTH } from '../src/data/year';
import { tileAt, tilesOf } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { buildAgain, ruinsOf } from '../src/sim/ruins';
import { Town } from '../src/sim/town';
import type { State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { Books, village } from './small-valley';

/** Always the same numbers for the same seed. */
function dice(seed: number) {
  let now = seed;
  return (n: number) => {
    now = (now * 48271) % 2147483647;
    return now % n;
  };
}

for (const seed of [3, 17, 91, 404, 1009, 7777])
  test(`random town ${seed}: whole after every step, and no unit is lost without account`, () => {
    const t = village('freePlay');
    t.state.money = 1e6;
    // The third summer, with the limits of its year.
    t.state.tick = 27 * MONTH;
    t.state.freePlay!.trade.year += 2;
    const roll = dice(seed);
    const books = new Books(t);
    const pick = <T>(list: T[]): T | undefined => list[roll(list.length || 1)];
    let burnt = 0;
    const seen = new Set<number>();
    for (let step = 0; step < 90; step++) {
      const b = pick(t.state.blds.filter((o) => !t.isFixed(o)));
      const ruin = pick(ruinsOf(t));
      const what = roll(9);
      if (what < 3 && b && canBurn(b.kind) && !b.site && (b.kind !== 'plot' || b.live)) b.heat = FIRE.limit;
      if (what === 3 && b) t.remove(tileAt(t, b.x, b.y));
      if (what === 4 || what === 5) t.undo();
      if (what === 6 && ruin) buildAgain(t, ruin.id);
      if (what === 7 && ruin) t.remove(tileAt(t, ruin.x, ruin.y));
      if (what === 8 && b) t.pave([tileAt(t, b.x - 1, b.y - 1)]);
      books.run(MONTH / 4 + roll(MONTH));
      for (const r of ruinsOf(t)) seen.add(r.id);
      burnt = seen.size;
      const at = `step ${step}, after ${what}`;
      for (const good of GOODS) {
        const { there, should } = books.check(good);
        expect(`${at}: ${there} ${good}`).toBe(`${at}: ${should} ${good}`);
      }
      const copy = JSON.parse(JSON.stringify(t.state)) as State;
      expect(isWhole(copy, t.map), at).toBe(true);
      // The indexes of the town are those of the same town, loaded.
      const loaded = new Town(t.map, copy);
      expect([...t.buildingAt], at).toEqual([...loaded.buildingAt]);
      for (const r of ruinsOf(t)) for (const tile of tilesOf(t, r)) expect(t.buildingAt[tile], at).toBe(r.id);
      for (const w of t.state.walkers) if (w.job !== 'merchant') expect(t.bld(w.bld), at).toBeDefined();
      expect(countPeople(t), at).toBeGreaterThanOrEqual(0);
      // A burnt roof takes a shorter way than rebuild(). The running town must stay the same as the loaded one.
      if (step % 5 === 0) {
        for (let i = 0; i < 300; i++) loaded.step();
        books.run(300);
        expect(JSON.stringify(loaded.state) === JSON.stringify(t.state), at).toBe(true);
      }
    }
    expect(burnt).toBeGreaterThanOrEqual(2);
  }, 30000);

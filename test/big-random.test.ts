// Random mayors in a town with every rule switched on: they build, pull down, begin stages, undo, pause, plant gardens, and
// now and then the watch comes too late. After each step the town must be whole, and every unit of goods accounted for.
import { expect, test } from 'bun:test';
import { GOODS } from '../src/data/goods';
import { MONTH } from '../src/data/year';
import { placePiece } from '../src/sim/beautyBuildings';
import { pieceAt } from '../src/sim/beautyLayout';
import { dryPlaces, tileAt, waterUsed } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import type { Bld, Kind, State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { buildersOf, stagesOf, waterSupply } from '../src/sim/works';
import { Books, village } from './small-valley';
import { playWith } from './switches';

playWith({ bigTown: true });

const KINDS: Kind[] = [
  'aqueduct',
  'marketHall',
  'largeBaths',
  'baths',
  'fountain',
  'food',
  'plot',
  'store',
  'watch',
];

/** Always the same numbers for the same seed. */
function dice(seed: number) {
  let now = seed;
  return (n: number) => {
    now = (now * 48271) % 2147483647;
    return now % n;
  };
}

const all = { lines: 0, sellers: 0, warm: 0 };
for (const seed of [5, 23, 88, 611, 2024, 9001])
  test(`random mayor ${seed}: whole after every step, and no unit is lost without account`, () => {
    const t = village('freePlay');
    t.state.money = 1e6;
    t.state.tick = 27 * MONTH;
    t.state.freePlay!.trade.year += 2;
    t.setTrade('pisae', 'grain', { kind: 'buy', loads: 30 });
    t.bld(2)!.work!.done = 3;
    // One great work of each kind stands from the start, half ready.
    for (const [kind, done] of [
      ['marketHall', 2],
      ['aqueduct', 3],
    ] as const) {
      let b: Bld | null = null;
      for (let i = 44 * 28; i && !b; i--) b = t.place(kind, i % 44, Math.floor(i / 44));
      b!.site = 0;
      b!.work!.done = done;
    }
    t.rebuild();
    const roll = dice(seed);
    const books = new Books(t);
    const pick = <T>(list: T[]): T | undefined => list[roll(list.length || 1)];
    const seen = { lines: 0, stages: 0, sellers: 0, warm: 0 };
    for (let step = 0; step < 110; step++) {
      const what = roll(12);
      const b = pick(t.state.blds.filter((o) => !t.isFixed(o)));
      const work = pick(t.state.blds.filter((o) => o.kind === 'aqueduct' || o.kind === 'marketHall'));
      const [x, y] = [roll(44), roll(29)];
      if (what < 3) {
        const kind = KINDS[roll(KINDS.length)];
        for (let i = 0; i < 300 && !t.place(kind, roll(43), roll(28)); i++);
      }
      if ((what === 3 || what === 4) && work && !work.site) {
        const stage = stagesOf(t, work)[work.work!.done];
        if (!t.startStage(work.id, undefined, pick([...(stage?.asks ?? [])])) && roll(2)) {
          // Goods on the way or built in, and most of the time gone.
          books.run(300);
          if (work.work!.running) work.work!.ticksLeft = Math.min(work.work!.ticksLeft, 200);
        }
      }
      if (what === 5 && b) t.remove(tileAt(t, b.x, b.y));
      if (what === 6 || what === 7) t.undo();
      if (what === 8) placePiece(t, 'herbs', y * 44 + x);
      if (what === 9) t.pave(Array.from({ length: 6 }, (_, i) => y * 44 + Math.min(43, x + i)));
      if (what === 10 && b) t.pause(b.id, !b.paused);
      if (what === 11 && work && !roll(4)) t.remove(tileAt(t, work.x, work.y));
      books.run(MONTH / 4 + roll(MONTH));

      const at = `step ${step}, after ${what}`;
      for (const good of GOODS) {
        const { there, should } = books.check(good);
        expect(`${at}: ${there} ${good}`).toBe(`${at}: ${should} ${good}`);
      }
      const copy = JSON.parse(JSON.stringify(t.state)) as State;
      expect(isWhole(copy, t.map), at).toBe(true);
      expect(waterUsed(t), at).toBeLessThanOrEqual(waterSupply(t));
      const dry = dryPlaces(t);
      for (const o of t.state.blds) {
        for (const tile of o.line ?? []) {
          expect(!t.buildingAt[tile] && !pieceAt(t, tile), at).toBe(true);
          if (t.state.roads[tile]) seen.lines++;
        }
        const streets = (o.line ?? []).map((tile) => !!t.state.roads[tile]);
        expect(
          streets.some((is, i) => is && streets[i + 1]),
          at,
        ).toBe(false);
        if (o.kind === 'plot' && o.at.water) expect(dry.has(o.at.water), at).toBe(false);
        if (o.work?.crew) expect(buildersOf(o), at).toBeGreaterThan(0);
        if (o.kind === 'marketHall' && o.beats.length) seen.sellers++;
        if (o.work?.done && !t.isFixed(o)) seen.stages++;
        if (o.heatedUntil) seen.warm++;
      }
      const loaded = new Town(t.map, copy);
      expect([...t.buildingAt], at).toEqual([...loaded.buildingAt]);
      if (step % 5 === 0) {
        for (let i = 0; i < 300; i++) loaded.step();
        books.run(300);
        expect(JSON.stringify(loaded.state) === JSON.stringify(t.state), at).toBe(true);
      }
    }
    expect(seen.stages).toBeGreaterThan(10);
    all.lines += seen.lines;
    all.sellers += seen.sellers;
    all.warm += seen.warm;
  }, 60000);

test('the random mayors met every rule: streets below arches, halls with sellers, and warm baths', () => {
  console.log(JSON.stringify(all));
  expect(Math.min(all.lines, all.sellers, all.warm)).toBeGreaterThan(20);
});

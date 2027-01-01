// Random mayors with a theatre: they build and pull it down, begin stages, choose shows, take back, cut the street of the
// troupe, let roofs burn, copy blocks, name districts and let the town go hungry. After each step the town must be whole, every
// unit of goods accounted for, and nobody may walk to a show that is not there.
import { expect, test } from 'bun:test';
import { canBurn, FIRE } from '../src/data/fire';
import { ALL_GOODS } from '../src/data/goods';
import { SHOW_MONTHS } from '../src/data/theatre';
import { MONTH } from '../src/data/year';
import { frameBlock } from '../src/sim/blockFrame';
import { buildBlock, proposeBlock } from '../src/sim/blocks';
import { nameDistrict, removeDistrict } from '../src/sim/districts';
import { tilesIn } from '../src/sim/ground';
import { setShow } from '../src/sim/shows';
import { theatreFamilies, theatreOf } from '../src/sim/theatre';
import { Town } from '../src/sim/town';
import type { State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { stagesOf } from '../src/sim/works';
import { Books, SMALL, village } from './small-valley';
import { playWith } from './switches';

playWith({ theatre: true, stone: true, bigTown: true, beauty: true });

const SIZE = SMALL.size;
const at = (x: number, y: number) => y * SIZE + x;
/** Always the same numbers for the same seed. */
function dice(seed: number) {
  let now = seed;
  return (n: number) => {
    now = (now * 48271) % 2147483647;
    return now % n;
  };
}

const all = { built: 0, stages: 0, shows: 0, cut: 0, burnt: 0, copied: 0, hungry: 0 };
// Most mayors never see a show: they pull the theatre down, or the street of the troupe is cut. Over 24 of them there are five shows each
// on average, and half of them see none. So two are here because they see many: with the first four alone it was five, and then one,
// after a rule about bread had changed.
for (const seed of [7, 311, 4242, 90210, 11, 3919])
  test(`random mayor ${seed}: whole after every step, and no phantom goes to a show`, () => {
    const height = SMALL.height.slice();
    // A hill in the north-east, one level high.
    for (let y = 0; y < 9; y++) for (let x = 0; x < 28; x++) height[at(x, y)] = 1;
    const map = { ...SMALL, height };
    const t = new Town(map, structuredClone(village('freePlay').state));
    const free = t.state.freePlay!;
    t.state.money = 1e5;
    t.state.tick = 27 * MONTH;
    free.trade.year += 2;
    for (const b of t.state.blds) b.site = 0;
    for (const b of t.state.blds) if (b.kind === 'plot') Object.assign(b, { live: true, floors: 3, q: 3 });
    Object.assign(t.state.blds.find((b) => b.kind === 'plot')!, { q: 4, family: 0 });
    t.pave(Array.from({ length: 30 }, (_, i) => at(8 + i, 10)));
    t.pave(Array.from({ length: 5 }, (_, i) => at(8, 10 + i)));
    t.rebuild(true);
    const roll = dice(seed);
    const books = new Books(t, ALL_GOODS);
    const pick = <T>(list: readonly T[]): T | undefined => list[roll(list.length || 1)];
    let last = 0;
    for (let step = 0; step < 140; step++) {
      // Mostly time for the troupe.
      const what = roll(18);
      const hall = theatreOf(t);
      const b = pick(t.state.blds.filter((o) => !t.isFixed(o)));
      if (what < 2 && !hall) for (let i = 0; i < 400 && !t.place('theatre', roll(38), roll(26)); i++);
      const fresh = theatreOf(t);
      if (what < 2 && fresh) {
        if (!hall) all.built++;
        fresh.site = 0;
        // The first stage is ready soon, else no troupe ever comes.
        if (!fresh.work!.done) {
          fresh.work!.got = { ...stagesOf(t, fresh)[0].goods };
          fresh.work!.ticksLeft = 10;
        }
        t.rebuild();
      }
      if ((what === 2 || what === 3) && hall && !hall.site) {
        // Later stages want a larger town.
        const month = t.month();
        free.homeless = Array.from({ length: 150 }, (_, i) => ({ id: i + 1, floors: 1, month }));
        const answers = [
          undefined,
          'wood',
          'stone',
          'actor',
          'street',
          ...theatreFamilies(t).map((f) => f.answer),
        ];
        for (const answer of answers) if (!t.startStage(hall.id, undefined, answer)) all.stages++;
        books.run(200);
        const isOut = t.state.walkers.some((w) => w.bld === hall.id && w.carry);
        if (hall.work!.running && !isOut && roll(3)) {
          // The goods come from outside, and most of the time is gone.
          hall.work!.got = { ...stagesOf(t, hall)[hall.work!.done].goods };
          hall.work!.ticksLeft = 60;
          t.rebuild();
        }
      }
      if (what === 4 || what === 5)
        for (const month of SHOW_MONTHS)
          setShow(t, month, pick(['play', 'mime', 'reading', 'nothing'] as const)!);
      if (what === 6 || what === 7) t.undo();
      if (what === 8 && t.remove(at(3 + roll(30), pick([20, 14, 10])!))) all.cut++;
      if (what === 9) {
        t.pave(Array.from({ length: 38 }, (_, i) => at(3 + i, 20)));
        t.pave(Array.from({ length: 30 }, (_, i) => at(8 + i, 10)));
      }
      if (what === 10 && b && canBurn(b.kind) && !b.site && (b.kind !== 'plot' || b.live)) {
        b.heat = FIRE.limit;
        all.burnt++;
      }
      if (what === 11 && hall) roll(4) ? t.pause(hall.id, !hall.paused) : t.remove(at(hall.x, hall.y));
      if (what === 12) {
        const from = at(roll(30), roll(18));
        const frame = frameBlock(t, from, from + 9 * SIZE + 9);
        const plan = frame && proposeBlock(t, frame, at(roll(30), roll(20)));
        if (plan && buildBlock(t, plan)) all.copied++;
        const [first] = free.districts ?? [];
        if (first && roll(2)) removeDistrict(t, first);
        else nameDistrict(t, `Street ${step}`, tilesIn(t, roll(30), 10 + roll(10), 8));
      }
      if (what === 13) {
        for (const h of t.state.blds) if (h.live && roll(2)) h.hungry = 1;
        all.hungry++;
      }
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
      const house = theatreOf(t);
      for (const w of t.state.walkers)
        if (w.show !== undefined) {
          expect(house?.id, now).toBeDefined();
          expect(!!t.bld(w.bld), now).toBe(true);
          // The evening, and a long street home.
          expect(t.state.tick - w.show, now).toBeLessThan(2 * MONTH);
        }
      const seen = house?.theatre?.last?.tick ?? 0;
      if (seen !== last && seen) all.shows++;
      last = seen;
      const loaded = new Town(t.map, copy);
      if (step % 3 === 0) {
        for (let i = 0; i < 300; i++) loaded.step();
        books.run(300);
        expect(JSON.stringify(loaded.state) === JSON.stringify(t.state), now).toBe(true);
      }
    }
  }, 30000);

test('the mayors did all of it', () => {
  for (const [what, times] of Object.entries(all)) expect(times, what).toBeGreaterThan(2);
});

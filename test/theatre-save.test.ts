import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { COMUM, FAESULAE, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { gapTo, placeProblem, tilesIn } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { theatreAt } from '../src/sim/theatre';
import { Town } from '../src/sim/town';
import { isWhole } from '../src/sim/whole';
import { during } from './switches';

const rules = { theatre: true, stone: true };

test('real slopes with a cart road on every free map, and the same place after a save', () => {
  during(rules, () => {
    for (const [map, x, y, side] of [
      [VALLEY, 14, 27, 'south'],
      [RIVER_MOUTH, 57, 38, 'south'],
      [COMUM, 123, 60, 'north'],
      [FAESULAE, 14, 34, 'south'],
    ] as const) {
      const t = new Town(map, 'freePlay');
      t.pave(gapTo(t, new Set(tilesIn(t, x, y, 5)))!);
      const plan = theatreAt(t, x, y)!;
      expect(plan.back).toBe(side);
      expect(plan.gate).toBeTrue();
      expect(plan.problem).toBeUndefined();
      expect(plan.slope.months).toBeLessThan(plan.arches.months);
      expect(plan.slope.coins).toBeLessThan(plan.arches.coins);
      expect(plan.arches.goods.stone! - plan.slope.goods.stone!).toBe(6 * LOAD);
      const b = t.place('theatre', x, y)!;
      expect(placeProblem(t, 'theatre', x, y)).toBe('oneTheatre');
      expect(loadTown(saveTown(t)).town?.bld(b.id)).toEqual(b);
    }
  });
});

test('the switch keeps old towns unchanged and refuses theatre data outside free play', () => {
  const off = { theatre: false };
  const town = during(off, () => new Town(VALLEY, 'freePlay'));
  expect(during(off, () => placeProblem(town, 'theatre', 14, 27))).toBe('closed');
  const old = saveTown(town);
  const saved = during(rules, () => {
    expect(saveTown(loadTown(old).town!)).toEqual(old);
    town.pave(gapTo(town, new Set(tilesIn(town, 14, 27, 5)))!);
    town.place('theatre', 14, 27);
    return saveTown(town);
  });
  expect(during(off, () => loadTown(saved).town)).toBeNull();
});

test('a stage bill, answers, programme and attendance are checked before play', () => {
  during(rules, () => {
    const t = new Town(VALLEY, 'freePlay');
    t.pave(gapTo(t, new Set(tilesIn(t, 14, 27, 5)))!);
    const b = t.place('theatre', 14, 27)!;
    b.site = 0;
    Object.assign(b.work!, { done: 1, running: false, ticksLeft: 0 });
    t.state.freePlay!.homeless = Array.from({ length: 70 }, (_, i) => ({ id: i + 1, floors: 1, month: 0 }));
    expect(t.startStage(b.id, undefined, 'stone')).toBe('');
    b.work!.got.stone = LOAD;
    expect(loadTown(saveTown(t)).town?.state).toEqual(t.state);
    const before = saveTown(t);
    const broken = (change: (one: typeof b) => void) => {
      const { state } = JSON.parse(before);
      change(state.blds.at(-1));
      expect(isWhole(state, t.map)).toBeFalse();
      expect(loadTown(JSON.stringify({ version: 2, state })).town).toBeNull();
    };
    broken((one) => {
      one.theatre!.back = 'arches';
    });
    broken((one) => {
      one.theatre!.seats = 'wood';
    });
    broken((one) => {
      one.theatre!.programme.pop();
    });
    broken((one) => {
      one.theatre!.statue = 10;
    });
    broken((one) => {
      one.work!.got.stone = 5 * LOAD + 1;
    });
    broken((one) => {
      one.work!.ticksLeft = 0;
    });
    broken((one) => {
      one.joyUntil = 20;
    });
    broken((one) => {
      one.theatre!.last = {
        tick: 0,
        show: 'play',
        run: 1,
        feeling: 'glad',
        locals: 1,
        strangers: 0,
        sales: 0,
        districts: [],
      };
    });
    expect(t.undo()).toBeTrue();
    expect(b.theatre!.seats).toBeUndefined();
    expect(isWhole(t.state, t.map)).toBeTrue();
  });
});

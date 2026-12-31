// Each work of stone is taken back, at once and after some months, and the town still opens from its save.
import { expect, test } from 'bun:test';
import { CROSSINGS, TIMBER_LASTS } from '../src/data/crossings';
import { LOAD } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { crossingsOf } from '../src/sim/crossingLine';
import { buildCrossing, mendCrossing } from '../src/sim/crossings';
import { callMasons } from '../src/sim/masons';
import { paveWithStone } from '../src/sim/paving';
import { buildQuarry, facesNow, proposeQuarry, yardNear } from '../src/sim/quarryPlan';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import type { State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { aqueductTown } from './aqueduct-town';
import { ready, river, run } from './crossing-town';
import { playWith } from './switches';

playWith({ stone: true, bigTown: true });

/** The save opens, and it is the same town. */
function opens(t: Town, when: string) {
  const state = JSON.parse(JSON.stringify(t.state)) as State;
  expect(isWhole(state, t.map), when).toBe(true);
  expect(JSON.stringify(new Town(t.map, state).state), when).toBe(JSON.stringify(t.state));
  // The small maps of the tests are not in the game, so their saves have no map to open on.
  if (t.map === VALLEY) expect(loadTown(saveTown(t)).town, when).toBeTruthy();
}
const stoneIn = (t: Town) => t.state.blds.reduce((sum, b) => sum + (b.stock.stone ?? 0), 0);

interface Work {
  t: Town;
  act: () => unknown;
  /** What must be as before. Money moves with the months, so it counts only at once. */
  looks: () => unknown;
}
const quarry = (): Work => {
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = 5000;
  const yard = yardNear(t, facesNow(t)[0])!;
  return {
    t,
    act: () => buildQuarry(t, proposeQuarry(t, yard.x, yard.y)!),
    looks: () => [
      t.state.blds.filter(({ kind }) => kind === 'quarry').length,
      t.state.roads.filter(Boolean).length,
    ],
  };
};
const withStone = (town: ReturnType<typeof river>, loads: number) => {
  town.store.stock.stone = loads * LOAD;
  town.t.state.money = 5000;
  town.t.rebuild(true);
  return town;
};
const paving = (): Work => {
  const { t, at } = withStone(river(5), 6);
  const street = [2, 3, 4, 5].map((x) => at(x, 16));
  return {
    t,
    act: () => paveWithStone(t, street),
    looks: () => [street.map((tile) => t.state.roads[tile] === 4), stoneIn(t)],
  };
};
const bridge = (): Work => {
  const { t, from, to } = withStone(river(4), 4 * CROSSINGS.stone.stone);
  return {
    t,
    act: () => buildCrossing(t, from, to, 'stone'),
    looks: () => [crossingsOf(t).length, stoneIn(t)],
  };
};
const below = (): Work => {
  const town = ready('timberHigh');
  const { t, c } = town;
  withStone(town, 5 * CROSSINGS.stone.stone);
  c.since = 0;
  return {
    t,
    act: () => callMasons(t, c) === '',
    looks: () => [crossingsOf(t).map(({ kind, masons, since }) => [kind, masons, since]), stoneIn(t)],
  };
};
const mending = (): Work => {
  const { t, c } = ready('timberLow');
  t.state.tick = TIMBER_LASTS * MONTH;
  // The books are those of that year.
  t.state.freePlay!.trade.year += TIMBER_LASTS / 12;
  c.since = 6;
  return { t, act: () => mendCrossing(t, c) === '', looks: () => c.since };
};
const piers = (): Work => {
  const { t, b } = aqueductTown({});
  t.state.money = 5000;
  b.site = 0;
  b.work!.done = 2;
  return {
    t,
    act: () => t.startStage(b.id, undefined, 'stone') === '',
    looks: () => [b.work!.done, b.work!.running, b.work!.stone],
  };
};

for (const [name, make] of Object.entries({ quarry, paving, bridge, below, mending, piers }))
  test(`${name}: back at once, back after two months, and each save opens`, () => {
    for (const months of [0, 2]) {
      const { t, act, looks } = make();
      const when = `${name} after ${months} months`;
      opens(t, `${when}, before`);
      const [before, money] = [looks(), t.state.money];
      expect(act(), when).toBeTruthy();
      expect(looks(), when).not.toEqual(before);
      opens(t, `${when}, done`);
      run(t, months * MONTH);
      opens(t, `${when}, later`);
      t.undo();
      expect(looks(), when).toEqual(before);
      if (!months) expect(t.state.money, when).toBe(money);
      opens(t, `${when}, undone`);
      run(t, MONTH);
      opens(t, `${when}, and on`);
    }
  });

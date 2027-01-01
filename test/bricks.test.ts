// Bricks and bronze: the yard and its season, the bills of a new town, the trade, and what an older town keeps.

import { expect, test } from 'bun:test';
import { MARKET_HALL } from '../src/data/bigTown';
import { BRICKS, BRICKS_A_YEAR, inBrick } from '../src/data/bricks';
import { godStages } from '../src/data/gods';
import { ALL_GOODS, GOOD_DEFS, LOAD } from '../src/data/goods';
import { FREE_MAPS } from '../src/data/maps';
import { VALLEY } from '../src/data/maps/valley';
import { MODES } from '../src/data/modes';
import { SCENARIOS } from '../src/data/scenarios';
import { partnersOf } from '../src/data/trade';
import { WARES } from '../src/data/wares';
import { MONTH } from '../src/data/year';
import { costOf } from '../src/sim/beautyBuildings';
import { brickWait } from '../src/sim/bricks';
import { today } from '../src/sim/calendar';
import { flow, stockOf } from '../src/sim/goods';
import { loadTown, saveTown } from '../src/sim/save';
import { rulesOfScenario } from '../src/sim/scenario';
import { jobsOf } from '../src/sim/staff';
import { freePlayTools } from '../src/sim/story/tools';
import { Town } from '../src/sim/town';
import { mostLoads, setTrade } from '../src/sim/trade';
import { isWhole } from '../src/sim/whole';
import { stagesOf } from '../src/sim/works';
import { settle } from './free-town';
import { familyOf, MAIN, put, settlers, valley } from './small-valley';
import { during, playWith } from './switches';

playWith({ brick: true, brickBills: true, fields: true, water: true });

/** A town with a store and a yard, with hands, and with clay and wood enough. */
function yardTown() {
  const t = valley('freePlay');
  for (const home of settlers(t, 16, 3))
    Object.assign(home, {
      q: 2,
      pantry: { bread: 9999, beans: 9999 },
      got: { food: 99, bread: 99, goods: 99, yard: 99, watch: 99 },
    });
  const store = put(t, 'store', 8, MAIN + 1);
  const yard = put(t, 'brickyard', 12, MAIN + 1);
  for (const b of [store, yard]) b.site = 0;
  Object.assign(store.stock, { clay: 200, wood: 100 });
  t.rebuild(true);
  return { t, store, yard };
}
const live = (t: Town, months: number, each = () => {}) => {
  for (let i = 0; i < months * MONTH; i++) {
    t.step();
    each();
  }
};

test('a yard makes twelve loads in a year, from March to October, and in winter its people are free', () => {
  const { t, store, yard } = yardTown();
  expect(BRICKS_A_YEAR).toBe(12);
  const paidIn = new Set<number>();
  live(t, 12, () => {
    // Clay and wood never run out here, and somebody uses the bricks.
    Object.assign(store.stock, { clay: 200, wood: 100, brick: 0 });
    if (jobsOf(t, yard)) paidIn.add(today(t).month);
  });
  const { made } = flow(t, 'brick');
  expect(made / LOAD).toBeGreaterThanOrEqual(10);
  expect(made / LOAD).toBeLessThanOrEqual(BRICKS_A_YEAR);
  for (const month of [12, 1, 2]) expect(paidIn.has(month)).toBe(false);
  for (const month of BRICKS.months) expect(paidIn.has(month)).toBe(true);
});

test('one load of bricks takes a load of clay and a quarter of wood, and the yard rests when there are enough', () => {
  const { t, yard } = yardTown();
  // The kiln of the family takes clay too.
  t.pause(familyOf(t).id, true);
  live(t, 7);
  const { made } = flow(t, 'brick');
  expect(made).toBeGreaterThan(0);
  expect(stockOf(t, 'brick')).toBeLessThanOrEqual(BRICKS.most + BRICKS.gives);
  const burning = yard.fire ? 1 : 0;
  expect(flow(t, 'clay').used).toBe(made + burning * BRICKS.needs.clay!);
  expect(flow(t, 'wood').used).toBe((made / LOAD + burning) * BRICKS.needs.wood!);
  yard.fire = undefined;
  t.state.blds.find((b) => b.kind === 'store')!.stock.brick = BRICKS.most;
  expect(brickWait(t, yard)?.why).toBe('enough');
});

test('new towns build in brick what older ones build with plates or clay', () => {
  const units = (goods: object) => Object.values(goods).reduce((sum, n) => sum + n, 0);
  for (const kind of ['marketHall', 'jupiter', 'venus'] as const) {
    const old = kind === 'marketHall' ? MARKET_HALL : godStages(kind);
    const bills = inBrick(kind, old);
    expect(bills.map(({ goods }) => units(goods))).toEqual(old.map(({ goods }) => units(goods)));
    expect(bills.some(({ goods }) => goods.brick)).toBe(true);
  }
  // The plates of the opening stay plates, and the walls of a temple stay clay.
  expect(inBrick('jupiter', godStages('jupiter')).map(({ goods }) => Object.keys(goods).sort())).toEqual([
    [],
    ['clay', 'wood'],
    ['brick', 'wood'],
    ['pottery'],
  ]);
  const place = (bricks: boolean) => {
    const t = new Town(VALLEY, 'freePlay');
    t.state.money = 20000;
    if (!bricks) delete t.state.freePlay!.bricks;
    return { t, hall: settle(t, 'marketHall', 60, 60)! };
  };
  const young = place(true);
  expect(stagesOf(young.t, young.hall)[0].goods.brick).toBe(LOAD);
  const old = place(false);
  expect(stagesOf(old.t, old.hall)[0].goods.pottery).toBe(LOAD);
  expect(loadTown(saveTown(young.t)).town?.state).toEqual(young.t.state);
});

test('garden walls and paving use bricks first, and plates when there are none', () => {
  const { t, store } = yardTown();
  const design = { pieces: [{ kind: 'wall' as const, tile: 5 }], roads: [] };
  store.stock.pottery = 40;
  expect(costOf(t, design)).toMatchObject({ brick: 0, pottery: 2 });
  store.stock.brick = 1;
  expect(costOf(t, design)).toMatchObject({ brick: 1, pottery: 1 });
  store.stock.brick = 40;
  expect(costOf(t, design)).toMatchObject({ brick: 2, pottery: 0 });
  delete t.state.freePlay!.bricks;
  expect(costOf(t, design)).toMatchObject({ brick: 0, pottery: 2 });
});

test('each map can buy bricks and bronze, and nobody can trade bronze in a circle', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    const loads = (good: 'brick' | 'bronze', way: 'sell' | 'buy') =>
      partnersOf(map).map((partner) => mostLoads(t, partner, good, way));
    expect(Math.max(...loads('brick', 'buy'))).toBeGreaterThan(0);
    expect(Math.max(...loads('brick', 'sell'))).toBeGreaterThan(0);
    expect(Math.max(...loads('bronze', 'buy'))).toBe(4);
    expect(Math.max(...loads('bronze', 'sell'))).toBe(0);
    const seller = partnersOf(map).find((partner) => mostLoads(t, partner, 'bronze', 'buy'))!;
    expect(setTrade(t, seller, 'bronze', { kind: 'buy', loads: 2 })).toBe('');
  }
  expect(GOOD_DEFS.bronze.sells).toBeUndefined();
});

test('episodes, scenarios and towns from before the farmhouses know neither', () => {
  for (const { id } of SCENARIOS) {
    expect(rulesOfScenario(id).brick).toBe(false);
    expect(rulesOfScenario(id).goods).not.toContain('brick');
  }
  expect(MODES.story.goods).not.toContain('brick');
  const old = new Town(VALLEY, 'freePlay');
  delete old.state.freePlay!.fields;
  expect(old.rules.goods).not.toContain('bronze');
  expect(freePlayTools(old)).not.toContain('brickyard');
  during({ brick: false }, () => {
    const t = new Town(VALLEY, 'freePlay');
    expect(t.state.freePlay!.bricks).toBeUndefined();
    expect(t.rules.goods).toEqual(
      ALL_GOODS.filter((good) => !['brick', 'bronze', 'marble', 'beer', 'silver', ...WARES].includes(good)),
    );
  });
});

test('a save with bricks opens again, and one that cannot be true does not', () => {
  const { t } = yardTown();
  live(t, 3);
  expect(isWhole(t.state, t.map)).toBe(true);
  const lie = structuredClone(t.state);
  lie.blds.find((b) => b.kind === 'plot')!.stock.brick = 3;
  expect(isWhole(lie, t.map)).toBe(false);
  // An older town may make bricks too. Only its bills are the old ones.
  const old = structuredClone(t.state);
  delete old.freePlay!.bricks;
  expect(isWhole(old, t.map)).toBe(true);
});

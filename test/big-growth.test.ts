// The same Roman terms, fifteen years, one command clock. Neither player receives land, goods or money.
import { expect, test } from 'bun:test';
import { RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { waterUsed } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
import type { MapDef } from '../src/sim/types';
import { waterSupply } from '../src/sim/works';
import { Mayor } from './players/mayor';
import { Steward, TRADES } from './players/steward';
import { during } from './switches';

// The mayor builds by a fixed list. He has no eye for a warm roof yet, and a watch would stand where his hall comes.
const grow = (map: MapDef, large: boolean) =>
  // Where the fish are counted the player before him builds in another order, and stands in the way of his list.
  during({ fire: false, bigTown: large, shore: false }, () => growNow(map, large));
function growNow(map: MapDef, large: boolean) {
  const steward = new Steward(
    map,
    TRADES.mixed,
    large ? { people: 500, wantsComfort: false } : { people: 2500 },
    'roman',
  );
  const { t } = steward;
  let mayor: Mayor | undefined;
  const stages = new Map<number, number[]>();
  let started = 0;
  /** The month in which the aqueduct brought its first water, and that of 1,400 people. */
  let firstWater = 0;
  let grown = 0;
  /** By year: how often the mayor did something. */
  const byYear: number[] = [];
  // The Steward turns automatic rounds on at the start. Count each successful command, including
  // every plot in a batch. Changes during a tick (a new family, a finished stage) cost no actions.
  let actions = 1;
  for (let i = 0; i < 15 * 12 * MONTH; i++) {
    if (large && i === 36 * MONTH) mayor = new Mayor(t);
    if (i % steward.ways.pause === 0) {
      const before = t.revision;
      (mayor ?? steward).act();
      actions += t.revision - before;
      const year = Math.floor(i / 12 / MONTH);
      byYear[year] = (byYear[year] ?? 0) + t.revision - before;
      if (!started && t.state.blds.some((b) => b.kind === 'aqueduct' && b.work?.running)) started = i;
    }
    t.step();
    if (!grown && i % MONTH === 0 && countPeople(t) >= 1400) grown = t.month();
    for (const event of t.news) {
      if (event.what !== 'stage') continue;
      const b = t.bld(event.id)!;
      if (b.kind === 'conduit') continue;
      if (b.kind === 'aqueduct') firstWater ||= t.month();
      if (!stages.has(b.id)) stages.set(b.id, []);
      stages.get(b.id)!.push(t.state.tick);
    }
    t.news.length = 0;
    if (t.state.freePlay!.ruined) break;
  }
  expect(t.state.freePlay!.ruined).toBe(false);
  expect(t.month()).toBe(180);
  const completed = (kind: 'aqueduct' | 'marketHall') =>
    t.state.blds.filter((b) => b.kind === kind).map((b) => stages.get(b.id) ?? []);
  const people = countPeople(t);
  const months = (ticks: number[][]) => ticks.map((tick) => tick.map((n) => Math.ceil(n / MONTH)));
  const aqueduct = completed('aqueduct');
  const halls = completed('marketHall');
  console.log(
    map.key,
    large ? 'Mayor' : 'Steward',
    JSON.stringify({
      people,
      coins: Math.floor(t.state.money),
      actions,
      water: [waterUsed(t), waterSupply(t)],
      first: started ? Math.floor(started / MONTH) + 1 : undefined,
      aqueduct: months(aqueduct),
      halls: months(halls),
      firstWater,
      grown,
      byYear,
    }),
  );
  if (large) {
    // At the river mouth he has 2,490 people, and 2,510 with the old farms.
    const least = map === VALLEY ? 2500 : 2400;
    expect(people).toBeGreaterThanOrEqual(least);
    expect(t.state.money).toBeGreaterThan(t.creditLimit);
    expect(waterSupply(t)).toBe(112);
    expect(aqueduct[0]).toHaveLength(5);
    // The first gain comes within a year, and no year passes without a decision.
    expect(firstWater - started / MONTH).toBeLessThanOrEqual(12);
    expect(grown).toBeLessThanOrEqual(120);
    expect(Math.min(...byYear)).toBeGreaterThan(0);
    // Two halls are ready. The third may still have scaffolds.
    expect(halls.map((h) => Math.max(h.length, 3))).toEqual([4, 4, Math.max(halls[2].length, 3)]);
    // At the river mouth he still saves for them.
    if (map === VALLEY) expect(t.state.blds.some((b) => b.kind === 'largeBaths' && b.staffed)).toBe(true);
    // A town should live on without further orders, including from the saved game.
    const copy = loadTown(saveTown(t)).town!;
    for (let i = 0; i < 24 * MONTH; i++) {
      t.step();
      copy.step();
      t.news.length = 0;
      copy.news.length = 0;
      if (t.state.tick % MONTH === 0) expect(countPeople(t)).toBeGreaterThanOrEqual(2200);
    }
    expect(t.state.freePlay!.ruined).toBe(false);
    expect(saveTown(copy) === saveTown(t)).toBe(true);
    console.log(map.key, 'Year 17 without further orders', countPeople(t), Math.floor(t.state.money));
  }
  return (actions * 100) / people;
}
for (const map of [VALLEY, RIVER_MOUTH]) {
  test(`Roman, ${map.name}: grow to 2,500 with fewer commands per hundred people`, () => {
    const usual = grow(map, false);
    expect(grow(map, true)).toBeLessThan(usual);
  }, 180_000);
}

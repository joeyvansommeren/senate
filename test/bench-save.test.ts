import { expect, test } from 'bun:test';
import { MOST_FAMILIES } from '../src/data/families';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';

test('an old town needs no bench record. An offer, a site and a later account must agree', () => {
  const town = new Town(VALLEY, 'freePlay');
  const book = town.state.freePlay!;
  town.state.tick = 46 * MONTH;
  book.trade.year = -23;
  book.annals = [-27, -26].map((year) => ({
    year,
    people: 30,
    coins: 500,
    sold: 0,
    line: 'quietWell',
    household: { family: 0, from: 4, to: 4 },
  }));
  const offer = { family: 0, offered: 22 };
  const placed = { month: 22, id: town.state.next++, tile: 500, by: 'well' } as const;
  const read = (bench?: object) => {
    const saved = JSON.parse(saveTown(town));
    saved.state.freePlay.bench = bench;
    return loadTown(JSON.stringify(saved)).town?.state.freePlay;
  };
  expect(read()).toBeDefined();
  for (const bench of [
    offer,
    { ...offer, placed },
    { ...offer, placed, ending: 'gone' },
    { ...offer, ending: 'left' },
  ] as const)
    expect(read(bench)?.bench).toEqual(bench);
  for (const bad of [
    { family: MOST_FAMILIES },
    { family: 1 },
    { offered: 47 },
    { offered: 0 },
    { ending: 'kept' },
    { placed: null },
    { placed, ending: 'lost' },
    { placed: { ...placed, month: 23 }, ending: 'gone' },
    ...[
      { id: 0 },
      { id: town.state.next },
      { tile: -1 },
      { tile: VALLEY.size ** 2 },
      { by: 'roof' },
      { month: 21 },
      { month: 47 },
    ].map((change) => ({ placed: { ...placed, ...change } })),
  ])
    expect(read({ ...offer, ...bad }), JSON.stringify(bad)).toBeUndefined();
});

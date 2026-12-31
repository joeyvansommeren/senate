import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';

test('old towns have no districts, named ground survives a save', () => {
  const t = new Town(VALLEY);
  expect(loadTown(saveTown(t)).town!.state.freePlay!.districts).toBeUndefined();
  const districts = [
    { name: 'Alta Semita', tiles: [0, 1, 7] },
    { name: 'Oost', tiles: [8] },
  ];
  t.state.freePlay!.districts = districts;
  expect(loadTown(saveTown(t)).town!.state.freePlay!.districts).toEqual(districts);
});

test('a district needs a safe, distinct name and tiles of its own on the map', () => {
  const save = JSON.parse(saveTown(new Town(VALLEY)));
  const first = { name: 'Via Lata', tiles: [1] };
  for (const bad of [
    null,
    {},
    1,
    '',
    ...['', ' via', 'VIA  LATA', '<b>', 'a'.repeat(33)].map((name) => ({ name, tiles: [2] })),
    ...[[], [2, 2], [1], [-1], [1.5], [VALLEY.size ** 2], ['2'], null, 'x'].map((tiles) => ({
      name: 'Here',
      tiles,
    })),
  ]) {
    save.state.freePlay.districts = [first, bad];
    expect(loadTown(JSON.stringify(save)).town).toBeNull();
  }
  save.state.freePlay.districts = {};
  expect(loadTown(JSON.stringify(save)).town).toBeNull();
});

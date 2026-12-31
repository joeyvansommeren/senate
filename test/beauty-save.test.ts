import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { beautyAt } from '../src/sim/beauty';
import { pieceAt, placePiece } from '../src/sim/beautyBuildings';
import { piecesOf } from '../src/sim/beautyLayout';
import { tileAt } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';

test('version 2 without beauty keeps its old housing rules, also after another save', () => {
  const town = new Town(VALLEY, 'freePlay');
  expect(town.state.freePlay!.pleasant).toBe(true);
  const old = JSON.parse(saveTown(town));
  old.version = 2;
  delete old.state.freePlay.pleasant;
  const loaded = loadTown(JSON.stringify(old)).town!;
  expect(loaded.state.freePlay!.pleasant).toBeUndefined();
  expect(saveTown(loadTown(saveTown(loaded)).town!)).toBe(saveTown(loaded));
  expect(saveTown(loadTown(saveTown(town)).town!)).toBe(saveTown(town));
});

test('a saved town rebuilds its views, crews, borders and memorials and keeps playing the same way', () => {
  const t = new Town(VALLEY);
  const at = (x: number, y = 24) => tileAt(t, x, y);
  t.pave(Array.from({ length: 15 }, (_, i) => at(i + 3)));
  for (const x of [3, 5, 7, 9, 11, 13, 15]) Object.assign(t.place('plot', x, 25)!, { live: true, floors: 1 });
  const store = t.place('store', 10, 21)!;
  Object.assign(store, { site: 0, stock: { wood: 60, pottery: 60 } });
  t.state.freePlay!.deeds.push('barge');
  t.rebuild();
  for (const kind of ['herbs', 'pool', 'urn', 'trophy', 'arbour'] as const) {
    const index = piecesOf(t).length;
    expect(placePiece(t, kind, at(2 + index * 2, 19))).toBeTruthy();
  }
  expect(placePiece(t, 'wall', at(3, 24), at(3, 25))).toBeTruthy();
  const text = saveTown(t);
  const loaded = loadTown(text).town!;
  expect(saveTown(loaded)).toBe(text);
  expect(loaded.state.freePlay!.gardeners).toBe(3);
  const views = (town: Town) => town.state.roads.map((_, i) => beautyAt(town, i));
  expect(views(loaded)).toEqual(views(t));
  expect(pieceAt(loaded, at(3, 25), at(3, 24))?.kind).toBe('wall');
  for (const town of [loaded, t]) for (let i = 0; i < MONTH * 2; i++) town.step();
  expect(saveTown(loaded)).toBe(saveTown(t));
  expect(views(loaded)).toEqual(views(t));
});

test('bad pieces cannot enter a save through an unknown name, shared tile, invalid border, id or honour', () => {
  const t = new Town(VALLEY);
  const tile = tileAt(t, 10, 23);
  placePiece(t, 'plane', tile);
  const save = JSON.parse(saveTown(t));
  const free = save.state.freePlay;
  const [p] = free.pieces;
  for (const change of [
    { kind: 'lost' },
    { tile: -1 },
    { tile: t.map.places.family },
    { kind: 'wall', across: tile + 2 },
    { id: 1 },
    { kind: 'trophy', honour: 'barge' },
    { across: tile + 1 },
  ]) {
    free.pieces = [{ ...p, ...change }];
    expect(loadTown(JSON.stringify(save))).toEqual({ town: null, problem: 'damaged' });
  }
  free.pieces = [p, { ...p, id: save.state.next++ }];
  expect(loadTown(JSON.stringify(save)).town).toBeNull();
});

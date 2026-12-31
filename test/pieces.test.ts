// The pictures of beautiful things: every part that the view can ask for is drawn, from all sides and in all months.
import { expect, test } from 'bun:test';
import table from '../art/out/sprites.json';
import { DRAWN_PIECES, PIECES } from '../src/data/beauty';
import { conditionOf } from '../src/sim/beauty';
import { placePiece } from '../src/sim/beautyBuildings';
import { forgetGardeners } from '../src/sim/beautyCare';
import { piecesOf } from '../src/sim/beautyLayout';
import type { Town } from '../src/sim/town';
import { floorsOf, squareOn, TOO_NARROW } from '../src/view/floors';
import { partsOf, postsOf } from '../src/view/pieces';
import { potter } from './beauty-town';

const names = new Set(Object.keys(table));
/** All pictures of the pieces of this town that art/ does not have. */
function missing(t: Town) {
  const lost = new Set<string>();
  const look = (name: string) => names.has(name) || lost.add(name);
  for (let turn = 0; turn < 4; turn++)
    for (let place = 0.1; place < 12; place += 0.3)
      for (const p of piecesOf(t))
        for (const { name, frames = [] } of partsOf({ turn, ground: { place } }, t, p))
          for (const one of [name, ...frames]) look(one);
  for (const parts of postsOf(t, piecesOf(t)).values()) for (const { name } of parts) look(name);
  return [...lost];
}

/** One of each kind, with room around it, and lines, corners and crossings of those that join. */
function fill(t: Town, at: (x: number, y?: number) => number) {
  t.state.freePlay!.deeds.push('a-street');
  const singles = DRAWN_PIECES.filter((kind) => PIECES[kind].joins !== 'wall');
  singles.forEach((kind, i) => {
    placePiece(t, kind, at(4 + (i % 7) * 4, 2 + Math.floor(i / 7) * 4));
  });
  const cross = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const [dx, dy] of cross)
    for (const [i, kind] of (['hedge', 'pergola', 'herbs', 'roses', 'pool', 'paving'] as const).entries())
      placePiece(t, kind, at(4 + i * 4 + dx, 16 + dy));
}

test('every piece has its pictures, well kept', () => {
  const { t, at } = potter();
  fill(t, at);
  for (const kind of ['wall', 'paintedWall'] as const)
    for (let i = 0; i < 6; i++) {
      placePiece(t, kind, at(30 + i, kind === 'wall' ? 3 : 8), at(30 + i, kind === 'wall' ? 4 : 9));
      if (i < 3)
        placePiece(t, kind, at(32, (kind === 'wall' ? 2 : 7) + i), at(33, (kind === 'wall' ? 2 : 7) + i));
    }
  expect(piecesOf(t).length).toBeGreaterThan(50);
  expect(missing(t)).toEqual([]);
});

test('every piece has its pictures, dry and untended', () => {
  const { t, at, conduit, homes } = potter();
  fill(t, at);
  conduit.work!.done = 0;
  for (const home of homes) t.remove(at(home.x, home.y));
  // Long after the last gardener.
  forgetGardeners(t);
  t.rebuild();
  const states = new Set(piecesOf(t).map((p) => conditionOf(t, p)));
  expect([...states].sort()).toEqual(['dry', 'keeper', 'kept', 'untended']);
  expect(missing(t)).toEqual([]);
});

test('one square has one pattern, also below what stands on it', () => {
  const { t, at } = potter();
  for (let y = 4; y < 8; y++)
    for (let x = 10; x < 15; x++) placePiece(t, x === 12 && y === 6 ? 'urn' : 'paving', at(x, y));
  placePiece(t, 'urn', at(20, 6));
  const floors = floorsOf(t);
  const pattern = floors[at(10, 4)];
  expect(pattern).toBeGreaterThan(0);
  for (let y = 4; y < 8; y++) for (let x = 10; x < 15; x++) expect(floors[at(x, y)]).toBe(pattern);
  expect(floors[at(20, 6)]).toBe(0);
});

test('a path between beds is gravel, and a path alone or a square is paved', () => {
  const { t, at } = potter();
  for (let x = 10; x < 14; x++) {
    placePiece(t, 'paving', at(x, 4));
    placePiece(t, 'herbs', at(x, 5));
    placePiece(t, 'paving', at(x, 8));
  }
  expect(squareOn(t, at(11, 4))).toBe(-1);
  expect(floorsOf(t)[at(11, 4)]).toBeGreaterThan(0);
  expect(squareOn(t, at(11, 8))).toBeGreaterThanOrEqual(0);
  placePiece(t, 'paving', at(10, 3));
  placePiece(t, 'paving', at(11, 3));
  expect(squareOn(t, at(11, 4))).toBeGreaterThanOrEqual(0);
});

test('the flat pictures of squares and paths are all there', () => {
  const wanted = [0, 1, 2, 3].flatMap((k) => [
    ...[0, 1, 2].map((worn) => `square_${k}_${worn}`),
    ...['ring', 'bandcorner', 'innerbandcorner', 'gravelcorner'].map((name) => `${name}_${k}`),
  ]);
  for (let mask = 1; mask < 16; mask++) {
    wanted.push(`innerband_${mask}`, `gravelkerb_${mask}`);
    if (!TOO_NARROW.includes(mask)) wanted.push(`band_${mask}`);
  }
  expect(wanted.filter((name) => !names.has(name))).toEqual([]);
});

// A turn of the map shows all finished works from another side at once. Those sides are laid before, in quiet pictures.
import { expect, test } from 'bun:test';
import { otherSides } from '../src/view/sidesAhead';

test('a finished work asks for its other sides, the next ones first, and one that still grows asks for none', () => {
  const works = [
    { name: 'gw-greatTemple_245_0_0', isFinished: true },
    { name: 'gw-colosseum_228_0_1', isFinished: true },
    { name: 'gw-forum_12_0_0', isFinished: false },
  ];
  expect(otherSides(works, () => 1)).toEqual([
    'gw-greatTemple_245_0_1',
    'gw-colosseum_228_0_0',
    'gw-greatTemple_245_0_3',
    'gw-greatTemple_245_0_2',
  ]);
});

test('a work that is the same from all sides asks for nothing', () => {
  expect(otherSides([{ name: 'gw-greatSundial_40_0_0', isFinished: true }], () => 1)).toEqual([]);
});

test('works that are too large together leave the last sides for the turn itself', () => {
  const works = [{ name: 'gw-greatTemple_245_0_0', isFinished: true }];
  expect(otherSides(works, () => 0.5, 1)).toEqual(['gw-greatTemple_245_0_1', 'gw-greatTemple_245_0_3']);
});

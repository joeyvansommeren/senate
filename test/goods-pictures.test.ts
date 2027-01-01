// Every good that a new free town knows has its pictures: where it lies, as a heap before a door, and with everybody who
// carries it. A name that is missing here stands as a brown plate over the town.
import { expect, test } from 'bun:test';
import table from '../art/out/sprites.json';
import { BUILDINGS } from '../src/data/buildings';
import { GOOD_DEFS, isBlock, LOAD, ROOM } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { CARRIERS, porterOf } from '../src/data/porters';
import { Town } from '../src/sim/town';
import type { Bld, Good, Kind } from '../src/sim/types';
import { heapsOf } from '../src/view/pictures';
import { isOpenHall, placesOf } from '../src/view/stock';

const names = new Set(Object.keys(table));
const lostOf = (all: Iterable<string>) => [...new Set(all)].filter((name) => !names.has(name));
const SIDES = [0, 1, 2, 3];
/** The eight pictures of one step. */
const STEPS = [0, 1, 2, 3, 4, 5, 6, 7];

const town = new Town(VALLEY, 'freePlay');
const { goods } = town.rules;
/** Blocks have the colour of the rock of the land, so each of the four must be there. */
const namesOf = (good: Good) =>
  good === 'stone' ? [0, 1, 2, 3].map((rock) => `stone${rock}`) : good === 'marble' ? ['stone3'] : [good];
const STONE = 'stone';
const walks = (role: string) => STEPS.flatMap((step) => SIDES.map((side) => `P${role}_${step}_${side}`));

test('a new free town knows vegetables and stone', () => {
  expect(goods).toContain('vegetables');
  expect(goods).toContain(STONE);
});

test('each good lies in its own hall: a third, two thirds and full, in each place and from all sides', () => {
  const all: string[] = [];
  for (const good of goods)
    for (const kind of GOOD_DEFS[good].keepers.filter(isOpenHall))
      for (let units = LOAD / 2; units <= 40 * LOAD; units += LOAD / 2)
        placesOf({ kind, stock: { [good]: units } } as unknown as Bld).forEach((pile, place) => {
          if (!pile) return;
          for (const side of SIDES) {
            // From the front the three places of blocks look alike, so the picture of the middle one is moved.
            const isMoved = isBlock(good) && (side === 0 || side === 3);
            const at = isBlock(good) ? (isMoved ? 1 : place - 3) : place;
            all.push(...namesOf(good).map((name) => `${kind}_${name}_${pile.size}_${at}_${side}`));
          }
        });
  expect(all.length).toBeGreaterThan(100);
  expect(lostOf(all)).toEqual([]);
});

test('each good has its heap before a door, and in a hall where it finds no place', () => {
  const all = goods.flatMap(namesOf).flatMap((name) => [1, 2, 3].map((size) => `pile_${name}_${size}`));
  for (const kind of Object.keys(ROOM) as Kind[])
    for (const [good, room] of Object.entries(ROOM[kind] ?? {}))
      if (BUILDINGS[kind] && goods.includes(good as Good))
        for (const share of [0.1, 0.5, 1])
          for (const heap of heapsOf({ kind, stock: { [good]: room * share } } as unknown as Bld))
            all.push(...namesOf(heap.good).map((name) => `pile_${name}_${heap.size}`));
  expect(lostOf(all)).toEqual([]);
});

test('each good has its cart, and its porter if one man can carry it', () => {
  const all = walks('cart_empty');
  for (const good of goods) {
    if (isBlock(good)) {
      all.push(
        ...walks('oxcart'),
        ...namesOf(good).flatMap((name) => SIDES.map((side) => `Poxload_${name}_0_${side}`)),
      );
      continue;
    }
    all.push(...walks(`cart_${good}`));
    // Half of the load is gone, and one piece goes from hand to hand in three poses.
    all.push(...walks(`cartless_${good}`));
    for (const pose of [0, 1, 2]) for (const side of SIDES) all.push(`Ppiece_${good}_${pose}_${side}`);
    if (CARRIERS[good])
      for (let house = 1; house < 20; house++) {
        const { letter, loaded, empty } = porterOf(good, house);
        all.push(...walks(loaded), ...walks(empty));
        for (const pose of [0, 1, 2]) for (const side of SIDES) all.push(`Pgive${letter}_${pose}_${side}`);
      }
  }
  expect(lostOf(all)).toEqual([]);
});

test('the boats and the hands of a farm have their pictures, with a load and without', () => {
  const FRAMES = [0, 1, 2, 3];
  const boats = ['boat_row', 'boat_net', 'barge', 'barge_full', 'barge_low', 'barge_low_full'];
  const all = boats.flatMap((boat) => FRAMES.flatMap((f) => SIDES.map((side) => `P${boat}_${f}_${side}`)));
  all.push(...['farmer', 'sack', 'armful'].flatMap(walks));
  expect(lostOf(all)).toEqual([]);
});

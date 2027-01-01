// The heart of a town: what reaches the tables. Each test is a fault that a review found: docs/review/36.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { MONTH } from '../src/data/year';
import { onSale } from '../src/sim/market';
import { FOODS } from '../src/sim/meals';
import type { Good, Kind } from '../src/sim/types';
import { openWares } from '../src/sim/wares';
import { coast, MAIN, put, ready } from './small-coast';
import { elbow } from './towns';

/** A street with four new families, a shop and a full granary. Everybody works, and the shelf has only this food. */
function streetWith(good: Good, shop: Kind = 'food') {
  const t = coast(0);
  openWares(t, ['shellfish']);
  const homes = [8, 10, 12, 14].map((x) =>
    Object.assign(put(t, 'plot', x, 18), { live: true, floors: 2, pantry: {}, meals: [], hungry: -2 }),
  );
  // A short round: along the doors and back.
  const walk = elbow(t, 7, MAIN, 22, MAIN);
  t.addBeat([...walk, ...walk.slice(1, -1).reverse()]);
  const granary = ready(t, 'granary', 20, 20 - BUILDINGS.granary.size);
  const seller = ready(t, shop, 17, 20 - BUILDINGS[shop].size);
  ready(t, 'well', 6, 20 - BUILDINGS.well.size);
  t.state.blds.find((b) => b.kind === 'family')!.stock = {};
  for (let tick = 0; tick < 3 * MONTH; tick++) {
    granary.stock = { [good]: 200 };
    for (const b of [granary, seller]) b.staffed = true;
    t.step();
  }
  return { t, homes, seller };
}

test('a shop with one food of any kind sends its seller, and every home on the street eats', () => {
  for (const good of FOODS) {
    const { homes } = streetWith(good);
    expect([good, homes.filter((home) => home.live && home.got.food > 0).length]).toEqual([good, 4]);
  }
});

test('the fish house of a market hall sells what people gather on the shore', () => {
  const t = coast(0);
  const hall = put(t, 'marketHall', 17, 20 - BUILDINGS.marketHall.size);
  hall.work!.done = 2;
  expect(onSale(hall, 'shellfish')).toBe(false);
  hall.work!.done = 3;
  for (const good of FOODS) expect([good, onSale(hall, good)]).toEqual([good, true]);
});

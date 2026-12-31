import { expect, test } from 'bun:test';
import { FOOD_ROAD } from '../src/data/text/foodRoad';
import { foodRoad } from '../src/sim/foodRoad';
import { doorsOf } from '../src/sim/ground';
import { varied } from './players/starts';
import { familyOf, put, settlers, valley } from './small-valley';

test('the food cart starts at zero and the last three tiles lie beyond its reach', () => {
  for (const [y, extra] of [
    [10, 3],
    [13, 0],
  ]) {
    const town = varied(valley('freePlay'), y);
    settlers(town, 1);
    const shop = put(town, 'food', 39, y);
    shop.site = 0;
    town.rebuild();
    const before = JSON.stringify(town.state);
    const trip = foodRoad(town, shop)!;
    expect(trip.stop).toBe(40);
    expect(trip.way.length).toBe(41 + extra);
    expect(trip.short).toBe(extra);
    expect(trip.tiles).toBe(40 + extra);
    expect(doorsOf(town, familyOf(town))).toContain(trip.way.at(-1)!);
    expect(JSON.stringify(town.state)).toBe(before);
    familyOf(town).stock.grain = 0;
    expect(foodRoad(town, shop)).toBeUndefined();
  }
});

test('the cart pin names the shortfall, or the trip when it fits', () => {
  expect(FOOD_ROAD('family', 43, 3)).toEqual({
    source: 'Food is 43 tiles away',
    distance: '43 tiles',
    limit: '3 too far',
  });
  expect(FOOD_ROAD('granary', 1, 0).distance).toBe('1 tile');
  expect(FOOD_ROAD('family', 40, 0).limit).toBeUndefined();
});

// A street that the player pulls over water: what the card offers, what a click builds, and what the guide says.
import { expect, test } from 'bun:test';
import { STREET_COST } from '../src/data/rules';
import { TERRAIN } from '../src/data/terrain';
import { CROSSING_CARD, CROSSING_LESSON, CROSSING_WORDS, RIVER_TASK } from '../src/data/text';
import { placePiece } from '../src/sim/beautyBuildings';
import { proposeAvenue, uptoWater } from '../src/sim/beautyPlans';
import { bankToward, hasFarBank, narrowNear, waterOn } from '../src/sim/crossingDrag';
import { buildCrossing, crossingOffers, mendCrossing } from '../src/sim/crossings';
import { xyOf } from '../src/sim/ground';
import { streetTo } from '../src/sim/story/advice';
import { ready, river } from './crossing-town';

const line = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);

test('a drag from bank to bank is a crossing with street on both sides', () => {
  const { t, from, to } = river(5);
  const tiles = line(from - 2, 11);
  expect(waterOn(t, tiles)).toEqual({
    from,
    step: 1,
    over: { from, to, street: [from - 2, from - 1, to + 1, to + 2] },
  });
  // Not yet on the other bank, no water at all, and a line that begins in the water.
  expect(waterOn(t, tiles.slice(0, 5))).toEqual({ from, step: 1 });
  expect(waterOn(t, tiles.slice(0, 3))).toBeUndefined();
  expect(waterOn(t, tiles.slice(4))).toBeUndefined();
  // It turns in the middle of the river.
  expect(waterOn(t, [from, from + 1, from + 1 + t.map.size])?.over).toBeUndefined();
  expect(hasFarBank(t, from, 1)).toBe(true);
  const wide = river(24);
  expect(hasFarBank(wide.t, wide.from, 1)).toBe(false);
});

test('the crossing and its street are one thing to pay and one thing to take back', () => {
  const { t, from, to } = river(5);
  const street = [from - 2, from - 1, to + 1, to + 2];
  const before = { money: t.state.money, roads: [...t.state.roads] };
  const offer = crossingOffers(t, from, to, street).find(({ kind }) => kind === 'ferry')!;
  // The first two are street already, and the ends come with the crossing.
  expect(offer.total).toBe(offer.cost + 2 * STREET_COST);
  expect(buildCrossing(t, from, to, 'ferry', street)).not.toBeNull();
  expect(t.state.money).toBe(before.money - offer.total);
  expect([to, to + 1, to + 2].map((tile) => t.state.roads[tile])).toEqual([1, 1, 1]);
  t.undo();
  expect(t.state.money).toBe(before.money);
  expect(t.state.roads).toEqual(before.roads);
  expect(t.state.freePlay).not.toHaveProperty('crossings');
});

test('the street of the same drag may be what joins the site to the wood', () => {
  const { t, from, to } = river(5);
  for (const tile of [from - 1, from]) t.state.roads[tile] = 0;
  t.rebuild(true);
  const why = (street: number[]) => crossingOffers(t, from, to, street)[0].why;
  expect(why([])).toBe(CROSSING_WORDS.noWay);
  expect(why([from - 1])).toBe('');
  expect(buildCrossing(t, from, to, 'timberLow', [from - 1])).not.toBeNull();
  for (const b of t.listOf('store', ['store'])) b.stock = {};
  t.undo();
  for (const b of t.listOf('store', ['store'])) b.stock = {};
  expect(why([from - 1])).toBe(CROSSING_WORDS.noWood);
});

test('mending asks for coins and wood, and the bay stands again', () => {
  const { t, c, store } = ready('timberHigh');
  c.damagedBay = 1;
  t.rebuild(true);
  const { wood } = store.stock;
  store.stock.wood = 0;
  expect(mendCrossing(t, c)).toBe(CROSSING_WORDS.noWood);
  store.stock.wood = wood;
  expect(mendCrossing(t, c)).toBe('');
  while (c.ticksLeft) t.step();
  expect(c.damagedBay).toBeUndefined();
});

test('when only water lies between, the guide says so and points at the bank', () => {
  const { t, to, store } = river(4);
  t.pave([to + 2, to + 3]);
  const [x, y] = xyOf(t, to + 2);
  const far = t.place('store', x, y + 1)!;
  // With a street before its door, and without one.
  for (let i = 0; i < 2; i++) {
    const look = streetTo(t, far);
    expect(look.task).toBe(RIVER_TASK);
    expect(look.place! % t.map.size).toBe(10);
    for (const tile of [to + 2, to + 3]) t.state.roads[tile] = 0;
    t.rebuild(true);
  }
  // A gap on the same bank is an ordinary gap, and over a sea nobody asks for a bridge.
  t.state.roads[t.map.start[3]] = 0;
  t.rebuild(true);
  expect(streetTo(t, store).task).not.toBe(RIVER_TASK);
  const wide = river(24);
  expect(bankToward(wide.t, [wide.to])).toBeUndefined();
});

test('a river that is too wide points at a narrower place on the same bank', () => {
  const { t, from, at } = river(24);
  expect(narrowNear(t, from, 1)).toBeUndefined();
  // Five rows further the other bank comes near.
  for (let x = 16; x < 35; x++) t.map.terrain[at(x, 21)] = TERRAIN.grass;
  expect(narrowNear(t, from, 1)).toEqual(line(at(10, 21), 7));
});

test('an avenue ends at the water, and goes on over a bridge that is there', () => {
  const { t, from, to, store } = river(5);
  store.stock.pottery = 200;
  t.pave([to, to + 1]);
  const whole = line(from - 6, 20);
  const cut = proposeAvenue(t, whole[0], whole.at(-1)!);
  expect(cut.problem).toBe('');
  expect(uptoWater(t, whole)).toEqual(line(from - 6, 7));
  expect(cut.pieces.every(({ tile }) => tile % t.map.size <= 10)).toBe(true);
  expect(cut.pieces.length).toBeGreaterThan(0);
  const c = buildCrossing(t, from, to, 'timberLow')!;
  for (const ticksLeft of [c.ticksLeft, 0]) {
    c.ticksLeft = ticksLeft;
    t.rebuild(true);
    const over = proposeAvenue(t, whole[0], whole.at(-1)!);
    expect(over.problem).toBe('');
    // Nothing stands on the deck or on its ramps, and the way over it is no new street.
    const own = line(from, to - from + 1);
    expect(over.roads.some((tile) => own.includes(tile))).toBe(false);
    expect(over.pieces.some(({ tile }) => own.includes(tile))).toBe(false);
    expect(over.pieces.some(({ tile }) => tile % t.map.size > 16)).toBe(true);
  }
});

test('no garden wall goes across a ramp, whichever comes first', () => {
  const { t, from, to, store } = river(5);
  store.stock.pottery = 200;
  // The high bridge has a ramp of two tiles on each side.
  expect(placePiece(t, 'wall', to + 1, to)).not.toBeNull();
  const why = (kind: string) => crossingOffers(t, from, to).find((one) => one.kind === kind)!.why;
  expect(why('timberHigh')).toBe(CROSSING_WORDS.ramp(2));
  // The ramp of the low one ends before it.
  expect(why('timberLow')).toBe('');
  t.undo();
  expect(buildCrossing(t, from, to, 'timberHigh')).not.toBeNull();
  expect(placePiece(t, 'wall', to + 1, to)).toBeNull();
  // Beside the ramp it may stand.
  expect(placePiece(t, 'wall', to, to + t.map.size)).not.toBeNull();
});

test('the card knows which street the ramp closes', () => {
  const { t, from, to, at } = river(5);
  const side = from - t.map.size;
  t.pave([side]);
  const closes = () => crossingOffers(t, from, to).find(({ kind }) => kind === 'timberHigh')!;
  expect(closes().closes).toEqual([]);
  // Three levels higher on the other side: here the ramp begins two levels over the street beside it.
  for (let y = 0; y < 40; y++) for (let x = 16; x < 40; x++) t.map.height[at(x, y)] = 3;
  expect(closes().closes).toContain(side);
  expect(closes().warnings).toContain(CROSSING_WORDS.cuts);
});

test('the words are short', () => {
  expect(CROSSING_LESSON.split(' ').length).toBeLessThanOrEqual(25);
  expect(CROSSING_WORDS.old.split(' ').length).toBeLessThanOrEqual(25);
  for (const words of Object.values(CROSSING_CARD.passes)) expect(words.split(' ').length).toBeLessThan(4);
});

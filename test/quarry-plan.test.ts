import { expect, test } from 'bun:test';
import { TIMBER_LASTS, TIMBER_WARNS } from '../src/data/crossings';
import { GOOD_DEFS, LOAD, ROOM } from '../src/data/goods';
import { FREE_MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { BANKS } from '../src/data/stone';
import { QUARRY_CARD, STONE } from '../src/data/text/stone';
import { partnersOf, STONE_TRADE } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { admitsCarts } from '../src/sim/crossingLine';
import { deckOf, isWorn, mendCrossing, monthsOfDeck } from '../src/sim/crossingSites';
import { isFreeNoticeTrue } from '../src/sim/freePlay';
import { xyOf } from '../src/sim/ground';
import { moreStone, quarryWait } from '../src/sim/quarry';
import {
  bestFaces,
  buildQuarry,
  facesAround,
  facesNow,
  hasRock,
  knowsStone,
  proposeQuarry,
  yardNear,
} from '../src/sim/quarryPlan';
import { saveTown } from '../src/sim/save';
import { spotFor } from '../src/sim/spots';
import { countJobs, countWorkers } from '../src/sim/staff';
import { roomFor } from '../src/sim/stores';
import { freePlayTools } from '../src/sim/story/tools';
import { Town } from '../src/sim/town';
import { isWhole } from '../src/sim/whole';
import { ready, run } from './crossing-town';
import { playWith } from './switches';

playWith({ stone: true, pit: false });

const rich = (map = VALLEY) => {
  const t = new Town(map, 'freePlay');
  t.state.money = 5000;
  return t;
};
const firstPlan = (t: Town) => {
  const yard = yardNear(t, facesNow(t)[0])!;
  return proposeQuarry(t, yard.x, yard.y)!;
};

test('looking costs nothing, and the quarry comes with the street that it needs, as one step', () => {
  for (const map of [VALLEY, RIVER_MOUTH]) {
    const t = rich(map);
    const before = saveTown(t);
    const plan = firstPlan(t);
    expect(saveTown(t)).toBe(before);
    expect(plan.problem).toBe('');
    expect(plan.street.length).toBeGreaterThan(5);
    expect(knowsStone(t)).toBe(false);
    const b = buildQuarry(t, plan)!;
    expect(b.kind).toBe('quarry');
    expect(5000 - t.state.money).toBe(plan.coins);
    expect(proposeQuarry(t, plan.x, plan.y)!.problem).not.toBe('');
    expect(knowsStone(t)).toBe(true);
    t.undo();
    expect(t.state.money).toBe(5000);
    expect(t.state.roads.some((road, tile) => road && plan.street.includes(tile))).toBe(false);
    expect(t.state.blds.some(({ kind }) => kind === 'quarry')).toBe(false);
  }
});

test('the plan counts the hands that no other job wants', () => {
  const t = rich();
  expect(firstPlan(t).freeHands).toBe(0);
  const plot = spotFor(t, 'plot', t.map.gate)!;
  const [x, y] = xyOf(t, plot.tile);
  Object.assign(t.place('plot', x, y)!, { site: 0, live: true, floors: 3 });
  t.rebuild();
  expect(firstPlan(t).freeHands).toBe(Math.max(0, countWorkers(t) - countJobs(t)));
});

test('too few coins build nothing, also not the street', () => {
  const t = rich();
  const plan = firstPlan(t);
  t.state.money = t.creditLimit + plan.coins - 3;
  const now = firstPlan(t);
  expect(now.short).toBe(3);
  const roads = [...t.state.roads];
  expect(buildQuarry(t, now)).toBeNull();
  expect([...t.state.roads]).toEqual(roads);
});

test('a bare face has no ring, and a yard goes to the side without homes', () => {
  const t = rich();
  const faces = facesNow(t);
  expect(faces.length).toBeGreaterThan(10);
  t.state.freePlay!.cut = { [faces[0]]: BANKS.tufa.loads };
  expect(facesNow(t)).toEqual(faces.slice(1));
  // Far from each rock there is nothing to hold.
  expect(yardNear(t, t.map.gate)).toBeUndefined();
});

test('ten rings at most, near a street, and the others when the pointer is near', () => {
  const lake = new Town(FREE_MAPS.find(({ key }) => key === 'comum')!, 'freePlay');
  const all = facesNow(lake);
  expect(all.length).toBeGreaterThan(50);
  const best = bestFaces(lake);
  expect(best).toHaveLength(10);
  expect(best.every((face) => all.includes(face))).toBe(true);
  const far = all.find((face) => !best.includes(face))!;
  expect(facesAround(lake, far)).toContain(far);
  expect(bestFaces(rich(RIVER_MOUTH))).toEqual(facesNow(rich(RIVER_MOUTH)));
});

test('a quarry that waits for room says why, and a higher order sends its blocks away', () => {
  const t = rich();
  const plan = firstPlan(t);
  const b = buildQuarry(t, plan)!;
  Object.assign(b, { site: 0, staffed: true });
  b.stock.stone = ROOM.quarry!.stone!;
  t.rebuild();
  expect(quarryWait(t, b).text).toBe(STONE.none);
  expect(moreStone(t, b)).toBeUndefined();
  const store = spotFor(t, 'store', t.map.gate)!;
  const [x, y] = xyOf(t, store.tile);
  const keeper = t.place('store', x, y)!;
  Object.assign(keeper, { site: 0, staffed: true });
  keeper.stock.stone = GOOD_DEFS.stone.share * LOAD;
  t.rebuild();
  keeper.staffed = true;
  expect(quarryWait(t, b).text).toBe(STONE.store);
  const more = moreStone(t, b)!;
  expect([more.store.id, more.order.loads]).toEqual([keeper.id, GOOD_DEFS.stone.share + 4]);
  t.setOrder(keeper.id, 'stone', more.order);
  expect(roomFor(t, keeper, 'stone')).toBe(4 * LOAD);
  // A store full of other things gives no room, whatever its order says.
  keeper.stock.clay = t.rules.sharedRoom.store! - keeper.stock.stone;
  expect(moreStone(t, b)).toBeUndefined();
  expect(quarryWait(t, b).text).toBe(STONE.full);
});

test('the reasons of a quarry end without a full stop, because the panel sets it', () => {
  for (const words of [STONE.cart, STONE.store, STONE.full, STONE.none, STONE.empty, STONE.block])
    expect(words.at(-1)).not.toBe('.');
});

test('on each map with rock somebody buys stone', () => {
  for (const map of FREE_MAPS.filter((one) => hasRock(new Town(one, 'freePlay'))))
    expect(partnersOf(map).filter((one) => STONE_TRADE.partners.includes(one))).toHaveLength(1);
});

test('a tool only for a free town on land with rock', () => {
  for (const map of FREE_MAPS) {
    const t = new Town(map, 'freePlay');
    expect(freePlayTools(t).includes('quarry')).toBe(hasRock(t));
  }
  const flat = ready('timberLow').t;
  expect(hasRock(flat)).toBe(false);
  expect(freePlayTools(flat)).not.toContain('quarry');
});

test('the card names one bad thing, and counts one home as one home', () => {
  expect(QUARRY_CARD.hurts(1, 0)).toBe('Dust for 1 home');
  expect(QUARRY_CARD.hurts(0, 1)).toBe('Carts past 1 home that is quiet now');
  expect(QUARRY_CARD.hurts(2, 3)).toBe('Dust for 2 homes, and carts past 3 homes that are quiet now');
});

/** A timber bridge in the last month before the warning. */
function oldBridge() {
  const { t, c, store, home } = ready('timberLow');
  t.state.tick = TIMBER_LASTS * MONTH;
  t.state.money = 3000;
  c.since = t.month() - (TIMBER_LASTS - TIMBER_WARNS) + 1;
  const said = () =>
    [...t.state.freePlay!.queue, ...t.state.freePlay!.wall].filter((n) => n.key.startsWith('deck-'));
  return { t, c, store, home, said };
}

test('a year before a deck gives way he says it once, and mending in time keeps the carts going', () => {
  const { t, c, store, said } = oldBridge();
  expect(isWorn(t, c)).toBe(false);
  expect(mendCrossing(t, c)).not.toBe('');
  run(t, 2 * MONTH);
  expect(said()).toHaveLength(1);
  const [notice] = said();
  expect(deckOf(t, notice.key)).toBe(c);
  expect(isFreeNoticeTrue(t, notice)).toBe(true);
  const left = monthsOfDeck(t, c)!;
  const { money } = t.state;
  const wood = store.stock.wood!;
  expect(mendCrossing(t, c)).toBe('');
  expect([c.ticksLeft, c.damagedBay, admitsCarts(c)]).toEqual([0, undefined, true]);
  expect(monthsOfDeck(t, c)).toBe(TIMBER_LASTS);
  expect(t.state.money).toBeLessThan(money);
  expect(store.stock.wood).toBeLessThan(wood);
  expect(isFreeNoticeTrue(t, notice)).toBe(false);
  expect(isWhole(t.state, t.map)).toBe(true);
  t.undo();
  expect([monthsOfDeck(t, c), store.stock.wood, t.state.money]).toEqual([left, wood, money]);
});

test('who does nothing has the whole year, and then the deck gives way', () => {
  const { t, c, home, said } = oldBridge();
  run(t, TIMBER_WARNS * MONTH);
  expect([c.damagedBay, monthsOfDeck(t, c)]).toEqual([undefined, 1]);
  run(t, MONTH);
  expect(c.damagedBay).toBeDefined();
  expect(said()).toHaveLength(1);
  // Nobody fed this small town for a year, so its store has no keeper left.
  Object.assign(home, { live: true, floors: 6 });
  t.rebuild();
  expect(mendCrossing(t, c)).toBe('');
  expect(c.ticksLeft).toBeGreaterThan(0);
});

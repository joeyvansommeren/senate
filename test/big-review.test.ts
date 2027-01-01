// Each of these failed in the first version of the bigger town, or shows the lasting effect of a question.
import { expect, test } from 'bun:test';
import { BEDS, FUEL, MARKET_DAY, MARKET_HALL } from '../src/data/bigTown';
import { canBurn } from '../src/data/fire';
import { LOAD } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { LEFT } from '../src/data/text';
import { MONTH } from '../src/data/year';
import { freeSprings, springsOf } from '../src/sim/aqueduct';
import { isCold } from '../src/sim/baths';
import { placePiece } from '../src/sim/beautyBuildings';
import { frameBlock } from '../src/sim/blockFrame';
import { blockReach } from '../src/sim/blockReach';
import { proposeBlock } from '../src/sim/blocks';
import { councilPlace } from '../src/sim/council';
import { COUNCIL_WORKS } from '../src/sim/councilWorks';
import { crossingOffers } from '../src/sim/crossings';
import { fireDetails } from '../src/sim/fire';
import { flow } from '../src/sim/goods';
import { canPave, dryPlaces, placeProblem, tileAt, waterUsed } from '../src/sim/ground';
import { whyLeft } from '../src/sim/leaving';
import { markets } from '../src/sim/marketDay';
import { loadTown, saveTown } from '../src/sim/save';
import { jobsOf, shareWorkers } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import { loadsWith, mostExports, saleLimit, tradeRows } from '../src/sim/trade';
import type { Bld, Kind, MapDef } from '../src/sim/types';
import { stagesOf, stepWorks, waterSupply } from '../src/sim/works';
import { inOldMoney, playWith } from './switches';
import { elbow } from './towns';

// It counts coins to the last one, at prices and taxes that stand still.

playWith({ bigTown: true });

/** The main street along row 24, a ready old channel, a store and ten homes. */
function town(map: MapDef = VALLEY) {
  const t = new Town(map, 'freePlay');
  t.state.money = 20000;
  t.pave(elbow(t, 2, 24, 44, 24));
  t.bld(2)!.work!.done = 3;
  const homes = [18, 20, 22, 24, 26, 28, 30, 32, 34, 36].map((x) => put(t, 'plot', x, 22));
  for (const h of homes) Object.assign(h, { live: true, q: 1, floors: 2, hungry: -1000 });
  const store = put(t, 'store', 9, 25);
  t.rebuild();
  return { t, homes, store };
}
function put(t: Town, kind: Kind, x: number, y: number, spring?: number): Bld {
  const b = t.place(kind, x, y, spring);
  if (!b) throw new Error(`${kind} ${x} ${y}: ${placeProblem(t, kind, x, y, spring)}`);
  b.site = 0;
  t.rebuild();
  return b;
}
function ticks(t: Town, count: number) {
  for (let i = 0; i < count; i++) t.step();
}
/** Ends the running stage at once. */
function finish(t: Town, b: Bld) {
  const stage = stagesOf(t, b)[b.work!.done];
  b.work!.got = { ...stage.goods };
  b.work!.ticksLeft = 1;
  shareWorkers(t);
  stepWorks(t, 0);
}
const start = (t: Town, b: Bld, answer?: string) => {
  const { asks } = stagesOf(t, b)[b.work!.done];
  expect(t.startStage(b.id, undefined, asks && (answer ?? asks[0]))).toBe('');
};
function ready(t: Town, b: Bld, stages: number, answer?: string) {
  while (b.work!.done < stages) {
    start(t, b, answer);
    finish(t, b);
  }
  t.rebuild();
}

test('undo of a stage that is finished takes nothing back, and goes to the step before it', () => {
  const { t } = town();
  const b = put(t, 'aqueduct', 13, 25);
  start(t, b);
  finish(t, b);
  const [money, water] = [t.state.money, waterSupply(t)];
  expect(t.undo()).toBe(true);
  // The step before the stage was the aqueduct itself.
  expect(t.bld(b.id)).toBeUndefined();
  expect(t.state.money).toBe(money);
  expect(water).toBeGreaterThan(waterSupply(t));
});

test('undo of a running stage brings back its coins, what was built in and what is on the way', () => {
  const { t, store } = town();
  const b = put(t, 'aqueduct', 13, 25);
  const { goods } = stagesOf(t, b)[0];
  t.pause(1, true);
  store.stock = { wood: goods.wood! + 5, pottery: 1 };
  const money = t.state.money;
  start(t, b);
  for (let i = 0; i < 400 && !b.work!.got.wood; i++) t.step();
  expect(b.work!.got.wood).toBeGreaterThan(0);
  const spent = flow(t, 'wood').used;
  expect(t.undo()).toBe(true);
  expect(b.work).toEqual({ done: 0, running: false, ticksLeft: 0, got: {} });
  expect(store.stock.wood).toBe(goods.wood! + 5);
  expect(store.stock.pottery).toBe(1);
  expect(flow(t, 'wood').used).toBeLessThan(spent);
  // The taxes of some days came in.
  expect(t.state.money).toBeGreaterThanOrEqual(money);
  expect(t.state.walkers.some((w) => w.bld === b.id)).toBe(false);
});

test('too few hands for the next stage never close the shop of a hall', () => {
  const { t, homes } = town();
  const hall = put(t, 'marketHall', 19, 25);
  ready(t, hall, 1);
  for (const h of homes) h.floors = 0;
  // Five workers in all: enough for the sellers, too few for the builders.
  homes[0].floors = 1;
  homes[1].floors = 1;
  for (const b of t.state.blds) if (b !== hall && b.kind !== 'plot') b.paused = true;
  start(t, hall);
  hall.work!.got = { ...MARKET_HALL[1].goods };
  shareWorkers(t);
  expect(hall.staffed).toBe(true);
  expect(hall.work!.crew).toBeUndefined();
  const left = hall.work!.ticksLeft;
  stepWorks(t, 0);
  expect(hall.work!.ticksLeft).toBe(left);
  for (const h of homes) h.floors = 3;
  shareWorkers(t);
  expect(hall.work!.crew).toBe(true);
  expect(jobsOf(t, hall)).toBe(3);
  expect(loadTown(saveTown(t)).town!.state).toEqual(t.state);
});

test('baths with wood are never cold, not even for one tick, and open at once when the first wood comes', () => {
  const { t, homes } = town();
  const b = put(t, 'largeBaths', 14, 25);
  ticks(t, 50);
  expect(isCold(t, b)).toBe(true);
  expect(homes.some((h) => h.at.baths)).toBe(false);
  b.stock.wood = FUEL.largeBaths * 5;
  t.step();
  expect(homes.some((h) => h.at.baths === b.id)).toBe(true);
  for (let i = 0; i < 1.2 * MONTH; i++) {
    t.step();
    if (isCold(t, b)) throw new Error(`Cold at tick ${t.state.tick}`);
  }
});

test('a town from before the fuel keeps its warm baths', () => {
  const { t } = town();
  const b = put(t, 'baths', 14, 25);
  const old = JSON.parse(saveTown(t));
  delete old.state.freePlay.fuel;
  const loaded = loadTown(JSON.stringify(old)).town!;
  expect(isCold(t, b)).toBe(true);
  expect(isCold(loaded, loaded.bld(b.id)!)).toBe(false);
  ticks(loaded, 100);
  expect(loaded.bld(b.id)!.stock.wood).toBeUndefined();
});

test('gardens, bridges and buildings never stand below the arches, and the line goes around them', () => {
  const { t } = town();
  const piece = tileAt(t, 24, 14);
  expect(placePiece(t, 'herbs', piece)).not.toBeNull();
  t.pave([tileAt(t, 33, 41)]);
  const b = put(t, 'aqueduct', 31, 40, springsOf(VALLEY)[0].tile);
  expect(b.line).not.toContain(piece);
  const free = b.line!.find((tile) => !t.state.roads[tile] && VALLEY.terrain[tile] === TERRAIN.grass)!;
  expect(placePiece(t, 'herbs', free)).toBeNull();
  expect(placeProblem(t, 'plot', free % 64, Math.floor(free / 64))).toBe('arches');
  // It passes the river on arches. No bridge begins or runs there.
  const wet = b.line!.filter((tile) => VALLEY.terrain[tile] === TERRAIN.water);
  expect(wet.length).toBeGreaterThan(0);
  const [first, last] = [wet[0] - 64, wet.at(-1)! + 64];
  expect(crossingOffers(t, first, last).every((offer) => offer.why)).toBe(true);
});

test('a street crosses the arches at a right angle, and never follows them', () => {
  const { t } = town();
  const b = put(t, 'aqueduct', 13, 25, springsOf(VALLEY)[1].tile);
  const line = b.line!;
  const i = line.findIndex(
    (_, k) =>
      k > 2 &&
      [-2, -1, 0, 1].every(
        (n) =>
          line[k + n + 1] - line[k + n] === line[1] - line[0] &&
          !t.state.roads[line[k + n]] &&
          canPave(t, line[k + n]),
      ),
  );
  expect(t.pave(line.slice(i - 2, i + 3))).toBe(false);
  expect(t.pave([line[i]])).toBe(true);
  expect(t.pave([line[i + 1]])).toBe(false);
  expect(t.pave([line[i - 1]])).toBe(false);
  const corner = line.findIndex((tile, k) => k && line[k + 1] && line[k + 1] - tile !== tile - line[k - 1]);
  expect(t.pave([line[corner]])).toBe(false);
  expect(t.pave([line[0]])).toBe(false);
});

test('a saved line stays whole when a shorter way opens later', () => {
  const { t } = town();
  const first = put(t, 'aqueduct', 24, 25);
  const short = first.line!;
  t.remove(tileAt(t, 24, 25));
  const tile = short.slice(2, -2).find((one) => placePiece(t, 'herbs', one))!;
  expect(tile).toBeDefined();
  const b = put(t, 'aqueduct', 24, 25);
  expect(b.line).not.toEqual(short);
  t.remove(tile);
  expect(loadTown(saveTown(t)).town?.state).toEqual(t.state);
});

test('each spring fills one aqueduct, the lower one gives less and reaches only low land', () => {
  const { t } = town();
  const [near, far] = springsOf(VALLEY);
  expect(far.water).toBeGreaterThan(near.water);
  expect(VALLEY.height[far.tile]).toBeGreaterThan(VALLEY.height[near.tile]);
  put(t, 'aqueduct', 13, 25);
  expect(freeSprings(t)).toEqual([far]);
  expect(placeProblem(t, 'aqueduct', 30, 25, near.tile)).toBe('noChannel');
  put(t, 'aqueduct', 30, 25);
  expect(placeProblem(t, 'aqueduct', 4, 25)).toBe('noChannel');
});

test('the old tower must run before anybody builds an aqueduct', () => {
  const { t } = town();
  t.bld(2)!.work!.done = 1;
  expect(placeProblem(t, 'aqueduct', 13, 25)).toBe('oldTower');
});

test('great works never burn, large baths heat the roof next door, and a dry fountain puts nothing out', () => {
  expect(canBurn('aqueduct')).toBe(false);
  expect(canBurn('marketHall')).toBe(false);
  const { t } = town();
  t.state.tick = 28 * MONTH;
  t.state.freePlay!.trade.year += 2;
  const baths = put(t, 'largeBaths', 14, 25);
  const shop = put(t, 'food', 19, 25);
  baths.staffed = true;
  baths.heatedUntil = t.state.tick + MONTH;
  const warm = fireDetails(t, shop).rise;
  baths.heatedUntil = 0;
  expect(fireDetails(t, shop).rise).toBeLessThan(warm);
  const fountain = put(t, 'fountain', 21, 25);
  const wet = fireDetails(t, shop).reason;
  t.bld(2)!.work!.done = 0;
  t.rebuild();
  expect(dryPlaces(t).has(fountain.id)).toBe(true);
  expect(fireDetails(t, shop).reason).not.toBe(wet);
});

test('the sign writer knows that a hall is a shop', () => {
  const { t, homes } = town();
  const beat = t.addBeat([18, 19, 20, 21, 22, 21, 20, 19].map((x) => tileAt(t, x, 24)))!;
  const hall = put(t, 'marketHall', 19, 25);
  ready(t, hall, 1);
  put(t, 'granary', 25, 25).stock.grain = 200;
  expect(hall.beats).toEqual([beat.id]);
  expect(whyLeft(t, homes[0])).not.toBe(LEFT.noHawker);
});

test('who drinks first: a quarter less for fountains, half for baths, or nothing for gardens', () => {
  const used = (answer: string) => {
    const { t } = town();
    put(t, 'fountain', 16, 25);
    put(t, 'baths', 18, 25);
    const pool = tileAt(t, 18, 29);
    const b = put(t, 'aqueduct', 13, 25);
    expect(placePiece(t, 'pool', pool)).not.toBeNull();
    t.state.freePlay!.gardeners = 20;
    ready(t, b, 3);
    const before = waterUsed(t);
    ready(t, b, 4, answer);
    return before - waterUsed(t);
  };
  expect(used('streets')).toBe(1);
  expect(used('baths')).toBe(6);
  expect(used('gardens')).toBe(1);
});

test(
  'beds bring more merchants to the shelves, weights bring farmers in winter, and neither stacks up by a second bed',
  inOldMoney(() => {
    const hallsWith = (...answers: string[]) => {
      const { t, homes } = town();
      for (const h of homes) h.floors = 3;
      for (const [i, answer] of answers.entries()) ready(t, put(t, 'marketHall', 14 + 6 * i, 25), 4, answer);
      t.setTrade('pisae', 'grain', { kind: 'buy', loads: 20 });
      shareWorkers(t);
      const most = (good: string) =>
        tradeRows(t).find((row) => row.partner === 'pisae' && row.good === good)!.most;
      return {
        exports: mostExports(t),
        pottery: most('pottery'),
        autumn: markets(t, 10).length,
        winter: markets(t, 2).length,
        spring: markets(t, 5).length,
      };
    };
    const [beds, weights, both] = [hallsWith('beds'), hallsWith('weights'), hallsWith('beds', 'beds')];
    expect(beds.pottery - weights.pottery).toBe(BEDS.loads * LOAD);
    expect(beds.exports - weights.exports).toBe(4 * BEDS.loads);
    expect(both.pottery).toBe(beds.pottery);
    expect([beds.autumn, beds.winter, beds.spring]).toEqual([1, 0, 0]);
    expect([weights.autumn, weights.winter, weights.spring]).toEqual([1, 1, 0]);
    expect(MARKET_DAY.stage).toBe(2);
  }),
);

test('undo of the second channel keeps who drinks first, and the town can be saved', () => {
  const { t } = town();
  const b = put(t, 'aqueduct', 13, 25);
  ready(t, b, 4, 'streets');
  start(t, b);
  expect(t.undo()).toBe(true);
  expect([b.work!.done, b.work!.answer]).toEqual([4, 'streets']);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  // A save from before this repair lacks the answer. It opens again, and the streets drink first.
  delete b.work!.answer;
  expect(loadTown(saveTown(t)).town?.bld(b.id)?.work?.answer).toBe('streets');
});

test('a shop with supplies but no occupied door is no answer to the council', () => {
  const { t, homes } = town();
  const ask = { work: 'food', place: tileAt(t, 10, 24) } as const;
  const shop = put(t, 'food', 19, 25);
  put(t, 'granary', 25, 25).stock.grain = 200;
  t.setAuto(false);
  t.state.beats = [];
  t.rebuild();
  const food = COUNCIL_WORKS.food;
  expect(shop.staffed).toBe(true);
  expect(shop.src).toBeDefined();
  expect(food.own(t, ask, shop.id)).toEqual([]);
  expect(food.isDone(t, ask, [shop.id])).toBe(false);
  t.addBeat([18, 19, 20, 21, 22, 21, 20, 19].map((x) => tileAt(t, x, 24)));
  expect(food.own(t, ask, shop.id)).toEqual([shop.id]);
  expect(councilPlace(t, [shop.id])).toBe(tileAt(t, 19, 25));
  // Doors alone are no answer either: the council waits until the first cart has filled the shelf.
  expect(food.isDone(t, ask, [shop.id])).toBe(false);
  shop.stock.grain = 20;
  expect(food.isDone(t, ask, [shop.id])).toBe(true);
  for (const h of homes) h.live = false;
  expect(food.isDone(t, ask, [shop.id])).toBe(false);
});
test('neither a Watch post nor a hall earns thanks on an empty round', () => {
  for (const work of ['watch', 'marketHall'] as const) {
    const { t, homes } = town();
    t.setAuto(false);
    const b = put(t, work, 18, 25);
    if (b.work) ready(t, b, 1);
    t.state.beats = [];
    t.rebuild();
    const ask = { work, place: tileAt(t, b.x, b.y), stage: 0 };
    const done = () => COUNCIL_WORKS[work].isDone(t, ask, [b.id]);
    expect(done()).toBe(false);
    t.addBeat([18, 19, 20, 21, 22, 21, 20, 19].map((x) => tileAt(t, x, 24)));
    expect(done(), work).toBe(true);
    for (const h of homes) h.live = false;
    expect(done()).toBe(false);
  }
});
test('a fountain or bathhouse needs a household that actually goes there', () => {
  for (const kind of ['fountain', 'baths', 'largeBaths'] as const) {
    const { t, homes } = town();
    const b = put(t, kind, 18, 25);
    const ask = { work: kind, place: tileAt(t, 18, 25) };
    const service = kind === 'fountain' ? 'water' : 'baths';
    for (const home of homes) delete home.at[service];
    // Open and warm: only then can the council know that nobody comes.
    Object.assign(b, { staffed: true, heatedUntil: t.state.tick + MONTH });
    expect(COUNCIL_WORKS[kind].own(t, ask, b.id)).toEqual([]);
    homes[0].at[service] = b.id;
    expect(COUNCIL_WORKS[kind].own(t, ask, b.id)).toEqual([b.id]);
  }
});
test('Copy follows the hall sellers, including new streets and the stage at which pottery goes on sale', () => {
  const t = new Town(VALLEY, 'freePlay');
  const at = (x: number, y = 28) => tileAt(t, x, y);
  const road = Array.from({ length: 16 }, (_, i) => at(i + 6));
  t.pave(road);
  const line = [...road, ...road.slice(1, -1).reverse()];
  t.addBeat(line);
  const hall = put(t, 'marketHall', 6, 29);
  put(t, 'plot', 11, 29);
  const frame = frameBlock(t, at(11, 29), at(12, 30))!;
  const plan = () => proposeBlock(t, frame, at(16, 29), 0)!;
  expect(plan().hungry).toHaveLength(1);
  hall.work!.done = 1;
  t.rebuild();
  expect(plan().hungry).toHaveLength(0);
  expect(plan().reach.goods).toBeUndefined();
  Object.assign(hall.work!, { done: 4, answer: 'beds' });
  t.rebuild();
  expect(plan().reach.goods).toBe(1);
  t.pause(hall.id, true);
  expect(plan().hungry).toHaveLength(1);
  t.pause(hall.id, false);
  t.dropBeat(t.state.beats[0].id);
  const before = saveTown(t);
  const newRoad = [at(22), at(23), at(24)];
  const walk = [...road, ...newRoad];
  const preview = blockReach(t, [{ kind: 'plot', x: 23, y: 29 }], new Set(newRoad), [
    [...walk, ...walk.slice(1, -1).reverse()],
  ]);
  expect(preview.get('food')?.has(0)).toBe(true);
  expect(saveTown(t)).toBe(before);
});
test(
  'the cloth offer starts at six with beds, even during a previous bonus',
  inOldMoney(() => {
    const { t, homes } = town();
    for (const h of homes) h.floors = 3;
    ready(t, put(t, 'marketHall', 14, 25), 4, 'beds');
    shareWorkers(t);
    t.state.freePlay!.order = {
      state: 'asked',
      good: 'cloth',
      partner: 'pisae',
      sent: 0,
      units: 40,
      due: t.month() + 9,
      thanks: { partner: 'pisae', good: 'cloth' },
    };
    expect(saleLimit(t, 'pisae', 'cloth')).toBe(6);
    expect(loadsWith(t, 'pisae', 'cloth', 'sell')).toBe(8);
  }),
);

test('the altar and platform must be within walking distance even if families keep their shrine', () => {
  const { t, homes } = town();
  const temple = put(t, 'temple', 19, 25);
  temple.work!.done = 2;
  for (const home of homes) delete home.at.shrine;
  const complete = (stage: number) =>
    COUNCIL_WORKS.temple.isDone(t, { work: 'temple', stage, place: tileAt(t, 19, 25) }, [temple.id]);
  expect([complete(0), complete(1)]).toEqual([true, true]);
  for (const home of homes) home.live = false;
  expect([complete(0), complete(1)]).toEqual([false, false]);
});

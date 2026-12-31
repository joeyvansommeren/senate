// The maps of free play must hold what the plan of round 1 needs. These tests use the real rules of the town.
import { expect, test } from 'bun:test';
import type { CrossingKind } from '../src/data/crossings';
import { ARRETIUM, COMUM, FAESULAE, FREE_MAPS, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { BUILDABLE, TERRAIN, TREE } from '../src/data/terrain';
import { buildCrossing } from '../src/sim/crossings';
import { distancesFrom, neighbours, placeProblem, tilesIn, towerReaches, xyOf } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import type { MapDef } from '../src/sim/types';
import { type Area, elbow } from './towns';

/** From the plan: how far a herd or a boat goes, and what it needs. The rules for them come later. */
const HERD = { within: 8, oaks: 8, meadow: 16 };
const BOAT = { near: 6, far: 15 };
/** So many trees keep one forester busy for ever. */
const FOREVER = 36;

/** Of the map that is looked at now. */
let SIZE = 64;
let EVERY: Area = [0, 0, SIZE - 1, SIZE - 1];
let all: number[] = [];
function lookAt({ size }: MapDef) {
  SIZE = size;
  EVERY = [0, 0, size - 1, size - 1];
  all = Array.from({ length: size * size }, (_, tile) => tile);
}
lookAt(VALLEY);
const at = (x: number, y: number) => y * SIZE + x;
/** Steep shores: here some rocks are higher than one level, and brooks fall. */
const isSteep = (map: MapDef) => map === COMUM;
/** Only a ferry goes there. */
const OVER_WATER = ['farOaks'];

/** A town that has a street on every tile where one can run. */
function pavedTown(map: MapDef, except: (tile: number) => boolean = () => false) {
  lookAt(map);
  const t = new Town(map);
  t.state.money = 100000;
  t.pave(all.filter((tile) => !except(tile)));
  return t;
}
const stepsIn = (t: Town, from = t.map.gate) => distancesFrom(t, from).steps;

function spots(area: Area, good: (x: number, y: number) => boolean) {
  const found: [x: number, y: number][] = [];
  for (let y = area[1]; y <= area[3]; y++)
    for (let x = area[0]; x <= area[2]; x++) if (good(x, y)) found.push([x, y]);
  return found;
}
/** Level ground of one kind, without anything on it. */
function isPlace(t: Town, x: number, y: number, size: number, ground = BUILDABLE) {
  if (x + size > SIZE || y + size > SIZE) return false;
  const { terrain, height } = t.map;
  return tilesIn(t, x, y, size).every(
    (tile) => ground.includes(terrain[tile]) && !t.buildingAt[tile] && height[tile] === height[at(x, y)],
  );
}
/** The most squares of this size that fit on these places without lying over each other. */
function most(places: [x: number, y: number][], size: number): number {
  if (!places.length) return 0;
  const [first] = places;
  const meets = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) < size && Math.abs(a[1] - b[1]) < size;
  // The first place in reading order, or one of those that it would block.
  return Math.max(
    ...places
      .filter((one) => meets(first, one))
      .map(
        (one) =>
          1 +
          most(
            places.filter((other) => !meets(one, other)),
            size,
          ),
      ),
  );
}
/** Tiles of one terrain that lie against each other. */
function groupsOf(t: Town, kind: number) {
  const left = new Set(all.filter((tile) => t.map.terrain[tile] === kind));
  const groups: number[][] = [];
  for (const first of left) {
    left.delete(first);
    const group = [first];
    for (const tile of group) for (const next of neighbours(t, tile)) if (left.delete(next)) group.push(next);
    groups.push(group);
  }
  return groups;
}
const oaksOf = (map: MapDef) => all.filter((tile) => map.trees![tile] === TREE.oak);
const DEEP: number[] = [TERRAIN.water, TERRAIN.sea, TERRAIN.fish];
/** Steps over water. A boat cannot pass the ford. */
function overWater(t: Town, from: number[]) {
  const steps = new Map(from.map((tile) => [tile, 0]));
  for (const [tile, far] of steps)
    for (const next of neighbours(t, tile))
      if (!steps.has(next) && DEEP.includes(t.map.terrain[next])) steps.set(next, far + 1);
  return steps;
}
/** Places for a landing that people can reach, with the steps of the boats to this school of fish. */
function landingsFor(t: Town, school: number[]) {
  const water = overWater(t, school);
  const steps = stepsIn(t);
  return spots(EVERY, (x, y) => isPlace(t, x, y, 2) && !t.map.height[at(x, y)] && steps[at(x, y)] >= 0)
    .map(([x, y]) => {
      const beside = tilesIn(t, x, y, 2).flatMap((tile) => neighbours(t, tile));
      return { x, y, far: Math.min(...beside.map((tile) => water.get(tile) ?? Number.POSITIVE_INFINITY)) };
    })
    .filter(({ far }) => far <= BOAT.far);
}
/** How many of these tiles lie near a building of 2 x 2. */
const near = (tiles: number[], x: number, y: number) =>
  tiles.filter((tile) => {
    const [a, b] = [tile % SIZE, Math.floor(tile / SIZE)];
    return a >= x - HERD.within && a < x + 2 + HERD.within && b >= y - HERD.within && b < y + 2 + HERD.within;
  }).length;

test('the story map has not changed by one tile, because players have towns on it', () => {
  expect(Bun.hash.crc32(ARRETIUM.height)).toBe(260174672);
  expect(Bun.hash.crc32(ARRETIUM.terrain)).toBe(3981184019);
  expect(VALLEY.height).toEqual(ARRETIUM.height);
});

for (const map of FREE_MAPS) {
  const [sightsOf, channel, quays] = [map.sights!, map.channel!, map.quays!];
  const sights = Object.entries(sightsOf);

  test(`${map.key}: streets reach every named place, and boats reach every named water`, () => {
    lookAt(map);
    const t = pavedTown(map);
    const steps = stepsIn(t);
    const named = [...Object.entries(map.places), ...sights.map(([key, { tile }]) => [key, tile] as const)];
    for (const [name, tile] of named) {
      // The first view is a place to look at, and nobody has to go there.
      if (name === 'view' || OVER_WATER.includes(name)) continue;
      const [x, y] = xyOf(t, tile!);
      const isFish = map.terrain[tile!] === TERRAIN.fish;
      const beside = isFish
        ? landingsFor(t, [tile!]).filter(({ far }) => far <= BOAT.near)
        : spots([x - 2, y - 2, x + 2, y + 2], (a, b) => steps[at(a, b)] >= 0);
      expect(beside.length, name).toBeGreaterThan(0);
    }
    for (const { x, y } of map.fixed) expect(steps[at(x, y - 1)]).toBeGreaterThanOrEqual(0);
    expect(map.start.every((tile) => map.terrain[tile] === TERRAIN.grass && !map.height[tile])).toBe(true);
  });

  test(`${map.key}: no step is higher than one level, and water lies level`, () => {
    lookAt(map);
    const t = new Town(map);
    expect(new Set(map.height).size).toBe(isSteep(map) ? 5 : 4);
    for (const tile of all)
      for (const next of neighbours(t, tile)) {
        expect(Math.abs(map.height[tile] - map.height[next])).toBeLessThanOrEqual(isSteep(map) ? 4 : 1);
        if (!isSteep(map) && [tile, next].every((one) => DEEP.includes(map.terrain[one])))
          expect(map.height[tile]).toBe(map.height[next]);
      }
  });

  test(`${map.key}: every tree has a kind`, () => {
    lookAt(map);
    const trees = all.filter((tile) => map.trees![tile] !== TREE.none);
    expect(trees).toEqual(all.filter((tile) => map.terrain[tile] === TERRAIN.wood));
  });

  test(`${map.key}: the channel runs from the spring to the tower and never climbs`, () => {
    lookAt(map);
    const t = new Town(map);
    const levels = channel.map((tile) => map.height[tile]);
    expect(levels).toEqual([...levels].sort((a, b) => b - a));
    channel.forEach((tile, i) => {
      expect(map.terrain[tile]).toBe(TERRAIN.grass);
      if (i) expect(neighbours(t, tile)).toContain(channel[i - 1]);
    });
    // The picture joins the first tile to the water above it, and the last one to the tower on its left.
    expect(map.terrain[channel[0] - SIZE]).toBe(TERRAIN.water);
    expect(t.buildingAt[channel.at(-1)! - 1]).toBeTruthy();
    expect(isPlace(new Town({ ...map, fixed: [] }), map.tower.x, map.tower.y, 2)).toBe(true);
  });

  test(`${map.key}: the first ten minutes work with the first money`, () => {
    lookAt(map);
    const t = new Town(map);
    const [gateX, row] = xyOf(t, map.gate);
    const inward = gateX ? -1 : 1;
    const x = (far: number) => gateX + inward * far;
    expect(t.pave(elbow(t, x(3), row, x(17), row))).toBe(true);
    const family = map.fixed.find((f) => f.kind === 'family')!;
    const steps = stepsIn(t);
    const doors = tilesIn(t, family.x, family.y, 3).flatMap((tile) => neighbours(t, tile));
    if (!doors.some((tile) => steps[tile] >= 0))
      expect(t.pave(elbow(t, family.x + 1, row, family.x + 1, family.y + 3))).toBe(true);
    // Six homes, a well and a food shop, beside the first street.
    const first: Area = [Math.min(x(4), x(17)), row - 2, Math.max(x(4), x(17)), row + 1];
    let homes = 0;
    for (const [a, b] of spots(first, (_, y) => y === row - 2 || y === row + 1))
      if (homes < 6 && t.place('plot', a, b)) homes++;
    expect(homes).toBe(6);
    for (const kind of ['well', 'food'] as const)
      expect(spots(first, (a, b) => !placeProblem(t, kind, a, b)).length, kind).toBeGreaterThan(0);
  });

  test(`${map.key}: 60 homes fit near the first street, in reach of the tower, with room for services`, () => {
    lookAt(map);
    const t = new Town(map);
    t.state.money = 100000;
    const [x, y] = xyOf(t, map.places.placeA!);
    const area: Area = [x - 12, y - 7, x + 12, y + 10];
    for (const street of [y - 6, y - 1, y + 4, y + 9])
      for (let a = area[0]; a <= area[2]; a++) t.pave([at(a, street)]);
    for (let b = area[1]; b <= area[3]; b++) t.pave([at(x, b)]);
    let homes = 0;
    for (const [a, b] of spots(area, (p, q) => towerReaches(t, p, q)))
      if (homes < 60 && t.place('plot', a, b)) homes++;
    expect(homes).toBe(60);
    expect(spots(area, (a, b) => !placeProblem(t, 'food', a, b)).length).toBeGreaterThanOrEqual(12);
  });

  test(`${map.key}: a temple has several good places, one of them on a hill`, () => {
    lookAt(map);
    const t = new Town(map);
    const steps = stepsIn(pavedTown(map));
    const places = spots(EVERY, (x, y) => isPlace(t, x, y, 4) && steps[at(x, y)] >= 0);
    expect(places.some(([x, y]) => map.height[at(x, y)] === 0)).toBe(true);
    expect(places.some(([x, y]) => map.height[at(x, y)] > 0)).toBe(true);
    expect(
      most(
        places.filter(([x, y]) => x % 4 === 0 && y % 4 === 0),
        4,
      ),
    ).toBeGreaterThanOrEqual(6);
  });

  test(`${map.key}: the best meadow is also the best place for homes`, () => {
    lookAt(map);
    const t = new Town(map);
    const home = groupsOf(t, TERRAIN.meadow).find((group) => group.includes(sightsOf.homeMeadow.tile))!;
    expect(home.length).toBeGreaterThanOrEqual(3 * HERD.meadow);
    const good = home.filter(
      (tile) => (isSteep(map) || !map.height[tile]) && towerReaches(t, ...xyOf(t, tile)),
    );
    expect(good.length).toBe(home.length);
  });

  test(`${map.key}: pigs and foresters want the oak wood near the clay`, () => {
    lookAt(map);
    const t = pavedTown(map);
    const [x, y] = xyOf(t, map.places.wood!);
    const wood = oaksOf(map).filter((tile) => {
      const [a, b] = xyOf(t, tile);
      return Math.hypot(a - x, b - y) < 11;
    });
    // Enough for one forester and some pigs, but not for two foresters.
    expect(wood.length).toBeGreaterThanOrEqual(FOREVER + HERD.oaks);
    expect(wood.length).toBeLessThan(2 * FOREVER);
    const [clayX, clayY] = xyOf(t, map.places.clay!);
    expect(Math.hypot(clayX - x, clayY - y)).toBeLessThan(12);
    const free = spots([x - 12, y - 12, x + 12, y + 12], (a, b) => b < SIZE - 1 && isPlace(t, a, b, 2));
    expect(free.some(([a, b]) => near(wood, a, b) >= FOREVER)).toBe(true);
    expect(free.filter(([a, b]) => near(wood, a, b) >= HERD.oaks).length).toBeGreaterThan(10);
  });

  test(`${map.key}: a barge can come to every quay place`, () => {
    lookAt(map);
    const t = pavedTown(map);
    const steps = stepsIn(t);
    const edge = all.filter(
      (tile) => xyOf(t, tile).some((n) => n === 0 || n === SIZE - 1) && DEEP.includes(map.terrain[tile]),
    );
    const open = overWater(t, edge);
    for (const quay of quays) {
      const [x, y] = xyOf(t, quay);
      expect(isPlace(t, x, y, 2) && !map.height[quay] && steps[quay] >= 0).toBe(true);
      // Water that is two tiles wide and three tiles deep lies before one of its sides.
      const isDeep = [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ].some(([dx, dy]) =>
        [1, 2, 3].every((k) =>
          [0, 1].every((w) => {
            const a = dx ? (dx > 0 ? x + 1 + k : x - k) : x + w;
            const b = dy ? (dy > 0 ? y + 1 + k : y - k) : y + w;
            return open.has(at(a, b));
          }),
        ),
      );
      expect(isDeep, `${x}, ${y}`).toBe(true);
    }
  });
}

// ---------- what each map has much of, and what is scarce ----------
interface Offer {
  map: MapDef;
  farms: number;
  pits: number;
  /** Schools of fish. */
  schools: number;
  /** From and to. */
  meadow: [number, number];
  oaks: [number, number];
}
const OFFERS: Offer[] = [
  { map: VALLEY, farms: 4, pits: 2, schools: 1, meadow: [300, 500], oaks: [120, 230] },
  { map: RIVER_MOUTH, farms: 2, pits: 2, schools: 4, meadow: [250, 450], oaks: [44, 80] },
  { map: FAESULAE, farms: 3, pits: 1, schools: 1, meadow: [280, 380], oaks: [85, 115] },
  { map: COMUM, farms: 12, pits: 2, schools: 4, meadow: [600, 1000], oaks: [250, 450] },
];
for (const { map, farms, pits, schools, meadow, oaks } of OFFERS)
  test(`${map.key}: ${farms} farms, ${pits} clay pits and ${schools} schools of fish`, () => {
    const t = pavedTown(map);
    const steps = stepsIn(t);
    const isReached = (x: number, y: number, size: number) =>
      tilesIn(t, x, y, size).some((tile) => steps[tile] >= 0);
    const fields = spots(EVERY, (x, y) => isPlace(t, x, y, 3, [TERRAIN.farmland]) && isReached(x, y, 3));
    expect(most(fields, 3)).toBe(farms);
    const clay = (tile: number) => map.terrain[tile] === TERRAIN.clay;
    const besideClay = spots(
      EVERY,
      (x, y) =>
        isPlace(t, x, y, 2) &&
        isReached(x, y, 2) &&
        tilesIn(t, x, y, 2).some((tile) => neighbours(t, tile).some(clay)),
    );
    expect(most(besideClay, 2)).toBe(pits);
    const grass = map.terrain.filter((kind) => kind === TERRAIN.meadow).length;
    expect(grass).toBeGreaterThanOrEqual(meadow[0]);
    expect(grass).toBeLessThanOrEqual(meadow[1]);
    expect(oaksOf(map).length).toBeGreaterThanOrEqual(oaks[0]);
    expect(oaksOf(map).length).toBeLessThanOrEqual(oaks[1]);
    const fish = groupsOf(t, TERRAIN.fish);
    expect(fish.length).toBe(schools);
    for (const school of fish) {
      const landings = landingsFor(t, school);
      expect(landings.filter(({ far }) => far <= BOAT.near).length).toBeGreaterThanOrEqual(4);
      expect(landings.some(({ far }) => far > BOAT.near)).toBe(true);
    }
  });

test('in the valley fish costs a long walk, and at the river mouth clay does', () => {
  const valley = pavedTown(VALLEY);
  const fromHomes = stepsIn(valley, VALLEY.places.placeA!);
  const [school] = groupsOf(valley, TERRAIN.fish);
  const walks = landingsFor(valley, school)
    .filter(({ far }) => far <= BOAT.near)
    .map(({ x, y }) => fromHomes[at(x, y)]);
  expect(Math.min(...walks)).toBeGreaterThan(30);

  const mouth = pavedTown(RIVER_MOUTH);
  const family = RIVER_MOUTH.fixed.find((f) => f.kind === 'family')!;
  const [clayX, clayY] = xyOf(mouth, RIVER_MOUTH.places.clay!);
  expect(stepsIn(mouth, at(family.x, family.y + 3))[at(clayX, clayY + 2)]).toBeGreaterThan(25);
});

test('at the lake a bridge over the narrow water saves half the way to the far shore, and ferries open the rest', () => {
  lookAt(COMUM);
  const { farOaks, farClay, narrows } = COMUM.sights!;
  const [south, north] = [narrows.tile - SIZE, narrows.tile - 6 * SIZE];
  const withCrossings = (...lines: [from: number, to: number, kind: CrossingKind][]) => {
    const t = new Town(COMUM, 'freePlay');
    t.state.money = 100000;
    t.pave(elbow(t, 124, 72, 112, 72));
    Object.assign(t.place('store', 112, 73)!, { site: 0, stock: { wood: 200 } });
    // Somebody must work in the store.
    Object.assign(t.place('plot', 116, 73)!, { live: true, floors: 6 });
    t.pave(all);
    t.rebuild();
    for (const [from, to, kind] of lines) {
      const crossing = buildCrossing(t, from, to, kind);
      expect(crossing, `${kind} ${xyOf(t, from)} to ${xyOf(t, to)}`).toBeTruthy();
      Object.assign(crossing!, { ticksLeft: 0, staffed: true });
    }
    t.rebuild(true);
    return (tile: number) => distancesFrom(t, COMUM.gate).stepsTo(tile);
  };
  const byLand = withCrossings();
  expect(byLand(north)).toBeGreaterThan(140);
  expect([farOaks.tile, at(48, 57)].map(byLand)).toEqual([-1, -1]);
  for (const kind of ['timberLow', 'timberHigh'] as const) {
    const byBridge = withCrossings([north, south, kind]);
    expect(byBridge(north)).toBeLessThan(90);
    expect(byLand(farClay.tile) - byBridge(farClay.tile)).toBeGreaterThan(15);
  }
  const byFerry = withCrossings([north, south, 'timberHigh'], [at(30, 42), at(42, 42), 'ferry']);
  expect(byFerry(farOaks.tile)).toBeGreaterThan(0);
  expect(withCrossings([at(52, 57), at(65, 57), 'ferry'])(at(48, 57))).toBeGreaterThan(0);
});

test('at the river mouth each ford opens another part of the land', () => {
  const { island, northMeadow } = RIVER_MOUTH_SIGHTS;
  const isNorthFord = (tile: number) => tile < at(0, 20);
  const isFord = (tile: number) => RIVER_MOUTH.terrain[tile] === TERRAIN.ford;
  const withoutNorth = stepsIn(pavedTown(RIVER_MOUTH, (tile) => isFord(tile) && isNorthFord(tile)));
  expect([withoutNorth[northMeadow.tile] >= 0, withoutNorth[island.tile] >= 0]).toEqual([false, true]);
  const withoutIsland = stepsIn(pavedTown(RIVER_MOUTH, (tile) => isFord(tile) && !isNorthFord(tile)));
  expect([withoutIsland[northMeadow.tile] >= 0, withoutIsland[island.tile] >= 0]).toEqual([true, false]);
});
const RIVER_MOUTH_SIGHTS = RIVER_MOUTH.sights!;

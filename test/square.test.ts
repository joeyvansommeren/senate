import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { STREET_COST } from '../src/data/rules';
import { frameBlock } from '../src/sim/blockFrame';
import { proposeBlock } from '../src/sim/blocks';
import { crossingLine } from '../src/sim/crossingLine';
import { previewDitch } from '../src/sim/ditches';
import { giantSpot } from '../src/sim/giants';
import { placeProblem, tileAt, tilesIn, tilesOf } from '../src/sim/ground';
import { streetGaps } from '../src/sim/streetGaps';
import { newBuilding } from '../src/sim/town';
import type { Kind } from '../src/sim/types';
import { planGate, planTower, planWall } from '../src/sim/war/walls';
import { buildingsInHand, crossGroups, onMap, squaresOf } from '../src/view/squares';
import type { Hints, Sowing } from '../src/view/view';
import { bigTown } from './big-town';
import { quickEnough, watch } from './clock';
import { giantTown } from './giant-town';
import { MAIN, put, valley } from './small-valley';

const empty: Sowing = { sown: new Map(), clears: [], refused: [], reach: [], others: [], free: [] };
const at = (x: number, y: number) => tileAt(t, x, y);
const t = valley('freePlay');
const shown = (hints: Hints) => squaresOf(t, hints);

test('every building uses its actual footprint in all four directions, including oblong works', () => {
  for (const kind of Object.keys(BUILDINGS) as Kind[]) {
    for (let front = 0; front < 4; front++) {
      const ghost = { kind, front, x: 12, y: 8, bad: false };
      const tiles = tilesOf(t, ghost);
      expect(shown({ ghost }), kind).toEqual(new Map(tiles.map((tile) => [tile, 'free'])));
    }
  }
});

test('one occupied tile in a plot leaves three pale tiles, and no green ones', () => {
  const town = valley('freePlay');
  expect(town.place('well', 11, MAIN + 1)).toBeTruthy();
  const ghost = { kind: 'plot', x: 10, y: MAIN + 1, bad: true } as const;
  expect(placeProblem(town, ghost.kind, ghost.x, ghost.y)).toBe('taken');
  const marks = squaresOf(town, { ghost });
  expect(crossGroups(town, { ghost }, marks)).toEqual([[at(11, MAIN + 1)]]);
  expect([...marks.values()]).toEqual(['part', 'blocked', 'part', 'part']);
});

test('no street, no coins and wrong land each refuse the entire place', () => {
  const town = valley('freePlay');
  town.state.money = town.creditLimit;
  for (const [x, y, why] of [
    [12, 8, 'street'],
    [12, MAIN + 1, 'money'],
    [12, 29, 'terrain'],
  ] as const) {
    expect(placeProblem(town, 'plot', x, y)).toBe(why);
    const hints: Hints = { ghost: { kind: 'plot', x, y, bad: true } };
    const marks = squaresOf(town, hints);
    expect(crossGroups(town, hints, marks)).toEqual([[...marks.keys()]]);
    expect([...marks.values()]).toEqual(Array(4).fill('blocked'));
  }
});

test('outside the map no tile wraps into the next row', () => {
  for (const [x, y] of [
    [-1, -1],
    [t.map.size - 1, t.map.size - 1],
  ]) {
    const marks = shown({ ghost: { kind: 'plot', x, y, bad: true } });
    expect([...marks]).toEqual([[at(Math.max(0, x), Math.max(0, y)), 'blocked']]);
  }
});

test('a street shows gaps and runs out of coins in the same order as paving', () => {
  const town = valley('freePlay');
  const streets = [12, 13, 14, 15].map((x) => at(x, 23));
  town.state.money = town.creditLimit + STREET_COST;
  const marks = squaresOf(town, { streets });
  expect([...marks.values()]).toEqual(['free', 'blocked', 'blocked', 'blocked']);
  town.pave(streets);
  for (const tile of streets) expect(!!town.state.roads[tile]).toBe(marks.get(tile) === 'free');
  expect(shown({ under: at(10, MAIN) }).size).toBe(1);
  expect([...shown({ paving: streets, refused: streets.slice(2) }).values()]).toEqual([
    'free',
    'free',
    'blocked',
    'blocked',
  ]);
});

test('the colour of each street tile is what paving does, also below a cliff and beside what stands there', () => {
  const town = valley('freePlay');
  const streets = [12, 13, 14, 15].map((x) => at(x, 9));
  const old = town.map.height[streets[2]];
  town.map.height[streets[2]] = 3;
  try {
    expect(streetGaps(town, streets).gaps.length).toBeGreaterThan(0);
    const marks = squaresOf(town, { streets });
    town.pave(streets);
    for (const tile of streets) expect(marks.get(tile) === 'free').toBe(!!town.state.roads[tile]);
  } finally {
    town.map.height[streets[2]] = old;
  }
});

test('a bridge includes the water, both ramps and the approach, including a refused quote', () => {
  const from = at(12, 28),
    to = at(12, 32);
  const kind = 'timberHigh';
  const line = crossingLine(t.map, from, to, kind)!;
  for (const bad of [false, true]) {
    const marks = shown({ crossing: { from, to, kind, bad }, streets: [from - 2 * t.map.size] });
    expect(marks.size).toBe(line.ends.length + line.water.length + 1);
    expect(new Set(marks.values())).toEqual(new Set([bad ? 'blocked' : 'free']));
  }
});

test('walls, fences, gates and towers use the plan, including a tower that straddles a street', () => {
  for (const plan of [
    planGate(t, at(10, MAIN)),
    planWall(t, [at(10, 11), at(11, 11)]),
    planWall(t, [at(10, 11)], 'fence'),
    planTower(t, 10, MAIN - 1),
  ]) {
    const tiles = plan.parts.flatMap((p) => p.tiles);
    expect(tiles.length).toBeGreaterThan(0);
    const marks = shown({ footprint: { tiles, bad: plan.bad } });
    expect(marks.size).toBe(tiles.length);
    for (const tile of tiles)
      expect(marks.get(tile)).toBe(plan.bad.includes(tile) ? 'blocked' : plan.bad.length ? 'part' : 'free');
  }
});

test('the aqueduct includes the line and tower, the ditch excludes wet land and the trough has one tile', () => {
  const ghost = { kind: 'aqueduct', x: 10, y: 15, bad: false } as const;
  const line = [at(10, 13), at(10, 14)];
  expect(shown({ ghost, line }).size).toBe(tilesOf(t, ghost).length + 2);
  const tiles = [at(11, 28), at(11, 27)];
  const quote = previewDitch(t, tiles);
  expect(quote.line).toBeTruthy();
  const ditch = { line: quote.line!, planks: [], wet: [at(12, 28)], marsh: [], bad: false };
  expect([...shown({ ditch }).keys()]).toEqual(tiles);
  expect([...shown({ ditch: { ...ditch, bad: true } }).values()]).toEqual(['blocked', 'blocked']);
  expect([...shown({ ready: [12], better: [9, 10] }).keys()]).toEqual([12]);
});

test('a garden piece, a border and a copied block cover each tile once and show omissions', () => {
  const design = {
    pieces: [
      { kind: 'flowerRing' as const, tile: at(12, 12) },
      { kind: 'wall' as const, tile: 42, across: 43 },
    ],
    roads: [42],
    bad: false,
  };
  const ghosts = [
    { kind: 'plot' as const, x: 8, y: 8, bad: false },
    { kind: 'well' as const, x: 10, y: 10, bad: true },
  ];
  const marks = shown({
    design,
    ghosts,
    refused: [18],
    sowing: { ...empty, sown: new Map([[20, 'wheat']]) },
  });
  expect(marks.size).toBe(13);
  expect(marks.get(at(10, 10))).toBe('blocked');
  expect(marks.get(18)).toBe('blocked');
  expect(marks.get(20)).toBe('free');
  expect(new Set(shown({ design: { ...design, bad: true } }).values())).toEqual(new Set(['blocked']));
});

test('copying over the same farm marks every omitted crop even though the card names only the farm', () => {
  const town = valley('freePlay');
  put(town, 'farm', 9, 21);
  const block = frameBlock(town, at(9, 20), at(11, 23))!;
  const plan = proposeBlock(town, block, at(9, 20))!;
  expect(block.fields.length).toBeGreaterThan(1);
  expect(plan.skipped).toHaveLength(1);
  const marks = squaresOf(town, { refused: plan.refused });
  for (const field of block.fields) expect(marks.get(field.tile)).toBe('blocked');
});

test('farm and press include their first crops, never their entire reach', () => {
  for (const kind of ['farmhouse', 'olivePress', 'winePress'] as const) {
    const ghost = { kind, x: 10, y: 10, bad: false };
    const sowing: Sowing = { ...empty, free: [3], reach: [1, 2, 3], refused: [4] };
    if (kind === 'farmhouse') sowing.sown = new Map([[1, 'wheat']]);
    else sowing.planted = [1];
    const marks = shown({ ghost, sowing });
    expect(marks.size).toBe(tilesOf(t, ghost).length + 2);
    expect(marks.get(1)).toBe('free');
    expect(marks.get(4)).toBe('blocked');
    expect(shown({ ghost: { ...ghost, bad: true }, sowing }).get(1)).toBe('blocked');
  }
});

test('a 12 by 12 field and a 60-tile street retain all tiles, including refusals', () => {
  const town = bigTown(192, 10000)!;
  const tiles = Array.from({ length: 144 }, (_, i) => tileAt(town, 60 + (i % 12), 60 + Math.floor(i / 12)));
  const sowing: Sowing = {
    ...empty,
    sown: new Map(tiles.slice(0, 100).map((tile) => [tile, 'wheat'])),
    refused: tiles.slice(100),
  };
  const marks = squaresOf(town, { sowing });
  expect(marks.size).toBe(144);
  expect([...marks.values()].filter((state) => state === 'blocked')).toHaveLength(44);
  const times = [];
  for (let offset = 0; offset < 50; offset++) {
    const streets = Array.from({ length: 60 }, (_, i) => tileAt(town, 60 + i, 65 + offset));
    const elapsed = watch();
    const road = squaresOf(town, { streets });
    const field = squaresOf(town, { sowing });
    times.push(elapsed());
    expect(road.size).toBe(60);
    expect(field.size).toBe(144);
  }
  times.sort((a, b) => a - b);
  console.log('60 street and 144 field tiles, rules only, p95 (ms)', times[47].toFixed(3));
  quickEnough(times[47], 2, 'the squares of a long street and a large field');
});

test('Remove and other hints never receive a construction square', () => {
  expect(shown({ remove: 5, wall: 3, closes: [5, 6], better: [7], wet: [8], marks: [9] }).size).toBe(0);
});

test('six plots under one finger keep six separate outlines', () => {
  const hints: Hints = {
    ghosts: Array.from({ length: 6 }, (_, i) => ({ kind: 'plot', x: 8 + 2 * i, y: MAIN + 1, bad: false })),
  };
  const owners = buildingsInHand(t, hints);
  expect(owners.size).toBe(24);
  expect(new Set(owners.values()).size).toBe(6);
  expect(crossGroups(t, hints, shown(hints))).toEqual([]);
});

test('a large brush crosses the boundary of each refused patch, a small one crosses each refusal', () => {
  const small = onMap(t, 11, 5, 3);
  const patches = [...onMap(t, 5, 5, 4), ...small];
  const crossed = (refused: number[]) => {
    const hints = { sowing: { ...empty, refused } };
    return crossGroups(t, hints, shown(hints)).flat();
  };
  expect(crossed(small)).toEqual(small);
  const inside = [...onMap(t, 6, 6, 2), at(12, 6)];
  expect(crossed(patches)).toEqual(patches.filter((tile) => !inside.includes(tile)));
});

test('a finished work shows the ground of its giant: green, or red on each tile in the way', () => {
  for (const small of ['amphitheatre', 'circus'] as const) {
    const { t: town, b } = giantTown(small);
    const spot = giantSpot(b);
    const all = tilesOf(town, spot);
    const green = squaresOf(town, { grows: b });
    expect(new Set(green.values())).toEqual(new Set(['free']));
    expect([...green.keys()].sort()).toEqual([...all].sort());
    // A house on the new ground, beside the small work.
    const own = new Set(tilesOf(town, b));
    const plot = all
      .map((tile) => [tile % town.map.size, Math.floor(tile / town.map.size)] as const)
      .find(([x, y]) =>
        tilesIn(town, x, y, 2).every(
          (tile) => all.includes(tile) && !own.has(tile) && !town.state.roads[tile],
        ),
      )!;
    const home = newBuilding(town.state.next++, 'plot', ...plot);
    town.state.blds.push(home);
    town.rebuild(true);
    const red = squaresOf(town, { grows: b });
    const bad = [...red].filter(([, state]) => state === 'blocked').map(([tile]) => tile);
    expect(bad.sort()).toEqual(tilesOf(town, home).sort());
    expect(new Set(red.values())).toEqual(new Set(['part', 'blocked']));
  }
}, 60000);

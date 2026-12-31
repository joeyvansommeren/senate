// The river mouth near Pisae, for free play. The river comes from the hills in the north-east and splits: an island of
// salt marsh and grass lies between its arms. The sea is in the west, behind a spit of sand. The road comes in from the
// east. Fish, sheep and ships are easy here; wheat and clay are not.
import type { MapDef } from '../../sim/types';
import { tileHash } from '../hash';
import { TERRAIN } from '../terrain';
import {
  bump,
  type ClayBank,
  farFrom,
  inRect,
  isBeforeClay,
  isClay,
  isClayRim,
  lineAlong,
  oval,
  type Rect,
  rough,
  softenSteps,
  treeMap,
  waves,
} from './shape';

const SIZE = 64;
const at = (x: number, y: number) => y * SIZE + x;
type Point = [x: number, y: number];
type Oval = [cx: number, cy: number, rx: number, ry: number];

// ---------- the plan ----------
const GATE_ROW = 33;
const FAMILY = { x: 54, y: 28 };
const TOWER = { x: 46, y: 49 };
const SPRING = { x: 57, y: 56 };
/** Here nothing is in the way of the first streets and homes. */
const FIRST_STREETS: Rect = [51, 27, 13, 12];

const MAIN_RIVER: Point[] = [
  [66, 10],
  [56, 12],
  [48, 16],
  [40, 19],
  [34, 23],
];
const NORTH_ARM: Point[] = [
  [34, 23],
  [28, 18],
  [21, 16],
  [8, 17],
];
const SOUTH_ARM: Point[] = [
  [34, 23],
  [34, 29],
  [29, 35],
  [23, 39],
  [17, 41],
];
/** One ford goes to the north shore, the other to the island. */
const FORDS: Rect[] = [
  [48, 11, 3, 9],
  [30, 26, 8, 3],
];
/** The spit of sand, from the south shore round the lagoon. */
const SPIT: Point[] = [
  [24, 55],
  [16, 53],
  [11, 49],
  [10, 44],
  [12, 41],
];
const FIELDS: Rect[] = [
  [40, 24, 5, 4],
  [53, 4, 5, 4],
];
const CLAY: ClayBank[] = [
  {
    clay: [
      [38, 49],
      [39, 49],
      [40, 49],
      [39, 48],
      [40, 48],
      [40, 47],
    ],
    front: [38, 50, 3, 1],
  },
  // A small bed beside it, so that a street along the first one does not close the only place for a pit.
  {
    clay: [
      [33, 45],
      [34, 45],
      [35, 45],
      [34, 44],
    ],
    front: [33, 46, 3, 1],
  },
];
const OAK_WOODS: Oval[] = [[43, 57, 6.5, 4.2]];
const PINE_WOODS: Oval[] = [
  [22, 6, 6, 5.5],
  [30, 56, 6, 6],
  [28, 46, 4, 3.4],
];
const OTHER_WOODS: Oval[] = [
  [61, 47, 4, 5],
  [44, 3, 5, 3],
  [61, 22, 2.4, 1.8],
  [51, 21, 2.2, 2.2],
  [60, 5, 2.4, 2],
  [28, 13, 2.2, 1.3],
];
const MEADOWS: Oval[] = [
  [42.5, 34, 7, 5.2],
  [29, 25.5, 4.6, 6.4],
  [22, 36, 4, 1.8],
  [37, 9, 8, 5],
  [33, 38, 3, 2.4],
  [57, 18, 4, 2.6],
];
/** Pools in the salt marsh. */
const POOLS: Oval[] = [
  [19.6, 21.2, 2.8, 1.5],
  [24.8, 22.6, 1.4, 1.7],
  [18, 26, 1.5, 1.8],
  [23, 27.4, 2.6, 1.4],
  [19.4, 31.6, 2.6, 1.3],
  [25.6, 42, 1.9, 1.3],
];
/** A creek joins some of the pools and runs out into the north arm. */
const CREEK: Point[] = [
  [23, 27],
  [25, 23],
  [21, 21],
  [22, 17],
];
const MARSH: Oval[] = [
  [20.5, 26.5, 8, 9],
  [25, 42, 4.4, 2.8],
];
const DRY: Oval[] = [
  [56, 61, 9, 5],
  [31, 3, 5, 3],
  [35, 47, 5, 6],
];
/** Old trees that stand alone. */
const OLD_OAKS: Point[] = [
  [49, 25],
  [38, 38],
  [57, 23],
  [58, 23],
  [52, 41],
  [47, 7],
  [60, 18],
  [41, 44],
  [46, 22],
  [53, 39],
  [40, 14],
];
const OLD_PINES: Point[] = [
  [30, 31],
  [22, 51],
  [33, 13],
  [36, 42],
  [21, 12],
];
/** Four schools of fish: in the lagoon, at the mouth of the north arm, and two in the open sea. */
const FISH: Point[][] = [
  [
    [17, 45],
    [18, 45],
    [17, 46],
    [16, 45],
  ],
  [
    [10, 17],
    [10, 18],
    [11, 17],
    [9, 17],
  ],
  [
    [10, 5],
    [10, 6],
    [9, 5],
    [10, 4],
  ],
  [
    [17, 60],
    [18, 60],
    [17, 61],
    [18, 59],
  ],
];

// ---------- water ----------
const inOne = (ovals: Oval[], x: number, y: number) => Math.max(...ovals.map((o) => oval(x, y, ...o)));
const isOneOf = (tiles: Point[], x: number, y: number) => tiles.some(([a, b]) => a === x && b === y);

/** The middle of the river swings a little, and its banks are never quite straight. */
function isRiver(x: number, y: number) {
  const [a, b] = [x + 1.2 * waves(x, y, 7, 31), y + 1.2 * waves(x, y, 7, 32)];
  const wide = 0.4 * waves(x, y, 4, 33);
  return (
    farFrom(MAIN_RIVER, a, b) < 1.9 + wide ||
    farFrom(NORTH_ARM, a, b) < 1.5 + wide ||
    farFrom(SOUTH_ARM, a, b) < 1.7 + wide
  );
}
/** The first column of land on this row, without the spit. */
const coast = (y: number) =>
  14 +
  8 * bump(y, 45, 13) +
  7 * bump(y, 66, 16) -
  3 * bump(y, 11, 7) +
  1.5 * bump(y, 3, 6) +
  1.8 * waves(0, y, 5, 34);
/** Tiles of beach that the sea is away. Less than 0 = sea. */
const fromSea = (x: number, y: number) =>
  Math.max(x - coast(y), 1.5 + 0.4 * waves(x, y, 3, 35) - farFrom(SPIT, x, y));
const isSpring = (x: number, y: number) => oval(x, y, SPRING.x + 0.5, SPRING.y - 0.2, 2, 1.5) > 0;

// ---------- height ----------
const CHANNEL = lineAlong(
  [
    [57, 58],
    [51, 58],
    [51, 52],
    [48, 52],
    [48, 50],
  ],
  SIZE,
);
const nearChannel = (x: number, y: number) =>
  CHANNEL.some((tile) => Math.abs((tile % SIZE) - x) + Math.abs(Math.floor(tile / SIZE) - y) <= 1);

function heightAt(x: number, y: number) {
  if (isRiver(x, y) || fromSea(x, y) < 1) return 0;
  if (isSpring(x, y)) return 3;
  const soft = 0.22 * waves(x, y, 5, 36);
  const hill =
    oval(x, y, 58, 57, 6, 5) + soft > 0
      ? 3
      : oval(x, y, 55, 54, 11, 8) + soft > 0
        ? 2
        : oval(x, y, 54, 54, 15, 12) + soft > 0
          ? 1
          : 0;
  // Dunes under the pines, and higher land in the north.
  const dune = inOne([PINE_WOODS[0], PINE_WOODS[1]], x, y) + soft > 0.35 ? 1 : 0;
  const north = y + 1.5 * waves(x, y, 6, 37) < 4 * bump(x, 44, 26) ? 1 : 0;
  const land = Math.max(hill, dune, north);
  // Water does not climb, so the channel goes down once and then stays on a dam.
  if (nearChannel(x, y)) return x > 53 ? 3 : 2;
  return inRect([TOWER.x, TOWER.y, 2, 2], x, y, 1) ? 2 : land;
}

// ---------- what lies on the land ----------
/** A closed wood with a soft edge and a clearing here and there. */
const isWood = (woods: Oval[], x: number, y: number) =>
  inOne(woods, x, y) + 0.45 * waves(x, y, 3, 38) > 0.14 &&
  waves(x, y, 4, 39) < 0.5 &&
  tileHash(x, y) % 11 > 0;
const isField = (x: number, y: number) =>
  FIELDS.some((field) => {
    const [fx, fy, w, h] = field;
    const corner = Math.min(x - fx, fx + w - 1 - x) + Math.min(y - fy, fy + h - 1 - y);
    return inRect(field, x, y) && corner + 1.6 * waves(x, y, 3, 40) > 0;
  });

/** Reeds follow the calm parts of the river bank. Between them there is room for landings and a quay. */
const isReedBank = (x: number, y: number) =>
  waves(x, y, 6, 46) > 0.3 && [isRiver(x, y - 1), isRiver(x, y + 1)].some(Boolean);

const oaks: number[] = [];
const pines: number[] = [];
const otherTrees: number[] = [];
function plant(trees: number[], tile: number) {
  trees.push(tile);
  return TERRAIN.wood;
}

function terrainAt(x: number, y: number): number {
  const tile = at(x, y);
  if (FISH.some((school) => isOneOf(school, x, y))) return TERRAIN.fish;
  if (fromSea(x, y) < 0) return TERRAIN.sea;
  if (isRiver(x, y)) return FORDS.some((ford) => inRect(ford, x, y)) ? TERRAIN.ford : TERRAIN.water;
  if (isSpring(x, y)) return TERRAIN.water;
  if (CHANNEL.includes(tile)) return TERRAIN.grass;
  if (isClay(CLAY, x, y)) return TERRAIN.clay;
  if (isClayRim(CLAY, x, y)) return tileHash(x, y) % 5 < 2 ? TERRAIN.rock : plant(otherTrees, tile);
  if (isField(x, y)) return TERRAIN.farmland;
  if (isOneOf(OLD_OAKS, x, y)) return plant(oaks, tile);
  if (isOneOf(OLD_PINES, x, y)) return plant(pines, tile);
  if (fromSea(x, y) < 2 + 0.8 * waves(x, y, 4, 41)) return TERRAIN.sand;
  const isCalm =
    isBeforeClay(CLAY, x, y) ||
    inRect(FIRST_STREETS, x, y) ||
    FORDS.some((ford) => inRect(ford, x, y, 1)) ||
    inRect([TOWER.x, TOWER.y, 2, 2], x, y, 2);
  if (isCalm) return TERRAIN.grass;
  const wet = inOne(MARSH, x, y) + 0.7 * rough(x, y, 42);
  if (wet > 0.12)
    return inOne(POOLS, x, y) + 0.6 * waves(x, y, 2.2, 43) > 0.05 || farFrom(CREEK, x, y) < 0.55
      ? TERRAIN.water
      : TERRAIN.marsh;
  if (isReedBank(x, y)) return TERRAIN.marsh;
  if (isWood(OAK_WOODS, x, y)) return plant(oaks, tile);
  if (isWood(PINE_WOODS, x, y)) return plant(pines, tile);
  if (isWood(OTHER_WOODS, x, y)) return plant(otherTrees, tile);
  if (inOne(MEADOWS, x, y) + rough(x, y, 44) > 0.05) return TERRAIN.meadow;
  if (inOne(DRY, x, y) + rough(x, y, 45) > 0.05)
    return tileHash(x + 7, y + 3) % 17 ? TERRAIN.dry : TERRAIN.rock;
  return TERRAIN.grass;
}

const height = new Uint8Array(SIZE * SIZE);
const terrain = new Uint8Array(SIZE * SIZE);
for (let y = 0; y < SIZE; y++)
  for (let x = 0; x < SIZE; x++) {
    terrain[at(x, y)] = terrainAt(x, y);
    height[at(x, y)] = heightAt(x, y);
  }
softenSteps(height, SIZE);

const start = [63, 62, 61].map((x) => at(x, GATE_ROW));

export const RIVER_MOUTH: MapDef = {
  key: 'river-mouth',
  name: 'The river mouth, near Pisae',
  size: SIZE,
  height,
  terrain,
  gate: start[0],
  start,
  tower: TOWER,
  waterReach: 32,
  waterSupply: 0,
  comfortGoal: Number.POSITIVE_INFINITY,
  fixed: [
    { kind: 'family', ...FAMILY },
    { kind: 'conduit', ...TOWER },
  ],
  modes: ['freePlay'],
  trees: treeMap(SIZE * SIZE, { oak: oaks, pine: pines, other: otherTrees }),
  channel: CHANNEL,
  quays: [at(32, 33), at(22, 46)],
  // The near one is lower: it serves only the land at its own height, and gives less.
  springs: [
    { tile: at(54, 42), water: 44 },
    { tile: at(57, 54), water: 72 },
  ],
  sights: {
    footSpring: { name: 'The small spring at the foot of the hill', tile: at(54, 42) },
    greatSpring: { name: 'The great spring on the hill', tile: at(57, 54) },
    homeMeadow: { name: 'The home meadow', tile: at(44, 34) },
    island: { name: 'The island', tile: at(27, 26) },
    northMeadow: { name: 'The north meadow', tile: at(37, 9) },
    northField: { name: 'The north field', tile: at(55, 5) },
    pineWood: { name: 'The stone pines', tile: at(30, 56) },
    saltMarsh: { name: 'The salt marsh', tile: at(25, 28) },
    lagoon: { name: 'The fish in the lagoon', tile: at(17, 45) },
    northMouth: { name: 'The fish at the north mouth', tile: at(10, 17) },
    northSea: { name: 'The fish off the north shore', tile: at(10, 5) },
    southSea: { name: 'The fish off the south shore', tile: at(17, 60) },
    riverQuay: { name: 'The quay place on the river', tile: at(32, 33) },
    seaQuay: { name: 'The quay place at the lagoon', tile: at(22, 46) },
    spit: { name: 'The spit of sand', tile: at(11, 48) },
  },
  places: {
    gate: start[0],
    family: at(FAMILY.x + 1, FAMILY.y + 1),
    clay: at(39, 49),
    wood: at(43, 56),
    ford: at(49, 15),
    fields: at(42, 25),
    spring: at(SPRING.x, SPRING.y),
    placeA: at(46, GATE_ROW),
  },
};

// The road through the saddle. The first meadow lies on the way to the good soil.
// A tongue of sandstone separates the houses from the river at the foot of the hills.
import type { MapDef } from '../../sim/types';
import { tileHash } from '../hash';
import { TERRAIN, TREE } from '../terrain';
import {
  type ClayBank,
  inRect,
  isBeforeClay,
  isClay,
  isClayRim,
  lineAlong,
  oval,
  type Rect,
  rough,
  softenSteps,
  waves,
} from './shape';

const SIZE = 64;
const at = (x: number, y: number) => y * SIZE + x;
const start = [0, 1, 2].map((x) => at(x, 28));
const family = { x: 6, y: 25 };
const tower = { x: 29, y: 15 };
const channel = lineAlong(
  [
    [49, 8],
    [49, 11],
    [35, 11],
    [35, 15],
    [31, 15],
  ],
  SIZE,
);
const clay: ClayBank[] = [
  {
    clay: [
      [5, 21],
      [6, 21],
      [7, 21],
      [6, 20],
      [7, 20],
      [7, 19],
    ],
    front: [5, 22, 3, 1],
  },
];
const fields: Rect[] = [
  [27, 31, 5, 5],
  [39, 47, 5, 5],
  [49, 48, 5, 5],
];
type Oval = [x: number, y: number, rx: number, ry: number];
const pasture: Oval[] = [
  [23, 30, 8, 5],
  [53, 14, 8, 4],
  [22, 50, 7, 3],
  [55, 37, 5, 3],
];
const oaks: Oval[] = [
  [14, 12, 5.6, 3.8],
  [55, 42, 4, 4],
];
const woods: Oval[] = [
  [4, 5, 7, 5],
  [25, 2, 8, 4],
  [61, 8, 6, 7],
  [58, 25, 5, 8],
  [47, 27, 4, 3],
  [2, 44, 5, 7],
  [27, 44, 3, 4],
  [12, 62, 9, 3],
  [56, 63, 8, 3],
];

const height = new Uint8Array(SIZE * SIZE);
const terrain = new Uint8Array(SIZE * SIZE);
const trees = new Uint8Array(SIZE * SIZE);
function plant(tile: number, kind: number) {
  trees[tile] = kind;
  return TERRAIN.wood;
}

function level(x: number, y: number) {
  // A low pass between the two spurs leads from the first fields to the river.
  if (inRect([34, 36, 4, 5], x, y)) return 0;
  const north = y + 1.8 * waves(x, 0, 9, 91) - Math.max(0, x - 45) * 0.6;
  if (inRect([28, 14, 4, 4], x, y)) return 2;
  if (north < 9) return 3;
  if (north < 16) return 2;
  if (north < 21) return 1;
  const south = Math.max(oval(x, y, 14, 43, 19, 6), oval(x, y, 51, 41, 15, 6));
  const rise = south + 0.14 * waves(x, y, 6, 92);
  return rise > 0.49 ? 2 : rise > 0 ? 1 : 0;
}

function land(x: number, y: number) {
  const tile = at(x, y);
  const patch = (shapes: Oval[], seed: number) =>
    shapes.some((shape) => oval(x, y, ...shape) + rough(x, y, seed) > 0.08);
  const river = 56 + 1.7 * Math.sin(x / 8) + 0.7 * waves(x, 0, 5, 93);
  if (inRect([34, 54, 2, 2], x, y)) return TERRAIN.fish;
  if (Math.abs(y - river) <= 2.6) return TERRAIN.water;
  if (oval(x, y, 49, 6, 2.6, 1.6) > 0 || oval(x, y, 20, 17, 1.6, 1) > 0) return TERRAIN.water;
  if (channel.includes(tile) || tile === at(20, 18) || inRect([28, 14, 4, 4], x, y)) return TERRAIN.grass;
  if (isClay(clay, x, y)) return TERRAIN.clay;
  if (isClayRim(clay, x, y)) return TERRAIN.rock;
  if (isBeforeClay(clay, x, y) || inRect([0, 22, 15, 13], x, y)) return TERRAIN.grass;
  if (fields.some((field) => inRect(field, x, y))) return TERRAIN.farmland;
  if (patch(oaks, 95)) return plant(tile, TREE.oak);
  if (patch(woods, 97)) return plant(tile, y > 35 ? TREE.pine : TREE.other);
  if (patch(pasture, 99)) return TERRAIN.meadow;
  // The exposed crown stays dry even where it flattens out. Leave grass around the spring.
  if (height[tile] === 3 && Math.hypot(x - 49, y - 6) > 5) return TERRAIN.dry;
  if (height[tile] && waves(x, y, 9, 101) + rough(x, y, 102) > -0.15)
    return tileHash(x, y) % 31 ? TERRAIN.dry : TERRAIN.rock;
  return TERRAIN.grass;
}

for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) height[at(x, y)] = level(x, y);
softenSteps(height, SIZE);
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) terrain[at(x, y)] = land(x, y);

export const FAESULAE: MapDef = {
  key: 'faesulae',
  name: 'The hills near Faesulae',
  size: SIZE,
  height,
  terrain,
  trees,
  start,
  tower,
  channel,
  gate: start[0],
  waterReach: 32,
  waterSupply: 0,
  comfortGoal: Number.POSITIVE_INFINITY,
  modes: ['freePlay'],
  fixed: [
    { kind: 'family', ...family },
    { kind: 'conduit', ...tower },
  ],
  partners: ['pisae', 'cortona'],
  springs: [
    { tile: at(20, 18), water: 44 },
    { tile: at(49, 8), water: 72 },
  ],
  quays: [at(30, 51)],
  sights: {
    homeMeadow: { name: 'The meadow by the road', tile: at(23, 30) },
    oakWood: { name: 'The oaks above the clay', tile: at(14, 12) },
    lowerSpring: { name: 'The spring below the tower', tile: at(20, 18) },
    highSpring: { name: 'The spring on the ridge', tile: at(49, 8) },
    lowFields: { name: 'The fields by the river', tile: at(41, 49) },
    fishing: { name: 'The fish below the pass', tile: at(34, 54) },
    quay: { name: 'The quay below the hills', tile: at(30, 51) },
  },
  places: {
    gate: start[0],
    family: at(family.x + 1, family.y + 1),
    wood: at(13, 14),
    clay: at(6, 21),
    fields: at(29, 33),
    spring: at(49, 6),
    placeA: at(23, 28),
  },
};

// Two small maps to test the rules: one with much water and one with little.
import type { MapDef } from '../../sim/types';
import { tileHash } from '../hash';

const SIZE = 44;
const WATER = 1;
const WOOD = 2;
const TOWER = 3;
type Draw = (x: number, y: number) => number;

interface Plan {
  key: string;
  name: string;
  waterSupply: number;
  comfortGoal: number;
  tower: { x: number; y: number };
  waterReach: number;
  /** The street comes in from the left on this row. */
  gateRow: number;
  height: Draw;
  terrain: Draw;
}

function make({ gateRow, height, terrain, ...rest }: Plan): MapDef {
  const { tower } = rest;
  const start = [0, 1, 2].map((x) => gateRow * SIZE + x);
  const map: MapDef = {
    ...rest,
    size: SIZE,
    height: new Uint8Array(SIZE * SIZE),
    terrain: new Uint8Array(SIZE * SIZE),
    start,
    gate: start[0],
    modes: ['test'],
    fixed: [],
    places: { gate: start[0] },
  };
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      map.height[y * SIZE + x] = height(x, y);
      map.terrain[y * SIZE + x] = terrain(x, y);
    }
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      const tile = (tower.y + j) * SIZE + tower.x + i;
      map.terrain[tile] = TOWER;
      map.height[tile] = 2;
    }
  for (const tile of start) {
    map.terrain[tile] = 0;
    map.height[tile] = 0;
  }
  return map;
}

/** Single trees: one tile in so many. */
const scatter = (x: number, y: number, one: number) => (tileHash(x, y) % one === 0 ? WOOD : 0);
/** Small woods: groups of trees instead of single dots. */
const wood = (x: number, y: number, one: number) =>
  tileHash(x >> 2, y >> 2) % one === 0 && tileHash(x, y) % 4 > 0 ? WOOD : 0;
/** How far a tile lies towards the upper right corner of the terrace map. */
const uphill = (x: number, y: number) => x + (43 - y);

export const TEST_MAPS: MapDef[] = [
  make({
    key: 'valley',
    name: 'The wet valley',
    waterSupply: 40,
    comfortGoal: 800,
    tower: { x: 22, y: 3 },
    waterReach: 28,
    gateRow: 20,
    height: (x, y) => {
      if (y < 6 && x > 14 && x < 31) return 2;
      return y < 8 && x > 12 && x < 33 ? 1 : 0;
    },
    terrain: (x, y) => {
      if (y > 37 + Math.round(Math.sin(x / 6))) return WATER;
      return x > 34 || y < 11 ? wood(x, y, 4) : scatter(x, y, 90);
    },
  }),
  make({
    key: 'terrace',
    name: 'The dry terrace',
    waterSupply: 20,
    comfortGoal: 600,
    tower: { x: 24, y: 14 },
    waterReach: 26,
    gateRow: 34,
    height: (x, y) => {
      if (uphill(x, y) > 52) return 2;
      return uphill(x, y) > 30 ? 1 : 0;
    },
    terrain: (x, y) => {
      if (x > 40 && y > 30) return WATER;
      if (uphill(x, y) % 22 > 18 && x % 9 > 3) return WOOD;
      return wood(x, y, 9) || scatter(x, y, 60);
    },
  }),
];

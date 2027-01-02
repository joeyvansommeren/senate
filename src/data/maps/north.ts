// A map to look at, and not to play: a clearing on a low terrace above a wide slow river, and closed wood as far as one sees. Between the
// terrace and the water lie wet meadows, and an old arm of the river that is marsh now. No list of maps for players has it. Tests and
// tools/shots-north.ts open it. The first northern map for players is step 16 of docs/plan/40-sagas.md.
import type { MapDef } from '../../sim/types';
import { tileHash } from '../hash';
import { TERRAIN } from '../terrain';
import { farFrom, oval, rough, waves } from './shape';

const SIZE = 80;
export const NORTH_ROW = 26;
const at = (x: number, y: number) => y * SIZE + x;

// ---------- the river ----------
const WIDE = 11;
/** Its near bank. It bends slowly, as a river does that has all the time. */
const bankAt = (x: number) => 54 + 3.4 * Math.sin(x / 12 + 0.4) + 0.5 * waves(x, 0, 5, 31);
type Oval = [cx: number, cy: number, rx: number, ry: number];
const ISLANDS: Oval[] = [
  [28, 62, 7, 1.9],
  [57, 57, 6, 1.7],
];
const OLD_ARM: [x: number, y: number][] = [
  [-1, 50],
  [8, 47],
  [18, 48],
  [25, 52],
  [30, 57],
];
/** The edge of the terrace, one step high. */
const edgeAt = (x: number) => 43 + 1.6 * Math.sin(x / 8 + 2);

// ---------- what people cleared ----------
/** They cut it in pieces, each year some more. */
const CLEARED: Oval[] = [
  [18, 27, 22, 13],
  [37, 28, 19, 14],
  [52, 34, 10, 9],
  [2, 26, 10, 5],
];
/** Fields of the large farm. */
const isField = (x: number, y: number) => x >= 51 && x < 60 && y >= 28 && y < 36 && !(x < 55 && y < 31);
/** So that the streets of the test town always find room. */
const isTown = (x: number, y: number) => x >= 3 && x < 50 && y >= 17 && y < 39;

/** The dam on which the street of the test town goes down to the river, and along the old arm. */
const isWay = (x: number, y: number) => (x === 22 && y > 36 && y < 53) || (y === 49 && x > 10 && x < 22);

function groundAt(x: number, y: number): number {
  const river = y - bankAt(x);
  const isIsland = ISLANDS.some((one) => oval(x, y, ...one) + 0.2 * waves(x, y, 3, 32) > 0);
  if (river > 0 && river < WIDE && !isIsland) return TERRAIN.water;
  if (isIsland) return tileHash(x, y) % 3 ? TERRAIN.wood : TERRAIN.meadow;
  if (isField(x, y)) return TERRAIN.farmland;
  if (isTown(x, y)) return TERRAIN.grass;
  const isLow = y > edgeAt(x);
  if (isWay(x, y)) return isLow ? TERRAIN.meadow : TERRAIN.grass;
  if (isLow) {
    if (farFrom(OLD_ARM, x, y) + 0.8 * rough(x, y, 33) < 1.7) return TERRAIN.marsh;
    // Alder along the water and in the wettest hollows. All the rest of the low land is meadow.
    const isAlder = Math.abs(river + 1.5) < 1 ? waves(x, y, 4, 34) > 0 : waves(x, y, 7, 35) > 0.42;
    const isFar = river > WIDE + 2 + 1.5 * waves(x, y, 5, 36);
    return isFar || isAlder ? TERRAIN.wood : TERRAIN.meadow;
  }
  const cleared = Math.max(...CLEARED.map((one) => oval(x, y, ...one)));
  if (cleared + 0.16 * rough(x, y, 37) > 0) return tileHash(x, y) % 37 === 0 ? TERRAIN.wood : TERRAIN.grass;
  // Here and there wind threw some trees down, and grass has come.
  return waves(x, y, 5, 38) > 0.86 ? TERRAIN.meadow : TERRAIN.wood;
}

function makeMap(): MapDef {
  const terrain = new Uint8Array(SIZE * SIZE);
  const height = new Uint8Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      terrain[at(x, y)] = groundAt(x, y);
      height[at(x, y)] = y <= edgeAt(x) ? 1 : 0;
    }
  const start = [0, 1, 2].map((x) => at(x, NORTH_ROW));
  for (const tile of start) terrain[tile] = TERRAIN.grass;
  return {
    key: 'north-test',
    name: 'The clearing',
    land: 'north',
    // Only to look at: snow in every winter.
    weather: { snow: [0, 1] },
    size: SIZE,
    height,
    terrain,
    gate: start[0],
    start,
    tower: { x: 76, y: 2 },
    waterReach: 90,
    waterSupply: 200,
    comfortGoal: Number.POSITIVE_INFINITY,
    modes: ['freePlay'],
    fixed: [],
    places: { gate: start[0] },
  };
}
export const NORTH_TEST = makeMap();

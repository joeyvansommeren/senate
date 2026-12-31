// A map to look at, not to play: every kind of height and water in one place. Three terraces for a town, a rock of six
// levels, mountains with a pass, a lake with an island, water of four widths with falls, and cliffs above the sea.
// Open it with game.open('heights'), see tools/shot.ts.
import type { MapDef } from '../../sim/types';
import { tileHash } from '../hash';
import { TERRAIN } from '../terrain';
import { inRect, oval, type Rect, rough, waves } from './shape';

const SIZE = 96;
const at = (x: number, y: number) => y * SIZE + x;
type Point = [x: number, y: number];
type Oval = [cx: number, cy: number, rx: number, ry: number];

const GATE_ROW = 58;
/** The street from the gate to the top of the town hill. */
const TOWN_STREET: Rect = [0, 57, 24, 3];

// ---------- mountains ----------
const MOUNTAINS: Oval[] = [
  [46, 9, 8.5, 7],
  [57, 12, 5.4, 5.4],
  [31, 7, 4.6, 4],
  [84, 27, 3.4, 3.2],
];
/** Between the mountains there is always room for a street. */
const PASS: Rect = [36, 0, 3, 24];
const isMountain = (x: number, y: number) =>
  !inRect(PASS, x, y) && MOUNTAINS.some((m) => oval(x, y, ...m) + 0.16 * waves(x, y, 4, 71) > 0);

// ---------- water ----------
/** Tiles from a line with corners, and how far along that line, 0 to 1. */
function besideLine(line: Point[], x: number, y: number) {
  let far = Number.POSITIVE_INFINITY;
  let along = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1];
    const [dx, dy] = [line[i][0] - ax, line[i][1] - ay];
    const part = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    const d = Math.hypot(x - ax - part * dx, y - ay - part * dy);
    if (d < far) [far, along] = [d, (i - 1 + part) / (line.length - 1)];
  }
  return { far, along };
}
/** A line that goes tile by tile and never jumps over a corner. */
function brook(corners: Point[]) {
  const tiles = new Set<number>();
  for (let i = 1; i < corners.length; i++) {
    let [x, y] = corners[i - 1];
    const [toX, toY] = corners[i];
    tiles.add(at(x, y));
    while (x !== toX || y !== toY) {
      if (Math.abs(toX - x) > Math.abs(toY - y)) x += Math.sign(toX - x);
      else y += Math.sign(toY - y);
      tiles.add(at(x, y));
    }
  }
  return tiles;
}
/** One tile wide, from the spring under the great mountain. It falls over two steps. */
const BROOK = brook([
  [51, 18],
  [53, 23],
  [51, 28],
  [55, 33],
  [55, 38],
]);
/** Two tiles wide, down to the lake. */
const STREAM: Point[] = [
  [55, 38],
  [59, 42],
  [60, 48],
  [65, 53],
];
/** Two hollows that ran full, so that the shore has bays. */
const LAKE: Oval[] = [
  [66, 60.5, 6.5, 5],
  [71, 56, 6.5, 5.5],
  [77, 61, 7, 5.5],
];
/** More than 0 in the lake. */
const inLake = (x: number, y: number) => {
  const [a, b] = [x + 1.5 * waves(x, y, 4, 83), y + 1.5 * waves(x, y, 4, 84)];
  return Math.max(...LAKE.map((part) => oval(a, b, ...part)));
};
const ISLAND: Oval = [73, 58.5, 2.8, 2.1];
/** Five tiles wide, from the lake to the great river. */
const RIVER: Point[] = [
  [70, 66],
  [66, 72],
  [59, 75],
  [54, 82],
];
/** Ten tiles wide. */
const greatRiver = (x: number) => 86 + 2.4 * Math.sin(x / 13 + 0.6) + 0.8 * waves(x, 0, 6, 72);
const GREAT_ISLANDS: Oval[] = [
  [36, 87.5, 6, 1.7],
  [70, 84.6, 4, 1.5],
];
const coast = (y: number) => 6 + 2.4 * waves(0, y, 8, 73) + 2 * Math.max(0, 1 - Math.abs(y - 22) / 8);

const isIsland = (x: number, y: number) =>
  oval(x, y, ...ISLAND) + 0.2 * waves(x, y, 3, 74) > 0 || GREAT_ISLANDS.some((o) => oval(x, y, ...o) > 0);
const isSea = (x: number, y: number) => x < coast(y) && y < 50;
function isWater(x: number, y: number) {
  if (BROOK.has(at(x, y))) return true;
  if (isIsland(x, y)) return false;
  const [a, b] = [x + 0.9 * waves(x, y, 6, 75), y + 0.9 * waves(x, y, 6, 76)];
  return (
    besideLine(STREAM, x, y).far < 1.05 ||
    inLake(x, y) > 0 ||
    besideLine(RIVER, a, b).far < 2.5 + 0.4 * waves(x, y, 4, 78) ||
    Math.abs(y - greatRiver(x)) < 5 + 0.5 * waves(x, 0, 4, 79)
  );
}

// ---------- height ----------
/** Three wide terraces for a town. */
function townHill(x: number, y: number) {
  const soft = 0.12 * waves(x, y, 6, 80);
  const inOne = (o: Oval) => oval(x, y, ...o) + soft > 0;
  if (inOne([29, 49, 6.4, 5.4])) return 3;
  if (inOne([28, 51, 11.5, 9])) return 2;
  return inOne([27, 52, 16.5, 13]) ? 1 : 0;
}
/** A rock with one steep side: six levels directly above each other in the west, then one step after the other to the
 * east. In the north and in the south all levels fall at once. */
function greatRock(x: number, y: number) {
  const inHill = oval(x, y, 78, 36, 17, 11) + 0.1 * waves(x, y, 5, 81);
  if (inHill <= 0) return 0;
  const fromCliff = x - 69 - 1.4 * waves(0, y, 5, 82) - 0.06 * (y - 36) ** 2;
  if (fromCliff < 0) return 0;
  const fall = Math.floor((x - 74) / 2.8);
  return Math.max(1, 6 - Math.max(0, fall));
}
/** The land under the mountains lies two levels high, and the brook comes down from it. */
function highland(x: number, y: number) {
  if (x < 24 || x > 68) return 0;
  const edge = y + 1.8 * waves(x, y, 7, 83);
  return edge < 24 ? 2 : edge < 31 ? 1 : 0;
}
/** Three levels directly above the sea. */
const seaCliff = (x: number, y: number) =>
  y > 10 && y < 38 && x < 15 + 2 * waves(0, y, 6, 84) && !isSea(x, y)
    ? Math.max(0, Math.min(3, Math.ceil(5 - (x - 6) / 2.6), Math.ceil((y - 10) / 2), Math.ceil((38 - y) / 2)))
    : 0;

function heightAt(x: number, y: number) {
  if (isSea(x, y)) return 0;
  if (inRect(TOWN_STREET, x, y)) return townHill(x, 58);
  return Math.max(townHill(x, y), greatRock(x, y), highland(x, y), seaCliff(x, y));
}

// ---------- what lies on the land ----------
const WOODS: Oval[] = [
  [27, 14, 4, 5],
  [62, 20, 4, 4],
  [47, 21, 5, 2.4],
  [48, 45, 4, 5],
  [88, 52, 6, 8],
  [12, 72, 7, 5],
  [84, 72, 8, 4],
];
const isWood = (x: number, y: number) =>
  WOODS.some((o) => oval(x, y, ...o) + 0.5 * waves(x, y, 3, 85) > 0.1) && tileHash(x, y) % 10 > 0;

function terrainAt(x: number, y: number): number {
  if (isSea(x, y)) return TERRAIN.sea;
  if (isMountain(x, y)) return TERRAIN.mountain;
  if (isWater(x, y)) return TERRAIN.water;
  if (inRect(TOWN_STREET, x, y)) return TERRAIN.grass;
  if (x < coast(y) + 1.6 && y < 50 && !heightAt(x, y)) return TERRAIN.sand;
  // Sand banks at the ends of the islands and in the inner bends.
  if (GREAT_ISLANDS.some((o) => oval(x, y, ...o) > 0 && Math.abs(x - o[0]) > o[2] * 0.45))
    return TERRAIN.sand;
  if (isIsland(x, y)) return tileHash(x, y) % 5 ? TERRAIN.meadow : TERRAIN.wood;
  if (Math.abs(inLake(x, y)) < 0.16 && waves(x, y, 6, 86) > 0.1) return TERRAIN.marsh;
  if (Math.abs(y - greatRiver(x)) < 6.6 && waves(x, y, 6, 87) > 0.35) return TERRAIN.marsh;
  if (isWood(x, y)) return TERRAIN.wood;
  if (x > 60 && x < 90 && y > 24 && y < 48 && rough(x, y, 88) > 0.3) return TERRAIN.dry;
  const single = tileHash(x + 7, y + 3) % 100;
  return single < 2 ? TERRAIN.wood : single < 3 ? TERRAIN.rock : TERRAIN.grass;
}

const height = new Uint8Array(SIZE * SIZE);
const terrain = new Uint8Array(SIZE * SIZE);
for (let y = 0; y < SIZE; y++)
  for (let x = 0; x < SIZE; x++) {
    height[at(x, y)] = heightAt(x, y);
    terrain[at(x, y)] = terrainAt(x, y);
  }
const start = [0, 1, 2].map((x) => at(x, GATE_ROW));

export const HEIGHTS: MapDef = {
  key: 'heights',
  name: 'Heights and waters',
  size: SIZE,
  height,
  terrain,
  gate: start[0],
  start,
  tower: { x: 28, y: 46 },
  waterReach: 40,
  waterSupply: 200,
  comfortGoal: Number.POSITIVE_INFINITY,
  modes: ['test'],
  fixed: [],
  places: { gate: start[0] },
};

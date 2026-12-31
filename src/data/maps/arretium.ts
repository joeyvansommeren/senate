// The valley of Arretium: clay in the west, water in the north-east, wheat south of the river, one ford.
// First the height, then the river, then what grows and lies on the land.
import type { MapDef } from '../../sim/types';
import { tileHash } from '../hash';
import { TERRAIN } from '../terrain';
import { bump, inRect, lineAlong, oval, type Rect, softenSteps, waves } from './shape';

const SIZE = 64;
const at = (x: number, y: number) => y * SIZE + x;

// ---------- the plan ----------
const GATE_ROW = 24;
const FAMILY = { x: 6, y: 21 };
const TOWER = { x: 36, y: 11 };
/** Here the village begins. */
const PLACE_A: Rect = [12, 20, 24, 10];
/** Room for a second village south of the river. */
const PLACE_B: Rect = [47, 47, 14, 10];
/** Between the gate, the family house and place A nothing is in the way of the first streets. */
const FIRST_STREETS: Rect = [0, 20, 12, 11];
const FORD: Rect = [28, 32, 3, 10];
/** The middle of the half circle of a later theatre. Its slope opens to the west. */
const THEATRE = { x: 42, y: 25 };
const SPRING = { x: 56, y: 5 };
const FIELDS: Rect[] = [
  [14, 47, 10, 7],
  [25, 43, 11, 8],
  [37, 45, 8, 9],
  [18, 55, 8, 5],
  [27, 52, 9, 7],
];
/** The corners of the old channel, from the spring to the tower. It never climbs. */
const CHANNEL_CORNERS: [x: number, y: number][] = [
  [55, 6],
  [51, 6],
  [51, 8],
  [45, 8],
  [45, 10],
  [38, 10],
  [38, 11],
];

/** The bed of the old channel, for the picture. The first tile lies beside the spring, the last beside the tower. */
export const ARRETIUM_CHANNEL = lineAlong(CHANNEL_CORNERS, SIZE);
const nearChannel = (x: number, y: number) =>
  ARRETIUM_CHANNEL.some((tile) => Math.abs((tile % SIZE) - x) + Math.abs(Math.floor(tile / SIZE) - y) <= 1);

// ---------- height ----------
/** The ridge in the north. A spur carries the tower, and the land is highest above the spring. */
function ridge(x: number, y: number) {
  const spur = bump(x, 36, 9);
  const edge = y + 1.6 * waves(x, y, 7, 1);
  if (edge < 1 + 8 * bump(x, 58, 17)) return 3;
  if (edge < 7 + 2 * Math.sin(x / 6) + 7 * spur - 7 * bump(x, 0, 12)) return 2;
  return edge < 14 + 1.5 * Math.sin(x / 5 + 2) + 4 * spur - 3 * bump(x, 0, 14) ? 1 : 0;
}
/** Wide steps in a half circle, as if made for seats. They sink to the river in the south. */
function theatreSlope(x: number, y: number) {
  // Without these two the half circle would end in straight walls.
  const pastTheEnds = 1.6 * Math.max(0, y - 29) + 1.2 * Math.max(0, 46 - x);
  const far = Math.hypot(x - THEATRE.x, (y - THEATRE.y) * 1.1) - pastTheEnds + 0.7 * waves(x, y, 5, 8);
  return far < 7 ? 0 : far < 11 ? 1 : far < 15 ? 2 : 3;
}
/** A low hill above the ford, and the hills behind the fields. */
function smallHills(x: number, y: number) {
  const soft = 0.25 * waves(x, y, 5, 2);
  if (oval(x, y, 18, 33.6, 6.2, 3.6) + 0.35 * waves(x, y, 3, 9) > 0) return 1;
  const south = Math.max(oval(x, y, 3, 60, 13, 11), oval(x, y, 40, 66, 22, 7)) + soft;
  return south > 0.45 ? 2 : south > 0 ? 1 : 0;
}
/** The clay bank is a foot of the ridge. */
const clayAt = (x: number, y: number) => oval(x, y, 4.5, 14.5, 5.6, 5) + 0.3 * waves(x, y, 3, 3);

/** The bank rises to the ridge behind it. Its foot lies low, so that a pit can stand beside it. */
const isClayHill = (x: number, y: number) =>
  oval(x, y, 4, 12, 5.4, 5.8) + 0.4 * waves(x + 1, y, 2.5, 10) > 0.1;

// ---------- river ----------
function isRiver(x: number, y: number) {
  const middle = 39.4 - 3 * Math.cos((x - 29) / 8.5) + 1.3 * Math.sin(x / 4.2 + 1.2);
  const half = 2 + 0.7 * waves(x, 0, 5, 4) - 0.5 * bump(x, 29, 6);
  return Math.abs(y - middle) <= half;
}
/** The spring fills a small pool, and a brook takes the rest out of the valley. */
const isSpring = (x: number, y: number) =>
  oval(x, y, SPRING.x + 0.5, SPRING.y - 0.5, 2.1, 1.7) > 0 || (x > 57 && y === (x < 61 ? 4 : 5));

// ---------- what lies on the land ----------
const WOODS: [cx: number, cy: number, rx: number, ry: number][] = [
  [15, 9, 8, 5],
  [27, 5, 8, 5],
  [45, 3, 6, 3],
  [60, 11, 5, 5],
  [5, 34, 6, 4],
  [59, 34, 5, 4],
  [62, 23, 3, 7],
  [44, 34, 5, 2],
  [12, 44, 4, 2],
  [5, 57, 8, 8],
  [40, 62, 12, 3],
];
function isWood(x: number, y: number) {
  const inside = Math.max(...WOODS.map((wood) => oval(x, y, ...wood)));
  const clearing = waves(x, y, 4, 5) > 0.45;
  return inside + 0.45 * waves(x, y, 3, 6) > 0.12 && !clearing && tileHash(x, y) % 9 > 0;
}
/** Fields are blocks with soft corners. */
const isField = (x: number, y: number) =>
  FIELDS.some((field) => {
    const [fx, fy, w, h] = field;
    const corner = Math.min(x - fx, fx + w - 1 - x) + Math.min(y - fy, fy + h - 1 - y);
    return inRect(field, x, y) && corner + 2.2 * waves(x, y, 3, 7) > 0.8;
  });

const isCalm = (x: number, y: number) =>
  inRect(FIRST_STREETS, x, y) ||
  inRect(PLACE_A, x, y, 1) ||
  inRect(PLACE_B, x, y) ||
  inRect(FORD, x, y, 2) ||
  inRect([TOWER.x, TOWER.y, 2, 2], x, y, 2) ||
  inRect([THEATRE.x - 2, 16, 17, 16], x, y) ||
  FIELDS.some((field) => inRect(field, x, y, 1)) ||
  nearChannel(x, y);

function terrainAt(x: number, y: number): number {
  if (isRiver(x, y)) return inRect(FORD, x, y) ? TERRAIN.ford : TERRAIN.water;
  if (isSpring(x, y)) return TERRAIN.water;
  if (inRect(FIRST_STREETS, x, y) || inRect(PLACE_A, x, y)) return TERRAIN.grass;
  if (clayAt(x, y) > 0) return TERRAIN.clay;
  if (isField(x, y)) return TERRAIN.farmland;
  if (isCalm(x, y)) return TERRAIN.grass;
  if (isWood(x, y)) return TERRAIN.wood;
  const single = tileHash(x + 7, y + 3) % 130;
  if (single < 3) return TERRAIN.wood;
  return single < 5 ? TERRAIN.rock : TERRAIN.grass;
}

function heightAt(x: number, y: number) {
  const isFlat =
    inRect(FIRST_STREETS, x, y) ||
    inRect(PLACE_A, x, y, 1) ||
    inRect(PLACE_B, x, y, 1) ||
    FIELDS.some((field) => inRect(field, x, y, 1));
  if (isFlat || isRiver(x, y)) return 0;
  if (isSpring(x, y)) return 3;
  const land = Math.max(ridge(x, y), theatreSlope(x, y), smallHills(x, y), isClayHill(x, y) ? 1 : 0);
  // The channel needs a dam where the ridge is low: water does not climb.
  return nearChannel(x, y) ? Math.max(2, land) : land;
}

const height = new Uint8Array(SIZE * SIZE);
const terrain = new Uint8Array(SIZE * SIZE);
for (let y = 0; y < SIZE; y++)
  for (let x = 0; x < SIZE; x++) {
    height[at(x, y)] = heightAt(x, y);
    terrain[at(x, y)] = terrainAt(x, y);
  }
softenSteps(height, SIZE);

const start = [0, 1, 2].map((x) => at(x, GATE_ROW));

export const ARRETIUM: MapDef = {
  key: 'arretium',
  name: 'Arretium',
  size: SIZE,
  height,
  terrain,
  gate: start[0],
  start,
  tower: TOWER,
  waterReach: 32,
  waterSupply: 0,
  comfortGoal: Number.POSITIVE_INFINITY,
  modes: ['story'],
  channel: ARRETIUM_CHANNEL,
  fixed: [
    { kind: 'family', ...FAMILY },
    { kind: 'conduit', ...TOWER },
  ],
  places: {
    gate: start[0],
    family: at(FAMILY.x + 1, FAMILY.y + 1),
    clay: at(6, 17),
    wood: at(15, 11),
    ford: at(29, 36),
    fields: at(30, 46),
    spring: at(SPRING.x, SPRING.y),
    placeA: at(23, GATE_ROW),
  },
};

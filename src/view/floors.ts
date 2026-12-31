// Floors of beautiful things: the paving of a square, the gravel below a pergola, and the water of basins. They lie flat,
// so tiles.ts draws them with the ground. All other parts stand between the buildings, see pieces.ts.
import type { Container, Sprite } from 'pixi.js';
import { PIECES, type PieceKind } from '../data/beauty';
import { tileHash } from '../data/hash';
import { MOTION } from '../data/look';
import { conditionOf } from '../sim/beauty';
import { pieceAt, piecesOf } from '../sim/beautyLayout';
import { inside, neighbours, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import { sprite } from './art';
import { middleOf, type Point, TILE_X, TILE_Y, turned } from './camera';
import { pictureSide } from './tiles';
import type { View } from './view';

/** What lies on a tile. 1 to 3 are the patterns of a square. */
const NONE = 0;
const PATTERNS = 3;
const GRAVEL = 4;
const POOL = 5;
const DRY_POOL = 6;
/** From here on a street has stones, see state.roads. */
const PAVED = 3;
/** Pictures of one floor that differ a little: clean, and with worn places. */
const WORN = [0, 1, 0, 0, 1, 0, 2, 0, 0, 1, 0];
/** The middle of a large square has another pattern: pale slabs, or crushed brick where the square has slabs. */
const MIDDLE = [3, 3, 1];
/** The middle begins so many tiles from the edge, in a square of at least five by five. */
const middleFrom = (deepest: number) => (deepest < 2 ? Number.POSITIVE_INFINITY : Math.ceil(deepest / 2));

/** These stand on the paving when it goes on beside them. A bed has its own soil. */
const ON_PAVING: PieceKind[] = [
  'urn',
  'bench',
  'plane',
  'cypress',
  'almond',
  'kerb',
  'crossroads',
  'offering',
  'figure',
  'trophy',
  'trough',
  'fruitPot',
];

/** A tile with an edge on two sides that face each other. */
export const TOO_NARROW = [5, 7, 10, 11, 13, 14, 15];

interface Floors {
  revision: number;
  floors: Uint8Array;
  /** 1 on the tiles in the middle of a large square. */
  middle: Uint8Array;
}
const known = new WeakMap<Town, Floors>();
/** For a look at pieces that are not there: see drawPlan() in pieces.ts. */
export const forgetFloors = (t: Town) => known.delete(t);
export const floorsOf = (t: Town) => layFloors(t).floors;
function layFloors(t: Town): Floors {
  const old = known.get(t);
  if (old?.revision === t.revision) return old;
  const floors = new Uint8Array(t.map.terrain.length);
  const middle = new Uint8Array(floors.length);
  const laid = { revision: t.revision, floors, middle };
  known.set(t, laid);
  const paved: number[] = [];
  for (const p of piecesOf(t)) {
    if (p.kind === 'paving') paved.push(p.tile);
    else if (p.kind === 'pool') floors[p.tile] = conditionOf(t, p) === 'dry' ? DRY_POOL : POOL;
    else if (p.kind === 'pergola' && !t.state.roads[p.tile]) floors[p.tile] = GRAVEL;
  }
  // One square has one pattern, and goes on below everything that stands on it.
  for (const first of paved.sort((a, b) => a - b)) {
    if (floors[first]) continue;
    const pattern = 1 + (tileHash(...xyOf(t, first)) % PATTERNS);
    const square = [first];
    floors[first] = pattern;
    for (const tile of square) {
      if (pieceAt(t, tile)?.kind !== 'paving') continue;
      for (const next of neighbours(t, tile)) {
        const kind = pieceAt(t, next)?.kind;
        if (floors[next] || !kind || (kind !== 'paving' && !ON_PAVING.includes(kind))) continue;
        floors[next] = pattern;
        square.push(next);
      }
    }
    if (isGardenPath(t, square)) for (const tile of square) floors[tile] = GRAVEL;
    else markMiddle(t, square, middle);
  }
  return laid;
}

const AROUND = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy]));

/** A way of one tile wide beside beds or a hedge has gravel. */
function isGardenPath(t: Town, square: number[]) {
  const tiles = new Set(square);
  const { size } = t.map;
  const isWide = square.some((i) => tiles.has(i + 1) && tiles.has(i + size) && tiles.has(i + size + 1));
  return (
    !isWide &&
    square.some((i) =>
      neighbours(t, i).some((next) => {
        const kind = pieceAt(t, next)?.kind;
        return !!kind && !tiles.has(next) && PIECES[kind].family === 'garden';
      }),
    )
  );
}

/** Peels the square from its edge, one ring of tiles at a time, to find its middle. */
function markMiddle(t: Town, square: number[], middle: Uint8Array) {
  const depth = new Map<number, number>();
  let left = square;
  let ring = 0;
  for (; left.length; ring++) {
    const rest = new Set(left);
    const isInside = (tile: number) => {
      const [x, y] = xyOf(t, tile);
      return AROUND.every(([dx, dy]) => inside(t, x + dx, y + dy) && rest.has(tileAt(t, x + dx, y + dy)));
    };
    const inner = left.filter(isInside);
    const kept = new Set(inner);
    for (const tile of left) if (!kept.has(tile)) depth.set(tile, ring);
    left = inner;
  }
  const from = middleFrom(ring - 1);
  for (const [tile, deep] of depth) if (deep >= from) middle[tile] = 1;
}

/** The pattern of the square on this tile, from 0 on, or -1. */
export function squareOn(t: Town, tile: number) {
  const floor = floorsOf(t)[tile];
  return floor > NONE && floor <= PATTERNS ? floor - 1 : -1;
}

/** A picture that goes round, see "moving" in scenery.ts. */
type Moving = { sprite: Sprite; frames: string[]; time: number; start: number };

/** Draws the floor of this tile, and says if there is one. */
export function drawFloor(v: View, t: Town, to: Container, tile: number, moving: Moving[]) {
  const floors = floorsOf(t);
  const floor = floors[tile];
  if (!floor) return false;
  const [x, y] = xyOf(t, tile);
  const [cx, cy] = middleOf(v, t, tile);
  const flat = (name: string) => to.addChild(sprite(name, cx - TILE_X, cy - TILE_Y));
  const { closed, corners } = edgesOf(v, t, x, y, (other) =>
    floor >= POOL ? floors[other] >= POOL : floors[other] === floor,
  );
  const worn = WORN[tileHash(x + 3, y + 11) % WORN.length];
  if (floor === POOL || floor === DRY_POOL) {
    drawPool(v, t, to, tile, floor === DRY_POOL, closed, corners, moving);
    return true;
  }
  if (floor === GRAVEL) {
    flat(`gravelfloor_${worn}`);
    if (closed) flat(`gravelkerb_${closed}`);
    for (let k = 0; k < 4; k++) if (corners & (1 << k)) flat(`gravelcorner_${k}`);
    return true;
  }
  const { middle } = layFloors(t);
  const pattern = middle[tile] ? MIDDLE[floor - 1] : floor - 1;
  flat(`square_${pattern}_${worn}`);
  if (middle[tile]) {
    const field = edgesOf(v, t, x, y, (other) => !!middle[other]);
    if (field.closed) flat(`innerband_${field.closed}`);
    for (let k = 0; k < 4; k++) if (field.corners & (1 << k)) flat(`innerbandcorner_${k}`);
  }
  // A border inside its edge makes a floor of it, and not a field of bricks. A path is too narrow.
  if (closed && !TOO_NARROW.includes(closed)) flat(`band_${closed}`);
  if (!closed) for (let k = 0; k < 4; k++) if (corners & (1 << k)) flat(`bandcorner_${k}`);
  // The middle of a square has a ring of white stones round it.
  const kind = pieceAt(t, tile)?.kind;
  if (kind && kind !== 'paving' && PIECES[kind].centre && !closed) flat(`ring_${pattern}`);
  // A paved street has a kerb of its own.
  let kerb = closed;
  for (let k = 0; k < 4; k++) {
    const [dx, dy] = pictureSide(v, k);
    if (inside(t, x + dx, y + dy) && t.state.roads[tileAt(t, x + dx, y + dy)] >= PAVED) kerb &= ~(1 << k);
  }
  if (kerb) flat(`kerb_${kerb}`);
  for (let k = 0; k < 4; k++) if (corners & (1 << k)) flat(`corner_${k}`);
  return true;
}

/** Does the path on this tile end on this side, at a square or a street? A wide stone lies there. A path is a street or a
 * way of gravel, one tile wide where it ends. */
export function isPathEnd(t: Town, path: number, [dx, dy]: Point) {
  const [x, y] = xyOf(t, path);
  const floors = floorsOf(t);
  const what = (i: number, j: number) => {
    if (!inside(t, i, j)) return 'land';
    const at = tileAt(t, i, j);
    if (floors[at] > NONE && floors[at] <= PATTERNS) return 'square';
    if (floors[at] === GRAVEL) return 'gravel';
    return t.state.roads[at] && !floors[at] ? 'street' : 'land';
  };
  const [here, there] = [what(x, y), what(x + dx, y + dy)];
  if (here === 'land' || here === 'square' || there === 'land' || there === here) return false;
  const next = tileAt(t, x + dx, y + dy);
  if (t.map.height[next] !== t.map.height[path] || (t.state.roads[next] && t.state.roads[path])) return false;
  return what(x + dy, y + dx) !== here && what(x - dy, y - dx) !== here;
}

/** Bit k = the floor ends on side k of the picture, or it has an inside corner between side k and the next one. */
function edgesOf(v: View, t: Town, x: number, y: number, isSame: (tile: number) => boolean) {
  const goesOn = ([dx, dy]: Point) => inside(t, x + dx, y + dy) && isSame(tileAt(t, x + dx, y + dy));
  const sides = [0, 1, 2, 3].map((k) => pictureSide(v, k));
  const open = sides.map(goesOn);
  let [closed, corners] = [0, 0];
  for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4;
    const [p, q] = [sides[k], sides[next]];
    if (!open[k]) closed |= 1 << k;
    else if (open[next] && !goesOn([p[0] + q[0], p[1] + q[1]])) corners |= 1 << k;
  }
  return { closed, corners };
}

/** Lilies grow on some tiles of a basin, and bloom in summer. */
const LILIES = { open: 4.6, close: 8.8 };
function drawPool(
  v: View,
  t: Town,
  to: Container,
  tile: number,
  isDry: boolean,
  closed: number,
  corners: number,
  moving: Moving[],
) {
  const [x, y] = xyOf(t, tile);
  const [cx, cy] = middleOf(v, t, tile);
  const chance = tileHash(x + 17, y + 5);
  const stand = (name: string) => to.addChild(sprite(name, cx, cy));
  if (isDry) to.addChild(sprite(`pooldry_${chance % 5 ? 0 : 1}`, cx - TILE_X, cy - TILE_Y));
  else {
    const [a, b] = turned(x + 0.5, y + 0.5, t.map.size, v.turn).map((n) => Math.floor(n) % 2);
    const frames = [0, 1, 2, 3].map((n) => `pool_${n}_${a}_${b}`);
    const water = to.addChild(sprite(frames[0], cx - TILE_X, cy - TILE_Y));
    // All tiles of one basin move together, so its water has no seams.
    moving.push({ sprite: water, frames, time: MOTION.basin, start: 0 });
    const { place } = v.ground;
    if (chance % 3 === 0)
      stand(`lilies_${place > LILIES.open && place < LILIES.close ? 2 : 1}_${(chance >>> 4) % 2}_0`);
  }
  // Side k of the picture is the front of a picture with this number. The two far sides come first.
  const front = (k: number) => (k + 3) % 4;
  for (const k of [2, 3, 0, 1]) if (closed & (1 << k)) stand(`poolrim_1_${k > 1 ? 1 : 0}_${front(k)}`);
  for (let k = 0; k < 4; k++) if (corners & (1 << k)) stand(`poolcorner_1_0_${k}`);
}

// The shape of the ground, in pixels above level 0. The rules know only the level of each tile. Here that becomes land:
// soft slopes and cliffs where nobody builds, straight walls beside paved streets and buildings, and streets that climb.
// Everything is worked out on the map and not in the picture, so a hill is the same hill from all four sides.

import type { PieceKind } from '../data/beauty';
import { type Fronted, sidesOf } from '../data/footprint';
import { isTemple } from '../data/gods';
import { isGreat } from '../data/greatWorks';
import { tileHash } from '../data/hash';
import { BUILDABLE, TERRAIN } from '../data/terrain';
import { piecesOf, pieceTiles } from '../sim/beautyLayout';
import { crossingAt } from '../sim/crossingLine';
import { isOnSlope, lowestUnder } from '../sim/greatGround';
import { greatsOf, isStaked } from '../sim/greatWorks';
import { tilesOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Kind, MapDef } from '../sim/types';
import { aqueductsOf, isCleared } from './aqueductPlan';
import { LEVEL, TILE_X, TILE_Y } from './camera';
import { deckAt, rampFoot, rampSide } from './decks';
import { ditchLines } from './ditchLook';
import { floorsOf } from './floors';
import { isWet } from './moods';
import { mountainsOf } from './mountains';
import { inPit, type PitLand, pitAt, pitLandOf } from './pitShape';
import { type TheatreGround, theatreGrounds, theatreHeight } from './theatreGround';

/** Pieces that need no flat ground. */
const TREE_PIECES: PieceKind[] = ['kerb', 'cypress', 'almond', 'plane'];
/** What holds the ground of a tile at its sides. */
export const HOLD = { soft: 0, rubble: 1, wall: 2, stone: 3 } as const;
/** The old water channel is a way too. In Shape.road it has this number, after the three kinds of streets. */
export const CHANNEL = 4;
/** These lie in the land as it is. All other buildings stand on a wall where the ground falls away. */
const SOFT_KINDS: Kind[] = ['farm', 'beans', 'claypit', 'sheep', 'pigs', 'forester', 'landing'];

/** So far a street may lie from its own ground, in levels. Beside a house less, because of its door. */
const FROM_GROUND = 0.5;
const BESIDE_HOUSE = 0.3;
const SMOOTH_ROUNDS = 8;

/** The sides of a tile on the map: +x, +y, -x, -y. */
const SIDES = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

export interface Shape {
  size: number;
  level: Uint8Array;
  /** See HOLD. */
  hold: Uint8Array;
  road: Uint8Array;
  /** 1 where the ground is not simply flat: a step, a street that climbs, or a mountain. */
  isUneven: Uint8Array;
  /** 1 for water, and for land that the line of the bank crosses. */
  isShore: Uint8Array;
  /** 1 for tiles that land.ts draws: flat up to their sides, or water, because that moves. */
  isExact: Uint8Array;
  /** The level in the middle of a street, and at each of its four sides. NaN = no street goes on there. */
  middle: Float32Array;
  sides: Float32Array;
  /** 1 where a street climbs. */
  climbs: Uint8Array;
  mountain?: ReturnType<typeof mountainsOf>;
  /** The tiles of a theatre whose seats lie on the ground itself. */
  theatre?: Map<number, TheatreGround>;
  /** The tiles from which somebody cuts the rock, see pitShape.ts. */
  pit?: PitLand;
}

const shapes = new WeakMap<
  Town,
  { revision: number; roads: ArrayLike<number>; pit?: PitLand; shape: Shape }
>();
export function shapeOf(t: Town): Shape {
  const known = shapes.get(t);
  const { roads } = t.state;
  const pit = pitLandOf(t);
  if (known?.revision === t.revision && known.roads === roads && known.pit === pit) return known.shape;
  const shape = findShape(t, roads);
  shapes.set(t, { revision: t.revision, roads, pit, shape });
  return shape;
}

/** What never changes on a map: where its land is uneven, before anybody builds. */
const lands = new WeakMap<MapDef, Pick<Shape, 'isUneven' | 'isShore' | 'mountain'>>();
function landOf(map: MapDef) {
  const known = lands.get(map);
  if (known) return known;
  const { size, height: level, terrain } = map;
  const isUneven = new Uint8Array(size * size);
  const isShore = new Uint8Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const tile = y * size + x;
      let isLowest = true;
      let isBeside = isWet(terrain[tile]);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const [nx, ny] = [x + dx, y + dy];
          if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
          const next = ny * size + nx;
          if (level[next] !== level[tile] || terrain[next] === TERRAIN.mountain) isUneven[tile] = 1;
          if (level[next] < level[tile]) isLowest = false;
          if (isWet(terrain[next]) && level[next] === level[tile]) isBeside = true;
        }
      // On the lowest ground around no corner of the flat tile can stand out over a cliff.
      const isGrass = BUILDABLE.includes(terrain[tile]);
      if (isWet(terrain[tile]) || (isBeside && isLowest && isGrass)) isShore[tile] = 1;
    }
  const mountain = terrain.includes(TERRAIN.mountain) ? mountainsOf(map) : undefined;
  const land = { isUneven, isShore, mountain };
  lands.set(map, land);
  return land;
}

type Plot = Fronted & { x: number; y: number };
/** Who builds a great work on a slope first cuts the hill away to the low ground. As long as there are only stakes, it is a slope. */
const hillsCut = (t: Town, planned?: Plot): Plot[] =>
  [...greatsOf(t).filter((b) => !isStaked(b)), ...(planned && isGreat(planned.kind) ? [planned] : [])].filter(
    (b) => isOnSlope(t.map, b),
  );
function levelsWithout(t: Town, cuts: Plot[]) {
  const level = t.map.height.slice();
  for (const b of cuts) {
    const low = lowestUnder(t.map, b);
    for (const tile of tilesOf(t, b)) level[tile] = low;
  }
  return level;
}
/** The cut makes new steps round the plot, and takes away those that were on it. */
function lookAgain({ size, terrain }: MapDef, level: ArrayLike<number>, b: Plot, isUneven: Uint8Array) {
  const [wide, deep] = sidesOf(b);
  for (let y = Math.max(0, b.y - 1); y < Math.min(size, b.y + deep + 1); y++)
    for (let x = Math.max(0, b.x - 1); x < Math.min(size, b.x + wide + 1); x++) {
      const tile = y * size + x;
      let isStep = false;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(size - 1, y + 1); ny++)
        for (let nx = Math.max(0, x - 1); nx <= Math.min(size - 1, x + 1); nx++) {
          const next = ny * size + nx;
          if (level[next] !== level[tile] || terrain[next] === TERRAIN.mountain) isStep = true;
        }
      isUneven[tile] = isStep ? 1 : 0;
    }
}

/** "roads" may also hold streets that the player only plans, and "planned" is a building that is not there yet. */
export function findShape(
  t: Town,
  roads: ArrayLike<number>,
  planned?: Fronted & { x: number; y: number },
): Shape {
  const { size, terrain, channel = [] } = t.map;
  const count = size * size;
  const land = landOf(t.map);
  const cuts = hillsCut(t, planned);
  const level = cuts.length ? levelsWithout(t, cuts) : t.map.height;
  const hold = new Uint8Array(count);
  const road = new Uint8Array(count);
  const middle = Float32Array.from(level);
  const sides = new Float32Array(count * 4).fill(Number.NaN);
  const climbs = new Uint8Array(count);
  const isUneven = land.isUneven.slice();
  for (const b of cuts) lookAgain(t.map, level, b, isUneven);
  const streets: number[] = [];
  /** Streets with exactly two ways. */
  const runs: number[] = [];
  for (let tile = 0; tile < count; tile++) {
    if (!roads[tile] || terrain[tile] === TERRAIN.ford) continue;
    const part = crossingAt(t, tile);
    if (part?.water || rampFoot(t, tile) !== undefined) {
      // The way over a bridge is a picture of its own (crossings.ts). Its ramp stands on level ground.
      if (!part?.water) hold[tile] = HOLD.rubble;
      continue;
    }
    road[tile] = roads[tile];
    streets.push(tile);
    if (road[tile] > 1) hold[tile] = road[tile] >= 3 ? HOLD.stone : HOLD.wall;
  }
  for (const b of t.state.blds) {
    // Stakes and a cord change nothing: it stays a meadow.
    if (SOFT_KINDS.includes(b.kind) || isStaked(b)) continue;
    const own = isTemple(b.kind) || b.q > 1 ? HOLD.stone : HOLD.wall;
    for (const tile of tilesOf(t, b)) hold[tile] = own;
  }
  const theatre = theatreGrounds(t, planned);
  for (const tile of theatre?.keys() ?? []) {
    hold[tile] = HOLD.soft;
    isUneven[tile] = 1;
  }
  // Gardens and squares need flat ground up to their edge, as buildings do. Trees grow on a natural slope.
  const floors = floorsOf(t);
  for (const p of piecesOf(t)) {
    if (p.across !== undefined || (TREE_PIECES.includes(p.kind) && !floors[p.tile])) continue;
    for (const tile of pieceTiles(t, p)) if (!roads[tile]) hold[tile] = HOLD.wall;
  }
  if (planned && !SOFT_KINDS.includes(planned.kind))
    for (const tile of tilesOf(t, planned)) hold[tile] = HOLD.wall;
  for (const tile of channel) hold[tile] = Math.max(hold[tile], HOLD.rubble);
  // Piers need level ground under both feet.
  for (const plan of aqueductsOf(t))
    if (isCleared(plan)) for (const tile of plan.line) hold[tile] = Math.max(hold[tile], HOLD.rubble);
  for (const tile of streets) {
    const [x, y] = [tile % size, Math.floor(tile / size)];
    let ways = 0;
    for (let k = 0; k < 4; k++) {
      const [nx, ny] = [x + SIDES[k][0], y + SIDES[k][1]];
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const next = ny * size + nx;
      if (!roads[next] || terrain[next] === TERRAIN.ford) continue;
      const foot = rampFoot(t, next);
      if (Math.abs((foot ?? level[next]) - level[tile]) > 1 || crossingAt(t, next)?.water) continue;
      const [dx, dy] = SIDES[k];
      sides[tile * 4 + k] =
        foot === undefined ? (level[next] + level[tile]) / 2 : rampSide(t, next, -dx, -dy);
      ways++;
    }
    if (ways === 2) runs.push(tile);
  }
  // The old channel and the ditches go down as softly as a street: water does not jump.
  layChannel(channel);
  for (const { tiles } of ditchLines(t)) layChannel(tiles);
  layRamps();
  function layChannel(line: number[]) {
    line.forEach((tile, i) => {
      if (roads[tile]) return;
      road[tile] = CHANNEL;
      streets.push(tile);
      let ways = 0;
      for (const next of [line[i - 1], line[i + 1]]) {
        if (next === undefined || roads[next] || Math.abs(level[next] - level[tile]) > 1) continue;
        const k = SIDES.findIndex(([dx, dy]) => tile + dx + dy * size === next);
        if (k < 0) continue;
        sides[tile * 4 + k] = (level[next] + level[tile]) / 2;
        ways++;
      }
      if (ways === 2) runs.push(tile);
    });
  }
  /** A street that only goes on climbs slowly, over several tiles: it lies a little above the low ground and cuts a
   * little into the high ground. Where streets meet and where they end it lies on its ground, and so near to those it
   * must climb in one step. */
  function layRamps() {
    const isBesideHouse = (tile: number) =>
      SIDES.some(([dx, dy]) => t.buildingAt[tile + dx + dy * size] > 0) ? BESIDE_HOUSE : FROM_GROUND;
    const free = runs.map(isBesideHouse);
    for (let round = 0; round < SMOOTH_ROUNDS; round++) {
      runs.forEach((tile, i) => {
        let sum = 0;
        for (let k = 0; k < 4; k++) if (!Number.isNaN(sides[tile * 4 + k])) sum += sides[tile * 4 + k] / 2;
        const own = level[tile];
        middle[tile] = Math.min(own + free[i], Math.max(own - free[i], sum));
      });
      for (const tile of runs)
        for (let k = 0; k < 4; k++) {
          if (Number.isNaN(sides[tile * 4 + k])) continue;
          const next = tile + SIDES[k][0] + SIDES[k][1] * size;
          if (rampFoot(t, next) !== undefined) continue;
          const half = (middle[tile] + middle[next]) / 2;
          sides[tile * 4 + k] = half;
          sides[next * 4 + ((k + 2) % 4)] = half;
        }
    }
    for (const tile of streets) {
      for (let k = 0; k < 4; k++) {
        const side = sides[tile * 4 + k];
        if (Number.isNaN(side) || Math.abs(side - level[tile]) < 0.02) continue;
        climbs[tile] = isUneven[tile] = 1;
      }
      // The land beside a street that lies higher or lower must reach up or down to it.
      if (climbs[tile])
        for (const [dx, dy] of SIDES)
          if (tile + dx + dy * size in isUneven) isUneven[tile + dx + dy * size] = 1;
    }
  }
  const pit = pitLandOf(t);
  // Not uneven, but relief.ts draws it: rock that breaks through the turf.
  pit?.field.forEach((is, tile) => {
    if (is) isUneven[tile] = 1;
  });
  const isExact = Uint8Array.from(isUneven, (uneven, tile) =>
    !uneven || (hold[tile] && !climbs[tile]) || (land.isShore[tile] && !climbs[tile]) ? 1 : 0,
  );
  return {
    size,
    level,
    hold,
    road,
    isUneven,
    isShore: land.isShore,
    isExact,
    middle,
    sides,
    climbs,
    mountain: land.mountain,
    theatre,
    pit,
  };
}

// ---------- the slope of a cliff ----------
/** A slope is told by a number from 0 (the low ground) over 0.5 (the side of the tile) to 1 (the high ground). */
const FOOT = 0.3;
const ROCK = 0.45;
const LIP = 0.555;
const TOP = 0.66;
/** The part of the height that the foot and the lip take. */
const FOOT_HIGH = 0.11;
const LIP_HIGH = 0.06;
export function rise(s: number) {
  if (s <= FOOT) return 0;
  if (s >= TOP) return 1;
  if (s < ROCK) {
    const p = (s - FOOT) / (ROCK - FOOT);
    return FOOT_HIGH * p * p;
  }
  if (s < LIP) return FOOT_HIGH + ((1 - FOOT_HIGH - LIP_HIGH) * (s - ROCK)) / (LIP - ROCK);
  const p = (TOP - s) / (TOP - LIP);
  return 1 - LIP_HIGH * p * p;
}

// ---------- waves that make a line look natural ----------
const FINE = 12;
const REPEAT = 32;
const WAVE_SIZE = FINE * REPEAT;
let wobbles: Float32Array | undefined;
/** The farthest that the waves go from 0. */
let widest = 0;
/** So many waves over the length of the pattern, and how strong they are. */
const WAVES: [count: number, much: number][] = [
  [12, 0.8],
  [29, 0.5],
  [64, 0.24],
  [128, 0.16],
];
function makeWobbles() {
  const grid = new Float32Array(WAVE_SIZE * WAVE_SIZE);
  WAVES.forEach(([count, much], n) => {
    // Every wave fits into the pattern, so the last one goes on in the first.
    const table = Float32Array.from(
      { length: count * count },
      (_, i) =>
        ((tileHash((i % count) + n * 131, Math.floor(i / count) + 50 + n * 57) % 1024) / 1023) * 2 - 1,
    );
    const places = Array.from({ length: WAVE_SIZE }, (_, i) => {
      const at = (i * count) / WAVE_SIZE;
      const first = Math.floor(at);
      return [first, (first + 1) % count, soft(at - first)];
    });
    for (let j = 0; j < WAVE_SIZE; j++) {
      const [j0, j1, g] = places[j];
      for (let i = 0; i < WAVE_SIZE; i++) {
        const [i0, i1, f] = places[i];
        const upper = table[j0 * count + i0] * (1 - f) + table[j0 * count + i1] * f;
        const lower = table[j1 * count + i0] * (1 - f) + table[j1 * count + i1] * f;
        grid[j * WAVE_SIZE + i] += much * (upper * (1 - g) + lower * g);
      }
    }
  });
  for (const n of grid) widest = Math.max(widest, Math.abs(n));
  return grid;
}
/** Between -1 and 1, soft. */
export function wobble(x: number, y: number) {
  wobbles ??= makeWobbles();
  const [px, py] = [(x + REPEAT) * FINE, (y + REPEAT) * FINE];
  const [i, j] = [Math.floor(px), Math.floor(py)];
  const [f, g] = [px - i, py - j];
  const [i0, i1] = [i % WAVE_SIZE, (i + 1) % WAVE_SIZE];
  const [j0, j1] = [(j % WAVE_SIZE) * WAVE_SIZE, ((j + 1) % WAVE_SIZE) * WAVE_SIZE];
  const w = wobbles;
  return (w[j0 + i0] * (1 - f) + w[j0 + i1] * f) * (1 - g) + (w[j1 + i0] * (1 - f) + w[j1 + i1] * f) * g;
}

// ---------- the height of a point ----------
/** What pointAt found out besides the height. */
export const found = {
  tile: 0,
  /** How many levels fall here, and the level at the foot of that. */
  drop: 0,
  base: 0,
  /** Is this the surface of a street that climbs? */
  isRamp: false,
  /** Pixels of mountain above the ground. */
  rock: 0,
};
/** The levels of one cliff lean back a little, each above the other. */
const LEAN = 0.016;
const MUCH_WOBBLE = 0.095;
const LEDGES = 0.075;
/** Waves never move a line farther than this. */
const mostShake = (isHigh: boolean) => {
  wobbles ??= makeWobbles();
  return widest * (MUCH_WOBBLE + (isHigh ? LEDGES : 0));
};
/** Half the width of an earth street. A paved one takes the whole tile. */
const EARTH_HALF = 0.36;

const soft = (n: number) => n * n * (3 - 2 * n);

/** The levels of the nine tiles around a tile, kept for the next point because that mostly lies in the same tile. */
const around = {
  shape: undefined as Shape | undefined,
  tile: -1,
  low: 0,
  high: 0,
  levels: new Float64Array(9),
};
function lookAround(s: Shape, tx: number, ty: number, tile: number) {
  const { size, level, hold } = s;
  const own = level[tile];
  Object.assign(around, { shape: s, tile, low: own, high: own });
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      const nx = Math.min(size - 1, Math.max(0, tx + i - 1));
      const ny = Math.min(size - 1, Math.max(0, ty + j - 1));
      const next = ny * size + nx;
      // A wall is no slope: this ground ends straight at it.
      const n = hold[next] ? own : level[next];
      around.levels[j * 3 + i] = n;
      if (n < around.low) around.low = n;
      if (n > around.high) around.high = n;
    }
}
function naturalAt(s: Shape, x: number, y: number, tx: number, ty: number, tile: number) {
  if (around.shape !== s || around.tile !== tile) lookAround(s, tx, ty, tile);
  const { low, high, levels } = around;
  found.drop = 0;
  found.base = low;
  if (low === high) return low * LEVEL;
  const fx = x - tx;
  const fy = y - ty;
  const x0 = 0.5 * (1 - fx) * (1 - fx);
  const x2 = 0.5 * fx * fx;
  const x1 = 1 - x0 - x2;
  const y0 = 0.5 * (1 - fy) * (1 - fy);
  const y2 = 0.5 * fy * fy;
  const y1 = 1 - y0 - y2;
  let shake = Number.NaN;
  const isHigh = high - low > 1;
  const most = mostShake(isHigh);
  let up = low * LEVEL;
  for (let k = low + 1; k <= high; k++) {
    // How much of the ground around here lies at least so high?
    let part = 0;
    for (let j = 0; j < 3; j++) {
      const at = j * 3;
      const row =
        (levels[at] >= k ? x0 : 0) + (levels[at + 1] >= k ? x1 : 0) + (levels[at + 2] >= k ? x2 : 0);
      part += row * (j === 0 ? y0 : j === 1 ? y1 : y2);
    }
    // Most points lie far from every edge, and need no waves.
    if (part < FOOT - most) continue;
    if (part > TOP + most + (k - low - 1) * LEAN) {
      up += LEVEL;
      found.base = k;
      continue;
    }
    if (Number.isNaN(shake)) shake = wobble(x, y) * MUCH_WOBBLE;
    // In a high cliff each level stands out or falls back a little by itself, so that ledges come.
    const own =
      isHigh && part > 0.1 && part < 0.9 ? wobble(x * 1.3 + k * 7.3, y * 1.3 + k * 4.1) * LEDGES : 0;
    const at = part + shake + own - (k - low - 1) * LEAN;
    up += rise(at) * LEVEL;
    if (at >= TOP) found.base = k;
    else if (at > FOOT) found.drop++;
  }
  return up;
}

/** Height of a street at a place in its tile, in levels. u and v go from -0.5 to 0.5. */
export function streetAt(s: Shape, tile: number, u: number, v: number) {
  const at = tile * 4;
  const middle = s.middle[tile];
  const { sides } = s;
  const [px, py, mx, my] = [sides[at], sides[at + 1], sides[at + 2], sides[at + 3]];
  const has = (n: number) => !Number.isNaN(n);
  if (has(px) && has(mx) && !has(py) && !has(my))
    return middle + ((u > 0 ? px : mx) - middle) * 2 * Math.abs(u);
  if (has(py) && has(my) && !has(px) && !has(mx))
    return middle + ((v > 0 ? py : my) - middle) * 2 * Math.abs(v);
  // At a corner each way climbs by itself, and runs out where another way begins.
  let up = middle;
  const way = (side: number, far: number, across: number, isOpen: boolean) => {
    if (!has(side) || side === middle || far <= 0) return;
    const most = 0.5;
    const free = isOpen ? 1 - soft(Math.min(1, across / most)) * (1 - soft(Math.min(1, far * 2))) : 1;
    up += (side - middle) * 2 * far * free;
  };
  way(px, u, Math.abs(v), has(v > 0 ? py : my));
  way(mx, -u, Math.abs(v), has(v > 0 ? py : my));
  way(py, v, Math.abs(u), has(u > 0 ? px : mx));
  way(my, -v, Math.abs(u), has(u > 0 ? px : mx));
  return up;
}

/** Pixels above level 0 at a point of the map. More about the point stands in "found". */
export function pointAt(s: Shape, x: number, y: number) {
  const { size } = s;
  const tx = Math.min(size - 1, Math.max(0, Math.floor(x)));
  const ty = Math.min(size - 1, Math.max(0, Math.floor(y)));
  const tile = ty * size + tx;
  found.tile = tile;
  found.drop = 0;
  found.base = s.level[tile];
  found.isRamp = false;
  found.rock = 0;
  if (!s.isUneven[tile]) return s.level[tile] * LEVEL;
  if (s.road[tile]) {
    const [u, v] = [x - tx - 0.5, y - ty - 0.5];
    const up = streetAt(s, tile, u, v) * LEVEL;
    found.isRamp = !!s.climbs[tile];
    if (s.hold[tile]) return up;
    // Beside an earth street the land falls as it wants.
    const at = tile * 4;
    let side = 0;
    if (Number.isNaN(s.sides[at])) side = Math.max(side, u);
    if (Number.isNaN(s.sides[at + 1])) side = Math.max(side, v);
    if (Number.isNaN(s.sides[at + 2])) side = Math.max(side, -u);
    if (Number.isNaN(s.sides[at + 3])) side = Math.max(side, -v);
    const out = soft(Math.min(1, Math.max(0, (side - EARTH_HALF) / (0.5 - EARTH_HALF))));
    if (!out) return up;
    const land = naturalAt(s, x, y, tx, ty, tile);
    if (out > 0.4) found.isRamp = false;
    return up + (land - up) * out;
  }
  if (s.hold[tile]) return s.level[tile] * LEVEL;
  const ground = s.theatre?.get(tile);
  if (ground) {
    const up = theatreHeight(ground, x, y, naturalAt(s, x, y, tx, ty, tile) / LEVEL);
    found.base = ground.low;
    found.drop = up > ground.low + 0.02 && up < ground.low + 0.98 ? 1 : 0;
    if (up >= ground.low + 0.98) found.base = ground.low + 1;
    return up * LEVEL;
  }
  let up = naturalAt(s, x, y, tx, ty, tile);
  if (s.pit?.cut[tile]) {
    pitAt(s.pit, x, y, tile);
    // A floor is level, also where the foot of a cliff stands beside it.
    if (inPit.deep) {
      found.drop = 0;
      return s.level[tile] * LEVEL - inPit.deep;
    }
  }
  if (s.mountain && s.mountain.tops[tile] > 0) {
    found.rock = s.mountain.at(x, y);
    up += found.rock;
  }
  return up;
}

// ---------- a whole tile at once ----------
/** The heights of one tile for each pixel of the picture, and what pointAt finds out besides. */
export interface Heights {
  up: Float32Array;
  rock: Float32Array;
  kind: Uint8Array;
  base: Uint8Array;
}
/** From here on "kind" is a part of a pit, see PIT_PART. */
export const PIT_KIND = 64;
/** Half the width of a tile in each of its rows of pixels. */
export const halfAt = (j: number) => 2 * (j < TILE_Y ? j + 1 : 2 * TILE_Y - j) - 1;
/** So many pixels are looked at together: mostly all of them are flat. */
const CHUNK = 8;
/** The share of the high ground changes by at most so much from the middle of such a piece to its end. */
const IN_CHUNK = 0.075;

/** The tile stands at [a, b] in the turned map. "at" is the place of the top of its middle column in the lists, "map"
 * leads from the turned map to the map, see toMap(). It gives the same as pointAt at every second pixel, only much faster. */
export function fillTile(
  s: Shape,
  tile: number,
  a: number,
  b: number,
  at: number,
  width: number,
  map: number[],
  { up, rock, kind, base }: Heights,
) {
  const flat = (level: number) => {
    for (let j = 0; j < 2 * TILE_Y; j++) {
      const row = at + j * width;
      const [from, to] = [row - halfAt(j), row + halfAt(j)];
      up.fill(level * LEVEL, from, to);
      base.fill(level, from, to);
      rock.fill(0, from, to);
      kind.fill(0, from, to);
    }
  };
  if (!s.isUneven[tile] || (s.hold[tile] && !s.climbs[tile])) {
    flat(s.level[tile]);
    return;
  }
  const [xa, xb, x1, ya, yb, y1] = map;
  const tx = tile % s.size;
  const ty = Math.floor(tile / s.size);
  if (s.pit?.cut[tile]) {
    for (let j = 0; j < 2 * TILE_Y; j++)
      for (let i = -halfAt(j); i < halfAt(j); i++) {
        const down = (j + 0.5) / TILE_Y / 2;
        const across = (i + 0.5) / TILE_X / 2;
        const [pa, pb] = [a + down + across, b + down - across];
        const to = at + j * width + i;
        up[to] = pointAt(s, xa * pa + xb * pb + x1, ya * pa + yb * pb + y1);
        // No mountain stands here, so its place tells how far the next wall is, and 2 more in a trench.
        rock[to] = inPit.wall + (inPit.isTrench ? 2 : 0);
        base[to] = found.base;
        kind[to] = inPit.part ? PIT_KIND + inPit.part : found.drop;
      }
    return;
  }
  if (s.road[tile] || s.theatre?.has(tile)) {
    for (let j = 0; j < 2 * TILE_Y; j++)
      for (let i = -halfAt(j); i < halfAt(j); i++) {
        const down = (j + 0.5) / TILE_Y / 2;
        const across = (i + 0.5) / TILE_X / 2;
        const [pa, pb] = [a + down + across, b + down - across];
        const to = at + j * width + i;
        up[to] = pointAt(s, xa * pa + xb * pb + x1, ya * pa + yb * pb + y1);
        rock[to] = 0;
        base[to] = found.base;
        kind[to] = found.drop + (found.isRamp ? 16 : 0);
      }
    return;
  }
  lookAround(s, tx, ty, tile);
  const { low, high, levels } = around;
  const mountain = s.mountain && s.mountain.tops[tile] > 0 ? s.mountain : undefined;
  if (low === high && !mountain) {
    flat(low);
    return;
  }
  const isHigh = high - low > 1;
  const margin = mostShake(isHigh) + IN_CHUNK;
  /** The part of the ground around a point that lies at least so high. */
  const partOf = (k: number, fx: number, fy: number) => {
    const x0 = 0.5 * (1 - fx) * (1 - fx);
    const x2 = 0.5 * fx * fx;
    const xm = 1 - x0 - x2;
    const y0 = 0.5 * (1 - fy) * (1 - fy);
    const y2 = 0.5 * fy * fy;
    const ym = 1 - y0 - y2;
    return (
      y0 * ((levels[0] >= k ? x0 : 0) + (levels[1] >= k ? xm : 0) + (levels[2] >= k ? x2 : 0)) +
      ym * ((levels[3] >= k ? x0 : 0) + (levels[4] >= k ? xm : 0) + (levels[5] >= k ? x2 : 0)) +
      y2 * ((levels[6] >= k ? x0 : 0) + (levels[7] >= k ? xm : 0) + (levels[8] >= k ? x2 : 0))
    );
  };
  for (let j = 0; j < 2 * TILE_Y; j++) {
    const half = halfAt(j);
    const down = (j + 0.5) / TILE_Y / 2;
    const row = at + j * width;
    for (let from = -half; from < half; from += CHUNK) {
      const to = Math.min(half, from + CHUNK);
      const middle = (from + to) / 2 / TILE_X / 2;
      const [ma, mb] = [a + down + middle, b + down - middle];
      const [mx, my] = [xa * ma + xb * mb + x1 - tx, ya * ma + yb * mb + y1 - ty];
      // Levels that lie below or above this whole piece need no closer look.
      let first = low + 1;
      let last = high;
      while (first <= last && partOf(first, mx, my) > TOP + margin + (first - low - 1) * LEAN) first++;
      while (last >= first && partOf(last, mx, my) < FOOT - margin) last--;
      if (first > last) {
        up.fill((first - 1) * LEVEL, row + from, row + to);
        base.fill(first - 1, row + from, row + to);
        kind.fill(0, row + from, row + to);
      } else {
        // Every second pixel is worked out, and the one between two of them lies between them.
        for (let i = from; i < to; i += 2) {
          const across = (i + 0.5) / TILE_X / 2;
          const pa = a + down + across;
          const pb = b + down - across;
          const x = xa * pa + xb * pb + x1;
          const y = ya * pa + yb * pb + y1;
          const shake = wobble(x, y) * MUCH_WOBBLE;
          let here = (first - 1) * LEVEL;
          let foot = first - 1;
          let drop = 0;
          for (let k = first; k <= last; k++) {
            const own = isHigh ? wobble(x * 1.3 + k * 7.3, y * 1.3 + k * 4.1) * LEDGES : 0;
            const part = partOf(k, x - tx, y - ty) + shake + own - (k - low - 1) * LEAN;
            here += rise(part) * LEVEL;
            if (part >= TOP) foot = k;
            else if (part > FOOT) drop++;
          }
          const to2 = row + i;
          up[to2] = up[to2 + 1] = here;
          base[to2] = base[to2 + 1] = foot;
          kind[to2] = kind[to2 + 1] = drop;
          if (i > from && base[to2 - 1] === foot && kind[to2 - 1] === drop)
            up[to2 - 1] = (up[to2 - 2] + here) / 2;
        }
      }
      if (!mountain) {
        rock.fill(0, row + from, row + to);
        continue;
      }
      for (let i = from; i < to; i++) {
        const across = (i + 0.5) / TILE_X / 2;
        const [pa, pb] = [a + down + across, b + down - across];
        const more = mountain.at(xa * pa + xb * pb + x1, ya * pa + yb * pb + y1);
        rock[row + i] = more;
        up[row + i] += more;
      }
    }
  }
}

/** The same for a single question. */
export const surfaceAt = (t: Town, x: number, y: number) => deckAt(t, x, y) ?? pointAt(shapeOf(t), x, y);

/** The height of a way of tiles, so many tiles from its beginning. A cart is longer than a tile, so each part of it asks
 * for itself. */
export function upOnWay(t: Town, path: number[], far: number) {
  const last = path.length - 1;
  const at = Math.min(last, Math.max(0, far));
  const from = Math.min(Math.floor(at), Math.max(0, last - 1));
  return wayUp(t, path[from], path[Math.min(last, from + 1)], at - from);
}

/** The height of somebody who goes from the middle of one tile to the middle of the next, 0 to 1. */
export function wayUp(t: Town, from: number, to: number, done: number) {
  const { level, middle, road, sides, size } = shapeOf(t);
  const [fromX, fromY] = [(from % size) + 0.5, Math.floor(from / size) + 0.5];
  const [toX, toY] = [(to % size) + 0.5, Math.floor(to / size) + 0.5];
  const deck = deckAt(t, fromX + (toX - fromX) * done, fromY + (toY - fromY) * done);
  if (deck !== undefined) return deck;
  if (rampFoot(t, from) !== undefined || rampFoot(t, to) !== undefined) {
    // On the street before a ramp.
    const [street, part] = road[from] ? [from, done] : [to, 1 - done];
    const other = street === from ? to : from;
    const way = SIDES.findIndex(([dx, dy]) => street + dx + dy * size === other);
    if (road[street] && way >= 0 && part <= 0.5) {
      const side = sides[street * 4 + way];
      return (
        (middle[street] + ((Number.isNaN(side) ? middle[street] : side) - middle[street]) * part * 2) * LEVEL
      );
    }
  }
  if (road[from] && road[to] && Math.abs(level[from] - level[to]) <= 1) {
    const way = SIDES.findIndex(([dx, dy]) => from + dx + dy * size === to);
    const between = way < 0 ? (middle[from] + middle[to]) / 2 : sides[from * 4 + way];
    const [a, b, part] = done < 0.5 ? [middle[from], between, done * 2] : [between, middle[to], done * 2 - 1];
    return (a + (b - a) * part) * LEVEL;
  }
  // Off the streets people climb the slope itself, in the middle of the way.
  const [a, b] = [road[from] ? middle[from] : level[from], road[to] ? middle[to] : level[to]];
  return (a + (b - a) * soft(Math.min(1, Math.max(0, (done - 0.22) / 0.56)))) * LEVEL;
}

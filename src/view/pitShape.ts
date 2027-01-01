// The shape of a pit: how deep the ground lies at any point, and what is there. Rock leaves in blocks, so a wall goes in and
// out block by block, and here and there a bench stays halfway. A wall always stands inside its own tile: the land beside a
// pit, with its streets and houses, is never touched. height.ts takes the depth away from the land, relief.ts paints it.
import { tileHash } from '../data/hash';
import { PIT } from '../data/rockFields';
import { floorOf, hasPits, landAt, rockFieldsOf } from '../sim/pitLand';
import type { Town } from '../sim/town';
import type { MapDef } from '../sim/types';
import { rockNumber } from './rockKinds';
import { isCovered } from './war/cover';

/** Pixels from one floor to the next: a little higher than a man, so that everybody sees that it is deep. */
export const FLOOR_DEEP = 30;
/** What a point of a pit is. */
export const PIT_PART = {
  /** Turf that still stands, inside the tile. */
  rim: 0,
  /** The turf is away, and nothing is cut. */
  opened: 1,
  floor: 2,
  bench: 3,
  /** Rain that stands on the second floor. */
  water: 4,
} as const;

export interface PitLand {
  size: number;
  /** 1 where rock lies in the land and nothing stands on it, cut or not. */
  field: Uint8Array;
  /** Where bare rock breaks through the turf: 1 = a small plate, 2 = a larger one. */
  plates: Uint8Array;
  /** For each tile 1 more than its floors: 0 = no pit, 1 = opened, 2 and 3 = one and two floors. */
  cut: Uint8Array;
  /** The number of the rock, see rockKinds.ts. */
  rock: Uint8Array;
  /** Quarters of a year since the last block left the whole field, up to MOST_QUARTERS: as long as men cut anywhere in it,
   * their feet keep all of it bare. */
  quarters: Uint8Array;
  /** As long as this is the same, so is the picture. */
  key: string;
}
/** After six years nothing changes any more. */
export const MOST_QUARTERS = 24;

const plates = new WeakMap<MapDef, Uint8Array>();
/** The plates of bare rock on all fields of a map, about one for each three tiles. A player reads the size of a field from
 * them, so they begin in its corners and at the ends of its arms, and leave no part of it out. */
export function platesOf(map: MapDef): Uint8Array {
  let all = plates.get(map);
  if (all) return all;
  all = new Uint8Array(map.size * map.size);
  for (const { tiles } of rockFieldsOf(map)) {
    const own = new Set(tiles);
    const ranked = tiles
      .map((tile) => {
        const [west, east] = [own.has(tile - 1), own.has(tile + 1)];
        const [north, south] = [own.has(tile - map.size), own.has(tile + map.size)];
        return { tile, isCorner: !(west && east) && !(north && south), rank: tileHash(tile, 29) };
      })
      .sort((a, b) => Number(b.isCorner) - Number(a.isCorner) || a.rank - b.rank);
    const placed: number[] = [];
    for (const { tile, isCorner } of ranked) {
      const [x, y] = [tile % map.size, Math.floor(tile / map.size)];
      const room = Math.min(
        ...placed.map((other) => Math.hypot(x - (other % map.size), y - Math.floor(other / map.size))),
      );
      if (room < (isCorner ? NEAREST_PLATE.corner : NEAREST_PLATE.inside)) continue;
      placed.push(tile);
      all[tile] = isCorner ? 1 : 2;
    }
  }
  plates.set(map, all);
  return all;
}
/** Tiles between two plates. In the middle of a field they lie further apart: there no corner needs one. */
const NEAREST_PLATE = { corner: 1.4, inside: 1.9 };

const known = new WeakMap<Town, PitLand>();
const seen = new WeakMap<Town, { revision: number; month: number; land: PitLand }>();
/** Undefined where no rock lies in the land. */
export function pitLandOf(t: Town): PitLand | undefined {
  const fields = hasPits(t) ? rockFieldsOf(t.map) : [];
  if (!fields.length) return undefined;
  const { since } = t.state.freePlay!.pit!;
  const month = t.month();
  // Everybody who walks asks for the ground, many times in a picture, and it changes only once in some weeks.
  const last = seen.get(t);
  if (last?.revision === t.revision && last.month === month) return last.land;
  const ages = fields.map(({ tiles }) => {
    const last = tiles.reduce((late, tile) => Math.max(late, since[tile] ?? late), Number.NEGATIVE_INFINITY);
    return Math.min(MOST_QUARTERS, Math.max(0, Math.floor((month - last) / 3)));
  });
  /** 0 = something stands on it, 1 = nobody cut here, and from 2 on one more than in "cut". */
  const stateOf = (tile: number) => {
    const floor = floorOf(t, tile);
    if (floor !== undefined) return 2 + floor;
    // Grass lies on it where men fight: see war/cover.ts.
    return landAt(t, tile) === 'held' || isCovered(t, tile) ? 0 : 1;
  };
  const key = fields
    .map(({ tiles }, i) => {
      const states = tiles.map(stateOf);
      return `${states.join('')} ${states.some((state) => state > 1) ? ages[i] : 0}`;
    })
    .join();
  const old = known.get(t);
  if (old?.key === key) {
    seen.set(t, { revision: t.revision, month, land: old });
    return old;
  }
  const { size } = t.map;
  const count = size * size;
  const land: PitLand = {
    size,
    field: new Uint8Array(count),
    plates: platesOf(t.map),
    cut: new Uint8Array(count),
    rock: new Uint8Array(count),
    quarters: new Uint8Array(count),
    key,
  };
  fields.forEach(({ rock, tiles }, i) => {
    for (const tile of tiles) {
      const state = stateOf(tile);
      if (!state) continue;
      land.field[tile] = 1;
      land.rock[tile] = rockNumber(rock);
      if (state < 2) continue;
      land.cut[tile] = state - 1;
      land.quarters[tile] = ages[i];
    }
  });
  known.set(t, land);
  seen.set(t, { revision: t.revision, month, land });
  return land;
}

/** Pixels from the land to the lowest floor of a tile. */
export const deepOf = (pit: PitLand | undefined, tile: number) =>
  pit ? Math.max(0, pit.cut[tile] - 1) * FLOOR_DEEP : 0;

/** The floor is not one plane: here a layer was already lifted, there it still lies. Slabs are so large, in tiles, and a step
 * is so high, in pixels. One slab in so many stands, and one of those has its trench cut for the next block. */
const SLAB = { long: 0.93, deep: 0.57 };
export const STEP_HIGH = 5;
const SLABS_STAND = 3;
const TRENCH = 0.045;
/** Pixels that this point stands above the floor. "trench" is true in the channel round a slab. */
function slabAt(x: number, y: number, floor: number) {
  const row = Math.floor(y / SLAB.deep + 0.21);
  const shift = chance(row, floor + 5);
  const own = Math.floor(x / SLAB.long + shift);
  inPit.isTrench = false;
  if (tileHash(own * 3 + floor, row * 7) % SLABS_STAND) return 0;
  const [u, w] = [(x / SLAB.long + shift - own) * SLAB.long, (y / SLAB.deep + 0.21 - row) * SLAB.deep];
  const inside = Math.min(u, SLAB.long - u, w, SLAB.deep - w);
  if (tileHash(own, row * 5 + floor) % 5 < 2) {
    inPit.isTrench = inside < TRENCH;
    return 0;
  }
  // It broke off, so it is never as large as its place.
  return inside > 0.02 + 0.09 * chance(own * 7, row) ? STEP_HIGH : 0;
}

/** The number of a floor from its depth in pixels: benches and slabs stand above it. */
export const floorAt = (deep: number) => Math.max(0, Math.ceil(deep / FLOOR_DEEP - 0.3));

/** What pitAt() finds: the depth in pixels, the part, how many floors down, and tiles to the nearest wall. */
export const inPit = { deep: 0, part: PIT_PART.rim as number, floor: 0, wall: 1, isTrench: false };

/** Blocks along a wall are so long, in tiles. */
const BLOCK = 0.31;
/** A wall stands at least so far inside its tile. It moves by so much from block to block, and by as much again between
 * stretches of some blocks, so that no side of a pit is a ruler. */
const INSET = 0.03;
const MOVES = 0.12;
const STRETCH = 1.27;
/** One block in so many leaves a bench behind. */
const BENCHES = 3;
const BENCH_WIDE = 0.2;
const chance = (a: number, b: number) => (tileHash(a, b) % 997) / 997;

/** The wall that stands on one side of a tile, at a place along it: how far inside its block reaches, and the bench before it.
 * "line" tells apart the walls of the map, "place" goes along the wall in tiles. */
const wall = { block: 0, bench: 0 };
function wallAt(line: number, place: number, floor: number) {
  const block = Math.floor(place / BLOCK + 0.6 * chance(line, floor + 7));
  const stretch = Math.floor(place / STRETCH + chance(line, floor + 31));
  wall.block =
    INSET +
    MOVES * chance(line * 3 + block, block * 5 + floor * 11) +
    MOVES * chance(line * 5 + stretch, stretch * 3 + floor);
  const hasBench = tileHash(block + line * 7, floor * 13 + 3) % BENCHES === 0;
  wall.bench = wall.block + (hasBench ? BENCH_WIDE * (0.6 + 0.4 * chance(block, line)) : 0);
}

/** Rain gathers on the second floor after three years of rest, and stands higher each winter, over slabs and trenches. */
const FIRST_WATER = PIT.waterQuarters;
const WATER_HIGH = { first: 4, last: 14 };
export const waterAt = (quarters: number) =>
  quarters < FIRST_WATER
    ? 0
    : WATER_HIGH.first +
      ((WATER_HIGH.last - WATER_HIGH.first) * (quarters - FIRST_WATER)) / (MOST_QUARTERS - FIRST_WATER);

/** What stands higher round one floor of a tile. Sides: west, east, north, south. A corner has the two places along its sides
 * where a block ends, or -1 where nothing stands. */
interface Around {
  sides: boolean[];
  lines: number[];
  /** A tip of the land that comes in, or a stump that the men left in a corner of the pit. */
  corners: number[];
}
const CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];
/** Each pixel asks, and mostly about the same tile as the one before, so the last one is kept. */
const near = { land: undefined as PitLand | undefined, tile: -1, floors: [] as Around[] };
function lookNear(land: PitLand, tile: number) {
  const { size, cut } = land;
  const [tx, ty] = [tile % size, Math.floor(tile / size)];
  const at = (dx: number, dy: number) => {
    const [nx, ny] = [tx + dx, ty + dy];
    return nx < 0 || ny < 0 || nx >= size || ny >= size ? 0 : cut[ny * size + nx];
  };
  near.land = land;
  near.tile = tile;
  near.floors = [];
  // Floor by floor, from the turf down.
  for (let floor = 1; floor <= cut[tile]; floor++) {
    const sides = [at(-1, 0) < floor, at(1, 0) < floor, at(0, -1) < floor, at(0, 1) < floor];
    const corners: number[] = [];
    for (const [dx, dy] of CORNERS) {
      const [besideX, besideY] = [sides[dx < 0 ? 0 : 1], sides[dy < 0 ? 2 : 3]];
      if (!besideX && !besideY && at(dx, dy) < floor) {
        // Many of these tips lie on one line of the picture, so each breaks off at a place of its own.
        const own = tileHash((tx + dx) * 7 + floor, (ty + dy) * 5) % 100;
        corners.push(0.05 + 0.0034 * own, 0.05 + 0.0034 * ((own * 37) % 100));
        continue;
      }
      // Without a stump each tile of a slanting side would end in a thorn.
      const own = tileHash(tx * 5 + dx + floor * 11, ty * 3 + dy) % 100;
      if (besideX && besideY && own >= 18)
        corners.push(0.24 + 0.0024 * own, 0.24 + 0.0024 * ((own * 61) % 100));
      else corners.push(-1, -1);
    }
    near.floors.push({ sides, corners, lines: [tx * 4 + 1, (tx + 1) * 4 + 2, ty * 4 + 3, (ty + 1) * 4] });
  }
}
/** No block and no bench of a wall reaches so far into its tile. */
const FARTHEST = INSET + 2 * MOVES + BENCH_WIDE;

/** Fills "inPit" for a point of the map in a tile with a pit. */
export function pitAt(land: PitLand, x: number, y: number, tile: number) {
  const { size, cut } = land;
  const own = cut[tile];
  inPit.deep = 0;
  inPit.part = PIT_PART.rim;
  inPit.floor = 0;
  inPit.wall = 1;
  inPit.isTrench = false;
  if (!own) return;
  if (near.land !== land || near.tile !== tile) lookNear(land, tile);
  const u = x - (tile % size);
  const w = y - Math.floor(tile / size);
  for (let floor = 1; floor <= own; floor++) {
    const { sides, corners, lines } = near.floors[floor - 1];
    let far = 1;
    let bench = 1;
    for (let k = 0; k < 4; k++) {
      if (!sides[k]) continue;
      const away = k === 0 ? u : k === 1 ? 1 - u : k === 2 ? w : 1 - w;
      if (away > FARTHEST) {
        far = Math.min(far, away - INSET - MOVES);
        continue;
      }
      wallAt(lines[k], k < 2 ? y : x, floor);
      far = Math.min(far, away - wall.block);
      bench = Math.min(bench, away - wall.bench);
    }
    for (let k = 0; k < 4; k++) {
      const wide = corners[k * 2];
      if (wide < 0) continue;
      const away = Math.max((k % 2 ? 1 - u : u) - wide, (k > 1 ? 1 - w : w) - corners[k * 2 + 1]);
      far = Math.min(far, away);
      bench = Math.min(bench, away);
    }
    if (far <= 0) {
      inPit.wall = Math.min(inPit.wall, -far);
      return;
    }
    inPit.wall = far;
    if (floor === 1) {
      inPit.part = PIT_PART.opened;
      continue;
    }
    inPit.floor = floor - 1;
    const isBench = bench <= 0;
    inPit.part = isBench ? PIT_PART.bench : PIT_PART.floor;
    inPit.deep = (floor - 1) * FLOOR_DEEP - (isBench ? FLOOR_DEEP / 2 : 0);
    // Close to a wall and in the corners of a tile the floor stays whole, so nobody stands on half a slab there.
    if (!isBench && floor === own && far > 0.06) inPit.deep -= slabAt(x, y, floor);
    if (isBench) return;
    const water = floor > PIT.floors ? waterAt(land.quarters[tile]) : 0;
    if (water) {
      inPit.part = PIT_PART.water;
      inPit.deep = (floor - 1) * FLOOR_DEEP - water;
      inPit.isTrench = false;
    }
  }
}

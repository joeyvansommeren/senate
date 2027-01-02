// Which grass grows where. The map may say it (meadow, dry, marsh, sand); else it follows from the land: long and
// green near the water, pale on high ground, flowers in open places, and worn where people live and work.
// All of this is only picture. The rules read the terrain of the map.
import { BUILDINGS } from '../data/buildings';
import { tileHash } from '../data/hash';
import { waves } from '../data/maps/shape';
import { BUILDABLE, TERRAIN } from '../data/terrain';
import { inside, tileAt, xyOf } from '../sim/ground';
import { isHill } from '../sim/groveLand';
import type { Town } from '../sim/town';
import type { Kind, MapDef } from '../sim/types';
import { cutsOf, DRY_STEPS, dryStepsOf, greenBeside } from './ditchLook';
import { pitLandOf } from './pitShape';
import { isTrodden, theatreGrounds } from './theatreGround';
import { coverOf } from './war/cover';

/** The order of the grass patches in groundPatches.ts. */
export const MOODS = ['plain', 'lush', 'meadow', 'dry', 'trodden', 'marsh', 'sand', 'wood'] as const;
export type Mood = (typeof MOODS)[number];
const [PLAIN, LUSH, MEADOW, DRY, TRODDEN, MARSH, SAND, WOOD] = MOODS.map((_, i) => i);
export const MOOD_COUNT = MOODS.length;

export interface Moods {
  /** How strong each grass is at each corner of the tiles: MOOD_COUNT numbers for one corner. */
  grass: Float32Array;
  /** For each corner: how much of a stony hillside it is, 0 to 1. Vines and olives like it there. */
  hill: Float32Array;
  /** For each corner: tiles to the bank, how shallow the water is, and how much it is sea. */
  water: Float32Array;
  shallow: Float32Array;
  sea: Float32Array;
  /** For each tile of water: 1 when the stream follows x, 0 when it follows y. */
  alongX: Float32Array;
  /** For each tile: 1 when it belongs to a small water that stands still. */
  ponds: Uint8Array;
  /** For each tile the sides that a worn path crosses, 0 to 15 (+x, +y, -x, -y). 16 more = a wide path. */
  paths: Uint8Array;
}

/** How much of the grass at this corner of the tiles is dry, 0 to 1. */
export function drynessAt(t: Town, x: number, y: number) {
  const from = (y * (t.map.size + 1) + x) * MOOD_COUNT;
  const { grass } = moodsOf(t);
  return clamp(grass[from + DRY] / Math.max(0.01, grass[from] + grass[from + DRY]));
}
export const isWet = (terrain: number) =>
  terrain === TERRAIN.water ||
  terrain === TERRAIN.ford ||
  terrain === TERRAIN.sea ||
  terrain === TERRAIN.fish;

const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** From 0 at "a" to 1 at "b". */
const soft = (n: number, a: number, b: number) => clamp((n - a) / (b - a));

// ---------- the land itself, which never changes ----------
const lands = new WeakMap<MapDef, Moods>();
/** The bank is told so many tiles into the water, and the green so many tiles into the land. */
const DEEPEST = 4;
const GREEN = 5;

function landOf(map: MapDef): Moods {
  const known = lands.get(map);
  if (known) return known;
  const { size, terrain, height } = map;
  const wide = size + 1;
  const count = wide * wide;
  const land: Moods = {
    grass: new Float32Array(count * MOOD_COUNT),
    hill: hillOf(map),
    water: new Float32Array(count),
    shallow: new Float32Array(count),
    sea: new Float32Array(count),
    alongX: new Float32Array(size * size),
    ponds: findPonds(map),
    paths: new Uint8Array(size * size),
  };
  /** The tiles around a corner. */
  const around = (x: number, y: number) => {
    const tiles: number[] = [];
    for (const [tx, ty] of [
      [x - 1, y - 1],
      [x, y - 1],
      [x - 1, y],
      [x, y],
    ])
      if (tx >= 0 && ty >= 0 && tx < size && ty < size) tiles.push(ty * size + tx);
    return tiles;
  };
  const share = (tiles: number[], test: (tile: number) => boolean) =>
    tiles.filter(test).length / tiles.length;
  /** 1 = land touches this corner, 2 = water touches it, 3 = both. */
  const touch = new Uint8Array(count);
  for (let y = 0; y < wide; y++)
    for (let x = 0; x < wide; x++)
      for (const tile of around(x, y)) touch[y * wide + x] |= isWet(terrain[tile]) ? 2 : 1;
  /** Tiles from this corner to the nearest corner that land (1) or water (2) touches. */
  const far = (x: number, y: number, kind: number, most: number) => {
    let best = most;
    for (let j = Math.max(0, y - most); j <= Math.min(size, y + most); j++)
      for (let i = Math.max(0, x - most); i <= Math.min(size, x + most); i++)
        if (touch[j * wide + i] & kind) best = Math.min(best, Math.hypot(i - x, j - y));
    return best;
  };

  for (let y = 0; y < wide; y++)
    for (let x = 0; x < wide; x++) {
      const at = y * wide + x;
      const tiles = around(x, y);
      const wet = tiles.filter((tile) => isWet(terrain[tile]));
      if (wet.length) {
        // Some corners lie a little farther out, so that the bank is no straight line.
        land.water[at] = far(x, y, 1, DEEPEST) * (0.75 + ((tileHash(x, y) >>> 3) % 100) / 160);
        land.shallow[at] = share(wet, (tile) => terrain[tile] === TERRAIN.ford);
        land.sea[at] = share(wet, (tile) => isSeaTile(map, tile));
      }

      const high = tiles.reduce((sum, tile) => sum + height[tile], 0) / tiles.length;
      const near = 1 - far(x, y, 2, GREEN) / GREEN;
      const dry = tiles.filter((tile) => !isWet(terrain[tile]));
      const is = (kind: number) => (dry.length ? share(dry, (tile) => terrain[tile] === kind) : 0);
      // Water beside sand and marsh does not make long green grass.
      const isCoast = clamp(2 * (is(TERRAIN.sand) + is(TERRAIN.marsh)));
      const [slow, quick] = [waves(x, y, 11, 41), waves(x, y, 5, 42)];
      // Long soft patches: the waves are drawn out along the slope of the hills.
      const long = waves(x * 0.45 + y * 0.2, y * 1.1 - x * 0.2, 5, 43) + 0.4 * waves(x, y, 4, 44);
      const wild = waves(x * 0.6 - y * 0.25, y + x * 0.15, 6, 45) + 0.35 * quick;
      const grass = new Array<number>(MOOD_COUNT).fill(0);
      grass[PLAIN] = 0.42;
      grass[LUSH] = clamp(
        1.15 * soft(near + 0.16 * slow, 0.12, 0.7) * (high > 1.5 ? 0.6 : 1) + 0.5 * soft(-long, 0.45, 1),
      );
      grass[DRY] =
        clamp(0.95 * soft(high + 0.8 * long, 1.2, 2.6) + 0.85 * soft(long, 0.28, 0.75)) * (1 - 0.85 * near);
      grass[MEADOW] = clamp(1.0 * soft(wild, 0.2, 0.75)) * (1 - 0.4 * near);
      grass[WOOD] = 1.25 * soft(is(TERRAIN.wood), 0.1, 0.75);
      for (let i = 0; i < MOOD_COUNT; i++) grass[i] *= 1 - 0.75 * isCoast;
      // What the map says is stronger.
      // The turf of a hillside is short, dry and thin. High ground that is no hillside stays greener, so that nobody takes it
      // for one.
      const stony = land.hill[at];
      grass[LUSH] *= 1 - 0.85 * stony;
      grass[MEADOW] *= 1 - 0.75 * stony;
      grass[PLAIN] *= 1 - 0.3 * stony;
      grass[DRY] = grass[DRY] * (0.42 + 0.58 * stony) + 0.62 * soft(stony, 0.15, 0.85);
      grass[MEADOW] += 1.5 * is(TERRAIN.meadow);
      grass[DRY] += 1.5 * is(TERRAIN.dry) + 0.6 * is(TERRAIN.rock);
      grass[TRODDEN] += 0.5 * is(TERRAIN.rock);
      grass[MARSH] = 1.8 * is(TERRAIN.marsh);
      // Outside Italy a meadow is wet: between the flowers stand rushes and small pools.
      if (map.land) grass[MARSH] += 2.4 * is(TERRAIN.meadow) * soft(waves(x, y, 4, 46), 0, 0.5);
      grass[SAND] = 1.8 * is(TERRAIN.sand);
      land.grass.set(grass, at * MOOD_COUNT);
    }

  for (let tile = 0; tile < size * size; tile++) {
    if (!isWet(terrain[tile])) continue;
    const run = (dx: number, dy: number) => {
      const [x, y] = [tile % size, Math.floor(tile / size)];
      let steps = 0;
      for (const way of [-1, 1])
        for (let k = 1; k <= 6; k++) {
          const [nx, ny] = [x + dx * k * way, y + dy * k * way];
          if (nx >= 0 && ny >= 0 && nx < size && ny < size && !isWet(terrain[ny * size + nx])) break;
          steps++;
        }
      return steps;
    };
    const [across, down] = [run(1, 0), run(0, 1)];
    land.alongX[tile] = soft(across - down, -3, 3);
  }
  lands.set(map, land);
  return land;
}

/** A slope is stony at its step and less so further away. Dry ground without a step is stony too, but less. */
const STONY = { step: 1, near: 0.8, dry: 0.6 };
function hillOf(map: MapDef) {
  const { size, height } = map;
  const wide = size + 1;
  const strong = new Float32Array(size * size);
  for (let tile = 0; tile < strong.length; tile++) {
    if (!isHill({ map }, tile)) continue;
    const [x, y] = [tile % size, Math.floor(tile / size)];
    const falls = (far: number) =>
      [-far, 0, far].some((j) =>
        [-far, 0, far].some((i) => {
          const [nx, ny] = [x + i, y + j];
          return nx >= 0 && ny >= 0 && nx < size && ny < size && height[ny * size + nx] !== height[tile];
        }),
      );
    strong[tile] = falls(1) ? STONY.step : falls(2) ? STONY.near : STONY.dry;
  }
  // Each corner takes the tiles around it and a little of those behind them, so that the border is wide and soft.
  const hill = new Float32Array(wide * wide);
  for (let y = 0; y < wide; y++)
    for (let x = 0; x < wide; x++) {
      let [sum, all] = [0, 0];
      for (let j = -2; j < 2; j++)
        for (let i = -2; i < 2; i++) {
          const [tx, ty] = [x + i, y + j];
          if (tx < 0 || ty < 0 || tx >= size || ty >= size) continue;
          const isNext = i >= -1 && i <= 0 && j >= -1 && j <= 0;
          const part = isNext ? 1 : 0.16;
          sum += part * strong[ty * size + tx];
          all += part;
        }
      hill[y * wide + x] = sum / all;
    }
  return hill;
}

/** Water of at most so many tiles stands still. */
const POND = 40;
function findPonds({ size, terrain }: MapDef) {
  const ponds = new Uint8Array(size * size);
  const seen = new Set<number>();
  for (let first = 0; first < terrain.length; first++) {
    if (!isWet(terrain[first]) || seen.has(first)) continue;
    const body = [first];
    seen.add(first);
    for (const tile of body)
      for (const next of [tile + 1, tile - 1, tile + size, tile - size]) {
        const isBeside = Math.abs((next % size) - (tile % size)) <= 1;
        if (!isBeside || !isWet(terrain[next]) || seen.has(next)) continue;
        seen.add(next);
        body.push(next);
      }
    if (body.length <= POND) for (const tile of body) ponds[tile] = 1;
  }
  return ponds;
}

/** A school of fish swims in the river or in the sea. */
function isSeaTile({ terrain, size }: MapDef, tile: number) {
  if (terrain[tile] !== TERRAIN.fish) return terrain[tile] === TERRAIN.sea;
  return [1, -1, size, -size, 2, -2, size * 2, -size * 2].some(
    (step) => terrain[tile + step] === TERRAIN.sea,
  );
}

// ---------- what people do to it ----------
const towns = new WeakMap<Town, { revision: number; cuts: unknown; dry: unknown; moods: Moods }>();
/** Around homes, workplaces and streets the grass is worn so many tiles wide. */
const WORN = { home: 0.75, work: 0.95, street: 0.55, track: 0.2 };
const WORN_REACH = 2.4;
/** Round a race track it stays a meadow. */
const wornBy = (kind: Kind): keyof typeof WORN =>
  kind === 'plot'
    ? 'home'
    : kind === 'farm'
      ? 'street'
      : kind === 'circus' || kind === 'greatCircus'
        ? 'track'
        : 'work';
/** Quarters of a year after the last block. */
const WORK_LASTS = 5;

export function moodsOf(t: Town): Moods {
  const known = towns.get(t);
  const [cuts, dry] = [cutsOf(t), dryStepsOf(t)];
  if (known?.revision === t.revision && known.cuts === cuts && known.dry === dry) return known.moods;
  const land = landOf(t.map);
  const moods = { ...land, grass: land.grass.slice(), paths: findPaths(t) };
  const { size } = t.map;
  const wide = size + 1;
  const worn = new Float32Array(wide * wide);
  const wear = (tile: number, much: number, reach: number) => {
    const [x, y] = [(tile % size) + 0.5, Math.floor(tile / size) + 0.5];
    for (let j = Math.max(0, Math.ceil(y - reach)); j <= Math.min(size, y + reach); j++)
      for (let i = Math.max(0, Math.ceil(x - reach)); i <= Math.min(size, x + reach); i++) {
        const at = j * wide + i;
        worn[at] = Math.max(worn[at], much * clamp(1.35 * (1 - Math.hypot(i - x, j - y) / reach)));
      }
  };
  const seats = theatreGrounds(t);
  t.buildingAt.forEach((id, tile) => {
    const b = t.bld(id);
    if (b) {
      const ground = seats?.get(tile);
      if (ground) {
        // People come only for a show. The grass stays, except on the place of the players.
        if (isTrodden(ground, tile % t.map.size, Math.floor(tile / t.map.size))) wear(tile, WORN.work, 1.5);
      } else wear(tile, WORN[wornBy(b.kind)], WORN_REACH);
    } else if (t.state.roads[tile]) wear(tile, WORN.street, 1.3);
  });
  // Round a pit where somebody still cuts, sledges and oxen wear the turf down. Afterwards it comes back.
  const pit = pitLandOf(t);
  pit?.cut.forEach((cut, tile) => {
    if (cut && pit.quarters[tile] < WORK_LASTS) wear(tile, WORN.work, 1.9);
  });
  for (let at = 0; at < worn.length; at++) {
    if (!worn[at]) continue;
    const from = at * MOOD_COUNT;
    for (let i = 0; i < MOOD_COUNT; i++) moods.grass[from + i] *= 1 - 0.55 * worn[at];
    moods.grass[from + TRODDEN] += worn[at];
  }
  // A marsh that dries: first wet grass where the pools were, then mud that people walk on, with weeds.
  const drier = new Float32Array(wide * wide);
  for (const [tile, step] of dry) {
    const at = Math.floor(tile / size) * wide + (tile % size);
    for (const corner of [at, at + 1, at + wide, at + wide + 1]) drier[corner] += step / DRY_STEPS / 4;
  }
  for (let at = 0; at < drier.length; at++) {
    if (!drier[at]) continue;
    const from = at * MOOD_COUNT;
    const marsh = moods.grass[from + MARSH];
    // The pools shrink from the first season on.
    moods.grass[from + MARSH] = marsh * (1 - drier[at]) ** 1.8;
    moods.grass[from + LUSH] += marsh * 3.2 * drier[at] * (1 - drier[at]) ** 2;
    moods.grass[from + MEADOW] += marsh * 1.4 * drier[at] * (1 - drier[at]);
    moods.grass[from + TRODDEN] += marsh * 0.9 * drier[at];
  }
  // Beside a ditch with water the grass is long and green.
  for (const [at, much] of greenBeside(t)) {
    const from = at * MOOD_COUNT;
    for (const mood of [PLAIN, MEADOW, DRY]) moods.grass[from + mood] *= 1 - 0.9 * much;
    moods.grass[from + LUSH] += 1.1 * much;
  }
  coverBattleground(t, moods);
  towns.set(t, { revision: t.revision, cuts, dry, moods });
  return moods;
}

/** While a fight lasts no bare earth shows between the men: the stony and the worn grass give way to the calm one. */
function coverBattleground(t: Town, moods: Moods) {
  const part = coverOf(t);
  if (!part) return;
  const wide = t.map.size + 1;
  moods.hill = moods.hill.slice();
  for (let y = Math.max(0, part.y + 1); y < Math.min(wide, part.y + part.deep); y++)
    for (let x = Math.max(0, part.x + 1); x < Math.min(wide, part.x + part.wide); x++) {
      const at = y * wide + x;
      const from = at * MOOD_COUNT;
      moods.hill[at] = 0;
      moods.grass[from + PLAIN] += moods.grass[from + DRY] + moods.grass[from + TRODDEN];
      moods.grass[from + DRY] = moods.grass[from + TRODDEN] = 0;
    }
}

/** The sides of a tile on the map. A path knows them by their number. */
const WAYS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const WIDE = 16;

/** Where people really walk over the grass: round the corner of two streets, down to the water, and into the wood. */
function findPaths(t: Town) {
  const { size, terrain, height } = t.map;
  const paths = new Uint8Array(size * size);
  const step = (tile: number, k: number) => {
    const [x, y] = xyOf(t, tile);
    const [nx, ny] = [x + WAYS[k][0], y + WAYS[k][1]];
    return inside(t, nx, ny) ? tileAt(t, nx, ny) : -1;
  };
  const isFree = (tile: number) =>
    !t.state.roads[tile] && !t.buildingAt[tile] && BUILDABLE.includes(terrain[tile]);

  /** The shortest way over free grass at one height. It marks the sides of the tiles on the way. */
  const walk = (starts: number[], isThere: (tile: number) => boolean, most: number, wide: number) => {
    const before = new Map<number, [from: number, way: number]>();
    const list = starts.map((tile) => ({ tile, far: 0 }));
    const seen = new Set(starts);
    for (const { tile, far } of list) {
      if (far && isThere(tile)) {
        for (let at = tile, next = before.get(at); next; at = next[0], next = before.get(at)) {
          const [from, way] = next;
          paths[at] |= (1 << ((way + 2) % 4)) | wide;
          if (isFree(from)) paths[from] |= (1 << way) | wide;
        }
        return;
      }
      if (far >= most) continue;
      // Another first side on each tile, so that the path is no straight line.
      const first = tileHash(tile, 5) % 4;
      for (let i = 0; i < 4; i++) {
        const way = (first + i) % 4;
        const next = step(tile, way);
        if (next < 0 || seen.has(next) || !isFree(next) || height[next] !== height[tile]) continue;
        seen.add(next);
        before.set(next, [tile, way]);
        list.push({ tile: next, far: far + 1 });
      }
    }
  };
  const beside = (test: (terrain: number) => boolean) => (tile: number) =>
    WAYS.some((_, k) => step(tile, k) >= 0 && test(terrain[step(tile, k)]));

  const isAtWood = beside((kind) => kind === TERRAIN.wood);
  const isAtWater = beside((kind) => kind === TERRAIN.water || kind === TERRAIN.sea);
  for (const b of t.state.blds) {
    if (b.site || (b.kind !== 'forester' && b.kind !== 'family')) continue;
    const { size: wide } = BUILDINGS[b.kind];
    const tiles: number[] = [];
    for (let j = 0; j < wide; j++) for (let i = 0; i < wide; i++) tiles.push(tileAt(t, b.x + i, b.y + j));
    walk(tiles, b.kind === 'forester' ? isAtWood : isAtWater, 14, WIDE);
  }

  t.state.roads.forEach((road, tile) => {
    if (!road) return;
    const ways = WAYS.filter((_, k) => step(tile, k) >= 0 && t.state.roads[step(tile, k)]);
    if (ways.length === 1) walk([tile], isAtWater, 8, 0);
  });

  // People do not walk round a corner when they can cut it.
  t.state.roads.forEach((road, tile) => {
    if (road || !isFree(tile)) return;
    let sides = 0;
    for (let k = 0; k < 4; k++) {
      const next = step(tile, k);
      if (next >= 0 && t.state.roads[next] && height[next] === height[tile]) sides |= 1 << k;
    }
    if ([3, 6, 12, 9].includes(sides) && !paths[tile])
      paths[tile] = sides | (tileHash(tile, 9) % 2 ? WIDE : 0);
  });
  return paths;
}

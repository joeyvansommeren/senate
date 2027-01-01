// The aqueduct. The player chooses a spring and the place of the tower, and the surveyors find the best line. It stays on
// the level of the spring, so it never crosses higher land. Its arches leave water and streets open: a street may cross it,
// but not follow it. The land below it is taken for everything else, as long as the tower stands.

import { PIECES } from '../data/beauty';
import {
  aqueductStages,
  CORNER,
  FIRST_PIPE_TAKES,
  type FirstPipe,
  TOWER_STAGE,
  WATER_BRIDGE,
  WATER_PARTS,
} from '../data/bigTown';
import { BUILDINGS } from '../data/buildings';
import { sizeOf } from '../data/footprint';
import { FOUNTAINS, isFountain, OVERFLOW } from '../data/fountains';
import { BUILDABLE, DEEP, TERRAIN } from '../data/terrain';
import type { StageDef } from '../data/works';
import { pieceAt, piecesOf } from './beautyLayout';
import { crossingAt } from './crossingLine';
import { dug } from './ditchLine';
import { drinks, isBelowWall } from './fountains';
import { isSpoilt } from './gold';
import { neighbours, tileAt, tilesIn, towerReaches, xyOf } from './ground';
import { isRedSpring } from './ironworks';
import type { Town } from './town';
import type { Bld, Kind, MapDef, Spring, State, Stock } from './types';

// ---------- springs ----------
/** A map from before the springs had names has one: that of its old channel. */
const ONLY_SPRING = 60;
export function springsOf(map: MapDef): Spring[] {
  if (map.springs) return map.springs;
  const tile = map.channel?.[0] ?? map.places.spring;
  return tile === undefined ? [] : [{ tile, water: ONLY_SPRING }];
}
const aqueducts = (t: Town) => t.listOf('aqueduct', ['aqueduct']);
/** One spring fills one aqueduct. */
export const freeSprings = (t: Town) =>
  springsOf(t.map).filter(({ tile }) => !aqueducts(t).some((b) => b.line![0] === tile));

/** Units that all aqueducts bring now. */
export const aqueductWater = (t: Town) =>
  aqueducts(t).reduce((sum, b) => sum + waterAt(t, b, b.work!.done), 0);
/** Units that this aqueduct brings after so many stages. */
export function waterAt(t: Town, b: Bld, stages: number) {
  const spring = springsOf(t.map).find(({ tile }) => tile === b.line![0]);
  const dry = b.work!.stone && stages >= WATER_BRIDGE.stage ? WATER_BRIDGE.water : 1;
  return Math.round((spring?.water ?? 0) * WATER_PARTS[stages] * dry);
}

// ---------- what its tower serves ----------
/** Ask before ordering stage three. Give startStage the material as its answer. */
export function pierOffers(t: Town, b: Bld) {
  if (!t.rules.stone || b.kind !== 'aqueduct' || !b.line) return [];
  const line = b.line;
  return (['timber', 'stone'] as const).map((material) => {
    const stone = material === 'stone';
    const stage = aqueductStages(line.length, stone)[WATER_BRIDGE.stage - 1];
    // What the finished aqueduct brings.
    const water = waterAt(
      t,
      { ...b, work: { ...b.work!, stone: stone || undefined } },
      WATER_PARTS.length - 1,
    );
    return { material, water, ...stage };
  });
}
export function towerServes(t: Town, b: Bld, x: number, y: number) {
  const { waterReach, height } = t.map;
  return (
    b.work!.done >= TOWER_STAGE &&
    height[tileAt(t, x, y)] <= height[b.line![0]] &&
    (x - b.x) ** 2 + (y - b.y) ** 2 <= waterReach ** 2
  );
}
export const newTowerReaches = (t: Town, x: number, y: number) =>
  t.rules.bigTown && aqueducts(t).some((b) => towerServes(t, b, x, y));

/** Does the first pipe of a tower near this place lead to its kind? */
export const hasFirstPipe = (t: Town, pipe: FirstPipe, x: number, y: number) =>
  t.rules.bigTown && aqueducts(t).some((b) => b.work!.answer === pipe && towerServes(t, b, x, y));

/** Units of water that the town would save if the first pipe of this tower led there. */
export function firstPipeSaves(t: Town, b: Bld, pipe: FirstPipe): number {
  const ready = { ...b, work: { ...b.work!, done: TOWER_STAGE } };
  const kinds: Kind[] = pipe === 'streets' ? FOUNTAINS : ['baths', 'largeBaths'];
  const places =
    pipe === 'gardens'
      ? piecesOf(t).map(({ kind, tile }) => ({
          saves: PIECES[kind].water * (1 - FIRST_PIPE_TAKES[pipe]),
          at: xyOf(t, tile),
        }))
      : t.state.blds
          .filter((b) => kinds.includes(b.kind) && drinks(b))
          .map(({ kind, x, y }) => {
            const below = pipe === 'baths' && isBelowWall(t, { kind, x, y });
            return {
              saves: waterWith(kind, false, below) - waterWith(kind, true, below),
              at: [x, y] as const,
            };
          });
  return places
    .filter(({ saves, at: [x, y] }) => saves && towerServes(t, ready, x, y) && !hasFirstPipe(t, pipe, x, y))
    .reduce((sum, { saves }) => sum + saves, 0);
}

/** Units of water that a building takes, or would take here. */
export const waterFor = (t: Town, kind: Kind, x: number, y: number) =>
  waterWith(
    kind,
    hasFirstPipe(t, pipeTo(kind), x, y),
    pipeTo(kind) === 'baths' && isBelowWall(t, { kind, x, y }),
  );
const pipeTo = (kind: Kind): FirstPipe => (isFountain(kind) ? 'streets' : 'baths');
/** The same with or without the first pipe of a tower, and with or without what runs over at a wall of fountains. One or the other: nobody
 * brings half of a half. In whole units, as the panel counts them. */
export function waterWith(kind: Kind, hasPipe: boolean, hasOverflow: boolean): number {
  const units = BUILDINGS[kind].water ?? 0;
  return Math.ceil(
    units * Math.min(hasPipe ? FIRST_PIPE_TAKES[pipeTo(kind)] : 1, hasOverflow ? OVERFLOW.takes : 1),
  );
}

// ---------- the line ----------
/** Water never climbs, and nobody digs through a mountain. */
const isLevel = ({ terrain, height }: MapDef, spring: number, tile: number) =>
  terrain[tile] !== TERRAIN.mountain && height[tile] <= height[spring];
const WET: number[] = [...DEEP, TERRAIN.ford, TERRAIN.marsh];

const isStreet = (t: Town, tile: number | undefined) => tile !== undefined && t.state.roads[tile] > 0;

/** The cheapest ways of the water from one spring to every tile. */
interface Flood {
  cost: Uint16Array;
  from: Int32Array;
}
const NEVER = 65535;
/** A tower in the hand asks for each place under the pointer, so the ways stay until the layout changes. */
const FLOODS = new WeakMap<Town, { revision: number; known: Map<string, Flood | null> }>();
function floodOf(t: Town, spring: number, isFree = false): Flood | null {
  let kept = FLOODS.get(t);
  if (kept?.revision !== t.revision) {
    kept = { revision: t.revision, known: new Map() };
    FLOODS.set(t, kept);
  }
  const key = `${spring} ${isFree}`;
  let found = kept.known.get(key);
  if (found === undefined) {
    found = flood(t, spring, isFree);
    kept.known.set(key, found);
  }
  return found;
}
/** Does something of the player stand on this tile? */
const isBuilt = (t: Town, tile: number) =>
  !!t.buildingAt[tile] || dug(t, tile) || !!pieceAt(t, tile) || !!crossingAt(t, tile) || isWaterLand(t, tile);

/** Each tile costs 1 and each corner CORNER, so long straight lines win. The line passes straight over streets, water and
 * the bed of the old channel: a corner is a solid pier. A street below it is one tile wide, for between two tiles of the
 * line stands a pier too. With "isFree" only the land counts, to find out what stands in the way. */
function flood(t: Town, spring: number, isFree: boolean): Flood | null {
  const { size, terrain, height } = t.map;
  const bed = new Set(t.map.channel);
  const needsArch = (tile: number) => bed.has(tile) || WET.includes(terrain[tile]);
  const isOpen = (tile: number) =>
    isLevel(t.map, spring, tile) &&
    (height[tile] < height[spring] || !needsArch(tile)) &&
    (isFree || !isBuilt(t, tile));
  if (!isFree && (t.buildingAt[spring] || pieceAt(t, spring) || isStreet(t, spring))) return null;

  // A place is a tile and the direction in which the line came there. Direction 4 is the spring itself.
  const steps = [1, -1, size, -size];
  const from = new Int32Array(size * size * 5).fill(-1);
  const cost = new Uint16Array(size * size * 5).fill(NEVER);
  const start = spring * 5 + 4;
  cost[start] = 0;
  // One list of places for each cost.
  const rings: number[][] = [[start]];
  for (let now = 0; now < rings.length; now++)
    for (const place of rings[now] ?? []) {
      if (cost[place] !== now) continue;
      const tile = Math.floor(place / 5);
      const came = place % 5;
      const mustGoOn = came < 4 && (isStreet(t, tile) || needsArch(tile));
      for (const next of neighbours(t, tile)) {
        const way = steps.indexOf(next - tile);
        const turns = came < 4 && way !== came;
        if (turns && mustGoOn) continue;
        if (!isOpen(next) || (isStreet(t, tile) && isStreet(t, next))) continue;
        const sum = now + 1 + (turns ? CORNER : 0);
        if (sum >= cost[next * 5 + way]) continue;
        cost[next * 5 + way] = sum;
        from[next * 5 + way] = place;
        rings[sum] ??= [];
        rings[sum].push(next * 5 + way);
      }
    }
  return { cost, from };
}
/** The cheapest line to a tower on these tiles, without the tower. Null if there is none. */
function lineIn(found: Flood | null, spring: number, tower: number[]): number[] | null {
  if (!found || tower.includes(spring)) return null;
  const { cost, from } = found;
  const ends = tower
    .flatMap((tile) => [0, 1, 2, 3].map((way) => tile * 5 + way))
    .filter((place) => cost[place] < NEVER)
    .sort((a, b) => cost[a] - cost[b]);
  for (const end of ends) {
    const line: number[] = [];
    for (let place = from[end]; place >= 0; place = from[place]) line.push(Math.floor(place / 5));
    // Where no corner may stand, the cheapest way could turn round and cross itself.
    if (new Set(line).size === line.length) return line.reverse();
  }
  return null;
}
/** The line to a tower here: from this spring, or else from the one with the shortest line. */
export function aqueductLine(t: Town, x: number, y: number, spring?: number): number[] | null {
  const tower = tilesIn(t, x, y, BUILDINGS.aqueduct.size);
  let best: number[] | null = null;
  for (const { tile } of freeSprings(t)) {
    if ((spring !== undefined && tile !== spring) || !isLevel(t.map, tile, tower[0])) continue;
    if (isSpoilt(t, tile) || isRedSpring(t, tile)) continue;
    const line = lineIn(floodOf(t, tile), tile, tower);
    if (line && (!best || line.length < best.length)) best = line;
  }
  return best;
}

// ---------- the choice between the springs ----------
export interface SpringOffer {
  /** The tile of the spring, and its name on the map. */
  spring: number;
  name: string;
  /** Units, when all stages are ready. */
  water: number;
  line: number[] | null;
  /** All stages together. Goods in units. */
  coins: number;
  goods: Stock;
  months: number;
  /** Why no water comes from there: another aqueduct drinks it, the place lies higher, or nothing leads there. */
  why?: 'used' | 'gold' | 'high' | 'built' | 'land';
  /** What stands in the way, for "built". */
  inWay: number[];
  /** The part of the land around the tower that lies low enough. */
  part: number;
  /** Homes there that no tower reaches now. */
  homes: number[];
}
/** All springs of the map for a tower with its first tile here, the best one first. */
export function springOffers(t: Town, x: number, y: number): SpringOffer[] {
  const tower = tilesIn(t, x, y, BUILDINGS.aqueduct.size);
  const free = new Set(freeSprings(t).map(({ tile }) => tile));
  const offers = springsOf(t.map).map(({ tile, water }): SpringOffer => {
    const isHigh = !isLevel(t.map, tile, tower[0]);
    const isBrown = isSpoilt(t, tile) || isRedSpring(t, tile);
    const line = free.has(tile) && !isHigh && !isBrown ? lineIn(floodOf(t, tile), tile, tower) : null;
    const stages = line ? aqueductStages(line.length) : [];
    const sum = (of: (stage: StageDef) => number) => stages.reduce((all, stage) => all + of(stage), 0);
    const wish =
      line || isHigh || isBrown || !free.has(tile) ? null : lineIn(floodOf(t, tile, true), tile, tower);
    return {
      spring: tile,
      name: Object.values(t.map.sights ?? {}).find((sight) => sight.tile === tile)?.name ?? '',
      water,
      line,
      coins: sum(({ coins }) => coins),
      goods: { pottery: sum(({ goods }) => goods.pottery ?? 0), wood: sum(({ goods }) => goods.wood ?? 0) },
      months: sum(({ months }) => months),
      ...(!line && {
        why: !free.has(tile) ? 'used' : isBrown ? 'gold' : isHigh ? 'high' : wish ? 'built' : 'land',
      }),
      inWay: wish?.filter((one) => one !== tile && isBuilt(t, one)) ?? [],
      ...landAround(t, x, y, t.map.height[tile]),
    };
  });
  return offers.sort((a, b) => Number(!a.line) - Number(!b.line) || a.coins - b.coins);
}
function landAround(t: Town, x: number, y: number, level: number) {
  const { size, height, waterReach: far, terrain } = t.map;
  let [all, low] = [0, 0];
  for (let b = Math.max(0, y - far); b <= Math.min(size - 1, y + far); b++)
    for (let a = Math.max(0, x - far); a <= Math.min(size - 1, x + far); a++) {
      const tile = b * size + a;
      if ((a - x) ** 2 + (b - y) ** 2 > far ** 2 || !BUILDABLE.includes(terrain[tile])) continue;
      all++;
      if (height[tile] <= level) low++;
    }
  const homes = t
    .listOf('plot', ['plot'])
    .filter(
      (h) =>
        (h.x - x) ** 2 + (h.y - y) ** 2 <= far ** 2 &&
        height[tileAt(t, h.x, h.y)] <= level &&
        !towerReaches(t, h.x, h.y),
    );
  return { part: all ? low / all : 0, homes: homes.map(({ id }) => id) };
}

/** Asked for thousands of tiles. A new list of aqueducts comes with each change of the buildings. */
const LAND = new WeakMap<Bld[], Set<number>>();
/** Nothing is built on these: the land below an aqueduct, and the springs. */
export function isWaterLand(t: Town, tile: number) {
  if (!t.rules.bigTown) return false;
  const all = aqueducts(t);
  let land = LAND.get(all);
  if (!land) {
    land = new Set([...springsOf(t.map).map((one) => one.tile), ...all.flatMap((b) => b.line!)]);
    LAND.set(all, land);
  }
  return land.has(tile);
}

/** Which of the two lies on these tiles? For the words. */
export const waterLandOn = (t: Town, tiles: number[]): 'spring' | 'arches' | undefined =>
  !tiles.some((tile) => isWaterLand(t, tile))
    ? undefined
    : freeSprings(t).some(({ tile }) => tiles.includes(tile))
      ? 'spring'
      : 'arches';

/** May this tile become street, together with all of these? A street crosses an aqueduct straight, and one tile wide: see
 * survey(). So of a street along the arches no tile is paved, and not every second one. */
function mayCross(t: Town, tile: number, all: ReadonlySet<number>): boolean {
  if (!isWaterLand(t, tile)) return true;
  const b = aqueducts(t).find(({ line }) => line!.includes(tile));
  // A spring that is still free.
  if (!b) return false;
  const line = b.line!;
  const i = line.indexOf(tile);
  if (!i) return false;
  const [before, after] = [line[i - 1], line[i + 1]];
  const next = 2 * tile - before;
  const isStraight =
    after === undefined ? tilesIn(t, b.x, b.y, BUILDINGS.aqueduct.size).includes(next) : after === next;
  return isStraight && ![before, after].some((beside) => all.has(beside) || isStreet(t, beside));
}
/** Those of these tiles that may become street. */
export function outsideArches(t: Town, tiles: number[]): number[] {
  const all = new Set(tiles);
  return tiles.filter((tile) => mayCross(t, tile, all));
}
/** Two new street tiles that would lie along the arches: only a street that crosses them can go there. Who looks for the way
 * of a new street asks this, else the player pays for a street with a hole in it. */
export const isAlongArches = (t: Town, one: number, next: number) =>
  isWaterLand(t, one) && isWaterLand(t, next);
// A search for a new street asks about one tile at a time, usually far from any arch.
export const goesUnderOne = (t: Town, tile: number) =>
  !isWaterLand(t, tile) || outsideArches(t, [tile]).length === 1;
export const goesUnder = (t: Town, tiles: number[]) =>
  tiles.length === 1 ? goesUnderOne(t, tiles[0]) : outsideArches(t, tiles).length === tiles.length;

/** Are the lines of a saved town whole? They are not surveyed again: a shorter way may have opened since. */
export function areLinesWhole({ blds }: State, map: MapDef) {
  const towers = blds.filter((b) => b.kind === 'aqueduct');
  if (!towers.length) return true;
  const { size } = map;
  const taken = new Set(blds.flatMap((b) => tilesIn({ map }, b.x, b.y, sizeOf(b))));
  const isBeside = (a: number, b: number) =>
    Math.abs((a % size) - (b % size)) + Math.abs(Math.floor(a / size) - Math.floor(b / size)) === 1;
  const springs = new Set(springsOf(map).map(({ tile }) => tile));
  return towers.every((b) => {
    const { line } = b;
    // Each spring only once.
    return (
      Array.isArray(line) &&
      springs.delete(line[0]) &&
      new Set(line).size === line.length &&
      tilesIn({ map }, b.x, b.y, sizeOf(b)).some((tile) => isBeside(tile, line.at(-1)!)) &&
      line.every(
        (tile, i) =>
          Number.isInteger(tile) &&
          tile >= 0 &&
          tile < size * size &&
          isLevel(map, line[0], tile) &&
          !taken.has(tile) &&
          (!i || isBeside(tile, line[i - 1])),
      )
    );
  });
}

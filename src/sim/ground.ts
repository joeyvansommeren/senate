// Tiles, streets and distances, and where a building may stand.

import { LARGE_BUILDINGS } from '../data/bigTown';
import { BUILDINGS } from '../data/buildings';
import { ELITE } from '../data/elite';
import { type Fronted, type Size, sidesOf, sizeOf, spanOf } from '../data/footprint';
import { FOUNTAINS } from '../data/fountains';
import { isGod } from '../data/gods';
import { FORESTER } from '../data/goods';
import { GREAT, isGiant, isGreat } from '../data/greatWorks';
import { INN_REACH, isPostKind } from '../data/posts';
import { IN_WATER, isShoreKind } from '../data/shore';
import { BUILDABLE, DEEP, PAVABLE, TERRAIN } from '../data/terrain';
import { GROUND_REASON, PLACE_PROBLEMS } from '../data/text';
import { WHARF_WORDS } from '../data/text/posts';
import { theatreStages } from '../data/theatre';
import { PRESSES } from '../data/vines';
import { isWarKind } from '../data/war/pieces';
import {
  aqueductLine,
  goesUnderOne,
  isAlongArches,
  newTowerReaches,
  outsideArches,
  waterFor,
  waterLandOn,
} from './aqueduct';
import { isAtGate, streetBelow } from './arch';
import { care, publicWater } from './beautyCare';
import { crossesWall, overStreet, pieceAt } from './beautyLayout';
import { hasBrewWater } from './brewer';
import { type CoastProblem, coastProblem, deadEnd } from './coast';
import { wantsMint } from './coin';
import { crossingAt, onFerry, streetHeight, streetStep } from './crossingLine';
import { soilAt } from './ditches';
import { cutAt, dug } from './ditchLine';
import { eliteCount, eliteLimitWords, eliteProblem, waterOfHouses } from './elite';
import { hasFields, isField } from './fieldLand';
import { drinks, openWalls } from './fountains';
import { godProblem, godRefusal } from './gods';
import { drinksBelow, hasGold, stretchOf, washerOf } from './gold';
import { carriesOnSlope, lowestUnder, worksLike } from './greatGround';
import { treesStayAt } from './greatTrees';
import { mayStake } from './greatWorks';
import { isToolHidden } from './hidden';
import { hasOre, oreProblem, rockTiles } from './ironworks';
import { landProblem } from './land';
import { landingsCutOff } from './landing';
import { isLightPlace } from './lighthouse';
import { landRequest } from './patronHouse';
import { isInSmoke } from './peace';
import { pitBank } from './pit';
import { hasPits, PIT_IN_LAND } from './pitLand';
import { hasSea, isWeirPlace, shoreProblem } from './shore';
import { closedWater, closesWater, launchWater, needsShore, shoreSide } from './shoreSide';
import { mayStrike } from './silver';
import { bankAt } from './stoneLand';
import { Distances, netOf } from './streetNet';
import { hasQuayNear } from './sundial';
import { canHaveClerks } from './taxes';
import { theatreBack } from './theatreLand';
import { areHomesNear, isGraveNear } from './tomb';
import type { Town } from './town';
import type { Bld, Kind } from './types';
import { isArmed } from './war/book';
import { atTheBar, isShut, wallAt } from './war/wallLine';
import { quaysCutOff, wayToEdge } from './water';
import { hasWideWater } from './waters';
import { conduitRuns, waterSupply } from './works';

// ---------- tiles ----------
export const tileAt = (t: Pick<Town, 'map'>, x: number, y: number) => y * t.map.size + x;
export const xyOf = (t: Pick<Town, 'map'>, tile: number): [number, number] => [
  tile % t.map.size,
  Math.floor(tile / t.map.size),
];
export const inside = (t: Town, x: number, y: number) => x >= 0 && y >= 0 && x < t.map.size && y < t.map.size;

/** The tiles on the four sides. A search can reuse its own list for each turn. */
export function neighbours(t: Pick<Town, 'map'>, tile: number, tiles: number[] = []): number[] {
  const size = t.map.size;
  const x = tile % size;
  const y = Math.floor(tile / size);
  tiles.length = 0;
  if (y > 0) tiles.push(tile - size);
  if (x < size - 1) tiles.push(tile + 1);
  if (y < size - 1) tiles.push(tile + size);
  if (x > 0) tiles.push(tile - 1);
  return tiles;
}

export function tilesIn(t: Pick<Town, 'map'>, x: number, y: number, size: Size): number[] {
  const tiles: number[] = [];
  const [wide, deep] = spanOf(size);
  for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) tiles.push(tileAt(t, x + i, y + j));
  return tiles;
}
export const tilesOf = (t: Town, b: Fronted & { x: number; y: number }) => tilesIn(t, b.x, b.y, sizeOf(b));
/** A building, a wall, or what a fire left of a building, stands on this ground now, and it is none of these. Undo brings nothing back there. */
export const isTaken = (t: Town, tiles: number[], ...own: number[]) =>
  tiles.some((tile) => {
    const id = standsAt(t, tile);
    return id > 0 && !own.includes(id);
  });
/** The number of what stands here, also of a part of the wall. */
export const standsAt = (t: Town, tile: number) => wallAt(t, tile)?.id ?? t.buildingAt[tile];

/** Would a street on this tile lead to a door at this level? Nobody steps off a deck, and a ramp lies higher than the land. */
export const isBesideDoor = (t: Town, tile: number, level: number) =>
  !cutAt(t, tile) && !crossingAt(t, tile)?.water && Math.abs(streetHeight(t, tile) - level) <= 1;

/** Street tiles beside a place, not more than one level higher or lower. */
export function doorsAt(
  t: Town,
  x: number,
  y: number,
  size: Size,
  streets?: ReadonlySet<number>,
  level = t.map.height[tileAt(t, x, y)],
): number[] {
  const doors: number[] = [];
  const add = (a: number, b: number) => {
    if (!inside(t, a, b)) return;
    const tile = tileAt(t, a, b);
    if ((t.state.roads[tile] || streets?.has(tile)) && isBesideDoor(t, tile, level)) doors.push(tile);
  };
  const [wide, deep] = spanOf(size);
  for (let k = 0; k < Math.max(wide, deep); k++) {
    if (k < wide) add(x + k, y - 1);
    if (k < deep) add(x + wide, y + k);
    if (k < wide) add(x + k, y + deep);
    if (k < deep) add(x - 1, y + k);
  }
  return doors;
}
/** The doors of a building. The town keeps them until the layout changes. */
export function doorsOf(t: Town, b: Bld): number[] {
  const corner = tileAt(t, b.x, b.y);
  const known = t.doors.get(b.id);
  if (known?.corner === corner) return known.tiles;
  // The builders of a great work cut a slope away, down to its lowest tile.
  const floor = isGreat(b.kind) ? lowestUnder(t.map, b) : undefined;
  const tiles = doorsAt(t, b.x, b.y, sizeOf(b), undefined, floor);
  t.doors.set(b.id, { corner, tiles });
  return tiles;
}

type Place = Pick<Bld, 'kind' | 'x' | 'y' | 'front'>;
/** Tiles from one building to the other, of any size. 1 = wall to wall. */
export function wallGap(a: Place, b: Place) {
  const [one, other] = [sidesOf(a), sidesOf(b)];
  return Math.max(b.x - a.x - one[0], a.x - b.x - other[0], b.y - a.y - one[1], a.y - b.y - other[1]) + 1;
}

// ---------- ways along the streets ----------
/** Can you walk from one tile to the next one? */
export const linked = (t: Town, a: number, b: number) =>
  !!t.state.roads[a] && !!t.state.roads[b] && streetStep(t, a, b) > 0;

/** For somebody who is on this way already, so it is never a wall. A closed raft brings its last people over at its own pace. */
export const stepCost = (t: Town, a: number, b: number) => streetStep(t, a, b) || (onFerry(t, a) ? 2 : 1);

/** Distances from the nearest of these tiles. Uphill counts double. */
export const distancesFromAll = (t: Town, sources: number[]) => new Distances(netOf(t), sources);

/** Distances from one tile. The town keeps them until a street changes. */
export function distancesFrom(t: Town, tile: number, cart = false): Distances {
  const net = netOf(t);
  // Carts keep the ordinary distances. Only a footbridge calls for a second set, for people.
  const key = !cart && net.onFoot ? ~tile : tile;
  let known = t.distances.get(key);
  if (!known) {
    known = new Distances(net, [tile], cart);
    t.distances.set(key, known);
  }
  return known;
}

/** The way back to where the distances start. Tiles after the start, up to and including "to". */
export function wayTo(from: Distances, to: number): number[] | null {
  if (from.stepsTo(to) < 0) return null;
  const tiles: number[] = [];
  for (let tile = to, before = from.tileBefore(to); before >= 0; before = from.tileBefore(tile)) {
    tiles.push(tile);
    tile = before;
  }
  return tiles.reverse();
}

/** Tiles after a, up to and including b. Empty if a = b, null if there is no way. */
export const path = (t: Town, a: number, b: number) => wayTo(distancesFrom(t, a), b);

/** The two doors that lie nearest to each other, one of each group. */
function nearestDoors(t: Town, from: number[], to: number[], cart = false) {
  let best: { start: number; end: number; distances: Distances } | undefined;
  let shortest = Number.POSITIVE_INFINITY;
  for (const start of from) {
    const distances = distancesFrom(t, start, cart);
    for (const end of to) {
      const steps = distances.stepsTo(end);
      if (steps < 0 || steps >= shortest) continue;
      shortest = steps;
      best = { start, end, distances };
    }
  }
  return best;
}
/** Shortest way from one group of doors to another. */
export function pathBetween(t: Town, from: number[], to: number[], cart = false): number[] | null {
  const best = nearestDoors(t, from, to, cart);
  return best ? [best.start, ...wayTo(best.distances, best.end)!] : null;
}
/** Tiles of that way after the first one, Infinity if there is no way. Much quicker than the way itself. */
export function tilesBetween(t: Town, from: number[], to: number[], cart = false): number {
  const best = nearestDoors(t, from, to, cart);
  return best ? best.distances.tilesTo(best.end) : Number.POSITIVE_INFINITY;
}
/** Streets behind shut gates to which a road leads from the gate of the map. */
function beyondTheBars(t: Town, cart: boolean): number[] {
  const reached = [t.map.gate];
  const comesTo = (tile: number) => reached.some((from) => distancesFrom(t, from, cart).stepsTo(tile) >= 0);
  const bars = atTheBar(t);
  // Behind one gate there may be another one.
  for (let isNew = true; isNew; ) {
    isNew = false;
    for (const [one, other] of bars)
      if (comesTo(one) !== comesTo(other)) {
        reached.push(comesTo(one) ? other : one);
        isNew = true;
      }
  }
  return reached.slice(1);
}
/** Does a street join these two? While the gates are shut, a street that ends at the bar still counts as a road to the world: nobody has to
 * build another one. Who walks it asks pathBetween(), and finds the bar. */
export function isJoined(t: Town, from: number[], to: number[], cart = false) {
  const { gate } = t.map;
  if (isShut(t) && (from.includes(gate) || to.includes(gate))) {
    const beyond = beyondTheBars(t, cart);
    if (from.includes(gate)) from = [...from, ...beyond];
    if (to.includes(gate)) to = [...to, ...beyond];
  }
  for (const start of from) {
    const distances = distancesFrom(t, start, cart);
    for (const end of to) if (distances.stepsTo(end) >= 0) return true;
  }
  return false;
}

/** Steps to each tile within reach, for errands. Hills do not count here. */
export function stepsAround(t: Town, sources: number[], max: number): Map<number, number> {
  const { tiles, numberOf, next, ferry } = netOf(t);
  if (ferry) {
    // All four ways off one tile cost the same. A ring is visited only after shorter ways have had their turn.
    const near = new Map<number, number>();
    const rings: number[][] = [sources];
    for (let n = 0; n < rings.length; n++)
      for (const tile of rings[n] ?? []) {
        if (near.has(tile)) continue;
        near.set(tile, n);
        const at = numberOf[tile];
        const after = n + 1 + ferry[at];
        if (at < 0 || after > max) continue;
        rings[after] ??= [];
        for (let edge = at * 4; edge < at * 4 + 4; edge++)
          if (next[edge] >= 0) rings[after].push(tiles[next[edge]]);
      }
    return near;
  }
  const steps = new Map<number, number>(sources.map((tile) => [tile, 0]));
  // A Map also visits what joins it on the way.
  for (const [tile, here] of steps) {
    const at = numberOf[tile];
    if (at < 0 || here >= max) continue;
    for (let link = at * 4; link < at * 4 + 4; link++)
      if (next[link] >= 0 && !steps.has(tiles[next[link]])) steps.set(tiles[next[link]], here + 1);
  }
  return steps;
}

// ---------- where things may stand ----------
export function canPave(t: Town, tile: number) {
  if (t.state.roads[tile] || t.buildingAt[tile] || dug(t, tile) || !PAVABLE.includes(soilAt(t, tile)))
    return false;
  const piece = pieceAt(t, tile);
  return (!piece || overStreet(piece.kind)) && goesUnderOne(t, tile);
}

/** What a street on these tiles would really lay, if the coins last. The preview asks the same. */
export const pavedOf = (t: Town, tiles: number[]) =>
  outsideArches(
    t,
    tiles.filter((tile) => canPave(t, tile)),
  );

/** The places in a line of tiles where the next tile lies more than one level higher or lower: no street goes on there. */
export const cliffsOn = (t: Town, tiles: number[]) =>
  tiles.flatMap((tile, i) => (i && !streetStep(t, tiles[i - 1], tile) ? [i] : []));

const waterOf = (t: Town, { kind, x, y }: Bld) => waterFor(t, kind, x, y);
// A dry place keeps its claim for repairs, but draws no water in the meantime.
export function waterUsed(t: Town) {
  let used = publicWater(t);
  if (t.rules.bigTown) for (const id of dryPlaces(t)) used -= waterOf(t, t.bld(id)!);
  return used + (t.state.freePlay ? waterOfHouses(t) + care(t).used : 0);
}

/** Water flows down: the tower does not reach higher ground. */
export function towerReaches(t: Town, x: number, y: number) {
  const { tower, waterReach, height } = t.map;
  const near = (x - tower.x) ** 2 + (y - tower.y) ** 2 <= waterReach ** 2;
  if (near && height[tileAt(t, x, y)] <= height[tileAt(t, tower.x, tower.y)]) return true;
  return newTowerReaches(t, x, y);
}
/** Many homes and roofs ask this. It changes only with the buildings and with the water. */
const DRY = new WeakMap<Bld[], { supply: number; open: number; dry: Set<number> }>();
/** A lost channel can leave too little water. Fountains come before the baths, oldest first within each group. */
export function dryPlaces(t: Town): ReadonlySet<number> {
  const supply = waterSupply(t);
  const all = t.listOf('fountains', FOUNTAINS);
  const known = DRY.get(all);
  // Each roof asks this in summer, so only the walls of fountains are looked at: a small one always drinks.
  const open = openWalls(t);
  if (known?.supply === supply && known.open === open) return known.dry;
  const fountains = all.filter(drinks);
  const dry = new Set<number>();
  DRY.set(all, { supply, open, dry });
  let left = supply;
  for (const places of [fountains, t.listOf('all baths', ['baths', 'largeBaths'])]) {
    for (const b of places) {
      const units = waterOf(t, b);
      if (units > left || !towerReaches(t, b.x, b.y)) dry.add(b.id);
      else left -= units;
    }
  }
  return dry;
}

/** Does this ground lie against one of the sides? */
const touches = (t: Town, tiles: number[], ground: number[]) =>
  tiles.some((tile) => neighbours(t, tile).some((next) => ground.includes(t.map.terrain[next])));

/** Deep water beside these tiles, at most one level lower: nobody moors under a high rock. */
const isAtWater = (t: Town, tiles: number[]) =>
  tiles.some((tile) =>
    neighbours(t, tile).some(
      (next) => DEEP.includes(t.map.terrain[next]) && t.map.height[tile] - t.map.height[next] <= 1,
    ),
  );

/** Tiles of wood around a building, for the forester. */
export function treesNear(t: Town, x: number, y: number, size: number) {
  let trees = 0;
  for (let b = y - FORESTER.within; b < y + size + FORESTER.within; b++)
    for (let a = x - FORESTER.within; a < x + size + FORESTER.within; a++)
      if (inside(t, a, b) && t.map.terrain[tileAt(t, a, b)] === TERRAIN.wood) trees++;
  return trees;
}

export type PlaceProblem =
  | 'closed'
  | 'limit'
  | 'noChannel'
  | 'well'
  | 'oldTower'
  | 'spring'
  | 'arches'
  | 'outside'
  | 'taken'
  | 'terrain'
  | 'rock'
  | 'noRock'
  | 'pit'
  | 'spent'
  | 'onClay'
  | 'slope'
  | 'street'
  | 'clay'
  | 'bank'
  | 'shore'
  | CoastProblem
  | 'launch'
  | 'cutsWater'
  | 'oreRock'
  | 'ore'
  | 'river'
  | 'flats'
  | 'seaNear'
  | 'hut'
  | 'beds'
  | 'onePort'
  | 'oneInn'
  | 'farFromGate'
  | 'trees'
  | 'oaks'
  | 'meadow'
  | 'fish'
  | 'noExit'
  | 'oneTheatre'
  | 'oneMint'
  | 'oneWasher'
  | 'noSand'
  | 'drinksBelow'
  | 'bankForSeats'
  | 'one'
  | 'sameGod'
  | 'notThisLand'
  | 'oneWork'
  | 'stakes'
  | 'pigOaks'
  | 'lastTrees'
  | 'overStreet'
  | 'atGate'
  | 'inSmoke'
  | 'openWater'
  | 'homesNear'
  | 'graveNear'
  | 'quayFar'
  | 'dianaTrees'
  | 'godPlaces'
  | 'godWants'
  | 'dry'
  | 'tower'
  | 'water'
  | 'money';

const ON_FARMLAND: Kind[] = ['farm', 'beans'];
const OLD_FARMS: Kind[] = ['farm', 'beans'];
const NEW_FARMS: Kind[] = ['farmhouse', 'pump', ...PRESSES];
const ON_THE_BANK: Kind[] = ['landing', 'quay'];

/** The ground on which this kind may stand. Whoever asks later if a building or its ruin can lie there asks here too, so that a
 * new kind of building has one answer. */
/** Stakes also stand between trees. */
const ON_STAKES = [...BUILDABLE, TERRAIN.wood];
export function groundFor(kind: Kind): readonly number[] {
  if (kind === 'oysterbed') return [TERRAIN.water, TERRAIN.sea];
  if (IN_WATER.includes(kind)) return [TERRAIN.water];
  // Its front stands in the water.
  if (kind === 'port') return [...BUILDABLE, ...DEEP];
  return kind === 'pans' ? [TERRAIN.sand] : drySoil(kind);
}
/** The same by the rules of this town: before plan 38 a port stood on dry ground, and oysters in the river. */
const groundNow = (t: Town, kind: Kind) => {
  if (t.rules.coast && !(kind === 'port' && !hasWideWater(t.map))) return groundFor(kind);
  return kind === 'port' ? BUILDABLE : kind === 'oysterbed' ? [TERRAIN.water] : groundFor(kind);
};
const drySoil = (kind: Kind): readonly number[] =>
  ON_FARMLAND.includes(kind)
    ? [TERRAIN.farmland]
    : kind === 'lighthouse'
      ? DEEP
      : isGreat(kind)
        ? isGiant(kind)
          ? [...ON_STAKES, TERRAIN.clay, TERRAIN.farmland]
          : ON_STAKES
        : kind === 'farmhouse' || PRESSES.includes(kind)
          ? [...BUILDABLE, TERRAIN.farmland]
          : BUILDABLE;

/** The same obstacles for a whole building and for each tile in its preview. "small": the ground of the small work round which a giant
 * grows. That work and the streets beside it go into the giant. */
export function occupied(
  t: Town,
  tile: number,
  below?: number[],
  streets?: ReadonlySet<number>,
  small?: ReadonlySet<number>,
) {
  return !!(
    (t.buildingAt[tile] && !small?.has(tile)) ||
    (t.state.roads[tile] && !small && !below?.includes(tile)) ||
    streets?.has(tile) ||
    pieceAt(t, tile) ||
    dug(t, tile) ||
    isField(t, tile)
  );
}

/** The first reason why this building cannot stand here. Undefined means that the place is good. */
export function placeProblem(
  t: Town,
  kind: Kind,
  x: number,
  y: number,
  spring?: number,
  streets?: ReadonlySet<number>,
  front = 0,
  /** A giant grows round this small work. What stands there, and the streets on the new ground, go into it: see giants.ts. */
  small?: Fronted & { x: number; y: number },
): PlaceProblem | undefined {
  if (isToolHidden(t, kind)) return 'closed';
  if (kind === 'patron') {
    if (!landRequest(t)) return 'closed';
    if (eliteCount(t) >= ELITE.most) return 'limit';
  }
  if (kind === 'clerks' && !canHaveClerks(t)) return 'closed';
  const rich = kind === 'elite' && eliteProblem(t);
  if (rich) return rich;
  if (kind === 'mint') {
    if (t.listOf('mint', ['mint']).length) return 'oneMint';
    if (!wantsMint(t) && !mayStrike(t)) return 'closed';
  }
  // A town has farms of the old kind or farmhouses, never both.
  if (hasFields(t) ? OLD_FARMS.includes(kind) : NEW_FARMS.includes(kind)) return 'closed';
  if (kind === 'goldWasher') {
    if (!hasGold(t)) return 'closed';
    if (washerOf(t)) return 'oneWasher';
  }
  if (PRESSES.includes(kind) && !t.rules.vines) return 'closed';
  if (kind === 'brewhouse' && !t.rules.beer) return 'closed';
  if (kind === 'brickyard' && !t.rules.brick) return 'closed';
  if (kind === 'camp' && !t.rules.greatWorks) return 'closed';
  if (isGreat(kind)) {
    // Nobody puts a giant on a meadow.
    if (!t.rules.greatWorks || (isGiant(kind) && !small)) return 'closed';
    if (!GREAT[kind].maps.includes(t.map.key)) return 'notThisLand';
    if (!small && worksLike(t, kind).length) return 'oneWork';
    if (!small && !mayStake(t, kind)) return 'stakes';
  }
  if (kind === 'theatre') {
    if (!t.rules.theatre || !t.state.freePlay) return 'closed';
    if (t.listOf('theatre', ['theatre']).length) return 'oneTheatre';
  }
  if (kind === 'quarry' && !t.rules.stone) return 'closed';
  if (kind === 'slip' && !(t.rules.ships && t.state.freePlay)) return 'closed';
  if (isPostKind(kind)) {
    if (!t.rules.posts || !t.state.freePlay) return 'closed';
    if (t.listOf(kind, [kind]).length) return kind === 'port' ? 'onePort' : 'oneInn';
  }
  if (kind === 'ironworks' && !hasOre(t)) return 'closed';
  if (isShoreKind(kind)) {
    if (!t.rules.shore || !t.state.freePlay) return 'closed';
    // A weir stands in any river. Everything else lives from the sea.
    if (kind !== 'weir' && !hasSea(t)) return 'closed';
  }
  if (!t.rules.bigTown && LARGE_BUILDINGS.includes(kind)) return 'closed';
  if (isWarKind(kind) && !isArmed(t)) return 'closed';
  if (isGod(kind) && !(t.rules.gods && t.state.freePlay)) return 'closed';
  const size = sizeOf({ kind, front });
  const [wide, deep] = spanOf(size);
  if (!inside(t, x, y) || !inside(t, x + wide - 1, y + deep - 1)) return 'outside';
  const dead = t.rules.coast && deadEnd(t, { kind, x, y });
  if (dead) return dead;
  const tiles = tilesIn(t, x, y, size);
  const isInRock = tiles.some((tile) => t.buildingAt[tile] === PIT_IN_LAND);
  if (isInRock) return tiles.some((tile) => rockTiles(t).has(tile)) ? 'oreRock' : 'pit';
  // A street goes through the arch, and stays.
  const below = kind === 'greatArch' ? streetBelow(t, { x, y, front }) : undefined;
  if (kind === 'greatArch' && !below) return 'overStreet';
  if (below && isAtGate(t, tiles)) return 'atGate';
  const own = small && new Set(tilesOf(t, small));
  if (tiles.some((tile) => occupied(t, tile, below, streets, own)) || crossesWall(t, tiles)) return 'taken';
  const wet = waterLandOn(t, tiles);
  if (wet) return wet;
  const ground = groundNow(t, kind);
  if (kind === 'quarry' && !hasPits(t)) {
    const bank = bankAt(t.map, x, y);
    if (!bank) return 'rock';
    if (t.state.freePlay?.cut?.[bank.tile] === bank.loads) return 'spent';
  } else if (tiles.some((tile) => !ground.includes(soilAt(t, tile))))
    return kind === 'claypit' && tiles.some((tile) => t.map.terrain[tile] === TERRAIN.clay)
      ? 'onClay'
      : 'terrain';
  // Before the slope: a high bank has its own words.
  const wrongWater = t.rules.coast && kind === 'port' && coastProblem(t, { kind, x, y });
  if (wrongWater) return wrongWater;
  if (kind === 'theatre') {
    if (!theatreBack(t.map, x, y)) return 'bankForSeats';
  } else if (
    tiles.some((tile) => t.map.height[tile] !== t.map.height[tiles[0]]) &&
    !carriesOnSlope(t.map, { kind, x, y, front })
  )
    return 'slope';
  if (kind === 'quarry' && hasPits(t)) {
    const bank = pitBank(t, { x, y });
    if (!bank) return 'noRock';
    if (!bank.left) return 'spent';
  }
  // The clay is the harder one to find, so it goes before the street.
  if (kind === 'claypit' && !touches(t, tiles, [TERRAIN.clay])) return 'clay';
  if (ON_THE_BANK.includes(kind) && !isAtWater(t, tiles)) return 'bank';
  if (needsShore(kind) && shoreSide(t, { kind, x, y }) === undefined) return 'shore';
  const coast = t.rules.coast && kind !== 'port' && coastProblem(t, { kind, x, y });
  if (coast) return coast;
  if (kind === 'pump' && !touches(t, tiles, [TERRAIN.water])) return 'bank';
  if (kind === 'goldWasher') {
    const stretch = stretchOf(t, { x, y });
    if (stretch === undefined) return 'noSand';
    if (drinksBelow(t, stretch)) return 'drinksBelow';
  }
  if ((kind === 'peaceAltar' || kind === 'library') && isInSmoke(t, x, y, size)) return 'inSmoke';
  if ((kind === 'plot' || kind === 'elite') && isGraveNear(t, x, y, size)) return 'graveNear';
  if (kind === 'roundTomb' && areHomesNear(t, x, y, size)) return 'homesNear';
  if (kind === 'greatSundial' && !hasQuayNear(t, x, y, size)) return 'quayFar';
  if (kind === 'lighthouse' && !isLightPlace(t, x, y)) return 'openWater';
  const stays = isGreat(kind) && treesStayAt(t, x, y, size);
  if (stays) return stays;
  if (kind === 'weir' && !isWeirPlace(t, x, y)) return 'river';
  if (kind === 'port' && !wayToEdge(t, { id: t.state.next, kind, x, y })) return 'noExit';
  if (kind === 'port' || kind === 'lighthouse' || IN_WATER.includes(kind)) {
    const water = closesWater(t, { kind, x, y });
    if (water.some((tile) => crossingAt(t, tile) || closedWater(t).has(tile) || t.buildingAt[tile]))
      return kind === 'port' ? 'shore' : 'taken';
    if (t.rules.coast && water.some((tile) => launchWater(t).has(tile))) return 'launch';
    if (quaysCutOff(t, water).length || landingsCutOff(t, water).length) return 'cutsWater';
  }
  if (kind === 'ironworks' && oreProblem(t, { x, y })) return 'ore';
  const barrenShore = isShoreKind(kind) && shoreProblem(t, { kind, x, y });
  if (barrenShore) return barrenShore;
  // Nobody walks to a bed over a street.
  if (kind === 'oysterbed')
    return t.state.money - BUILDINGS.oysterbed.cost < t.creditLimit ? 'money' : undefined;
  // Stakes may stand in a meadow. The street comes before the first stage.
  if (!isGreat(kind) && !doorsAt(t, x, y, size, streets).length) return 'street';
  if (kind === 'gateInn' && !isNearGate(t, doorsAt(t, x, y, size, streets))) return 'farFromGate';
  if (kind === 'forester' && treesNear(t, x, y, BUILDINGS.forester.size) < FORESTER.trees) return 'trees';
  if (kind === 'brewhouse' && !hasBrewWater(t, x, y, doorsAt(t, x, y, size, streets))) return 'well';
  const barren = landProblem(t, kind, x, y);
  if (barren) return barren;
  if (kind === 'temple' && t.state.blds.some((b) => b.kind === kind)) return 'one';
  const refusal = godProblem(t, { kind, x, y });
  if (refusal) return refusal;
  if (kind === 'aqueduct') {
    // The old channel is short, and its pipes are the school of the builders.
    if (t.listOf('conduit', ['conduit']).length && !conduitRuns(t)) return 'oldTower';
    if (!aqueductLine(t, x, y, spring)) return 'noChannel';
  }
  const water = waterFor(t, kind, x, y);
  if (water && !waterSupply(t)) return 'dry';
  if (water && !towerReaches(t, x, y)) return 'tower';
  // Stakes drink nothing. The work asks for its water when it begins.
  if (water && !isGreat(kind) && publicWater(t) + water > waterSupply(t)) return 'water';
  const price = priceAt(t, kind, x, y);
  if (price && t.state.money - price < t.creditLimit) return 'money';
  return undefined;
}

/** Strangers turn in at the first door. Farther away it would be one more house in the town. */
const isNearGate = (t: Town, doors: number[]) => {
  const steps = tilesBetween(t, [t.map.gate], doors, true);
  // Without a street to the gate it is refused for that when somebody works there: see trouble().
  return steps === Number.POSITIVE_INFINITY || steps <= INN_REACH;
};

/** What he pays when he puts it here. A theatre asks for its first stage at once: that is one click, and people sit there. */
export function priceAt(t: Town, kind: Kind, x: number, y: number): number {
  const back = kind === 'theatre' && theatreBack(t.map, x, y);
  return BUILDINGS[kind].cost + (back ? theatreStages(back)[0].coins : 0);
}

/** "field": it wants farmland and nothing else. "soft": farmland is good for it too. */
export function wrongGround(t: Town, tiles: number[], field = false, soft = false, wet = false) {
  // Who fells the tree has grass, and still no field.
  if (field) return PLACE_PROBLEMS.field;
  const tile = tiles.find((i) => {
    const ground = soilAt(t, i);
    return (
      !BUILDABLE.includes(ground) && !(wet && DEEP.includes(ground)) && !(soft && ground === TERRAIN.farmland)
    );
  });
  // Only a wharf can come so far into the water: every other building hears about its bank first.
  if (wet && tile === undefined) return WHARF_WORDS.dry;
  return GROUND_REASON[t.map.terrain[tile!]] ?? PLACE_PROBLEMS.field;
}

/** For a rejected street tile, including the streets of a copied block. */
export function streetReason(t: Town, tile: number) {
  if (t.buildingAt[tile] || pieceAt(t, tile) || dug(t, tile)) return PLACE_PROBLEMS.taken;
  if (isField(t, tile)) return PLACE_PROBLEMS.crop;
  if (!PAVABLE.includes(t.map.terrain[tile]))
    return GROUND_REASON[t.map.terrain[tile]] ?? PLACE_PROBLEMS.outside;
  return waterLandOn(t, [tile]) === 'spring' ? PLACE_PROBLEMS.spring : PLACE_PROBLEMS.arches;
}

/** The same reason in words. Empty text means that the place is good. */
export function whyNot(t: Town, kind: Kind, x: number, y: number, front = 0): string {
  const problem = placeProblem(t, kind, x, y, undefined, undefined, front);
  if (!problem) return '';
  const size = sizeOf({ kind, front });
  // Sand lies between the sea and the land, so almost every place has a wrong corner. The missing street is the other half of it.
  if (problem === 'terrain' && kind === 'pans')
    return doorsAt(t, x, y, size).length ? PLACE_PROBLEMS.sand : PLACE_PROBLEMS.sandAndStreet;
  if (problem === 'terrain')
    return wrongGround(
      t,
      tilesIn(t, x, y, size),
      ON_FARMLAND.includes(kind),
      kind === 'farmhouse',
      kind === 'port',
    );
  if (problem === 'taken') {
    const tiles = tilesIn(t, x, y, size);
    if (tiles.some((i) => t.bld(t.buildingAt[i]))) return PLACE_PROBLEMS.occupied;
    if (tiles.some((i) => t.state.roads[i])) return PLACE_PROBLEMS.road;
    if (tiles.some((i) => isField(t, i))) return PLACE_PROBLEMS.crop;
  }
  if (problem === 'limit') return eliteLimitWords(t);
  if (problem === 'water')
    return PLACE_PROBLEMS.water(waterFor(t, kind, x, y), waterSupply(t) - publicWater(t));
  if (problem === 'trees') return PLACE_PROBLEMS.trees(FORESTER.trees, FORESTER.within);
  if (problem === 'money') return PLACE_PROBLEMS.money(priceAt(t, kind, x, y), Math.floor(t.state.money));
  if (problem === 'godPlaces' || problem === 'godWants') return godRefusal(t, { kind, x, y }, problem);
  if (problem === 'onePort' && !hasWideWater(t.map)) return WHARF_WORDS.one;
  return PLACE_PROBLEMS[problem];
}

/** The tiles without a street on the way from the gate to one of these tiles, the first one from the gate first. Streets
 * that are there already cost nothing, so this is the gap in them. A new one goes round what is "spared". Null = no street
 * can go there. */
export function gapTo(
  t: Town,
  goal: ReadonlySet<number>,
  spared: ReadonlySet<number> = new Set(),
): number[] | null {
  const before = new Map([[t.map.gate, t.map.gate]]);
  let now = [t.map.gate];
  while (now.length) {
    const later: [tile: number, from: number][] = [];
    // The list grows while we walk along streets that are there already.
    for (const tile of now)
      for (const next of neighbours(t, tile)) {
        if (before.has(next) || !streetStep(t, tile, next)) continue;
        if (goal.has(next)) return newTiles(t, before, tile);
        if (t.state.roads[next]) {
          before.set(next, tile);
          now.push(next);
        } else if (
          !spared.has(next) &&
          canPave(t, next) &&
          !isField(t, next) &&
          !isAlongArches(t, tile, next)
        )
          later.push([next, tile]);
      }
    now = [];
    for (const [tile, from] of later) {
      if (before.has(tile)) continue;
      before.set(tile, from);
      now.push(tile);
    }
  }
  return null;
}
function newTiles(t: Town, before: Map<number, number>, end: number) {
  const tiles: number[] = [];
  for (let tile = end; tile !== t.map.gate; tile = before.get(tile)!)
    if (!t.state.roads[tile]) tiles.push(tile);
  return tiles.reverse();
}

/** How many new street tiles join this building to the gate. 0 = they are joined, Infinity = no street can do it. */
export const missingStreet = (t: Town, b: Bld): number =>
  gapTo(t, new Set(tilesOf(t, b)))?.length ?? Number.POSITIVE_INFINITY;

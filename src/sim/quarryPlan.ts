// Before anybody pays for a quarry: where a face can be cut, the street that it needs, and what the town would hear of it.

import { BUILDINGS } from '../data/buildings';
import { STREET_COST } from '../data/rules';
import type { Rock } from '../data/stone';
import { DEEP, TERRAIN } from '../data/terrain';
import { STONE } from '../data/text/stone';
import { gapTo, neighbours, type PlaceProblem, placeProblem, tilesIn, xyOf } from './ground';
import { loadsIn, reachOf } from './pit';
import { fieldAt, hasPits, rockFieldsOf } from './pitLand';
import { dustGap, quarryAt, quarryBank, rocksIn, type stoneAt } from './quarry';
import { countJobs, countWorkers } from './staff';
import { bankAt } from './stoneLand';
import { Town } from './town';
import type { Bld, MapDef, State } from './types';
import { isYardPlace } from './wholePit';

const SIDE = BUILDINGS.quarry.size;
interface Yard {
  x: number;
  y: number;
  /** The rock that it cuts. */
  face: number;
}
type Place = Pick<Yard, 'x' | 'y'> & Partial<Yard>;
/** The land never changes, so each map is searched once. */
const yards = new WeakMap<MapDef, Yard[]>();
export function yardsOf(map: MapDef): Yard[] {
  let all = yards.get(map);
  if (!all) {
    all = Array.from({ length: map.size ** 2 }, (_, tile) => {
      const [x, y] = [tile % map.size, Math.floor(tile / map.size)];
      return { x, y, face: bankAt(map, x, y)?.tile ?? -1 };
    }).filter(({ face }) => face >= 0);
    yards.set(map, all);
  }
  return all;
}
export const hasRock = (t: Town) =>
  t.rules.stone && (hasPits(t) ? rockFieldsOf(t.map) : yardsOf(t.map)).length > 0;

/** The rocks at which a yard can stand now, each once. */
export function facesNow(t: Town): number[] {
  if (!t.rules.stone) return [];
  if (hasPits(t)) return fieldsNow(t).map(({ tiles }) => tiles[Math.floor(tiles.length / 2)]);
  const free = yardsOf(t.map).filter(({ x, y }) => isOpen(placeProblem(t, 'quarry', x, y)));
  return [...new Set(free.map(({ face }) => face))];
}
/** The fields of rock in which something can still be cut. */
export const fieldsNow = (t: Town) =>
  hasPits(t) ? rockFieldsOf(t.map).filter((field) => loadsIn(t, field) > 0) : [];
/** A street or some coins may still come. */
const isOpen = (problem?: PlaceProblem) => !problem || problem === 'street' || problem === 'money';

/** So many rings at once, and so many tiles from the pointer in which all of them show. */
const RINGS = 10;
const LOOKS_NEAR = 9;
/** The faces with the shortest way to a street. A map can have a hundred, and nobody chooses from a hundred. */
export function bestFaces(t: Town): number[] {
  const { size } = t.map;
  const all = facesNow(t);
  if (all.length <= RINGS) return all;
  const wanted = new Set(all);
  const best: number[] = [];
  const seen = new Uint8Array(size * size);
  let now = t.state.roads.flatMap((road, tile) => (road ? [tile] : []));
  for (const tile of now) seen[tile] = 1;
  while (now.length && best.length < RINGS) {
    const later: number[] = [];
    for (const tile of now) {
      if (wanted.has(tile) && best.length < RINGS) best.push(tile);
      for (const next of neighbours(t, tile)) {
        if (seen[next] || !isDry(t, next)) continue;
        seen[next] = 1;
        later.push(next);
      }
    }
    now = later;
  }
  return best;
}
/** No street goes over deep water by itself, so a rock behind it is far. */
const isDry = (t: Town, tile: number) => ![...DEEP, TERRAIN.mountain].includes(t.map.terrain[tile] as never);
export function facesAround(t: Town, tile: number): number[] {
  const [px, py] = xyOf(t, tile);
  return facesNow(t).filter((face) => {
    const [x, y] = xyOf(t, face);
    return Math.hypot(x - px, y - py) <= LOOKS_NEAR;
  });
}

/** So many tiles from the pointer to the middle of a yard. */
const NEAR = 3.5;
/** Who points at rock, or so many tiles beside it, means a yard at its edge. */
const NEAR_ROCK = 6;
/** One tile farther from the rock is as bad as so many tiles farther from the pointer. */
const TO_ROCK = 2;
/** The best yard near this tile: one that can stand there, on a street if it can, and away from the homes. */
export function yardNear(t: Town, tile: number): Yard | undefined {
  const [px, py] = xyOf(t, tile);
  const homes = t.listOf('plot', ['plot']);
  // The men should work in sight of their yard. Farther away it still stands wherever somebody points.
  const rock = fieldsNow(t).flatMap(({ tiles }) => tiles.map((one) => xyOf(t, one)));
  const gapToRock = (x: number, y: number) =>
    rock.reduce((least, [a, b]) => Math.min(least, Math.hypot(a - x, b - y)), Number.POSITIVE_INFINITY);
  const near = gapToRock(px, py) <= NEAR_ROCK ? NEAR_ROCK : NEAR;
  const isFar = ({ x, y }: Place) => Math.hypot(x + (SIDE - 1) / 2 - px, y + (SIDE - 1) / 2 - py) > near;
  const rank = ({ x, y }: Place) => {
    const problem = placeProblem(t, 'quarry', x, y);
    const dusty = homes.filter((home) => home.live && dustGap(x, y, home) <= BUILDINGS.quarry.smoke!).length;
    const far = Math.hypot(x + (SIDE - 1) / 2 - px, y + (SIDE - 1) / 2 - py);
    // A yard on the rock itself hides what it could cut.
    const hides = hasPits(t) ? tilesIn(t, x, y, SIDE).filter((one) => fieldAt(t.map, one)).length : 0;
    // Nor should its roof stand before the rock: the pit is what he wants to see.
    const before = hasPits(t)
      ? tilesIn(t, x - 2, y - 2, SIDE).filter((one) => fieldAt(t.map, one)).length
      : 0;
    const toRock = rock.length ? TO_ROCK * gapToRock(x + (SIDE - 1) / 2, y + (SIDE - 1) / 2) : 0;
    const land = 10 * hides + 1.5 * before + toRock + far;
    return (isOpen(problem) ? 0 : 1000) + dusty * 10 + (problem === 'street' ? 5 : 0) + land;
  };
  const places = hasPits(t) ? levelPlaces(t, px, py, near) : yardsOf(t.map);
  const ranked = places
    .filter((place) => !isFar(place))
    .map((place) => ({ place, rank: rank(place) }))
    .sort((a, b) => a.rank - b.rank);
  // The way to the rock costs time to find, so only the best places are asked for it.
  for (const { place } of ranked) {
    const face = place.face ?? reachOf(t, place).fields[0]?.field.id;
    if (face !== undefined) return { ...place, face };
  }
}

/** Level places near this tile. */
function levelPlaces(t: Town, px: number, py: number, within: number): Place[] {
  const around = Math.ceil(within) + 1;
  const all: Place[] = [];
  for (let y = Math.max(0, py - around); y <= py + around - SIDE + 1; y++)
    for (let x = Math.max(0, px - around); x <= px + around - SIDE + 1; x++)
      if (isYardPlace(t.map, { x, y })) all.push({ x, y });
  return all;
}

export interface QuarryPlan extends Yard {
  /** With a pit: all tiles of rock that this yard can cut, the nearest field first. Else the one rock. */
  stone: number[];
  rock: NonNullable<ReturnType<typeof stoneAt>>['rock'];
  /** The same with its loads, and any other rock that this yard reaches. */
  rocks: { rock: Rock; left: number }[];
  /** Loads in the bank, and in a year with the hands that are free today. */
  left: number;
  yearly: number;
  years: number;
  /** Tiles of new street from the gate. */
  street: number[];
  coins: number;
  /** Nothing can be built. Coins that are missing stand in "short". */
  problem: string;
  short: number;
  /** A store near enough gives room for stone. */
  hasStore: boolean;
  /** Not yet, but one is a building site. */
  buildsStore: boolean;
  /** Hands that no other job wants today. The crew needs four, all year. */
  freeHands: number;
  /** Homes that lose clean air, and homes that lose a quiet door. */
  dusty: number[];
  noisy: number[];
}
/** The town as it would be with this street. */
function withStreet(t: Town, street: number[]) {
  if (!street.length) return t;
  const copy = new Town(t.map, structuredClone(t.state) as State);
  copy.state.money = 1e6;
  copy.pave(street);
  return copy;
}
/** The street goes round the rock, if there is a way: under a street nobody can cut. */
function streetTo(t: Town, yard: ReadonlySet<number>) {
  const rock = hasPits(t) ? rockFieldsOf(t.map).flatMap(({ tiles }) => tiles) : [];
  return gapTo(t, yard, new Set(rock)) ?? gapTo(t, yard);
}
export function proposeQuarry(t: Town, x: number, y: number): QuarryPlan | undefined {
  const bank = quarryBank(t, { x, y });
  if (!bank) return;
  const first = placeProblem(t, 'quarry', x, y);
  const street = isOpen(first) ? streetTo(t, new Set(tilesIn(t, x, y, SIDE))) : [];
  const problem = !street
    ? STONE.noStreet
    : isOpen(first)
      ? ''
      : first === 'spent'
        ? STONE.empty
        : STONE.taken;
  const coins = BUILDINGS.quarry.cost + (street?.length ?? 0) * STREET_COST;
  const town = problem ? t : withStreet(t, street!);
  const site = quarryAt(town, x, y) ?? {
    ...bank,
    yearly: 1,
    years: 0,
    losesAir: [],
    losesQuiet: [],
    store: undefined,
  };
  return {
    x,
    y,
    face: bank.tile,
    rock: bank.rock,
    rocks: rocksIn(site),
    // The new street may lie on some of the rock.
    left: site.left,
    stone: hasPits(town) ? reachOf(town, { x, y }).fields.flatMap(({ open }) => [...open]) : [bank.tile],
    yearly: site.yearly,
    years: site.years,
    street: street ?? [],
    coins,
    problem,
    short: Math.max(0, Math.ceil(coins - (t.state.money - t.creditLimit))),
    hasStore: site.store !== undefined,
    buildsStore: hasPits(t) && t.state.blds.some((b) => b.kind === 'store' && !!b.site),
    freeHands: Math.max(0, countWorkers(t) - countJobs(t)),
    dusty: site.losesAir,
    noisy: site.losesQuiet,
  };
}
/** The street and the quarry are one step for Undo. Nothing is paid if one of them cannot be built. */
export function buildQuarry(t: Town, plan: QuarryPlan): Bld | null {
  if (plan.problem || plan.short) return null;
  t.beginStroke();
  const isPaved = !plan.street.length || t.pave(plan.street);
  const b = isPaved ? t.place('quarry', plan.x, plan.y) : null;
  t.endStroke();
  if (!b && isPaved && plan.street.length) t.undo();
  return b;
}

/** The town has stone, or had it: from now on its orders and its street tool speak of it. */
export const knowsStone = (t: Town) =>
  t.rules.stone &&
  (!!t.state.freePlay?.cut ||
    !!Object.keys(t.state.freePlay?.pit?.floors ?? {}).length ||
    t.state.blds.some((b) => b.kind === 'quarry' || !!b.stock.stone));

// The rock that lies in the land, and what was cut from it. A pit is tiles of the ground and no building: it belongs to the
// town and stays when the yard goes. Only a new free town has pits, see "pit" in modes.ts.

import { PIECES } from '../data/beauty';
import { sizeOf } from '../data/footprint';
import { tileHash } from '../data/hash';
import { PIT, ROCK_FIELDS } from '../data/rockFields';
import type { Rock } from '../data/stone';
import { isWaterLand } from './aqueduct';
import { pieceAt } from './beautyLayout';
import { crossingAt } from './crossingLine';
import { dug } from './ditchLine';
import { isField } from './fieldLand';
import { tilesIn, xyOf } from './ground';
import type { Town } from './town';
import type { BeautyBuilding, Bld, MapDef } from './types';

/** The same place in the index of the buildings as a house: nobody builds, paves, plants, grazes or walks there. */
export const PIT_IN_LAND = -1;

export interface Field {
  /** Its first tile. This number stands for the field in a save. */
  id: number;
  rock: Rock;
  tiles: number[];
}
const known = new WeakMap<MapDef, { fields: Field[]; at: Map<number, Field> }>();
function look(map: MapDef) {
  let now = known.get(map);
  if (!now) {
    const fields = (map.rockFields ?? ROCK_FIELDS[map.key] ?? []).map(({ rock, x, y, rows }): Field => {
      const tiles = rows.flatMap((row, j) =>
        [...row].flatMap((mark, i) => (mark === '#' ? [(y + j) * map.size + x + i] : [])),
      );
      return { id: tiles[0], rock, tiles };
    });
    now = { fields, at: new Map(fields.flatMap((field) => field.tiles.map((tile) => [tile, field]))) };
    known.set(map, now);
  }
  return now;
}
export const rockFieldsOf = (map: MapDef) => look(map).fields;
export const fieldAt = (map: MapDef, tile: number) => look(map).at.get(tile);

/** This town cuts its stone from the land. An older town keeps the quarries that it knows. */
export const hasPits = (t: Town) => t.rules.stone && !!t.state.freePlay?.pit;
/** Undefined: nobody touched it. 0: the turf is away. 1 and 2: so many floors are cut. */
export const floorOf = (t: Town, tile: number): number | undefined => t.state.freePlay?.pit?.floors[tile];
export const isPit = (t: Town, tile: number) => floorOf(t, tile) !== undefined;

/** Something stands or grows here, water runs through it or over it. A street is no obstacle for a block that lies on it. */
export const isCovered = (t: Town, tile: number) =>
  !!t.buildingAt[tile] ||
  !!pieceAt(t, tile) ||
  isField(t, tile) ||
  dug(t, tile) ||
  isWaterLand(t, tile) ||
  !!crossingAt(t, tile);
/** THE RULE OF THE PIT. Nothing stands, lies, grows or comes back on a tile that has opened, and no tile opens under something.
 * Who puts something on the land, takes it away, brings it back with Undo, or cuts the rock asks here.
 * "opened": the turf is away for good. "held": a building, a ruin, a street, a field, a ditch, a bridge, a spring, the
 * arches of an aqueduct, a garden or a wall at one of its sides is there.
 * "taken" is land that would be built over. */
export function landAt(t: Town, tile: number, taken?: ReadonlySet<number>): 'opened' | 'held' | 'free' {
  if (isPit(t, tile)) return 'opened';
  const isHeld =
    isCovered(t, tile) ||
    !!t.state.roads[tile] ||
    !!taken?.has(tile) ||
    sidesOf(t.map, tile).some((side) => side >= 0 && !!pieceAt(t, tile, side));
  return isHeld ? 'held' : 'free';
}
/** Has the land opened below something that stood here? Then it is gone for good, and Undo cannot bring it back. */
export const hasLostGround = (
  t: Town,
  { kind, x, y, front, line = [] }: Pick<Bld, 'kind' | 'x' | 'y' | 'front' | 'line'>,
) =>
  hasPits(t) &&
  // The arches of an aqueduct are ground of its tower.
  [...tilesIn(t, x, y, sizeOf({ kind, front })), ...line].some((tile) => landAt(t, tile) === 'opened');
/** The same for a piece of a garden. A wall can stand at the edge of a pit, but not in the middle of it. */
export function hasPieceLostGround(t: Town, { kind, tile, across }: BeautyBuilding) {
  if (!hasPits(t)) return false;
  if (across !== undefined) return [tile, across].every((one) => landAt(t, one) === 'opened');
  const [x, y] = xyOf(t, tile);
  return tilesIn(t, x, y, PIECES[kind].size).some((one) => landAt(t, one) === 'opened');
}

export const sidesOf = (map: MapDef, tile: number): number[] => {
  const x = tile % map.size;
  const y = Math.floor(tile / map.size);
  // North, east, south, west. -1 lies outside the map.
  return [
    y > 0 ? tile - map.size : -1,
    x < map.size - 1 ? tile + 1 : -1,
    y < map.size - 1 ? tile + map.size : -1,
    x > 0 ? tile - 1 : -1,
  ];
};

/** A second floor is so many tiles wide in both directions. A smaller one looks like a dark slit. */
const FLOOR_WIDE = 3;
/** What can still be cut: "open" are the tiles of the field that nothing stands on, "deep" those that can get a second floor.
 * A ledge of the first floor stays round them for ever, and a field without room for that has one floor. */
export function plannedPit(
  t: Town,
  field: Field,
  open: ReadonlySet<number>,
): { deep: Set<number>; floors: number } {
  const isInside = (tile: number) => open.has(tile) && sidesOf(t.map, tile).every((side) => open.has(side));
  const inside = new Set(field.tiles.filter(isInside));
  const deep = new Set<number>();
  for (const corner of inside) {
    const square: number[] = [];
    for (let y = 0; y < FLOOR_WIDE; y++)
      for (let x = 0; x < FLOOR_WIDE; x++) square.push(corner + x + y * t.map.size);
    if (square.every((tile) => inside.has(tile))) for (const tile of square) deep.add(tile);
  }
  let floors = 0;
  for (const tile of field.tiles) {
    if (!open.has(tile)) continue;
    floors += Math.max(0, (deep.has(tile) ? PIT.floors : 1) - (floorOf(t, tile) ?? 0));
  }
  return { deep, floors };
}

/** The first floor lies on all four sides, now and not only in the plan. So the men can stand round the second one. */
const hasLedge = (t: Town, tile: number) =>
  sidesOf(t.map, tile).every((side) => (floorOf(t, side) ?? 0) >= 1);
/** Can somebody cut this tile now? For who chose it before, and comes back to it. */
export function mayCut(t: Town, field: Field, open: ReadonlySet<number>, tile: number): boolean {
  if (!open.has(tile)) return false;
  const floor = floorOf(t, tile) ?? 0;
  return !floor || (floor === 1 && hasLedge(t, tile) && plannedPit(t, field, open).deep.has(tile));
}
/** Which tile goes next. The pit begins at the edge beside the yard, grows as one hole, leaves no pillar, and gets its second
 * floor when the first one is whole. "steps" is the walk from the yard, "closed" are tiles that somebody needs now. */
export function nextTile(
  t: Town,
  field: Field,
  open: ReadonlySet<number>,
  steps: (tile: number) => number | undefined,
  closed: ReadonlySet<number>,
): number | undefined {
  const { map } = t;
  const cut = (tile: number) => floorOf(t, tile) ?? 0;
  const beside = (tile: number, floor: number) =>
    sidesOf(map, tile).filter((side) => open.has(side) && cut(side) >= floor).length;
  const uncut = field.tiles.filter((tile) => open.has(tile) && !cut(tile));
  const free = (tiles: number[]) => tiles.filter((tile) => !closed.has(tile));
  // Somebody began here and left.
  const begun = free(uncut).find((tile) => isPit(t, tile));
  if (begun !== undefined) return begun;
  const first = t.state.freePlay!.pit!.first[field.id];
  const from = first === undefined ? undefined : placeOf(map, first);
  const far = (tile: number) => {
    const [x, y] = placeOf(map, tile);
    return from ? Math.hypot(x - from[0], y - from[1]) : 0;
  };
  const best = (tiles: number[], floor: number) =>
    tiles
      .map((tile) => {
        const sides = beside(tile, floor);
        const teeth = teethOf(map, (one) => one === tile || (open.has(one) && cut(one) >= floor), field);
        // A pillar goes at once. Else near tiles go first, a row is finished before the next one begins, and a little by chance.
        const rank = sides === 4 ? -99 : 0.8 * far(tile) - 1.3 * sides + 0.9 * teeth + 0.8 * chance(tile);
        return { tile, rank };
      })
      .sort((a, b) => a.rank - b.rank || a.tile - b.tile)[0]?.tile;
  const edge = uncut.filter((tile) => beside(tile, 1));
  if (edge.length) return best(free(edge), 1);
  if (uncut.length) {
    const reached = free(uncut).filter((tile) => steps(tile) !== undefined);
    // Where he looks first: the tile beside the yard, and not the tip of an arm.
    const rank = (tile: number) =>
      steps(tile)! - 0.4 * sidesOf(map, tile).filter((side) => open.has(side)).length;
    if (reached.length) return reached.sort((a, b) => rank(a) - rank(b) || a - b)[0];
  }
  const { deep } = plannedPit(t, field, open);
  const second = [...deep].filter((tile) => cut(tile) === 1 && hasLedge(t, tile));
  const lower = second.filter((tile) => beside(tile, 2));
  return best(free(lower.length ? lower : second), 2);
}
/** Sides of this shape that are only one tile long. A pit with many of them looks like a saw. */
export function teethOf(
  map: MapDef,
  has: (tile: number) => boolean,
  { tiles }: Pick<Field, 'tiles'>,
): number {
  let teeth = 0;
  for (const tile of tiles) {
    if (!has(tile)) continue;
    const sides = sidesOf(map, tile);
    for (const [i, side] of sides.entries()) {
      if (has(side)) continue;
      // Does the same wall go on at one of the two tiles beside this one?
      const goesOn = [sides[(i + 1) % 4], sides[(i + 3) % 4]].some(
        (next) => has(next) && !has(sidesOf(map, next)[i]),
      );
      if (!goesOn) teeth++;
    }
  }
  return teeth;
}
/** Always the same for the same tile, 0 to 1. */
const chance = (tile: number) => (tileHash(tile, 3) % 1000) / 1000;
const placeOf = ({ size }: MapDef, tile: number) => [tile % size, Math.floor(tile / size)] as const;

// ---------- for the picture ----------
export interface PitTile {
  rock: Rock;
  /** "stone": plates in thin grass. "opened": the turf is away and somebody has begun. 1 and 2: floors. */
  floor: 'stone' | 'opened' | 1 | 2;
  /** North, east, south, west: the land or a ledge stands one floor higher there. */
  walls: boolean[];
  /** North-west, north-east, south-east, south-west: only the corner stands higher, no side. */
  corners: boolean[];
  /** The side at which a ladder leans, 0 to 3. */
  ladder?: number;
  /** Months since the last block left this tile. */
  age: number;
}
/** What the land shows here. Undefined where no rock lies, or where something stands on it. */
export function pitTile(t: Town, tile: number): PitTile | undefined {
  const field = hasPits(t) ? fieldAt(t.map, tile) : undefined;
  if (!field) return;
  const floor = floorOf(t, tile);
  if (floor === undefined)
    return t.buildingAt[tile] || t.state.roads[tile]
      ? undefined
      : { rock: field.rock, floor: 'stone', walls: NONE, corners: NONE, age: 0 };
  const { first, since } = t.state.freePlay!.pit!;
  const deep = (one: number) => (one < 0 ? 0 : (floorOf(t, one) ?? 0));
  const sides = sidesOf(t.map, tile);
  const walls = sides.map((side) => deep(side) < floor);
  const [north, , south] = sides;
  const across = (side: number, by: 1 | 3) => (side < 0 ? -1 : sidesOf(t.map, side)[by]);
  const higher = [across(north, 3), across(north, 1), across(south, 1), across(south, 3)].map(
    (one) => deep(one) < floor,
  );
  const [n, e, s, w] = walls;
  const corners = [
    higher[0] && !n && !w,
    higher[1] && !n && !e,
    higher[2] && !s && !e,
    higher[3] && !s && !w,
  ];
  const isEntry = floor === 1 ? first[field.id] === tile : floor === 2 && oldestDeep(t, field) === tile;
  const ladder = isEntry ? walls.indexOf(true) : -1;
  return {
    rock: field.rock,
    floor: floor === 0 ? 'opened' : (floor as 1 | 2),
    walls,
    corners,
    ...(ladder >= 0 && { ladder }),
    age: t.month() - (since[tile] ?? t.month()),
  };
}
const NONE = [false, false, false, false];
/** The ladder to the second floor leans where that floor touches the ledge and was cut first. */
function oldestDeep(t: Town, field: Field) {
  const { since } = t.state.freePlay!.pit!;
  return field.tiles
    .filter(
      (tile) =>
        floorOf(t, tile) === 2 && sidesOf(t.map, tile).some((side) => (floorOf(t, side) ?? 0) < PIT.floors),
    )
    .sort((a, b) => since[a] - since[b] || a - b)[0];
}

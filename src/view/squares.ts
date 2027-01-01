// The tiles a click would change. Use the tool's offer, never its other hints (reach, detours or losses).
import { PIECES } from '../data/beauty';
import { sidesOf } from '../data/footprint';
import { STREET_COST } from '../data/rules';
import { isWaterLand } from '../sim/aqueduct';
import { streetBelow } from '../sim/arch';
import { layout, overStreet, pieceAt } from '../sim/beautyLayout';
import { crossingAt, crossingLine } from '../sim/crossingLine';
import { giantSpot, inTheWayOf, whyNotGrow } from '../sim/giants';
import { inside, neighbours, occupied, pavedOf, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Ghost, Hints } from './view';

export type Square = 'free' | 'blocked' | 'part';

/** Clip before making tile numbers. The next tile after the east edge belongs to another row. */
export function onMap(t: Town, x: number, y: number, wide: number, deep = wide) {
  const tiles: number[] = [];
  for (let j = y; j < y + deep; j++)
    for (let i = x; i < x + wide; i++) if (inside(t, i, j)) tiles.push(tileAt(t, i, j));
  return tiles;
}

export function squaresOf(t: Town, hints: Hints) {
  const squares = new Map<number, Square>();
  function mark(tiles: Iterable<number> | undefined, state: Square) {
    if (tiles) for (const tile of tiles) squares.set(tile, state);
  }
  // With a local obstruction the rest of the same building is pale. A missing street or an
  // unpaid bill has no single tile to blame.
  function group(tiles: number[], bad: number[]) {
    mark(tiles, bad.length ? 'part' : 'blocked');
    mark(bad, 'blocked');
  }
  function building(ghost: Ghost) {
    const [wide, deep] = sidesOf(ghost);
    const tiles = onMap(t, ghost.x, ghost.y, wide, deep);
    if (!ghost.bad) return mark(tiles, 'free');
    if (tiles.length < wide * deep) return mark(tiles, 'blocked');
    const below = ghost.kind === 'greatArch' ? streetBelow(t, ghost) : undefined;
    if (ghost.kind === 'greatArch' && !below) return mark(tiles, 'blocked');
    const walls = t.state.freePlay && layout(t).walls.size;
    const bad = tiles.filter(
      (tile) =>
        occupied(t, tile, below) ||
        isWaterLand(t, tile) ||
        (walls && neighbours(t, tile).some((other) => tiles.includes(other) && pieceAt(t, tile, other))),
    );
    group(tiles, bad);
  }
  // Where a finished work would grow into a giant: the panel shows its new ground.
  if (hints.grows) {
    const spot = giantSpot(hints.grows);
    const tiles = onMap(t, spot.x, spot.y, ...sidesOf(spot));
    if (whyNotGrow(t, hints.grows)) group(tiles, inTheWayOf(t, hints.grows));
    else mark(tiles, 'free');
  }
  const { ghost, ghosts, design, sowing, streets, footprint, ditch, crossing } = hints;
  if (streets) {
    // A cliff between two tiles has a cross of its own on the join: the street is laid on both sides of it.
    const paved = new Set(pavedOf(t, streets));
    let coins = t.state.money - t.creditLimit;
    for (const tile of streets) {
      const existing = !!t.state.roads[tile];
      const newRoad = paved.has(tile);
      if (newRoad) coins -= STREET_COST;
      const good = existing || (newRoad && coins >= 0);
      squares.set(tile, !ghost?.bad && !crossing?.bad && good ? 'free' : 'blocked');
    }
  }
  if (hints.under !== undefined && !footprint) squares.set(hints.under, 'free');
  mark(hints.paving, 'free');
  if (crossing) {
    const line = crossingLine(t.map, crossing.from, crossing.to, crossing.kind);
    const state = crossing.bad ? 'blocked' : 'free';
    mark(line?.water, state);
    mark(
      line?.ends.map(({ tile }) => tile),
      state,
    );
  }
  if (ditch) mark(ditch.line.tiles, ditch.bad ? 'blocked' : 'free');
  if (footprint) {
    if (footprint.bad.length) group(footprint.tiles, footprint.bad);
    else mark(footprint.tiles, 'free');
  }
  if (design) {
    mark(design.roads, design.bad ? 'blocked' : 'free');
    for (const p of design.pieces) {
      const size = PIECES[p.kind].size;
      const tiles = p.across === undefined ? onMap(t, ...xyOf(t, p.tile), size) : [p.tile, p.across];
      if (!design.bad) mark(tiles, 'free');
      else if (p.across !== undefined || tiles.length < size * size) mark(tiles, 'blocked');
      else
        group(
          tiles,
          tiles.filter(
            (tile) =>
              occupied(t, tile, overStreet(p.kind) ? tiles : undefined) ||
              crossingAt(t, tile) ||
              isWaterLand(t, tile),
          ),
        );
    }
  }
  if (sowing) {
    const state = ghost?.bad || design?.bad ? 'blocked' : 'free';
    mark(sowing.sown.keys(), state);
    mark(sowing.planted, state);
    mark(sowing.clears, 'blocked');
    mark(sowing.refused, 'blocked');
  }
  if (ghost) {
    building(ghost);
    mark(hints.line, ghost.bad ? 'blocked' : 'free');
    if (ghost.kind === 'aqueduct') mark(hints.closes, 'blocked');
  }
  if (ghosts) for (const one of ghosts) building(one);
  mark(hints.ready, 'free');
  mark(hints.refused, 'blocked');
  return squares;
}

/** Adjacent plots keep their own outlines. A farm and the crops around it are separate shapes. */
export function buildingsInHand(t: Town, hints: Hints) {
  const owners = new Map<number, Omit<Ghost, 'bad'>>();
  const add = (b: Omit<Ghost, 'bad'>) => {
    for (const tile of onMap(t, b.x, b.y, ...sidesOf(b))) owners.set(tile, b);
  };
  if (hints.grows) add(giantSpot(hints.grows));
  if (hints.ghost) add(hints.ghost);
  hints.ghosts?.forEach(add);
  return owners;
}

export const LARGE_AREA = 12;

/** Each group gets a single cross at its centre. A brush can refuse many independent tiles. */
export function crossGroups(t: Town, hints: Hints, squares: ReadonlyMap<number, Square>) {
  const blocked: number[] = [];
  for (const [tile, state] of squares) if (state === 'blocked') blocked.push(tile);
  if (!blocked.length) return [];
  const field = hints.sowing && !hints.ghost && !hints.ghosts;
  if (!field && blocked.length === squares.size) return [blocked];
  if (field && squares.size > LARGE_AREA)
    return blocked
      .filter((tile) => {
        const sides = neighbours(t, tile);
        return sides.length < 4 || sides.some((other) => squares.get(other) !== 'blocked');
      })
      .map((tile) => [tile]);
  const remaining = new Set(blocked);
  const groups: number[][] = [];
  for (const b of hints.ghosts ?? []) {
    if (!b.bad) continue;
    const tiles = onMap(t, b.x, b.y, ...sidesOf(b));
    if (tiles.length && tiles.every((tile) => remaining.has(tile))) {
      groups.push(tiles);
      for (const tile of tiles) remaining.delete(tile);
    }
  }
  for (const tile of remaining) groups.push([tile]);
  return groups;
}

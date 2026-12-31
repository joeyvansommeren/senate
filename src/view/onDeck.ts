// Who walks on a bridge. A cart is as long as three tiles, so it stands before the far tile of the deck and behind the near
// rail of each tile at the same time. No single place in the row from back to front can do that. But each near rail fills its
// own column of the picture, half a tile wide. So whoever is on a bridge is cut into these columns, and each piece takes the
// place of its own tile: after that deck, before that rail.
import { bays, crossingAt, crossingsOf, stride } from '../sim/crossingLine';
import { inside, tileAt } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Crossing, Job } from '../sim/types';
import { onDeck } from './bands';
import { type Point, TILE_X, turned } from './camera';
import { spanOf } from './decks';
import type { Cut } from './strips';
import type { View } from './view';

/** So many tiles before and behind him the picture of somebody reaches: a cart the most. */
const REACHES = 2;

/** The bridge on which he stands, or that a part of his cart touches. */
export function bridgeNear(t: Town, x: number, y: number, reach = REACHES): Crossing | undefined {
  if (!crossingsOf(t).length) return undefined;
  for (let far = 0; far <= reach; far++)
    for (const [dx, dy] of far
      ? [
          [far, 0],
          [-far, 0],
          [0, far],
          [0, -far],
        ]
      : [[0, 0]]) {
      const [tx, ty] = [Math.floor(x + dx), Math.floor(y + dy)];
      if (!inside(t, tx, ty)) continue;
      const crossing = crossingAt(t, tileAt(t, tx, ty))?.crossing;
      if (!crossing || crossing.kind === 'ferry') continue;
      const { alongX, row } = spanOf(t, crossing);
      // The cart can reach along the bridge, never across from a neighbouring street.
      if (Math.floor(alongX ? y : x) === row) return crossing;
    }
  return undefined;
}

/** Between the rails there is less room for a cart than on a street. */
const CART_LANE = 0.1;
const OX_LANE = 0.03;
/** So far from the middle of the way somebody of this job goes. On narrow planks and on the board over a broken bay he
 * keeps nearer to the middle. */
export function laneOnDeck(t: Town, tile: number, job: Job, lane: number): number {
  const part = crossingAt(t, tile);
  if (!part || part.crossing.kind === 'ferry') return lane;
  // On stone two carts pass each other, as on a street.
  if (part.crossing.kind === 'stone') return lane;
  if (job === 'cart') return Math.min(lane, CART_LANE);
  if (job === 'merchant') return Math.min(lane, OX_LANE);
  if (!part.water) return lane;
  const { crossing } = part;
  if (crossing.damagedBay !== undefined) {
    const place = Math.round((tile - crossing.from) / stride(t.map, crossing.from, crossing.to)) - 1;
    const { low, high, way } = spanOf(t, crossing);
    // The bays are the same from both banks, but their numbers begin at "low".
    if (bayAt(high - low, way > 0 ? place : high - low - 1 - place) === crossing.damagedBay) return 0.02;
  }
  return crossing.kind === 'planks' ? Math.min(lane, 0.13) : lane;
}
function bayAt(width: number, place: number) {
  let end = 0;
  return bays(width).findIndex((tiles) => {
    end += tiles;
    return place < end;
  });
}

/** The place from back to front of each column of the picture. "column" counts tiles to the right of the middle of the map. */
export function placesOnDeck(
  v: Pick<View, 'turn'>,
  t: Town,
  bridge: Crossing,
  depth: number,
): (column: number) => number {
  const { alongX, row, low, high, rises } = spanOf(t, bridge);
  const { size } = t.map;
  const [first, last] = [low - Math.max(1, rises[0]), high + Math.max(1, rises[1]) - 1];
  const at = (q: number): Point => (alongX ? [q + 0.5, row + 0.5] : [row + 0.5, q + 0.5]);
  const start = turned(...at(first), size, v.turn).map(Math.floor);
  const end = turned(...at(last), size, v.turn).map(Math.floor);
  const isAlongA = start[1] === end[1];
  const [least, most] = isAlongA
    ? [Math.min(start[0], end[0]), Math.max(start[0], end[0])]
    : [Math.min(start[1], end[1]), Math.max(start[1], end[1])];
  const across = isAlongA ? start[1] : start[0];
  return (column) => {
    // The near rail of tile a on this line begins one column further to the left than its middle.
    const tile = isAlongA ? column + across + 1 : across - column;
    if (tile < least) return depth;
    const nearest = onDeck(Math.min(tile, most) + across + 1, Math.min(tile, most) + across + 1);
    if (tile > most) return Math.max(depth, nearest);
    return onDeck(tile + across + 1, depth);
  };
}

/** The columns of a bridge as strips. */
export function cutOnDeck(v: Pick<View, 'turn'>, t: Town, bridge: Crossing, depth: number): Cut {
  const placeOf = placesOnDeck(v, t, bridge, depth);
  return (x) => {
    const column = Math.floor(x / TILE_X);
    return { depth: placeOf(column), until: (column + 1) * TILE_X };
  };
}

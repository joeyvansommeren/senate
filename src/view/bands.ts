// Which one lies in front? People, buildings and trees stand in one row from back to front, by their depth (a + b of
// their place, see depthOf). High ground, a bridge or an arch is not one thing in that row: a part of it hides what
// stands behind it, and another part lies under the feet of who walks on it. So it is cut into bands, one for each row
// of tiles, and each band gets its own place in the row.
//
//   a hill       its row d comes before everything that stands on row d, and after all that stands behind it: hillBand(d)
//   a bridge     on row d first what goes below it (a boat, a street) with its own depth, then the deck: deckBand(d),
//                then who walks on the deck: onDeck(d, depth), and last its near rail: railBand(d)
//
// The nearer row d + 1 comes after all of that. The same tops and tiles answer which tile lies under the mouse
// (camera.ts) and what becomes clear before the hand (fade.ts), so the three can never differ.
import { TILE_Y } from './camera';

/** Half a tile: the depth of a tile is that of its middle, and somebody may stand on its near or far corner. */
const HALF = 0.5;
/** All who walk on one tile of a deck share this small space, in their own order. */
const ON_DECK = 0.01;

export const hillBand = (row: number) => row - HALF;
export const deckBand = (row: number) => row + HALF;
export const onDeck = (row: number, depth: number) =>
  row + HALF + 0.001 + ON_DECK * Math.min(1, Math.max(0, depth - row + HALF));
export const railBand = (row: number) => row + HALF + 0.002 + ON_DECK;

/** The tallest thing that must not look over a hill in pieces is so many pixels high above its own ground. */
const REACHES = 34;
/** Does something with its top at "top" pixels hide a thing that stands "rows" of tiles behind it, on ground at "low"
 * pixels? Only things in the same column of the picture count: at most one tile aside. */
export const hides = (top: number, low: number, rows: number) =>
  rows > 0 && top > low && rows * TILE_Y < top - low + REACHES;
/** From so many rows on it hides nothing any more. */
export const reachOf = (top: number) => Math.ceil((top + REACHES) / TILE_Y);

export interface Banded<Tile> {
  /** The place in the row from back to front. */
  depth: number;
  tiles: Tile[];
}
/**
 * Puts tiles together that can be drawn as one. They must come from back to front. "hidden" gives the depth of the
 * nearest thing that a tile hides, or less than 0. Two rows stay apart as soon as something stands between them.
 */
export function bandsOf<Tile extends { depth: number }>(tiles: Tile[], hidden: (tile: Tile) => number) {
  const bands: Banded<Tile>[] = [];
  for (const tile of tiles) {
    const nearest = hidden(tile);
    if (nearest < 0) continue;
    const last = bands.at(-1);
    // Who stands on the near corner of the hidden tile must still come before the band.
    if (last && (last.depth === hillBand(tile.depth) || nearest + HALF <= last.depth)) last.tiles.push(tile);
    else bands.push({ depth: hillBand(tile.depth), tiles: [tile] });
  }
  return bands;
}

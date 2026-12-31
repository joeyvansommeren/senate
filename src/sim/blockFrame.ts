// The clipboard holds ground and plans only. No goods, families, workers, ids or progress.
import { PIECES } from '../data/beauty';
import { BUILDINGS } from '../data/buildings';
import { BUILDING_NAMES, PIECE_NAMES } from '../data/text';
import { BLOCK } from '../data/text/blocks';
import { FIELD_NAMES } from '../data/text/fieldWater';
import { type PieceSite, piecesOf, pieceTiles } from './beautyLayout';
import { crossingAt } from './crossingLine';
import { fieldAt, fieldsOf } from './fieldLand';
import { inside, tileAt, tilesOf, xyOf } from './ground';
import { planOf } from './irrigation';
import { isUnneeded } from './staff';
import type { Town } from './town';
import type { FieldCrop, Kind } from './types';

export type Site = { kind: Kind; x: number; y: number };
/** "farm" is the place of its house in the list of buildings. */
export type BlockField = { tile: number; crop: FieldCrop; farm: number };
export interface Omission {
  what: string;
  why: string;
  tile?: number;
  /** The building that stays out, so that the map can show it where it would stand. */
  kind?: Kind;
}
const allowed: Kind[] = [
  'plot',
  'food',
  'goods',
  'watch',
  'yard',
  'well',
  'fountain',
  'shrine',
  'baths',
  'largeBaths',
  'store',
  'granary',
  'farm',
  'beans',
  'farmhouse',
];

export function rectangle(t: Town, from: number, to: number) {
  const [x, y] = xyOf(t, from);
  const [u, v] = xyOf(t, to);
  const left = Math.min(x, u),
    top = Math.min(y, v);
  const width = Math.abs(x - u) + 1,
    height = Math.abs(y - v) + 1;
  return { left, top, width, height };
}
/** The frame takes a building when at least half of it lies inside, and leaves it otherwise. */
const isHalfIn = (tiles: number[], within: (tile: number) => boolean) =>
  tiles.filter(within).length * 2 >= tiles.length;
/** The longest part of a round that stays inside. The hawker of the copy walks it there and back: in most towns the rounds
 * are longer than a block, and a shop without a round feeds nobody. */
function insidePart(tiles: number[], within: (tile: number) => boolean) {
  const start = tiles.findIndex((tile, i) => within(tile) && !within(tiles.at(i - 1)!));
  let best: number[] = [];
  let now: number[] = [];
  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[(start + i) % tiles.length];
    if (!within(tile)) now = [];
    // On its way back he walks the same tiles again.
    else if (!now.includes(tile)) now.push(tile);
    if (now.length > best.length) best = now.slice();
  }
  return best;
}
export function frameBlock(t: Town, from: number, to: number) {
  if (
    !t.rules.blocks ||
    !t.state.freePlay ||
    ![from, to].every((tile) => Number.isInteger(tile) && tile >= 0 && tile < t.map.size ** 2)
  )
    return null;
  const { left, top, width, height } = rectangle(t, from, to);
  const within = (tile: number) => {
    const [x, y] = xyOf(t, tile);
    return x >= left && x < left + width && y >= top && y < top + height;
  };
  const buildings: Site[] = [],
    pieces: PieceSite[] = [],
    roads: number[] = [],
    rounds: number[][] = [],
    fields: BlockField[] = [],
    skipped: Omission[] = [];
  /** Ids of buildings that go with the block, and of those that the frame touches and leaves. */
  const taken: number[] = [],
    leaves: number[] = [];
  const crossings = new Set<number>();
  for (let y = top; y < top + height; y++)
    for (let x = left; x < left + width; x++) {
      const tile = tileAt(t, x, y);
      const part = crossingAt(t, tile);
      if (part) crossings.add(part.crossing.id);
      else if (t.state.roads[tile]) roads.push(tile);
    }
  for (const _ of crossings) skipped.push({ what: BLOCK.crossing, why: BLOCK.fixed });
  // Water has its own way downhill, so a ditch does not go with the block. Its street does.
  for (const { tiles } of planOf(t).ditches)
    if (tiles.some(within)) skipped.push({ what: FIELD_NAMES.ditch, why: BLOCK.fixed });
  for (const b of t.state.blds) {
    const { x, y, kind } = b;
    const size = BUILDINGS[kind].size;
    if (x >= left + width || y >= top + height || x + size <= left || y + size <= top) continue;
    const isIdle = isUnneeded(t, kind);
    const isCopied = allowed.includes(kind) && !isIdle && !t.isFixed(b);
    const isMostlyIn = isHalfIn(tilesOf(t, b), within);
    // What the frame hardly touches was not meant.
    if (!isCopied && isMostlyIn)
      skipped.push({ what: BUILDING_NAMES[kind], why: isIdle ? BLOCK.unneeded : BLOCK.fixed });
    if (isCopied && isMostlyIn) {
      // A farm goes with all its fields, also those outside the frame.
      for (const tile of fieldsOf(t, b.id))
        fields.push({ tile, crop: fieldAt(t, tile)!.crop, farm: buildings.length });
      buildings.push({ kind, x, y });
      taken.push(b.id);
    } else leaves.push(b.id);
  }
  for (const piece of piecesOf(t)) {
    const { kind, tile, across } = piece;
    const tiles = pieceTiles(t, piece);
    if (!tiles.some(within)) continue;
    // Keep walls on the outside edge of a framed garden.
    if (across === undefined && !isHalfIn(tiles, within)) continue;
    if (PIECES[kind].earned) skipped.push({ what: PIECE_NAMES[kind], why: BLOCK.fixed });
    else pieces.push({ kind, tile, across });
  }
  for (const beat of t.state.beats) {
    if (!beat.tiles.some(within)) continue;
    if (beat.broken || beat.tiles.some((i) => within(i) && crossingAt(t, i)))
      skipped.push({ what: BLOCK.round, why: BLOCK.broken });
    else if (beat.tiles.every(within)) rounds.push(beat.tiles.slice());
    else {
      const part = insidePart(beat.tiles, within);
      if (part.length > 1) rounds.push([...part, ...part.slice(1, -1).reverse()]);
    }
  }
  return {
    from,
    to,
    left,
    top,
    width,
    height,
    buildings,
    pieces,
    roads,
    rounds,
    fields,
    skipped,
    taken,
    leaves,
  };
}
export type Block = NonNullable<ReturnType<typeof frameBlock>>;

/** A quarter turn moves a square by its far corner. Turn the two sides of a wall separately. */
export function turnBlock(t: Town, block: Block, at: number, turns: number) {
  const [x, y] = xyOf(t, at);
  return (tile: number, size = 1) => {
    let [a, b] = xyOf(t, tile);
    a -= block.left;
    b -= block.top;
    let { width, height } = block;
    for (let i = 0; i < turns; i++) {
      [a, b] = [height - b - size, a];
      [width, height] = [height, width];
    }
    return inside(t, x + a, y + b) && inside(t, x + a + size - 1, y + b + size - 1)
      ? tileAt(t, x + a, y + b)
      : -1;
  };
}

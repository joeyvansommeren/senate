// The covered walk that a family gave to a fountain, a shrine or the small baths: see art/domus.py. One picture is one tile of it, and
// it stands before the front line of the building, half over the edge of the street. So the same one fits every size.
import type { Sprite } from 'pixi.js';
import { type Point, TILE_X, TILE_Y, turned } from './camera';
import { hideStrips, showStrips } from './strips';
import type { View } from './view';

interface WalkPart {
  name: string;
  x: number;
  y: number;
  /** Seen from behind it stands on the other side of the building. */
  isBehind: boolean;
}
const [PLAIN, WITH_NAME] = [1, 2];

/** "side" is the way the building looks in the picture, and "size" its tiles. The name stands over the middle. */
export function walkParts(side: number, size: number): WalkPart[] {
  return Array.from({ length: size }, (_, i) => i - (size - 1) / 2).map((along) => {
    const [x, y] = turned(along, size / 2, 0, side);
    return {
      name: `walk_${along ? PLAIN : WITH_NAME}_0_${side}`,
      x: Math.round((x - y) * TILE_X),
      y: Math.round((x + y) * TILE_Y),
      isBehind: side === 1 || side === 2,
    };
  });
}

/** A walk before its building, on the side of the player. */
export interface Walk {
  bodies: Sprite[];
  side: number;
  size: number;
}
/** Tiles from the front line of the building to the columns. Who works at the door stands nearer, and who goes by further. */
const COLUMNS = 0.13;
/** Pixels to the right in one strip, less than from one column to the next. */
const STRIP = 8;

/** The place from back to front of the columns so many pixels to the right of the middle of the building, counted from there. */
export function depthOfWalk({ side, size }: Pick<Walk, 'side' | 'size'>, right: number) {
  const along = right / TILE_X;
  return size + 2 * COLUMNS + (side ? -along : along);
}

/** People stand between the walk and its building, and others go by before it. One place in the row for the whole length can
 * not do that. So it is cut into strips, as somebody long who goes through an arch. */
export function drawWalk(
  v: View,
  walk: Walk,
  { foot, depth, alpha }: { foot: Point; depth: number; alpha: number },
  isVisible: boolean,
) {
  if (!isVisible) {
    hideStrips(walk);
    return;
  }
  const cut = (x: number) => {
    const from = Math.floor((x - foot[0]) / STRIP) * STRIP;
    return { depth: depth + depthOfWalk(walk, from + STRIP / 2), until: foot[0] + from + STRIP };
  };
  showStrips(v, walk, walk.bodies, foot, cut, alpha);
}

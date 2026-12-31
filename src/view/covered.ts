// What you do not see, you cannot click: hills lie before people and buildings.
import type { Town } from '../sim/town';
import { hillBand } from './bands';
import { depthOf, groundUnder } from './camera';
import { seenOn } from './edge';
import type { View } from './view';

/** Ground that is hardly higher than the feet of something is only the ground before it. */
const HARDLY = 6;
/** Tells for things whether higher ground lies over them at this point of the picture. "depth" is their place in the
 * row from back to front, and "up" the height of their feet in pixels. */
export function coverAt(v: View, t: Town, p: { x: number; y: number }) {
  let ground: { front: number; up: number } | undefined;
  return (depth: number, up: number) => {
    ground ??= highGround(v, t, p);
    return ground.front > depth && ground.up > up + HARDLY;
  };
}
function highGround(v: View, t: Town, p: { x: number; y: number }) {
  const at = groundUnder(v, t, p.x, p.y);
  const [x, y] = at ? [Math.floor(at.x), Math.floor(at.y)] : [0, 0];
  // Near the edge of the map hills are only ground, see hillsOf in ground.ts.
  if (!at || seenOn(t, x, y) < 1) return { front: -1, up: 0 };
  // Its band must come after the thing, and the ground itself must lie before it: it may also be the slope behind his back.
  const band = hillBand(depthOf(v, t, x + 0.5, y + 0.5));
  return { front: Math.min(band, depthOf(v, t, at.x, at.y)), up: at.up };
}

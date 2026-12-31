// Who goes below an aqueduct. He crosses it through the middle of a tile, so he is first behind the far half of the wall,
// then inside, and last before the near half. A cart or a boat is all of that at once, and is cut there (strips.ts).
import { inside, tileAt } from '../sim/ground';
import type { Town } from '../sim/town';
import { aqueductsOf, type Link, lineOf } from './aqueductPlan';
import { HALF_WALL } from './aqueducts';
import { depthOf, type Point, project } from './camera';
import type { Cut } from './strips';
import type { View } from './view';

/** The arch through which he goes, if a part of him is in it. "reach" = tiles from his middle to his ends. */
export function archNear(t: Town, x: number, y: number, reach: number): Link | undefined {
  for (const plan of aqueductsOf(t)) {
    const { byTile } = lineOf(t, plan);
    for (let far = 0; far <= Math.ceil(reach); far++)
      for (const [dx, dy] of far
        ? [
            [far, 0],
            [-far, 0],
            [0, far],
            [0, -far],
          ]
        : [[0, 0]]) {
        const [tx, ty] = [Math.floor(x) + dx, Math.floor(y) + dy];
        const link = inside(t, tx, ty) ? byTile.get(tileAt(t, tx, ty)) : undefined;
        if (!link?.lift || link.isBend) continue;
        const [along, across] = placeIn(link, x, y);
        if (Math.abs(along) < 0.5 && Math.abs(across) < reach + 0.5) return link;
      }
  }
  return undefined;
}
/** Tiles from the middle of this part, with the line and across it. */
export function placeIn({ x: tx, y: ty, way: [wx, wy] }: Link, x: number, y: number): Point {
  const [dx, dy] = [x - tx - 0.5, y - ty - 0.5];
  return [dx * wx + dy * wy, dx * -wy + dy * wx];
}

/** Where to cut somebody who stands at x, y on the map: at the far and at the near side of the wall. */
export function cutAt(v: View, t: Town, link: Link, x: number, y: number): Cut {
  const [wx, wy] = link.way;
  const [mx, my] = [link.x + 0.5, link.y + 0.5];
  const row = depthOf(v, t, mx, my);
  // The way across the line that comes nearer to the camera.
  const isNearer = depthOf(v, t, mx - wy, my + wx) > row;
  const [qx, qy] = isNearer ? [-wy, wx] : [wy, -wx];
  const middle = project(v, t, mx, my)[0];
  /** Pixels to the right for one tile nearer. */
  const right = project(v, t, mx + qx, my + qy)[0] - middle;
  const across = (x - mx) * qx + (y - my) * qy;
  const at = project(v, t, x, y)[0];
  const own = depthOf(v, t, x, y);
  const places = [Math.min(own, row - HALF_WALL - 0.02), row, Math.max(own, row + HALF_WALL + 0.02)];
  const cuts = [-HALF_WALL, HALF_WALL].map((side) => Math.round(at + (side - across) * right));
  if (right < 0) {
    // Nearer is to the left.
    places.reverse();
    cuts.reverse();
  }
  return (px) => {
    const part = px < cuts[0] ? 0 : px < cuts[1] ? 1 : 2;
    return { depth: places[part], until: cuts[part] ?? Number.POSITIVE_INFINITY };
  };
}

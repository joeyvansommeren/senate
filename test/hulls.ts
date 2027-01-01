// Looks at a hull as the picture shows her: where she is and where her bow points, at each eighth of a tile. Nothing of her may lie over land,
// over a pier, or over anything else that stands in the water.

import { BUILDINGS } from '../src/data/buildings';
import { DEEP } from '../src/data/terrain';
import { TILE_TICKS } from '../src/data/year';
import { inside, tileAt } from '../src/sim/ground';
import { breakwaterOf } from '../src/sim/offshore';
import { closedWater, onMapOf, shoreSide } from '../src/sim/shoreSide';
import type { Town } from '../src/sim/town';
import type { Walker } from '../src/sim/types';
import { boatPose, HULLS_AT_WATER, placeOfBoat } from '../src/view/boats';
import type { View } from '../src/view/view';

export const view = { turn: 0, fronts: new Map<number, number>(), life: { clock: 0 } } as unknown as View;

/** The picture says what sails there. */
export function hullOf(t: Town, w: Walker): keyof typeof HULLS_AT_WATER {
  const pose = boatPose(view, t, w, 0);
  return (['grainship', 'coaster', 'barge'] as const).find((name) => pose.startsWith(`P${name}`)) ?? 'boat';
}
function standing(t: Town): Set<number> {
  const tiles = new Set(closedWater(t));
  for (const b of t.state.blds) {
    for (let y = b.y; y < b.y + BUILDINGS[b.kind].size; y++)
      for (let x = b.x; x < b.x + BUILDINGS[b.kind].size; x++) tiles.add(tileAt(t, x, y));
    if (b.kind !== 'port' || b.work!.done < 5) continue;
    for (const [x, y] of breakwaterOf(t, b))
      for (const dx of [-0.5, 0.5])
        for (const dy of [-0.5, 0.5]) {
          const [a, c] = onMapOf(b, shoreSide(t, b)!, [x + dx, y + dy]).map(Math.floor);
          if (inside(t, a, c)) tiles.add(tileAt(t, a, c));
        }
  }
  return tiles;
}
/** The first place where she touches something, in words. Undefined if she never does. */
export function touches(
  t: Town,
  w: Omit<Walker, 'i' | 't' | 'wait'>,
  taken = standing(t),
): string | undefined {
  const steps = w.path.length - 1;
  for (let k = 0; k <= steps * 8; k++) {
    const now = { ...w, i: Math.floor(k / 8), t: (k % 8) * (TILE_TICKS / 8), wait: 0 } as Walker;
    const vessel = hullOf(t, now);
    const [long, wide] = HULLS_AT_WATER[vessel];
    const { x, y, heading } = placeOfBoat(view, t, now, 0);
    const [dx, dy] = heading % 2 ? [long, wide] : [wide, long];
    for (let b = Math.floor(y - dy); b <= Math.floor(y + dy); b++)
      for (let a = Math.floor(x - dx); a <= Math.floor(x + dx); a++) {
        if (!inside(t, a, b)) continue;
        const tile = tileAt(t, a, b);
        if (!DEEP.includes(t.map.terrain[tile]) || taken.has(tile))
          return `${vessel} at ${k / 8} of ${steps}, bow ${heading}: ${a},${b} is ${taken.has(tile) ? 'built' : 'land'}`;
      }
  }
}

// The plan "Safety": where the watch walks, and thin lines over each roof that can get hot while nobody comes by and no
// water is near. The colour of a roof and the sign above it say how hot it is: see buildings.ts and marks.ts.
import type { Graphics } from 'pixi.js';
import { BUILDINGS } from '../data/buildings';
import { COLOURS } from '../data/look';
import { openRoofs, watchRounds } from '../sim/fire';
import type { Town } from '../sim/town';
import type { Beat } from '../sim/types';
import { footOf, SLAB } from './buildings';
import { TILE_X, TILE_Y } from './camera';
import type { View } from './view';

export function drawSafety(v: View, t: Town, route: (beat: Beat, lane: number) => void) {
  for (const [i, beat] of watchRounds(t).entries()) route(beat, i % 3);
  for (const b of openRoofs(t)) hatch(v.layers.top, footOf(v, t, b), BUILDINGS[b.kind].size);
}
/** Lines from left to right over the slab, so that the colour below them stays in sight. */
function hatch(g: Graphics, [x, y]: readonly [number, number] | number[], size: number) {
  const half = 0.86 * (size / 2);
  for (const part of [-0.6, -0.2, 0.2, 0.6]) {
    // One line along the front edge of the slab, moved back or forward.
    const [cx, cy] = [x + part * half * TILE_X, y - SLAB + part * half * TILE_Y];
    g.moveTo(cx - half * TILE_X, cy + half * TILE_Y).lineTo(cx + half * TILE_X, cy - half * TILE_Y);
  }
  g.stroke({ width: 2, color: COLOURS.unwatched, alpha: 0.55, cap: 'round' });
}

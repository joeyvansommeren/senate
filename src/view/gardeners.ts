// Gardeners. The rules know a crew as three hands that keep forty tiles; here each of them goes from one bed to the next,
// clips, waters and weeds. Without hands nobody comes, and the beds show it.
import { GARDENERS, PIECES, type PieceKind } from '../data/beauty';
import { workingGardeners } from '../sim/beautyCare';
import { layout, pieceAt } from '../sim/beautyLayout';
import { inside, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { BeautyBuilding } from '../sim/types';
import { headingTo, LEVEL, SIDES } from './camera';
import { chance, isNear, place } from './life';
import { POSES, type Pose, workBeat } from './poses';
import type { View } from './view';

/** Milliseconds at one bed. */
const STAYS = 26000;
/** So far from the edge of a piece somebody stands. */
const BEFORE = 0.2;
const CLIPPED: PieceKind[] = ['hedge', 'clippedBird', 'arbour', 'orchard'];
const BEDS: Pose[] = ['weed', 'pour'];

export function drawGardeners(v: View, t: Town) {
  const working = workingGardeners(t);
  if (!working) return;
  const { clock } = v.life;
  const crews = layout(t).crews.slice(0, Math.ceil(working / GARDENERS.crew));
  crews.forEach(({ pieces }, c) => {
    if (!pieces.length) return;
    // A small garden needs only one of them at a time.
    const count = Math.min(GARDENERS.crew, Math.ceil(pieces.length / 5));
    for (let i = 0; i < count; i++) {
      const seed = c * 8 + i;
      const turn = Math.floor(clock / STAYS + chance(seed, 3));
      // The three of them take different beds.
      const share = Math.floor(chance(seed, turn) * Math.ceil(pieces.length / count));
      const p = pieces[Math.min(pieces.length - 1, share * count + i)];
      const spot = spotBeside(t, p, seed + turn);
      if (!spot || !isNear(v, t, spot.x, spot.y, 2)) continue;
      const does: Pose = CLIPPED.includes(p.kind) ? 'prune' : BEDS[(turn + i) % BEDS.length];
      const pose = `P${does}_${workBeat(clock, POSES[does], seed)}_${headingTo(v, -spot.dx, -spot.dy)}`;
      const { x, y } = spot;
      place(v, t, `gardener ${seed} ${turn}`, pose, { x, y, up: t.map.height[p.tile] * LEVEL });
    }
  });
}

/** A free place on one of its sides: grass, paving or a street, on the same level. */
function spotBeside(t: Town, p: BeautyBuilding, seed: number) {
  const { size } = PIECES[p.kind];
  const [left, top] = xyOf(t, p.tile);
  const first = Math.floor(chance(seed, 5) * 4);
  for (let k = 0; k < 4; k++) {
    const [dx, dy] = SIDES[(first + k) % 4];
    const along = Math.floor(chance(seed, 6) * size);
    const nx = dx ? left + (dx > 0 ? size : -1) : left + along;
    const ny = dy ? top + (dy > 0 ? size : -1) : top + along;
    if (!inside(t, nx, ny)) continue;
    const tile = tileAt(t, nx, ny);
    const other = pieceAt(t, tile);
    const isFree = !t.buildingAt[tile] && (!other || other.kind === 'paving') && !pieceAt(t, p.tile, tile);
    if (!isFree || t.map.height[tile] !== t.map.height[p.tile]) continue;
    return {
      x: dx ? (dx > 0 ? left + size + BEFORE : left - BEFORE) : nx + 0.5,
      y: dy ? (dy > 0 ? top + size + BEFORE : top - BEFORE) : ny + 0.5,
      dx,
      dy,
    };
  }
  return undefined;
}

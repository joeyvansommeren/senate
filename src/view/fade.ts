// While you hold a tool, a building that hides the place under the pointer becomes clear, softly.

import { sidesOf } from '../data/footprint';
import { FOUNTAINS } from '../data/fountains';
import { FADED, MOTION } from '../data/look';
import { inside, tileAt, tilesOf, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Bld, Kind } from '../sim/types';
import { covers, groundNow } from './buildings';
import { depthOf, middleOf } from './camera';
import { hidesPoint } from './ground';
import { reducedMotion } from './motion';
import { isFlat } from './plans';
import type { View } from './view';

/** Streets so near to the pointer must also stay in sight. */
const STREETS_NEAR = 2;
/** These stay bright in the view of the errands. */
const ERRAND_KINDS: Kind[] = ['plot', 'well', ...FOUNTAINS, 'shrine', 'baths'];

/** The tiles that the tool in the hand is about. */
function tilesInHand(v: View, t: Town): number[] {
  const { ghost, streets, remove, under } = v.hints;
  if (ghost) return tilesOf(t, ghost).filter((tile) => tile >= 0 && tile < t.state.roads.length);
  // The last tile of a street is under the pointer.
  if (streets?.length) return streets.slice(-1);
  const tile = remove ?? under ?? -1;
  return tile >= 0 ? [tile] : [];
}

/** Call this when the hints or the layout changed. */
export function findHidingBuildings(v: View, t: Town) {
  v.hiding.clear();
  v.hidingHills.clear();
  const tiles = tilesInHand(v, t);
  if (!tiles.length || isFlat(v)) return;
  findHidingHills(v, t, tiles);
  const wanted = new Set(tiles);
  const [x, y] = xyOf(t, tiles[tiles.length - 1]);
  for (let dy = -STREETS_NEAR; dy <= STREETS_NEAR; dy++)
    for (let dx = -STREETS_NEAR; dx <= STREETS_NEAR; dx++)
      if (inside(t, x + dx, y + dy) && t.state.roads[tileAt(t, x + dx, y + dy)])
        wanted.add(tileAt(t, x + dx, y + dy));
  const points = [...wanted].map((tile) => {
    const [px, py] = middleOf(v, t, tile);
    const [tx, ty] = xyOf(t, tile);
    return { px, py, depth: depthOf(v, t, tx + 0.5, ty + 0.5), owner: t.buildingAt[tile] };
  });
  for (const b of t.state.blds) {
    const picture = v.buildings.get(b.id);
    if (!picture?.sprite) continue;
    const tall = picture.high - (sidesOf(b)[0] + sidesOf(b)[1]) * 5;
    const hides = points.some(
      (p) =>
        p.owner !== b.id &&
        p.depth < picture.depth &&
        covers(picture.foot, groundNow(v, b), tall, p.px, p.py),
    );
    if (hides) v.hiding.add(b.id);
  }
}

/** Hills in front of the place under the pointer become clear too. */
function findHidingHills(v: View, t: Town, tiles: number[]) {
  const points = tiles.map((tile) => xyOf(t, tile));
  for (const { hills } of v.ground.blocks)
    for (const hill of hills)
      if (points.some(([x, y]) => hill.tiles.some((tile) => hidesPoint(v, t, tile, x + 0.5, y + 0.5))))
        v.hidingHills.add(hill.box);
}
/** Call this for each picture. */
export function fadeHills(v: View, now: number) {
  const step = alphaStep(v, now);
  for (const { hills, isAwake } of v.ground.blocks) {
    if (!isAwake) continue;
    for (const { box } of hills) {
      const wanted = v.hidingHills.has(box) ? FADED : 1;
      if (box.alpha !== wanted)
        box.alpha = Math.abs(wanted - box.alpha) < 0.02 ? wanted : box.alpha + (wanted - box.alpha) * step;
    }
  }
}

export function wantedAlpha(v: View, b: Bld) {
  if (v.lens === 'errands' && !ERRAND_KINDS.includes(b.kind)) return 0.45;
  return v.hiding.has(b.id) ? FADED : 1;
}
/** Which part of the way to the wanted value one picture goes. */
export function alphaStep(v: View, now: number) {
  if (reducedMotion()) return 1;
  const passed = Math.min(100, Math.max(0, now - v.lastDraw));
  return 1 - Math.exp((-3 * passed) / MOTION.fade);
}

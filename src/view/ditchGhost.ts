// A ditch that nobody dug yet, for the hand of the player: the real picture of it, half clear.
import { Container, Graphics } from 'pixi.js';
import { IN_HAND_ALPHA } from '../data/look';
import { xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import { project } from './camera';
import { cutsFor, type Line } from './ditchLook';
import { pointAt, shapeOf } from './height';
import { landMesh } from './land';
import { landTile } from './tiles';
import type { View } from './view';

/** Where a slope is, only a line shows the way: the water, as wide as the ditch. */
const SLOPE = { width: 9, color: 0x457175 };

/** Lies on the ground, under everything that stands on it. */
export function ghostOfDitch(v: View, t: Town, line: Line) {
  const box = new Container();
  const shape = shapeOf(t);
  const flat = line.tiles.filter((tile) => shape.isExact[tile]);
  if (flat.length) {
    const tiles = flat.map((tile) => landTile(v, t, ...xyOf(t, tile)));
    box.addChild(landMesh(v, t, tiles, cutsFor(t, [line])));
  }
  const slope = new Graphics();
  line.tiles.forEach((tile, i) => {
    if (shape.isExact[tile]) return;
    for (const next of [line.tiles[i - 1] ?? line.source, line.tiles[i + 1]]) {
      if (next === undefined) continue;
      const ends = [tile, next].map((one) => {
        const [x, y] = xyOf(t, one);
        return project(v, t, x + 0.5, y + 0.5, pointAt(shape, x + 0.5, y + 0.5));
      });
      const middle = ends[0].map((n, k) => (n + ends[1][k]) / 2);
      slope.moveTo(...ends[0]).lineTo(middle[0], middle[1]);
    }
  });
  box.addChild(slope.stroke({ ...SLOPE, cap: 'round' }));
  box.alpha = IN_HAND_ALPHA;
  return box;
}

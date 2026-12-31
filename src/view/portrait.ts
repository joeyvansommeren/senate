// The round picture on a card: the thing itself, larger, and as alive as it is on the map. The town is drawn a second time on
// the same canvas, near and without signs, copied from there, and drawn over by the picture of the game. Nobody sees that.
import { type Container, Matrix } from 'pixi.js';
import type { Point } from './camera';
import type { View } from './view';

/** Milliseconds between two pictures. The people of the map have no finer steps either. */
const EACH = 66;
let drawn = Number.NEGATIVE_INFINITY;

/** Call this in a picture of the game, after the town and before the game itself is drawn. "near" is how many times larger it
 * is than at the first size of the map, and "without" does not come into the picture. */
export function drawPortrait(
  v: View,
  to: HTMLCanvasElement,
  { face, near, without }: { face: Point; near: number; without: () => Container[] },
  now: number,
) {
  if (now - drawn < EACH) return;
  drawn = now;
  const { renderer, stage, canvas } = v.app;
  const { x, y, scale } = v.world;
  const size = to.clientWidth;
  const fine = renderer.resolution;
  const pixels = Math.round(size * fine);
  if (to.width !== pixels) Object.assign(to, { width: pixels, height: pixels });
  const { signs, labels, top, lines, ghost } = v.layers;
  const hidden = [signs, labels, top, lines, ghost, v.marker.ring, v.marker.arrow, ...without()].filter(
    (layer) => layer.visible,
  );
  for (const layer of hidden) layer.visible = false;
  const k = near / scale.x;
  const at = (middle: number, there: number) => Math.round(size / 2 - (middle + there * scale.x) * k);
  renderer.render({ container: stage, transform: new Matrix(k, 0, 0, k, at(x, face[0]), at(y, face[1])) });
  to.getContext('2d')!.drawImage(canvas, 0, 0, pixels, pixels, 0, 0, pixels, pixels);
  for (const layer of hidden) layer.visible = true;
}
/** The next picture comes at once: another thing has the card. */
export const renewPortrait = () => {
  drawn = Number.NEGATIVE_INFINITY;
};

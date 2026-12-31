// The plan "Beauty": the ground in three quiet tones, with one, two or three small leaves on each home for the same word.
import { Graphics } from 'pixi.js';
import { WORDS } from '../data/beauty';
import { COLOURS } from '../data/look';
import { beautyAt, beautyOf, beautyWord, isSpoiled } from '../sim/beauty';
import { inside, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import { hillBand } from './bands';
import { depthOf, middleOf, type Point, TILE_X, TILE_Y } from './camera';
import { pictureSide } from './tiles';
import type { View } from './view';

const levelAt = (t: Town, tile: number) => WORDS.indexOf(beautyWord(beautyAt(t, tile)));

/** Fills one tile, also where the ground climbs. */
type Fill = (g: Graphics, tile: number, colour: number, alpha: number) => void;
/** High ground stands between the buildings, so its colour must stand there too: one drawing for each
 * row. The caller takes them away again. */
export function drawBeauty(v: View, t: Town, g: Graphics, fill: Fill): Graphics[] {
  const { length } = t.map.terrain;
  const rows = new Map<number, Graphics>();
  const layerOf = (tile: number) => {
    if (!t.map.height[tile]) return g;
    const [x, y] = xyOf(t, tile);
    const row = depthOf(v, t, x + 0.5, y + 0.5);
    let hill = rows.get(row);
    if (!hill) {
      hill = v.layers.things.addChild(new Graphics());
      hill.zIndex = hillBand(row) + 0.001;
      rows.set(row, hill);
    }
    return hill;
  };
  const levels = new Uint8Array(length);
  for (let tile = 0; tile < length; tile++) {
    levels[tile] = levelAt(t, tile);
    if (levels[tile]) fill(layerOf(tile), tile, COLOURS.beauty[levels[tile] - 1], 0.62);
  }
  // A line where one word ends, as on a map of heights.
  for (let tile = 0; tile < length; tile++) {
    if (!levels[tile]) continue;
    const [x, y] = middleOf(v, t, tile);
    const [tileX, tileY] = xyOf(t, tile);
    const corners: Point[] = [
      [x + TILE_X, y],
      [x, y + TILE_Y],
      [x - TILE_X, y],
      [x, y - TILE_Y],
    ];
    corners.forEach((corner, k) => {
      const [dx, dy] = pictureSide(v, k);
      const other = inside(t, tileX + dx, tileY + dy) ? levels[tileAt(t, tileX + dx, tileY + dy)] : 0;
      if (other < levels[tile]) g.moveTo(...corner).lineTo(...corners[(k + 1) % 4]);
    });
  }
  g.stroke({ width: 2, color: COLOURS.beautyLine, alpha: 0.8, cap: 'round' });
  // Thin lines where something spoils the place.
  for (let tile = 0; tile < length; tile++) {
    if (!isSpoiled(t, tile)) continue;
    const [x, y] = middleOf(v, t, tile);
    for (const d of [-0.5, 0, 0.5])
      g.moveTo(x + d * TILE_X - 12, y + d * TILE_Y + 6).lineTo(x + d * TILE_X + 12, y + d * TILE_Y - 6);
  }
  g.stroke({ width: 2, color: COLOURS.spoiled, alpha: 0.45, cap: 'round' });
  return [...rows.values()];
}
/** 0 Plain to 3 Splendid, for the sign above a home. */
export const leavesOf = (t: Town, home: Parameters<typeof beautyOf>[1]) =>
  WORDS.indexOf(beautyWord(beautyOf(t, home)));

// The calm marker for "Show me": a ring on the ground and a small arrow above it.

import { Graphics } from 'pixi.js';
import { type Size, spanOf } from '../data/footprint';
import { COLOURS } from '../data/look';
import type { Town } from '../sim/town';
import { footOf, groundCorners, groundNow, tallness } from './buildings';
import { middleOf } from './camera';
import type { View } from './view';

export interface Marker {
  /** On the ground, so that the building stands in it. */
  ring: Graphics;
  arrow: Graphics;
  /** Tiles along one side of the ring. */
  size: string;
}

export function newMarker(): Marker {
  const ring = new Graphics();
  const arrow = new Graphics()
    .poly([-11, -22, 11, -22, 11, -10, 0, 0, -11, -10])
    .fill(COLOURS.bad)
    .stroke({ width: 2, color: COLOURS.light })
    .rect(-10, -20, 20, 3)
    .fill(COLOURS.bronze);
  ring.visible = arrow.visible = false;
  return { ring, arrow, size: '' };
}

/** A line round a place of so many tiles. */
function drawRing(marker: Marker, size: Size) {
  if (marker.size === String(size)) return;
  marker.size = String(size);
  const [wide, deep] = spanOf(size);
  const line = groundCorners([wide + 0.02, deep + 0.02]).flat();
  marker.ring
    .clear()
    .poly(line)
    .stroke({ width: 5, color: COLOURS.light, join: 'round' })
    .poly(line)
    .stroke({ width: 2.5, color: COLOURS.ink, join: 'round' });
}

export function drawMarker(v: View, t: Town) {
  const { ring, arrow } = v.marker;
  const tile = v.markedTile;
  ring.visible = arrow.visible = tile !== undefined;
  if (tile === undefined) return;
  const b = t.bld(t.buildingAt[tile]);
  drawRing(v.marker, b ? groundNow(v, b) : 1);
  const [x, y] = b ? footOf(v, t, b) : middleOf(v, t, tile);
  ring.position.set(x, y);
  const roof = b ? tallness(v, t, b) + 10 : 16;
  arrow.position.set(x, y - Math.round(roof));
}

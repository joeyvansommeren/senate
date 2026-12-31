// The calm marker for "Show me": a ring on the ground and a small arrow above it.
import { Graphics } from 'pixi.js';
import { BUILDINGS } from '../data/buildings';
import { COLOURS } from '../data/look';
import type { Town } from '../sim/town';
import { footOf, tallness } from './buildings';
import { middleOf, TILE_X, TILE_Y } from './camera';
import type { View } from './view';

export interface Marker {
  /** On the ground, so that the building stands in it. */
  ring: Graphics;
  arrow: Graphics;
  /** Tiles along one side of the ring. */
  size: number;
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
  return { ring, arrow, size: 0 };
}

/** A line round a place of so many tiles. */
function drawRing(marker: Marker, size: number) {
  if (marker.size === size) return;
  marker.size = size;
  const [w, h] = [TILE_X * (size + 0.02), TILE_Y * (size + 0.02)];
  const line = [0, -h, w, 0, 0, h, -w, 0];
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
  drawRing(v.marker, b ? BUILDINGS[b.kind].size : 1);
  const [x, y] = b ? footOf(v, t, b) : middleOf(v, t, tile);
  ring.position.set(x, y);
  const roof = b ? tallness(v, t, b) + 10 : 16;
  arrow.position.set(x, y - Math.round(roof));
}

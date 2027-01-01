// Who serves a god: one of them stands before the open temple, and walks up and down there while the feast is on. Only a picture.
// Who is not on the sheets yet does not show.

import { BUILDINGS } from '../data/buildings';
import type { God } from '../data/gods';
import { godOf } from '../data/gods';
import { TICK_MS, TILE_TICKS } from '../data/year';
import { godTemples, isOpenTemple } from '../sim/gods';
import { doorsOf, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { hasArt } from './art';
import { headingTo, SIDES } from './camera';
import { hasFeast } from './gods';
import { surfaceAt } from './height';
import { chance, isNear, place } from './life';
import type { View } from './view';

const PRIESTESSES: God[] = ['minerva', 'venus', 'diana'];
/** Milliseconds of one of the four pictures of somebody who stands: a slow hand. */
const STANDS = 1600;
/** Milliseconds of one tile in the feast. It is no hurry. */
const TILE = 1.6 * TILE_TICKS * TICK_MS;
const PICTURES = 8;
/** So far from the wall, in tiles: on the edge of the street, and out of the way of the guests. */
const BEFORE = 0.16;
/** So far from the end of the doors he turns round. */
const END = 0.4;

export interface Priest {
  /** The name of his figure and its picture, without the side. */
  pose: string;
  x: number;
  y: number;
  /** Where he looks, on the map. */
  dx: number;
  dy: number;
}
/** "front" is the side of the map on which the temple has its door: see SIDES. */
export function priestOf(t: Town, b: Bld, front: number, clock: number, walks: boolean): Priest | undefined {
  const [dx, dy] = SIDES[front];
  const { size } = BUILDINGS[b.kind];
  // The street tiles before this side: their places along the wall, 0 = its first tile.
  const along = doorsOf(t, b)
    .map((door) => xyOf(t, door))
    .filter(([x, y]) => (dx ? x === (dx < 0 ? b.x - 1 : b.x + size) : y === (dy < 0 ? b.y - 1 : b.y + size)))
    .map(([x, y]) => (dx ? y - b.y : x - b.x))
    .sort((one, other) => one - other);
  if (!along.length) return undefined;
  const who = PRIESTESSES.includes(godOf(b)!) ? 'priestess' : 'priest';
  const at = (n: number, pose: string, looks: number[]): Priest => {
    const wall = (from: number, way: number) => (way < 0 ? from - BEFORE : from + size + BEFORE);
    const [x, y] = dx ? [wall(b.x, dx), b.y + n] : [b.x + n, wall(b.y, dy)];
    return { pose: `P${who}${pose}`, x, y, dx: looks[0], dy: looks[1] };
  };
  // Beside the way in, so that the door stays free.
  const middle = along.reduce((best, n) =>
    Math.abs(n + 0.5 - size / 2) < Math.abs(best + 0.5 - size / 2) ? n : best,
  );
  // He walks as far as the street goes on without a gap.
  let [first, last] = [middle, middle];
  while (along.includes(first - 1)) first--;
  while (along.includes(last + 1)) last++;
  const [from, to] = [first + END, last + 1 - END];
  if (!walks || to - from < 1)
    return at(
      Math.max(first + 0.1, middle - 0.35),
      `_stand_${Math.floor(clock / STANDS + chance(b.id, 3) * 4) % 4}`,
      [dx, dy],
    );
  const gone = clock / TILE + chance(b.id, 5) * 8;
  const round = gone % (2 * (to - from));
  const isBack = round > to - from;
  const way = isBack ? -1 : 1;
  return at(
    isBack ? to - (round - (to - from)) : from + round,
    `_${Math.floor(gone * PICTURES) % PICTURES}`,
    [dx ? 0 : way, dx ? way : 0],
  );
}

export function drawPriests(v: View, t: Town) {
  for (const b of godTemples(t)) {
    const half = BUILDINGS[b.kind].size / 2;
    if (!isOpenTemple(b) || !isNear(v, t, b.x + half, b.y + half, half + 1)) continue;
    const one = priestOf(t, b, v.fronts.get(b.id) ?? 0, v.life.clock, hasFeast(t, b));
    if (!one) continue;
    const pose = `${one.pose}_${headingTo(v, one.dx, one.dy)}`;
    if (hasArt(pose)) place(v, t, `priest ${b.id}`, pose, { ...one, up: surfaceAt(t, one.x, one.y) });
  }
}

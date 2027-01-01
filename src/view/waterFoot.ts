// Where a building meets the water: the wet foot of a quay with its foam, and the end of a slipway with a hull that goes down.
// The pictures are in art/coast.py, and the rules for them in "The foot in the water" in art/README.md.

import { isLaunch } from '../data/hulls';
import { DEEP, TERRAIN } from '../data/terrain';
import { inside, tileAt } from '../sim/ground';
import { onMapOf, shoreSide } from '../sim/shoreSide';
import { stepsOf } from '../sim/slip';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { hasArt } from './art';
import { depthOf, groundAt, type Point } from './camera';
import { isNear, place } from './life';
import type { View } from './view';
import { waterLayers } from './waterPictures';
import points from './waterPoints.json';

/** Milliseconds of one of the four pictures of foam. */
const FOAM = 420;
const foamNow = (v: View) => 1 + (Math.floor(v.life.clock / FOAM) % 4);

const isWet = (t: Town, [x, y]: readonly [number, number]) => {
  const [a, b] = [Math.floor(x), Math.floor(y)];
  return inside(t, a, b) && DEEP.includes(t.map.terrain[tileAt(t, a, b)]);
};

/** The three walls of a port that may stand in the water, from the front on. "turn": how far each looks away from the front. */
const WALLS: { turn: number; at: (along: number, out: number) => Point }[] = [
  { turn: 0, at: (along, out) => [along, -2 - out] },
  { turn: 3, at: (along, out) => [2 + out, along] },
  { turn: 1, at: (along, out) => [-2 - out, along] },
];
const TILES = [-1.5, -0.5, 0.5, 1.5];
/** Pieces of portwet: arches, a ladder, a stone for the ropes, stairs. By wall and tile, from the front or from the left. */
const PIECES = [
  [0, undefined, undefined, 1],
  [3, 2, 0, 0],
  [3, 2, 0, 0],
];
/** Pictures of walls that look to us. One that looks away hides its own foot. */
const looksAtUs = (side: number) => side === 0 || side === 3;

/** Only along those tiles of the wall that have water behind them and before them: on a beach the wall is dry. */
export function drawWetWalls(v: View, t: Town, b: Bld, side: number) {
  if (!hasArt('portwet_1_0_0')) return;
  const up = groundAt(t, b.x, b.y);
  const done = b.work?.done ?? 0;
  const lay = (key: string, name: string, at: Point, looks: number, ahead: number) => {
    const [x, y] = onMapOf(b, side, at);
    place(v, t, `port ${b.id} ${key}`, `${name}_${looks}`, { x, y, up, depth: depthOf(v, t, x, y) + ahead });
  };
  const wet = (at: Point) => isWet(t, onMapOf(b, side, at));
  for (const [wall, { turn, at }] of WALLS.entries()) {
    const looks = (side + v.turn + turn) % 4;
    if (!looksAtUs(looks)) continue;
    for (const [i, along] of TILES.entries()) {
      const piece = PIECES[wall][i];
      // Nobody sees the wall behind the pier.
      if (piece === undefined || !wet(at(along, 0.5)) || !wet(at(along, -0.5))) continue;
      if (done) lay(`wet ${wall} ${i}`, `portwet_1_${piece}`, at(along, 0), looks, 0.01);
      lay(`foam ${wall} ${i}`, `portfoam_${foamNow(v)}_${done ? 0 : 1}`, at(along, 0), looks, 0.02);
    }
  }
  if (!done) return;
  for (const [sign, turn] of [
    [1, 0],
    [-1, 1],
  ]) {
    const looks = (side + v.turn + turn) % 4;
    const around: Point[] = [
      [sign * 1.5, -1.5],
      [sign * 1.5, -2.5],
      [sign * 2.5, -1.5],
      [sign * 2.5, -2.5],
    ];
    if (looks !== 2 && around.every(wet))
      lay(`corner ${sign}`, 'portcorner_1_0', [sign * 2, -2], looks, 0.03);
  }
}

// ---------- the slipway ----------
const FOOT: Point = [points.slip.foot.x, points.slip.foot.y];
/** She goes down the ways now. Then she is no part of the yard any more: the water is under her, and the foot of the ways. */
const goesDown = (t: Town, b: Bld) => {
  const step = b.hull && b.hull.mends === undefined ? stepsOf(b)[b.work!.done] : undefined;
  return !!step && isLaunch(step) && !!b.work!.running && hasFoot(t, b);
};
/** From a high bank, where an older yard may stand, no way leads into the water. */
function hasFoot(t: Town, b: Bld) {
  const side = shoreSide(t, b);
  if (side === undefined || b.site || !hasArt('slipfoot_1_0_0')) return false;
  return groundAt(t, ...onMapOf(b, side, FOOT)) === groundAt(t, b.x, b.y);
}
/** A beach runs out flat, so the first water lies a little farther from the yard than at a grassy bank. */
const ON_SAND = 0.35;
function outwards(t: Town, b: Bld, side: number) {
  const [x, y] = onMapOf(b, side, [FOOT[0], -1.5]).map(Math.floor);
  return t.map.terrain[tileAt(t, x, y)] === TERRAIN.sand ? ON_SAND : 0;
}
/** The hulls that lie on the yard itself. */
export const layersOnYard = (t: Town, b: Bld) => (goesDown(t, b) ? [] : waterLayers(b));

export function drawSlipways(v: View, t: Town) {
  for (const b of t.listOf('slip', ['slip'])) {
    if (!hasFoot(t, b) || !isNear(v, t, b.x + 2, b.y + 2, 6)) continue;
    const side = shoreSide(t, b)!;
    const seen = (side + v.turn) % 4;
    const out = outwards(t, b, side);
    const [x, y] = onMapOf(b, side, [FOOT[0], FOOT[1] - out]);
    const up = groundAt(t, x, y);
    const depth = depthOf(v, t, x, y);
    const name = `slipfoot_1_0_${seen}`;
    place(v, t, `slip ${b.id} foot`, name, { x, y, up, depth, shade: `${name}_s` });
    place(v, t, `slip ${b.id} foam`, `slipfoam_${foamNow(v)}_0_${seen}`, { x, y, up, depth: depth + 0.01 });
    if (!goesDown(t, b)) continue;
    const middle: Point = [...onMapOf(b, side, [0, -out])];
    const [hull] = waterLayers(b);
    place(v, t, `slip ${b.id} hull`, `${hull}_${seen}`, {
      x: middle[0],
      y: middle[1],
      up,
      depth: Math.max(depth, depthOf(v, t, ...middle)) + 0.03,
      shade: `${hull}_${seen}_s`,
    });
  }
}

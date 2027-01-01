// Boats and barges on the water. The rules let them go from tile to tile; in the picture they take the corners wide, and
// lie along the quay and not with the bow in it.

import { BUILDINGS } from '../data/buildings';
import { FISHING } from '../data/land';
import { DEEP } from '../data/terrain';
import { PARTNER_DEFS } from '../data/trade';
import { TILE_TICKS } from '../data/year';
import { inside, tileAt, xyOf } from '../sim/ground';
import { berthOf } from '../sim/shoreSide';
import type { Town } from '../sim/town';
import type { Bld, Walker } from '../sim/types';
import { shipOf } from '../sim/voyages';
import { headingTo, type Point, project, SIDES } from './camera';
import { berthInPicture } from './port';
import { allOver, hitsPier, hullUnderDeck, isUnderDeck, keepInBay, roundPiers } from './underDeck';
import type { View } from './view';

export const isBoat = (w: Walker) => w.job === 'boat' || w.job === 'barge';

/** Tiles before and after a corner in which a boat turns. */
const WIDE = { boat: 1, barge: 1.6 };
/** The middle of a barge lies so many tiles from the edge of the quay. */
const BESIDE = 0.52;
/** Milliseconds of one picture. */
const TIMES = { boat_row: 260, boat_net: 300, barge: 300, coaster: 220, grainship: 260, lies: 900 };

/** The side of the quay at which the barge lies, as the picture of the quay shows it. */
function mooringOf(v: View, t: Town, quay: Bld): { at: Point; out: Point } | undefined {
  if (quay.kind === 'port') return berthInPicture(t, quay);
  const front = v.fronts.get(quay.id);
  if (front === undefined) return undefined;
  const half = BUILDINGS[quay.kind].size / 2;
  const [dx, dy] = SIDES[front];
  const far = half + BESIDE;
  return { at: [quay.x + half + dx * far, quay.y + half + dy * far], out: [dx, dy] };
}

interface Way {
  points: Point[];
  /** Tiles before and after a corner in which the boat turns. */
  wide: number;
  /** At a quay: the direction in which the bow looks there, and which end of the way it is. */
  moored?: { bow: Point; isStart: boolean };
  /** Tiles from the start to each eighth part of a step, if a bridge changed the way. Then the boat goes at one pace. */
  far?: number[];
}
const PARTS = 8;
/** The length of the curve, and not of the points: a detour has long steps and short ones. */
function lengthsOf(points: Point[], wide: number) {
  const far = [0];
  let old = points[0];
  for (let n = 1; n <= (points.length - 1) * PARTS; n++) {
    const now = smooth(points, n / PARTS, wide);
    far.push(far[n - 1] + Math.hypot(now[0] - old[0], now[1] - old[1]));
    old = now;
  }
  return far;
}
/** The rules count steps. On such a way an equal part of its length is another place. */
function atPace({ far }: Way, at: number) {
  if (!far) return at;
  const last = far.length - 1;
  const goal = ((at * PARTS) / last) * far[last];
  const next = far.findIndex((one) => one >= goal);
  if (next <= 0) return 0;
  return (next - (far[next] - goal) / (far[next] - far[next - 1])) / PARTS;
}
const AROUND = [-1, 0, 1]
  .flatMap((dx) => [-1, 0, 1].map((dy): Point => [dx, dy]))
  .filter(([dx, dy]) => dx || dy);
/** A boat keeps away from the bank: at most so many tiles from the middle of its own tile. */
const OFF_BANK = 0.42;
const streams = new WeakMap<number[], { over: unknown; points: Point[]; isChanged: boolean }>();
/** The points of a way over water, a little away from the land beside it. */
function midstream(t: Town, path: number[]): Point[] {
  const over = allOver(t);
  const old = streams.get(path);
  if (old?.over === over) return old.points;
  const points = path.map((tile): Point => {
    const [x, y] = xyOf(t, tile);
    let [offX, offY] = [0, 0];
    for (const [dx, dy] of AROUND)
      if (inside(t, x + dx, y + dy) && !isWater(t, x + dx, y + dy)) {
        offX -= dx;
        offY -= dy;
      }
    const far = Math.hypot(offX, offY);
    const share = far ? Math.min(OFF_BANK, far * 0.2) / far : 0;
    return keepInBay(t, tile, [x + 0.5 + offX * share, y + 0.5 + offY * share]);
  });
  const isChanged = roundPiers(t, path, points, (x, y) => isWater(t, x, y));
  streams.set(path, { over, points, isChanged });
  return points;
}

/** The way over the water, for each path and each side of the quay in the picture. */
const known = new WeakMap<number[], { side: string; over: unknown; way: Way }>();
export function wayOf(v: View, t: Town, w: Walker): Way {
  // A grain ship lies at anchor before the pier.
  const quay = w.job === 'barge' && vesselOf(t, w) !== 'grainship' ? t.bld(w.bld) : undefined;
  const mooring = quay && mooringOf(v, t, quay);
  const side = String(mooring?.at);
  let one = known.get(w.path);
  const over = allOver(t);
  if (one?.side !== side || one.over !== over) {
    const way = quay && mooring && mooredWay(t, w.path, quay, mooring);
    one = { side, over, way: way ?? freeWay(t, w) };
    if (streams.get(w.path)?.isChanged) one.way.far = lengthsOf(one.way.points, one.way.wide);
    known.set(w.path, one);
  }
  return one.way;
}

/** Tiles before and after a corner in which a barge turns, if there is less water. */
const NARROW = [WIDE.barge, 1, 0.5];
/** Without a quay the boat keeps to the middle of its tiles, and cuts a corner only where that is water. */
function freeWay(t: Town, { path, job }: Walker): Way {
  const points = midstream(t, path);
  const wides = job === 'barge' ? NARROW : [WIDE.boat, 0.5];
  return { points, wide: widest(t, points, wides) ?? 0 };
}

/** Places beside the quay for the point after the mooring: so far along it, and so far away from it. */
const LEAVES = [
  [1.3, 0.3],
  [0.7, 0.8],
];
/** At a quay the way ends along the side of it. Undefined if the barge would touch the land there. */
function mooredWay(t: Town, path: number[], quay: Bld, mooring: { at: Point; out: Point }): Way | undefined {
  const points = [...midstream(t, path)];
  if (points.length < 4) return undefined;
  const isStart = quay.kind === 'port' ? path[0] === berthOf(t, quay)?.tile : isBeside(t, path[0], quay);
  if (!isStart) points.reverse();
  const { at: middle, out } = mooring;
  const along: Point = [Math.abs(out[1]), Math.abs(out[0])];
  // Half of the quay may lie on dry land: then the barge lies before the other half.
  const [berthX, berthY] = xyOf(t, isStart ? path[0] : path[path.length - 1]);
  const beside: Point = [along[0] ? berthX + 0.5 : middle[0], along[1] ? berthY + 0.5 : middle[1]];
  const [, second, , to] = points;
  for (const at of [middle, beside]) {
    // It comes along the quay from the side where the way leads.
    const side = Math.sign((to[0] - at[0]) * along[0] + (to[1] - at[1]) * along[1]) || 1;
    const leaves = LEAVES.map(
      ([far, off]): Point => [
        at[0] + along[0] * side * far + out[0] * off,
        at[1] + along[1] * side * far + out[1] * off,
      ],
    );
    for (const next of [...leaves, second]) {
      points.splice(0, 2, at, next);
      const wide = widest(t, points, NARROW);
      if (!wide) continue;
      if (!isStart) points.reverse();
      return { points, wide, moored: { bow: [-side * along[0], -side * along[1]], isStart } };
    }
  }
  return undefined;
}
/** The widest corners that stay over water. If it can, the hull also keeps away from the piers of a bridge. */
function widest(t: Town, points: Point[], wides: number[]) {
  const afloat = wides.filter((wide) => isAfloat(t, points, wide));
  if (afloat.length < 2 || !allOver(t).length) return afloat[0];
  return afloat.find((wide) => isClear(t, points, wide)) ?? afloat[afloat.length - 1];
}
/** Half the length and half the width of a barge at the water. */
const HULL = [1.05, 0.3] as const;
export function isClear(t: Town, points: Point[], wide: number) {
  for (let at = 0; at < points.length - 1; at += 1 / 8)
    if (hitsPier(t, ...smooth(points, at, wide), isAlongX(points, at, wide), ...HULL)) return false;
  return true;
}
/** Is every point of the curved way over water? */
function isAfloat(t: Town, points: Point[], wide: number) {
  for (let at = 0; at < points.length - 1; at += 1 / 8)
    if (!isWater(t, ...smooth(points, at, wide))) return false;
  return true;
}
function isWater(t: Town, x: number, y: number) {
  const [a, b] = [Math.floor(x), Math.floor(y)];
  return inside(t, a, b) && DEEP.includes(t.map.terrain[tileAt(t, a, b)]);
}
function isBeside(t: Town, tile: number, { kind, x, y }: Bld) {
  const [a, b] = xyOf(t, tile);
  const last = BUILDINGS[kind].size;
  return a >= x - 1 && b >= y - 1 && a <= x + last && b <= y + last;
}

/** The middle of the way around this moment. At both ends it is exactly the first or the last point. */
function smooth(points: Point[], at: number, wide: number): Point {
  const last = points.length - 1;
  const reach = Math.min(wide, at, last - at);
  const point = (n: number): Point => {
    const i = Math.min(last, Math.max(0, Math.floor(n)));
    const next = points[Math.min(last, i + 1)];
    const part = n - i;
    return [points[i][0] + (next[0] - points[i][0]) * part, points[i][1] + (next[1] - points[i][1]) * part];
  };
  if (reach <= 0) return point(at);
  const sum: Point = [0, 0];
  const parts = 8;
  for (let k = 0; k <= parts; k++) {
    const [x, y] = point(at - reach + (2 * reach * k) / parts);
    const weight = k === 0 || k === parts ? 0.5 : 1;
    sum[0] += (x * weight) / parts;
    sum[1] += (y * weight) / parts;
  }
  return sum;
}

/** A boat on a slanting way keeps to the longer side of its trip, so that the bow does not go to and fro. */
const KEEPS = 1.5;
function headingAt(v: View, points: Point[], at: number, wide: number) {
  const [dx, dy] = goesTo(points, at, wide);
  return isAlongX(points, at, wide) ? headingTo(v, dx || 1, 0) : headingTo(v, 0, dy || 1);
}
function goesTo(points: Point[], at: number, wide: number): Point {
  const last = points.length - 1;
  const [ax, ay] = smooth(points, Math.max(0, at - 0.6), wide);
  const [bx, by] = smooth(points, Math.min(last, at + 0.6), wide);
  return [bx - ax, by - ay];
}
function isAlongX(points: Point[], at: number, wide: number) {
  const [dx, dy] = goesTo(points, at, wide);
  const last = points.length - 1;
  const tripX = Math.abs(points[last][0] - points[0][0]) >= Math.abs(points[last][1] - points[0][1]);
  return Math.abs(dx) * (tripX ? KEEPS : 1 / KEEPS) >= Math.abs(dy);
}

/** So near to the quay the bow already looks along it. */
const ALONG = 0.8;
/** It leaves the quay backwards for so many tiles, and then lies across for a moment before it turns. */
const BACKWARDS = 1.3;
const ACROSS = 2.2;
/** In the last part of the time at the nets a boat turns. */
const TURNS = 0.35;

/** Where the bow looks. A boat never turns about in one moment. */
function bowOf(v: View, w: Walker, { points, moored }: Way, at: number, wide: number) {
  const forward = headingAt(v, points, at, wide);
  if (moored) {
    const bow = headingTo(v, ...moored.bow);
    const far = moored.isStart ? at : points.length - 1 - at;
    if (far < (moored.isStart ? BACKWARDS : ALONG)) return bow;
    const isAbout = (forward - bow + 4) % 4 === 2;
    return moored.isStart && isAbout && far < ACROSS ? (bow + 1) % 4 : forward;
  }
  if (w.job !== 'boat' || w.left !== 1 || w.i || w.wait <= 0) return forward;
  return (forward + (w.wait > FISHING.stay * TURNS ? 2 : 1)) % 4;
}

export function placeOfBoat(v: View, t: Town, w: Walker, part: number) {
  const way = wayOf(v, t, w);
  const last = way.points.length - 1;
  const isMoving = w.i < last && w.wait <= 0;
  const at = atPace(way, Math.min(last, w.i + (isMoving ? Math.min(1, (w.t + part) / TILE_TICKS) : 0)));
  const { wide } = way;
  const [x, y] = smooth(way.points, at, wide);
  return {
    at: project(v, t, x, y),
    depth: hullUnderDeck(v, t, x, y),
    x,
    y,
    heading: bowOf(v, w, way, at, wide),
    isLow: isUnderDeck(t, x, y),
  };
}

/** What sails there: a ship of our own, or what the partner sends. */
function vesselOf(t: Town, w: Walker) {
  const own = shipOf(t, w.trip)?.kind;
  if (own) return own === 'coaster' ? 'coaster' : 'barge';
  return (w.trip && PARTNER_DEFS[w.trip.partner].vessel) ?? 'barge';
}
/** Which picture of the boat. Fishers haul the net while they wait at the fish. */
export function boatPose(v: View, t: Town, w: Walker, heading: number, isLow = false) {
  const { clock } = v.life;
  const pose = (who: string, time: number, frames: number) =>
    `P${who}_${Math.floor(clock / time + w.id) % frames}_${heading}`;
  if (w.job === 'boat') {
    const isAtNets = w.left === 1 && !w.i && w.wait > 0;
    return isAtNets ? pose('boat_net', TIMES.boat_net, 4) : pose('boat_row', TIMES.boat_row, 4);
  }
  const full = w.units ? '_full' : '';
  const vessel = vesselOf(t, w);
  // Beyond the edge of the map she waits too, and nobody sees her there.
  const lies = w.wait > 0;
  if (vessel === 'grainship')
    return lies ? pose('grainship_anchor', TIMES.lies, 2) : pose('grainship', TIMES.grainship, 4);
  if (vessel === 'coaster')
    return lies ? pose('coaster_pier', TIMES.lies, 2) : pose(`coaster${full}`, TIMES.coaster, 4);
  // Below a bridge the men bend down.
  return pose(isLow ? `barge_low${full}` : `barge${full}`, TIMES.barge, 4);
}

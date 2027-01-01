// Boats and barges on the water. The rules let them go from tile to tile; in the picture they take the corners wide, and
// lie along the quay and not with the bow in it.

import { BUILDINGS } from '../data/buildings';
import { FISHING } from '../data/land';
import type { Vessel } from '../data/posts';
import { DEEP } from '../data/terrain';
import { PARTNER_DEFS } from '../data/trade';
import { TILE_TICKS } from '../data/year';
import { inside, neighbours, tileAt, xyOf } from '../sim/ground';
import { wayFromAnchor } from '../sim/offshore';
import { berthOf } from '../sim/shoreSide';
import type { Town } from '../sim/town';
import type { Bld, Walker } from '../sim/types';
import { shipOf } from '../sim/voyages';
import { hasRoomOn, wayFrom, wayToEdge } from '../sim/water';
import { waterKey } from '../sim/ways';
import { headingTo, type Point, project, SIDES } from './camera';
import { CARES, freeWater, type Hull, hasWall, PARTS, smooth, steer } from './pilot';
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
  /** What the pilot found: where the bow looks on each part of the way, from its first point on. */
  bows?: number[];
}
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
const known = new WeakMap<number[], { key: string; over: unknown; water: unknown; way: Way }>();
export function wayOf(v: View, t: Town, w: Walker): Way {
  const { vessel, path } = sailingOf(t, w);
  // A grain ship lies at anchor, and not at the pier.
  const at = w.job === 'barge' ? t.bld(w.bld) : undefined;
  const quay = at && (isAtQuay(t, path[0], at) || isAtQuay(t, path[path.length - 1], at)) ? at : undefined;
  const mooring = quay && mooringOf(v, t, quay);
  const key = `${vessel} ${mooring?.at} ${path.length}`;
  const over = allOver(t);
  const water = waterKey(t);
  let one = known.get(w.path);
  if (one?.key !== key || one.over !== over || one.water !== water) {
    const way = pilotOnce(t, path, vessel, at, quay && mooring) ?? plainWay(t, w, path, quay, mooring);
    if (way.bows || streams.get(path)?.isChanged) way.far = lengthsOf(way.points, way.wide);
    one = { key, over, water, way };
    known.set(w.path, one);
  }
  return one.way;
}
const isAtQuay = (t: Town, tile: number, quay: Bld) =>
  quay.kind === 'port' ? tile === berthOf(t, quay)?.tile : isBeside(t, tile, quay);

/** The same trip comes each month, and he has to find its line only once. */
const lines = new WeakMap<object, Map<string, Way | undefined>>();
function pilotOnce(...[t, path, vessel, home, mooring]: Parameters<typeof pilotedWay>) {
  const water = waterKey(t);
  const all = lines.get(water) ?? new Map<string, Way | undefined>();
  lines.set(water, all);
  const walls = t.listOf('port', ['port']).filter(hasWall).length;
  const key = [vessel, home?.id, mooring?.at, allOver(t).length, walls, path.join(' ')].join();
  if (!all.has(key)) all.set(key, pilotedWay(t, path, vessel, home, mooring));
  const way = all.get(key);
  return way && { ...way };
}
/** The line of the pilot. Undefined where not even he finds room for the whole hull. */
function pilotedWay(
  t: Town,
  path: number[],
  vessel: Vessel | 'boat',
  home: Bld | undefined,
  mooring?: { at: Point; out: Point },
): Way | undefined {
  if (path.length < 2) return lyingOnly(t, path, vessel, mooring);
  // He thinks from the quay outwards. A ship at anchor has the end that is nearest to her port.
  const isStart = !home || stepsTo(t, path[0], home) <= stepsTo(t, path[path.length - 1], home);
  const outward = isStart ? path : [...path].reverse();
  const hull = HULLS_AT_WATER[vessel];
  const berths = mooring ? crookedBerths(mooring) : [undefined];
  for (const care of CARES)
    for (const at of berths) {
      const tiles = at ? fromBerth(t, outward, at) : outward;
      const course =
        tiles && steer(t, midstream(t, tiles), hull, care, at && { at, alongX: !mooring!.out[0] });
      // Stuck far from the quay: another berth does not help, only a closer look.
      if (typeof course === 'number' && course > NEAR_BERTH) break;
      if (!course || typeof course === 'number') continue;
      const { points, wide, fore, leave } = course;
      if (isStart) return { points, wide, bows: home ? leave : fore };
      // Each bow is that of the part that follows it, so the other way round it belongs to the part before.
      const back = [...fore.slice(0, -1).reverse(), fore[0]].map((bow) => (bow + 2) % 4);
      return { points: [...points].reverse(), wide, bows: back };
    }
  return undefined;
}
/** The rules let her start on any side of the quay. Where the picture shows her on another one she takes the way from there. */
function fromBerth(t: Town, outward: number[], [x, y]: Point): number[] | undefined {
  const [a, b] = [Math.floor(x), Math.floor(y)];
  if (!inside(t, a, b)) return undefined;
  const berth = tileAt(t, a, b);
  const at = outward.slice(0, NEAR_BERTH).indexOf(berth);
  if (at >= 0) return at < outward.length - 1 ? outward.slice(at) : undefined;
  if (neighbours(t, outward[0]).includes(berth)) return [berth, ...outward];
  const way = wayFrom(t, [berth]);
  return way && way.length > 1 ? way : undefined;
}
const NEAR_BERTH = 4;
/** The quay stands at the edge of the map: she is there, and then she is gone. */
function lyingOnly(
  t: Town,
  [tile]: number[],
  vessel: Vessel | 'boat',
  mooring?: { at: Point; out: Point },
): Way | undefined {
  const isFree = freeWater(t, HULLS_AT_WATER[vessel]);
  const [x, y] = xyOf(t, tile);
  const spots: [Point, boolean][] = mooring ? crookedBerths(mooring).map((at) => [at, !mooring.out[0]]) : [];
  for (const [at, alongX] of [
    ...spots,
    [[x + 0.5, y + 0.5], true],
    [[x + 0.5, y + 0.5], false],
  ] as typeof spots)
    if (isFree(...at, alongX)) return { points: [at], wide: 0, bows: [alongX ? 3 : 0] };
  return undefined;
}
const stepsTo = (t: Town, tile: number, { x, y }: Bld) => {
  const [a, b] = xyOf(t, tile);
  return Math.abs(a - x - 1) + Math.abs(b - y - 1);
};
/** Half of the quay may lie on dry land: then the barge lies before the other half. */
function berthsAt(t: Town, { at, out }: { at: Point; out: Point }, tile: number): Point[] {
  const [x, y] = xyOf(t, tile);
  return [at, out[0] ? [at[0], y + 0.5] : [x + 0.5, at[1]]];
}
/** On a crooked bank she lies a little along the quay, or a little before it. The nearest place first. */
const SHIFTS = [0, 0.35, 0.7, 1.1]
  .flatMap((off) => [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2].map((along) => ({ along, off })))
  .sort((a, b) => Math.abs(a.along) + 2 * a.off - Math.abs(b.along) - 2 * b.off);
const crookedBerths = ({ at, out }: { at: Point; out: Point }): Point[] =>
  SHIFTS.map(({ along, off }) => [
    at[0] + Math.abs(out[1]) * along + out[0] * off,
    at[1] + Math.abs(out[0]) * along + out[1] * off,
  ]);

/** Tiles before and after a corner in which a barge turns, if there is less water. */
const NARROW = [WIDE.barge, 1, 0.5];
/** Where a hull has no room at all, as on a brook that an old quay stands at, only her middle keeps over the water. */
function plainWay(
  t: Town,
  { job }: Walker,
  path: number[],
  quay?: Bld,
  mooring?: { at: Point; out: Point },
): Way {
  const moored = quay && mooring && mooredWay(t, path, quay, mooring);
  if (moored) return moored;
  const points = midstream(t, path);
  return { points, wide: widest(t, points, job === 'barge' ? NARROW : [WIDE.boat, 0.5]) ?? 0 };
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
  const isStart = isAtQuay(t, path[0], quay);
  if (!isStart) points.reverse();
  const { out } = mooring;
  const along: Point = [Math.abs(out[1]), Math.abs(out[0])];
  const [, second, , to] = points;
  for (const at of berthsAt(t, mooring, isStart ? path[0] : path[path.length - 1])) {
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
/** A hull overhangs the water a little at both ends, so these are shorter than the pictures. */
export const HULLS_AT_WATER = {
  boat: [0.45, 0.2],
  barge: [0.95, 0.28],
  coaster: [1.25, 0.35],
  grainship: [1.8, 0.5],
} as const satisfies Record<string, Hull>;
export function isClear(t: Town, points: Point[], wide: number) {
  for (let at = 0; at < points.length - 1; at += 1 / 8)
    if (hitsPier(t, ...smooth(points, at, wide), isAlongX(points, at, wide), ...HULLS_AT_WATER.barge))
      return false;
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
function bowOf(v: View, w: Walker, { points, moored, bows }: Way, at: number, wide: number) {
  const forward = bows
    ? (bows[Math.min(bows.length - 1, Math.floor(at * PARTS + 1e-6))] + v.turn) % 4
    : headingAt(v, points, at, wide);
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
  // The picture may take another way than the rules. Then an equal part of it is another place.
  const steps = w.path.length - 1;
  const isMoving = w.i < steps && w.wait <= 0;
  const gone = Math.min(steps, w.i + (isMoving ? Math.min(1, (w.t + part) / TILE_TICKS) : 0));
  const at = atPace(way, steps ? (gone * last) / steps : 0);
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

/** What sails there, a ship of our own or what the partner sends, and on which tiles one sees her. */
function sailingOf(t: Town, w: Walker): { vessel: Vessel | 'boat'; path: number[] } {
  if (w.job === 'boat') return { vessel: 'boat', path: w.path };
  const own = shipOf(t, w.trip)?.kind;
  const vessel = own
    ? own === 'coaster'
      ? 'coaster'
      : 'barge'
    : ((w.trip && PARTNER_DEFS[w.trip.partner].vessel) ?? 'barge');
  if (vessel === 'barge') return { vessel, path: w.path };
  const path = roomyPath(t, w, vessel);
  // An older town may have its port at a river. Her ships wait at the sea then, and barges bring the goods up.
  return path ? { vessel, path } : { vessel: 'barge', path: w.path };
}
const roomy = new WeakMap<number[], { water: object; path: number[] | undefined }>();
/** The tiles on which a large ship has room for her whole way: her own, or beside an older port those that a new one would give her. */
function roomyPath(t: Town, { path, bld }: Walker, vessel: 'coaster' | 'grainship') {
  const water = waterKey(t);
  let known = roomy.get(path);
  if (known?.water !== water) {
    const quay = t.bld(bld);
    known = { water, path: quay && hasRoomOn(t, path, vessel, quay) ? path : undefined };
    if (quay && !known.path) {
      const way = (vessel === 'grainship' ? wayFromAnchor(t, quay) : wayToEdge(t, quay, vessel)) ?? undefined;
      const isOut = stepsTo(t, path[0], quay) <= stepsTo(t, path[path.length - 1], quay);
      known.path = way && !isOut ? [...way].reverse() : way;
    }
    roomy.set(path, known);
  }
  return known.path;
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
  const { vessel } = sailingOf(t, w);
  // Beyond the edge of the map she waits too, and nobody sees her there.
  const lies = w.wait > 0;
  if (vessel === 'grainship')
    return lies ? pose('grainship_anchor', TIMES.lies, 2) : pose('grainship', TIMES.grainship, 4);
  if (vessel === 'coaster')
    return lies ? pose('coaster_pier', TIMES.lies, 2) : pose(`coaster${full}`, TIMES.coaster, 4);
  // Below a bridge the men bend down.
  return pose(isLow ? `barge_low${full}` : `barge${full}`, TIMES.barge, 4);
}

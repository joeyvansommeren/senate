// Where guests stand: at a well, a shrine or the baths, and at the feast of the temple. The rules bring them all to the
// nearest street tile and let them wait there; the picture gives each one a place of his own.

import { BUILDINGS } from '../data/buildings';
import { sidesOf } from '../data/footprint';
import { FOUNTAINS, isFountain } from '../data/fountains';
import { GOD_HOUSES } from '../data/gods';
import { ERRAND_STAY } from '../data/rules';
import { TILE_TICKS } from '../data/year';
import { doorsOf, neighbours, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Bld, Kind, Walker } from '../sim/types';
import type { Point } from './camera';
import { shapeOf } from './height';
import type { View } from './view';

export const isGuest = (w: Walker) => w.stays !== undefined;
/** The temples that somebody walks to on a feast day, the circus, the altar of peace, the sundial, the tomb and the wall of fountains. */
export const templesOf = (t: Town) =>
  t.listOf('temples of all gods', [
    'temple',
    ...GOD_HOUSES,
    'circus',
    'greatCircus',
    'peaceAltar',
    'greatSundial',
    'roundTomb',
    'fountainWall',
    'library',
    'forum',
    'amphitheatre',
    'colosseum',
  ]);
/** Whose guest he is. A guest from an older save does not know it any more at the temple and on the way home, but he turned round
 * on its street. */
export function templeOfGuest(t: Town, w: Walker): Bld | undefined {
  const goal = w.place ?? w.feastAt;
  if (goal !== undefined) return t.bld(goal);
  const all = templesOf(t);
  const here = all.filter((b) => doorsOf(t, b).includes(w.path[0]));
  // His street may be another one by now. Then he comes from the oldest temple, as in a town that has only one.
  return here.length ? here[w.id % here.length] : all[0];
}
/** He has arrived and does not go home yet. */
export const isAtFeast = (w: Walker) => isGuest(w) && !!w.left && !w.i && w.wait > 0;

/** So far along the street the guests stand apart, in tiles. */
const APART = 3;
const seldom = (n: number, of: number) => ((n * 7919) % 1009) % of;

interface GuestPlace {
  /** Tiles from the middle of the tile where he arrived. */
  off: Point;
  /** Which way he looks: along the way that he walks, or to the temple. */
  looks: Point;
  /** Tiles that he has walked, 0 = he stands. */
  way: number;
}
/** All guests of one street arrive on the same tile. In the picture each one goes on to a place of his own beside the
 * temple, and comes back before he goes home. */
export function placeAtFeast(t: Town, w: Walker): GuestPlace | undefined {
  if (!isAtFeast(w)) return undefined;
  const temple = templeOfGuest(t, w);
  if (!temple) return undefined;
  const [x, y] = xyOf(t, w.path[0]);
  const places = doorsOf(t, temple)
    .map((door) => xyOf(t, door))
    .filter(([a, b]) => (a === x || b === y) && Math.abs(a - x) + Math.abs(b - y) <= APART);
  if (!places.length) return undefined;
  const [a, b] = places[seldom(w.id, places.length)];
  // Not in rows: each one a little to the side.
  const goal: Point = [a - x + (seldom(w.id + 3, 9) - 4) * 0.09, b - y + (seldom(w.id + 11, 9) - 4) * 0.09];
  const far = Math.hypot(...goal);
  const time = Math.max(1, far * TILE_TICKS);
  const [since, left] = [(w.stays ?? 0) - w.wait, w.wait];
  const part = Math.min(1, since / time, left / time);
  const off: Point = [goal[0] * part, goal[1] * part];
  if (part < 1) {
    const goesOn = since < left;
    return { off, looks: goesOn ? goal : [-goal[0], -goal[1]], way: Math.max(0.01, far * part) };
  }
  const [wide, deep] = sidesOf(temple);
  // The nearest wall, not the middle: so he looks straight at it.
  const wall = (n: number, from: number, long: number) => Math.min(from + long, Math.max(from, n)) - n;
  return { off, looks: [wall(a + 0.5, temple.x, wide), wall(b + 0.5, temple.y, deep)], way: 0 };
}

// ---------- wells, fountains, shrines and baths ----------
/** Which of the places there each guest has: see ROUND and BEFORE. */
export type Guests = Map<number, { tile: number; spot: number }>;
export const newGuests = (): Guests => new Map();

const PLACES: Kind[] = ['well', ...FOUNTAINS, 'shrine', 'temple', ...GOD_HOUSES, 'baths'];
/** The place that he comes from. The rules forget it when he turns back, so it follows from the street tile where he turned.
 * If two places of his home share that tile, his number decides: so he never changes his mind, also not in a town that
 * was saved and opened. */
export function errandOf(t: Town, w: Walker): Bld | undefined {
  const ids = new Set(neighbours(t, w.path[0]).map((tile) => t.buildingAt[tile]));
  const here = [...ids].flatMap((id) => {
    const b = t.bld(id);
    return b && PLACES.includes(b.kind) ? [b] : [];
  });
  const at = Object.values(t.bld(w.bld)?.at ?? {});
  const own = here.filter((b) => at.includes(b.id));
  const places = (own.length ? own : here).sort((a, b) => a.id - b.id);
  return places[w.id % places.length];
}

/** Ticks after which his jar is full. */
const FILLS = 0.6 * ERRAND_STAY;
/** Only who comes from a well or a fountain carries a jar. */
export function isAtWater(t: Town, w: Walker) {
  if (!w.left || isGuest(w) || (!w.i && w.wait > ERRAND_STAY - FILLS)) return false;
  return fetchesWater(t, w);
}
export function fetchesWater(t: Town, w: Walker) {
  if (w.show !== undefined) return false;
  const kind = errandOf(t, w)?.kind;
  return kind === 'well' || isFountain(kind);
}

/** Five places round a small thing, and five before a large one: tiles beside the way in, and towards it. The first
 * number is 0 in the middle of the street tile. */
const ROUND: Point[] = [
  [0.2, 0.5],
  [-0.42, 0.72],
  [0.42, 0.78],
  [-0.18, 0.46],
  [0.03, 0.34],
];
const BEFORE: Point[] = [
  [0.22, 0.42],
  [-0.3, 0.44],
  [-0.04, 0.34],
  [0.44, 0.36],
  [-0.46, 0.3],
];
/** A place that stands higher or lower than the street has a wall there: they stay on the street and reach over. */
const AT_WALL = 0.3;
/** Levels that one can step up without a thought. */
const LOW_STEP = 0.2;
/** So far from the middle of the street people walk: see people.ts. */
const ON_THE_STREET = 0.24;

/** Somebody who fetches water, prays or waits at the baths goes on from the street to a place of his own. */
export function placeAtErrand(v: View, t: Town, w: Walker): GuestPlace | undefined {
  if (w.job !== 'resident' || !w.left || isGuest(w) || w.show !== undefined) return undefined;
  if (w.i || w.wait <= 0) {
    v.guests.delete(w.id);
    return undefined;
  }
  const place = errandOf(t, w);
  if (!place) return undefined;
  const { size } = BUILDINGS[place.kind];
  const [x, y] = xyOf(t, w.path[0]);
  // From the street to the place, straight on.
  const dx = x < place.x ? 1 : x >= place.x + size ? -1 : 0;
  const dy = dx ? 0 : y < place.y ? 1 : -1;
  const [aside, ahead] = (size > 1 ? BEFORE : ROUND)[spotOf(v, w)];
  // He stands at the side of the street on which he came: people keep right.
  const [backX, backY] = w.path.length > 1 ? xyOf(t, w.path[1]) : [x, y];
  // The street may be a ramp, with another height than its tile has in the rules.
  const { level, middle, size: wide } = shapeOf(t);
  const isWall = Math.abs(level[place.y * wide + place.x] - middle[w.path[0]]) > LOW_STEP;
  const near = isWall ? Math.min(ahead, AT_WALL) : ahead;
  const goal: Point = [
    dx * near - dy * aside + (y - backY) * ON_THE_STREET,
    dy * near + dx * aside - (x - backX) * ON_THE_STREET,
  ];
  const since = ERRAND_STAY - w.wait;
  const isComing = since < w.wait;
  const far = Math.hypot(...goal);
  const part = Math.min(1, Math.min(since, w.wait) / Math.max(1, far * TILE_TICKS));
  const off: Point = [goal[0] * part, goal[1] * part];
  // He looks at the thing itself, not at the way that he goes on.
  if (part >= 1)
    return { off, looks: Math.abs(aside) > 0.4 && size === 1 ? [dy * aside, -dx * aside] : [dx, dy], way: 0 };
  return { off, looks: isComing ? goal : [-goal[0], -goal[1]], way: Math.max(0.01, far * part) };
}
/** The first place that is free. */
function spotOf(v: View, w: Walker) {
  const spots = v.guests;
  const tile = w.path[0];
  const mine = spots.get(w.id);
  if (mine?.tile === tile) return mine.spot;
  const taken = new Set(
    [...spots].flatMap(([id, one]) => (id !== w.id && one.tile === tile ? [one.spot] : [])),
  );
  let spot = w.id % ROUND.length;
  for (let i = 0; i < ROUND.length && taken.has(spot); i++) spot = (spot + 1) % ROUND.length;
  spots.set(w.id, { tile, spot });
  return spot;
}

// The ships of the town that lie at home: beside their quay, and before the yard while the mast goes up. Only a picture: the rules know
// which quay is theirs, and not which stone they are tied to.

import { BUILDINGS } from '../data/buildings';
import { type HullKind, MOST_OWN, type WarHull } from '../data/hulls';
import { DEEP } from '../data/terrain';
import { inside, tileAt } from '../sim/ground';
import { isOnStocks, ownShips } from '../sim/ships';
import { onMapOf, shoreSide } from '../sim/shoreSide';
import { stepsOf } from '../sim/slip';
import type { Town } from '../sim/town';
import type { Bld, Ship } from '../sim/types';
import { isAway } from '../sim/voyages';
import { warShips } from '../sim/war/fleet';
import { hasRoomOn, wayUnderSail } from '../sim/water';
import { groundAt, headingTo, type Point, SIDES } from './camera';
import { isNear, place } from './life';
import { secondBerths } from './port';
import type { View } from './view';
import { liesBefore } from './war/pictures';
import points from './warPoints.json';

/** Milliseconds of one picture of a ship that lies still. */
const LIES = 900;
/** Her picture at rest, and how many of them there are. */
const AT_REST: Record<Exclude<HullKind, WarHull>, [name: string, pictures: number]> = {
  boat: ['boat_row', 1],
  barge: ['barge', 1],
  coaster: ['coaster_pier', 2],
};
/** Along the bank from the middle of the quay to the middle of a ship, and tiles from its edge to hers. The third and the fourth lie behind
 * the first two: nobody lies so far away that one asks whose ship that is. */
const BERTHS: Point[] = [
  [-2.6, 0.62],
  [2.6, 0.62],
  [-2.6, 1.5],
  [2.6, 1.5],
];
/** So far before the middle of her shed: the first of these with water under all of her. The beach reaches a little way out. */
const GUARD_LIES = [-3.7, -4.3, -4.9];
/** Half of the longest of them. */
const HALF = 1.2;

/** Is this open water? Beyond the edge of the map it is not. */
export const isWater = (t: Town, x: number, y: number) =>
  inside(t, Math.floor(x), Math.floor(y)) &&
  DEEP.includes(t.map.terrain[tileAt(t, Math.floor(x), Math.floor(y))]);

/** Free places along the bank beside a quay, the nearest first. */
function berthsAt(t: Town, b: Bld, front: number): { at: Point; bow: Point }[] {
  const half = BUILDINGS[b.kind].size / 2;
  const [ox, oy] = SIDES[front];
  const along: Point = [Math.abs(oy), Math.abs(ox)];
  return BERTHS.flatMap(([far, off]) => {
    const at: Point = [
      b.x + half + ox * (half + off) + along[0] * far,
      b.y + half + oy * (half + off) + along[1] * far,
    ];
    const isFree = [-HALF, 0, HALF].every((end) =>
      isWater(t, at[0] + along[0] * end, at[1] + along[1] * end),
    );
    return isFree ? [{ at, bow: along }] : [];
  });
}

function freeBerths(v: View, t: Town, home: Bld) {
  if (home.kind !== 'port') return berthsAt(t, home, v.fronts.get(home.id) ?? 0);
  const side = shoreSide(t, home);
  if (side === undefined) return [];
  return secondBerths(t, home).map((at) => ({ at, bow: SIDES[side].map((n) => -n) as Point }));
}
/** Has this ship a place where one can see her at home? The panel says so if not. */
export function isSeenAtHome(v: View, t: Town, ship: Ship): boolean {
  const home = t.bld(ship.home);
  const i = atHome(t).findIndex(({ id }) => id === ship.id);
  return i < 0 || (!!home && !!freeBerths(v, t, home)[i]);
}
const atHome = (t: Town) => ownShips(t).filter((ship) => !isAway(t, ship) && !isOnStocks(t, ship));

export function drawMoorings(v: View, t: Town) {
  const beat = Math.floor(v.life.clock / LIES);
  for (const [i, ship] of atHome(t).slice(0, MOST_OWN).entries()) {
    const home = t.bld(ship.home);
    // On a narrow river there may be no room to show her.
    const berth = home && freeBerths(v, t, home)[i];
    if (!berth || !isNear(v, t, ...berth.at, 2)) continue;
    // On a river her cargo goes on by barge.
    const way = ship.kind === 'coaster' && wayUnderSail(t, home, 'coaster');
    const [name, pictures] = AT_REST[way && !hasRoomOn(t, way, 'coaster', home) ? 'barge' : ship.kind];
    const [x, y] = berth.at;
    place(v, t, `ship ${ship.id}`, `P${name}_${(beat + ship.id) % pictures}_${headingTo(v, ...berth.bow)}`, {
      x,
      y,
      up: groundAt(t, x, y),
    });
  }
  // A guard boat on duty lies on the water before her bay, and so does a beaten one.
  for (const shed of t.listOf('ship sheds', ['shipshed'])) {
    const side = shoreSide(t, shed);
    if (side === undefined || shed.site) continue;
    for (const [i, ship] of warShips(t)
      .filter(({ home }) => home === shed.id)
      .entries()) {
      if (!liesBefore(t, ship)) continue;
      const across = points.shipshed.bays[i]?.x ?? 0;
      const isFree = (off: number) =>
        [-HALF, 0, HALF].every((end) => isWater(t, ...onMapOf(shed, side, [across, off + end])));
      const [x, y] = onMapOf(shed, side, [across, GUARD_LIES.find(isFree) ?? GUARD_LIES[0]]);
      if (isNear(v, t, x, y, 2))
        place(
          v,
          t,
          `guard ${ship.id}`,
          `Pguardboat_${ship.hit ? 'hurt' : 'rest'}_${(beat + ship.id) % 2}_${headingTo(v, ...SIDES[side])}`,
          { x, y, up: groundAt(t, x, y) },
        );
    }
  }
  for (const b of t.listOf('slip', ['slip'])) {
    if (!b.hull || stepsOf(b)[b.work!.done]?.id !== 'mast') continue;
    const side = shoreSide(t, b);
    if (side === undefined) continue;
    const [x, y] = onMapOf(b, side, [0.77, -3.4]);
    const [dx, dy] = SIDES[side];
    if (isNear(v, t, x, y, 2))
      place(v, t, `rig ${b.id}`, `Pcoaster_rig_0_${headingTo(v, dx, dy)}`, { x, y, up: groundAt(t, x, y) });
  }
}

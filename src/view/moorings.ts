// The ships of the town that lie at home: beside their quay, and before the yard while the mast goes up. Only a picture: the rules know
// which quay is theirs, and not which stone they are tied to.

import { BUILDINGS } from '../data/buildings';
import { type HullKind, MOST_OWN } from '../data/hulls';
import { DEEP } from '../data/terrain';
import { inside, tileAt } from '../sim/ground';
import { isOnStocks, ownShips } from '../sim/ships';
import { onMapOf, shoreSide } from '../sim/shoreSide';
import { stepsOf } from '../sim/slip';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { isAway } from '../sim/voyages';
import { groundAt, headingTo, type Point, SIDES } from './camera';
import { isNear, place } from './life';
import { secondBerth } from './port';
import type { View } from './view';

/** Milliseconds of one picture of a ship that lies still. */
const LIES = 900;
/** Her picture at rest, and how many of them there are. */
const AT_REST: Record<HullKind, [name: string, pictures: number]> = {
  boat: ['boat_row', 1],
  barge: ['barge', 1],
  coaster: ['coaster_pier', 2],
};
/** Tiles from the edge of the quay to the middle of a ship, and along the bank from the middle of the quay. */
const OFF = 0.62;
const ALONG = [-2.6, 2.6, -4.9, 4.9];
/** Half of the longest of them. */
const HALF = 1.2;

const isWater = (t: Town, x: number, y: number) =>
  inside(t, Math.floor(x), Math.floor(y)) &&
  DEEP.includes(t.map.terrain[tileAt(t, Math.floor(x), Math.floor(y))]);

/** Free places along the bank beside a quay, the nearest first. */
function berthsAt(t: Town, b: Bld, front: number): { at: Point; bow: Point }[] {
  const half = BUILDINGS[b.kind].size / 2;
  const [ox, oy] = SIDES[front];
  const along: Point = [Math.abs(oy), Math.abs(ox)];
  return ALONG.flatMap((far) => {
    const at: Point = [
      b.x + half + ox * (half + OFF) + along[0] * far,
      b.y + half + oy * (half + OFF) + along[1] * far,
    ];
    const isFree = [-HALF, 0, HALF].every((end) =>
      isWater(t, at[0] + along[0] * end, at[1] + along[1] * end),
    );
    return isFree ? [{ at, bow: along }] : [];
  });
}

function freeBerths(v: View, t: Town, home: Bld) {
  if (home.kind !== 'port') return berthsAt(t, home, v.fronts.get(home.id) ?? 0);
  const at = secondBerth(t, home);
  const side = shoreSide(t, home);
  if (!at || side === undefined) return [];
  return [{ at, bow: SIDES[side].map((n) => -n) as Point }];
}

export function drawMoorings(v: View, t: Town) {
  const beat = Math.floor(v.life.clock / LIES);
  const lies = ownShips(t).filter((ship) => !isAway(t, ship) && !isOnStocks(t, ship));
  for (const [i, ship] of lies.slice(0, MOST_OWN).entries()) {
    const home = t.bld(ship.home);
    // On a narrow river there may be no room to show her.
    const berth = home && freeBerths(v, t, home)[i];
    if (!berth || !isNear(v, t, ...berth.at, 2)) continue;
    const [name, pictures] = AT_REST[ship.kind];
    const [x, y] = berth.at;
    place(v, t, `ship ${ship.id}`, `P${name}_${(beat + ship.id) % pictures}_${headingTo(v, ...berth.bow)}`, {
      x,
      y,
      up: groundAt(t, x, y),
    });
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

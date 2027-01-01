// The people of the rich houses in the street: clients and the doorkeeper at the door, and one of the house on a walk to a place that
// the house likes. Only a picture. Who is not on the sheets yet does not show, so the houses do not wait for their people.
import { GOD_HOUSES } from '../data/gods';
import { TICK_MS, TILE_TICKS } from '../data/year';
import { elitesOf, liveLevel } from '../sim/elite';
import { doorsOf, pathBetween, stepsAround, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { hasArt } from './art';
import { groundAt, headingTo } from './camera';
import { HEIGHT_UNIT } from './effects';
import { upOnWay } from './height';
import { chance, isNear, place } from './life';
import { isBehindRoof, peopleAtDoor, strollerOf } from './richDoor';
import type { View } from './view';

/** Milliseconds of one of the four pictures of somebody who stands, and of one tile of a walk. */
const STANDS = 1400;
const TILE = TILE_TICKS * TICK_MS;
const PICTURES = 8;
/** They keep to the right, as all others in the street. */
const LANE = 0.24;
/** So far they walk, and so long they stay at home in between. */
const WALK = { steps: 16, atHome: 14000 };
const LIKED: Bld['kind'][] = [
  'shrine',
  'temple',
  ...GOD_HOUSES,
  'baths',
  'largeBaths',
  'theatre',
  'fountain',
];

/** The walks stay the same until the layout changes. */
export interface Strolls {
  revision: number;
  ways: Map<number, number[][]>;
}
export const newStrolls = (): Strolls => ({ revision: -1, ways: new Map() });
function waysOf(v: View, t: Town, b: Bld) {
  const { strolls } = v.townLife;
  if (strolls.revision !== t.revision) v.townLife.strolls = { revision: t.revision, ways: new Map() };
  const { ways } = v.townLife.strolls;
  let own = ways.get(b.id);
  if (!own) {
    const near = stepsAround(t, doorsOf(t, b), WALK.steps);
    own = t
      .listOf('liked by the rich', LIKED)
      .filter((o) => !o.site && doorsOf(t, o).some((door) => near.has(door)))
      .flatMap((o) => {
        const way = pathBetween(t, doorsOf(t, b), doorsOf(t, o));
        return way && way.length > 2 ? [way] : [];
      });
    ways.set(b.id, own);
  }
  return own;
}

export function drawRichPeople(v: View, t: Town) {
  for (const b of elitesOf(t)) {
    if (!liveLevel(b) || b.site || b.change) continue;
    if (isNear(v, t, b.x + 2, b.y + 2, 4)) drawDoor(v, t, b);
    drawStroll(v, t, b);
  }
}

function drawDoor(v: View, t: Town, b: Bld) {
  const { clock } = v.life;
  const ground = groundAt(t, b.x, b.y);
  const { depth } = v.buildings.get(b.id) ?? {};
  const front = v.fronts.get(b.id) ?? 0;
  for (const [i, one] of peopleAtDoor(t, b, front).entries()) {
    const { who, x, y, dx, dy, guest } = one;
    if (guest !== undefined && isBehindRoof(liveLevel(b), (front + v.turn) % 4, guest)) continue;
    const beat = Math.floor(clock / STANDS + chance(b.id, i) * 4) % 4;
    const pose = `P${who}_${beat}_${headingTo(v, dx, dy)}`;
    if (!hasArt(pose)) continue;
    const up = one.up * HEIGHT_UNIT;
    // Who stands on a terrace is a part of the house, and not behind it.
    const spot = up
      ? { x, y, up: ground + up, depth: depth && depth + 0.1 }
      : { x, y, up: groundAt(t, x, y) };
    place(v, t, `rich ${b.id} ${who} ${i}`, pose, spot);
  }
}

/** The walk that is on now. One comes after the other, and the same ones when the map comes back: all follows from the clock. */
function strollNow(v: View, t: Town, b: Bld) {
  const ways = waysOf(v, t, b);
  if (!ways.length) return;
  const longest = Math.max(...ways.map((way) => way.length));
  const round = 2 * longest * TILE + WALK.atHome;
  const at = v.life.clock + chance(b.id, 7) * round;
  const turn = Math.floor(at / round);
  const way = ways[turn % ways.length];
  const gone = (at % round) / TILE;
  return gone < 2 * (way.length - 1) ? { who: strollerOf(b, turn), turn, way, gone } : undefined;
}
export const isLitterOut = (v: View, t: Town, b: Bld) => strollNow(v, t, b)?.who === 'litter';

function drawStroll(v: View, t: Town, b: Bld) {
  const stroll = strollNow(v, t, b);
  if (!stroll) return;
  const { who, turn, way, gone } = stroll;
  const last = way.length - 1;
  const isBack = gone > last;
  const far = isBack ? 2 * last - gone : gone;
  const tile = Math.min(last - 1, Math.floor(far));
  const [fromX, fromY] = xyOf(t, way[tile]);
  const [toX, toY] = xyOf(t, way[tile + 1]);
  const sign = isBack ? -1 : 1;
  const [dx, dy] = [(toX - fromX) * sign, (toY - fromY) * sign];
  const x = fromX + 0.5 + (toX - fromX) * (far - tile) - dy * LANE;
  const y = fromY + 0.5 + (toY - fromY) * (far - tile) + dx * LANE;
  const pose = `P${who}_${Math.floor(gone * PICTURES) % PICTURES}_${headingTo(v, dx, dy)}`;
  if (hasArt(pose) && isNear(v, t, x, y, 1))
    place(v, t, `rich walk ${b.id} ${turn}`, pose, { x, y, up: upOnWay(t, way, far) });
}

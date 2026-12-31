// The clerk and his boy on their way through the streets: from a staffed clerks' house to a home nearby, where he counts the tiles of
// the roof and writes them down, and back again. Only a picture: nobody pays more or less for it. One pair for each house, so there
// are never more than the few that the books need.
import { BUILDINGS } from '../data/buildings';
import { TICK_MS, TILE_TICKS } from '../data/year';
import { doorsOf, pathBetween, stepsAround, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { hasArt } from './art';
import { headingTo } from './camera';
import { upOnWay } from './height';
import { chance, isNear, place } from './life';
import type { View } from './view';

const TILE = TILE_TICKS * TICK_MS;
const PICTURES = 8;
/** He keeps to the right, as all others in the street. */
const LANE = 0.24;
/** So far he goes, to so many homes in turn, and so long he counts and rests, in milliseconds. */
const ROUND = { steps: 14, homes: 5, counts: 7200, atDesk: 16000 };
/** Points at the roof, counts, writes, looks again: milliseconds of each. */
const STANDS = 900;

interface Visit {
  way: number[];
  home: Bld;
}
/** The visits stay the same until the layout changes. */
export interface ClerkRounds {
  revision: number;
  visits: Map<number, Visit[]>;
}
export const newClerkRounds = (): ClerkRounds => ({ revision: -1, visits: new Map() });

function visitsOf(v: View, t: Town, b: Bld): Visit[] {
  if (v.townLife.clerks.revision !== t.revision)
    v.townLife.clerks = { revision: t.revision, visits: new Map() };
  const { visits } = v.townLife.clerks;
  let own = visits.get(b.id);
  if (!own) {
    const near = stepsAround(t, doorsOf(t, b), ROUND.steps);
    own = t
      .listOf('plot', ['plot'])
      .filter((home) => home.live && !home.site && doorsOf(t, home).some((door) => near.has(door)))
      .sort((one, other) => chance(one.id, b.id) - chance(other.id, b.id))
      .slice(0, ROUND.homes)
      .flatMap((home) => {
        const way = pathBetween(t, doorsOf(t, b), doorsOf(t, home));
        return way && way.length > 2 ? [{ way, home }] : [];
      });
    visits.set(b.id, own);
  }
  return own;
}

export function drawClerks(v: View, t: Town) {
  for (const b of t.listOf('clerks', ['clerks'])) if (b.staffed && !b.site && !b.paused) drawRound(v, t, b);
}

function drawRound(v: View, t: Town, b: Bld) {
  const visits = visitsOf(v, t, b);
  if (!visits.length) return;
  // All follows from the clock, so he is in the same place when the map comes back.
  const longest = Math.max(...visits.map(({ way }) => way.length));
  const round = 2 * longest * TILE + ROUND.counts + ROUND.atDesk;
  const time = v.life.clock + chance(b.id, 11) * round;
  const turn = Math.floor(time / round);
  const { way, home } = visits[turn % visits.length];
  const last = way.length - 1;
  const passed = time % round;
  const arrives = last * TILE;
  const key = `clerk ${b.id} ${turn}`;
  const isThere = passed >= arrives && passed < arrives + ROUND.counts;
  const gone = passed < arrives ? passed / TILE : last + Math.max(0, passed - arrives - ROUND.counts) / TILE;
  if (gone >= 2 * last) return;
  const isBack = gone > last;
  const far = isBack ? 2 * last - gone : gone;
  const tile = Math.min(last - 1, Math.floor(far));
  const [fromX, fromY] = xyOf(t, way[tile]);
  const [toX, toY] = xyOf(t, way[tile + 1]);
  const sign = isBack ? -1 : 1;
  const [dx, dy] = [(toX - fromX) * sign, (toY - fromY) * sign];
  const x = fromX + 0.5 + (toX - fromX) * (far - tile) - dy * LANE;
  const y = fromY + 0.5 + (toY - fromY) * (far - tile) + dx * LANE;
  if (!isNear(v, t, x, y, 1)) return;
  // At the door he looks up at the roof, straight across his street.
  const half = BUILDINGS.plot.size / 2;
  const [homeX, homeY] = [home.x + half - x, home.y + half - y];
  const looks = Math.abs(homeX) > Math.abs(homeY) ? [Math.sign(homeX), 0] : [0, Math.sign(homeY)];
  const pose = isThere
    ? `Pclerk_stand_${Math.floor((passed - arrives) / STANDS) % 4}_${headingTo(v, looks[0], looks[1])}`
    : `Pclerk_${Math.floor(gone * PICTURES) % PICTURES}_${headingTo(v, dx, dy)}`;
  if (hasArt(pose)) place(v, t, key, pose, { x, y, up: upOnWay(t, way, far) });
}

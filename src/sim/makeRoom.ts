// A street with a house on each tile has no room for a well, a shrine or a shop, and a side street changes nothing about that. Then the
// sign writer names the house that makes room. He never asks for a thing that fits nowhere.
import { BUILDINGS } from '../data/buildings';
import { MAKE_ROOM } from '../data/text/rankActs';
import { cartReaches } from './cartReach';
import { doorsAt, doorsOf, stepsAround, tileAt, tilesOf, xyOf } from './ground';
import { homesOn, planRounds } from './rounds';
import type { Town } from './town';
import type { Bld, GuideStep, Kind } from './types';

/** So many tiles from the home that asks. */
const NEAR = 12;
/** Would this building in the place of a house serve that home? */
function servesFrom(t: Town, kind: Kind, home: Bld) {
  const { reach, rounds, size } = BUILDINGS[kind];
  const ways = reach ? stepsAround(t, doorsOf(t, home), reach) : undefined;
  const isFilled = cartReaches(t, kind);
  return (tile: number) => {
    const [x, y] = xyOf(t, tile);
    const doors = doorsAt(t, x, y, size);
    if (!doors.length || !isFilled(doors)) return false;
    if (ways) return doors.some((door) => ways.has(door));
    if (!rounds) return true;
    const { beats, fresh } = planRounds(t, kind, x, y);
    return homesOn(t, fresh ?? beats.flatMap((beat) => beat.tiles)).has(home.id);
  };
}
/** The house that costs the town the least and leaves room for this, or the home itself if nothing near helps it. */
export function makeRoom(t: Town, kind: Kind, home: Bld): GuideStep {
  const say = MAKE_ROOM.say;
  const at = (b: Bld) => tileAt(t, b.x, b.y);
  const { size } = BUILDINGS[kind];
  if (size <= BUILDINGS.plot.size) {
    const serves = servesFrom(t, kind, home);
    // What is as large as a house stands exactly in its place.
    const places = (b: Bld) => (size === 1 ? tilesOf(t, b) : [at(b)]);
    const [other] = t.state.blds
      .filter((b) => b.kind === 'plot' && b !== home && Math.hypot(b.x - home.x, b.y - home.y) <= NEAR)
      .sort(
        (a, b) =>
          Number(!!a.live) - Number(!!b.live) ||
          a.floors - b.floors ||
          Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y) ||
          a.id - b.id,
      )
      .filter((b) => places(b).some(serves));
    if (other) return { id: 'make-room', say, task: MAKE_ROOM.here(kind), place: at(other), done: false };
  }
  return { id: 'make-room', say, task: MAKE_ROOM.itself(kind), place: at(home), done: false };
}

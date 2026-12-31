// Which places a street joins if these ferries run, and which not. The answer follows from the streets and the banks alone, and
// never from who works on a ferry now: the staff plan may ask it before anybody has work.
import { crossingAt, crossingsOf, isOpenCrossing } from './crossingLine';
import { doorsOf, isJoined } from './ground';
import { Distances, netOf } from './streetNet';
import type { Town } from './town';
import type { Bld } from './types';

/** Every ferry that runs as soon as it has its men. */
const readyFerries = (t: Town) =>
  crossingsOf(t).filter((c) => c.kind === 'ferry' && isOpenCrossing({ ...c, staffed: true }));

/** The streets as if no ferry ran: all ways from these tiles. Each town keeps them until its streets change. */
const known = new WeakMap<Town, { revision: number; ways: Map<string, Distances> }>();
function waysFrom(t: Town, tiles: number[], cart: boolean): Distances {
  let last = known.get(t);
  if (last?.revision !== t.revision) {
    last = { revision: t.revision, ways: new Map() };
    known.set(t, last);
  }
  const key = `${cart}|${tiles}`;
  const before = last.ways.get(key);
  if (before) return before;
  const net = netOf(t);
  // Nobody walks over these decks: the ferries, and for a cart also each footpath.
  const onFoot = (cart && net.onFoot?.slice()) || new Uint8Array(net.tiles.length);
  for (let at = 0; at < net.used; at++) {
    const part = crossingAt(t, net.tiles[at]);
    if (part?.water && part.crossing.kind === 'ferry') onFoot[at] = 1;
  }
  const ways = new Distances({ ...net, onFoot }, tiles, true);
  last.ways.set(key, ways);
  return ways;
}

/** Does a street join these two, if just these ferries run? Without a list: if all of them do. */
function isJoinedBy(t: Town, from: number[], to: number[], runs?: ReadonlySet<number>, cart = false) {
  const left = readyFerries(t).filter(({ id }) => !runs || runs.has(id));
  // Without a ferry the town knows its distances already.
  if (!left.length && !crossingsOf(t).some((c) => c.kind === 'ferry' && c.staffed))
    return isJoined(t, from, to, cart);
  const reached = [waysFrom(t, from, cart)];
  const isReached = (tile: number) => reached.some((ways) => ways.stepsTo(tile) >= 0);
  // Each turn takes one ferry out of the list, so there are never more turns than ferries.
  for (;;) {
    if (to.some(isReached)) return true;
    const next = left.findIndex((c) => isReached(c.from) || isReached(c.to));
    if (next < 0) return false;
    const [c] = left.splice(next, 1);
    reached.push(waysFrom(t, [c.from], cart), waysFrom(t, [c.to], cart));
  }
}

/** Do carts come from the gate to this building? */
export const hasCartRoad = (t: Town, b: Bld, runs?: ReadonlySet<number>) =>
  isJoinedBy(t, [t.map.gate], doorsOf(t, b), runs, true);
/** Can somebody walk from the gate, with the ferries that run? */
export const hasGateRoad = (t: Town, b: Bld, runs?: ReadonlySet<number>) =>
  isJoinedBy(t, [t.map.gate], doorsOf(t, b), runs);
/** Can somebody walk from a home to this building? Who helps in a field has to come from somewhere. */
export function hasNeighbours(t: Town, b: Bld, runs?: ReadonlySet<number>) {
  const doors = doorsOf(t, b);
  return t
    .listOf('plot', ['plot'])
    .some((home) => home.live && home.floors > 0 && isJoinedBy(t, doors, doorsOf(t, home), runs));
}
/** Do carts come now, with the ferries that have their men? Only for the work of this moment, never for the staff plan. */
export const hasCartRoadNow = (t: Town, b: Bld) =>
  hasCartRoad(t, b, new Set(crossingsOf(t).flatMap((c) => (c.staffed ? [c.id] : []))));

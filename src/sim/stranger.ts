// Somebody whom nobody knows comes through the gate when a temple opens and after each offering. He stops at the work of that
// god, walks on to the temple and is gone. He changes no number, and nobody explains him.
import { GODS, godOf, STRANGER_STAYS } from '../data/gods';
import { isPleasant } from './beauty';
import { doorsOf, pathBetween } from './ground';
import { send, setOff } from './people';
import { nearest } from './places';
import type { Town } from './town';
import type { Bld, Walker } from './types';

/** The nearest place where people do what this god looks after. */
function workOf(t: Town, temple: Bld): Bld | undefined {
  const { works } = GODS[godOf(temple)!];
  const places = t.state.blds.filter(
    (b) => works.includes(b.kind) && !b.site && (b.kind !== 'plot' || (b.live && isPleasant(t, b))),
  );
  return nearest(t, doorsOf(t, temple), places, undefined, false)?.place;
}
/** No way, no stranger, and nobody misses him. */
export function sendStranger(t: Town, temple: Bld): Walker | undefined {
  const work = workOf(t, temple);
  const gate = [t.map.gate];
  const way = pathBetween(t, gate, doorsOf(t, work ?? temple));
  return way ? send(t, 'stranger', temple.id, way, work && { place: work.id }) : undefined;
}
/** He is at the end of his way. True if he is gone. */
export function strangerArrives(t: Town, w: Walker): boolean {
  const temple = t.bld(w.bld);
  if (w.place === undefined || !temple) return true;
  const way = pathBetween(t, [w.path[w.i]], doorsOf(t, temple));
  delete w.place;
  if (!way) return true;
  setOff(w, way, STRANGER_STAYS);
  return false;
}

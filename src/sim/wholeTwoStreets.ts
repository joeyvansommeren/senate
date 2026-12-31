import { WORDS } from '../data/beauty';
import { COUNCIL } from '../data/council';
import { MOST_FAMILIES } from '../data/families';
import { HANDSOME } from '../data/homes';
import { MONTH } from '../data/year';
import type { State } from './types';

const count = (n: number, max: number) => Number.isSafeInteger(n) && n >= 0 && n <= max;

/** A plot may have gone since the vote. Its number must still belong to that town's past. */
export function wholeTwoStreets(state: State): boolean {
  const free = state.freePlay;
  const note = free?.twoStreets;
  if (note === undefined) return true;
  if (!free?.pleasant || free.scenario || state.mode !== 'freePlay') return false;
  if (!note || typeof note !== 'object' || Array.isArray(note)) return false;
  if (Object.keys(note).some((k) => k !== 'offered' && k !== 'waiting')) return false;
  const { offered, waiting } = note;
  if (offered === undefined) return waiting === undefined;
  const now = Math.floor(state.tick / MONTH);
  if (!free.council || !count(offered, now) || offered < free.council.since) return false;
  if (waiting === undefined) return true;
  if (!waiting || typeof waiting !== 'object') return false;
  if ([...free.queue, ...free.wall].some((n) => n.key === 'street-return')) return false;
  const { month, place, doors, home, family } = waiting;
  const c = free.council;
  if (Array.isArray(c.asked) && c.asked.at(-1)?.month === offered && c.asks?.length === 2) {
    if ((c.state !== 'taken' && c.state !== 'done') || c.asks[1 - c.chosen]?.place !== place) return false;
  }
  return (
    count(month, now) &&
    month >= offered &&
    now - month <= COUNCIL.returnAfter &&
    count(place, state.roads.length - 1) &&
    count(family, MOST_FAMILIES - 1) &&
    count(waiting.quality, HANDSOME) &&
    Array.isArray(doors) &&
    doors.length >= COUNCIL.homes.beauty &&
    doors.length <= state.roads.length &&
    doors.every(
      (d) => d && count(d.id, state.next - 1) && d.id > 0 && WORDS.includes(d.from) && d.from !== 'Splendid',
    ) &&
    new Set(doors.map((d) => d.id)).size === doors.length &&
    doors.some((d) => d.id === home)
  );
}

// Are the temples of the eight gods whole in a saved town? A favour or a rest that this version does not know is dropped, and
// the town stays. Two temples of one god, or more than there are places, stay too: only the oldest ones do something.
import { FAVOUR_LASTS, GOD_IDS, type God, isGod, templeHas } from '../data/gods';
import { ALL_GOODS } from '../data/goods';
import { MONTH } from '../data/year';
import type { Bld, GodBook, Good, State } from './types';

const isObject = (now: unknown): now is Record<string, unknown> =>
  typeof now === 'object' && now !== null && !Array.isArray(now);
const isMonth = (now: unknown, last: number): now is number =>
  Number.isSafeInteger(now) && (now as number) >= 0 && (now as number) <= last;
const isKnown = (god: unknown): god is God => GOD_IDS.includes(god as God);

/** Only the eight kinds have this, and all of them. */
export function wholeTemple({ kind, god, work }: Bld, tick: number): boolean {
  const isGreat = kind === 'greatTemple';
  if (!isGod(kind) && !(isGreat && work?.god)) return god === undefined;
  if (!isObject(god) || typeof god.whole !== 'boolean') return false;
  const isOpen = templeHas({ kind, work }, 'open');
  // On its terrace the power is whole from the roof on, and nobody asks before that.
  if (isGreat && god.whole !== templeHas({ kind, work }, 'roof')) return false;
  return (
    (god.opened === undefined ? !isOpen : isOpen && isMonth(god.opened, Math.floor(tick / MONTH))) &&
    (god.feast === undefined || (isOpen && Number.isSafeInteger(god.feast)))
  );
}

function wholeRest(rest: unknown): GodBook['rest'] {
  if (!isObject(rest)) return {};
  return Object.fromEntries(
    Object.entries(rest).filter(
      ([good, part]) => ALL_GOODS.includes(good as Good) && Number.isInteger(part) && isMonth(part, 99),
    ),
  );
}
/** What makes no sense goes, and the rest of the book stays. Nothing in it is trusted yet. */
export function dropStrangeGods(state: State): State {
  const free = state?.freePlay;
  if (!isObject(free) || free.gods === undefined) return state;
  const now = Math.floor(state.tick / MONTH);
  if (free.scenario || !isObject(free.gods)) {
    delete free.gods;
    return state;
  }
  const { rest, favour, last } = free.gods as GodBook;
  const isFavour =
    isObject(favour) &&
    isKnown(favour.god) &&
    isMonth(favour.since, now) &&
    favour.until - favour.since === FAVOUR_LASTS[favour.god] &&
    (favour.used === undefined || favour.used === true);
  const isLast = isObject(last) && isKnown(last.god) && isMonth(last.month, now);
  free.gods = { rest: wholeRest(rest), ...(isFavour && { favour }), ...(isLast && { last }) };
  return state;
}

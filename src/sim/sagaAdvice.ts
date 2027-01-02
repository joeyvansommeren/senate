// What the sign writer knows about a goal of a saga, beside the line of the file: on which day a feast counts, and why an order brings
// no cart. The panel of a temple asks the same questions.
import { GODS, type God } from '../data/gods';
import { LOAD } from '../data/goods';
import { MONTH_NAMES, PARTNER_NAMES } from '../data/text';
import { yearName } from '../data/text/format';
import { feastDay } from '../data/text/gods';
import { buildingCalled, SAGA_WORDS } from '../data/text/sagas';
import { DAY } from '../data/theatre';
import { partnersOf } from '../data/trade';
import { MONTH, SCHEDULE } from '../data/year';
import { asideParts } from './aside';
import { dateAt, today } from './calendar';
import { OFFERING_LASTS } from './counts';
import { isWelcome } from './gods';
import { stockOf } from './goods';
import { wantedAtHome, whyNoRaft } from './otherTown';
import { beganIn, bookOf, countDay, goalsToday } from './scenario';
import type { Town } from './town';
import { tradeOrder } from './trade';
import type { Good } from './types';

// ---------- a feast ----------
/** The god whose feast this episode still waits for. */
export function wantedFeast(t: Town): God | undefined {
  if (!t.state.freePlay?.saga) return undefined;
  const { goals } = bookOf(t)!;
  const goal = goalsToday(t).find(
    ({ id, measure }) => measure.startsWith('feast:') && (goals[id] ?? 'open') === 'open',
  );
  return goal?.measure.slice('feast:'.length) as God | undefined;
}
/** The month since the start in which his next feast lies. */
export function nextFeast(t: Town, god: God): number {
  const { month, day } = GODS[god].feast;
  const ahead = (month - today(t).month + 12) % 12;
  const isOver = !ahead && t.state.tick % MONTH >= (day - 1) * DAY + SCHEDULE.feast;
  return t.month() + (isOver ? 12 : ahead);
}
/** Will the offering that was given last count on his next feast? */
export function isOffered(t: Town, god: God): boolean {
  const last = t.state.freePlay?.gods?.last;
  return last?.god === god && nextFeast(t, god) - last.month <= OFFERING_LASTS;
}
/** The episode waits for an offering that is still missing. Then nobody has to wait until two years after the last one. */
export const wantsOffering = (t: Town, god: God) => wantedFeast(t) === god && !isOffered(t, god);
export const feastOn = (t: Town, god: God) => dayOf(t, god);
const dayOf = (t: Town, god: God) =>
  `${feastDay(god, MONTH_NAMES)}, ${yearName(dateAt(t, nextFeast(t, god)).year)}`;
/** What to know before the click, or while he waits: his feast of this year is over, or the offering was given. */
export function feastSays(t: Town, god: God): string {
  if (wantedFeast(t) !== god) return '';
  if (isOffered(t, god)) return SAGA_WORDS.offered(dayOf(t, god));
  const isNextYear = dateAt(t, nextFeast(t, god)).year > today(t).shown;
  return isNextYear ? SAGA_WORDS.feastOver(dayOf(t, god)) : '';
}
/** Below the goal: its day, and which count that day belongs to. */
export function feastNote(t: Town, god: God): string {
  if (wantedFeast(t) !== god) return '';
  const { ends, missed } = bookOf(t)!;
  const isAfter = nextFeast(t, god) >= beganIn(t) + ends;
  return SAGA_WORDS.feastOn(dayOf(t, god), isAfter && !missed ? countDay(t, 1) : '');
}
/** What the boat still misses: "6 food, 1 pottery". */
export const missingAboard = (t: Town) =>
  asideParts(t)
    .filter(({ now, of }) => now < of)
    .map(({ what, now, of }) => SAGA_WORDS.part(of - now, what))
    .join(', ');
/** Portunus comes only to a quay that works. His temple is not in the hand before that. */
export const wantsQuay = (t: Town) => wantedFeast(t) === 'portunus' && !isWelcome(t, 'portunus');
/** So many months before a feast that counts nothing else goes first. */
const FEAST_NEAR = 3;
export function isFeastNear(t: Town): boolean {
  const god = wantedFeast(t);
  return !!god && !isOffered(t, god) && nextFeast(t, god) - t.month() <= FEAST_NEAR;
}

// ---------- a raft ----------
/** Why nothing leaves for home today: first the hands of those who make it, and then what the quay says. */
export function raftSays(t: Town): string {
  const idle = wantedAtHome(t)
    .filter(({ sent, of }) => sent < of)
    .flatMap(({ good }) =>
      good === 'stone' ? ['quarry' as const] : good === 'wood' ? ['forester' as const] : [],
    )
    .find((kind) => {
      const all = t.listOf(kind, [kind]).filter(({ site }) => !site);
      return all.length > 0 && !all.some(({ staffed }) => staffed);
    });
  return idle ? SAGA_WORDS.noHands(buildingCalled(idle)) : whyNoRaft(t);
}
// ---------- an order ----------
/** The order is on and nothing leaves: because of what it keeps here, or because the cart has not come yet. */
export function saleSays(t: Town, good: Good): string {
  const partner = partnersOf(t.map).find((one) => tradeOrder(t, one, good).kind === 'sell');
  if (!partner) return '';
  const { loads } = tradeOrder(t, partner, good);
  const there = Math.floor(stockOf(t, good) / LOAD);
  return there > loads
    ? SAGA_WORDS.cartComes(PARTNER_NAMES[partner])
    : SAGA_WORDS.orderKeeps(loads, there, good);
}

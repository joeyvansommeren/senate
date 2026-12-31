import { FIRST_MARCH, RETURN, RIVER_GATES, RIVER_LOADS, SPRING_VISIT } from '../data/episodes/four';
import { LOAD } from '../data/goods';
import { scenarioOf } from '../data/scenarios';
import { RIVER_CART } from '../data/text/shortWalk';
import { MONTH } from '../data/year';
import { giveBack } from './places';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { ScenarioBook } from './types';

/** The plate records a win, never an answer. Keep building leaves the river book's count intact. */
export function riverYard(previous: Town): ScenarioBook['river'] {
  const book = previous.state.freePlay?.scenario;
  if (book?.id !== 'the-mark' || book.state !== 'won') return;
  const { result, ends, told } = book;
  const def = scenarioOf(book.id);
  if (
    !result ||
    result.months !== ends ||
    ends > previous.month() ||
    ends < def.months ||
    (ends - def.months) % 12
  )
    return;
  if (!def.goals.every((goal) => !goal.main || result[goal.measure] >= goal.of)) return;
  const asked = def.moments.find((moment) => moment.id === 'whose')?.when.from;
  if (asked === undefined || !Number.isSafeInteger(told.whose) || told.whose < asked || told.whose >= ends)
    return;
  const answers = book.answers.filter((answer) => answer.startsWith('whose/'));
  const gate = RIVER_GATES.find((id) => answers[0] === `whose/${id}`);
  if (answers.length === 1 && gate) return { gate, years: 0, fish: 0, pottery: 0 };
}

/** A missing or damaged receipt never closes a town or creates a replacement cart. */
export function checkRiverYard(book: ScenarioBook, tick: number) {
  checkReceipt(book, tick);
  const since = book.quietSince;
  if (
    since !== undefined &&
    (book.id !== RETURN ||
      book.state !== 'open' ||
      !Number.isSafeInteger(since) ||
      since < SPRING_VISIT * MONTH ||
      since > tick)
  )
    delete book.quietSince;
  if (book.id !== RETURN) return;
  const { moments } = scenarioOf(RETURN);
  // Each question here has one date and one answer. A lost date must not pay an offer again.
  for (const answer of book.answers) {
    const [id] = answer.split('/');
    const date = moments.find((m) => m.id === id)?.when.from;
    if (date !== undefined) book.told[id] ??= date;
  }
  if (!book.letter) return;
  const page = moments.find((m) => m.id === book.letter);
  if (book.state !== 'open' || book.letter in book.told || tick < (page?.when.from ?? 0) * MONTH) {
    book.letter = null;
    return;
  }
  if (page?.when.river) {
    const letters = moments.filter((m) => m.when.river);
    const gate = book.river?.gate ?? 'unknown';
    book.letter = letters.some((m) => m.id in book.told)
      ? null
      : (letters.find((m) => m.when.river === gate)?.id ?? null);
  }
}

function checkReceipt(book: ScenarioBook, tick: number) {
  const r = book.river;
  if (r === undefined) return;
  if (!r || book.id !== RETURN || !RIVER_GATES.includes(r.gate)) {
    delete book.river;
    return;
  }
  if (r.years !== cartsDue(Math.floor(tick / MONTH))) {
    delete book.river;
    return;
  }
  for (const good of ['fish', 'pottery'] as const)
    if (!Number.isFinite(r[good]) || r[good] < 0 || r[good] > r.years * RIVER_LOADS[r.gate][good] * LOAD)
      r[good] = 0;
}

const cartsDue = (month: number) => Math.floor((month - FIRST_MARCH) / 12) + 1;

/** A missed count and Keep building both leave the road open. */
export function receiveRiverCart(t: Town, river: NonNullable<ScenarioBook['river']>) {
  const years = cartsDue(t.month());
  const arrives = years > river.years;
  const { gate } = river;
  if (arrives) {
    river.years = years;
    river.fish += RIVER_LOADS[gate].fish * LOAD;
    river.pottery += RIVER_LOADS[gate].pottery * LOAD;
  }
  for (const good of ['fish', 'pottery'] as const)
    if (river[good]) river[good] = giveBack(t, good, river[good]);
  if (arrives) {
    const voice = t.state.freePlay!;
    // A present, so it does not stand on the wall in red.
    addNotice(t, voice, 'deed', `river-${years}`, RIVER_CART[gate]);
    if (river.fish || river.pottery) addNotice(t, voice, 'important', `waiting-${years}`, RIVER_CART.waiting);
  }
}

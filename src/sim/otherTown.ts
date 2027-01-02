// Two towns of one saga. Only one of them lives at a time: while the player is in the other one, his town at home lies in its save and
// stands still. What he sends home leaves by raft and is written down, and comes into the stores at home on the day on which he comes
// back. After that the other town is one line in the book of his own: once a year its boat brings what was agreed.
import { ALL_GOODS, LOAD } from '../data/goods';
import { RAFT_KEEPS, RAFT_ROOM } from '../data/sagas/form';
import { SAGA_WORDS } from '../data/text/sagas';
import { BARGE_MONTHS } from '../data/trade';
import { bringGoods } from './aside';
import { today } from './calendar';
import { doorsOf } from './ground';
import { openPlaces, payGoods } from './places';
import { goalsToday } from './scenario';
import { availableAt } from './stores';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Good, OtherTown, SagaBook, Stock } from './types';

// ---------- what goes home ----------
/** Loads that have gone home: of one good, or of all. */
export const sentHome = ({ sentHome: home = {} }: SagaBook['book'], what: Good | 'all') =>
  Math.floor(
    (Object.entries(home) as [Good, number][]).reduce(
      (sum, [good, units]) => sum + (what === 'all' || what === good ? units : 0),
      0,
    ) / LOAD,
  );
/** What they wait for at home today, in loads. */
export function wantedAtHome(t: Town): { good: Good; sent: number; of: number }[] {
  const saga = t.state.freePlay?.saga;
  if (saga?.book.state !== 'open') return [];
  return goalsToday(t).flatMap(({ measure, of, parts }) =>
    (parts ?? [{ measure, of }]).flatMap((part) => {
      const [what, good] = part.measure.split(':') as [string, Good];
      return what === 'home' ? [{ good, sent: sentHome(saga.book, good), of: part.of }] : [];
    }),
  );
}
const workingQuays = (t: Town) => t.listOf('quay', ['quay']).filter((b) => !b.site && !b.paused && b.staffed);
/** Stores from which a cart reaches one of these quays, with what nobody has promised there. */
function sourcesOf(t: Town, good: Good) {
  const doors = workingQuays(t).flatMap((b) => doorsOf(t, b));
  return openPlaces(t, doors, good).map((store) => ({ store, units: availableAt(t, store, good) }));
}
/** Whole loads that the town can give today. Some wood always stays, for the kiln and the next roof. Nothing here waits for stone. */
const loadsToGive = (t: Town, good: Good) =>
  Math.max(
    0,
    Math.floor(sourcesOf(t, good).reduce((sum, { units }) => sum + Math.max(0, units), 0) / LOAD) -
      (RAFT_KEEPS[good] ?? 0),
  );
/** Why no raft leaves today. Empty if one can, or if nobody waits for anything. */
export function whyNoRaft(t: Town): string {
  const wanted = wantedAtHome(t).filter(({ sent, of }) => sent < of);
  if (!wanted.length) return '';
  const { month } = today(t);
  const quays = t.listOf('quay', ['quay']);
  if (!quays.some(({ site }) => !site)) return quays.length ? SAGA_WORDS.raft.site : SAGA_WORDS.raft.noQuay;
  if (!workingQuays(t).length) return SAGA_WORDS.raft.noHands;
  if (month < BARGE_MONTHS[0] || month > BARGE_MONTHS[1]) return SAGA_WORDS.raft.winter;
  return wanted.some(({ good }) => loadsToGive(t, good)) ? '' : SAGA_WORDS.raft.nothing(wanted[0].good);
}
/** One raft in a month, on the first day on which there is something for it. */
export function stepRaft(t: Town) {
  const saga = t.state.freePlay?.saga;
  const month = t.month();
  if (!saga || saga.book.raft === month || whyNoRaft(t)) return;
  let room = RAFT_ROOM;
  for (const { good, sent, of } of wantedAtHome(t)) {
    const loads = Math.min(room, of - sent, loadsToGive(t, good));
    if (loads <= 0) continue;
    payGoods(t, good, loads * LOAD, sourcesOf(t, good));
    saga.book.sentHome = { ...saga.book.sentHome, [good]: (saga.book.sentHome?.[good] ?? 0) + loads * LOAD };
    room -= loads;
  }
  if (room === RAFT_ROOM) return;
  saga.book.raft = month;
  t.revision++;
}

// ---------- the town that we left ----------
/** Did the player leave this town for that one? Both carry the word of the parting, and remember the same road until that day. */
export function isHomeOf(home: Town, away: Town): boolean {
  const [here, there] = [home.state.freePlay?.saga, away.state.freePlay?.saga];
  if (!here || !there || here.id !== there.id || here.book.state === 'open') return false;
  if (!here.parted || here.parted !== there.parted) return false;
  const last = there.done.at(-1);
  return (
    here.done.length === there.done.length - 1 &&
    here.done.every((one, i) => one.episode === there.done[i].episode && one.month === there.done[i].month) &&
    last?.episode === here.book.id &&
    last.state === here.book.state &&
    last.month === here.began + (here.book.result?.months ?? 0)
  );
}
/** What was sent is at home now. */
export function unloadAtHome(home: Town, goods: Stock = {}) {
  for (const good of ALL_GOODS) if (goods[good]) bringGoods(home, good, goods[good] / LOAD);
}
/** Once a year, in March, for as long as this town lives. */
export function stepOtherTowns(t: Town) {
  const towns = t.state.freePlay?.others;
  if (!towns || today(t).month !== BOAT_MONTH) return;
  const month = t.month();
  for (const [i, town] of towns.entries()) {
    if (town.came === month) continue;
    town.came = month;
    const goods = (Object.entries(town.sends) as [Good, number][]).filter(([, units]) => units > 0);
    for (const [good, units] of goods) bringGoods(t, good, units / LOAD);
    if (goods.length)
      addNotice(t, t.state.freePlay!, 'news', `boat-${month}-${i}`, SAGA_WORDS.boatCame(town.name, goods));
    t.revision++;
  }
}
const BOAT_MONTH = 3;
/** Is this, from a save, such a line? */
export const isOtherTown = (one: OtherTown | undefined, last: number): one is OtherTown =>
  typeof one?.name === 'string' &&
  one.name.length < 60 &&
  typeof one.map === 'string' &&
  Number.isInteger(one.came) &&
  one.came >= 0 &&
  one.came <= last &&
  !!one.sends &&
  typeof one.sends === 'object' &&
  !Array.isArray(one.sends) &&
  Object.entries(one.sends).every(
    ([good, units]) => (ALL_GOODS as string[]).includes(good) && Number.isFinite(units) && units >= 0,
  );

// One family asks for land. Then it names a public building where a longer walk would help neighbours.
import { BUILDINGS } from '../data/buildings';
import { COUNCIL } from '../data/council';
import { BEST_QUALITY } from '../data/homes';
import { PATRON, TOWN_SHARE, takesWalk } from '../data/patron';
import { PATRON_WORDS } from '../data/text/patron';
import { MONTH } from '../data/year';
import { isCold } from './baths';
import { note } from './coins';
import { isQuietDay } from './council';
import { errandOf, floorsServed, homesWithin, loadOf, shareErrands } from './errands';
import { tileAt } from './ground';
import { hasNeed, nameFamily } from './homes';
import { landRequest, patronOf } from './patronHouse';
import { rankOf } from './rank';
import { trouble } from './staff';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld } from './types';

/** Several homes might want the last room. Normal errands decide who gets it. */
export function newDoors(t: Town, b: Bld): number[] {
  if (!takesWalk(b.kind) || b.portico !== undefined || trouble(t, b) || isCold(t, b)) return [];
  const left = floorsServed(t, b) - loadOf(t, b.id);
  if (left <= 0) return [];
  const doors: number[] = [];
  const reach = BUILDINGS[b.kind].reach!;
  for (const [home, steps] of homesWithin(t, b, reach + PATRON.steps))
    if (home.live && steps > reach && home.floors <= left && !hasNeed(t, home, b.kind)) doors.push(home.id);
  return doors;
}

/** Once built, count only the occupied homes actually using this walk beyond its old reach. */
export function walkUsers(t: Town, b: Bld) {
  const errand = errandOf(b.kind);
  if (!errand || b.portico === undefined) return 0;
  const reach = BUILDINGS[b.kind].reach!;
  let count = 0;
  for (const [home, steps] of homesWithin(t, b, reach + PATRON.steps))
    if (home.live && steps > reach && home.at[errand] === b.id) count++;
  return count;
}

/** Where a longer walk reaches most new homes. */
export function bestWalk(t: Town) {
  let best: Bld | undefined;
  let most = 0;
  for (const b of t.state.blds) {
    if (!takesWalk(b.kind)) continue;
    const n = newDoors(t, b).length;
    if (n > most || (n && n === most && best && b.id < best.id)) {
      best = b;
      most = n;
    }
  }
  return best;
}

export function walkRequest(t: Town) {
  const patron = patronOf(t);
  if (!patron?.walk || t.month() >= patron.suppliedUntil) return;
  const b = t.bld(patron.walk);
  if (b && b.portico === undefined && takesWalk(b.kind)) return { patron, b };
}

/** The town pays its share, and the family the rest. False if it has not the coins, or if no new home would get anything. */
export function buildWalk(t: Town, b: Bld, family: number) {
  if (t.state.money < TOWN_SHARE || !newDoors(t, b).length) return false;
  t.state.money -= TOWN_SHARE;
  note(t, 'works', -TOWN_SHARE);
  b.portico = family;
  shareErrands(t);
  addNotice(
    t,
    t.state.freePlay!,
    'news',
    'patron-built',
    PATRON_WORDS.built(family, b.kind),
    tileAt(t, b.x, b.y),
  );
  return true;
}

/** A street, a fire or another public building can change the answer while the question is open. */
export function answerWalk(t: Town, id: number, yes: boolean) {
  const request = walkRequest(t);
  if (!request || request.b.id !== id) return false;
  const { patron, b } = request;
  if (yes && !buildWalk(t, b, patron.family)) return false;
  delete patron.walk;
  patron.again = t.month() + PATRON.between;
  t.revision++;
  return true;
}

export function stepPatron(t: Town) {
  if (t.state.tick % MONTH !== COUNCIL.sitsAt || !t.rules.patron) return;
  const book = t.state.freePlay;
  const p = book?.patron;
  if (!book || !p || book.scenario || !t.rules.vines) return;
  const quiet = () => book.council?.state !== 'asked' && book.bench?.offered !== t.month() && isQuietDay(t);
  if ('months' in p) {
    const months: Record<number, number> = {};
    let home: Bld | undefined;
    for (const b of t.state.blds) {
      if (b.kind !== 'plot' || !b.live || b.q < BEST_QUALITY) continue;
      const run = (p.months[b.id] ?? 0) + 1;
      months[b.id] = run;
      if (!home || run > months[home.id] || (run === months[home.id] && b.id < home.id)) home = b;
    }
    p.months = months;
    if (!home || months[home.id] < PATRON.months || rankOf(t) < PATRON.rank || !quiet()) return;
    nameFamily(t, home);
    if (home.family === undefined) return;
    book.patron = { family: home.family, home: home.id };
    addNotice(t, book, 'news', 'patron-land', PATRON_WORDS.landNews(home.family), tileAt(t, home.x, home.y));
  } else if ('home' in p) {
    if (landRequest(t)) return;
    book.patron = { months: {} };
  } else {
    if (p.walk && !walkRequest(t)) delete p.walk;
    if (p.walk || t.month() < p.again || t.month() >= p.suppliedUntil || !patronOf(t) || !quiet()) return;
    const b = bestWalk(t);
    if (!b) return;
    p.walk = b.id;
    addNotice(t, book, 'news', 'patron-walk', PATRON_WORDS.walkNews(p.family, b.kind), tileAt(t, b.x, b.y));
  }
  t.revision++;
}

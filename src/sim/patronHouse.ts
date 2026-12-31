// The town house is a second address. The family still lives, works and pays tax at its old door.
import type { Town } from './town';
import type { Bld } from './types';

export function landRequest(t: Town) {
  const request = t.state.freePlay?.patron;
  if (!request || !('home' in request) || !t.rules.patron || !t.rules.vines) return;
  const home = t.bld(request.home);
  if (home?.kind === 'plot' && home.live && home.family === request.family) return request;
}

export function patronOf(t: Town) {
  const patron = t.state.freePlay?.patron;
  if (patron && 'house' in patron && t.rules.patron && t.bld(patron.house)?.kind === 'patron') return patron;
}

/** Only after placeProblem has checked the request. Undo returns the family to the question. */
export function grantLand(t: Town, b: Bld) {
  const book = t.state.freePlay!;
  const request = landRequest(t)!;
  book.patron = { family: request.family, house: b.id, suppliedUntil: 0, again: 0 };
  return () => {
    book.patron = request;
  };
}

export function refuseLand(t: Town) {
  if (!landRequest(t)) return false;
  const book = t.state.freePlay!;
  delete book.patron;
  book.queue = book.queue.filter((n) => n.key !== 'patron-land');
  book.wall = book.wall.filter((n) => n.key !== 'patron-land');
  t.revision++;
  return true;
}

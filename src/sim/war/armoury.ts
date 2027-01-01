// The two shops that make arms. A shop begins a lot when a band waits for such pieces and the armoury has room. The loads come by cart and
// the hands with them, as at a great work. In all other months it asks for nobody and pays nobody.

import { WAR_WORDS } from '../../data/text/war';
import { ARMS_SHOPS, LOT, LOTS, LOTS_KEPT, type Piece, piecesBy } from '../../data/war/pieces';
import { MONTH } from '../../data/year';
import { note } from '../coins';
import { layCartWays } from '../errands';
import type { Wait } from '../goods';
import { shareWorkers } from '../staff';
import type { Town } from '../town';
import type { Bld, Good } from '../types';
import { dealPieces, hasArmoury } from './bands';
import { isArmed, lacksOf, warOf } from './book';

export const isShop = (b: Bld) => ARMS_SHOPS.includes(b.kind);
const shopsOf = (t: Town) => t.listOf('arms shops', ARMS_SHOPS);
/** Pieces that the bands lack and that nobody makes yet. */
export function piecesWanted(t: Town, piece: Piece): number {
  const book = warOf(t);
  if (!book || !isArmed(t)) return 0;
  const lacking = book.bands
    .flatMap(lacksOf)
    .reduce((sum, one) => sum + (one.piece === piece ? one.men : 0), 0);
  const made = shopsOf(t).filter(({ lot }) => lot === piece).length * LOTS[piece].makes;
  return Math.max(0, lacking - book.pieces[piece] - made);
}
/** All that the armoury keeps, and what is in the hands of the bands: they give it back after the fight. */
export const piecesThere = (t: Town, piece: Piece) => {
  const book = warOf(t)!;
  return book.pieces[piece] + book.bands.reduce((sum, { arms }) => sum + (arms[piece] ?? 0), 0);
};
export const roomForPieces = (t: Town) =>
  t.listOf('armouries', ['armoury']).filter((b) => !b.site).length * LOTS_KEPT * LOT;

/** Each shop without work looks if there is some. */
export function beginLots(t: Town) {
  let began = false;
  for (const b of shopsOf(t)) {
    if (b.site || b.lot || b.paused || !hasArmoury(t)) continue;
    const piece = piecesBy(b.kind).find(
      (one) =>
        piecesWanted(t, one) &&
        piecesThere(t, one) + LOTS[one].makes <= roomForPieces(t) &&
        t.state.money >= LOTS[one].coins,
    );
    if (!piece) continue;
    if (LOTS[piece].coins) {
      t.state.money -= LOTS[piece].coins;
      note(t, 'works', -LOTS[piece].coins);
    }
    b.lot = piece;
    b.work = { done: 0, running: true, ticksLeft: LOTS[piece].months * MONTH, got: {} };
    began = true;
  }
  if (!began) return;
  layCartWays(t);
  shareWorkers(t);
  t.revision++;
}
/** A lot is ready: see stepWorks() in works.ts. */
export function lotDone(t: Town, b: Bld) {
  const book = warOf(t);
  if (book && b.lot) book.pieces[b.lot] += LOTS[b.lot].makes;
  delete b.lot;
  b.work = { done: 0, running: false, ticksLeft: 0, got: {} };
  dealPieces(t);
  beginLots(t);
}
/** A shop began a lot and has not all of this good yet. A merchant's cart takes it first, or the grain of a year would fill each cart. */
export const shopWaitsFor = (t: Town, good: Good) =>
  isArmed(t) &&
  shopsOf(t).some(
    ({ lot, work }) => lot && work?.running && (LOTS[lot].goods[good] ?? 0) > (work.got[good] ?? 0),
  );
/** Why nobody works there. Undefined while a lot is made. */
export function shopWait(t: Town, b: Bld): Wait | undefined {
  if (b.lot) return undefined;
  return { why: 'rest', text: hasArmoury(t) ? WAR_WORDS.noLot : WAR_WORDS.noArmoury };
}

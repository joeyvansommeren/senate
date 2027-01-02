// Arms are pieces, counted in the armoury and never traded, and a horse counts as one. A shop makes them in lots, one for each man of a band, and only
// when a band waits for them.
import type { Kind } from '../../sim/types';
import { LOAD } from '../goods';
import type { StageDef } from '../works';

export const PIECES_OF_ARMS = ['shields', 'blades', 'throwing', 'bows', 'horses', 'ballistas'] as const;
export type Piece = (typeof PIECES_OF_ARMS)[number];

/** Pieces in one lot. */
export const LOT = 16;
/** Lots of each piece that one armoury keeps. */
export const LOTS_KEPT = 12;

/** What goes into a lot. It is one stage of work, as at a temple: the loads come by cart, and then the hands. */
export const LOTS: Record<Piece, StageDef & { by: Kind; makes: number }> = {
  shields: {
    id: 'shields',
    by: 'shieldshop',
    makes: LOT,
    coins: 0,
    // Only wood: no partner sells wool, and a town without sheep has none. The felt comes from old blankets.
    goods: { wood: LOAD + LOAD / 2 },
    hands: 6,
    months: 1,
  },
  blades: {
    id: 'blades',
    by: 'warsmithy',
    makes: LOT,
    coins: 0,
    goods: { iron: LOAD, wood: LOAD / 2 },
    hands: 8,
    months: 1,
  },
  // Javelins, and slings with their balls of dried clay.
  throwing: {
    id: 'throwing',
    by: 'shieldshop',
    makes: LOT,
    coins: 0,
    goods: { wood: LOAD },
    hands: 6,
    months: 1,
  },
  bows: {
    id: 'bows',
    by: 'shieldshop',
    makes: LOT,
    coins: 0,
    goods: { wood: 2 * LOAD },
    hands: 6,
    months: 2,
  },
  // Young ones are bought in the hills, for coins on the first day. Here they learn what a crowd is. A horse eats what the meadow gives.
  horses: {
    id: 'horses',
    by: 'horseyard',
    makes: 8,
    coins: 240,
    goods: {},
    hands: 4,
    months: 6,
  },
  // A bow of two arms in twisted sinew, on a cart.
  ballistas: {
    id: 'ballistas',
    by: 'engineyard',
    makes: 1,
    coins: 0,
    goods: { wood: 3 * LOAD, iron: 2 * LOAD },
    hands: 10,
    months: 2,
  },
};
export const ARMS_SHOPS: Kind[] = ['shieldshop', 'warsmithy', 'horseyard', 'engineyard'];
export const piecesBy = (kind: Kind): Piece[] => PIECES_OF_ARMS.filter((piece) => LOTS[piece].by === kind);
/** All that stands only in a town that knows raids. */
export const WAR_KINDS: Kind[] = [
  'shieldshop',
  'warsmithy',
  'armoury',
  'drillfield',
  'surgeon',
  'horseyard',
  'signaltower',
  'engineyard',
  'shipshed',
];
export const isWarKind = (kind: Kind | undefined) => !!kind && WAR_KINDS.includes(kind);

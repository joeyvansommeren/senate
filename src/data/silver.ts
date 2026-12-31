// The second work of the mint: silver. A town of ours that strikes silver is our invention, and so are all numbers here. True is that
// Antony put copper into his silver, and that such coins stayed in hands for centuries. The rules are in sim/silver.ts.
import type { Good, SilverMix, Stock } from '../sim/types';
import { LOAD } from './goods';
import { MONTH } from './year';

export const SILVER = {
  good: 'silver' as Good,
  /** One run of the mint. */
  needs: { silver: 2 * LOAD, wood: LOAD } satisfies Stock,
  ticks: 2 * MONTH,
  /** Coins that come out, and the copper that hides in them. */
  mixes: {
    full: { coins: 560, copper: 0 },
    quarter: { coins: 680, copper: 170 },
    half: { coins: 1000, copper: 500 },
  } satisfies Record<SilverMix, { coins: number; copper: number }>,
  /** So many months nobody notices. Then the baker bites a coin. */
  secret: 12,
  /** Each December this part of the copper coins is still there. The rest is gone: buried nowhere, spent somewhere. */
  stays: 2 / 3,
  /** Everybody asks more: hidden copper beside the taxes and sales of a year. Who has bitten one bad coin fears more of them than
   * there are, so many times. Without this a thin run every year was the best habit of all: see docs/plan/33. */
  fear: 1.5,
  /** And never more than this. */
  mostMore: 0.3,
  /** A small town has few coins, and still not so few. */
  leastYear: 500,
  /** Full silver gives a good name for so many months. Partners pay this part more, and ask this part less. */
  nameMonths: 36,
  name: 0.03,
  /** With a mint gold dust becomes gold pieces, worth so many times what the money changer pays. */
  goldPieces: 1.15,
};
export const MIXES = Object.keys(SILVER.mixes) as SilverMix[];

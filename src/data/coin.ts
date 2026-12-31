// The town's own bronze coin. No town of this game makes gold or silver, and a coin of its own earns nothing: it ends a
// shortage, and it is ours. Towns did strike small bronze under Augustus: see docs/plan/14-gold-and-coins.md.
import type { CouncilMember } from '../sim/types';
import { MONTH } from './year';

export const COIN = {
  /** From so many people on, small coins run short, once. The council asks, so there must be one. */
  people: 1000,
  /** While they are short nobody can change a silver piece, and this part of the taxes comes in. */
  taxes: 0.95,
  /** So many months, and then merchants have brought old bronze from other towns. Nobody has to do anything. */
  short: 12,
  /** So many months people speak about the halves in their purse, or about their new coin. */
  talk: 12,
  /** Ticks with the whole crew of the mint, from the first pot of bronze to the last coin. */
  striking: 2 * MONTH,
  /** At least and at most so many pictures to choose from. */
  offers: [6, 8],
  /** Petronius asks at this tick of a month, some days after the council looked for a quiet day. */
  asksAt: 640,
};

/** What can stand on it. The first ones say most about this town, and the last four are true for every town. */
export const COIN_PICTURES = [
  'temple',
  'bridge',
  'mask',
  'boat',
  'fish',
  'kiln',
  'pick',
  'sheep',
  'ear',
  'ox',
  'hare',
  'gate',
  'oak',
] as const;
export type CoinPicture = (typeof COIN_PICTURES)[number] | CouncilMember;
/** Every town has these. Two of them are always offered, so that nobody has to choose something great. */
export const PLAIN_PICTURES: CoinPicture[] = ['hare', 'ox', 'gate', 'oak'];

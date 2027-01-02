// The books of a free town that not every town has. Each of them switches a rule on, so it matters who gets one.
import type { FreePlay } from './types';

type Optional<T> = { [K in keyof T]-?: undefined extends T[K] ? K : never }[keyof T];
export type Book = Optional<FreePlay>;
/** "first": a new free town gets it on its first day, if its map and its level have the rule. An older town must never find it by itself
 * when it opens, and a scenario only if it was written for it. "later": something in the town opens it, or the player does.
 *
 * The compiler asks here for every new book. Forgotten in one of three lists by hand, it once gave a rule to every older town, or
 * refused them all. */
const BOOKS: Record<Book, 'first' | 'later'> = {
  ...{ pleasant: 'first', fuel: 'first', evenSmoke: 'first', fields: 'first' },
  ...{ barley: 'first', bricks: 'first', marble: 'first', drought: 'first' },
  ...{ snow: 'first', flood: 'first', storm: 'first', level: 'first' },
  ...{ levelRules: 'first', start: 'first', news: 'first', visits: 'first' },
  ...{ favours: 'first', patron: 'first', trust: 'first', twoStreets: 'first' },
  ...{ contracts: 'first', market: 'first', taxes: 'first', loans: 'first' },
  ...{ silver: 'first', rank: 'first', goodMonths: 'first', fireFrom: 'first' },
  ...{ pit: 'first', gold: 'first', shore: 'first', iron: 'first' },
  ...{ groves: 'later', names: 'later', gardensWait: 'later', loaf: 'later' },
  ...{ irrigation: 'later', drained: 'later', opened: 'later', districts: 'later' },
  ...{ restartGift: 'later', fire: 'later', ruins: 'later', homeless: 'later' },
  ...{ crossings: 'later', pieces: 'later', gardeners: 'later', cut: 'later' },
  ...{ bare: 'later', fished: 'later', order: 'later', council: 'later' },
  ...{ coin: 'later', corner: 'later', rankSeen: 'later', restore: 'later' },
  ...{ pin: 'later', bench: 'later', elite: 'later', gods: 'later' },
  ...{ wares: 'later', posts: 'later', pedlar: 'later', ships: 'later', bids: 'later' },
  // The player opens it when he chooses raids or wars. On the first day he may do so too.
  ...{ annals: 'later', scenario: 'later', war: 'later' },
  // An aim is a choice of the player. A saga opens the other three with its own town, and no free town ever gets them.
  ...{ aim: 'later', counts: 'later', saga: 'later', years: 'later', atGate: 'later', wasSaga: 'later' },
  ...{ others: 'later' },
  ...{ boats: 'later' },
};
const FIRST_BOOKS = (Object.keys(BOOKS) as Book[]).filter((book) => BOOKS[book] === 'first');

/** What every free town has, of whatever age. */
export function withoutFirstBooks(fresh: FreePlay): FreePlay {
  const always = { ...fresh };
  for (const book of FIRST_BOOKS) delete always[book];
  return always;
}
/** Takes every book of a first day away but these. */
export function keepBooks(free: FreePlay, kept: readonly Book[]) {
  for (const book of FIRST_BOOKS) if (!kept.includes(book)) delete free[book];
}

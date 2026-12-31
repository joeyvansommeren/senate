// The town council of free play: who sits in it, what each of them asks for, and when. The words are in text/council.ts,
// the rules in sim/council.ts, and how each work is found and built in sim/councilWorks.ts.
import type { CouncilMember, CouncilWork } from '../sim/types';
import { RANKS } from './rank';

/** What each of them wants, the dearest wish first. Two may want the same thing for another reason. */
export const COUNCIL_WANTS: Record<CouncilMember, CouncilWork[]> = {
  // He counts coins.
  petronius: ['bridge', 'marketHall', 'fountain', 'watch', 'garden'],
  // She wants to be remembered.
  herennia: ['theatre', 'temple', 'aqueduct', 'statue', 'square'],
  // He speaks for the poor street.
  avillius: ['food', 'fountain', 'pipe', 'baths', 'largeBaths', 'watch', 'garden', 'square'],
};
/** Each stage of these is a wish of its own. */
export const STAGE_WORKS: CouncilWork[] = ['temple', 'marketHall', 'aqueduct', 'pipe'];
/** To the street these are the same thing: something green, and a place to sit. */
export const SAME_KIND: Partial<Record<CouncilWork, CouncilWork>> = { square: 'garden' };
export const COUNCIL_MEMBERS = Object.keys(COUNCIL_WANTS) as CouncilMember[];

export const COUNCIL = {
  /** The rank with a council, and the one before it, in which three people only call themselves one. */
  rank: RANKS.findIndex(({ id }) => id === 'municipium') + 1,
  /** They look for a quiet day once a month, at this tick, far from pay day and from the letters of the partners. */
  sitsAt: 600,
  /** Months after a fire in which nobody speaks about gardens. */
  afterFire: 3,
  /** So many months a member does not come back with the same wish. */
  again: 36,
  /** With so many coins, and so many months of income, in the chest they do not wait for the next year: they meet again so many months after the
   * last work was done. */
  rich: { coins: 1000, income: 12, after: 3 },
  /** Coins that stay in the chest after the work. */
  /** A slope for a theatre lies near enough with so many tiles of new street, and so many tiles from a home that wishes it. */
  slope: { street: 12, away: 20, looks: 6 },
  keeps: 200,
  /** With fewer homes that would get something a building is not worth a meeting, and a garden neither. */
  homes: { food: 1, building: 3, beauty: 2 },
  /** So many homes that a new hall serves, and so many small shops that it replaces. With fewer it costs more hands than it
   * saves. */
  hall: { homes: 20, shops: 3 },
  /** With so many homes without food nobody speaks about gardens: they ask for a food shop, or they do not meet. */
  hungry: 2,
  /** One cart does not need a bridge. */
  carts: 2,
  /** In every second meeting two of them ask, if two can. */
  twoEvery: 2,
  /** Months after the vote before the other street reports back. */
  returnAfter: 12,
  /** Side of each of the two shaded squares. */
  squareSide: 3,
  /** So many places are looked at for a garden. Each takes about a millisecond. */
  gardens: 24,
  /** Tiles from the middle of a garden to homes that may see it. */
  sees: 5,
  /** So many pieces make a garden of the player the garden that they asked for. */
  pieces: 4,
};

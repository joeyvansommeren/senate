// The one order that a partner gives each year in free play. The rules are in sim/townOrder.ts, the words in
// text/townOrder.ts.
import type { Good, Partner } from '../sim/types';
import { STORY_EVERY } from './story';

/** Why he asks. */
export type Need = 'feast' | 'hunger' | 'builders' | 'market' | 'pass';

export const ORDERS = {
  /** He asks on the first day of this month, and not in the first year: then nobody knows what the town will make. */
  asksIn: 3,
  /** At this tick of the day, a look of the sign writer. Before it the workers go to their places: on the first of March the
   * fields take their hands, and a town counted before that has potters who are not there. */
  asksAt: STORY_EVERY,
  notBefore: 12,
  /** Months. A town that is younger still grows, so he leaves enough for homes that are not there yet. */
  settledAfter: 36,
  /** From the first day of this month on he has asked somebody else. */
  answerUntil: 6,
  /** What lies on his cart on the first day of this month is in time. */
  dueIn: 12,
  /** Loads, and the part of what a town of this size may sell in a year. */
  least: 2,
  /** When only the look ahead says that it takes some months. */
  leastUnsure: 3,
  most: 12,
  /** If no larger wish is possible, he asks for a few loads, and they may leave with his next cart. A small order is better
   * than a year without a letter. From so many people on he waits until the town has its last
   * rank, and it is never food: a large town eats what it grows. */
  small: { people: 350, least: 1, most: 3 },
  mostOfExports: 1 / 3,
  /** Cloth for so many months of all homes stays here. A loom is slow, and without cloth a Comfortable home falls back. */
  clothKept: 3,
  /** The part of what the town could send if it sent this good to nobody else: half a year of what is left over. If his
   * carts would take that in fewer months than these, he asks for more, up to the second part, or for something else. */
  share: 0.6,
  takesMonths: 3,
  mostShare: 0.6,
  /** And up to this part, if nothing else can be asked: a hard year is better than a year without a wish. */
  hardShare: 0.7,
  /** Months. All of it must be able to leave so long before the day: a look nine months ahead is not better than that. */
  toSpare: 1,
  /** Units. The look ahead may be wrong by this much. */
  margin: 10,
  /** Homes like beans, pork and fish, and shops often have it before his cart comes. So he asks for this part of it. */
  eaten: 0.6,
  /** Beans come in once a year, and homes eat from them in each month until his last cart. */
  eatenBeans: 0.45,
  /** So many units are not worth a letter: with less missing on the day, all is there. */
  forgives: 5,
  /** A town that risks falling short can pledge this part for the ordinary price. */
  pledge: 2 / 3,
  /** He asks for this part the first time, and after an order that came late. */
  careful: 0.6,
  /** On top of the price, when all of it is there. */
  bonus: 0.1,
  /** Loads more of this good that he buys in the next year. The limit of all goods together stays. */
  thanks: 2,
};

/** Reasons for which somebody asks for this good. They take turns. */
export const REASONS: Partial<Record<Good, Need[]>> = {
  pottery: ['feast', 'builders'],
  cloth: ['builders', 'feast'],
  wool: ['builders'],
  grain: ['hunger'],
  fish: ['hunger', 'feast'],
  pork: ['feast', 'hunger'],
  beans: ['hunger'],
};
/** And a reason that only this partner has, for any good. */
export const OWN_REASONS: Partial<Record<Partner, Need[]>> = { mediolanum: ['market'], clavenna: ['pass'] };
/** Who writes for him. */
export const BUYERS: Record<Partner, string> = {
  pisae: 'Salvius',
  cortona: 'Larthia',
  mediolanum: 'Novellius',
  clavenna: 'Vennonia',
  volaterrae: 'Caecina',
  perusia: 'Vibia',
  luca: 'Rufio',
  bononia: 'Publicia',
  ticinum: 'Atilius',
  bergomum: 'Sextia',
  puteoli: 'Annius',
  massilia: 'Zenothemis',
  utica: 'Hanno',
  florentia: 'Tettia',
  raetia: 'Vinda',
};

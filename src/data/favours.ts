// The favours of free play: somebody asks the town to live in a certain way for a while. No click can buy it, and that is what
// makes it another thing than the order of a partner or a work of the council. The words are in text/favours.ts, the rules in
// sim/favours.ts.
import type { Favour, FavourId } from '../sim/types';
import { COUNCIL } from './council';
import { STORY_EVERY } from './story';

export const FAVOURS = {
  /** After the news and the council have both had their turn. */
  asksAt: COUNCIL.sitsAt + STORY_EVERY,
  /** Months. A young town has enough to do. */
  notBefore: 14,
  /** Months of the year. In spring the order of a partner comes, and it is not to wait for this. */
  window: [6, 11],
  /** In a quiet month of the window somebody comes with this chance. */
  chance: 0.35,
  /** Months in which he waits for an answer. Then he asks nobody any more. */
  waits: 3,
  /** Months after one is over, and more of them as soon as a council asks for things too. */
  rest: 10,
  restWithCouncil: 22,
  /** So many months nobody comes with the same thing again. */
  again: 60,
};

/** Three kinds of food on one counter. */
export const TABLE = { foods: 3, before: 2, homes: 5, months: 12, within: 24 };
/** People, by the harvest of the next year. Only a town that stopped growing is asked: the others do it without a word. */
export const DOORS = { people: 30, month: 6, least: 250, grew: 20, food: 4 };
/** No kiln works in August. The men get some days to close them. */
export const COLD_KILNS = { month: 8, asks: [6, 7], ends: 9, grace: 140 };

/** Nobody can accept the kiln favour after August has begun. */
export const favourAnswerUntil = ({ id, asked, due }: Favour) =>
  Math.min(asked + FAVOURS.waits, id === 'kilns' ? due - 1 : due);

export const FAVOUR_HONOUR = 'favour-';
export const isFavourPriorityNotice = (key: string) =>
  key === 'goldSand' || key === 'mixedLoaf' || key.startsWith('winterRoad-') || key.startsWith('news-');

export const OFFERED_FAVOURS = ['table', 'doors', 'kilns'] as const;
/** A town can still finish a winter favour that it knows from a save. */
export const FAVOUR_IDS: FavourId[] = [...OFFERED_FAVOURS, 'winter'];

// The rank of the town in free play: a Roman word, a plain one beside it, and what is said when it comes.
// The rules for the voice are those of freePlay.ts: dry, warm, short.
import type { Need } from '../../sim/types';
import { MEALS } from '../homes';
import { COMFORTABLE_HOMES, type RankDeed, type RankDef, RESTORE_MONTHS } from '../rank';
import { number, plural } from './format';
import { NEED_NAMES, ROUND } from './ui';

export interface RankWords {
  roman: string;
  plain: string;
}
/** Before the first rank the town is land of a family with a house on it. The Romans called that a fundus. */
export const NO_RANK: RankWords = { roman: 'Fundus', plain: 'a farm' };

export interface RankCard extends RankWords {
  /** What the sign writer says. "town" is the town on whose land this one lies, and "own" is what the player called his. */
  say: (town: string, own?: string) => string;
  thanks: { who: string; line: string };
}
export const RANK_CARDS: Record<RankDef['id'], RankCard> = {
  vicus: {
    roman: 'Vicus',
    plain: 'a village',
    say: (_, own = 'our name') => `I put ${own} on a stone by the gate. You can now ask the way here.`,
    thanks: {
      who: 'Prima, first house on the street',
      line: 'I have neighbours now. I asked for a well. This is what comes with it.',
    },
  },
  forum: {
    roman: 'Forum',
    plain: 'a market town',
    say: () => 'The first stall stood beside the gate. To get through now you have to pass the onions.',
    thanks: {
      who: 'Rufio, food shop',
      line: 'They come for a pot and stay for lunch. I began to charge for lunch.',
    },
  },
  praefectura: {
    roman: 'Praefectura',
    plain: 'a court town',
    say: () => 'A judge will come here to hear disputes. The baker wants to know whether he can go first.',
    thanks: {
      who: 'Sextus, baker',
      line: 'My neighbour says that my smoke is a crime. I look forward to the judge.',
    },
  },
  municipium: {
    roman: 'Municipium',
    plain: 'a town with its own council',
    say: (town) =>
      `${town} sent us the seal for our own council. The bill for the seal came by the same hand.`,
    thanks: {
      who: 'Titia, weaver',
      line: 'The council met for six hours. They have chosen the chairs.',
    },
  },
};
/** The town that rules this land, by the key of the map. */
export const RULED_BY: Record<string, string> = {
  'arretium-open': 'Arretium',
  'river-mouth': 'Pisae',
  faesulae: 'Faesulae',
  comum: 'Comum',
};
export const RULED_BY_ANOTHER = 'another town';

/** What a rank asks besides people, in one sentence on the card. */
const ASKS: Record<RankDeed, (wants: number) => string> = {
  food: (wants) => `Our own land can feed ${number(wants)}.`,
  trade: (wants) => `Earn ${number(wants)} coins from sales in 12 months.`,
  table: (wants) =>
    `Feed ${number(wants)}. In ${MEALS.kept} meals, serve bread twice, and once beans, pork, fish or another food.`,
  comfort: (wants) =>
    `Reach ${wants} good months. Any ${COMFORTABLE_HOMES} Comfortable or better homes add one. Fewer cost one.`,
};
export const RANK_PAGE = {
  /** Behind the name of the town, if the player chose one. */
  family: (name: string) => `the family of ${name}`,
  next: ({ roman, plain }: RankWords) => `Next: ${roman}, ${plain}`,
  growth: 'Advice',
  fire: 'Fire',
  hunger: 'Hunger',
  debt: 'Debt',
  nextShort: (roman: string) => `Next: ${roman}`,
  asks: ({ people, deed, wants }: RankDef) => `${number(people)} people. ${ASKS[deed](wants)}`,
  top: 'There is no higher rank. The council has already asked for one.',
  near: (home: string, need: Need | undefined, round: number) => {
    const name = round ? `${home} · ${ROUND.title(round)}` : home;
    if (!need) return `${name} · All needs met`;
    const missing = need === 'watch' ? 'a watch round' : NEED_NAMES[need].toLowerCase();
    return `${name} · Needs ${missing}`;
  },
  good: (n: number) => `${number(n)} Comfortable or Handsome ${plural(n, 'home', 'homes')}`,
  restore: `Keep ${COMFORTABLE_HOMES} homes Comfortable or Handsome for ${RESTORE_MONTHS} months in a row.`,
  /** On the wall. The page has the task. */
  fewer: `For ${RESTORE_MONTHS} months we had fewer than ${COMFORTABLE_HOMES} good homes. I’ve put the board out again. See Town in the ledger.`,
  restored: `For ${RESTORE_MONTHS} months I counted at least ${COMFORTABLE_HOMES} good homes. I’ve put the board away.`,
  stay: 'Keep building',
  nowOf: (now: number, wants: number) => `${number(now)} of ${number(wants)}`,
  /** One word for the folded card in the corner. */
  short: {
    people: 'People',
    food: 'Fed',
    trade: 'Sales',
    table: 'Good meals',
    homes: 'Homes',
    comfort: 'Good months',
  },
  /** Rows of the Town page. */
  steps: {
    people: 'People',
    food: 'Fed by our own land',
    trade: 'Coins from sales in 12 months',
    table: 'Eat bread and a second food',
    homes: 'Comfortable homes or better',
    comfort: `Good months`,
  },
};
/** What stops the next rank. The reasons of homes are in NEED_REASONS. */
export const RANK_WHY = {
  homes: (n: number) => `${number(n)} ${plural(n, 'home', 'homes')}`,
  plots: 'More homes: place plots',
  land: (what: string) => `More from the land: place a ${what}`,
  noOrder: 'no order to sell it',
  /** All that can be sold is on its way. */
  sells: 'All of it is for sale. Make more',
  nothing: 'Nothing here that a partner buys',
  time: 'Nothing. It takes time.',
};
/** On the stone at the gate, as a stone cutter shortens it. */
export const ON_STONE = ['VICVS', 'FORVM', 'PRAEF', 'MVNIC'];

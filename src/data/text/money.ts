// The words about money: why a price is what it is today.
import type { Good, Need, Partner, Rate, SilverMix, TaxClass } from '../../sim/types';
import type { EventId } from '../events';
import { LOAD } from '../goods';
import { PEOPLE_PER_FLOOR } from '../homes';
import { LENDS, LOANS } from '../lenders';
import { SILVER } from '../silver';
import { number, plural, share, spelled, yearsOf } from './format';
import { MONTH_NAMES, PARTNER_NAMES } from './rules';
import { NEED_NAMES } from './ui';

const month = (n: number) => MONTH_NAMES[(n + 11) % 12];

/** Why the season makes a good cheap or dear. */
const SEASON_SAYS: Partial<Record<Good, { cheap: string; dear: string }>> = {
  grain: { cheap: 'The wheat is in', dear: 'The barns are nearly empty' },
  beans: { cheap: 'The beans are picked', dear: 'The bean sacks are nearly empty' },
  fish: { cheap: 'All boats are out', dear: 'Few boats go out in the cold' },
  pork: { cheap: 'Everybody slaughters now', dear: 'The pigs are still growing' },
  wool: { cheap: 'The sheep are shorn', dear: 'Last spring’s wool is almost spun' },
  wood: { cheap: 'Nobody heats a room', dear: 'Everybody heats a room' },
  cloth: { cheap: 'Nobody wants a thick cloak', dear: 'Everybody wants a cloak' },
  pottery: { cheap: 'At harvest nobody buys plates', dear: 'The spring markets want plates' },
  wine: { cheap: 'Last autumn’s jars are open', dear: 'The old jars are nearly empty' },
  oil: { cheap: 'Last winter’s oil is clear now', dear: 'The old jars are nearly empty' },
};
const NEWS_SAYS: Partial<Record<EventId, string>> = {
  wetHarvest: 'It rained on their wheat.',
  fullBarns: 'Their barns are full.',
  soldiers: 'Soldiers camp there.',
  army: 'Soldiers buy grain there.',
  theirTheatre: 'They build a theatre.',
  games: 'They have guests for the games.',
  otherPlates: 'Another town sends them plates.',
  thanks: 'They remember our last order.',
};

export const PRICE_WORDS = {
  /** The word beside the arrow, for who does not see the arrow. */
  dear: 'Dear',
  cheap: 'Cheap',
  usual: (coins: number) => `Usual ${coins}`,
  /** For a screen reader, in place of the picture. */
  year: (low: number, lowIn: number, high: number, highIn: number) =>
    `The next 12 months: lowest ${low} coins in ${month(lowIn)}, highest ${high} coins in ${month(highIn)}`,
  month: (n: number, coins: number) => `${month(n)}: ${coins} coins`,
  letter: (n: number) => month(n)[0],
  ours: (loads: number) =>
    loads ? `They have ${loads} ${loads === 1 ? 'load' : 'loads'} of ours.` : 'They have none of ours.',
  theirs: (loads: number) =>
    loads
      ? `We took ${loads} ${loads === 1 ? 'load' : 'loads'} from them.`
      : 'We took nothing from them lately.',
  season: (good: Good, isDear: boolean, until: number) => {
    const says = SEASON_SAYS[good];
    return says ? `${isDear ? says.dear : says.cheap}, until the end of ${month(until)}.` : '';
  },
  news: (event: EventId | undefined) => (event && NEWS_SAYS[event]) ?? '',
  building: 'They know that we build.',
  ship: 'It goes by ship, and a ship eats no hay.',
  mercury: 'Mercury has his roof here.',
  guests: 'They were our guests in May.',
  light: 'Our light is on, so they lose fewer ships.',
  /** At which price the order trades. */
  when: 'At which price?',
  sell: { any: 'Any price', usual: 'Usual or better', best: 'Only when dear' },
  buy: { any: 'Any price', usual: 'Usual or less', best: 'Only when cheap' },
  hungry: (months: number) => `With food for less than ${months} months we buy at any price.`,
};

// ---------- taxes ----------
export const TAX_CLASS_NAMES: Record<TaxClass, { name: string; the: string }> = {
  small: { name: 'Small homes', the: 'the small homes' },
  good: { name: 'Good homes', the: 'the good homes' },
  great: { name: 'Great houses', the: 'the great houses' },
};
const the = (of: TaxClass) => TAX_CLASS_NAMES[of].the;
/** On the wall. */
export const TAX_NOTICES = {
  rooms: (of: TaxClass) =>
    `Families in ${the(of)} count their coins. The tax is heavy, and nobody there builds a room.`,
  soon: (of: TaxClass) =>
    of === 'great'
      ? 'The great houses count each month from now on as a bad one. After three they shut rooms.'
      : `Families in ${the(of)} have packed a chest. Next month some of them leave, if the tax stays heavy.`,
  leave: (of: TaxClass) =>
    `The first families from ${the(of)} have gone through the gate. The tax is still heavy.`,
};
/** From when it costs the town people. Nothing on Calm. */
const leaves = (of: TaxClass, from?: number) =>
  from === undefined
    ? ''
    : of === 'great'
      ? ` The houses shut rooms from ${month(from)}.`
      : ` Families leave from ${month(from)}.`;
export const TAX_WORDS = {
  title: 'Taxes',
  rates: { none: 'None', light: 'Light', usual: 'Usual', heavy: 'Heavy' } satisfies Record<Rate, string>,
  people: (n: number) => `${number(n)} people`,
  year: (coins: number) => `${number(coins)} coins a year`,
  /** Below the rates, before somebody chooses Heavy, and in it. */
  before: (of: TaxClass, coins: number, rooms: number, leave?: number) =>
    `Heavy: ${number(coins)} coins more a year. No new rooms from ${month(rooms)}.${leaves(of, leave)}`,
  still: (of: TaxClass, rooms: number, leave?: number) =>
    `No new rooms from ${month(rooms)}.${leaves(of, leave)}`,
  rooms: (of: TaxClass, leave?: number) => `They count their coins, and build no rooms.${leaves(of, leave)}`,
  better: (of: TaxClass, leave?: number) =>
    of === 'great'
      ? `They count their coins, and build no rooms.${leaves(of, leave)}`
      : `They wait with the bath and the cloth.${leaves(of, leave)}`,
  leaving: (of: TaxClass) =>
    of === 'great'
      ? 'After each three bad months a house shuts rooms.'
      : 'They pack. Each month some families leave.',
  spare: 'They have something put by.',
  /** After it. */
  remember: 'They still remember the heavy months.',
  clerk: (houses: number) =>
    houses === 1
      ? 'Heavy needs a clerks’ house with its hands.'
      : `Heavy needs ${number(houses)} clerks’ houses with their hands.`,
  lost: 'No clerk keeps the books, so they pay the usual tax.',
  possible: (homes: number, coins: number) =>
    `${number(homes)} ${homes === 1 ? 'home' : 'homes'} could pay ${number(coins)} coins more a year.`,
  lack: (need: Need) => `Most lack: ${NEED_NAMES[need].toLowerCase()}.`,
  lacks: (need: Need) => `Lacks: ${NEED_NAMES[need].toLowerCase()}`,
  show: 'Show them',
  /** On the panel of a home. */
  homeRooms: 'They remember the heavy tax, and build no rooms now.',
  homeBetter: 'They remember the heavy tax, and wait with everything better.',
  /** On the panel of the clerks' house. */
  books: (floors: number) =>
    `Keeps the tax books of ${number(floors * PEOPLE_PER_FLOOR)} people. Heavy taxes need them.`,
  open: 'Open taxes',
};

// ---------- loans ----------
export const LOAN_NOTICES = {
  missed:
    'The lender stood at the chest and found too little. If it happens again, he takes a part of our taxes himself.',
  holds: `The lender takes ${share(LOANS.takes)} of our taxes now, until he has his coins. No other lender comes for ${yearsOf(LOANS.again)}.`,
  paid: 'The loan is paid. The lender asked for the tablet back, and broke it on his knee.',
  late: (partner: Partner) =>
    `It rained on the wheat of ${PARTNER_NAMES[partner]}. They pay our coins back ${yearsOf(LENDS.late)} later, and the interest in January.`,
  back: (partner: Partner, coins: number) =>
    `${PARTNER_NAMES[partner]} has paid back our ${number(coins)} coins. The driver counted them twice, and so did we.`,
};
export const LOAN_WORDS = {
  borrow: 'Borrow',
  ask: (coins: number) => `Borrow ${number(coins)} coins`,
  plan: (part: number, all: number) =>
    `${number(part)} on the first of each month, for ${yearsOf(LOANS.parts)}. In all ${number(all)} coins.`,
  owe: (coins: number) => `We owe ${number(coins)} coins`,
  part: (part: number, date: string) => `${number(part)} on the first of each month, until ${date}.`,
  missed: `One part is missing. After ${spelled(LOANS.fails - 1)} more the lender takes ${share(LOANS.takes)} of our taxes.`,
  holds: `The lender takes ${share(LOANS.takes)} of our taxes until he has it all.`,
  payAll: (coins: number) => `Pay all ${number(coins)}`,
  again: (date: string) => `No lender comes before ${date}.`,
  less: 'Borrow less',
  more: 'Borrow more',
  lend: 'Lend',
  to: (partner: Partner) => `Lend to ${PARTNER_NAMES[partner]}`,
  sum: (coins: number) => number(coins),
  gives: (interest: number, date: string) =>
    `They pay ${number(interest)} each January, and buy ${share(LENDS.needs - 1)} more from us. All of it comes back in ${date}.`,
  lent: (partner: Partner, coins: number) => `${PARTNER_NAMES[partner]} has ${number(coins)} coins of ours`,
  keeps: (coins: number) => `The chest must keep ${number(coins)} coins.`,
};

// ---------- silver ----------
const WOOD = `${SILVER.needs.wood / LOAD} ${plural(SILVER.needs.wood / LOAD, 'load', 'loads')}`;
export const SILVER_NOTICES = {
  full: (coins: number) =>
    `${number(coins)} silver coins are out, and all of them are silver. The driver bit one, and nodded.`,
  thin: (coins: number) =>
    `${number(coins)} silver coins are out. The copper inside is warm and quiet. Nobody has bitten one yet.`,
  bitten:
    'The baker bit one of our coins, and showed it to the street. From now on everybody asks more for work and goods.',
};
export const SILVER_WORDS = {
  how: 'How much silver?',
  mix: { full: 'Full', quarter: 'A quarter copper', half: 'Half copper' } satisfies Record<SilverMix, string>,
  gives: (coins: number) => `${number(coins)} coins`,
  /** What the chosen mixture means. */
  full: (years: number) => `Partners pay a little more for ${number(years)} years, and ask a little less.`,
  copper: `In ${yearsOf(SILVER.secret)} somebody bites one. Then everybody asks more.`,
  /** The bill: silver, wood and work. */
  costs: (silver: string, coins: number, partner: string) =>
    coins
      ? `${silver} ${silver === '1' ? 'load' : 'loads'} of silver from ${partner}, about ${number(coins)} coins. ${WOOD} of wood.`
      : `The silver is here already. ${WOOD} of wood.`,
  start: 'Strike silver',
  stop: 'Do not strike',
  poor: (coins: number) => `${number(coins)} coins short`,
  out: (coins: number) => `About ${number(coins)} coins of copper are still out there.`,
  asks: (part: number) => `Everybody asks ${number(part)} more for each 100 coins.`,
  back: (coins: number) => `Take them back for ${number(coins)}`,
  name: (date: string) => `Our silver has a good name until ${date}.`,
  gold: 'Gold dust becomes gold pieces here, and brings more.',
  /** Reasons for a price. */
  bite: 'They bite our coins.',
  trust: 'They trust our silver.',
  strikes: 'Strikes silver',
  idle: 'The fire is out',
};

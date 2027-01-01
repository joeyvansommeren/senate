// Words of the panels that every scenario shares. The words of one scenario stand in its own file.
import type { Good } from '../../sim/types';
import { number, plural } from './format';
import { GOOD_NAMES } from './rules';
import { loadsOf } from './ui';

// The people, loads and next count belong to the day of the notice.
export const markCount = (text: string) =>
  text.replace('In Plain homes,', 'Plain or better,').replace('I count again on', 'Next count,');

export const SETTLE_PLOTS = (count: number) => `Keep water and food coming until ${count} homes settle.`;

export const EARLY_COUNT = {
  hold: (done: number, months: number) =>
    `Everything is there. If it stays so for ${months} months, and nobody misses a meal, I count early. Months so far, ${done}.`,
  ready: 'Everything is there, and it stayed. I can count today, or on {lastDay}.',
  task: 'Count now or wait.',
};

export const PLAIN_PLOTS = 'Check streets, water and food. Plain homes hold two floors.';

export const PAY_LOAN = {
  none: 'There is nothing to pay.',
  short: (coins: number) => `You have ${number(coins)} ${plural(coins, 'coin', 'coins')}.`,
  food: (loads: number) => `Only ${loadsOf(loads)} can leave. Bread stays here.`,
  room: (loads: number) => `The granary needs room for ${loadsOf(loads)} of grain.`,
};

/** The short invitation on the title. In newer stories the first card also introduces the town. */
export const SCENARIO_INVITATIONS: Record<string, { line?: string; paragraph: string }> = {
  'the-wedding-ladder': {
    paragraph:
      'Silanus has cut the vine stakes. Gellia has made the lamps. Find room on the hill at Faesulae for the families who will light them. The wedding is four years away. The trees need almost that long.',
  },
  'the-weight-of-a-knot': {
    paragraph:
      'Vettia bit one of our coins. Now she wants to try her scales against ours. Strike your own bronze at Comum or send wool over the pass. Sura asks you to leave his name on the weights.',
  },
  'the-empty-chair': {
    paragraph:
      'The men who served together in Gaul want one more supper with beer. The wine sellers of Comum will pay to have it elsewhere. Crispus has made a chair for one of them.',
  },
  'her-line': {
    paragraph:
      'At Pisae the best wheat grows beside the river. Old Labeo says he once tied his boat to the top of the granary door. You have two winters to find out.',
  },
  'two-hems': {
    paragraph:
      'A gentle first evening in Arretium. Ten homes have food and water. Book the players, make room for two more families and help Polla decide which name to sew on the curtain.',
  },
  'the-white-oar': {
    paragraph:
      'Bassa mends boats at Comum, and the roof over her shed is coming down. Fish can pay for a new one. So can the gold in the stream, if the fish will forgive you.',
  },
  'the-island-cart': {
    paragraph:
      'Join an island to the gate by bridge, by ferry or the long way round. Sabina lent the coins and wants them back. Ofella’s mother only wants to go home.',
  },
  'the-doorstones': {
    paragraph:
      'Neria keeps the keys of a burnt street in Arretium, and only eight of them still open a door. Build the missing houses, cut stone at the quarry and bring the families back.',
  },
  'the-poet': {
    paragraph:
      'Ruso has come from Rome to read in the theatre. Tertia has a room for him opposite the shrine. He takes the shortest road there. The potters would rather he took the other one.',
  },
  'the-second-handle': {
    paragraph:
      'Home again, the potter hears no word about his cups. Everybody talks about the walk to the water. Tertia puts a jar on your table, and the council would like twelve homes to have it shorter.',
  },
  creditor: {
    paragraph:
      'The loan is for 3,500 coins. Cominius knows which six houses will pay him until you get the street back. Nike paints bowls in your town. She has seen another list.',
  },
  'bread-for-rome': {
    line: 'Rome wants 55 loads. Your town has one field.',
    paragraph:
      'Vibia Procula lights three ovens before dawn. Four hundred people wait at her door. She writes to a town small enough to count what it sends away at supper.',
  },
};

export const SCENARIO_TITLE = {
  name: 'Scenarios',
  minutes: ([least, most]: [number, number]) => `${least} to ${most} minutes at normal speed`,
  begin: 'Begin',
  again: 'Begin again',
  won: 'Won',
  /** For a letter that he has won. */
  replay: 'Play again',
};

export const LETTER = {
  /** For a letter that asks nothing. */
  read: 'Go on',
  /** What an answer changes, below its button. */
  coins: (n: number) => `${number(Math.abs(n))} coins`,
  loan: (n: number) => `loan ${number(Math.abs(n))} less`,
  food: (n: number) => `${loadsOf(Math.abs(n))} of food`,
  goods: (n: number, good: Good) => `${loadsOf(n)} of ${GOOD_NAMES[good].toLowerCase()}`,
  families: (n: number) =>
    `${n} ${plural(n, 'family', 'families')}. They need ${n} ${plural(n, 'plot', 'plots')}.`,
};

export const LOAN = {
  title: (name: string) => `Loan of ${name}`,
  left: (coins: number, date: string) => `${number(coins)} coins, before ${date}`,
  pay: (coins: number) => `Pay ${number(coins)}`,
  street: (homes: number, coins: number) =>
    `${homes} ${plural(homes, 'home pays', 'homes pay')} ${number(coins)} coins a month`,
  buy: (coins: number) => `Buy the street: ${number(coins)}`,
  /** On the panel of a home. */
  home: (name: string) => `This home pays its tax to ${name}.`,
  /** In the list of coins. */
  coins: 'Loan',
};

export const SCENARIO_END = {
  months: 'Months',
  people: 'People',
  coins: 'Coins',
  restart: 'Begin again',
};

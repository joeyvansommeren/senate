// The words of a saga that belong to no story: goods that are set aside, and what the sign writer says at the door of an episode.
// Each story brings its own texts in its files.
import type { Good, Kind } from '../../sim/types';
import { LOAD } from '../goods';
import { ASIDE_FOOD, ASIDE_ROOM } from '../sagas/form';
import { number, plural, spelled } from './format';
import { BUILDING_NAMES, GOOD_NAMES } from './rules';
import { exactLoads, loadsOf, months } from './ui';

const small = (good: Good) => GOOD_NAMES[good].toLowerCase();
const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
/** In the middle of a sentence: "food shop", but "temple of Portunus". */
export const buildingCalled = (kind: Kind) =>
  BUILDING_NAMES[kind].replace(/^The /, '').replace(/^./, (first) => first.toLowerCase());
export const SAGA_WORDS = {
  short: (good: Good, loads: number) => `The stores can spare less than ${loadsOf(loads)} of ${small(good)}.`,

  // ---------- setting goods aside ----------
  aside: 'Set aside',
  asideSays: (day = '') =>
    `${day ? `On ${day} these are needed` : 'On the last day of the episode these leave'}. Until then you can take them back.`,
  columns: { good: 'Good', stores: 'In stores', aside: 'Aside' },
  asked: (what: string) => (what === 'food' ? 'Food' : what === 'all' ? 'Loads' : GOOD_NAMES[what as Good]),
  put: 'Put 1 load',
  back: 'Take 1 back',
  putOf: (good: Good) => `Put 1 load of ${small(good)} aside`,
  backOf: (good: Good) => `Take 1 load of ${small(good)} back`,
  nobody: 'Nobody leaves now.',
  notAsked: (good: Good) => `Nobody asked for ${small(good)}.`,
  none: (good: Good) => `No load of ${small(good)} is free in the stores.`,
  food: `${ASIDE_FOOD} months of food stay here. They eat there, and we eat here.`,
  full: `The boat carries ${loadsOf(ASIDE_ROOM)}. Take something back first.`,
  /** In units. */
  atGate: (goods: [Good, number][]) =>
    `Waits at the gate for room in a store: ${goods.map(([good, units]) => `${exactLoads(units)} of ${small(good)}`).join(', ')}.`,
  /** Families who leave. */
  go: (go: number, stay: number) => `${go} people go, ${stay} stay`,
  fewHomes: (homes: number) =>
    `Only ${homes} ${homes === 1 ? 'home has' : 'homes have'} people in them. Somebody has to stay.`,
  noRoomFor: 'The stores have no room for all of it.',
  noRoom: (good: Good) => `No store has room for ${small(good)}.`,

  // ---------- for home ----------
  raft: {
    title: 'For home',
    says: (wood: number) =>
      `From March to October a raft leaves the quay once a month, with what the stores can spare.${wood ? ` ${wood} loads of wood stay here.` : ''}`,
    row: (good: Good, sent: number, of: number) => `${GOOD_NAMES[good]}, ${sent} of ${loadsOf(of)}`,
    noQuay: 'No raft can leave without a quay.',
    site: 'The quay is being built. Give the builders time.',
    noHands: 'Nobody works at the quay. Look at what it needs.',
    winter: 'No raft leaves in winter. The next one goes in March.',
    nothing: (good: Good) => `No ${small(good)} can be spared within reach of the quay.`,
  },
  boatCame: (town: string, goods: [Good, number][]) =>
    `The boat from ${town} is here with ${goods.map(([good, units]) => `${loadsOf(Math.round(units / LOAD))} of ${small(good)}`).join(' and ')}. Our lamp is on her sail.`,

  /** Below the goals. */
  counted: (day: string) => `Until ${day}`,

  broke: 'We owe more than 1,000 coins, and nobody lends us another one.',

  // ---------- what the guide knows more than the file ----------
  offered: (day: string) => `The offering is given. Wait for the feast of ${day}.`,
  feastOver: (day: string) => `The feast of this year is over. An offering counts on ${day}.`,
  /** Below the goal. "again" only where a count comes before that feast. */
  feastOn: (day: string, again: string) =>
    `The feast is on ${day}.${again && ` The count comes again on ${again}.`}`,
  /** "or" is another way to the same goal. */
  missing: (goods: string, or = '') => `Missing: ${goods}${or && `, ${or}`}`,
  orLight: 'or a light that burns',
  /** A goal with a day of its own. */
  before: (day: string) => `Before ${day}`,
  tooShort: (name: string, months: number, left: number) =>
    `The ${name} needs ${months} more ${plural(months, 'month', 'months')}, and I count in ${left}. So it will not be ready this time.`,
  feastLate: (months: number, day: string, goods: string) =>
    `The temple needs ${months} more ${plural(months, 'month', 'months')}. His feast on ${day} comes too soon.${goods ? ` The boat still needs ${goods}.` : ''}`,
  canCount: 'All that I had to count is there. I can do it today, or on the day that I said.',
  countNow: 'Have it counted now, or go on building.',
  part: (n: number, what: string) =>
    `${n} ${what === 'food' || what === 'all' ? 'food' : small(what as Good)}`,
  aboard: (goods: string) => `Open Trade. Set aside ${goods}.`,
  quayFirst: 'Portunus wants a quay that works before he gets a temple.',
  place: (name: string) => `Place a ${name}.`,
  noHands: (name: string) =>
    `Nobody works at the ${name}. Pause another workshop, or place more House plots.`,
  /** He has what this step asks for, and only the day is missing. */
  waitFor: (month: string) => `Enough people live here. Wait for ${month}.`,
  /** In the other town, below the thanks and on its letter. */
  homeWaits: (day: string) => `Home waits until you come back. It is ${day} there.`,
  homeTown: 'The town at home',
  turned: 'One goal is gone from the list, and another one stands there. Look at the goals.',
  /** The old one was reached before. */
  turnedDone: 'A new goal stands in the list. Look at the goals.',
  owes: (n: number) => `The town owes ${number(n)} ${plural(n, 'coin', 'coins')}.`,
  cartComes: (partner: string) => `The order is on. Wait for the next cart from ${partner}.`,
  orderKeeps: (kept: number, there: number, good: Good) =>
    `The order is on. It keeps ${loadsOf(kept)} of ${small(good)} here, and you have ${there}. ${kept ? 'Keep less, or catch more.' : 'Catch more.'}`,
  /** A month that counts against "Hunger". */
  hungry: {
    far: 'One home ate nothing this month. No seller of a Food shop passes its door.',
    empty: 'One home ate nothing this month. The seller came with an empty basket.',
    last: 'One more hungry month, and that goal is gone.',
    gone: 'That was one hungry month too many. The goal is gone.',
  },
  goalGone: 'No goal asks for this now. What it gives the town still counts.',
  /** Beside "Back to 1 January", where that is too little. */
  leaves: (n: number) => `Only ${months(n)} before the count`,

  // ---------- at the door of an episode ----------
  coins: (coins: number) =>
    `There were fewer coins than we need. I found enough to make it ${coins}. Do not ask where.`,
  year: 'Half of the houses are empty. I give us a year more.',
  lost: (name: string) => `There is no ${name} here. I looked twice.`,
  unfinished: (name: string) =>
    `The ${name} is not finished. I have painted its name already, and that was early.`,
  /** "why" is what the builders wait for: "Waits for 6 loads of clay". */
  grows: (name: string, why: string) =>
    `The ${name} is being built. ${why ? `${why}.` : 'Give the builders time.'}`,
  goOn: (name: string) => `Click the ${name}. Start its next stage.`,
  /** The words on its button, and the name of the stage. */
  begin: (name: string, stage: string) => `Click the ${name}. Begin this stage: ${stage}.`,
  cannot: (name: string, why: string) => `The ${name} cannot go on yet. ${why.replace(/\.$/, '')}.`,
  buy: (good: Good) => `Buy ${small(good)} under Trade.`,
  build: (name: string) => `Place a ${name}. This episode counts on it.`,
  noPlace: (name: string) => `There is no free ground for a ${name} here.`,
  /** At the door to the town up the river. */
  noMole:
    'Marcus will send us a mole by river, and no open water by the shore has room for it. Keep a place free that a street can reach.',
  saveFirst: 'You can leave your town when it is saved.',
  noRoad: 'No street joins a home to the gate. Whoever comes would stand in the field.',
  ruined: 'Nobody lives here now.',
  noHome: 'Your own town does not open any more.',
  /** He opens his own town, and is still in the other one. */
  two: {
    title: 'You are in another town now',
    says: 'This one waits until you come home from there.',
    there: (episode: string) => `Go on with ${episode}`,
    here: 'Go on here',
    aside: 'The other town is put aside',
  },
  /** The town for who has none. Never with a word of blame. */
  ready: 'Our town',
  readySays: 'I can tell the next part in another town. It has the same river and the same people.',
  /** On its letter, as long as some episodes are still to come. */
  here: (here: number, all: number) =>
    `${capital(spelled(here))} of ${spelled(all)} episodes are here. The others follow.`,
  /** The sign writer, at the end of the last one that is here. */
  wet: (more: number) =>
    `${more === 1 ? 'One more part belongs' : `${capital(spelled(more))} more parts belong`} on this wall. The plaster is still wet, so I keep the brush and wait.`,
  free: 'Play on as a free town',
  noDebt: 'Begins at 0 coins',
  /** The clock stands: the next episode begins on this day. */
  waits: 'It is the first of March. The next part begins today, so I let no day pass before you are ready.',
  waitsFor: 'Look around as long as you like. Then begin the next episode.',
  beside: 'Next episode',
  /** Back to the first day of this episode, or of the whole saga. */
  again: (episode: string) => `Again: ${episode}`,
  fromStart: 'From the first episode',
  notOver: 'This episode is not over.',
  notHere: 'Another road was chosen.',
};

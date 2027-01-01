// The words of a saga that belong to no story: goods that are set aside, and what the sign writer says at the door of an episode.
// Each story brings its own texts in its files.
import type { Good, Kind } from '../../sim/types';
import { ASIDE_FOOD, ASIDE_ROOM } from '../sagas/form';
import { spelled } from './format';
import { BUILDING_NAMES, GOOD_NAMES } from './rules';
import { exactLoads, loadsOf, months } from './ui';

const small = (good: Good) => GOOD_NAMES[good].toLowerCase();
const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
/** In the middle of a sentence: "food shop", but "temple of Portunus". */
export const buildingCalled = (kind: Kind) =>
  BUILDING_NAMES[kind][0].toLowerCase() + BUILDING_NAMES[kind].slice(1);
export const SAGA_WORDS = {
  short: (good: Good, loads: number) => `The stores can spare less than ${loadsOf(loads)} of ${small(good)}.`,

  // ---------- setting goods aside ----------
  aside: 'Set aside',
  asideSays: 'On the last day of the episode these leave. Until then you can take them back.',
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

  /** Below the goals. */
  counted: (day: string) => `Until ${day}`,

  broke: 'We owe more than 1,000 coins, and nobody lends us another one.',

  // ---------- what the guide knows more than the file ----------
  offered: (day: string) => `The offering is given. Wait for the feast of ${day}.`,
  feastOver: (day: string) => `The feast of this year is over. An offering counts on ${day}.`,
  cartComes: (partner: string) => `The order is on. Wait for the next cart from ${partner}.`,
  orderKeeps: (kept: number, there: number, good: Good) =>
    `The order is on. It keeps ${loadsOf(kept)} of ${small(good)} here, and you have ${there}. ${kept ? 'Keep less, or catch more.' : 'Catch more.'}`,
  /** The first month that counts against "Hungry months". */
  hungry: {
    far: 'One home ate nothing this month. No seller of a Food shop passes its door. I wrote down one hungry month.',
    empty:
      'One home ate nothing this month. The seller came with an empty basket. I wrote down one hungry month.',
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
  build: (name: string) => `Place a ${name}, and finish what it had.`,
  noPlace: (name: string) => `There is no free ground for a ${name} here.`,
  noRoad: 'No street joins a home to the gate. Whoever comes would stand in the field.',
  ruined: 'Nobody lives here now.',
  /** On its letter, as long as some episodes are still to come. */
  here: (here: number, all: number) =>
    `${capital(spelled(here))} of ${spelled(all)} episodes are here. The others follow.`,
  /** The sign writer, at the end of the last one that is here. */
  wet: (more: number) =>
    `${more === 1 ? 'One more part belongs' : `${capital(spelled(more))} more parts belong`} on this wall. The plaster is still wet, so I keep the brush and wait.`,
  free: 'Play on as a free town',
  noDebt: 'The chest begins at 0 coins',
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

import { LOAD } from '../goods';
import { number, plural } from './format';

/** Half loads are exact enough for a field. */
const loads = (units: number) => {
  const n = Math.round((units * 2) / LOAD) / 2;
  return n ? `${n} ${plural(n, 'load', 'loads')}` : 'a little';
};
const plus = (units: number) => (units * 4 < LOAD ? 'a little more' : `+${loads(units)}`);

// The field trough takes ditch water. The street trough in beauty.ts has a pipe from a tower.
export const FIELD_NAMES = {
  ditch: 'Ditch',
  intake: 'Water intake',
  fieldTrough: 'Field trough',
  vegetables: 'Vegetables',
  drainedLand: 'Drained land',
};

export const FIELD_LINES: Record<keyof typeof FIELD_NAMES, string> = {
  ditch: 'A ditch costs 4 coins a tile and wets 3 tiles on each side.',
  intake: 'A river or a lake always fills it. An aqueduct fills it with spare water.',
  fieldTrough: 'With water in the trough, sheep need 8 tiles of meadow instead of 16.',
  vegetables: 'Cook these with fish, bread or beans. They keep for 2 months.',
  drainedLand: 'You can sow grain where the reeds grew.',
};

/** A refusal has at most six words. The panel or the note sets no full stop. */
export const FIELD_WORDS = {
  planks: 'Lay planks',
  dig: 'Dig the ditch',
  drain: 'Drain the marsh',
  closed: 'You cannot dig here',
  bank: 'Begin beside fresh water',
  slope: 'Water does not run uphill',
  taken: 'Something stands in the way',
  under: 'Cross the street straight',
  line: 'Drag on to your field',
  money: 'Too few coins',
  marsh: 'Draining the marsh costs us reeds, ducks and a place to gather salt later.',
  trough: 'Put it beside a ditch',
  cross: 'Cross the ditch straight',
};

/** The one line beside a ditch that is not dug yet. */
export const FIELD_SAYS = {
  noCrop: 'Only crops use this water. Sow some on the land with drops.',
  less: 'No gain here. The ditch takes too many crops.',
  fields: (tiles: number, units: number, people: number) =>
    `${tiles} ${tiles === 1 ? 'tile gives' : 'tiles give'} ${loads(units)} more each year${people ? `, feeds ${number(people)}` : ''}.`,
  /** In a dry spring, before the other line. */
  saves: (units: number) => `Saves ${loads(units)} from the dry spring now.`,
};

const DITCH_TREES = 'Trees';
/** The card beside a ditch in the hand. */
export const DITCH_CARD = {
  label: 'A ditch here',
  begin: 'Begin at the water and drag to your fields',
  coins: (n: number) => `${number(n)} ${plural(n, 'coin', 'coins')}`,
  planks: (n: number) => `with planks on ${number(n)} ${plural(n, 'street', 'streets')}`,
  /** Above a field. */
  more: plus,
  /** Below what the fields gain: nothing else makes this land possible for them. */
  greens: 'Vegetables can grow here then.',
  sow: 'This marsh dries in a year. Then you can sow grain here.',
  marsh: (tiles: number) => `Dries ${number(tiles)} ${plural(tiles, 'tile', 'tiles')} of marsh`,
  flocks: (n: number) => `${number(n)} ${plural(n, 'herd loses', 'herds lose')} meadow`,
  /** Water makes leaves, and no fruit. */
  drowns: (what: string, n: number) => `${number(n)} ${what} ${plural(n, 'bears', 'bear')} less on wet land`,
  ask: 'The reeds and the ducks go, and they do not come back. In a year you can sow grain here.',
  short: (n: number) => `${number(n)} ${plural(n, 'coin', 'coins')} short`,
  /** "The farm is in the way" */
  inWay: (what: string) => `${what} ${what === DITCH_TREES ? 'are' : 'is'} in the way`,
  the: 'The',
  trees: DITCH_TREES,
  rock: 'A rock',
  ditch: 'Another ditch',
  garden: 'A garden',
  drainThis: 'Drain this marsh?',
  drain: (coins: number) => `Drain for ${number(coins)} ${plural(coins, 'coin', 'coins')}`,
  /** A street over a ditch that is there. */
  over: (coins: number) => `${number(coins)} ${plural(coins, 'coin', 'coins')} with planks over the ditch`,
  remove: 'Fills the whole ditch',
  dries: (tiles: number) =>
    `Fills the whole ditch. Vegetables on ${number(tiles)} ${plural(tiles, 'tile', 'tiles')} lose their water`,
};
export const TROUGH_TIP = {
  begin: 'Put it on a white tile',
  none: 'No sheepfold stands near a ditch',
  helps: (coins: number, tiles: number, usual: number) =>
    `${coins} coins. This flock then needs ${tiles} tiles of meadow, not ${usual}`,
  alone: 'No sheepfold touches this place',
};

/** The panel of a ditch or a trough that is there. */
export const DITCH_PANEL = {
  full: 'Full of water.',
  dry: 'No water comes in. The aqueduct has none to spare.',
  still: 'No water comes in. The wheel stands still.',
  rests: 'The wheel rests until March, and so does the ditch.',
  gone: 'No water comes in. The wheel is gone.',
  wheel: 'Show me',
  troughs: (n: number) => `${number(n)} ${plural(n, 'trough', 'troughs')}`,
  more: (units: number) => `${plus(units)} a year`,
  flock: 'Flocks need less meadow',
  noCrop: 'No crop drinks from it yet.',
  crop: (crop: string, tiles: number) => `${crop}, ${number(tiles)} ${plural(tiles, 'tile', 'tiles')}`,
  /** Vegetables live only from this water, so all of it counts. */
  all: (units: number) => `${loads(units)} a year`,
  troughFull: 'Water in the trough.',
  troughDry: 'The trough is empty.',
  remove: 'Remove',
};

/** The water wheel in the hand, and its panel. */
export const WHEEL = {
  coins: (n: number) => `${number(n)} ${plural(n, 'coin', 'coins')}`,
  wages: (n: number) => `Wages: ${number(n)} a year.`,
  withStreet: (tiles: number) => `with ${number(tiles)} ${plural(tiles, 'tile', 'tiles')} of street`,
  /** On a good place. */
  lifts: 'Its ditch waters the higher land behind it.',
  /** Everywhere else, also over the river and over a field: only one thing helps. */
  begin: 'Put it on a white place',
  farm: 'Needs a farmhouse near the river',
  none: 'No high bank near a farmhouse',
  short: (n: number) => `${number(n)} ${plural(n, 'coin', 'coins')} short`,
  works: 'It lifts water into the ditch.',
  rests: 'It rests until March, and nobody is paid.',
  noDitch: 'No ditch begins here yet, so nobody gains from it.',
  dig: 'Dig a ditch',
  hands: 'Hands',
};

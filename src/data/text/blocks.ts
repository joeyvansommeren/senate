// The words of Copy, which takes one building or a whole block, and of the districts of the town.
import type { Kind } from '../../sim/types';
import { number, plural } from './format';

export const BLOCK = {
  crossing: 'A bridge',
  round: 'Round',
  street: 'Street',
  fixed: 'Stays here',
  unneeded: 'No home asks for it',
  broken: 'Needs a whole street',
  far: 'Too many steps',
  field: 'Needs farmland',
  crop: 'Some of it cannot grow here',
  duplicate: 'Already here',
  empty: 'Nothing fits here',
  short: (coins: number) => `${coins} coins short`,
};

export const DISTRICT = {
  off: 'Districts are closed',
  name: 'Use letters and numbers, at most 32.',
  used: 'Another district has this name.',
  ground: 'First drag over some ground that has no name yet.',
  allDrink: 'All homes have a fountain near.',
  noWell: 'No well stands near these homes. Place a fountain.',
  noWater: 'No water left for a fountain.',
  noBed: 'No home waits only for a garden.',
  noRoom: 'One bed is not enough here. Plant a garden.',
};

/** One of a kind in the middle of a sentence, and more of them. */
const COUNTED: Partial<Record<Kind, [one: string, more: string]>> = {
  plot: ['a home', 'homes'],
  food: ['a food shop', 'food shops'],
  goods: ['a pottery shop', 'pottery shops'],
  watch: ['a watch post', 'watch posts'],
  yard: ["a builders' yard", "builders' yards"],
  well: ['a well', 'wells'],
  fountain: ['a fountain', 'fountains'],
  shrine: ['a shrine', 'shrines'],
  baths: ['baths', 'baths'],
  largeBaths: ['large baths', 'large baths'],
  store: ['a store', 'stores'],
  granary: ['a granary', 'granaries'],
  farm: ['a farm', 'farms'],
  farmhouse: ['a farmhouse', 'farmhouses'],
  beans: ['a bean field', 'bean fields'],
  quarry: ['a quarry', 'quarries'],
  brickyard: ['a brickyard', 'brickyards'],
};
const counted = (kind: Kind, n: number) => {
  const [one, more] = COUNTED[kind] ?? ['a building', 'buildings'];
  return n === 1 ? one : `${number(n)} ${more}`;
};
const upper = (words: string) => words[0].toUpperCase() + words.slice(1);
const listed = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
const homes = (n: number) => `${number(n)} ${plural(n, 'home', 'homes')}`;

export const BLOCK_TOOL = {
  /** With an empty frame. */
  frame: 'Drag around a block, or click one building',
  /** "3 homes, a well and a food shop". Homes come first, and streets go without saying. */
  holds: (kinds: [kind: Kind, n: number][], pieces: number, roads: number, fields = 0) => {
    const words = kinds.map(([kind, n]) => counted(kind, n));
    if (fields) words.push(`${number(fields)} ${plural(fields, 'tile', 'tiles')} of crops`);
    if (pieces) words.push('its gardens');
    if (!words.length) return roads ? 'Only streets' : '';
    return upper(listed(words));
  },
  none: 'Nothing here to copy',
  stays: (what: string) => `${what}: that stays here`,
  turn: 'Turn',
  coins: (n: number) => `${number(n)} ${plural(n, 'coin', 'coins')}`,
  also: (goods: string[]) => `and ${listed(goods)}`,
  short: (n: number) => `${number(n)} coins short`,
  /** What does not fit, with the reason from the rules. */
  out: (kinds: [kind: Kind, n: number][], why: string) => {
    const isOne = kinds.length === 1 && kinds[0][1] === 1;
    const what = upper(listed(kinds.map(([kind, n]) => counted(kind, n))));
    return `${what} ${isOne ? 'stays' : 'stay'} out. ${why}`;
  },
  lost: (n: number) => `No street from the gate to ${homes(n)}`,
  dry: (n: number) => `No water for ${homes(n)}`,
  hungry: (n: number) => `No Food shop’s round for ${homes(n)}`,
  changed: 'Something changed here. Click again to build',
};

export const QUARTER = {
  empty: 'Name a part of the town to see how it goes there.',
  well: 'All is well in each district.',
  worst: (name: string, what: string) => `${name}: ${what}.`,
  name: 'Name',
  people: 'People',
  misses: 'What most of them miss',
  nothing: 'Nothing',
  nobody: 'Nobody lives here',
  draw: 'Draw a district',
  suggest: 'Propose one',
  noSuggestion: 'No other homes share their water or their shop.',
  tents: (n: number) => `${number(n)} people in tents`,
  hungry: (n: number) => `${number(n)} ${plural(n, 'home has', 'homes have')} no food`,
  want: (n: number, what: string) => `${homes(n)} ${plural(n, 'wants', 'want')} ${what}`,
  /** The facts of an open row. */
  food: 'Food at home',
  months: (n: number) => `${n} ${plural(n, 'month', 'months')}`,
  surroundings: 'Surroundings',
  warm: 'Warm roofs',
  /** What it does and for how many homes, before anybody pays. */
  fountains: (n: number, served: number) =>
    `${n === 1 ? 'A well becomes a fountain' : `${number(n)} wells become fountains`}, for ${homes(served)}`,
  beds: (n: number, served: number) =>
    `${n === 1 ? 'A herb bed' : `${number(n)} herb beds`}, and ${homes(served)} ${plural(served, 'becomes', 'become')} Pleasant`,
  pay: (n: number) => `Pay ${number(n)} ${plural(n, 'coin', 'coins')}`,
  change: 'Name and ground',
  remove: 'Take the name away',
  /** The small panel with the brush. */
  brush: 'Drag to add ground. With Shift you take it away.',
  tiles: (n: number) => `${number(n)} ${plural(n, 'home', 'homes')} in it`,
  save: 'Save',
  cancel: 'Cancel',
};

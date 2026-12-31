import type { FieldCrop } from '../../sim/types';
import { PEOPLE_PER_FLOOR } from '../homes';
import { number, plural } from './format';
import { MONTH_NAMES } from './rules';

/** A floor eats one share a month. Count only floors fed for the whole year. */
export const fedForYear = (units: number) => Math.floor(units / MONTH_NAMES.length) * PEOPLE_PER_FLOOR;

// The words of the farmhouses and their fields.
export const CROP_NAMES: Record<FieldCrop, string> = {
  barley: 'Barley',
  beans: 'Beans',
  wheat: 'Wheat',
  millet: 'Millet',
  vegetables: 'Vegetables',
};
export const CROP_LINES: Record<FieldCrop, string> = {
  barley: 'Cut in June. For poor land. Homes without bread cook it.',
  beans: 'Sown in November and picked in May. Winter work needs only four people.',
  wheat: 'Cut in June and July. A large field needs help from the town.',
  millet: 'Cut in August and September, when the wheat is in.',
  vegetables: 'Only on wet land. Picked each month until November.',
};
export const FARM_LINES = {
  farmhouse: 'Ten people work up to 40 tiles around it. In winter four are enough.',
  pump: 'Two people tread it. It lifts water one level, for a ditch.',
};
/** The answers to the baker. */
export const LOAF_WORDS = { yes: 'Half barley', no: 'Only wheat' };
export const FIELD_WORDS = {
  closed: 'This town has farms of the old kind',
  nothing: 'Drag over the land to sow',
  taken: 'Something stands here',
  soil: 'Nothing grows here',
  house: 'Too far from a farmhouse',
  hands: 'No free hand near',
  water: 'Needs wet land',
  money: 'Too few coins',
  same: 'It grows here already',
  empty: 'No crops around the farmhouse',
  idle: 'No crop needs work now',
  dry: 'Its beds have no water',
};

/** The brush, the list of crops beside the tools, and the notes at the mouse. */
export const FIELD_TOOL = {
  name: 'Fields',
  farm: 'The farm',
  /** Tiles that its people work, and how many they can. */
  count: (tiles: number, most: number) => `${tiles} of ${most}`,
  full: 'Hands are full',
  wet: 'On wet land',
  coins: (n: number) => `${number(n)} ${plural(n, 'coin', 'coins')}`,
  /** "June: 7.5 loads, feeds 120". Loads alone mean nothing to somebody who begins. */
  harvest: (when: string, loads: string, people: number) =>
    `${when}: ${loads}${people ? `, feeds ${number(people)}` : ''}`,
  /** After a first harvest that was sown late. */
  later: (loads: string, people: number) =>
    `Then ${loads} a year${people ? `, feeds ${number(people)}` : ''}`,
  /** Its season is nearly over, and its people come all the same. */
  late: (people: number, month: number) =>
    `Too late for this harvest. ${number(people)} people are paid until ${MONTH_NAMES[month - 1]}.`,
  when: (month: number, isNextYear: boolean) => `${MONTH_NAMES[month - 1]}${isNextYear ? ' next year' : ''}`,
  yearly: 'Each year',
  first: (crop: string, when: string) => `${crop} in ${when}`,
  clear: (tiles: number) => `Clear ${tiles} ${plural(tiles, 'tile', 'tiles')}`,
  /** What grew there is lost. */
  loses: (crops: string[]) => `Young ${crops.join(' and ').toLowerCase()} go`,
  /** Under a new street: "4 tiles of wheat and 2 of beans go". */
  goes: (crops: [crop: string, tiles: number][]) =>
    `${crops
      .map(([crop, n], i) => `${n} ${i ? '' : `${plural(n, 'tile', 'tiles')} `}of ${crop.toLowerCase()}`)
      .join(' and ')} ${crops.length === 1 && crops[0][1] === 1 ? 'goes' : 'go'}`,
  /** Over a farmhouse with Remove in the hand. */
  leaves: (alone: number, taken: number) =>
    `Nobody works ${alone} ${plural(alone, 'tile', 'tiles')} then.${taken ? ` A neighbour takes ${taken}.` : ''}`,
  /** Before he sows barley: who eats it here. */
  barley: 'Homes without bread cook it. Bakers take it only in need.',
  brewer: (loads: number) => `The brewer takes up to ${loads} loads a year.`,
  tooMuch: 'More than the town uses.',
  /** On the panel. */
  /** Why a harvest is far smaller than the land could give. */
  lacks: {
    hands: 'Too few free people',
    street: 'No street to the homes',
    way: 'Far from a granary',
    water: 'The beds are dry',
    rain: 'A dry spring',
    time: 'Too much for its months',
  },
  free: 'Free hands',
  forTiles: (n: number) => (n ? `for ${n} ${plural(n, 'tile', 'tiles')}` : 'none'),
  helpers: (month: number) => `From the town in ${MONTH_NAMES[month - 1]}`,
  people: (n: number) => `${n} people`,
  lay: 'Lay fields',
  sow: (crop: string) => `Sow ${crop.toLowerCase()}`,
  crop: (crop: string, tiles: number) => `${crop}, ${tiles} ${plural(tiles, 'tile', 'tiles')}`,
  begin: 'Drag to sow. A click sows one tile',
};
/** For who cannot see the twelve small months. */
export const YEAR_WORDS = {
  letters: 'JFMAMJJASOND',
  work: 'Work',
  reap: 'Harvest',
  later: 'Harvest in later years',
  idle: 'No work',
  list: (what: string, months: number[]) => `${what}: ${months.map((m) => MONTH_NAMES[m - 1]).join(', ')}`,
};

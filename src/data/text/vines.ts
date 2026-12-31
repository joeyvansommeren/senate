// The words of the presses, the vines and the olive trees.
import type { Plant } from '../../sim/types';
import { number, plural } from './format';
import { MONTH_NAMES } from './rules';

export const PLANT_NAMES: Record<Plant, string> = { vine: 'Vines', olive: 'Olive trees' };
export const LAMP_WINDOW = {
  bare: 'A vine or olive tree with a press must touch one wall.',
  waiting: 'A branch reaches the window. The family still needs to settle.',
  counted: 'This window counts for the wedding lamps.',
};
export const WEDDING_SETTLING =
  'Windows, {lampHomes} of 6. Allow 4 quiet months at Plain or better. Check each home for water and food.';
export const WEDDING_TRADE = {
  stone: {
    say: 'The Quarry can pay for grain while the trees grow. Open Stone in Goods and trade.',
    task: 'Choose Sell to Cortona. Set Keep at home to 0.',
  },
  grain: {
    say: 'Open Grain in Goods and trade. Pisae sells us grain while the trees grow.',
    task: 'Choose Buy from Pisae. Set Buy when under to 9.',
  },
  reserve: (good: string) => ({
    say: `The cart can take the wedding ${good}. We need 2 loads in the Store.`,
    task: `Open Goods and trade. Set Keep at home to 2 for ${good}.`,
  }),
};
export const WEDDING_PLANTING = {
  winePress: {
    firstSpring: 0,
    good: 'wine',
    late: 'New vines have one harvest that opens in time. Look for 20 vines on dry hillside.',
    short: 'These vines cannot give us 2 loads in time. The last autumn’s wine opens after the wedding.',
    task: 'Add a Wine press uphill by March 23 BCE.',
    missed: 'We are short of wine. New vines are too late. The last autumn’s jars open after the wedding.',
  },
  olivePress: {
    firstSpring: 2,
    good: 'oil',
    late: 'New trees have one winter to give us oil. Look for 20 trees on dry hillside.',
    short: 'These trees cannot give us 2 loads in time. New trees have one winter left to bear.',
    task: 'Add an Olive press uphill by May 23 BCE.',
    missed: 'We are short of oil. New trees are too late. They need 30 months before the November picking.',
  },
  recover: 'For a fresh start, open the letter on the Title screen.',
  restore: 'Put a press by older plants or Undo a recent removal.',
} as const;
export const PRESS_LINES = {
  winePress: 'Five people press the grapes of up to 20 vines, three tiles away at most.',
  olivePress: 'Five people press the olives of up to 20 trees, three tiles away at most.',
};
/** A refusal has at most six words and no full stop. */
export const GROVE_WORDS = {
  closed: 'This town has no presses',
  nothing: 'Drag over the hill to plant',
  taken: 'Something stands here',
  soil: 'Nothing grows here',
  press: { vine: 'No wine press near', olive: 'No olive press near' },
  hands: 'No free hand near',
  money: 'Too few coins',
  same: 'It grows here already',
  empty: 'No plants around the press',
  young: 'The plants are still young',
  idle: 'Nothing to do before the season',
};
/** The brush, the press in the hand, and the panel. */
export const GROVE_TOOL = {
  when: (month: number, years: number) =>
    `${MONTH_NAMES[month - 1]}${years === 1 ? ' next year' : years ? ` in ${years} years` : ''}`,
  /** "September next year: 2 loads", as the farm says it. */
  first: (when: string, loads: string) => `${when}: ${loads}`,
  later: (loads: string) => `Then ${loads} a year`,
  /** "3 olive trees" without its number. */
  count: (plant: Plant, n: number) =>
    plant === 'vine' ? plural(n, 'vine', 'vines') : plural(n, 'olive tree', 'olive trees'),
  short: (n: number) => `${number(n)} ${plural(n, 'coin', 'coins')} short`,
  /** What the wait costs. It never forbids: "too" goes before it. */
  wait: (plant: Plant, when: string, coins: number) =>
    `First ${plant === 'vine' ? 'wine' : 'oil'} in ${when}. Until then ${number(coins)} coins go out.`,
  noBread: 'Too early: we have no bread yet.',
  noReserve: (left: number) =>
    left > 0
      ? `Too early: only ${number(left)} ${plural(left, 'coin', 'coins')} would stay.`
      : 'Too early: the chest would not last.',
  /** A new press beside old plants that nobody tends. */
  takes: (n: number, plant: Plant) =>
    plant === 'vine'
      ? `It takes ${n} old ${plural(n, 'vine', 'vines')}`
      : `It takes ${n} old ${plural(n, 'olive tree', 'olive trees')}`,
  onHill: (n: number, all: number) => (n === all ? 'All on the hill' : `${n} of ${all} on the hill`),
  clear: (n: number) => `Remove ${n} ${plural(n, 'plant', 'plants')}`,
  /** Before somebody removes it. */
  age: (plant: Plant, years: number) => {
    const what = plant === 'vine' ? 'This vine' : 'This olive tree';
    return years
      ? `${what} is ${number(years)} ${plural(years, 'year', 'years')} old.`
      : `${what} is not a year old.`;
  },
  /** A press with Remove over it. */
  leaves: (n: number) => `Nobody tends ${n} ${plural(n, 'plant', 'plants')} then`,
  people: {
    vine: 'One tends the vines from February to June. All five pick in September and October.',
    olive: 'One prunes the trees in March. All five pick from November to January.',
  },
  oldest: 'The oldest',
  years: (n: number) => (n ? `${number(n)} ${plural(n, 'year', 'years')}` : 'under a year'),
  next: 'Next harvest',
  gives: 'It gives',
  /** Wine in closed jars. */
  closed: 'Opens in April',
  plant: { vine: 'Plant vines', olive: 'Plant olive trees' },
};

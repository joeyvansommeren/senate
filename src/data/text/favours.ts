// The words of the favours in data/favours.ts. The four people are invented, and the same on each map.
import type { Favour, FavourId } from '../../sim/types';
import { PIECES } from '../beauty';
import { COLD_KILNS, DOORS, TABLE } from '../favours';
import { number, plural } from './format';
import { MONTH_NAMES } from './rules';

const month = (n: number) => MONTH_NAMES[(n + 11) % 12];

interface FavourWords {
  /** Who asks, and what he does all day. */
  name: string;
  who: string;
  /** What it is in a few words, for the line on the panel and in the book. */
  short: string;
  /** On the panel: his reason, what counts, and what the town gives up for it. "due" is a month of the year. */
  says: string;
  what: (favour: Favour, due: number) => string;
  costs: string;
  /** How far it is. */
  so: (now: number, favour: Favour) => string;
  /** On the stone that the town may put up. */
  honour: string;
}
export const FAVOUR_WORDS: Record<FavourId, FavourWords> = {
  table: {
    name: 'Caesia',
    who: 'cooks for the street.',
    short: 'Three foods on one counter',
    says: '“The children name the dish before the lid is off.”',
    what: ({ wants }) => `Keep her shop staffed, with ${TABLE.foods} kinds of food, for ${wants} months.`,
    costs: 'Gaps are fine.',
    so: (now, { wants }) => `${now} of ${wants} months with ${TABLE.foods} foods`,
    honour: 'Caesia’s third supper',
  },
  winter: {
    name: 'Ancharius',
    who: 'keeps the granary keys.',
    short: 'Food for the winter',
    says: '“I was six in the bad winter. I still count sacks at night.”',
    what: ({ wants }) => `Have food for ${wants} months on 1 December.`,
    costs: '',
    so: (now, { wants }) => `Food for ${Math.floor(now)} of ${wants} months`,
    honour: 'the winter Ancharius slept',
  },
  doors: {
    name: 'Salvia',
    who: 'came with the first carts.',
    short: 'Room for thirty people',
    says: '“My three sisters each want a door like mine.”',
    what: ({ wants }, due) => `Have ${number(wants)} people in the town before 1 ${month(due)}.`,
    costs: '',
    so: (now, { wants }) => `${number(now)} of ${number(wants)} people`,
    honour: 'Salvia’s sisters',
  },
  kilns: {
    name: 'Manius',
    who: 'carries wood to the kilns.',
    short: 'Cold kilns in August',
    says: '“My daughter marries in August. I should like to see her.”',
    what: ({ state }) => {
      const august = month(COLD_KILNS.month);
      const task = `Pause every Kiln through ${august}.`;
      return state === 'asked' ? `${task} Answer before 1 ${august}.` : task;
    },
    costs: 'Our own may burn.',
    so: (now) => (now ? `${now} ${plural(now, 'kiln to pause', 'kilns to pause')}` : 'All kilns are paused'),
    honour: 'a wedding without smoke',
  },
};

interface FavourLines {
  asked: (favour: Favour, due: number) => string;
  done: string;
  missed: string;
  /** On the day on which it begins to count. */
  begins?: string;
}
/** What the sign writer paints. */
export const FAVOUR_LINES: Record<FavourId, FavourLines> = {
  table: {
    asked: () =>
      'Caesia sells two kinds of supper. She asks for twelve months with a third. The months can have gaps.',
    done: 'Caesia counted twelve months with three foods. Today the children ask what else she can make.',
    missed: 'Caesia marked each month with three foods. Some marks are missing. She puts the chalk down.',
  },
  winter: {
    asked: ({ wants }) => `Ancharius asks us to keep food for ${wants} months in town on 1 December.`,
    done: 'December. We have the food we promised. Ancharius counted the sacks once and went to bed.',
    missed: 'December. We have less food than we promised. Ancharius counts the sacks again.',
  },
  doors: {
    asked: (_favour, due) =>
      `Salvia has sisters who look for a home. She asks if there is room for ${DOORS.people} people more before 1 ${month(due)}.`,
    done: 'There is room for Salvia’s sisters. They took three doors in one street, and talk across it.',
    missed: 'Salvia’s sisters found doors in another town. She will visit them after the harvest.',
  },
  kilns: {
    asked: () =>
      'Manius carries wood to the kilns. His daughter marries in August. He asks us to pause every Kiln that month.',
    begins: 'August. Keep every Kiln paused, and Manius can put his axe away.',
    done: 'August is over, and nobody coughed at the wedding. The kilns may burn again.',
    missed: 'One kiln was left open in August. Manius took his axe to the wedding.',
  },
};

/** On the panel of the sign writer and on the page Goals and council. */
export const FAVOUR = {
  asks: (id: FavourId) => `${FAVOUR_WORDS[id].name} asks a favour`,
  yes: 'Yes',
  no: 'No',
  today: 'Now',
  tableShop: 'Bread, barley and grain count as one.',
  tableWinter: 'Partner carts stop after November. They return in March.',
  for: (name: string) => `${name} asked for it.`,
  /** Under the answers. */
  free: `Then you may buy one Memorial for ${PIECES.trophy.coins} coins.`,
  monthsLeft: (n: number) => (n < 1 ? 'The last days' : `${n} ${plural(n, 'month', 'months')} left`),
  open: 'Read more',
  shop: 'Her shop',
};

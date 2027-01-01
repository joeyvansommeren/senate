// Two streets, one square. Count the plots from the vote. Only let the family speak if it still lives there.

import type { Street } from '../../sim/twoStreets';
import type { Need } from '../../sim/types';
import { familyName } from '../families';
import { plural } from './format';
import { QUALITY_NAMES } from './rules';
import { NEED_NAMES } from './ui';

function needName(need: Need) {
  if (need === 'variety') return 'a different meal';
  if (need === 'thirdFood') return 'oil or another food';
  if (need === 'newCloth') return 'fresh cloth';
  if (need === 'moreWater') return 'more fountain water';
  return NEED_NAMES[need].toLowerCase();
}

/** What a street says for itself. Nothing here depends on what stands there: the numbers do that below it. */
const VOICES = [
  [
    'We carry our stools across the street at noon and back again before supper.',
    'My father sits against the wall. By midday the wall has had enough of him.',
    'The children have one patch of shade. It belongs to the dog.',
  ],
  [
    'We know which door has the evening sun. Nobody wants to be asked in there.',
    'I hang a wet cloth over the door. The neighbours come to stand under it.',
    'My wife and I take turns in the shadow of the ladder.',
  ],
];

/** One line of the comparison: the number, and what it counts. The two streets have the same lines in the same order. */
export interface Gain {
  of: 'people' | 'doors' | 'pleasant' | 'fine' | 'ready' | 'oneMore';
  count: number;
  says: string;
}
const GAINS: Record<Gain['of'], (n: number, street: Street) => string> = {
  people: () => 'people live there',
  doors: (n) => `${plural(n, 'home gets', 'homes get')} a better view`,
  pleasant: (n) => `${plural(n, 'home gets', 'homes get')} Pleasant surroundings`,
  fine: (n) => `${plural(n, 'home gets', 'homes get')} Fine surroundings`,
  ready: (n) => `${plural(n, 'needs', 'need')} nothing else to rise`,
  oneMore: (n, { lastNeed }) =>
    `then ${plural(n, 'needs', 'need')} only ${n && lastNeed ? needName(lastNeed) : 'one more thing'}`,
};
const numberOf = (street: Street, of: Gain['of']) => (of === 'doors' ? street.doors.length : street[of]);

export const STREETS = {
  notice: 'Two streets ask for a shaded square. The council can give it to one.',
  choose: (coins: number, wood: string) =>
    `Two streets want the same shaded square. It costs ${coins} coins and ${wood} of wood. The street without it writes in a year.`,
  changed: 'The streets have changed. Wait for the next meeting.',
  keep: (coins: number) =>
    `The council keeps ${coins} coins in the chest. Neither street can have a square yet.`,
  give: (family: number) => `Give it to the ${familyName(family)}`,
  title: (family: number) => `The ${familyName(family)}`,
  represents: (name: string) => `${name} asks for them`,
  voice: (seat: number, family: number) => VOICES[seat][family % VOICES[seat].length],
  gains: (one: Street, other: Street): [Gain[], Gain[]] => {
    const some = (of: Gain['of']) => numberOf(one, of) + numberOf(other, of) > 0;
    // The grade of the view matters only if nothing else speaks for the smaller street.
    const isPlain = other.ready <= one.ready && other.oneMore <= one.oneMore;
    const grades = (['pleasant', 'fine'] as const).filter((of) => isPlain && other[of] > one[of]);
    const lines: Gain['of'][] = [
      'people',
      'doors',
      ...grades,
      ...(['ready', 'oneMore'] as const).filter(some),
    ];
    const list = (street: Street) =>
      lines.map((of) => ({ of, count: numberOf(street, of), says: GAINS[of](numberOf(street, of), street) }));
    return [list(one), list(other)];
  },
  /** The letter a year later. The family signs it. If they are gone, the sign writer went to look. */
  visit: (
    family: number,
    before: number,
    now: number | undefined,
    doors: number,
    occupied: number,
    better: number,
  ) => {
    const name = familyName(family);
    if (!occupied)
      return `I went to the street that got no square. Nobody lives behind the doors of the ${name} and their neighbours now.`;
    const view = better
      ? `Still, ${better} ${plural(better, 'home has', 'homes have')} a better view.`
      : 'Our stools still follow the shade.';
    if (now === undefined)
      return `The ${name} have left the street that got no square. ${occupied} of its ${doors} ${plural(doors, 'home', 'homes')} ${plural(occupied, 'is', 'are')} lived in. ${better ? view : 'The view is no better.'}`;
    const home =
      now === before
        ? `Our house is still ${QUALITY_NAMES[now]}.`
        : `Our house is ${QUALITY_NAMES[now]} now.`;
    const left = doors - occupied;
    const gone = left ? ` ${left} ${plural(left, 'family has', 'families have')} left.` : '';
    return `“The square went to the others. ${view} ${home}${gone}” The ${name}`;
  },
};

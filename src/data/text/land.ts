// What the buildings of the land say about their year, and why they wait.

import type { Good } from '../../sim/types';
import { FISHING, HERDS } from '../land';
import { yearName } from './format';
import { GOOD_NAMES, MONTH_NAMES } from './rules';

const named = (month: number) => MONTH_NAMES[month - 1];
/** 'November, December and January' */
const list = (months: number[]) => {
  const names = months.map(named);
  return names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
};
const small = (good: Good) => GOOD_NAMES[good].toLowerCase();
/** Why this season gives less: the building is new, or it had no workers for some months. */
type Missed = 'none' | 'late' | 'hands';
const FIRST_FULL = {
  beans: ' The next picking is the first full one.',
  pigs: ' The pigs have until next winter to feed.',
  sheep: ' With enough hands and meadow, expect a full fleece next year.',
};
const less = (kind: keyof typeof FIRST_FULL, missed: Missed) =>
  missed === 'none'
    ? ''
    : missed === 'late'
      ? FIRST_FULL[kind]
      : ' We had too few hands or too little land for part of the season.';

export const LAND = {
  noOaks: `No free oak within ${HERDS.pigs.within} tiles. The pigs find nothing to eat`,
  noMeadow: `No free meadow within ${HERDS.sheep.within} tiles. The sheep find nothing to eat`,
  noFish: `No fish within ${FISHING.farSteps} steps over the water`,
  fishedOut: 'Nearer boats take all the fish of this ground',
  winter: `The boats lie on the bank until ${named(FISHING.months[0])}`,
  noTrees: 'No way leads to a tree',
  treesOfPigs: 'All oaks here belong to the pigs',
  youngTrees: (month: number, year: number) =>
    `Every tree here is cut. The next one is grown in ${named(month)} ${yearName(year)}`,

  field: (good: Good, units: number, months: number[], missed: Missed) =>
    `${units} ${small(good)} a year, picked in ${list(months)}.${less('beans', missed)}`,
  herd: (
    kind: 'pigs' | 'sheep',
    tiles: number,
    needs: number,
    units: number,
    months: number[],
    missed: Missed,
  ) =>
    kind === 'pigs'
      ? `${tiles} of ${needs} oaks: ${units} pork a year, in ${list(months)}.${less(kind, missed)}`
      : `${tiles} of ${needs} tiles of meadow: ${units} wool a year, in ${list(months)}.${less(kind, missed)}`,
  /** For a season that began without this building. */
  first: (good: Good, units: number) => `Only ${units} ${small(good)} in the first season.`,
  fishing: (units: number, first: number, last: number) =>
    `${units} fish a year, from ${named(first)} to ${named(last)}.`,
};

import type { AnnalYear } from '../../sim/types';
import { familyName } from '../families';
import { QUALITY_NAMES } from './rules';
// Who lives in a Handsome house, in one line.
export const FAMILY_LINES = [
  'They came with one cart. They still have the cart.',
  'The grandmother decides. She is also always right.',
  'They sell to three towns, and complain about all three.',
  'Two sons, one workshop, and a discussion since spring.',
  'They paid for the bench outside. Everybody is told.',
  'The father learned to read at forty. Now he reads aloud.',
  'Four generations at one table. The youngest one leads.',
  'He began with a borrowed kiln, and gave it back.',
  'They keep the first plate they sold. It has a crack.',
  'She counts the coins, he counts the friends.',
  'They left a hill farm, and still wake before the cocks.',
  'Their door is open at noon. There is always one plate more.',
  'Three daughters, all better at numbers than the tax collector.',
  'The grandfather was freed with a handshake. Every dinner hears of it.',
  'They painted the hall red. They call it modest.',
  'Nobody here ever threw away a rope.',
];
export const FAMILY_HOUSE = (name: string) => `House of the ${name}`;

export const PIN = {
  /** For a reader. The button says if it is pressed, so its name stays the same. */
  name: 'Follow in the annals',
  pin: 'Pin in the annals',
  replace: (name: string) => `Replace the ${name} in the annals`,
  remove: 'Unpin from the annals',
};
export function familyYear({ family, from, to }: NonNullable<AnnalYear['household']>) {
  const name = familyName(family);
  if (to === 'left') return `Goodbye to the ${name}. I kept their name in the book.`;
  if (to === 'tents') return `The ${name} ended the year in tents.`;
  if (to === from) return `The house of the ${name} stayed ${QUALITY_NAMES[to]}.`;
  return `The house of the ${name} went from ${QUALITY_NAMES[from]} to ${QUALITY_NAMES[to]}.`;
}

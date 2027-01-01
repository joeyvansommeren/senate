import type { Kind } from '../sim/types';
import { DAY } from './theatre';

/** Clean water in the street, out of the pipes. A home asks for one of them, and does not mind which. */
export const FOUNTAINS: Kind[] = ['fountain', 'fountainWall'];
export const isFountain = (kind: Kind | undefined) => kind === 'fountain' || kind === 'fountainWall';

/** On an evening in the middle of each of these months the people who drink at the wall of fountains sit there together. They talk about
 * it for so many months. No other memory begins at this tick of a month, so a home knows which one it has. */
export const EVENINGS = { months: [6, 7, 8, 9], start: 14 * DAY + 7, joy: 6 };
/** What runs over at the wall goes on to the baths so near: they take so much of their water from the pipes. */
export const OVERFLOW = { reach: 16, takes: 0.5 };

import type { Kind } from '../sim/types';

/** Clean water in the street, out of the pipes. A home asks for one of them, and does not mind which. */
export const FOUNTAINS: Kind[] = ['fountain', 'fountainWall'];
export const isFountain = (kind: Kind | undefined) => kind === 'fountain' || kind === 'fountainWall';

// Maps that do not come with the game, and the land in which each one lies. The land brings them: see src/view/lands.ts.
import type { Land } from '../../sim/types';
import { MAPS } from '.';

export const FAR_MAPS: Record<string, Land> = { 'north-test': 'north' };
export const farMaps = Object.keys(FAR_MAPS);
/** Did its land bring it? */
export const isMapHere = (key: string) => MAPS.some((map) => map.key === key);

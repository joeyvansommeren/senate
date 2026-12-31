import type { MapDef } from '../../sim/types';
import { ARRETIUM } from './arretium';
import { COMUM } from './comum';
import { FAESULAE } from './faesulae';
import { HEIGHTS } from './heights';
import { RIVER_MOUTH } from './river-mouth';
import { TEST_MAPS } from './test';
import { VALLEY } from './valley';

export { ARRETIUM, COMUM, FAESULAE, RIVER_MOUTH, VALLEY };
/** The maps of free play, in the order of the title screen. */
export const FREE_MAPS: MapDef[] = [VALLEY, RIVER_MOUTH, COMUM, FAESULAE];
export const MAPS: MapDef[] = [ARRETIUM, ...FREE_MAPS, ...TEST_MAPS, HEIGHTS];
export const mapOf = (key: string) => MAPS.find((m) => m.key === key) ?? ARRETIUM;

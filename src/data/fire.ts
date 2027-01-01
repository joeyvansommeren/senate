// The rules of fire in free play, as numbers. Heat goes from 0 to 100 and follows only from what stands where.

import type { Kind } from '../sim/types';
import { type Fronted, sidesOf } from './footprint';
import { GOD_IDS } from './gods';

export const FIRE = {
  /** The first two years of a town are safe. */
  safeMonths: 24,
  /** The sign writer speaks about the watch when so many homes are Decent, or in this month if that comes first. */
  saysAtHomes: 3,
  saysAfter: 20,
  /** From here on the words for the heat change. A roof at the limit is the next to warn. */
  warm: 40,
  hot: 75,
  limit: 100,
  /** What each dry month adds: for every roof, for each other home wall to wall, and for a hearth next door. */
  dry: 4,
  home: 10,
  /** More neighbours than this are no hotter. */
  mostHomes: 3,
  hearth: 8,
  /** So many quiet months after each warning, and as many again for a second roof. After a fire everybody looks after his
   * hearth, and no roof stays hotter than "hot". */
  rest: 26,
  /** The rain of November takes so much away. */
  autumn: 12,
  /** Water or a running fountain this near keeps a roof safe. */
  waterReach: 3,
  /** The part of the price for the same workplace on the same ground. */
  rebuild: 0.5,
  /** A plot is cheap and the house on it is not: coins for each floor that it had, and wood from the second floor on. */
  floor: 15,
  woodFrom: 2,
  wood: 1,
  /** So many months a family without a ruin looks for another door. */
  seeksDoor: 3,
};

/** Stone, earth and water have no roof, and boats lie beside the river. The own house and all great works stay: a ruin could
 * not remember their stages. */
const NEVER_BURN: Kind[] = [
  ...([
    'family',
    'patron',
    'elite',
    'temple',
    'conduit',
    'well',
    'fountain',
    'shrine',
    'aqueduct',
    'marketHall',
    'theatre',
    'mint',
    'goldWasher',
    'camp',
    'greatBronze',
    'greatTemple',
    'circus',
    'greatArch',
    'peaceAltar',
    'fountainWall',
    'greatCircus',
    'colosseum',
    'amphitheatre',
    'forum',
    'library',
    'roundTomb',
    'greatSundial',
    'lighthouse',
  ] as const),
  ...GOD_IDS,
  ...([
    'claypit',
    'quarry',
    'farm',
    'farmhouse',
    'pump',
    'beans',
    'landing',
    'quay',
    'drillfield',
    'slip',
    'port',
    'gateInn',
    'shorehut',
    'sauceyard',
    'oysterbed',
    'weir',
    'pans',
    'ironworks',
  ] as const),
];
export const canBurn = (kind: Kind) => !NEVER_BURN.includes(kind);

type Site = Fronted & { x: number; y: number };
/** Wall to wall. One tile of open ground, garden, street or water between them is enough. */
export function shareSide(a: Site, b: Site) {
  const [wide, deep] = sidesOf(a);
  const [otherWide, otherDeep] = sidesOf(b);
  const dx = Math.max(a.x - b.x - otherWide, b.x - a.x - wide);
  const dy = Math.max(a.y - b.y - otherDeep, b.y - a.y - deep);
  return (dx === 0 && dy < 0) || (dy === 0 && dx < 0);
}

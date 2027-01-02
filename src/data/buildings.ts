// Every building: what it costs, who works there and how far it helps. Names are in text.ts.

import type { Kind, StaffGroup } from '../sim/types';
import { GOD_IDS, GODS, type God } from './gods';
import { CAMP, GREAT_WORKS } from './greatWorks';
import { SHIPWRIGHTS } from './hulls';
import { POST_HANDS, POST_KINDS } from './posts';
import { THEATRE } from './theatre';

export interface BuildingDef {
  /** Tiles along one side. */
  size: number;
  /** Tiles from its front to its back, if that is another number. Ask footprint.ts for the ground of any building. */
  depth?: number;
  /** Coins. */
  cost: number;
  /** Workers it needs before it does anything. */
  jobs: number;
  /** For places that people walk to: the longest walk from a home, in steps. */
  reach?: number;
  /** For places that people walk to: how many floors of homes it can serve. */
  maxFloors?: number;
  /** Units of water it takes from the water tower. */
  water?: number;
  /** For services that come to the door: how many rounds it can walk. */
  rounds?: number;
  /** How many months one visit lasts: the time until the next one, plus two months of pantry. */
  visitMonths?: number;
  /** The longest way from a store that still brings it goods, in steps. */
  fetch?: number;
  /** Coins for each cart that reaches the gate, one a month. */
  income?: number;
  /** Homes within this many tiles have bad air. */
  smoke?: number;
}

/** Built in stages, as the temple of Ceres. */
function temples() {
  return Object.fromEntries(
    GOD_IDS.map((god) => [god, { size: GODS[god].size, cost: 0, jobs: 0 }]),
  ) as Record<God, BuildingDef>;
}

export const BUILDINGS: Record<Kind, BuildingDef> = {
  plot: { size: 2, cost: 10, jobs: 0 },
  patron: { size: 4, cost: 0, jobs: 0 },
  elite: { size: 4, cost: 400, jobs: 0 },
  // People go to these.
  well: { size: 1, cost: 20, jobs: 0, reach: 6, maxFloors: 10 },
  fountain: { size: 1, cost: 60, jobs: 0, reach: 6, maxFloors: 90, water: 4 },
  shrine: { size: 1, cost: 50, jobs: 1, reach: 6, maxFloors: 120 },
  baths: { size: 3, cost: 400, jobs: 12, reach: 16, maxFloors: 120, water: 12 },
  // These come to the door.
  food: { size: 1, cost: 30, jobs: 3, rounds: 1, visitMonths: 3, fetch: 40 },
  goods: { size: 1, cost: 30, jobs: 3, rounds: 1, visitMonths: 3, fetch: 32 },
  yard: { size: 2, cost: 80, jobs: 6, rounds: 3, visitMonths: 5 },
  watch: { size: 2, cost: 80, jobs: 8, rounds: 2, visitMonths: 4 },
  // Work.
  store: { size: 3, cost: 120, jobs: 4 },
  kiln: { size: 2, cost: 120, jobs: 10, income: 30, smoke: 3 },
  family: { size: 3, cost: 0, jobs: 10, smoke: 3 },
  quarry: { size: 3, cost: 560, jobs: 4, smoke: 3 },
  claypit: { size: 2, cost: 60, jobs: 8 },
  forester: { size: 2, cost: 60, jobs: 8 },
  granary: { size: 3, cost: 150, jobs: 4 },
  farm: { size: 3, cost: 120, jobs: 10 },
  bakery: { size: 2, cost: 100, jobs: 12 },
  farmhouse: { size: 3, cost: 60, jobs: 10 },
  pump: { size: 2, cost: 40, jobs: 2 },
  winePress: { size: 3, cost: 40, jobs: 5 },
  olivePress: { size: 3, cost: 40, jobs: 5 },
  beans: { size: 3, cost: 90, jobs: 5 },
  pigs: { size: 2, cost: 80, jobs: 4 },
  sheep: { size: 2, cost: 80, jobs: 4 },
  landing: { size: 2, cost: 100, jobs: 5 },
  quay: { size: 2, cost: 150, jobs: 6 },
  weaver: { size: 2, cost: 120, jobs: 10 },
  /** Arms are made only for a band that waits for them: see data/war/pieces.ts. The hands come with the goods. */
  shieldshop: { size: 2, cost: 120, jobs: 6 },
  warsmithy: { size: 2, cost: 200, jobs: 8 },
  armoury: { size: 3, cost: 210, jobs: 2 },
  drillfield: { size: 4, cost: 70, jobs: 1 },
  surgeon: { size: 2, cost: 160, jobs: 3 },
  horseyard: { size: 3, cost: 180, jobs: 4 },
  signaltower: { size: 1, cost: 60, jobs: 2 },
  engineyard: { size: 3, cost: 260, jobs: 10 },
  /** One who looks after it, and the rowers of its ships: see sim/war/fleet.ts. */
  shipshed: { size: 4, cost: 300, jobs: 1 },
  /** The shipyard. While a hull grows its crew is that of the step: see hulls.ts. */
  slip: { size: 4, cost: 200, jobs: SHIPWRIGHTS },
  brewhouse: { size: 2, cost: 60, jobs: 2 },
  brickyard: { size: 2, cost: 100, jobs: 8, smoke: 3 },
  camp: { size: 3, cost: 80, jobs: CAMP.builders },
  // They go up in stages and work in between: see posts.ts.
  port: { size: 4, cost: 0, jobs: POST_HANDS.port[1] },
  gateInn: { size: 4, cost: 0, jobs: POST_HANDS.gateInn[1] },
  // Life from the water. The wood of stakes and vats is in the coins.
  shorehut: { size: 2, cost: 80, jobs: 4 },
  oysterbed: { size: 2, cost: 75, jobs: 0 },
  weir: { size: 2, cost: 130, jobs: 3 },
  pans: { size: 3, cost: 100, jobs: 10 },
  sauceyard: { size: 2, cost: 170, jobs: 8, smoke: 3 },
  // Furnaces beside the ore. Four hands for each: see iron.ts.
  ironworks: { size: 3, cost: 420, jobs: 8, smoke: 3 },
  // Great works. Their stages are in works.ts.
  conduit: { size: 2, cost: 0, jobs: 0 },
  temple: { size: 4, cost: 0, jobs: 0 },
  aqueduct: { size: 2, cost: 0, jobs: 0 },
  ...temples(),
  marketHall: { size: 5, cost: 0, jobs: 8, rounds: 2, visitMonths: 3, fetch: 56 },
  theatre: { size: THEATRE.side, cost: 0, jobs: 0 },
  greatBronze: { size: 3, cost: 0, jobs: 0 },
  greatTemple: { size: 8, cost: 0, jobs: 0 },
  circus: { size: 6, depth: 12, cost: 0, jobs: 0 },
  // Its two middle tiles stay a street: see sim/arch.ts.
  greatArch: { size: 4, depth: 2, cost: 0, jobs: 0 },
  peaceAltar: { size: 4, cost: 0, jobs: 0 },
  // It takes its water when its last stage is done, and half of what three small fountains take: what runs over goes on to the next pipe.
  lighthouse: { size: 4, cost: 0, jobs: 0 },
  greatSundial: { size: 6, cost: 0, jobs: 0 },
  roundTomb: { size: 5, cost: 0, jobs: 0 },
  library: { size: 5, depth: 4, cost: 0, jobs: 0 },
  forum: { size: 6, depth: 9, cost: 0, jobs: 0 },
  amphitheatre: { size: 8, cost: 0, jobs: 0 },
  colosseum: { size: 12, depth: 14, cost: 0, jobs: 0 },
  greatCircus: { size: 9, depth: 24, cost: 0, jobs: 0 },
  fountainWall: { size: 5, depth: 4, cost: 0, jobs: 0, reach: 16, maxFloors: 300, water: 6 },
  /** Its crew works only while a coin is struck. */
  mint: { size: 3, cost: 240, jobs: 6 },
  /** They keep the books that a heavy tax needs: see data/taxes.ts. */
  clerks: { size: 2, cost: 120, jobs: 4 },
  /** It has no crew. Free people come in winter: see gold.ts. */
  goldWasher: { size: 2, cost: 80, jobs: 0, smoke: 3 },
  largeBaths: { size: 5, cost: 1200, jobs: 20, reach: 30, maxFloors: 300, water: 24 },
};

/** Free play: the order of the groups in a new town. */
export const FIRST_STAFF_ORDER: StaffGroup[] = ['food', 'stores', 'works', 'workshops', 'services'];
/** Who goes first in each group. */
export const STAFF_GROUPS: Record<StaffGroup, Kind[]> = {
  food: [
    'food',
    'marketHall',
    'farm',
    'beans',
    'landing',
    'pigs',
    'granary',
    'bakery',
    'farmhouse',
    'pump',
    'weir',
    'shorehut',
  ],
  stores: ['store', 'quay', ...POST_KINDS],
  // A stage takes a few months, and only when its goods are there. The workshops wait for that.
  works: [
    'aqueduct',
    'conduit',
    'temple',
    ...GOD_IDS,
    'theatre',
    'camp',
    ...GREAT_WORKS,
    'mint',
    'slip',
    'shieldshop',
    'warsmithy',
    'armoury',
    'drillfield',
    'surgeon',
    'horseyard',
    'signaltower',
    'engineyard',
    'shipshed',
  ],
  workshops: [
    'claypit',
    'forester',
    'sheep',
    'winePress',
    'olivePress',
    'family',
    'kiln',
    'weaver',
    'brewhouse',
    'brickyard',
    'pans',
    'sauceyard',
    'ironworks',
    'quarry',
  ],
  services: ['shrine', 'goods', 'yard', 'watch', 'baths', 'largeBaths', 'clerks'],
};
/** The episodes: who gets workers first when there are not enough. */
export const STAFF_ORDER: Kind[] = [
  'food',
  'farm',
  'granary',
  'bakery',
  'store',
  'claypit',
  'forester',
  // A stage takes a few months, and only when its goods are there. The kilns wait for that.
  'conduit',
  'temple',
  'family',
  'kiln',
  'shrine',
  'goods',
  'yard',
  'watch',
  'baths',
];

/** The services that walk a round, in the order in which the panels name them. */
export const ROUND_SERVICES = ['food', 'goods', 'yard', 'watch'] as const;

/** Ticks of a building site, by the size of the building in tiles. */
export const SITE_TICKS = [0, 80, 160, 240, 80, 320];

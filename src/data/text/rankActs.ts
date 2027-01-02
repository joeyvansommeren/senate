// What the corner says after the first Decent home: one act for the next rank. The rules for the voice are those of freePlay.ts:
// dry, warm, short. The task says what to do, and it is true in each town that can hear it.
import type { Good, Kind } from '../../sim/types';
import { BUILDINGS } from '../buildings';
import type { RankDef } from '../rank';
import { plural } from './format';
import { aBuilding, GOOD_NAMES, inSentence, verbOf } from './rules';

export const RANK_ACT_WORDS = {
  tasks: {
    water: 'Place a well near these homes.',
    food: 'Place a food shop on the street of these homes.',
    fountain: 'Place a fountain near these homes.',
    shrine: 'Place a shrine near these homes.',
    goods: 'Place a pottery shop on the street of these homes.',
    bread: 'Place one more bakery near the granary.',
    cloth: 'Keep sheep. Their wool becomes cloth for the best homes.',
    variety: 'Homes want more than bread. Choose beans, pigs or boats.',
    pleasant: 'Plant a garden where these homes can see it.',
    baths: 'Place baths near these homes.',
    watch: 'Place a watch post on the street of these homes.',
    land: 'Let the land feed more people. Choose what to grow, keep or catch.',
  },
  /** In a town with farmhouses. Beans grow around them. */
  sow: 'Sow the free land around the farmhouse.',
  beans: 'Homes want more than bread. Sow beans around the farmhouse.',
  herds: 'Homes want more than bread. Choose pigs or boats.',
  plots: (n: number) => `Place ${n} house ${plural(n, 'plot', 'plots')}.`,
  /** Fields lie on all sides of the town. */
  wayOut: 'Our fields leave no room for the town. Draw a street through one, to this place.',
  /** No free place is left beside a street. */
  newStreet: (n: number) => `No room for new homes. Draw a side street of ${n} tiles here.`,
  /** The marker stands where the building fits, and no street goes there yet. */
  streetFor: (kind: Kind) => `Draw a street to this place. There is room for ${aBuilding(kind)} at its end.`,
  granary: 'Place a granary close to the homes.',
  closer: (shop: Kind, keeper: Kind) =>
    `The ${inSentence(shop)} ${verbOf(shop, 'is', 'are')} empty. Place ${aBuilding(keeper)} closer to it.`,
  moreCarts: 'This shop sells faster than its cart can bring. Place a granary near it.',
  /** No shop on this street would ever be filled. */
  keeperFirst: (shop: Kind, keeper: Kind) =>
    `Here the ${inSentence(shop)} needs ${aBuilding(keeper)} within ${BUILDINGS[shop].fetch} tiles. Place one.`,
  grain: (loads: number) => `The bakery needs grain. Open Goods and trade. Buy grain under ${loads}.`,
  /** Nobody can do without grain, so of that he buys a little. */
  less: (good: Good, loads: number) => {
    const name = GOOD_NAMES[good].toLowerCase();
    const task = loads ? `Buy ${name} only under ${loads}.` : `Stop buying ${name}.`;
    return `Enough ${name} lies in the stores. Open Goods and trade. ${task}`;
  },
  weaver: 'Place a weaver near the store.',
  weaves: 'Wait. The first cloth is on the loom.',
  keepWool: 'Stop selling wool under Goods and trade. The weaver needs it.',
  /** Homes are hungry, and carts bring this food to somebody else. */
  keepFood: (good: Good) =>
    `Stop selling ${GOOD_NAMES[good].toLowerCase()} under Goods and trade. Our own homes need it.`,
  sell: (good: Good) => `Open Goods and trade. Sell your ${GOOD_NAMES[good].toLowerCase()}.`,
  buy: (good: Good) => `Open Goods and trade. Buy ${GOOD_NAMES[good].toLowerCase()} for the homes.`,
  sideStreet: (kind: Kind) =>
    `Carts of the ${inSentence(kind)} pass these homes. Draw them a shorter street.`,
  keeper: (kind: Kind, from: Kind) =>
    `Carts of the ${inSentence(from)} pass these homes. Place ${aBuilding(kind)} closer to it.`,
  /** No street and no store that he knows of would help. The plan shows who passes. */
  carts: 'Carts pass these homes. Open Carts to see whose.',
  cold: (help: string) => `The baths have no wood. ${help}`,
  /** What helps is there, and people have to find it. */
  settles: 'Check Missing again next month.',
  /** No free place beside a street helps these homes. */
  noRoom: (kind: Kind) => `No room for the ${inSentence(kind)} here. Check Missing.`,
  noGarden: 'There is no free ground near these homes. Make room for a garden.',
  time: 'Wait. A good month takes a month.',
};
/** Every tile of a street is built on. One house goes, and the others get what they miss. */
export const MAKE_ROOM = {
  say: 'I measured this street twice. Every house stands on its neighbour’s toes, and nobody left a gap for the rest.',
  here: (kind: Kind) => `Remove this home. Its ground is for ${aBuilding(kind)}.`,
  itself: (kind: Kind) => `Remove this home. No ${inSentence(kind)} can ever serve this door.`,
};
/** One thought for each rank that comes next. The rank stands above it with its numbers. */
export const RANK_ACT_SAYS: Record<RankDef['id'], string> = {
  vicus: 'The road goes by our name already. A few more doors, and somebody will cut it in stone.',
  forum: 'Carts stop here to ask the way. One day they will stop to buy.',
  praefectura: 'Rome sends a judge to a town with a full table. I counted what is on ours.',
  municipium: 'A town with a council needs people who have an evening free. Five good homes would do.',
};
/** A building that no street joins to the gate. */
export const CUT_OFF = {
  say: 'I wrote it in the ledger as ours. Nobody has reached it yet, and it is not for want of trying.',
  task: (kind: Kind) =>
    `No street joins ${kind === 'family' ? 'your house' : `the ${inSentence(kind)}`} to the gate. Draw one.`,
};

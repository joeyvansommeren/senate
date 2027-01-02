// What the sign writer tells about smoke and fire, and the words for a panel. No alarm: he says what is, and what helps.
import type { Kind } from '../../sim/types';
import { FIRE } from '../fire';
import { number, plural } from './format';
import { inSentence, loads } from './rules';

export const HEAT_WORDS = ['Cool', 'Warm', 'Hot', 'Very hot'] as const;
type Price = { coins: number; wood: number };
const priceOf = ({ coins, wood }: Price) => `${number(coins)} coins${wood ? ` and ${wood} wood` : ''}`;
const months = (n: number) => `${n} ${plural(n, 'month', 'months')}`;

/** Why a roof is safe, what makes it hot, and what helps. For a panel. */
export const FIRE_WORDS = {
  safe: 'This one does not burn.',
  young: (left: number) => `Nothing burns here for ${months(left)} more.`,
  alone: 'It stands alone, and stays cool.',
  still: 'It is still hot from the last summers.',
  site: 'It is not finished yet.',
  empty: 'Nobody lives here yet.',
  water: 'There is water close by.',
  fountain: 'A fountain runs close by.',
  visited: 'The watchman was here.',
  homes: (count: number) =>
    count > 1 ? `${count} homes stand wall to wall with it.` : 'Another home stands wall to wall with it.',
  hearth: (kind: Kind) => `The fire of the ${inSentence(kind)} is next door.`,
  help: (reach: number) => `A watchman at the door helps, or water within ${reach} tiles.`,
  keep: 'Keep the watchman on this round.',
  wet: 'Keep the water running.',
};

/** The plan, the panels and the notes. */
export const FIRE_PANEL = {
  roof: 'Roof',
  watch: (cost: number, wages: number) =>
    `Watch post: ${number(cost)} coins. Wages: ${number(wages)} a year.`,
  noSite: 'No room for a Watch post on this round.',
  repair: (price: Price, people: number) =>
    `Rebuild: ${priceOf(price)}.${people ? ` Tents for ${people}.` : ''}`,
  site: 'Show Watch post site',
  smell: (left: number) => `It smells of smoke here. In ${months(left)} this roof burns.`,
  smoke: (left: number) => `This roof smokes. In ${months(left)} it burns.`,
  burning: 'This roof burns. The walls fall at the end of this month.',
  /** A post that is built now comes after the flames. */
  late: 'A new Watch post comes too late for this roof.',
  fountain: `A fountain within ${FIRE.waterReach} tiles can still save it.`,
  fountainSite: 'Show fountain site',
  /** Beside the hatched roofs in the plan. */
  open: 'Nobody watches',
  firstVisit:
    'Each roof is safe only when the watchman reaches its door. He starts after the post is built and staffed.',
  onRound: (n: number) => `${n} ${plural(n, 'roof', 'roofs')} on the round. Safe after the first visit`,
  becomeSafe: (roofs: number) => `${roofs} ${plural(roofs, 'roof becomes', 'roofs become')} safe`,
};
/** The list of what needs the player. */
export const FIRE_TROUBLE = {
  smell: 'It smells of smoke near a roof',
  smoke: 'A roof smokes',
  burning: 'A roof burns',
  tents: (people: number) => `${people} people sleep in tents`,
};
/** The panel about a ruin. */
export const RUIN = {
  title: (name: string) => `Burnt ${name.toLowerCase()}`,
  stood: (what: string, date: string) => `${what} stood here until ${date}.`,
  home: (quality: string) => `A ${quality} home`,
  other: (kind: Kind) => `The ${inSentence(kind)}`,
  tents: 'In the tents',
  people: (n: number) => `${n} people`,
  lost: 'Lost inside',
  stone: 'Stone, still good',
  again: (price: Price) => `Build again: ${priceOf(price)}`,
  noWood: 'No store has a load of wood.',
  noWater: 'The tower has too little water for it now.',
  clear: 'Clear',
  family: (left: number) => `If you clear it, the family looks for another door for ${months(left)}.`,
  ground: 'If you clear it, the ground is free again.',
  /** On the building site of a home that stands again soon. */
  rises: 'The builders are back. The family sleeps in the tents until the roof is on.',
};

/** What the guide says about a family that still has no roof. */
export const TENTS_WORDS = {
  say: (people: number) =>
    `${people} people still sleep in tents. They have swept the ground where their door was.`,
  again: (coins: number) => `Click the burnt home. A new roof costs ${coins} coins.`,
  coins: (coins: number) => `Keep ${coins} coins for their roof. Then click the burnt home.`,
  /** Nobody cuts wood now: there is no forester, or he rests. */
  wood: (loads: number, rests: boolean) =>
    `Their roof needs ${loads} ${loads === 1 ? 'load' : 'loads'} of wood. ${rests ? 'Open this forester again.' : 'Place a forester.'}`,
};
/** What the guide says when the fire took a workplace that the town cannot do without. */
export const BURNT_PLACE = {
  say: {
    granary: 'The carts of the food shops still stop where the granary was. They go home with nothing.',
    store: 'Wood and clay had one place to lie here. The carts still stop there and look at the beams.',
    bakery: 'That corner smells of smoke, and never of bread. Somebody asked me where to queue now.',
  },
  task: (kind: Kind, coins: number) =>
    `Click the burnt ${inSentence(kind)}. Build again costs ${number(coins)} coins.`,
};
/** The notices on the wall. */
export const FIRE_DEADLINE = {
  smoke: (date: string, two: boolean) => `${two ? 'Two roofs smoke' : 'Smoke'}. Fire in ${date}.`,
  burns: (date: string, next: boolean) => `${date}. ${next ? 'The next roof burns.' : 'The roof burns.'}`,
  record: (date: string, price: string, next: boolean) =>
    `${next ? 'Next roof' : 'Fire warning'} · ${date}. ${price}`,
  round: 'Check the watch round.',
  /** There is a post, and its round ends before this door. */
  missed: (price: string) => `No watchman passes this roof. ${price}`,
};

export const FIRE_NEWS = {
  /** The first dense street stands, and there is no danger yet. */
  before: 'Roof beside roof, and each summer is dry. In other towns such a street has a watchman.',
  /** The same word where the homes stand apart. */
  warm: 'This roof grows warmer each summer. In other towns a watchman passes such a door.',
  smell: (left: number, isTwo: boolean) =>
    `Smoke ${isTwo ? 'over two roofs' : 'in this street'}. Fire in ${months(left)}.`,
  smoke: 'One month before the roof burns. Open Fire risk. Give the Watch post a round past this door.',
  burning: `The roof burns. Everyone is out. Running water within ${FIRE.waterReach} tiles can still save the walls this month.`,
  jumped: 'The next roof burns too. They stood wall to wall, and shared everything.',
  out: 'The smoke is gone. The watchman washed his hands and went on with his round.',
  outByWater: 'The smoke is gone. There was water close by, and enough hands.',
  ruin: (people: number, units: number, price: Price) =>
    `The roof is down. ${people ? `All ${people} are out, and sleep in tents.` : 'Nobody was inside.'}${units ? ` We lost ${loads(units)}.` : ''} Build again costs ${priceOf(price)}.`,
  afterJump: (text: string) => text.replace(/^The roof is down\./, 'The second roof is down.'),
  housed: 'The family from the burnt house has a door again. Somebody lent them a table.',
  left: (n: number) =>
    `The family from the burnt house went on. For ${months(n)} they looked for a door here.`,
};

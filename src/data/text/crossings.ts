import { GARDENERS } from '../beauty';
import type { CrossingKind } from '../crossings';
import { number, plural } from './format';

/** Who brings goods: a driver with his cart, or a porter. */
const carriers = (n: number) => (n === 1 ? '1 carrier' : `${n} carriers`);
const people = (n: number) => (n === 1 ? '1 person' : `${n} people`);
/** Never less than it is: 2.25 -> 2.3. */
const some = (loads: number) => Math.ceil(loads * 10 - 1e-6) / 10;

export const CROSSING_NAMES: Record<CrossingKind, string> = {
  planks: 'Planks',
  timberLow: 'Low bridge',
  timberHigh: 'High bridge',
  ferry: 'Ferry',
  stone: 'Stone bridge',
};

export const CROSSING_WORDS = {
  straight: 'Draw straight from bank to bank.',
  banks: 'Start and end on dry banks.',
  water: 'Cross deep water only.',
  wide: (most: number) => `Too wide. At most ${most} tiles.`,
  taken: 'Another crossing stands here.',
  arches: 'An aqueduct stands here.',
  spring: 'A spring rises here.',
  ramp: (tiles: number) => `The ramp needs ${tiles} clear ${tiles === 1 ? 'tile' : 'tiles'}.`,
  money: (short: number) => `${number(Math.ceil(short))} ${plural(Math.ceil(short), 'coin', 'coins')} short`,
  wood: (short: number) => `${some(short)} ${some(short) === 1 ? 'load' : 'loads'} of wood short`,
  noWood: 'No store with wood',
  noWay: 'No street to wood in store',
  stone: (short: number) => `${some(short)} ${some(short) === 1 ? 'load' : 'loads'} of stone short`,
  noStoneWay: 'No street to stone in store',
  pier: (n: number, count: number) =>
    `Pier ${n} of ${count}. The masons leave the river at the end of September.`,
  dry: (n: number, count: number) => `Pier ${n} of ${count} waits for low water in June.`,
  arch: (n: number, count: number) => `The masons are building arch ${n} of ${count}.`,
  quay: 'Barges no longer reach the quay.',
  mast: 'Ships with a mast no longer reach the port.',
  landing: 'The fishing boats cannot get out.',
  cuts: 'The ramp blocks street access.',
  hands: (n: number) => `Waiting for ${n} workers.`,
  site: (days: number) => `${days} ${days === 1 ? 'day' : 'days'} of work left.`,
  broken: 'A bay gave way. Only people can pass.',
  wearsOut: (left: number) =>
    left > 0
      ? `The middle is worn. It gives way within ${left} ${plural(left, 'month', 'months')}.`
      : 'The middle is worn. It gives way any day.',
  sound: 'There is no worn or broken bay to mend.',
  mendFirst: 'Mend the bay first. The masons stand below the deck.',
  noArch: 'No arch fits under this deck.',
  /** The sign writer, a year before. */
  old: 'The middle of the old bridge moves under each cart. Within a year it gives way. Mend it now, and no cart has to wait.',
  worn: 'The old bridge gave way under a cart. The ox is fine. Carts wait until somebody mends the bay.',
  ready: (loads: number, onFoot: number) =>
    loads || onFoot
      ? `${carriers(loads)}, ${people(onFoot)} this month.`
      : 'Open. Nobody came over it this month.',
  onFoot: (onFoot: number) =>
    onFoot ? `${people(onFoot)} this month.` : 'Open. Nobody came over it this month.',
  small: (want: number, can: number) =>
    `${want} ${want === 1 ? 'trip' : 'trips'} a month would cross here. This carries ${can}.`,
  busy: (loads: number, onFoot: number) =>
    `${[loads && carriers(loads), onFoot && people(onFoot)].filter(Boolean).join(' and ')} waiting.`,
  closed: 'Closed. There is no other way across.',
  round: (steps: number, cart: boolean) => `Closed. ${cart ? 'Loads' : 'People'} go ${steps} steps round.`,
};

/** The card at the pointer while a street goes over water. */
export const CROSSING_CARD = {
  label: 'Ways over the water',
  title: (tiles: number) => `Over the water: ${tiles} ${plural(tiles, 'tile', 'tiles')}`,
  coins: (coins: number) => `${number(coins)} coins`,
  wood: (loads: number) => `${some(loads)} wood`,
  stone: (loads: number) => `${some(loads)} stone`,
  /** What years do to it. */
  lasts: (months: number) => `A bay gives way after about ${Math.round(months / 12)} years`,
  always: 'Two carts meet. No bay gives way',
  workers: (n: number) => `${n} workers`,
  months: (n: number) => `${n} ${plural(n, 'month', 'months')}`,
  days: (n: number) => `${n} ${plural(n, 'day', 'days')}`,
  now: 'at once',
  next: 'Tab: next',
  /** What can still pass. Over a brook no boat goes, so there it is about carts. */
  passes: {
    planks: 'Only on foot',
    timberLow: 'Boats stop here',
    timberHigh: 'Boats pass',
    ferry: 'Slow, boats pass',
    stone: 'Boats pass',
  } satisfies Record<CrossingKind, string>,
  brook: 'Carts too',
  /** With the price of the street on both sides. */
  build: (coins: number) => `Build for ${number(coins)} coins`,
  /** Gardeners go before anybody else, and the player sees it only later. */
  gardeners: (homes: number) =>
    homes
      ? `This takes the gardeners. In ${GARDENERS.patience} months ${homes} ${plural(homes, 'home loses its', 'homes lose their')} pleasant surroundings.`
      : `This takes the gardeners. In ${GARDENERS.patience} months beds and hedges run wild.`,
  /** For a screen reader: what is chosen now, and its price. */
  chosen: (name: string, coins: number) => `${name}: ${number(coins)} coins`,
  hands: (jobs: number, free: number) => `Needs ${jobs} free workers. You have ${number(free)}.`,
};
/** Beside the pointer, while the other bank is not reached. */
export const CROSSING_TIPS = {
  goOn: 'Pull on to the other bank',
  /** Too wide, or only reeds and trees on the other side. */
  never: 'No clear bank within reach',
  /** The white line lies on the map near it. */
  better: 'No crossing here. The line shows where',
  remove: 'Removes it from bank to bank',
};
/** Once, when a street touches water for the first time. */
export const CROSSING_LESSON =
  'Pull the street on to the other bank, and I ask what the carpenter can do. The river has no opinion.';

export const CROSSING_PANEL = {
  month: 'This month',
  traffic: (loads: number, onFoot: number) => `${carriers(loads)}, ${people(onFoot)}`,
  without: 'Without it',
  steps: (steps: number) => `${number(steps)} steps round`,
  noWay: 'No other way',
  boats: 'Boats',
  pass: 'Pass',
  stop: 'Stop here',
  close: 'Close',
  open: 'Open',
  mend: (coins: number) => `Mend for ${number(coins)} ${plural(coins, 'coin', 'coins')}`,
  takes: 'It takes',
  /** A broken bay is a site for some days. */
  work: (wood: number, days: number) => `${some(wood)} wood, ${days} ${plural(days, 'day', 'days')}`,
  goesOn: (wood: number) => `${some(wood)} wood. Carts go on`,
  /** Stone under a timber bridge that stands already. */
  below: 'Stone below it',
  masons: (stone: number, months: number) =>
    `${some(stone)} stone, ${months} ${plural(months, 'month', 'months')}. The deck stays open while the masons work below.`,
  callMasons: (coins: number) => `Build for ${number(coins)} ${plural(coins, 'coin', 'coins')}`,
  ready: 'Of stone in',
  months: (n: number) => `${n} ${plural(n, 'month', 'months')}`,
  remove: 'Remove',
};

/** In the list of what is wrong. */
export const DECK_TROUBLE = { broken: 'a bay gave way', worn: 'the middle is worn' };
/** On a bridge in the plan of the carts. */
export const NO_CARTS_OVER = 'No cart can cross';
export const CARTS_OVER = carriers;

/** The guide, when only water lies between the streets and the place that he means. */
export const RIVER_TASK = 'Draw a street over the river.';

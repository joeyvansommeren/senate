import type { Rock } from '../stone';
import { number, plural } from './format';

const loads = (n: number) => `${n} ${n === 1 ? 'load' : 'loads'}`;
const years = (n: number) => (n < 1.5 ? 'about a year' : `about ${Math.round(n)} years`);

export const ROCK_NAMES: Record<Rock, string> = {
  tufa: 'Tufa',
  sandstone: 'Hard sandstone',
  limestone: 'Grey limestone',
  marble: 'Pale marble',
};
interface RockLoads {
  rock: Rock;
  left: number;
}
export const STONE = {
  quarry: 'Free hands earn wages here. They cut most of the stone when the fields rest.',
  /** "yearly" counts the hands that are free here in winter. */
  year: ([{ rock, left }, ...others]: RockLoads[], yearly: number, time: number) =>
    [
      `${ROCK_NAMES[rock]}. ${loads(left)} left, ${Math.max(1, Math.round(yearly))} a year.`,
      ...others.map((one) => `${ROCK_NAMES[one.rock]} after that, ${loads(one.left)}.`),
      `Enough for ${years(time)}.`,
    ].join(' '),
  dust: (homes: number) => `${homes} ${homes === 1 ? 'home' : 'homes'} in the dust.`,
  noise: (homes: number) => `Its carts wake ${homes} quiet ${homes === 1 ? 'home' : 'homes'}.`,
  // The panel sets the full stop behind all of these.
  cart: 'An ox cart needs a road to the gate',
  block: 'One store must hold a full load of stone',
  /** It rests, and that is no trouble. For a yard that cuts marble these have another word: see MARBLE below. */
  store: 'The stores have the stone that you ordered',
  full: 'The store has no room',
  none: 'No store takes stone',
  empty: 'This bank has no stone left',
  noWay: 'Something closes the way to the rock',
  noStreet: 'No street reaches this face',
  taken: 'No room for the yard',
  paving: 'Fitted stones quiet the wheels and shorten the trip.',
  piers: 'Between stone piers the channel does not leak. It brings a quarter more water.',
};
/** The same about a yard that cuts marble. */
export const MARBLE: Pick<typeof STONE, 'store' | 'none' | 'empty' | 'block'> = {
  store: 'The stores have the marble that you ordered',
  none: 'No store takes marble',
  empty: 'This bank has no marble left',
  block: 'One store must hold a full load of marble',
};

const homes = (n: number) => `${number(n)} ${plural(n, 'home', 'homes')}`;
/** The card beside a quarry in the hand. */
export const QUARRY_CARD = {
  label: 'A quarry here',
  coins: (n: number) => `${number(n)} coins`,
  street: (tiles: number) => `with ${number(tiles)} ${plural(tiles, 'tile', 'tiles')} of street`,
  bank: (rock: Rock, left: number) => `${ROCK_NAMES[rock]}, ${loads(left)}`,
  yearly: (yearly: number, time: number) => `${Math.max(1, Math.round(yearly))} a year, for ${years(time)}`,
  short: (coins: number) => `${number(coins)} ${plural(coins, 'coin', 'coins')} short`,
  /** What the neighbours get. */
  hurts: (dusty: number, noisy: number) => {
    const noise = `carts past ${homes(noisy)} that ${plural(noisy, 'is', 'are')} quiet now`;
    if (!dusty) return `${noise[0].toUpperCase()}${noise.slice(1)}`;
    return noisy ? `Dust for ${homes(dusty)}, and ${noise}` : `Dust for ${homes(dusty)}`;
  },
  noStore: 'First place a store for the blocks',
  storeSite: 'The store for the blocks is not finished yet',
  hands: (needs: number, free: number) =>
    `It needs ${needs} hands, and ${free ? `only ${free} ${plural(free, 'is', 'are')}` : 'nobody is'} free today`,
  /** Why anybody would want it, with the numbers of today. */
  quiet: (n: number) =>
    `${homes(n)} ${plural(n, 'waits', 'wait')} only for a quiet street. Stone under the wheels gives it.`,
  uses: 'For quiet streets, a bridge that lasts, or more water.',
  none: 'No free rock face here',
  find: 'No rock face here. Rings mark them',
  /** The rock lies in the land, and the yard stands beside it. */
  findRock: (tiles: number) => `Hold it within ${number(tiles)} tiles of pale rock`,
  /** No rock is in sight. On the button at the edge of the screen that goes there. */
  way: (tiles: number) => `Rock, ${number(tiles)} ${plural(tiles, 'tile', 'tiles')} away`,
};
export const QUARRY_PANEL = {
  /** Where the great block is: in the rock, beside the pit, on the cart, or in the yard, where it becomes smaller. */
  block: 'Great block',
  blockIs: { rock: 'Still in the rock', loose: 'Beside the pit', cart: 'On the ox cart' },
  blockLeft: (parts: number, of: number) => `${number(parts)} of ${number(of)} parts left`,
  gang: 'At the rock',
  gangDoes: (men: number, does: 'pick' | 'wedge' | 'lever') =>
    `${number(men)} with ${{ pick: 'picks', wedge: 'wedges', lever: 'levers' }[does]}`,
  nobody: 'Nobody now',
  /** On the button that moves the map to the rock where they cut. */
  show: 'Show the rock',
  winter: 'Winter help',
  upTo: (n: number) => (n ? `Up to ${n}` : 'Nobody is free'),
  goes: 'Blocks go to',
  /** On the button that raises the order of the store. */
  more: (loads: number) => `Keep ${number(loads)} loads`,
  store: (name: string, steps: number) => `${name}, ${number(steps)} ${plural(steps, 'step', 'steps')}`,
};
/** The second surface of a street. */
export const PAVING_TOOL = {
  title: 'Street',
  // The best street of the town is made of slabs too, so the name says what this one does.
  earth: 'Common',
  stone: 'Quiet stone',
  begin: 'Drag along a street. Loads pass homes on the blue parts.',
  none: 'Stone goes on a street that is there',
  done: 'Stone lies here already',
  crossing: 'Stone stops at a bridge or a ford',
  price: (coins: number, units: number) =>
    `${number(coins)} ${plural(coins, 'coin', 'coins')} and ${loads(units)} of stone`,
  quiet: (n: number) => `Quiet for ${homes(n)}`,
  faster: 'Loads go faster here',
  empty: 'No stone in the stores',
  ends: 'The stone ends here',
  poor: (coins: number) => `${number(coins)} coins short`,
  /** In the plan of the carts, and in the panel of a home. */
  take: 'Lay quiet stone',
};
/** The rows on the card of rock in the land, and of a pit. */
export const ROCK_CARD = {
  rock: 'Rock',
  left: 'Left in it',
  loads,
  none: 'Nothing more',
  last: 'Last cut',
  now: 'This month',
  ago: (months: number) =>
    months < 12
      ? `${number(months)} ${plural(months, 'month', 'months')} ago`
      : `${number(Math.floor(months / 12))} ${plural(Math.floor(months / 12), 'year', 'years')} ago`,
};

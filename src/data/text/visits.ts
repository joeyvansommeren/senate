// The words of the visits on the panel of the building. What the people say who stand there is on their cards, in cards.ts. The
// keeper reads one thing in it and the mason another. Nobody in the game decides which of them is right.
import { MONTH_NAMES } from './rules';

export const SNAKE_WORDS = {
  title: 'The hole under the wall',
  says: 'She went under the wall. We found the hole inside.',
  asks: 'A mason closes it for two sacks of grain.',
  button: 'Close the hole',
  closed: (month: number) => `Clay keeps the hole shut until 1 ${MONTH_NAMES[month - 1]}.`,
  /** In the row of the grain, once the clay has kept some: "0.1 loads". */
  kept: (loads: string) => `${loads} kept by the clay`,
  gone: 'Nobody asks for clay here any more.',
  short: 'There is not enough free grain here for the mason.',
};

export const HARBOUR_WORDS = {
  title: 'The man with the rope',
  says: 'He caught the rope on his first try. The boatmen would like to know his name.',
  asks: (coins: number) => `A lamp here costs ${coins} coins.`,
  carries: (barge: string, cart: string) => `In November a barge can carry ${barge}. A cart carries ${cart}.`,
  button: 'Light a lamp',
  lit: 'The lamp burns. In November a barge can find the quay by it.',
  gone: 'Nobody asks for a lamp here any more.',
  short: 'The oil would take us past our credit limit.',
};

export const WOLF_WORDS = {
  title: 'The wolf at the door',
  says: 'He passed every other door.',
  asks: (coins: number) =>
    `For ${coins} coins the neighbours bring water. If they arrive in time, only the heat stays.`,
  button: 'Call the neighbours',
  coming: 'They bring buckets of water.',
  /** On the wall, when the water was there. */
  out: 'The smoke is gone. The street passed buckets until dark. The beam under the tiles is still hot.',
  refunded: (coins: number) => `The danger passed. The neighbours brought your ${coins} coins back.`,
  burnt: (coins: number) => `The roof burnt before the water came. The neighbours kept the ${coins} coins.`,
  gone: 'The neighbours can no longer bring water here.',
  short: 'The buckets would take us past our credit limit.',
};

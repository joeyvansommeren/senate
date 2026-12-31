// A load is a single block on an ox cart. Marble is a local name, never a second stock or a better price.
export const BANKS = {
  tufa: { loads: 64, perYear: 8 },
  sandstone: { loads: 42, perYear: 7 },
  limestone: { loads: 96, perYear: 8 },
  marble: { loads: 30, perYear: 3 },
};
export type Rock = keyof typeof BANKS;
/** The numbers of the four rocks in the names of their pictures. */
const ROCK_NUMBERS: Record<Rock, number> = { tufa: 0, sandstone: 1, limestone: 2, marble: 3 };
export const rockNumber = (rock: Rock) => ROCK_NUMBERS[rock];

/** The crew works all year. In winter the fields rest, and so many free people help. */
export const QUARRY = { winter: [11, 12, 1, 2], helpers: 12, marbleLevel: 4 };
/** Half a load for a tile: a whole street is the work of some winters, and competes with a bridge. */
export const PAVING = { level: 4, units: 10, coins: 3, cartTicks: 12 };
/** Months of one worker in a year, with so many helpers each winter. "perYear" of a bank needs all of them. */
export const annualHands = (crew: number, helpers = QUARRY.helpers) =>
  crew * 12 + helpers * QUARRY.winter.length;

/** As many blocks as fit on one ordinary shelf. */
export const BATH_STONE = { loads: 4, receipt: 'bath-stone' };

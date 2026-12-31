// Time. The rules count in ticks; one month is 840 ticks.

export const MONTH = 840;
/** Real time for one tick at speed 1, in milliseconds. */
export const TICK_MS = 50;
/** Ticks that a walker needs for one tile. */
export const TILE_TICKS = 16;

/** On which tick of the month things happen, or after how many ticks they happen again. */
export const SCHEDULE = {
  taxes: 1,
  /** The merchant of the episodes comes through the gate. Partners in free play: see trade.ts. */
  merchant: 3,
  /** On the first of August people walk to the open temple. */
  feast: 10,
  /** Workers and errands are shared out again. */
  shareEvery: 40,
  shareAt: 2,
  /** Farms count what grew and what is cut. */
  fieldEvery: 40,
  fieldAt: 4,
  /** A new farm hand walks to each field. */
  handEvery: 160,
  /** Each building looks if a cart must leave. */
  cartEvery: 20,
  /** A cart stands still to load. */
  loading: 30,
  /** Carts and rounds leave in the first half of the month; shops send a second cart in the other half. */
  halfMonth: 420,
  leaveAt: 5,
  leaveSpread: 50,
  /** Now and then a new person starts an errand. */
  errandEvery: 8,
  /** An empty plot looks for a family. */
  familyEvery: 60,
  /** Homes use up one month of each visit. */
  useUp: 280,
  /** Homes are judged one after the other, so that the town changes like a ripple and not as one block. */
  judge: 560,
  judgeSpread: 200,
};

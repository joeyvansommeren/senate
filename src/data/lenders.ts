// Who lends the town coins, and to whom it lends them. The rules are in sim/lenders.ts. The free credit under zero stays beside it:
// the bakers wait for a town that they know.
export const LOANS = {
  /** From so many people on a lender knows the way here. */
  people: 300,
  step: 200,
  /** At most so much, and at most this part of the taxes of the last 12 months. */
  most: 2000,
  ofTaxes: 1 / 2,
  /** One coin of a hundred each month, on what is still open. */
  rate: 0.01,
  /** Payments, on the first of each month. */
  parts: 24,
  /** After so many that did not come he takes this part of the taxes himself, until he has his coins. */
  fails: 2,
  takes: 1 / 4,
  /** And for so many months no lender comes again. */
  again: 60,
};
export const LENDS = {
  /** From this rank on another town asks us. */
  rank: 2,
  sums: [500, 1000, 1500],
  months: 36,
  /** Paid each January. */
  rate: 0.06,
  /** Who works with our coins needs so many times as much of our goods. */
  needs: 1.25,
  /** After a wet harvest he pays so many months later, once. */
  late: 12,
};

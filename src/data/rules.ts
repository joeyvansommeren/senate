// Numbers of the town that do not belong to one building or one home.

// Money
export const START_MONEY = 3000;
/** Coins for one street tile. */
export const STREET_COST = 2;
/** Remove a tree or a loose rock, per tile. */
export const CLEAR_COST = 5;
/** Coins a month for one worker. */
export const WAGE = 1;
/** Part of the price of each building that it costs again every year. */
export const UPKEEP_PER_YEAR = 0.05;
/** A young town can earn nothing for a whole season. With less than this in the chest it then lives on credit. */
export const LEAN_SEASON = 350;
/** Part of the price that comes back when you remove a building. */
export const REFUND = 0.5;
/** So long Undo gives the full price back. After that it is no mistake any more, and gives what removing gives. */
export const UNDO_FULL_MONTHS = 3;

// Streets and rounds
/** One round may be this many steps long. A step uphill counts as two. */
export const ROUND_MAX_STEPS = 48;
export const UPHILL_STEPS = 2;
/** A hawker carries food or pottery for this many floors. */
export const HAWKER_FLOORS = 120;

// People on their way to a well, a shrine or the baths. They are a sample of the real number.
export const ERRANDS_AT_LEAST = 2;
export const ERRANDS_AT_MOST = 120;
/** One person on the street for this many floors. */
export const FLOORS_PER_ERRAND = 8;
/** Ticks that a person stays at the place. */
export const ERRAND_STAY = 50;
/** At a feast he stays longer, so that those who live far away still find the others there. */
export const FEAST_STAY = 400;

/** How many actions you can take back. */
export const UNDO_STEPS = 60;

/** When the guide thinks that a step is done. */
export const GUIDE_COUNTS = { streets: 15, plots: 6, plainHomes: 3, decentHomes: 4, comfortableHomes: 2 };

/** You may go this far under zero. Then you can build nothing and start no stage. */
export const CREDIT = -500;
/** Under this the old master closes the kiln. */
export const RUIN = -1000;
/** A well in a dry summer serves this many floors. */
export const DRY_WELL_FLOORS = 7;
export const DRY_MONTHS = [6, 7, 8];

/** Streets this many steps from a Plain or Decent door improve. */
export const STREET_STEPS = 2;

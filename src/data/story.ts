// The rhythm of the story: how often the sign writer speaks, and when he worries.
import { MONTH, TICK_MS } from './year';

const seconds = (n: number) => (n * 1000) / TICK_MS;

/** The story looks at the town after so many ticks, and on the first tick of each month. */
export const STORY_EVERY = 20;
/** Between two new tools, unless the guide needs the next one now. */
export const TOOL_GAP = seconds(60);
/** Between two notices, at normal speed. */
export const NOTICE_GAP = seconds(20);
/** News and hints that waited longer than this are old. */
export const NEWS_LIFE = MONTH;
/** So many notices stay on the wall. */
export const WALL_LENGTH = 40;

/** Nothing got better for so long: one hint. */
export const STUCK_TICKS = 2 * MONTH;
export const HINTS_PER_EPISODE = 2;

/** Months of food: the warning, the last warning, and when all is well again. */
export const FOOD_WARNING = { first: 4, last: 1, clear: 6 };
/** Coins: the last warning before ruin, and when all is well again. */
export const MONEY_WARNING = { last: -800, clear: 300 };
/** With this many coins above the debt the sign writer says that you could pay. */
export const DEBT_SPARE = 200;
/** Months before the end of the debt at which he warns. */
export const DEBT_WARNINGS = { year: 12, quarter: 3, last: 1 };
/** The deed counts so many people and so many settled homes. */
export const DEED_COUNTS = { people: 100, settled: 10 };

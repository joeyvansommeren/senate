import { LEVELS, type Level } from '../levels';
import { number } from './format';

/** Chosen when a free town begins. The Goals and council page says it in the same word. */
export const LEVEL_NAMES: Record<Level, string> = { calm: 'Calm', roman: 'Steady', stern: 'Stern' };
export const LEVEL_CHOICE = 'Difficulty';
/** The table in the handbook: src/data/handbook/guides.ts. */
export const LEVEL_COSTS = ['Starting coins', 'Yearly repairs', 'Fire warning'];
export function levelFigures(level: Level) {
  const { coins, upkeep, fireWarning } = LEVELS[level];
  return [number(coins), `${Math.round(upkeep * 100)}%`, `${fireWarning} months`];
}

/** Below the three buttons, for the one that is chosen: what happens to who plays it. */
export const LEVEL_LINES: Record<Level, string> = {
  calm: 'Homes usually wait four months for services.',
  roman: 'Homes usually wait two months for services. A deep debt closes your town.',
  stern: 'Partner carts stop from December to February. Fill your stores before winter.',
};
export const JANUARY_RELIEF =
  'On 1 January the lenders compare wages and repairs with taxes, sales and any gold. They forgive the shortfall up to what you owe.';
export const LEVEL_START_LINES: Record<Level, string> = {
  calm: 'In January the lenders may forgive a bad year.',
  roman: 'A deep debt closes the town.',
  stern: 'Partner carts stop from December to February.',
};
export const CALM_WORDS = {
  undoCredit: 'We reached the credit limit. I cleared Undo.',
  forgiven: 'The lenders forgave part of our debt. I wrote the sum in the book of coins.',
  restart: 'The lenders left room for a well and some homes. I wrote the gift in the book of coins.',
};
export const WINTER_WORDS = {
  carts: 'Partner carts return in March.',
  grain: 'Partner grain carts return in March. Set an order for spring.',
  harvest: 'Partner grain carts return in March. Order grain until the harvest.',
  keepFood: 'Keep food at home. Partner grain carts return in March.',
  sell: 'Open Goods and trade. Set a sale for spring.',
  stone: 'The quarry yard is full. Lay stone on busy streets, or set a sale for spring.',
};
export function levelPrice(level: Level) {
  const [coins, repairs, warning] = levelFigures(level);
  return `${coins} coins. Repairs ${repairs}. Fire warning ${warning}.`;
}
/** A town from before the levels had rules of their own differs only in its figures. */
export function levelDescription(level: Level, hasRules = false) {
  const [coins, repairs, warning] = levelFigures(level);
  const rules = level === 'calm' ? `${LEVEL_LINES.calm} ${JANUARY_RELIEF}` : LEVEL_LINES[level];
  return `${hasRules ? `${rules} ` : ''}Start with ${coins} coins. Repairs cost ${repairs} of what you build each year, paid monthly. You get ${warning} of warning before a fire.`;
}

// What the sign writer says in The Creditor and in Bread for Rome. Each task has the building or the button, and the day.
import type { Good, Kind } from '../../sim/types';
import { number, plural, yearName } from './format';
import { GOOD_NAMES, inSentence, MONTH_NAMES } from './rules';

const coins = (n: number) => `${number(n)} ${plural(n, 'coin', 'coins')}`;
const months = (n: number) => `${n} ${plural(n, 'month', 'months')}`;
export const dateOf = (month: number, year: number) => `1 ${MONTH_NAMES[month - 1]} ${yearName(year)}`;
export const OLD_STORY = {
  /** The creditor. */
  owes: (left: number, day: string) =>
    `${number(left)} is on his door. I have to bring it to nought before ${day}.`,
  behind: (left: number, day: string, short: number) =>
    `We owe ${number(left)} before ${day}. As we live now, ${coins(short)} will be missing.`,
  pay: (part: number) => `Open Money. Pay ${number(part)} coins to Cominius.`,
  saveFor: (part: number, short: number) =>
    `Keep the chest shut. ${coins(short)} more, then pay ${number(part)}.`,
  /** Bread for Rome. */
  sent: (sent: number, all: number, time: number) =>
    `${sent} of ${all} loads have left for Rome. ${months(time)} left. That asks for ${Math.max(1, Math.ceil(((all - sent) * 12) / Math.max(1, time)))} loads a year.`,
  wait: (left: number, day: string) =>
    `Keep the carts full. ${left} more ${plural(left, 'load', 'loads')} before ${day}.`,
  buy: (good: Good, loads: number) =>
    `Open Goods and trade. Buy ${GOOD_NAMES[good].toLowerCase()} under ${loads} loads.`,
  /** Both. */
  sell: (good: Good, keep: number) =>
    `Open Goods and trade. Sell ${GOOD_NAMES[good].toLowerCase()}. Keep ${keep} loads at home.`,
  /** No day: who waits would see it move. What is left of the time stands in the sentence above it. */
  build: (kind: Kind) => `Place one more ${inSentence(kind)} here.`,
  save: (short: number, kind: Kind) =>
    `Keep the chest shut. ${coins(short)} more for the ${inSentence(kind)}.`,
  hands: (kind: Kind) => `The next ${inSentence(kind)} wants hands. Place more house plots.`,
};

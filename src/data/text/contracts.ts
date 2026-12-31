// The same question appears on the sign and in Goods and trade.
import type { Partner, TownOrder } from '../../sim/types';
import { CONTRACT } from '../contracts';
import { GOOD_DEFS, LOAD } from '../goods';
import { BUYERS } from '../townOrder';
import { number } from './format';
import { GOOD_NAMES, PARTNER_NAMES } from './rules';
import { TOWN_ORDER } from './townOrder';
import { exactLoads } from './ui';

const years = CONTRACT.wait / 12;
const eachAutumn = exactLoads(2 * CONTRACT.perVisit);
const cost = (units: number) => Math.round((units * CONTRACT.price) / LOAD);
const writes = ({ partner }: TownOrder, line: string) =>
  `${BUYERS[partner]} of ${PARTNER_NAMES[partner]} writes, “${line}”`;

/** What he remembers years later. The quay is at Pisae, the stall on the market of Mediolanum. The two take turns. */
const MEMORIES = {
  kept: {
    quay: [
      'You kept your word twice. Your place on the quay is still yours.',
      'You kept your word, and I slept through two winters. I should like a third.',
    ],
    stall: [
      'You kept both dates. Your measure still hangs at my stall.',
      'You kept both dates. The man at the next stall asks for your name. I have not told him.',
    ],
  },
  broken: {
    quay: [
      'Your order once ran short. I had men waiting on the quay. They still ask me about it.',
      'Your order once ran short. I count twice now, and then I ask somebody.',
    ],
    stall: [
      'Your order once ran short. I borrowed from the next stall. He mentions it.',
      'Your order once ran short. I kept my half of the tablet. It is a good reminder.',
    ],
  },
};

export const BARGAIN = {
  /** They fit in one row of the sign with the no, and stand before the lines that explain them. */
  one: '1 year',
  two: '2 years',
  pay: ({ units, good }: TownOrder, coins: number) => `${exactLoads(units)} ${TOWN_ORDER.offer(good, coins)}`,
  repeat: `Same again. Each autumn up to ${eachAutumn} of grain at ${CONTRACT.price} coins, not ${GOOD_DEFS.grain.costs}.`,
  risk: (other: Partner) =>
    `For that, no grain sales and no order from ${PARTNER_NAMES[other]}. One late order ends it.`,
  locked: (partner: Partner) => `No grain sales until the bargain with ${PARTNER_NAMES[partner]} ends.`,
  winter: 'Bargain',
  first: 'Year 1 of 2. A late order ends the bargain.',
  earned: 'Year 1 of 2. The same order comes in March.',
  second: 'Year 2 of 2, and the last.',
  broken: `A late order ended the bargain. No new one for ${years} years.`,
  keptBoth: 'We kept our word both years.',
  waits: `Grain comes in October and November. Up to ${eachAutumn}, for ${cost(2 * CONTRACT.perVisit)} coins.`,
  received: (units: number) =>
    `The bargain brought ${exactLoads(Math.round((units * 10) / LOAD) * (LOAD / 10))} of grain, for ${number(cost(units))} coins.`,
  late: (order: TownOrder) =>
    writes(
      order,
      `I counted ${order.sent ? exactLoads(order.sent) : 'nothing'}. We had said ${exactLoads(order.units)}. I have broken the long tablet. For ${years} years I ask for one order at a time.`,
    ),
  kept: (order: TownOrder) =>
    writes(order, 'Both orders came in time. I had a complaint ready for each. They burn well.'),
  remembers: (order: TownOrder, kept: boolean) => {
    const lines = MEMORIES[kept ? 'kept' : 'broken'][order.partner === 'pisae' ? 'quay' : 'stall'];
    const line = lines[Math.floor(order.due / 12) % lines.length];
    return `${TOWN_ORDER.asks(order)} for ${exactLoads(order.units)} of ${GOOD_NAMES[order.good].toLowerCase()}. “${line}”`;
  },
};

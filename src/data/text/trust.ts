import { WINTER_SHIFT, WORK_YEAR } from '../trust';
import { plural } from './format';

const { hands, wage, months } = WINTER_SHIFT;
const limit = hands * wage * months;
export const WORK_WORDS = {
  warn: 'Work was scarce. This family may leave in March. Bring water or open People and give the potters 1 month of winter work.',
  warnLate:
    'This family may leave in March. There is too little time for the potters now. Bring water to their door.',
  left: 'Another year short of work. The family left. Newcomers wait six months for this plot.',
  stayed: 'The family unpacked. They have put the cups back on the shelf.',
  empty: (n: number) =>
    `The family left to find work. Newcomers wait another ${n} ${plural(n, 'month', 'months')}.`,
  well: 'They may leave in March. Make sure a well serves this home.',
  last: (n: number) =>
    `Last year each hand went ${n} ${plural(n, 'month', 'months')} without pay on average.`,
  first: 'In March we count a full year of work.',
  door: 'One family',
  warning: 'may leave in March. Bring water or give the potters 1 month of work.',
  progress: (percent: number) =>
    `may leave in March. Bring water or let the potters finish their month (${percent}% done).`,
  late: 'may leave in March. Bring water. A shift alone is too short now.',
  watered: 'has water. Keep it until payday.',
  answered: 'has a month’s winter work. They can stay.',
  later: `From December to February, ${hands} spare hands can help fire pottery.`,
  terms: `${hands} spare hands can fire one kiln 50% faster until March, for ${hands * wage} coins a month.`,
  hire: 'Hire for winter',
  release: 'End the shift',
  working: 'The extra potters are at work.',
  noKiln: 'The potters need a kiln at work.',
  short: `The kiln needs ${hands} spare hands.`,
  earned: (coins: number) =>
    coins > 0 && coins < 1
      ? 'They have earned less than 1 coin.'
      : `Extra pay so far, ${Math.floor(coins)} ${plural(Math.floor(coins), 'coin', 'coins')}.`,
};

export const WORK_GUIDE = [
  'In new free towns, People shows the average time each hand went without pay. We count from March to March, including work at harvest. A quiet winter alone does no harm.',
  `After ${WORK_YEAR.shortfall} months without pay, a family in a Bare home without water may give notice. Find their door on People. Bring water, give the extra potters a month of work or keep the next year below ${WORK_YEAR.shortfall} months without pay.`,
  `Otherwise they may leave next March. New families wait ${WORK_YEAR.empty} months for that plot. On Calm nobody leaves for lack of work.`,
  `From December to February, choose “${WORK_WORDS.hire}” on People. The family has first call. The extra ${hands} hands help one kiln fire pottery 50% faster. Other work comes first. The kiln still needs wood, clay and room.`,
  `Pay ${wage} coins per hand for each full month worked, up to ${limit} coins in all. End the shift at any time. The town still owes the wages earned.`,
];

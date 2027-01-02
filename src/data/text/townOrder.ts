// The words of the one order a year in free play. Who writes for each partner is in data/townOrder.ts.
import type { Good, HomePartner, TownOrder } from '../../sim/types';
import { LOAD } from '../goods';
import { BUYERS, type Need, ORDERS, REASONS } from '../townOrder';
import { number, plural } from './format';
import { GOOD_NAMES, loads, MONTH_NAMES, PARTNER_NAMES } from './rules';

const DAY = `1 ${MONTH_NAMES[ORDERS.dueIn - 1]}`;
const small = (good: Good) => GOOD_NAMES[good].toLowerCase();
/** 80 -> 4 loads of pork */
const amount = ({ units, good }: Pick<TownOrder, 'units' | 'good'>) => `${loads(units)} of ${small(good)}`;

// First the sentence kept in saved orders, then the short reason for the panel and the wall.
type Reason = [stored: string, shown: string];
// Only those of the map write such a letter.
const WHY: Record<HomePartner, Partial<Record<Need, (good: Good) => Reason>>> = {
  pisae: {
    feast: (good) =>
      good === 'cloth'
        ? [
            'The bride needs the cloth before the wedding in November.',
            'The bride wants our cloth for her veil.',
          ]
        : [
            'They hold a feast. The wedding party comes by boat in October.',
            'They hold a feast. Even the boatmen are invited.',
          ],
    hunger: () => [
      'Their harvest was poor. They need food before winter.',
      'Their harvest was poor. They need food before winter.',
    ],
    builders: (good) =>
      good === 'pottery'
        ? [
            'The masons start on the quay at dawn. They eat from one bowl.',
            'The masons start on the quay at dawn. They eat from one bowl.',
          ]
        : [
            'The men on the quay have asked for winter cloaks.',
            'The men on the quay have asked for winter cloaks.',
          ],
  },
  cortona: {
    feast: (good) =>
      good === 'cloth'
        ? [
            'The bride wants a strip of the same cloth for each of her sisters.',
            'The bride wants a strip of the same cloth for each of her sisters.',
          ]
        : [
            'They hold a feast. Another bench has arrived since they counted the guests.',
            'They hold a feast. Another bench has arrived since they counted the guests.',
          ],
    hunger: () => [
      'Their harvest was poor. They ask us to send what we can spare.',
      'Their harvest was poor. They ask us to send what we can spare.',
    ],
    builders: (good) =>
      good === 'pottery'
        ? [
            'The masons eat in shifts. They have one bowl between three.',
            'The masons eat in shifts. They have one bowl between three.',
          ]
        : [
            'The masons sleep beside the wall. The nights have turned cold.',
            'The masons sleep beside the wall. The nights are cold.',
          ],
  },
  mediolanum: {
    feast: (good) =>
      good === 'cloth'
        ? [
            'Her brother marries in October. She wants the table and the guests in one colour.',
            'The bride wants one colour for every table.',
          ]
        : [
            `They hold a feast. The cooks have asked twice when the ${small(good)} comes.`,
            `They hold a feast. The cooks have asked twice when the ${small(good)} comes.`,
          ],
    hunger: () => [
      'The rain took their harvest. They need food before winter.',
      'The rain took their harvest. They need food before winter.',
    ],
    builders: (good) =>
      good === 'pottery'
        ? [
            'The masons live in a camp by the wall. They eat from the lids of their pots.',
            'The masons eat from the lids of their pots.',
          ]
        : [
            'The masons live in a camp by the wall. The mornings are white already.',
            'The masons woke to frost on their blankets.',
          ],
    market: () => [
      'The farms of the plain come to their market. Two stalls stand empty.',
      'The farms of the plain come to their market. Two stalls stand empty.',
    ],
  },
  clavenna: {
    feast: (good) =>
      good === 'cloth'
        ? [
            'They give a cloak to each guide who brought people over the pass.',
            'Each guide gets a cloak for the crossing.',
          ]
        : [
            'They hold a feast for the guides of the pass, before the snow.',
            'They hold a feast for the mountain guides.',
          ],
    hunger: () => [
      'Frost took their harvest. They need food before the road closes.',
      'Frost took their harvest. They need food for winter.',
    ],
    builders: (good) =>
      good === 'pottery'
        ? [
            'Forty men mend the road to the pass. They share six bowls.',
            'Forty men mend the road to the pass. They share six bowls.',
          ]
        : [
            'Forty men mend the road to the pass. They sleep where the work ends.',
            'Forty men mend the road to the pass. They sleep where the work ends.',
          ],
    pass: () => [
      'Snow closes their road until May. Last winter they counted too low.',
      'Snow lies on their road for months. Last winter they counted too low.',
    ],
  },
};
export const orderWhy = (need: Need, { partner, good }: TownOrder) =>
  WHY[partner as HomePartner][need]!(good)[1];

// Older requests can outlive the order. Read the reason that was saved with each one.
const shortReasons = new Map<string, string>();
for (const buyer of Object.values(WHY))
  for (const reason of Object.values(buyer))
    for (const good of Object.keys(REASONS) as Good[]) {
      const [stored, shown] = reason(good);
      shortReasons.set(stored, shown);
    }

export function orderNotice(key: string, text: string) {
  if (key.startsWith('order-asked-')) {
    const start = text.indexOf('. ') + 2;
    const reason = shortReasons.get(text.slice(start));
    if (reason) return text.slice(0, start) + reason;
  }
  if (key.startsWith('order-late-') && text.startsWith(`${DAY}. We sent 0 of `))
    return text.replace('We keep the pay for what we sent.', 'No pay yet.');
  return text;
}

/** One for each order that arrives in full, and after the last one he only names what was sent. */
export const DONE_LINES: ((buyer: string) => string)[] = [
  (buyer) => `${buyer} counted twice. The second time was for the pleasure.`,
  (buyer) => `${buyer} asked the driver to stay for supper. He brought home a cheese.`,
  (buyer) => `${buyer} wrote our name on the wall of the store, below a cousin’s.`,
  (buyer) => `${buyer} sent the sacks back, washed and folded.`,
  (buyer) => `${buyer} walked beside the cart as far as the bridge.`,
  (buyer) => `${buyer} has named the mule. The mule has not been told.`,
];
/** What the sign writer paints. */
type Line = (order: TownOrder & { need: Need }) => string;
/** Only what was asked, or what was sent. */
export const shortLine = (what: 'asked' | 'done', order: TownOrder) =>
  what === 'asked'
    ? `${BUYERS[order.partner]} of ${PARTNER_NAMES[order.partner]} asks us for ${amount(order)}.`
    : `${PARTNER_NAMES[order.partner]} has its ${amount(order)}.`;
export const ORDER_LINES: Record<'asked' | 'done' | 'late', Line> = {
  asked: (order) =>
    `${shortLine('asked', order)} ${WHY[order.partner as HomePartner][order.need]!(order.good)[0]}`,
  done: (order) => `${shortLine('done', order)} ${DONE_LINES[0](BUYERS[order.partner])}`,
  late: (order) =>
    `${DAY}. We sent ${order.sent / LOAD} of ${loads(order.units)} to ${PARTNER_NAMES[order.partner]}. We keep the pay for what we sent.${order.smaller ? '' : ' We lose the extra coins.'}`,
};

/** On the panel of the sign writer and on the trade page. */
export const TOWN_ORDER = {
  title: 'The order of the year',
  /** Beside his reason: this order takes from our own table. */
  fish: 'Fish is our food too.',
  asks: ({ partner }: TownOrder) => `${BUYERS[partner]} of ${PARTNER_NAMES[partner]} asks`,
  short: (order: TownOrder) => `${amount(order)} for ${PARTNER_NAMES[order.partner]}`,
  /** The question. The first words are those on the button. The coins count what he adds when all of it is there in time. */
  offer: (good: Good, coins: number) => `of ${small(good)} before December, for ${number(coins)} coins.`,
  /** The town would send loads of a partner. */
  bought: (coins: number) =>
    `Some of it was bought. That brings ${number(coins)} ${plural(coins, 'coin', 'coins')} less.`,
  less: (coins: number, inTime: number) =>
    `for ${number(coins)} coins. At this pace ${inTime || 'none'} ${inTime === 1 ? 'is' : 'are'} ready.`,
  thanks: ({ partner, good }: Pick<TownOrder, 'partner' | 'good'>, loads: number) =>
    `If it is all there, ${PARTNER_NAMES[partner]} takes up to ${loads} more loads of ${small(good)} next year.`,
  amount: ({ units }: TownOrder) => loads(units),
  ordinary: 'We agreed on the usual price. No bonus.',
  thanksNow: ({ partner, good }: Pick<TownOrder, 'partner' | 'good'>, from: number, to: number) =>
    `This year ${PARTNER_NAMES[partner]} can buy up to ${to} loads of ${small(good)} instead of ${from}.`,
  take: 'Take it',
  refuse: 'No',
  refused: `You can still say yes before 1 ${MONTH_NAMES[ORDERS.answerUntil - 1]}.`,
  sent: (sent: string, onCart: string) =>
    onCart === '0' ? `${sent} sent.` : `${sent} sent, and ${onCart} on the way.`,
  monthsLeft: (n: number) => (n < 1 ? 'The last days' : `${n} ${plural(n, 'month', 'months')} left`),
  inTime: 'At this pace we can load it all in time.',
  tooSlow: (now: number, all: number) =>
    `At this pace, ${now} of ${all} ${plural(all, 'load', 'loads')} by December.`,
};

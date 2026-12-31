// The count at Comum uses the town's receipts. A promise to a cart, dust still in the hut
// and a mint still at work are all too early. The answers already survive a save.
import { COIN } from '../data/coin';
import { LOAD } from '../data/goods';
import type { ChoiceDef } from '../data/scenarios/form';
import { KNOT } from '../data/scenarios/knot';
import { KNOT_STEPS } from '../data/text/knot';
import { BARGE, OX_CART, PARTNER_DEFS } from '../data/trade';
import { MONTH } from '../data/year';
import { coinFace, coinSaid, wantsMint } from './coin';
import { coinTotal } from './coins';
import { washerOf } from './gold';
import { onTheWay, stockOf } from './goods';
import { siteTicks } from './sites';
import type { Town } from './town';
import { paidUnits, tradeOrder } from './trade';
import type { GuideStep, ScenarioBook } from './types';

type Weighing = { t: Town; book: ScenarioBook };

// Wool is the only export in this story. January moves paid loads into the annals.
function woolUnits({ t, book }: Weighing) {
  if (book.id !== KNOT.id) return 0;
  const before = t.state.freePlay!.annals?.reduce((sum, year) => sum + year.sold, 0) ?? 0;
  return before + paidUnits(t);
}

const woolPaid = (f: Weighing) => Math.floor(woolUnits(f) / LOAD);
const fromLetters = (book: ScenarioBook) =>
  Object.entries(KNOT.receipts).reduce(
    (sum, [answer, bags]) => sum + (book.answers.includes(answer) ? bags : 0),
    0,
  );
const goldPaid = (t: Town) => Math.floor(coinTotal(t, 'gold'));
export const sampleCoin = (t: Town) => KNOT.sample(coinFace(t) ? coinSaid(t) : undefined);

export const BAG_MEASURES = {
  woolPaid,
  backing: ({ t }: Weighing) =>
    coinFace(t) ? Math.max(0, Math.min(goldPaid(t), Math.floor(t.state.money))) : 0,
  struck: ({ t }: Weighing) => Number(!!coinFace(t)),
  bags: (f: Weighing) => Math.min(KNOT.bags, woolPaid(f) + fromLetters(f.book)),
};

export function whyNotPledge(t: Town, choice: ChoiceDef) {
  const book = t.state.freePlay?.scenario;
  const cost = -(choice.does.coins ?? 0);
  if (book?.id !== KNOT.id || book.letter !== 'pledge' || cost <= 0) return '';
  if (!coinFace(t)) return KNOT.needBronze;
  return goldPaid(t) < cost ? KNOT.needGold(cost) : '';
}

const advice = (key: keyof typeof KNOT_STEPS): GuideStep => ({
  id: `knot-${key}`,
  done: false,
  ...KNOT_STEPS[key],
});

// After shearing, allow even a new quay for every visit through October.
// The November cart is the last before the count.
function roomOnFutureTrips(t: Town, ends: number) {
  const visits = ends - t.month() - Number(t.state.tick % MONTH >= PARTNER_DEFS.clavenna.comes);
  return visits > 0 ? (visits - 1) * BARGE + OX_CART : 0;
}

function beforeWeighing({ t, book }: Weighing, hasFlock: boolean, ticksLeft: number) {
  if (!hasFlock && book.answers.includes('doors/shut')) return advice('private');
  const hut = washerOf(t);
  const mint = t.listOf('mint', ['mint'])[0];
  const striking = COIN.striking - (t.state.freePlay!.coin?.worked ?? 0);
  const building = mint ? (mint.site ?? 0) : siteTicks(t, 'mint');
  const tooLate = !coinFace(t) && ticksLeft < building + striking;
  // The changer pays for the last dust on the first day of March.
  if (tooLate || (ticksLeft < MONTH && goldPaid(t) < 120)) return hasFlock ? undefined : advice('flock');
  if (!coinFace(t)) {
    if (mint?.paused) return advice('restartMint');
    if (!mint && wantsMint(t)) return advice('mint');
    if (!mint && hut) return advice('picture');
  }
  if (ticksLeft > MONTH && goldPaid(t) < 120) {
    if (hut?.paused) return advice('restartHut');
    if (!hut && ticksLeft > MONTH + siteTicks(t, 'goldWasher')) return advice('sand');
  }
}

/** Leave the calendar to the file. Interrupt it only for work this town needs. */
export function knotGuide(f: Weighing & { food: number }): GuideStep | undefined {
  const { t, book } = f;
  const folds = t.listOf('sheep', ['sheep']);
  const wool = stockOf(t, 'wool') + onTheWay(t, 'wool');
  const need = (KNOT.bags - fromLetters(book)) * LOAD - woolUnits(f);
  // Promises reduce what we must still order, never what Vettia owes us.
  const promised = (t.state.freePlay!.trade.done.clavenna.sold.wool ?? 0) - paidUnits(t);
  const toSell = need - promised;
  const hasFlock = folds.length > 0 || wool > 0;
  const weighed = 'pledge' in book.told || 'road' in book.told;
  // The town begins in May. The weighing is on 1 April and shearing ends on 1 June.
  const april = (book.ends - 8) * MONTH;
  const june = (book.ends - 6) * MONTH;
  if (need > 0 && t.state.tick >= june) {
    if (wool < need) return advice('short');
    if (roomOnFutureTrips(t, book.ends) < toSell) return advice('late');
  }
  const yard = wantsMint(t) || !!coinFace(t) || !!washerOf(t);
  if (need > 0 && !weighed) {
    if (yard) {
      const step = beforeWeighing(f, hasFlock, april - t.state.tick);
      if (step) return step;
    }
    if (!hasFlock && !yard) return 'doors' in book.told ? advice('flock') : undefined;
  }
  if (need > 0 && !hasFlock && weighed && t.state.tick + siteTicks(t, 'sheep') < june) return advice('flock');
  const sale = tradeOrder(t, 'clavenna', 'wool');
  if (toSell > 0 && hasFlock && (sale.kind !== 'sell' || sale.loads > 0)) return advice('sale');
  const grain = tradeOrder(t, 'mediolanum', 'grain');
  if (
    (need > 0 || f.food < 4) &&
    (grain.kind !== 'buy' || grain.loads < 5) &&
    t.state.tick < (book.ends - 1) * MONTH + PARTNER_DEFS.mediolanum.comes
  )
    return advice('grain');
  if (!('doors' in book.told)) return advice('doors');
  if (!weighed && hasFlock && !yard) {
    if (folds.length === 1 && book.answers.includes('doors/shut')) return advice('second');
    return advice('meadow');
  }
}

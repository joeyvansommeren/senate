// What each order of the player waits for, and when its next load moves. The trade page and the panels of the works ask here, and it
// asks the same look ahead as the balance does.
import { isBlock } from '../data/goods';
import { TRADE_WAITS } from '../data/text/trade';
import { PARTNER_DEFS, partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { monthsLeft, monthsUntil, waitsAtGates } from './arrivals';
import { isRoadShut } from './events';
import { noRoom } from './goods';
import { type ExpectedTrip, yearAhead } from './outlook';
import { visitOf } from './posts';
import { priceNow } from './prices';
import { comingTo } from './promises';
import { coinsKept, hasPlace, leastOf, maySendSecond } from './secondCart';
import { availableAt } from './stores';
import type { Town } from './town';
import { canPay, tradeRows } from './trade';
import type { Good, Partner, TradeRow } from './types';

export interface NextLoad {
  /** Why it waits, in words. Empty if it goes with the next visit, or is on its way. */
  why: string;
  /** Months from now until it is unloaded here, or paid for. Undefined if that is more than a year away, or if nobody can say it. */
  after?: number;
  /** Nobody can say it: the reason goes only when the player does something. */
  isUnsure?: true;
  /** He is in the town with it now. */
  isHere: boolean;
  /** The town has what the player asked for, or nothing to spare. So nobody has to look at it. */
  isContent: boolean;
}
const nameOf = (partner: Partner, good: Good) => `${partner} ${good}`;
const isActive = ({ order, way }: TradeRow) => order.kind === way;

/** Who has it with him, and is in the town or on the water before it. */
const onRoad = (t: Town, { partner, good, way }: Pick<TradeRow, 'partner' | 'good' | 'way'>) =>
  t.state.walkers.find(
    ({ trip }) =>
      trip?.partner === partner &&
      (trip.stops.some(
        (stop) => stop.good === good && stop.units > 0 && (stop.way === 'in') === (way === 'buy'),
      ) ||
        (way === 'sell' && !!trip.load[good])),
  );
/** Our own ship is on her way to him. What she buys there is not written down yet. */
const isOut = (t: Town, partner: Partner) =>
  t.state.walkers.some(({ trip, left }) => trip?.partner === partner && trip.own !== undefined && left !== 1);
/** His next visit, in months from now. */
function nextVisit(t: Town, partner: Partner) {
  const isPast = t.state.tick % MONTH >= PARTNER_DEFS[partner].comes;
  for (let after = Number(isPast); after <= 12; after++) if (visitOf(t, partner, after)) return after;
  return undefined;
}
/** The town can have it, and still he does not bring or take it on his next visit. Why? */
function goesFirst(t: Town, { partner, good, way }: TradeRow, trips: ExpectedTrip[], after: number) {
  const month = t.month() + after;
  if (way === 'buy' && isBlock(good) && !maySendSecond(t, partner, month)) {
    if (visitOf(t, partner, after)?.by === 'water' && good !== 'marble') return TRADE_WAITS.noBoat(good);
    if (isRoadShut(t, partner, month)) return TRADE_WAITS.byRoad(good);
  }
  if (way === 'buy' && !hasPlace(t, good)) return noRoom(t, good);
  const canSend = way === 'buy' && maySendSecond(t, partner, month);
  if (canSend && canPay(t, good, priceNow(t, partner, good, 'buy'), coinsKept(t)) < leastOf(good))
    return TRADE_WAITS.foodFirst;
  const his = trips.filter((trip) => trip.partner === partner && trip.after === after);
  if (way === 'sell' && his.some(({ forOrder }) => forOrder)) return TRADE_WAITS.orderFills;
  const isSold = (one: Good) =>
    tradeRowsOf(t).some((row) => row.good === one && row.way === 'sell' && isActive(row));
  const others = [...new Set(his.map((trip) => trip.good))].filter(
    (one) => one !== good && isSold(one) === (way === 'sell'),
  );
  // Nothing that we can see goes before it. Then only the month is true.
  if (!others.length) return TRADE_WAITS.notNext;
  return way === 'sell' ? TRADE_WAITS.dearer(others) : TRADE_WAITS.full(others);
}

const NEARLY = MONTH / 4;
/** He is nearly here, takes only what lies ready at his post, and there is not enough of it. Gives the post. */
function emptyPost(t: Town, { partner, good, way }: TradeRow, visit: number | undefined) {
  const post = way === 'sell' && visit === 0 ? visitOf(t, partner)?.post : undefined;
  const ticks = PARTNER_DEFS[partner].comes - (t.state.tick % MONTH);
  return post && ticks <= NEARLY && availableAt(t, post, good) < leastOf(good) ? post : undefined;
}
/** These go only when the player does something, or by chance. So no month stands beside them. */
const isOpenEnd = (why: string, t: Town, { good, order }: TradeRow) =>
  [
    ...[
      TRADE_WAITS.street,
      TRADE_WAITS.gates,
      TRADE_WAITS.quay,
      TRADE_WAITS.coins,
      TRADE_WAITS.needed,
      TRADE_WAITS.spread,
    ],
    ...[TRADE_WAITS.over(order.loads), noRoom(t, good)],
  ].includes(why);

const rowsNow = new WeakMap<Town, { key: string; rows: TradeRow[] }>();
function tradeRowsOf(t: Town) {
  const key = keyOf(t);
  const last = rowsNow.get(t);
  if (last?.key === key) return last.rows;
  const rows = tradeRows(t);
  rowsNow.set(t, { key, rows });
  return rows;
}
const keyOf = (t: Town) => `${t.state.tick} ${t.revision}`;
const known = new WeakMap<Town, { key: string; all: Map<string, NextLoad> }>();
/** Every order of the player. */
export function nextLoads(t: Town): Map<string, NextLoad> {
  const key = keyOf(t);
  const last = known.get(t);
  if (last?.key === key) return last.all;
  const { trips } = yearAhead(t);
  const all = new Map<string, NextLoad>();
  for (const row of tradeRowsOf(t).filter(isActive)) {
    const { partner, good, way } = row;
    const name = nameOf(partner, good);
    const carrier = onRoad(t, row);
    if (carrier) {
      const isBarred = waitsAtGates(t, carrier);
      all.set(name, {
        ...{ why: isBarred ? TRADE_WAITS.gates : '', isHere: true, isContent: false },
        ...(!isBarred && { after: monthsLeft(t, carrier, way, good) }),
      });
      continue;
    }
    const visit = nextVisit(t, partner);
    const post = row.why ? undefined : emptyPost(t, row, visit);
    // What stands in the way today still does so when he comes in this month.
    const isSoon = visit === 0 && (!!row.why || !!post);
    const trip = trips.find(
      (one) => one.partner === partner && one.good === good && !one.forOrder && !(isSoon && !one.after),
    );
    const isLate = visit === undefined || !trip || trip.after > visit;
    const why =
      row.why || (post ? TRADE_WAITS.toPost(post.kind) : isLate ? goesFirst(t, row, trips, visit ?? 0) : '');
    // He could have taken it in this month, and misses it by a little. The year ahead counted on that visit.
    const isMissed = !trip && trips.some((one) => one.partner === partner && one.good === good && !one.after);
    const isUnsure =
      isMissed ||
      isOpenEnd(why, t, row) ||
      (way === 'buy' && isOut(t, partner)) ||
      (!!post && comingTo(t, post.id, good) > 0);
    const after = trip && !isUnsure ? monthsUntil(t, trip, way, trips) : undefined;
    const isContent = why === TRADE_WAITS.enough || why === TRADE_WAITS.over(row.order.loads);
    all.set(name, {
      ...{ why, isHere: false, isContent },
      ...(after !== undefined && { after }),
      ...((isUnsure || (trip && after === undefined)) && { isUnsure: true as const }),
    });
  }
  known.set(t, { key, all });
  return all;
}
export const nextLoadOf = (t: Town, partner: Partner, good: Good) => nextLoads(t).get(nameOf(partner, good));

/** For a work that waits for this good: who brings it first, and why not sooner. Undefined if the player ordered it from nobody. */
export function supplyOf(t: Town, good: Good): (NextLoad & { partner: Partner }) | undefined {
  const all = partnersOf(t.map).flatMap((partner) => {
    const row = tradeRowsOf(t).find(
      (one) => one.partner === partner && one.good === good && one.way === 'buy',
    );
    const next = row && isActive(row) ? nextLoadOf(t, partner, good) : undefined;
    return next ? [{ ...next, partner }] : [];
  });
  return all.sort((a, b) => Number(b.isHere) - Number(a.isHere) || (a.after ?? 99) - (b.after ?? 99))[0];
}
/** Who sells this good, for a player who ordered it from nobody. */
export const sellersOf = (t: Town, good: Good) =>
  tradeRowsOf(t)
    .filter((row) => row.good === good && row.way === 'buy')
    .map(({ partner }) => partner);
/** Units of this good that traders bring now, whoever ordered them, and the one who is here first. */
export function incoming(t: Town, good: Good) {
  const all = t.state.walkers.flatMap((w) => {
    const units = (w.trip?.stops ?? []).reduce(
      (sum, stop) => sum + (stop.way === 'in' && stop.good === good ? stop.units : 0),
      0,
    );
    if (!units) return [];
    const { partner } = w.trip!;
    const isBarred = waitsAtGates(t, w);
    const after = isBarred ? undefined : monthsLeft(t, w, 'buy', good);
    return [{ partner, units, why: isBarred ? TRADE_WAITS.gates : '', after }];
  });
  const [first] = all.sort((a, b) => (a.after ?? 99) - (b.after ?? 99));
  return first && { ...first, units: all.reduce((sum, { units }) => sum + units, 0) };
}

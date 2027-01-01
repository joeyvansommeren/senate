// The quay: its carts bring together what the next barge will buy, and carry away what the last one brought.

import { COLLECTS, isPostKind, PORT } from '../data/posts';
import { PARTNER_DEFS, partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { bringAway, fetch } from './carts';
import { doorsOf, isJoined } from './ground';
import { roomPlan } from './places';
import { visitOf } from './posts';
import { comingTo } from './promises';
import { availableAt, has, isOpenStore } from './stores';
import type { Town } from './town';
import { takenOrder } from './townOrder';
import { goodsToTrade, leftThisYear, mayLeave, mayLeaveForOrder } from './trade';
import type { Bld, Good, Partner, Stock } from './types';
import { lackingGoods } from './works';

/** He comes only over the water, and only to a port. */
const isShipped = (partner: Partner) => PARTNER_DEFS[partner].guest === 'port';
/** From its warehouse on a port collects for the ships of so many months. */
const monthsAhead = (port: Bld) => ((port.work?.done ?? 0) >= PORT.store ? COLLECTS : 1);
/** Units of each good that should lie ready for the next traders who stop here. */
function readyFor(t: Town, quay: Bld): Stock {
  const ready: Stock = {};
  const tick = t.state.tick % MONTH;
  /** What lies there for one partner, over all his visits. */
  let forHim: Stock = {};
  // The ships come first: they pay more, and what lies ready for them no ox takes away.
  const partners = [...partnersOf(t.map)].sort((a, b) => Number(isShipped(b)) - Number(isShipped(a)));
  for (const partner of partners) {
    const next = tick < PARTNER_DEFS[partner].comes ? 0 : 1;
    forHim = {};
    const ahead = quay.kind === 'port' && isShipped(partner) ? monthsAhead(quay) : 1;
    for (let after = next; after < next + ahead; after++) prepare(partner, after, after === next);
  }
  function prepare(partner: Partner, after: number, isNext: boolean) {
    const visit = visitOf(t, partner, after);
    if (visit?.post !== quay) return;
    const order = isNext ? takenOrder(t, partner) : undefined;
    const ordered = order ? Math.min(visit.room, mayLeaveForOrder(t, order.good, quay)) : 0;
    if (order) ready[order.good] = (ready[order.good] ?? 0) + ordered;
    let free = visit.room - ordered;
    for (const good of goodsToTrade(t, partner, 'sell')) {
      // What lies ready for one cannot wait for the next one too.
      const may = mayLeave(t, partner, good, quay) - (ready[good] ?? 0);
      const mine = forHim[good] ?? 0;
      const units = Math.max(0, Math.min(free, leftThisYear(t, partner, 'sell', good) - mine, may));
      ready[good] = (ready[good] ?? 0) + units;
      forHim[good] = mine + units;
      free -= units;
    }
  }
  // The builders of the next stage take what they wait for from every cart.
  if (isPostKind(quay.kind)) for (const [good] of lackingGoods(quay)) delete ready[good];
  return ready;
}

/** The room in the stores behind the quay, less what lies on the quay already. A barge brings no more than this, all its goods
 * together, else they would stay on the quay. */
export function roomBehind(t: Town, quay: Bld) {
  const doors = doorsOf(t, quay);
  const plan = roomPlan(t, (b) => isOpenStore(b) && isJoined(t, doors, doorsOf(t, b), true));
  for (const good of t.rules.goods) plan.take(good, has(quay, good) + comingTo(t, quay.id, good));
  return plan;
}

export function stepQuay(t: Town, quay: Bld) {
  const ready = readyFor(t, quay);
  const goods = new Set([...Object.keys(ready), ...Object.keys(quay.stock)] as Good[]);
  for (const good of goods) {
    const aim = ready[good] ?? 0;
    const there = availableAt(t, quay, good);
    if (there > aim) bringAway(t, quay, good, there - aim);
    else if (has(quay, good) + comingTo(t, quay.id, good) < aim) fetch(t, quay, good, aim - there);
  }
}

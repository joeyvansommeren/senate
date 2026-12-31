// The quay: its carts bring together what the next barge will buy, and carry away what the last one brought.
import { BARGE, PARTNER_DEFS, partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { bringAway, fetch } from './carts';
import { doorsOf, isJoined } from './ground';
import { bargeSails } from './harbour';
import { roomPlan } from './places';
import { comingTo } from './promises';
import { availableAt, has, isOpenStore } from './stores';
import type { Town } from './town';
import { takenOrder } from './townOrder';
import { goodsToTrade, leftThisYear, mayLeave, mayLeaveForOrder } from './trade';
import { quayOfBarge } from './traders';
import type { Bld, Good, Stock } from './types';

/** Does another barge come within a month from now? */
const isBargeNear = (t: Town, comes: number) => bargeSails(t, t.state.tick % MONTH < comes ? 0 : 1);

/** Units of each good that should lie ready for the next barge. */
function readyFor(t: Town, quay: Bld): Stock {
  const ready: Stock = {};
  if (quayOfBarge(t) !== quay) return ready;
  for (const partner of partnersOf(t.map)) {
    const { hasBarge, comes } = PARTNER_DEFS[partner];
    if (!hasBarge || !isBargeNear(t, comes)) continue;
    const order = takenOrder(t, partner);
    const ordered = order ? Math.min(BARGE, mayLeaveForOrder(t, order.good, quay)) : 0;
    if (order) ready[order.good] = ordered;
    let free = BARGE - ordered;
    for (const good of goodsToTrade(t, partner, 'sell')) {
      const units = Math.min(free, leftThisYear(t, partner, 'sell', good), mayLeave(t, partner, good, quay));
      ready[good] = (ready[good] ?? 0) + units;
      free -= units;
    }
  }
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

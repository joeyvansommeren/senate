// Wages for a full month at today's staffing. The hands may find other work after a pause.
import { LOAD } from '../data/goods';
import { FREE_POOR } from '../data/text/freePlay';
import { isKiln } from './goods';
import { tileAt } from './ground';
import { wageNow } from './silver';
import { isUnpaid, jobsOf } from './staff';
import { availableAt, isOpenStore } from './stores';
import type { Town } from './town';
import { keptAtHome } from './trade';

export function pauseAdvice(t: Town) {
  const free = t.state.freePlay;
  if (!free || free.scenario) return;
  for (const shop of t.state.blds) {
    // Leave food, fuel, services and goods for sale alone. Look for a spare load in an open store.
    const good = isKiln(shop)
      ? 'pottery'
      : shop.kind === 'weaver'
        ? 'cloth'
        : shop.kind === 'claypit'
          ? 'clay'
          : undefined;
    if (!good || !shop.staffed || !jobsOf(t, shop) || isUnpaid(t, shop)) continue;
    if (
      free.order?.state === 'taken' &&
      (free.order.good === good || (good === 'clay' && free.order.good === 'pottery'))
    )
      continue;
    // A potter may be the only source of cash for the new street. The clay in the
    // stores lasts a few months. Losing the last working pit costs a year of sales.
    if (
      (free.rank ?? 0) >= 3 &&
      good === 'clay' &&
      t.state.blds.some(isKiln) &&
      !t.state.blds.some((b) => b !== shop && b.kind === 'claypit' && b.staffed && !b.paused)
    )
      continue;
    if (Object.values(free.trade.orders).some((list) => list[good]?.kind === 'sell')) continue;
    const spare = t.state.blds.reduce(
      (sum, b) => sum + (b.kind === 'store' && isOpenStore(b) ? availableAt(t, b, good) : 0),
      0,
    );
    if (spare < LOAD + keptAtHome(t, good)) continue;
    const wages = jobsOf(t, shop) * wageNow(t);
    return { task: FREE_POOR.pause(shop.kind, wages), place: tileAt(t, shop.x, shop.y) };
  }
}

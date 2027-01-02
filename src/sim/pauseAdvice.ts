// Wages for a full month at today's staffing. The hands may find other work after a pause.
import { BUILDINGS } from '../data/buildings';
import { LOAD } from '../data/goods';
import { CREDIT } from '../data/rules';
import { FREE_POOR } from '../data/text/freePlay';
import { flow, isKiln } from './goods';
import { tileAt } from './ground';
import { SPARE } from './resting';
import { wageNow } from './silver';
import { isUnpaid, jobsOf } from './staff';
import { availableAt, isOpenStore } from './stores';
import type { Town } from './town';
import { keptAtHome } from './trade';
import type { Bld, Good, Kind } from './types';
import { endOfDebt } from './yearPay';

/** What the town used in the last twelve months. In its first year nobody knows that yet. */
const yearOf = (t: Town, good: Good) => (t.month() < 12 ? Number.POSITIVE_INFINITY : flow(t, good).used);

export function pauseAdvice(t: Town) {
  const free = t.state.freePlay;
  if (!free || free.scenario) return;
  for (const shop of t.state.blds) {
    // Leave food, services and goods for sale alone. Look for a spare load in an open store.
    const good = isKiln(shop)
      ? 'pottery'
      : shop.kind === 'weaver'
        ? 'cloth'
        : shop.kind === 'claypit'
          ? 'clay'
          : shop.kind === 'forester'
            ? 'wood'
            : undefined;
    if (!good || !shop.staffed || !jobsOf(t, shop) || isUnpaid(t, shop)) continue;
    if (
      free.order?.state === 'taken' &&
      (free.order.good === good || (good === 'clay' && free.order.good === 'pottery'))
    )
      continue;
    if (Object.values(free.trade.orders).some((list) => list[good]?.kind === 'sell')) continue;
    const spare = t.state.blds.reduce(
      (sum, b) => sum + (b.kind === 'store' && isOpenStore(b) ? availableAt(t, b, good) : 0),
      0,
    );
    // Most towns live from their pottery, and every baker burns wood. The last pit or the last forester rests only when a whole year of it
    // lies in the stores. When that is gone the sign writer asks for it again: see resting.ts.
    const isLast = !t.state.blds.some((b) => b !== shop && b.kind === shop.kind && b.staffed && !b.paused);
    if (
      (good === 'wood' || (good === 'clay' && t.state.blds.some(isKiln))) &&
      isLast &&
      spare < yearOf(t, good)
    )
      continue;
    if (spare < (SPARE[good] ?? LOAD) + keptAtHome(t, good)) continue;
    const wages = jobsOf(t, shop) * wageNow(t);
    return { task: FREE_POOR.pause(shop.kind, wages), place: tileAt(t, shop.x, shop.y) };
  }
  return t.state.money < CREDIT / 4 && endOfDebt(t) === undefined ? canRest(t) : undefined;
}
/** These feed nobody, sell nothing and guard nothing. He may close them in a debt, and he opens them again after it. */
const CAN_WAIT: Kind[] = [
  'quarry',
  'baths',
  'largeBaths',
  'theatre',
  'amphitheatre',
  'library',
  'forum',
  'brickyard',
];
export const canWait = (kind: Kind) => CAN_WAIT.includes(kind) && BUILDINGS[kind].jobs > 0;
/** The dearest work that the town can do without for a while. */
function canRest(t: Town) {
  const wagesOf = (b: Bld) => jobsOf(t, b) * wageNow(t);
  const [most] = t.state.blds
    .filter(
      (b) =>
        canWait(b.kind) &&
        !b.site &&
        !b.paused &&
        !b.work?.running &&
        b.staffed &&
        wagesOf(b) >= 1 &&
        !isUnpaid(t, b),
    )
    .sort((a, b) => wagesOf(b) - wagesOf(a) || a.id - b.id);
  return (
    most && { task: FREE_POOR.rest(most.kind, Math.round(wagesOf(most))), place: tileAt(t, most.x, most.y) }
  );
}

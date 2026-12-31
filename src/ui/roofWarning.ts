import { BUILDINGS } from '../data/buildings';
import { WAGE } from '../data/rules';
import { FIRE_DEADLINE, FIRE_PANEL } from '../data/text/fire';
import { MONTH_NAMES } from '../data/text/rules';
import { dateName } from '../data/text/ui';
import { MONTH } from '../data/year';
import { startOf } from '../sim/calendar';
import { fireNoticeTrue, firePrices, warningOf } from '../sim/fire';
import type { Town } from '../sim/town';
import type { Notice } from '../sim/types';

export function gardenWaits(t: Town, notice: Notice) {
  const fire = t.state.freePlay?.fire;
  return notice.key === 'gardens' && fire?.id !== undefined;
}

/** Keep the date fixed even if the player reads the alarm next month. */
export function roofWarning(t: Town, notice: Notice) {
  const free = t.state.freePlay;
  if (!free || !['fire-smell', 'fire-smoke', 'fire-burning', 'fire-jumped'].includes(notice.key)) return;
  const roof = t.bld(free.fire?.id);
  const live = roof && notice.tick >= free.fire!.month * MONTH && fireNoticeTrue(t, notice);
  const start = startOf(t);
  const left = notice.key === 'fire-smell' ? warningOf(free) : notice.key === 'fire-smoke' ? 1 : 0;
  const when =
    start.month - 1 + (live ? free.fire!.month + warningOf(free) : Math.floor(notice.tick / MONTH) + left);
  const date = dateName(MONTH_NAMES[when % 12], start.year + Math.floor(when / 12));
  const { cost, jobs } = BUILDINGS.watch;
  const price = FIRE_PANEL.watch(cost, jobs * 12 * WAGE);
  if (!live) return FIRE_DEADLINE.record(date, price, notice.key === 'fire-jumped');
  const { watch } = firePrices(t, roof);
  const line = left
    ? FIRE_DEADLINE.smoke(date, !!free.fire!.neighbour)
    : FIRE_DEADLINE.burns(date, notice.key === 'fire-jumped');
  // What a new roof costs stands in the panel of the building.
  return `${line} ${watch || FIRE_DEADLINE.round}`;
}

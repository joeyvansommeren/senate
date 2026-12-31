import { WINTER_SHIFT, WORK_YEAR } from '../src/data/trust';
import { MONTH, SCHEDULE } from '../src/data/year';
import { tileAt } from '../src/sim/ground';
import { warningKey, winterWork } from '../src/sim/trust';
import type { WorkYear } from '../src/sim/types';
import type { Law } from './law';

interface Kept {
  tick: number;
  shift: number;
  winter: number;
  warning: WorkYear['warning'];
  left?: number;
}

/** The pay book and the winter total count the same work. Only a year's notice at this door can cost a family. */
export const WORK: Law<Kept> = {
  name: 'work and trust',
  when: 'tick',
  isFor: (t) => !!t.state.freePlay?.trust,
  begin(t) {
    const { shift, winter, warning, left } = t.state.freePlay!.trust!;
    return { tick: t.state.tick, shift, winter, warning, left: left?.month };
  },
  *wrong(t, kept) {
    const { tick, freePlay } = t.state;
    const year = freePlay?.trust;
    if (!year) return yield 'lost the work year';
    const { shift, winter, left, months, unpaid, last, warning } = year;
    const elapsed = tick - kept.tick;
    const payday = elapsed === 1 && tick % MONTH === SCHEDULE.taxes;
    const march = payday && t.month() % WORK_YEAR.months === 0;
    const worked = shift - (payday ? 0 : kept.shift);
    if (
      shift < 0 ||
      shift > MONTH ||
      winter < shift ||
      winter > WINTER_SHIFT.months * MONTH ||
      !Number.isInteger(shift) ||
      !Number.isInteger(winter) ||
      (elapsed <= 1 &&
        (worked < 0 ||
          worked > elapsed ||
          winter !== (march ? 0 : kept.winter) + worked ||
          (worked && (!year.hired || (!winterWork(t) && tick % (WORK_YEAR.months * MONTH) !== 0)))))
    )
      yield `counted ${shift} ticks since payday and ${winter} this winter`;
    if (unpaid < 0 || unpaid > months || months >= WORK_YEAR.months || (last ?? 0) > WORK_YEAR.months)
      yield 'more time without work than there was time';
    if (freePlay.level === 'calm' && (warning || left)) yield 'a family could leave on Calm';
    if (left && kept.left !== left.month) {
      const home = t.bld(left.home);
      const notice = kept.warning;
      if (
        !march ||
        left.month !== t.month() ||
        !home ||
        home.live ||
        !notice ||
        notice.home !== left.home ||
        notice.since + WORK_YEAR.months !== left.month ||
        kept.winter >= MONTH ||
        (last ?? 0) < WORK_YEAR.shortfall ||
        !freePlay.wall.some(
          (n) =>
            n.key === warningKey(notice) &&
            n.place === tileAt(t, home.x, home.y) &&
            n.tick >= notice.since * MONTH &&
            tick - n.tick >= WORK_YEAR.notice * MONTH,
        )
      )
        yield `family left plot ${left.home} without a year of neglect and a warning at its door`;
    }
    kept.tick = tick;
    kept.shift = shift;
    kept.winter = winter;
    kept.warning = warning;
    kept.left = left?.month;
  },
};

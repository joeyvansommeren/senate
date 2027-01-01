// The town pays for time worked. It knows whose door lacks water, but has no individual wage records.

import { BUILDINGS } from '../data/buildings';
import { WORK_WORDS } from '../data/text/trust';
import { WINTER_SHIFT, WORK_YEAR } from '../data/trust';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { isCutOff } from './effort';
import { tileAt } from './ground';
import { emptyHome } from './homes';
import { secondHands } from './manyHands';
import { countWorkers, filledJobs } from './staff';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld, WorkYear } from './types';

export const newWorkYear = (): WorkYear => ({ months: 0, unpaid: 0, shift: 0, winter: 0 });
export const winterWork = (t: Town) => today(t).season === 'winter';
export const shiftPay = (ticks: number) => (ticks * WINTER_SHIFT.hands * WINTER_SHIFT.wage) / MONTH;
const yearTicks = MONTH * WORK_YEAR.months;
const rate = WINTER_SHIFT.hands / BUILDINGS.kiln.jobs;

export function hirePotters(t: Town, hire: boolean) {
  const year = t.state.freePlay?.trust;
  if (!year || !winterWork(t) || hire === !!year.hired) return;
  const march = t.state.tick - (t.state.tick % yearTicks) + yearTicks;
  const set = (on: boolean) => {
    if (on) year.hired = true;
    else delete year.hired;
    t.revision++;
  };
  set(hire);
  // Undo changes the order for the rest of this winter. Work and wages stand.
  t.remember(
    () => {
      set(!hire);
    },
    () => t.state.tick >= march,
  );
}

/** One extra shift, after every ordinary call on the workforce. Never lend the waiting crews of other workshops. */
export function winterKiln(t: Town, finishingTick = false): Bld | undefined {
  if (!t.state.freePlay?.trust?.hired) return;
  // The clock advances before production. The step onto 1 March finishes February's last hour.
  if (!winterWork(t) && !(finishingTick && t.state.tick % yearTicks === 0)) return;
  const kiln = t
    .listOf('winter kilns', ['family', 'kiln'])
    .find((b) => b.fire && b.staffed && !b.site && !b.paused && !isCutOff(t, b));
  if (kiln && countWorkers(t) - filledJobs(t) - secondHands(t) >= WINTER_SHIFT.hands) return kiln;
}

/** Five extra potters do half the work of the usual ten. Keep part of a tick across pauses and paydays. */
export function workShift(t: Town) {
  const year = t.state.freePlay!.trust!;
  year.shift++;
  year.winter++;
  return Math.floor(year.winter * rate) - Math.floor((year.winter - 1) * rate);
}

/** Only the current firing has its fuel and clay for certain. The next one may never start. */
export function shiftAhead(t: Town) {
  const fire = winterKiln(t)?.fire;
  if (!fire) return 0;
  const carried = (t.state.freePlay!.trust!.winter * rate) % 1;
  const ticks = Math.floor((fire.ticksLeft - carried) / (1 + rate));
  return Math.min(ticks, yearTicks - (t.state.tick % yearTicks));
}

export const warningKey = ({ home, since }: NonNullable<WorkYear['warning']>) =>
  `trust-warn-${home}-${since}`;
/** A part shift can still help in February, but only if enough of the month remains. */
export function timeForShift(t: Town) {
  const year = t.state.freePlay?.trust;
  if (!year?.warning) return false;
  const march = (year.warning.since + WORK_YEAR.months) * MONTH;
  return year.winter + march - t.state.tick >= MONTH;
}

export function warnedHome(t: Town) {
  const warning = t.state.freePlay?.trust?.warning;
  const home = t.bld(warning?.home);
  return home?.live && home.kind === 'plot' ? home : undefined;
}
export function monthsToWait(t: Town, id: number) {
  const left = t.state.freePlay?.trust?.left;
  return left?.home === id ? Math.max(0, left.month + WORK_YEAR.empty - t.month()) : 0;
}

function reviewDoor(t: Town, year: WorkYear) {
  const book = t.state.freePlay!;
  const { warning } = year;
  if (!warning) return;
  const home = warnedHome(t);
  const march = t.month() === warning.since + WORK_YEAR.months;
  const stayed = home?.at.water !== undefined || year.winter >= MONTH;
  if (home && !stayed && !march) return;
  delete year.warning;
  if (!home) return;
  const tile = tileAt(t, home.x, home.y);
  if (stayed || (year.last ?? 0) < WORK_YEAR.shortfall) {
    addNotice(t, book, 'news', 'trust-stayed', WORK_WORDS.stayed, tile);
    return;
  }
  // An old, blocked or lost warning cannot stand in for one the player could follow.
  const painted = book.wall.some(
    (n) =>
      n.key === warningKey(warning) &&
      n.place === tile &&
      n.tick >= warning.since * MONTH &&
      t.state.tick - n.tick >= WORK_YEAR.notice * MONTH,
  );
  if (
    !painted ||
    book.level === 'calm' ||
    home.q ||
    !home.got.food ||
    !t.state.blds.some((b) => b.kind === 'plot' && b.live && b !== home)
  )
    return;
  emptyHome(home);
  year.left = { home: home.id, month: t.month() };
  addNotice(t, book, 'important', 'trust-left', WORK_WORDS.left, tile);
}

/** Run once on payday before the wage clock clears. A town founded in March pays its first full month in April. */
export function closeWork(t: Town, year: WorkYear) {
  const { shift } = year;
  year.shift = 0;
  const month = t.month();
  if (!month) return 0;
  const hands = countWorkers(t);
  if (hands) {
    // Who has nothing to do for the town finds work in the houses of the colours. Nobody leaves his work for that.
    const { workerTicks, guestTicks = 0 } = t.state.freePlay!.pay;
    const paid = workerTicks + shift * WINTER_SHIFT.hands + guestTicks;
    year.unpaid += Math.max(0, 1 - paid / (hands * MONTH));
    year.months++;
  }
  const march = month % WORK_YEAR.months === 0;
  if (march) {
    if (year.months === WORK_YEAR.months) year.last = year.unpaid;
    else delete year.last;
    year.months = year.unpaid = 0;
    delete year.hired;
  }
  const hadWarning = !!year.warning;
  reviewDoor(t, year);
  if (march) {
    const book = t.state.freePlay!;
    // A winter shift that answered the family in January must still count in March.
    if (
      !hadWarning &&
      year.winter < MONTH &&
      book.level !== 'calm' &&
      (year.last ?? 0) >= WORK_YEAR.shortfall
    ) {
      const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live && !b.site);
      const home = homes.find((b) => !b.q && b.got.food && b.at.water === undefined);
      if (home && homes.length > 1) {
        year.warning = { home: home.id, since: month };
        addNotice(t, book, 'important', warningKey(year.warning), WORK_WORDS.warn, tileAt(t, home.x, home.y));
      }
    }
    year.winter = 0;
  }
  return shiftPay(shift);
}

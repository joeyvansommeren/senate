import { WORK_WORDS as words } from '../data/text/trust';
import { WINTER_SHIFT } from '../data/trust';
import { MONTH } from '../data/year';
import type { Town } from '../sim/town';
import { shiftPay, timeForShift, warnedHome, winterKiln, winterWork } from '../sim/trust';
import { html } from './dom';
import { handsFree } from './numbers';

/** Leave the count and the way to the door in reach, even when the wall has moved on. */
export function workLines(t: Town) {
  const year = t.state.freePlay?.trust;
  if (!year) return '';
  const { last, hired, winter } = year;
  const home = warnedHome(t);
  const now = winterWork(t);
  function advice() {
    if (winter >= MONTH) return words.answered;
    if (home?.at.water !== undefined) return words.watered;
    if (!timeForShift(t)) return words.late;
    const percent = Math.floor((winter * 100) / MONTH);
    return percent ? words.progress(percent) : words.warning;
  }
  const status = !hired
    ? ''
    : winterKiln(t)
      ? words.working
      : handsFree(t) < WINTER_SHIFT.hands
        ? words.short
        : words.noKiln;
  return html(
    `<p>${last === undefined ? words.first : words.last(Math.floor(last * 10) / 10)}</p>`,
    home &&
      `<p><button class="link" data-do="go" data-id="${home.id}">${words.door}</button> ${advice()}</p>`,
    now
      ? `<p>${words.terms}</p><div class="buttons"><button type="button"${hired ? '' : ' class="main"'} data-do="potters" data-hire="${!hired}">${hired ? words.release : words.hire}</button></div>`
      : `<p>${words.later}</p>`,
    now && (hired || winter > 0) && `<p>${status} ${words.earned(shiftPay(winter))}</p>`,
  );
}

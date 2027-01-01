// What the town does for the home of somebody who died. The council asks once, and both answers are fair: nothing in the town gets worse
// after a no. The coins go out each January. A town at peace pays none.
import { PENSION } from '../../data/war/rules';
import { payWarDay } from '../payments';
import type { Town } from '../town';
import type { Fallen } from '../types';
import { isArmed, warOf } from './book';

const YEAR = 12;
const isHome = (t: Town, { home, moved }: Fallen) => !moved && !!t.bld(home)?.live;
/** The fallen whose homes still wait for an answer. */
export const pensionAsks = (t: Town): Fallen[] =>
  !isArmed(t) ? [] : warOf(t)!.stone.filter((man) => man.pension === undefined && isHome(t, man));
const isPaid = (t: Town, man: Fallen, month = t.month()) =>
  isArmed(t) && man.pension === true && isHome(t, man) && month - man.month <= PENSION.years * YEAR;
/** Somebody of this home for whom the town pays. */
export const pensionAt = (t: Town, home: number) =>
  warOf(t)?.stone.find((man) => man.home === home && isPaid(t, man));
/** In this month since the start, as things are now. */
export const pensionsIn = (t: Town, month = t.month()) =>
  warOf(t)?.stone.filter((man) => isPaid(t, man, month)).length ?? 0;
export const pensionsNow = (t: Town) => pensionsIn(t);

export function answerPensions(t: Town, isYes: boolean) {
  const asks = pensionAsks(t);
  for (const man of asks) man.pension = isYes;
  if (asks.length) t.revision++;
}
/** On the first of January. */
export function payPensions(t: Town) {
  payWarDay(t, 'pensions');
}

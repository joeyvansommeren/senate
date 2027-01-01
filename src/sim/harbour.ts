// A man nobody knows catches the rope of a barge, and is gone when it leaves. Whoever wants to can light a lamp for
// him at the end of the quay. Then the partner with a barge still finds the way in November. See events.ts for when he comes, and
// view/harbour.ts for how it looks.

import { BUILDINGS } from '../data/buildings';
import { HARBOUR_WORDS } from '../data/text/visits';
import { BARGE_MONTHS, PARTNER_DEFS } from '../data/trade';
import { BOATMAN } from '../data/visits';
import { SCHEDULE } from '../data/year';
import { startOf, today } from './calendar';
import { note } from './coins';
import { xyOf } from './ground';
import { sailsByLight } from './lighthouse';
import { favourRuns } from './offerings';
import type { Town } from './town';
import type { Bld, Partner, TownEvent, Walker } from './types';
import { hushOf } from './visits';

/** The boatman of this town and his quay, once he came and as long as that quay stands. */
export function boatmanOf(t: Town): { event: TownEvent & { tick: number }; b: Bld } | undefined {
  const event = t.state.freePlay?.news?.events.boatman;
  if (event?.tick === undefined) return undefined;
  const b = t.bld(event.bld);
  return b && { event: event as TownEvent & { tick: number }, b };
}
/** Ticks since the barge touched the quay, as long as the moment lasts. */
export function boatmanAt(t: Town): number | undefined {
  const tick = t.state.freePlay?.news?.events.boatman?.tick;
  if (tick === undefined || t.state.tick - tick >= BOATMAN.scene) return undefined;
  return boatmanOf(t) ? t.state.tick - tick : undefined;
}
const middleOf = ({ kind, x, y }: Bld) => [x, y].map((n) => n + BUILDINGS[kind].size / 2);
/** The ticks between which somebody at this place stands still. */
export function quietAtQuay(t: Town, x: number, y: number, id: number) {
  const [qx, qy] = middleOf(boatmanOf(t)!.b);
  return hushOf(BOATMAN, Math.hypot(x - qx, y - qy), id);
}
/** In the scene, who stands near looks at him. */
export function whoLooksAtBoatman(t: Town): ((w: Walker) => boolean) | undefined {
  const ticks = boatmanAt(t);
  if (ticks === undefined || ticks >= BOATMAN.hush[1] + BOATMAN.goOn) return undefined;
  const { b } = boatmanOf(t)!;
  return (w) => {
    if (w.job === 'barge') return w.bld === b.id && w.i === 0 && ticks < SCHEDULE.loading;
    const [x, y] = xyOf(t, w.path[w.i]);
    const quiet = quietAtQuay(t, x + 0.5, y + 0.5, w.id);
    return !!quiet && ticks >= quiet[0] && ticks < quiet[1];
  };
}

// ---------- the lamp ----------
/** It still waits for an answer. */
export function isLampOffered(t: Town): boolean {
  const event = boatmanOf(t)?.event;
  return event?.state === 'said' && event.taken === undefined && t.month() === event.at;
}
/** The month since the start in which a barge comes by the light of the lamp. */
export function lampMonth(t: Town): number | undefined {
  const event = boatmanOf(t)?.event;
  if (event?.taken === undefined) return undefined;
  const monthOfVisit = ((startOf(t).month - 1 + event.at) % 12) + 1;
  return event.at + BOATMAN.lights - monthOfVisit;
}
/** Does a barge sail so many months from now? Each sailing season, and one November by the light of a lamp. */
export function bargeSails(t: Town, after = 0): boolean {
  const month = ((((today(t).month - 1 + after) % 12) + 12) % 12) + 1;
  return (
    (month >= BARGE_MONTHS[0] && month <= BARGE_MONTHS[1]) ||
    t.month() + after === lampMonth(t) ||
    sailsByLight(t, month) ||
    favourRuns(t, 'portunus', t.month() + after)
  );
}
/** Does the boat of this partner sail now only because Portunus keeps the way open? Coasters and grain ships never ask him. */
export function sailsForPortunus(t: Town, partner: Partner): boolean {
  if ((PARTNER_DEFS[partner].vessel ?? 'barge') !== 'barge') return false;
  const { month } = today(t);
  const isSeason = month >= BARGE_MONTHS[0] && month <= BARGE_MONTHS[1];
  return !isSeason && t.month() !== lampMonth(t) && !sailsByLight(t, month) && favourRuns(t, 'portunus');
}
/** Gives the reason if that is not possible, else an empty text. */
export function lightLamp(t: Town): string {
  if (!isLampOffered(t)) return HARBOUR_WORDS.gone;
  if (t.state.money - BOATMAN.coins < t.creditLimit) return HARBOUR_WORDS.short;
  const { event } = boatmanOf(t)!;
  const month = t.month();
  pay(t, BOATMAN.coins);
  event.taken = month;
  t.revision++;
  t.remember(
    () => {
      pay(t, -BOATMAN.coins);
      delete event.taken;
      t.revision++;
      return true;
    },
    // Later the oil is bought.
    () => t.month() !== month || event.taken !== month,
  );
  return '';
}
export function pay(t: Town, coins: number) {
  t.state.money -= coins;
  note(t, 'building', -coins);
}

// The same places feed the fact, its button, the signs on the map and the report.
import { STAFF_GROUPS } from '../data/buildings';
import { isFountain } from '../data/fountains';
import { FARM } from '../data/goods';
import { GOOD_NAMES, loadCount, loadsOf, MONTH_NAMES, WORK } from '../data/text';
import { FACT } from '../data/text/screen';
import { today } from '../sim/calendar';
import { floorsServed, isOpen, loadOf } from '../sim/errands';
import { farmYear } from '../sim/fieldWork';
import { dryPlaces } from '../sim/ground';
import { jobsOf } from '../sim/staff';
import { sharedSpace } from '../sim/stores';
import type { Town } from '../sim/town';
import { onCarts, orderOfYear } from '../sim/townOrder';
import type { Bld } from '../sim/types';
import { lackingGoods, stagesOf } from '../sim/works';
import { drinkingWater } from '../view/waterPlan';
import { ask } from './ask';
import { nameOfBuilding } from './buildingName';
import { groupOf } from './groups';
import { councilWorks } from './promises';
import { standsStill } from './standsStill';

export const loads = (units: number) => loadsOf(Number(loadCount(Math.floor(units)).replaceAll(',', '')));
export const occupied = (t: Town) => t.state.blds.filter((b) => b.kind === 'plot' && b.live);
export function sourcesOf(t: Town) {
  const dry = dryPlaces(t);
  const full = t.state.blds.filter(
    (b) => isFountain(b.kind) && isOpen(b) && !dry.has(b.id) && loadOf(t, b.id) >= floorsServed(t, b),
  );
  const homes = t.state.blds.map((b) => ({ b, source: drinkingWater(t, b) }));
  const using = (kind: 'dry' | 'well') => homes.filter((h) => h.source === kind).map((h) => h.b);
  return { full, dry: using('dry'), well: using('well') };
}
export function harvest(t: Town) {
  const month = today(t).month;
  const cuts = t.state.blds.flatMap((b) => {
    if (b.site || b.paused) return [];
    const months =
      b.kind === 'farm'
        ? FARM.cutIn
        : b.kind === 'farmhouse'
          ? farmYear(t, b.id)
              .filter((m) => m.reaps.length)
              .map((m) => m.month)
          : [];
    return months.map((at) => ({ at, b, away: (at - month + 12) % 12 }));
  });
  const first = cuts.sort((a, b) => a.away - b.away)[0];
  return first && { name: MONTH_NAMES[first.at - 1], place: first.b };
}
export const workshops = (t: Town) => t.state.blds.filter((b) => groupOf(b.kind) === 'work');
export const stalled = (t: Town) =>
  workshops(t)
    .map((b) => ({ b, why: standsStill(t, b) }))
    .filter((one) => one.why);
export function tradeCounts(t: Town) {
  const stores = t.state.blds.filter(
    (b) => b.kind === 'store' && !b.site && t.rules.sharedRoom.store !== undefined,
  );
  const space = stores.reduce((n, b) => n + sharedSpace(t, b), 0);
  const order = orderOfYear(t);
  const owed = order?.state === 'taken' ? Math.max(0, order.units - order.sent - onCarts(t, order)) : 0;
  return { space, owed, stores };
}
export const projects = (t: Town) =>
  t.state.blds.filter((b) => b.work && b.work.done < stagesOf(t, b).length);
export function workHands(t: Town) {
  const works = t.state.blds.filter((b) => STAFF_GROUPS.works.includes(b.kind));
  const sum = (all: Bld[]) => all.reduce((n, b) => n + jobsOf(t, b), 0);
  return [sum(works.filter((b) => b.staffed)), sum(works)] as const;
}
export function stageOf(t: Town, b: Bld) {
  const work = b.work!;
  const [good] = lackingGoods(b);
  const stage = WORK.stageOf(work.done + 1, stagesOf(t, b).length);
  const waiting = work.running && ask.waiting(t, b);
  const reason = b.paused
    ? FACT.stopped
    : !work.running
      ? FACT.ready
      : good
        ? GOOD_NAMES[good[0]]
        : waiting || FACT.progress;
  return { stage, reason, problem: !!(b.paused || waiting || good), name: workName(t, b) };
}

export function workName(t: Town, b: Bld) {
  const request = councilWorks(t).find((one) => one.ids?.includes(b.id));
  return [nameOfBuilding(t, b), request?.requested].filter(Boolean).join(' · ');
}

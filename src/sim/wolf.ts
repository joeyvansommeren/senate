// The first time that a roof smells of smoke, a wolf may come through the gate. He stops before that one door, and goes back. The
// neighbours can carry water there for a few coins: the smoke goes, and the roof stays hot. Fire itself knows nothing of him: who
// does nothing has the same fire as in any other town. See events.ts for when he comes, and view/wolf.ts for how it looks.

import { NEWS } from '../data/events';
import { FOUNTAINS, isFountain } from '../data/fountains';
import { STORY_EVERY } from '../data/story';
import { WOLF_WORDS } from '../data/text/visits';
import { WOLF } from '../data/visits';
import { MONTH } from '../data/year';
import { douse, fireStage, hasRoof, warningOf } from './fire';
import { drinks } from './fountains';
import { doorsOf, dryPlaces, pathBetween, xyOf } from './ground';
import { pay } from './harbour';
import { ruinsOf } from './ruins';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld, TownEvent, Walker } from './types';
import { visitRoad } from './visitRoad';

/** The roof that warned, if he can reach its door from the gate. */
export function roofForWolf(t: Town): Bld | undefined {
  const fire = t.state.freePlay?.fire;
  const b = !fire?.burnt ? t.bld(fire?.id) : undefined;
  return b && hasRoof(b) && fireStage(t, b) && wayTo(t, b) ? b : undefined;
}
/** The wolf does not venture further than this. */
export function wayTo(t: Town, b: Bld) {
  const way = visitRoad(t, b);
  return way && way.length <= WOLF.steps + 1 ? way : undefined;
}

/** The wolf of this town and the house, once he came and as long as that house stands. */
export function wolfOf(t: Town): { event: TownEvent; b: Bld } | undefined {
  const event = t.state.freePlay?.news?.events.wolf;
  const b = event && event.state !== 'waits' && event.state !== 'skipped' ? t.bld(event.bld) : undefined;
  return event && b && { event, b };
}
/** Where he is: steps from the gate along his way, and whether he goes, looks at the door or goes back. */
export function wolfAt(t: Town, part = 0) {
  const wolf = wolfOf(t);
  if (!wolf) return undefined;
  const began = wolf.event.arrivalTick ?? wolf.event.at * MONTH + NEWS.at;
  const ticks = t.state.tick - began + part;
  if (ticks < 0 || ticks >= 2 * WOLF.steps * WOLF.tile + WOLF.looks) return undefined;
  const way = wayTo(t, wolf.b);
  if (!way) return undefined;
  const there = (way.length - 1) * WOLF.tile;
  const back = there + WOLF.looks;
  if (ticks >= back + there) return undefined;
  const does = ticks < there ? ('goes' as const) : ticks < back ? ('looks' as const) : ('returns' as const);
  const steps = does === 'goes' ? ticks : does === 'looks' ? there : there + back - ticks;
  return { way, does, steps: steps / WOLF.tile, ticks, there, back };
}
/** Who is near him stands still until he has passed. */
export function whoSeesWolf(t: Town): ((w: Walker) => boolean) | undefined {
  const wolf = wolfAt(t);
  if (!wolf) return undefined;
  const [x, y] = xyOf(t, wolf.way[Math.round(wolf.steps)]);
  return (w) => {
    const [wx, wy] = xyOf(t, w.path[w.i]);
    return Math.hypot(wx - x, wy - y) <= WOLF.near;
  };
}

// ---------- the buckets ----------
/** A well or a fountain down the street. */
export function bucketSource(t: Town, b: Bld): { well: Bld; path: number[] } | undefined {
  const doors = doorsOf(t, b);
  let nearest: { well: Bld; path: number[] } | undefined;
  for (const well of t.listOf('wells and fountains', ['well', ...FOUNTAINS])) {
    if (well.site || well.paused || !drinks(well) || (isFountain(well.kind) && dryPlaces(t).has(well.id)))
      continue;
    const path = pathBetween(t, doorsOf(t, well), doors);
    if (path && path.length <= WOLF.water + 1 && (!nearest || path.length < nearest.path.length))
      nearest = { well, path };
  }
  return nearest;
}
/** Leave enough time for the buckets to arrive and for the next look of the sign writer. */
export function wolfOfferOpen(t: Town, event: TownEvent): boolean {
  if (event.arrivalTick === undefined) return t.month() === event.at;
  const free = t.state.freePlay;
  const fire = free?.fire;
  if (!free || !fire || fire.id !== event.bld) return false;
  const flames = (fire.month + warningOf(free)) * MONTH;
  return t.state.tick < Math.min(event.arrivalTick + MONTH, flames - WOLF.arrives - STORY_EVERY);
}
/** The roof still smells, and the neighbours have not been asked. */
export function areBucketsOffered(t: Town, b: Bld): boolean {
  const wolf = wolfOf(t);
  if (wolf?.b !== b || wolf.event.state !== 'said' || wolf.event.taken !== undefined) return false;
  return wolfOfferOpen(t, wolf.event) && !!fireStage(t, b) && !!bucketSource(t, b);
}
/** They are on their way, or carry water now. */
export const areBucketsComing = (t: Town, b: Bld): boolean => {
  const wolf = wolfOf(t);
  return wolf?.b === b && wolf.event.tick !== undefined && t.state.tick < wolf.event.tick + WOLF.arrives;
};
/** Gives the reason if that is not possible, else an empty text. */
export function callNeighbours(t: Town): string {
  const wolf = wolfOf(t);
  if (!wolf || !areBucketsOffered(t, wolf.b)) return WOLF_WORDS.gone;
  if (t.state.money - WOLF.coins < t.creditLimit) return WOLF_WORDS.short;
  const { event } = wolf;
  const { tick } = t.state;
  pay(t, WOLF.coins);
  Object.assign(event, { taken: t.month(), tick });
  t.revision++;
  t.remember(
    () => {
      pay(t, -WOLF.coins);
      delete event.taken;
      delete event.tick;
      if (event.state === 'over') event.outcome = 'passed';
      t.revision++;
      return true;
    },
    // Later the roof is wet.
    () => event.tick !== tick || t.state.tick >= tick + WOLF.arrives,
  );
  return '';
}
/** Called at each look of the sign writer. Settle this call once, when the water or the end of the danger comes first. */
export function stepBuckets(t: Town) {
  const free = t.state.freePlay;
  const event = free?.news?.events.wolf;
  if (!free || event?.tick === undefined) return;
  const since = t.state.tick - event.tick;
  // Older saves kept the call even after it was settled.
  if (event.arrivalTick === undefined && since >= WOLF.arrives + STORY_EVERY) {
    delete event.tick;
    return;
  }
  const b = t.bld(event.bld);
  if (b && hasRoof(b) && fireStage(t, b)) {
    if (since < WOLF.arrives) return;
    delete event.tick;
    douse(t, b, WOLF_WORDS.out);
  } else {
    delete event.tick;
    const burnt = !b && (free.fire?.burnt || ruinsOf(t).some(({ id }) => id === event.bld));
    if (!burnt) pay(t, -WOLF.coins);
    const text = burnt ? WOLF_WORDS.burnt(WOLF.coins) : WOLF_WORDS.refunded(WOLF.coins);
    addNotice(t, free, 'important', 'wolf-buckets-settled', text);
  }
  t.revision++;
}

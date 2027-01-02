// What lies on the buildings of the water: a hull on its stocks, and later the crane of the port. Each part is a picture of its own with
// the anchor of its building: see "The water, the port and the gate inn" in art/README.md.

import type { HullKind } from '../data/hulls';
import { isLaunch } from '../data/hulls';
import { MONTH } from '../data/year';
import { stepsOf } from '../sim/slip';
import type { Bld } from '../sim/types';
import { hasArt } from './art';

/** The pictures of a hull on the stocks, by its steps. Two where the planks climb: low first, and high from the middle of the step
 * on. */
const HULLS: Record<HullKind, Record<string, number[]>> = {
  boat: { keel: [1], planks: [2], pitch: [3], launch: [4] },
  barge: { keel: [1], planks: [1, 2], ribs: [3], pitch: [4], launch: [5] },
  coaster: { keel: [1], planks: [2, 3], ribs: [4], pitch: [5], launch: [6] },
  guardboat: { keel: [1], planks: [1, 2], ribs: [3], pitch: [3, 4], oars: [4], launch: [4] },
  liburna: { keel: [1], planks: [1, 2], ribs: [3], pitch: [3, 4], oars: [4], launch: [4] },
  trireme: { keel: [1], planks: [2, 3], ribs: [4], ram: [4], pitch: [4, 5], oars: [5], launch: [5] },
};
/** Any ship that is mended lies there as she was before the pitch. */
const MENDED: Record<HullKind, number> = {
  boat: 3,
  barge: 4,
  coaster: 5,
  guardboat: 3,
  liburna: 3,
  trireme: 4,
};

/** Which picture of the hull. Undefined with empty stocks, and once she is on the water. */
function hullStage({ hull, work }: Bld): number | undefined {
  if (!hull) return undefined;
  if (hull.mends !== undefined) return MENDED[hull.kind];
  const steps = stepsOf({ hull });
  const at = work!.done;
  const step = steps[at];
  const last = steps[at - 1];
  // A step shows from its first goods on. Before that stands what is ready.
  const hasBegun = work!.running && Object.keys(step.goods).every((good) => work!.got[good as 'wood']);
  if (hasBegun) {
    const stages = HULLS[hull.kind][step.id];
    if (!stages) return undefined;
    const part = 1 - work!.ticksLeft / (step.months * MONTH);
    return stages[Math.min(stages.length - 1, Math.floor(part * stages.length))];
  }
  if (!last || isLaunch(last)) return undefined;
  return HULLS[hull.kind][last.id].at(-1);
}
/** The oven burns while they pitch her. */
export const burnsPitch = (b: Bld) =>
  !!b.hull && (b.hull.mends !== undefined || stepsOf(b)[b.work!.done]?.id === 'pitch') && !!b.work?.running;

/** The wharf has pictures of its own. Until they are packed, the first stages of the port stand in for them: here, and nowhere else. */
export const hasWharfArt = () => hasArt('wharf_1_0_0');
const wharfLook = (stage: number): [string, number] => [hasWharfArt() ? 'wharf' : 'port', stage];

/** The first two parts of the name of the picture. "isHeld": it is in the hand, and shows what it will be. */
export function waterLook(
  b: Partial<Bld> & Pick<Bld, 'kind'>,
  isHeld: boolean,
  /** A port at a river: see isWharf(). */
  isRiver = false,
): [string, number] | undefined {
  const done = b.work?.done ?? 0;
  switch (b.kind) {
    // No picture of pegs and rope for four tiles: the first works of the inn stand in for it.
    case 'slip':
      return b.site ? ['gateinn', 1] : undefined;
    case 'port':
      if (isRiver) return wharfLook(isHeld ? 3 : b.site ? 1 : Math.min(3, done + 1));
      return ['port', isHeld ? 5 : b.site ? 1 : Math.min(5, done + 1)];
    case 'gateInn':
      return ['gateinn', isHeld ? 4 : b.site ? 1 : done + 1];
  }
}
/** Names without their side, from below. */
export function waterLayers(b: Bld): string[] {
  if (b.site || b.kind !== 'slip') return [];
  const stage = hullStage(b);
  return stage === undefined ? [] : [`slip_${b.hull!.kind}_${stage}_0`];
}

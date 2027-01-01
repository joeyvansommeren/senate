import { GARDENERS, PIECES, SACRED_REACH } from '../data/beauty';
import { FIRST_PIPE_TAKES } from '../data/bigTown';
import { BUILDINGS } from '../data/buildings';
import { GOD_HOUSES, templeHas } from '../data/gods';
import { hasFirstPipe, waterFor } from './aqueduct';
import { layout } from './beautyLayout';
import { waterOfHouses } from './elite';
import { drinks } from './fountains';
import { doorsOf, towerReaches, xyOf } from './ground';
import type { Town } from './town';
import type { BeautyBuilding, Kind } from './types';
import { waterSupply } from './works';

export const gardenJobs = (t: Town) => (t.state.freePlay ? layout(t).crews.length * GARDENERS.crew : 0);
export const workingGardeners = (t: Town) => t.state.freePlay?.gardeners ?? 0;

// A crew can move to another bed in the same month. Between assignments the first paid tick is enough.
const lastWork = new WeakMap<Town, number>();

export function shareGardens(t: Town, available: number) {
  lastWork.delete(t);
  const free = t.state.freePlay!;
  free.gardeners = Math.min(
    gardenJobs(t),
    Math.floor(Math.max(0, available) / GARDENERS.crew) * GARDENERS.crew,
  );
}

/** A change of orders can come and go without any work. Record only the crews on the payroll. */
export function tendGardens(t: Town) {
  const month = t.month();
  if (lastWork.get(t) === month) return;
  lastWork.set(t, month);
  const working = workingGardeners(t) / GARDENERS.crew;
  const { crews } = layout(t);
  for (let i = 0; i < working; i++) for (const p of crews[i].pieces) p.tended = month;
}

/** When the town assigns workers, check how long the other beds have waited. */
export function checkGardens(t: Town) {
  if (!t.state.freePlay?.visits) tendGardens(t);
  const month = t.month();
  const { crews } = layout(t);
  for (let i = workingGardeners(t) / GARDENERS.crew; i < crews.length; i++)
    for (const p of crews[i].pieces)
      if (p.tended !== undefined && month - p.tended > GARDENERS.patience) delete p.tended;
}
/** Its gardener is away, and it is still good. */
export const isWaiting = (t: Town, p: BeautyBuilding) =>
  p.tended !== undefined &&
  layout(t)
    .crews.slice(workingGardeners(t) / GARDENERS.crew)
    .some(({ pieces }) => pieces.includes(p));
/** The gardens as they are when nobody comes back to them, for a look at what lasts. Only on a copy of a town. */
export function forgetGardeners(copy: Town) {
  for (const p of copy.state.freePlay?.pieces ?? []) delete p.tended;
}

const WITH_WATER = (Object.keys(BUILDINGS) as Kind[]).filter((kind) => BUILDINGS[kind].water);
export const publicWater = (t: Town) =>
  t
    .listOf('public water', WITH_WATER)
    .filter(drinks)
    .reduce((sum, b) => sum + waterFor(t, b.kind, b.x, b.y), 0);

/** Units that something else would take, while the pointer holds it over the map. */
const claimed = new WeakMap<Town, number>();
/** Looks at the gardens as they would be if a new fountain or bath took so much water. Nothing changes. */
export function withLessWater<T>(t: Town, units: number, changed: (t: Town) => void, look: () => T): T {
  claimed.set(t, units);
  changed(t);
  const seen = look();
  claimed.delete(t);
  changed(t);
  return seen;
}

export type Neglect = 'dry' | 'untended' | 'keeper';

/** Fountains and baths come first. The oldest gardens get the first crews and the first water. */
export function care(t: Town) {
  const { crews, water, sacred } = layout(t);
  const lacks = new Map<BeautyBuilding, Neglect>();
  for (let i = workingGardeners(t) / GARDENERS.crew; i < crews.length; i++)
    for (const p of crews[i].pieces) if (p.tended === undefined) lacks.set(p, 'untended');

  let used = 0;
  if (water.size) {
    const left = waterSupply(t) - publicWater(t) - waterOfHouses(t) - (claimed.get(t) ?? 0);
    for (const p of water) {
      const at = xyOf(t, p.tile);
      const units = hasFirstPipe(t, 'gardens', ...at) ? FIRST_PIPE_TAKES.gardens : PIECES[p.kind].water;
      if (used + units > left || !towerReaches(t, ...at)) lacks.set(p, 'dry');
      else used += units;
    }
  }

  if (sacred.size) {
    const keepers = t
      .listOf('keepers of sacred pieces', ['shrine', 'temple', ...GOD_HOUSES])
      .filter(
        (b) =>
          !b.site &&
          !b.paused &&
          (b.kind === 'shrine' ? b.staffed : templeHas(b, 'altar')) &&
          doorsOf(t, b).length,
      );
    for (const p of sacred) {
      const [x, y] = xyOf(t, p.tile);
      if (
        !keepers.some((b) => {
          const last = BUILDINGS[b.kind].size - 1;
          return Math.max(b.x - x, x - b.x - last, b.y - y, y - b.y - last) <= SACRED_REACH;
        })
      )
        lacks.set(p, 'keeper');
    }
  }
  return { lacks, used };
}

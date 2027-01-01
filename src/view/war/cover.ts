// Dark open earth and bare rock under two rows of men look like something else. So grass lies over them where a fight is, and it stays
// there for a season: nobody shall see a dark place where men fell. Only the picture knows of it.
import { MONTH } from '../../data/year';
import type { Town } from '../../sim/town';
import { fightOf } from '../../sim/war/battle';

/** Tiles around the ground of a fight that belong to it for the eye. */
const AROUND = 2;
/** Ticks after the fight. */
const STAYS = 3 * MONTH;

export interface Cover {
  x: number;
  y: number;
  wide: number;
  deep: number;
}
const known = new WeakMap<Town, { revision: number; part?: Cover; until: number }>();
/** The ground under grass, or nothing. It changes only with the revision of the town, as everything that is drawn from it. */
export function coverOf(t: Town): Cover | undefined {
  const old = known.get(t);
  if (old?.revision === t.revision) return old.part;
  const f = fightOf(t);
  const { tick } = t.state;
  const isOld = !old || tick > old.until || tick < old.until - STAYS;
  const part = f
    ? { x: f.x - AROUND, y: f.y - AROUND, wide: f.wide + 2 * AROUND, deep: f.deep + 2 * AROUND }
    : isOld
      ? undefined
      : old.part;
  known.set(t, { revision: t.revision, part, until: f ? tick + STAYS : (old?.until ?? 0) });
  return part;
}
export function isCovered(t: Town, tile: number): boolean {
  const part = coverOf(t);
  if (!part) return false;
  const [x, y] = [(tile % t.map.size) - part.x, Math.floor(tile / t.map.size) - part.y];
  return x >= 0 && y >= 0 && x < part.wide && y < part.deep;
}

// All good places at the water for a large building, for the tool in the hand: where the coast glows, and where the building slides to.
import { layoutOf } from './buildSites';
import { goodWater } from './coast';
import { placeProblem } from './ground';
import { frontOf, needsShore } from './shoreSide';
import type { Town } from './town';
import type { Kind } from './types';

/** A street or coins may still be missing: the water is right. */
const CAN_COME = [undefined, 'street', 'money'];
export const hasCoastTool = (t: Town, tool: string): tool is Kind =>
  t.rules.coast && needsShore(tool as Kind);

const known = new WeakMap<Town, { key: string; fronts: number[][] }>();
/** For each good place the first tiles of water at its front. */
export function coastFronts(t: Town, kind: Kind): number[][] {
  const key = `${kind} ${layoutOf(t)}`;
  const old = known.get(t);
  if (old?.key === key) return old.fronts;
  const fronts = goodWater(t, kind)
    .filter(([x, y]) => CAN_COME.includes(placeProblem(t, kind, x, y)))
    .map(([x, y]) => frontOf(t, { kind, x, y }));
  known.set(t, { key, fronts });
  return fronts;
}

/** So many tiles at the most it slides to good water by itself. */
const SLIDES = 2;
/** The nearest good place to this one, if the water is wrong here. First one with a street. */
export function slideToWater(t: Town, kind: Kind, x: number, y: number) {
  const tries = goodWater(t, kind).flatMap(([a, b]) => {
    const [dx, dy] = [Math.abs(a - x), Math.abs(b - y)];
    if (Math.max(dx, dy) > SLIDES) return [];
    const problem = placeProblem(t, kind, a, b);
    return CAN_COME.includes(problem) ? [{ x: a, y: b, far: Math.hypot(dx, dy), problem }] : [];
  });
  return tries.sort((a, b) => Number(!!a.problem) - Number(!!b.problem) || a.far - b.far)[0];
}

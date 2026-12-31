// Which pictures stand for the temple of a god. They lie on each other from few parts, with the middle of the plot as their one
// anchor: see "The temples of the gods" in art/README.md.
import { GODS, type God, isGod, OPEN, WALLS } from '../data/gods';
import type { Town } from '../sim/town';
import type { Bld, Kind } from '../sim/types';
import points from './godPoints.json';
import { isGuest, templeOfGuest } from './guests';

/** Their plan fits no other, so they have walls of their own. */
const OWN_WALLS: Kind[] = ['vulcan', 'diana', 'hercules'];
type Drawable = { kind: Kind; site?: number; work?: Bld['work'] };

/** The stage that shows: while people build it, that of the walls and of the doors shows already. */
function stageOf({ site, work }: Drawable, isHeld: boolean) {
  if (isHeld) return OPEN;
  if (site || !work) return 0;
  const { done, running } = work;
  return running && done === WALLS - 1 ? WALLS : done;
}
/** A site looks the same from opposite sides, so it has only two of them. */
const isShared = (name: string) => /^godsite\d_/.test(name);
export const godSide = (name: string, side: number) => (isShared(name) ? side % 2 : side);

/** The first two parts of the name of its picture. "isHeld": it is in the hand, and shows what it will be. */
export function godLook(b: Drawable, isHeld: boolean): [name: string, stage: number] {
  const god = b.kind as God;
  const stage = stageOf(b, isHeld);
  if (stage > WALLS || (stage === WALLS && OWN_WALLS.includes(god))) return [`god_${god}`, stage];
  return [`godsite${GODS[god].size}`, stage === WALLS ? WALLS : 1];
}
/** What lies on it: the altar on a shared site, and the garlands of a feast. Names without their side. */
export function godLayers(t: Town, b: Bld): string[] {
  if (!isGod(b.kind)) return [];
  const stage = stageOf(b, false);
  if (stage && godLook(b, false)[0].startsWith('godsite')) return [`godaltar_${b.kind}_1_0`];
  return stage === OPEN && hasFeast(t, b) ? [`godfeast_${b.kind}_1_0`] : [];
}
export const hasFeast = (t: Town, b: Bld) =>
  t.state.walkers.some((w) => isGuest(w) && templeOfGuest(t, w) === b);

/** The top of a flame above its hearth. */
const FLAME = 0.2;
/** Where smoke rises from an open temple: tiles from the middle, and up in units of the models. It comes out of the flame itself:
 * the point of the smoke in the file hangs free beside it. */
export function smokeOfGod(god: God): { x: number; y: number; up: number } | undefined {
  const { smoke, altar } = points[god];
  const [fire] = altar;
  return smoke.length && fire ? { ...fire, up: fire.up + FLAME } : undefined;
}

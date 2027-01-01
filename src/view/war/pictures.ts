// Which pictures stand for the buildings and sheets of war. See "War" in art/README.md.
import { isWarKind, LOTS } from '../../data/war/pieces';
import { MONTH } from '../../data/year';
import { fireStage } from '../../sim/fire';
import type { Town } from '../../sim/town';
import type { Bld, Kind } from '../../sim/types';
import { isShop } from '../../sim/war/armoury';
import { drilling, isArmed, wantsSurgeon, warOf } from '../../sim/war/book';
import { wallsOf } from '../../sim/war/wallLine';
import points from '../warPoints.json';

/** A site of theirs has two stages and two sides: side 2 shows 0, and side 3 shows 1. */
const SITES: Partial<Record<Kind, string>> = {
  shieldshop: 'shieldsite',
  warsmithy: 'smithysite',
  armoury: 'armourysite',
  drillfield: 'drillsite',
  surgeon: 'surgeonsite',
  horseyard: 'horsesite',
  signaltower: 'signalsite',
  engineyard: 'enginesite',
};
const SITE_NAMES = Object.values(SITES);
export const warSite = (kind: Kind, stage: number): [name: string, stage: number] | undefined => {
  const site = SITES[kind];
  return site ? [site, stage ? 2 : 1] : undefined;
};
export const isWarSite = (name: string) => SITE_NAMES.includes(name);

/** What lies on the picture of the building, from back to front: names without their side. */
export function warLayers(t: Town, b: Bld): string[] {
  // The flames lie on the bare building.
  if (!isWarKind(b.kind) || b.site || fireStage(t, b) === 'burning') return [];
  const book = warOf(t);
  // What grows in the yard: the engine in three steps.
  if (b.kind === 'engineyard')
    return b.lot && b.work
      ? [
          `yardwork_${1 + Math.min(2, Math.floor(3 * (1 - b.work.ticksLeft / (LOTS[b.lot].months * MONTH))))}_0`,
        ]
      : [];
  if (isShop(b)) return b.staffed && b.lot ? [`${b.kind}_work_1_0`] : [];
  if (!book) return [];
  // Quiet, or smoke while somebody is on his way.
  if (b.kind === 'signaltower') return b.staffed ? [`signaltower_work_${book.coming?.seen ? 1 : 3}_0`] : [];
  if (b.kind === 'surgeon') return b.staffed && wantsSurgeon(t) ? ['surgeon_work_1_0'] : [];
  if (b.kind === 'drillfield') return b.staffed && drilling(t).length ? ['drillfield_work_1_0'] : [];
  const isCall = book.bands.some(({ called }) => called) && !book.fight;
  const pieces = book.bands.reduce(
    (sum, { arms }) => sum + Object.values(arms).reduce((all, n) => all + n, 0),
    Object.values(book.pieces).reduce((all, n) => all + n, 0),
  );
  if (!pieces) return [];
  // On the day of the call they stand in a row and take their things.
  if (isCall) return ['armoury_stock_2_0', 'armoury_work_1_0'];
  return [`armoury_stock_${pieces > 32 ? 2 : 1}_0`];
}
export const smokeOfSmithy = points.warsmithy.smoke[0];

/** Warships and their shed wait for the first thing of theirs. Until then no town needs them. */
const SHIPS: readonly Kind[] = [];
/** A town that may be visited has all of it from the day on which the player chose so: engines, ladders and horses come with who is announced
 * there, and nobody waits for a picture in front of a shut gate. At peace it has only what stands. */
export function warThemes(t: Town): ('war' | 'walls' | 'horses' | 'warships')[] {
  if (!t.state.freePlay?.war) return [];
  const has = (kinds: readonly Kind[]) => t.state.blds.some(({ kind }) => kinds.includes(kind));
  const ships = has(SHIPS) ? (['warships'] as const) : [];
  if (isArmed(t)) return ['war', 'walls', 'horses', ...ships];
  return [
    'war',
    ...(wallsOf(t).length ? (['walls'] as const) : []),
    ...(has(['horseyard']) ? (['horses'] as const) : []),
    ...ships,
  ];
}

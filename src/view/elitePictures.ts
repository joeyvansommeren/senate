// The pictures of a rich house. The house itself has its shutters closed and still water. What lies on it says who lives there and what
// time of the year it is: see art/elite_life.py. The names are name_floors_variant_side, as everywhere, and the floors are the level.
import { today } from '../sim/calendar';
import { liveLevel } from '../sim/elite';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';

export const ELITE_SITE = 'domussite';
const HOUSE = 'elite';

/** The name and the stage. */
export function eliteLook({ house, change }: Partial<Bld>): [name: string, stage: number] {
  // In the hand of the player it stands ready.
  const level = house?.level ?? 1;
  // Pegs and a rope wait for a family. Scaffolding stands for some days when a level is added.
  if (!level) return [ELITE_SITE, 1];
  return change ? [ELITE_SITE, 3] : [HOUSE, level];
}

/** One picture over the house. The variant and the side come after its name. */
export interface EliteLayer {
  name: string;
  /** So many pictures follow each other, each for so many milliseconds. */
  pictures: number;
  time: number;
  variant: number;
  /** The pictures have the place of the floors in their names, as those of a workshop. */
  onFloor?: true;
}
const still = (what: string, level: number, variant = 0): EliteLayer => ({
  name: `${HOUSE}_${what}_${level}`,
  pictures: 1,
  time: 1,
  variant,
});
const BLOOMS = ['spring', 'summer', 'autumn'];
/** The peacocks belong to the court of the lavish house, and the litter to its door. */
const LAVISH = 4;

/** From below. "isLitterOut": somebody of the house sits in it, so it does not rest at the door. */
export function eliteLayers(t: Town, b: Bld, isLitterOut = false): EliteLayer[] {
  if (b.site || b.change || !b.house?.level) return [];
  const level = liveLevel(b);
  if (!level) return [still('shut', b.house.level)];
  const layers = [still('open', level)];
  if (level > 1) layers.push({ ...still('water', level), pictures: 4, time: 160 });
  const bloom = BLOOMS.indexOf(today(t).season);
  if (bloom >= 0) layers.push(still('bloom', level, bloom));
  // As in a Handsome home: lamps burn while there is oil.
  if (b.house.left.oil || (b.stock.oil ?? 0) >= 1) layers.push(still('lamps', level));
  if (level === LAVISH) {
    if (!isLitterOut) layers.push(still('litter', level));
    layers.push({ ...still('birds', level), pictures: 2, time: 5200 });
  }
  return layers;
}
export function layerName(
  { name, pictures, time, variant, onFloor }: EliteLayer,
  side: number,
  clock: number,
) {
  const now = pictures > 1 ? Math.floor(clock / time) % pictures : variant;
  return onFloor ? `${name}_${now + 1}_0_${side}` : `${name}_${now}_${side}`;
}

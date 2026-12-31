// What the test players do with a farmhouse, each click as in the game.
import {
  fieldAt,
  fieldsOf,
  firstCrop,
  idleAfterHarvest,
  layFarm,
  restOf,
  sowFields,
} from '../../src/sim/fields';
import type { Town } from '../../src/sim/town';
import type { Bld } from '../../src/sim/types';

/** One click for the house with its first field, and one for the other half of its hands: wheat and millet. */
export function layWholeFarm(t: Town, x: number, y: number): Bld | null {
  const first = firstCrop(t) === 'millet' ? 'millet' : 'wheat';
  const b = layFarm(t, x, y, first);
  if (b) fillFarm(t, b);
  return b;
}
/** Fills the free land of this house: with millet beside the wheat, or the other way round. */
export function fillFarm(t: Town, b: Bld): boolean {
  const hasMillet = fieldsOf(t, b.id).some((tile) => fieldAt(t, tile)?.crop === 'millet');
  const crop = hasMillet ? 'wheat' : 'millet';
  return sowFields(t, crop, restOf(t, b.id, crop));
}
/** The button under the notice of the first harvest: the crop that the sign writer names. */
export function followLesson(t: Town): boolean {
  if (!t.state.freePlay?.seen.includes('secondCrop')) return false;
  const idle = idleAfterHarvest(t);
  return !!idle && sowFields(t, idle.crop, restOf(t, idle.farm, idle.crop));
}

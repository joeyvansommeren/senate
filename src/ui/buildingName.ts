// The name of a building that stands: a port at a river is a wharf.
import { familyName, familyOf } from '../data/families';
import { BUILDING_NAMES, FAMILY_HOUSE, HOME, QUALITY_NAMES } from '../data/text';
import { WHARF_WORDS } from '../data/text/posts';
import { isWharf } from '../sim/shoreSide';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';

export const nameOfBuilding = (t: Town, b: Pick<Bld, 'kind' | 'x' | 'y'>) =>
  isWharf(t, b) ? WHARF_WORDS.name : BUILDING_NAMES[b.kind];
/** A home has the name of its family, as on its panel. */
export function nameOfPlace(t: Town, b: Bld) {
  if (b.kind !== 'plot' || !b.live) return nameOfBuilding(t, b);
  const family = familyOf(b);
  return family === undefined ? HOME.title(QUALITY_NAMES[b.q]) : FAMILY_HOUSE(familyName(family));
}

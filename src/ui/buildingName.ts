// The name of a building that stands: a port at a river is a wharf.
import { BUILDING_NAMES } from '../data/text';
import { WHARF_WORDS } from '../data/text/posts';
import { isWharf } from '../sim/shoreSide';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';

export const nameOfBuilding = (t: Town, b: Pick<Bld, 'kind' | 'x' | 'y'>) =>
  isWharf(t, b) ? WHARF_WORDS.name : BUILDING_NAMES[b.kind];

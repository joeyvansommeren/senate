// Why a building stands still, as far as the player can do something about it.
import { LAND, TROUBLE } from '../data/text';
import { MARBLE, STONE } from '../data/text/stone';
import { waitOf } from '../sim/goods';
import { isUnneeded, jobsOf, trouble } from '../sim/staff';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';

/** These are no trouble: it is being built, the player stopped it, or its people help in the fields. */
const FINE: string[] = [TROUBLE.site, TROUBLE.paused, TROUBLE.fields, LAND.winter, STONE.store, MARBLE.store];
/** In words, or empty. It rests out of its season, and with enough of everything, as the map shows it: see view/states.ts. */
export function standsStill(t: Town, b: Bld): string {
  if (b.kind === 'plot') return trouble(t, b);
  // A stage that runs has its own line in the ledger. Of the works only a hall, a port and an inn need hands afterwards.
  if (b.work && (b.work.running || !jobsOf(t, b))) return '';
  if (isUnneeded(t, b.kind)) return '';
  const { why, text } = waitOf(t, b);
  return why === 'rest' || why === 'enough' || FINE.includes(text) ? '' : text;
}

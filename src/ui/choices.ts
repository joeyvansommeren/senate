// Did somebody do something in this window that no save has yet? What he builds and orders is in the list of Undo. An aim that he chose or
// put away, an answer to a letter and goods that he set aside are not, so they are noted here.
import type { Town } from '../sim/town';

const chosen = new WeakSet<Town>();
export const noteChoice = (town: Town) => chosen.add(town);
export const forgetChoice = (town: Town) => chosen.delete(town);
/** Time also passes for who only looks. What he built or chose here, or a month and more, is not a thing to decide for him. */
export const hasOwnWork = (town: Town, openedIn: number) =>
  town.canUndo || chosen.has(town) || town.month() !== openedIn;

// Who spoke in this window, and what he said. A left click and a right click ask here, so that one person has one voice.
import { today } from '../sim/calendar';
import type { Town } from '../sim/town';
import { answer, remember } from './answer';
import { game } from './game';

// Keep the introduction and line order for each person still on the road, for this year and in this window only: a saved town may be
// opened again at an earlier day, and then another person has the same number.
// The six mourning phrases are shared, even when the name in one of them changes.
interface Conversations {
  year: number;
  names: Map<number, string>;
  lines: Map<number, Set<number>>;
  mourning: Set<number>;
}
/** A town that is gone takes its conversations along. */
const conversations = new WeakMap<Town, Conversations>();
function conversationsOf(town: Town): Conversations {
  const { year } = today(town);
  const old = conversations.get(town);
  if (old?.year === year) return old;
  const fresh = { year, names: old?.names ?? new Map(), lines: new Map(), mourning: new Set<number>() };
  conversations.set(town, fresh);
  return fresh;
}
/** What he says now. "current": what he said a moment ago, which stays as long as it is true. "turn" counts the lines of this meeting. */
export function hear(id: number, turn: number, current?: string) {
  const { town } = game;
  const w = town.state.walkers.find((one) => one.id === id);
  if (!w) return;
  const { lines, names, mourning } = conversationsOf(town);
  if (!current) {
    const active = new Set(town.state.walkers.map((one) => one.id));
    for (const who of names.keys()) if (!active.has(who)) names.delete(who);
    for (const who of lines.keys()) if (!active.has(who)) lines.delete(who);
  }
  const own = lines.get(id) ?? new Set<number>();
  const { person, thought } = answer(town, w, own, current, { names, mourning, turn });
  names.set(id, person.name);
  if (thought.says !== current) {
    remember(own, thought);
    lines.set(id, own);
    if (thought.subject === 'mourning') remember(mourning, thought);
  }
  return { w, person, thought };
}

// Every legal yard must have a door. Search the edges of streets, even on a large map.
import { BUILDINGS } from '../data/buildings';
import { inside, placeProblem, tileAt, xyOf } from './ground';
import { netOf } from './streetNet';
import type { Town } from './town';
import type { Kind } from './types';

const special: Kind[] = ['claypit', 'forester', 'farm', 'beans', 'pigs', 'sheep', 'landing', 'quay'];
export const needsLand = (tool: string): tool is Kind => special.some((kind) => kind === tool);

/** What stands and lies on the land. It does not change with everything: a home that grows takes no ground, and to look for
 * the land of a herd takes many milliseconds. */
export function layoutOf(t: Town): string {
  const { blds, cleared, freePlay } = t.state;
  return [
    t.month(),
    // A player can move a street between two looks without changing its length.
    t.revision,
    blds.length,
    blds.at(-1)?.id,
    freePlay?.pieces?.length,
    freePlay?.crossings?.length,
    freePlay?.ruins?.length,
    cleared?.length,
    Object.keys(freePlay?.felled ?? {}).length,
  ].join();
}

const known = new WeakMap<Town, { key: string; sites: number[] }>();
export function buildSites(t: Town, kind: Kind) {
  const { size, cost } = BUILDINGS[kind];
  if (t.state.money - cost < t.creditLimit) return [];
  const key = `${kind} ${layoutOf(t)}`;
  const old = known.get(t);
  if (old?.key === key) return old.sites;
  const seen = new Set<number>();
  const sites: number[] = [];
  function tryHere(x: number, y: number) {
    if (!inside(t, x, y)) return;
    const tile = tileAt(t, x, y);
    if (seen.has(tile)) return;
    seen.add(tile);
    if (!placeProblem(t, kind, x, y)) sites.push(tile);
  }
  for (const street of netOf(t).inOrder) {
    const [x, y] = xyOf(t, street);
    for (let i = 0; i < size; i++) {
      tryHere(x - i, y + 1);
      tryHere(x - i, y - size);
      tryHere(x + 1, y - i);
      tryHere(x - size, y - i);
    }
  }
  known.set(t, { key, sites });
  return sites;
}

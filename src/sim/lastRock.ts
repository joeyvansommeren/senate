// The last way to the rock. A town that builds over it can never open a quarry, and learns that years later, at the stakes of a
// great work. So the tool in the hand says it once, before the click.
import { BUILDINGS } from '../data/buildings';
import { PIT } from '../data/rockFields';
import { inside, placeProblem, tileAt } from './ground';
import { pitBank } from './pit';
import { hasPits, rockFieldsOf } from './pitLand';
import type { Town } from './town';

type Site = { x: number; y: number };
const SIDE = BUILDINGS.quarry.size;
/** For each town: one place where a quarry can stand, or "none". It is looked at again only when somebody builds on it. */
const known = new WeakMap<Town, { revision: number; site?: Site; no: Set<number> }>();

const covers = ({ x, y }: Site, t: Town, tiles: ReadonlySet<number>) => {
  for (let j = 0; j < SIDE; j++)
    for (let i = 0; i < SIDE; i++) if (tiles.has(tileAt(t, x + i, y + j))) return true;
  return false;
};
/** Coins and a street can still come. */
const isFree = (t: Town, { x, y }: Site) =>
  [undefined, 'street', 'money'].includes(placeProblem(t, 'quarry', x, y));

function siteBeside(t: Town, tiles: ReadonlySet<number>, no: Set<number>): Site | undefined {
  const seen = new Set<number>();
  // The nearest ground of every rock first: there it is found almost at once.
  for (let far = 1; far <= PIT.reach; far++)
    for (const field of rockFieldsOf(t.map))
      for (const rock of field.tiles) {
        const [rx, ry] = [rock % t.map.size, Math.floor(rock / t.map.size)];
        for (let y = ry - far - SIDE + 1; y <= ry + far; y++)
          for (let x = rx - far - SIDE + 1; x <= rx + far; x++) {
            if (!inside(t, x, y)) continue;
            const tile = tileAt(t, x, y);
            if (seen.has(tile) || no.has(tile)) continue;
            seen.add(tile);
            if (covers({ x, y }, t, tiles)) continue;
            if (isFree(t, { x, y })) return { x, y };
            no.add(tile);
          }
      }
  return undefined;
}

/** Would a street or a building on these tiles take the last ground from which this town can cut rock? */
export function closesLastRock(t: Town, tiles: number[]): boolean {
  if (!t.rules.greatWorks || !t.rules.stone || !hasPits(t)) return false;
  // Who has a yard with rock knows about it already.
  if (t.listOf('quarry', ['quarry']).some((b) => pitBank(t, b)?.left)) return false;
  let now = known.get(t);
  if (!now) {
    now = { revision: t.revision, no: new Set() };
    now.site = siteBeside(t, new Set(), now.no);
    known.set(t, now);
  }
  if (!now.site) return false;
  if (now.revision !== t.revision) {
    now.revision = t.revision;
    now.no.clear();
    if (!isFree(t, now.site)) now.site = siteBeside(t, new Set(), now.no);
    if (!now.site) return false;
  }
  const taken = new Set(tiles);
  if (!covers(now.site, t, taken)) return false;
  const other = siteBeside(t, taken, now.no);
  if (other) now.site = other;
  return !other;
}

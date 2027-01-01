// Each source leaves a count on the tiles it reaches. Only the first of a kind costs points.

import { SCREENED_REACH, SPOILS, type Spoil } from '../data/beauty';
import { BUILDINGS } from '../data/buildings';
import { type Size, sizeOf, spanOf } from '../data/footprint';
import { layout, pieceAt } from './beautyLayout';
import type { Town } from './town';
import type { Bld } from './types';

interface Source {
  kind: Spoil;
  tiles: number[];
}
export interface Spoils {
  counts: Record<Spoil, Uint16Array>;
  sources: Map<number, Source>;
  points: Int16Array;
}

export function newSpoils(points: Int16Array): Spoils {
  const counts = Object.fromEntries(
    Object.keys(SPOILS).map((kind) => [kind, new Uint16Array(points.length)]),
  ) as Spoils['counts'];
  return { counts, sources: new Map(), points };
}

/** A broken tower is the rubble in these towns. Quarry and clay pit share one penalty. A kiln smokes also between two fires,
 * as it does for the clean air of a home: else a street would change its word every month. */
function spoils(b: Bld): Spoil | undefined {
  if (b.site) return;
  if (b.kind === 'conduit' && !b.work?.done) return 'rubble';
  if (b.kind === 'claypit' || b.kind === 'quarry') return 'pit';
  if (b.kind === 'pigs') return 'pigs';
  if (BUILDINGS[b.kind].smoke) return 'smoke';
}

/** The wall must stand against the face nearest this tile. It screens that side only. */
function spread(t: Town, kind: Spoil, x: number, y: number, ground: Size) {
  const { size } = t.map;
  const { reach } = SPOILS[kind];
  const walls = reach > SCREENED_REACH && layout(t).walls.size > 0;
  const [wide, deep] = spanOf(ground);
  const right = x + wide - 1,
    bottom = y + deep - 1;
  const tiles: number[] = [];
  for (let j = Math.max(0, y - reach); j <= Math.min(size - 1, bottom + reach); j++)
    for (let i = Math.max(0, x - reach); i <= Math.min(size - 1, right + reach); i++) {
      if (walls) {
        const a = Math.min(right, Math.max(x, i));
        const b = Math.min(bottom, Math.max(y, j));
        const near = b * size + a;
        if (Math.abs(i - a) > SCREENED_REACH && pieceAt(t, near, near + Math.sign(i - a))) continue;
        if (Math.abs(j - b) > SCREENED_REACH && pieceAt(t, near, near + Math.sign(j - b) * size)) continue;
      }
      tiles.push(j * size + i);
    }
  return { kind, tiles };
}

function replace(s: Spoils, id: number, now?: Source) {
  const old = s.sources.get(id);
  if (old) {
    for (const tile of old.tiles)
      if (--s.counts[old.kind][tile] === 0) s.points[tile] -= SPOILS[old.kind].points;
    s.sources.delete(id);
  }
  if (now) {
    s.sources.set(id, now);
    for (const tile of now.tiles)
      if (s.counts[now.kind][tile]++ === 0) s.points[tile] += SPOILS[now.kind].points;
  }
}

export function updateSource(t: Town, s: Spoils, b: Bld, wallChanged = false) {
  const kind = spoils(b);
  if (!wallChanged && s.sources.get(b.id)?.kind === kind) return false;
  replace(s, b.id, kind && spread(t, kind, b.x, b.y, sizeOf(b)));
  return true;
}

export function updateBuildings(t: Town, s: Spoils) {
  let changed = false;
  for (const id of s.sources.keys())
    if (id > 0 && !t.bld(id)) {
      replace(s, id);
      changed = true;
    }
  for (const b of t.listOf('spoils', ['conduit', 'claypit', 'quarry', 'pigs', 'kiln', 'family', 'brickyard']))
    if (updateSource(t, s, b)) changed = true;
  return changed;
}

/** Cart ways change with the streets. A negative key keeps each busy tile apart from building ids. */
export function updateCarts(t: Town, s: Spoils) {
  for (const id of s.sources.keys()) if (id < 0 && !t.busy[-id - 1]) replace(s, id);
  const n = t.map.size;
  for (const way of t.carts.values())
    for (const tile of way) {
      const id = -tile - 1;
      if (t.busy[tile] && !s.sources.has(id))
        replace(s, id, spread(t, 'carts', tile % n, Math.floor(tile / n), 1));
    }
}

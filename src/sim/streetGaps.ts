import { TIPS } from '../data/text';
import { outsideArches } from './aqueduct';
import { streetStep } from './crossingLine';
import { canPave, neighbours, pavedOf, streetReason } from './ground';
import type { Town } from './town';

// Only propose a short walk round a gap. A long street across town would hide the player's own line.
function detour(t: Town, from: number, to: number, blocked: Set<number>) {
  const before = new Map([[from, from]]);
  let edge = [from];
  for (let distance = 0; distance < 12 && edge.length; distance++) {
    const next: number[] = [];
    for (const a of edge)
      for (const b of neighbours(t, a)) {
        if (before.has(b) || blocked.has(b) || !streetStep(t, a, b)) continue;
        if (b === to) {
          const path: number[] = [];
          for (let tile = a; tile !== from; tile = before.get(tile)!) path.push(tile);
          return path.reverse();
        }
        if (!t.state.roads[b] && !canPave(t, b)) continue;
        before.set(b, a);
        next.push(b);
      }
    edge = next;
  }
  return [];
}

export function streetGaps(t: Town, tiles: number[]) {
  const free = pavedOf(t, tiles);
  const usable = new Set(free);
  const gaps = new Set(tiles.filter((tile) => !t.state.roads[tile] && !usable.has(tile)));
  const around = new Set<number>();
  /** Each way round, with the good tile before it and the one after it. */
  const ways: number[][] = [];
  let last: number | undefined;
  let reason = '';
  for (const tile of tiles) {
    if (gaps.has(tile)) {
      reason ||= streetReason(t, tile);
      continue;
    }
    if (last !== undefined && (!neighbours(t, last).includes(tile) || !streetStep(t, last, tile))) {
      if (!reason) {
        reason = TIPS.tooSteep;
        gaps.add(tile);
      }
      const path = detour(t, last, tile, gaps);
      // One high tile can have no approach on either side. Keep the last reachable tile.
      if (!path.length) continue;
      for (const step of path) around.add(step);
      ways.push([last, ...path, tile]);
    }
    last = tile;
  }
  // Reject a route which would run along, rather than across, an aqueduct.
  const route = [...around].filter((i) => !usable.has(i) && !t.state.roads[i]);
  const all = free.concat(route);
  const better = outsideArches(t, all).length === all.length ? route : [];
  return { free, gaps: [...gaps], better, ways, reason };
}

// Reach is for the first floor of each new plot, once sites open. It promises neither workers nor goods.

import { BUILDINGS } from '../data/buildings';
import { sidesOf, sizeOf } from '../data/footprint';
import { isTemple, templeHas } from '../data/gods';
import { HANDSOME, HANDSOME_WANTS } from '../data/homes';
import { ALTAR } from '../data/works';
import type { Site } from './blockFrame';
import { onFerry, streetStep } from './crossingLine';
import { errandOf, floorsServed } from './errands';
import { drinks } from './fountains';
import { doorsAt, dryPlaces, neighbours } from './ground';
import { hallOf, roundsFor, sellsGoods } from './market';
import { assignRounds, checkRounds } from './rounds';
import { moreSteps } from './sundial';
import { newBuilding, Town } from './town';
import type { Beat, Bld, Errand, Service } from './types';

export type Reach = Partial<Record<Errand | Service, number>>;
/** For each service the plots that it reaches, by their place among the plots of the block. */
export type Served = Map<Errand | Service, Set<number>>;

/** Walk only as far as the service goes. Building a new network for the whole town on each move is too slow. */
function within(t: Town, roads: Set<number>, doors: number[], reach: number) {
  const seen = new Set<number>();
  const steps = [doors];
  for (let i = 0; i <= reach; i++)
    for (const tile of steps[i] ?? []) {
      if (seen.has(tile)) continue;
      seen.add(tile);
      const next = i + (onFerry(t, tile) ? 2 : 1);
      if (next > reach) continue;
      for (const n of neighbours(t, tile)) {
        if (seen.has(n) || !(roads.has(n) || t.state.roads[n]) || !streetStep(t, tile, n)) continue;
        steps[next] ??= [];
        steps[next].push(n);
      }
    }
  return seen;
}

export function blockReach(t: Town, sites: Site[], roads: Set<number>, rounds: number[][]): Served {
  const proposed = sites.map(({ kind, x, y }, i) => newBuilding(t.state.next + i, kind, x, y));
  const plots = proposed.filter((b) => b.kind === 'plot');
  if (!plots.length) return new Map();
  const numberOf = new Map(plots.map((b, i) => [b.id, i]));
  const doors = ({ kind, x, y, front }: Site & Pick<Bld, 'front'>) =>
    doorsAt(t, x, y, sizeOf({ kind, front }), roads);
  const at = new Map<number, number[]>();
  for (const home of plots)
    for (const tile of doors(home)) {
      const ids = at.get(tile) ?? [];
      ids.push(home.id);
      at.set(tile, ids);
    }
  const served = new Map<Errand | Service, Set<number>>([['water', new Set()]]);
  function add(key: Errand | Service, tiles: Iterable<number>, room = Infinity) {
    const reached = served.get(key) ?? new Set<number>();
    served.set(key, reached);
    for (const tile of tiles)
      for (const id of at.get(tile) ?? []) {
        if (room <= 0) return;
        if (!reached.has(id)) {
          reached.add(id);
          room--;
        }
      }
  }
  const all = [...t.state.blds, ...proposed];
  const dry = t.rules.bigTown ? dryPlaces(t) : undefined;
  const loads = new Map<number, number>();
  for (const b of t.state.blds)
    if (b.at.water) {
      const multiplier = b.q >= HANDSOME && t.bld(b.at.water)?.kind === 'fountain' ? HANDSOME_WANTS.water : 1;
      loads.set(b.at.water, (loads.get(b.at.water) ?? 0) + Math.max(1, b.floors) * multiplier);
    }
  const xs = plots.map((b) => b.x),
    ys = plots.map((b) => b.y);
  const left = Math.min(...xs),
    right = Math.max(...xs) + 1,
    top = Math.min(...ys),
    bottom = Math.max(...ys) + 1;
  for (const b of all) {
    const errand = errandOf(b.kind);
    const [wide, deep] = sidesOf(b);
    const reach =
      isTemple(b.kind) && templeHas(b, 'altar')
        ? ALTAR.reach
        : (BUILDINGS[b.kind].reach ?? 0) + moreSteps(t, b);
    // Every other site opens within weeks. A wall of fountains has no water for a year.
    if (!errand || !reach || b.paused || !drinks(b) || dry?.has(b.id)) continue;
    if (Math.max(left - b.x - wide, b.x - right - 1, top - b.y - deep, b.y - bottom - 1) > reach + 1)
      continue;
    const room = errand === 'water' ? floorsServed(t, b) - (loads.get(b.id) ?? 0) : Infinity;
    if (room > 0) add(errand, within(t, roads, doors(b), reach), room);
  }
  const halls = t.rules.bigTown ? t.listOf('marketHall', ['marketHall']) : [];
  const beats = [
    ...(roads.size && halls.length ? t.state.beats.map((beat) => ({ ...beat })) : t.state.beats),
    ...rounds.map((tiles, i) => ({ tiles, broken: false, id: t.state.next + sites.length + i })),
  ];
  // A copied street can join a hall to a round, or mend a broken one. Only the street
  // network is needed for paths. Never replace the real town's rounds or its distances.
  let streets = t;
  if (roads.size && halls.length) {
    const proposedRoads = t.state.roads.slice();
    for (const tile of roads) proposedRoads[tile] = 1;
    streets = new Town(t.map, { ...t.state, roads: proposedRoads, beats, blds: [] });
    checkRounds(streets);
  }
  const claimed = new Set<number>();
  const homesFor = ({ tiles }: Beat) =>
    tiles.flatMap((tile) => [...(t.homesAt.get(tile) ?? []), ...(at.get(tile) ?? [])]);
  assignRounds(all, beats, doors, homesFor, (b, near) => {
    if (b.kind === 'food') for (const beat of near) claimed.add(beat.id);
    if (b.paused) return;
    if (b.id >= t.state.next) add(b.kind as Service, []);
    for (const beat of near) if (beat.tiles.some((tile) => at.has(tile))) add(b.kind as Service, beat.tiles);
  });
  for (const hall of halls) {
    for (const { id } of roundsFor(streets, doors(hall), hallOf(hall), claimed, beats)) {
      claimed.add(id);
      if (hall.paused) continue;
      const tiles = beats.find((beat) => beat.id === id)!.tiles;
      add('food', tiles);
      if (sellsGoods(hall)) add('goods', tiles);
    }
  }
  return new Map(
    [...served].map(([key, homes]) => [key, new Set([...homes].map((id) => numberOf.get(id)!))]),
  );
}

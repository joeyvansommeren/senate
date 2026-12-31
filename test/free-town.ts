// A simple builder for whole towns in free play: it finds a good place for each building and paves the way to it.
import { BUILDINGS } from '../src/data/buildings';
import { PAVABLE } from '../src/data/terrain';
import {
  canPave,
  distancesFrom,
  inside,
  neighbours,
  placeProblem,
  tileAt,
  tilesIn,
  xyOf,
} from '../src/sim/ground';
import { landProblem, yieldAt } from '../src/sim/land';
import { homesOn } from '../src/sim/rounds';
import { Town } from '../src/sim/town';
import type { Bld, Kind, MapDef } from '../src/sim/types';

/** Streets from the ones that are there to a tile beside these tiles. Homes and fields are left alone. */
function paveTo(t: Town, goal: number[]) {
  const ends = new Set(goal.flatMap((tile) => neighbours(t, tile)).filter((tile) => !goal.includes(tile)));
  const { steps } = distancesFrom(t, t.map.gate);
  const from = t.state.roads.flatMap((_, tile) => (steps[tile] >= 0 ? [tile] : []));
  const before = new Map(from.map((tile) => [tile, tile]));
  for (const [tile] of before) {
    if (ends.has(tile)) {
      const way: number[] = [];
      for (let at = tile; !t.state.roads[at]; at = before.get(at)!) way.push(at);
      if (way.length) t.pave(way);
      return true;
    }
    for (const next of neighbours(t, tile)) {
      const isFlat = Math.abs(t.map.height[next] - t.map.height[tile]) <= 1;
      const isFree = canPave(t, next) && PAVABLE.includes(t.map.terrain[next]) && !goal.includes(next);
      if (!before.has(next) && isFlat && isFree) before.set(next, tile);
    }
  }
  return false;
}

/** The nearest place to this point where the building can stand and gives at least so much. */
export function settle(t: Town, kind: Kind, cx: number, cy: number, atLeast = 0, far = 60): Bld | null {
  for (let r = 0; r < far; r++)
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || !inside(t, x, y)) continue;
        const problem = placeProblem(t, kind, x, y);
        if (problem && problem !== 'street') continue;
        if (atLeast && (yieldAt(t, kind, x, y)?.units ?? 0) < atLeast) continue;
        // The street is the last thing to ask for: do not pave to a place that is no good.
        if (problem && landProblem(t, kind, x, y)) continue;
        if (problem && !paveTo(t, tilesIn(t, x, y, BUILDINGS[kind].size))) continue;
        const b = t.place(kind, x, y);
        if (b) return b;
      }
  return null;
}

export interface Plan {
  homes: number;
  /** Makers, each with the least that its place must give. */
  makers: [kind: Kind, atLeast: number][];
  granaries: number;
  stores: number;
  bakeries: number;
  kilns: number;
}

/** A town with four streets of homes around "placeA", and everything of the plan around it. Money is no question. */
export function freeTown(map: MapDef, plan: Plan): Town {
  const t = new Town(map, 'freePlay');
  t.state.money = 100000;
  // The second channel is dug already, so that fountains and baths have water.
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 3;
  const [x, y] = xyOf(t, map.places.placeA!);
  const rows = [y - 6, y - 1, y + 4, y + 9];
  const line = (a: number, b: number, c: number, d: number) => {
    for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) t.pave([tileAt(t, i, j)]);
  };
  paveTo(t, [map.places.placeA!]);
  for (const row of rows) line(x - 12, row, x + 12, row);
  line(x, y - 7, x, y + 10);
  // Services first, where the most homes are near.
  settle(t, 'baths', x - 3, y + 1);
  for (const row of rows) for (const side of [-7, 6]) settle(t, 'well', x + side, row + 1);
  for (const row of rows) for (const side of [-6, 7]) settle(t, 'shrine', x + side, row + 1);
  for (const row of rows) settle(t, 'fountain', x, row + 1);
  for (const row of rows) for (const side of [-9, 8]) settle(t, 'food', x + side, row + 1);
  for (const row of rows) settle(t, 'goods', x + 2, row + 1);
  settle(t, 'watch', x + 3, y + 1);
  let homes = 0;
  for (const row of rows)
    for (const b of [row - 2, row + 1])
      for (let a = x - 12; a <= x + 11; a++) if (homes < plan.homes && t.place('plot', a, b)) homes++;
  for (const b of t.state.blds) b.site = 0;
  t.rebuild();
  // A plot without water, or where no food hawker comes by, only makes people come and go.
  const foodRounds = t.state.beats.filter((beat) =>
    t.state.blds.some((b) => b.kind === 'food' && b.beats.includes(beat.id)),
  );
  const fed = homesOn(
    t,
    foodRounds.flatMap((beat) => beat.tiles),
  );
  for (const home of t.state.blds.filter((b) => b.kind === 'plot'))
    if (home.at.water === undefined || !fed.has(home.id)) t.remove(tileAt(t, home.x, home.y));
  for (let i = 0; i < plan.granaries; i++) settle(t, 'granary', x + 15, y);
  for (let i = 0; i < plan.stores; i++) settle(t, 'store', x - 15, y);
  for (let i = 0; i < plan.bakeries; i++) settle(t, 'bakery', x + 15, y + 4);
  for (const [kind, atLeast] of plan.makers) settle(t, kind, x, y, atLeast);
  for (let i = 0; i < plan.kilns; i++) settle(t, 'kiln', x - 18, y);
  return t;
}

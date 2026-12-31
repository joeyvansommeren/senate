import { BUILDINGS } from '../data/buildings';
import { COMFORTABLE_HOMES } from '../data/rank';
import { BUILDABLE } from '../data/terrain';
import { pieceAt } from './beautyLayout';
import { buildSites, layoutOf } from './buildSites';
import { canClear } from './clearing';
import { served } from './councilWorks';
import { streetStep } from './crossingLine';
import {
  doorsAt,
  doorsOf,
  neighbours,
  placeProblem,
  stepsAround,
  tileAt,
  tilesIn,
  towerReaches,
  xyOf,
} from './ground';
import { hasNeed } from './homes';
import { streetMayGo } from './spots';
import type { Town } from './town';
import type { Bld } from './types';

interface Site {
  place: number;
  first?: number;
  clear?: number;
  score: number;
}
const plans = new WeakMap<Town, { key: string; site?: Site }>();

/** Which homes can walk to this corner, with enough of the walk left for a side street?
 * Laying from the nearest street anywhere in town can put the baths on the wrong side of a field. */
export function bathSite(t: Town, homes: Bld[]) {
  const values = homes.map(
    (h) => 1 + Number(h.q >= 2) * 3 + Number(hasNeed(t, h, 'quiet')) * 3 + Number(hasNeed(t, h, 'watch')),
  );
  const key = [layoutOf(t), ...homes.map((h, i) => `${h.id}-${values[i]}`)].join();
  const old = plans.get(t);
  if (old?.key === key) return old.site;
  const { size, reach } = BUILDINGS.baths;
  const posts = new Map<Bld, number[]>();
  for (const tile of buildSites(t, 'watch'))
    for (const home of served(t, 'watch', tile, homes)) {
      if (!posts.has(home)) posts.set(home, []);
      posts.get(home)!.push(tile);
    }
  const walks = new Map<number, { steps: number; value: number; home: Bld }[]>();
  const gate = stepsAround(t, [t.map.gate], Infinity);
  for (const [i, h] of homes.entries()) {
    for (const [tile, steps] of stepsAround(t, doorsOf(t, h), reach!)) {
      if (!gate.has(tile)) continue;
      if (!walks.has(tile)) walks.set(tile, []);
      walks.get(tile)!.push({ steps, value: values[i], home: h });
    }
  }
  let best: Site | undefined;
  const checked = new Map<number, number>();
  for (const [start, reachFrom] of walks) {
    const from = new Map<number, number>([[start, start]]);
    const line = [{ tile: start, length: 0 }];
    for (const { tile, length } of line) {
      const close = reachFrom.filter((a) => a.steps + length <= reach!);
      if (!close.length) continue;
      // A few doors to spare help when a home has a lean month.
      const score =
        close
          .map((o) => o.value)
          .sort((a, b) => b - a)
          .slice(0, COMFORTABLE_HOMES + 3)
          .reduce((a, b) => a + b, 0) -
        length / 3;
      if (best && score <= best.score) continue;
      if (score > (checked.get(tile) ?? 0)) {
        const road: number[] = [];
        for (let here = tile; here !== start; here = from.get(here)!) road.push(here);
        const street = new Set(road);
        const [x, y] = xyOf(t, tile);
        for (let j = 0; j < size; j++)
          for (const [a, b] of [
            [x - j, y - size],
            [x - j, y + 1],
            [x + 1, y - j],
            [x - size, y - j],
          ]) {
            const problem = placeProblem(t, 'baths', a, b, undefined, street);
            if (problem && problem !== 'terrain') continue;
            if (!towerReaches(t, a, b) || !doorsAt(t, a, b, size, street).includes(tile)) continue;
            const place = tileAt(t, a, b);
            const tiles = tilesIn(t, a, b, size);
            const clear = tiles.filter((u) => !BUILDABLE.includes(t.map.terrain[u]));
            if (
              problem &&
              (!clear.length ||
                clear.some((u) => !canClear(t.map, u)) ||
                tiles.some((u) => t.map.height[u] !== t.map.height[place]))
            )
              continue;
            const withoutWatch = close.filter(
              ({ home }) =>
                !hasNeed(t, home, 'watch') &&
                !posts
                  .get(home)
                  ?.some(
                    (post) =>
                      !tilesIn(t, ...xyOf(t, post), BUILDINGS.watch.size).some(
                        (i) => tiles.includes(i) || street.has(i),
                      ),
                  ),
            ).length;
            const worth =
              score -
              clear.length -
              Math.min(8, withoutWatch) * 3 -
              road.filter((i) => canClear(t.map, i)).length;
            const first = road.at(-1);
            if (!best || worth > best.score)
              best =
                first !== undefined && canClear(t.map, first)
                  ? { place, clear: first, score: worth }
                  : { place, first, clear: clear[0], score: worth };
            if (!problem) checked.set(tile, worth);
          }
      }
      if (length >= 10) continue;
      for (const next of neighbours(t, tile)) {
        if (
          from.has(next) ||
          t.state.roads[next] ||
          (!streetMayGo(t, tile, next) &&
            (!canClear(t.map, next) || t.buildingAt[next] || pieceAt(t, next))) ||
          !streetStep(t, tile, next)
        )
          continue;
        from.set(next, tile);
        line.push({ tile: next, length: length + 1 });
      }
    }
  }
  plans.set(t, { key, site: best });
  return best;
}

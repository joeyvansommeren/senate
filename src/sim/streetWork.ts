import { BUILDINGS } from '../data/buildings';
import { HERDS } from '../data/land';
import { RANKS } from '../data/rank';
import { STREET_COST } from '../data/rules';
import { STREET_WORDS as words } from '../data/text/goodStreet';
import { RANK_ACT_WORDS as tasks } from '../data/text/rankActs';
import { buildSites, layoutOf } from './buildSites';
import { canClear } from './clearing';
import { served } from './councilWorks';
import { fieldAt, fieldsOf } from './fieldLand';
import type { Free } from './freePlay';
import { stockOf } from './goods';
import { doorsAt, doorsOf, inside, placeProblem, stepsAround, tileAt, tilesIn, xyOf } from './ground';
import { planLand } from './herds';
import { newStreetFor } from './nearPlaces';
import { lookOf, placeWithStreet } from './rankActs';
import { spotFor } from './spots';
import { freeHands } from './story/advice';
import { kindsOf } from './story/facts';
import { Town } from './town';
import type { Bld, GuideStep } from './types';

const marker = (task: string, what: Partial<GuideStep>): GuideStep => ({
  say: words.say,
  task,
  id: 'good-street',
  done: false,
  ...what,
});

/** A new post needs a place on the walk itself. A few tiles of a field can be spared after a good harvest. */
const clearings = new WeakMap<Town, { key: string; answer?: GuideStep }>();
export function roomForService(
  f: Free,
  homes: Bld[],
  kind: 'watch' | 'fountain' | 'shrine' | 'baths' | 'weaver' = 'watch',
) {
  const { t } = f;
  const crops = f.food > 6;
  const key = [layoutOf(t), kind, crops, ...homes.map((h) => h.id)].join();
  const old = clearings.get(t);
  if (old?.key === key) return old.answer;
  const size = BUILDINGS[kind].size;
  let best: { tile: number; worth: number } | undefined;
  const streets = new Set(homes.flatMap((h) => [...stepsAround(t, doorsOf(t, h), 16).keys()]));
  const seen = new Set<number>();
  for (const street of streets) {
    const [sx, sy] = xyOf(t, street);
    for (let x = sx - size; x <= sx + 1; x++)
      for (let y = sy - size; y <= sy + 1; y++) {
        if (!inside(t, x, y) || !inside(t, x + size - 1, y + size - 1)) continue;
        const site = tileAt(t, x, y);
        if (seen.has(site) || !doorsAt(t, x, y, size).includes(street)) continue;
        seen.add(site);
        const tiles = tilesIn(t, x, y, size);
        if (tiles.some((i) => t.map.height[site] !== t.map.height[i])) continue;
        const clear = tiles.filter((i) => canClear(t.map, i) || (crops && fieldAt(t, i)));
        if (!clear.length || tiles.some((i) => t.buildingAt[i] || t.state.roads[i])) continue;
        const count = kind === 'weaver' ? 1 : served(t, kind, site, homes).length;
        const worth = count * 10 - clear.length - clear.filter((i) => fieldAt(t, i)).length;
        if (!count || (best && worth <= best.worth)) continue;
        const copy = new Town(t.map, structuredClone(t.state));
        if (clear.every((i) => copy.remove(i)) && !placeProblem(copy, kind, x, y))
          best = { tile: clear[0], worth };
      }
  }
  let answer: GuideStep | undefined;
  if (best)
    answer = marker(words.makeRoom(kind, !!fieldAt(t, best.tile)), { tool: 'remove', place: best.tile });
  else if (kind === 'watch') {
    const more = placeWithStreet(t, 'watch', homes, 1);
    if (more) {
      const copy = new Town(t.map, structuredClone(t.state));
      if (copy.pave(more.street) && served(copy, 'watch', more.tile, homes).length)
        answer = marker(tasks.streetFor('watch'), {
          id: 'street-for',
          tool: 'street',
          place: more.street.at(-1),
        });
    }
  }
  clearings.set(t, { key, answer });
  return answer;
}

/** Enough hands for the watch, even when the harvest needs help. Let newcomers settle before adding to their number. */
export function workers(f: Free, needWatch: boolean) {
  const { t } = f;
  const order = f.book.staffOrder;
  if (
    freeHands(t) < (needWatch ? BUILDINGS.watch.jobs : 0) &&
    order.indexOf('services') === order.indexOf('workshops') + 1 &&
    t.rules.staffGroups &&
    stockOf(t, 'cloth') >= 10
  ) {
    return marker(words.hands, { id: 'street-hands' });
  }
  if (needWatch && freeHands(t) < BUILDINGS.watch.jobs && f.food > 6) {
    const farms = kindsOf(t, 'farmhouse').filter((b) => !b.paused && !b.site);
    const spare = farms.sort((a, b) => fieldsOf(t, a.id).length - fieldsOf(t, b.id).length)[0];
    if (farms.length >= 4 && spare && fieldsOf(t, spare.id).length < 30)
      return marker(words.pauseField, { id: 'earn', place: tileAt(t, spare.x, spare.y) });
    const wood = kindsOf(t, 'forester').find((b) => !b.paused && b.staffed);
    if (wood && stockOf(t, 'wood') > 300)
      return marker(words.pauseWood, { id: 'earn', place: tileAt(t, wood.x, wood.y) });
  }
  if (
    f.people >= RANKS.at(-1)!.people ||
    f.food < 4 ||
    f.money < BUILDINGS.plot.cost ||
    kindsOf(t, 'plot').some((h) => h.site || !h.live)
  )
    return;
  const more = lookOf(f, 'plots');
  if (more.tool === 'plot' && more.place !== undefined)
    return marker(tasks.plots(1), { id: 'street-plot', offers: [{ tool: 'plot', place: more.place }] });
  if (more.id === 'side-street' && more.place !== undefined)
    return marker(more.task!, { id: more.id, tool: 'street', place: more.place });
}

/** Look under the fields for a yard, then count the grass in the real town, with all the crops still there. */
export function roomForSheep({ t, food }: Free) {
  if (food < 4 || !t.state.freePlay?.fields) return;
  const state = structuredClone(t.state);
  state.freePlay!.fields = {};
  const copy = new Town(t.map, state);
  let best: number[] | undefined;
  for (const place of buildSites(copy, 'sheep')) {
    const [x, y] = xyOf(t, place);
    const yard = tilesIn(t, x, y, BUILDINGS.sheep.size);
    const crops = yard.filter((i) => fieldAt(t, i));
    if (!crops.length || (best && crops.length >= best.length)) continue;
    const flock = { id: state.next, kind: 'sheep' as const, x, y };
    if (planLand(t, 'sheep', flock, new Set(yard)).get(flock.id)!.length < HERDS.sheep.tiles) continue;
    best = crops;
  }
  if (best) return marker(words.sheep, { tool: 'remove', place: best[0] });
  // There can be a whole meadow beyond the fields. Check the route without the
  // crops, then count the grass with the crops in place, just as for a yard.
  if (food <= 6) return;
  for (const meadow of [t.map.sights?.homeMeadow, t.map.sights?.farMeadow]) {
    if (!meadow) continue;
    const site = spotFor(copy, 'sheep', meadow.tile);
    if (!site?.street) continue;
    const road = newStreetFor(copy, 'sheep', site.tile);
    if (!road || t.state.money < BUILDINGS.sheep.cost + road.length * STREET_COST) continue;
    const [x, y] = xyOf(t, site.tile);
    const taken = new Set([...road, ...tilesIn(t, x, y, BUILDINGS.sheep.size)]);
    const crop = [...taken].find((i) => fieldAt(t, i));
    const flock = { id: state.next, kind: 'sheep' as const, x, y };
    if (crop !== undefined && planLand(t, 'sheep', flock, taken).get(flock.id)!.length >= HERDS.sheep.tiles)
      return marker(words.sheepRoad, { tool: 'remove', place: crop });
  }
}

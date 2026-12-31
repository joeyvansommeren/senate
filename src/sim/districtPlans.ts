import { BUILDINGS } from '../data/buildings';
import { BEST_QUALITY } from '../data/homes';
import { BLOCK, DISTRICT } from '../data/text/blocks';
import { waterFor } from './aqueduct';
import { buildDesign } from './beautyBuildings';
import { care, publicWater } from './beautyCare';
import type { PieceSite } from './beautyLayout';
import { previewBeauty } from './beautyPlans';
import { sitesFor } from './beautySites';
import { buildingsIn, districtsOf } from './districts';
import { shareErrands } from './errands';
import { doorsOf, neighbours, stepsAround, tilesOf, towerReaches } from './ground';
import { missingNeeds } from './homes';
import type { Town } from './town';
import type { Bld, District } from './types';
import { waterSupply } from './works';

/** Homes in the district that have no fountain and miss it for a better life, or to keep the one they have. */
const thirsty = (homes: Bld[], t: Town) =>
  homes.filter((home) => missingNeeds(t, home, Math.min(home.q + 1, BEST_QUALITY)).includes('fountain'));
const homesIn = (t: Town, district: District) =>
  buildingsIn(t, district).filter((b) => b.kind === 'plot' && b.live);

/** Wells that become fountains: only those that give a fountain to a home that misses one. Do not promise the same water
 * twice or dry an existing garden. */
export function proposeFountains(t: Town, district: District) {
  if (!districtsOf(t).includes(district)) return null;
  let left = waterSupply(t) - publicWater(t) - care(t).used;
  const { reach, maxFloors, cost } = BUILDINGS.fountain;
  let waiting = thirsty(homesIn(t, district), t);
  const all = waiting.length;
  const wells = buildingsIn(t, district)
    .filter((b) => b.kind === 'well' && !b.site)
    .map((well) => {
      const near = stepsAround(t, doorsOf(t, well), reach!);
      return { well, serves: (home: Bld) => doorsOf(t, home).some((door) => near.has(door)) };
    });
  const ids: number[] = [];
  let water = 0;
  let isDry = false;
  while (waiting.length) {
    // The one that helps most homes goes first.
    const best = wells
      .filter(({ well }) => !ids.includes(well.id))
      .map(({ well, serves }) => ({ well, homes: waiting.filter(serves) }))
      .sort((a, b) => b.homes.length - a.homes.length || a.well.id - b.well.id)
      .find(({ well, homes }) => {
        if (!homes.length || !towerReaches(t, well.x, well.y)) return false;
        const fits = waterFor(t, 'fountain', well.x, well.y) <= left;
        isDry ||= !fits;
        return fits;
      });
    if (!best) break;
    const units = waterFor(t, 'fountain', best.well.x, best.well.y);
    ids.push(best.well.id);
    left -= units;
    water += units;
    let floors = 0;
    const served = best.homes.filter((home) => {
      floors += home.floors;
      return floors <= maxFloors!;
    });
    waiting = waiting.filter((home) => !served.includes(home));
  }
  const coins = ids.length * (cost - BUILDINGS.well.cost);
  const short = Math.ceil(coins - (t.state.money - t.creditLimit));
  const problem = !all
    ? DISTRICT.allDrink
    : !ids.length
      ? isDry
        ? DISTRICT.noWater
        : DISTRICT.noWell
      : short > 0
        ? BLOCK.short(short)
        : '';
  return {
    district,
    ids: ids.sort((a, b) => a - b),
    homes: all - waiting.length,
    all,
    coins,
    water,
    problem,
  };
}
export type FountainPlan = NonNullable<ReturnType<typeof proposeFountains>>;

export function buildFountains(t: Town, plan: FountainPlan) {
  const now = proposeFountains(t, plan.district);
  if (!now || now.problem || now.coins !== plan.coins || now.ids.join() !== plan.ids.join()) return false;
  const { ids, coins } = now;
  t.act(() => {
    // A fountain is a new building in the place of the well. So the council sees it, and Undo gives the well back.
    t.state.blds = t.state.blds.map((b) =>
      ids.includes(b.id) ? { ...b, id: t.state.next++, kind: 'fountain' as const } : b,
    );
    t.state.money -= coins;
  });
  t.rebuild();
  // Nobody stands before a dry jar until the next round of errands.
  shareErrands(t);
  return true;
}

/** Beds at homes that lack only Pleasant surroundings for Comfortable. Who sells a bed says that it helps, so a home for
 * which one bed is not enough gets none. */
export function proposeBeds(t: Town, district: District) {
  if (!districtsOf(t).includes(district)) return null;
  const ground = new Set(district.tiles);
  const roads = new Set<number>();
  const homes = homesIn(t, district).filter((home) => {
    const missing = missingNeeds(t, home, BEST_QUALITY);
    return missing.length === 1 && missing[0] === 'pleasant';
  });
  const pieces: PieceSite[] = [];
  const pleased = new Set<number>();
  for (const home of homes) {
    // The bed of a neighbour may be enough.
    if (pleased.has(home.id)) continue;
    const tiles = new Set(tilesOf(t, home).flatMap((i) => neighbours(t, i)));
    for (const tile of tiles) {
      const site: PieceSite = { kind: 'herbs', tile };
      if (!ground.has(tile) || sitesFor(t, [site], roads)) continue;
      const { changes, untended } = previewBeauty(t, { pieces: [...pieces, site], roads: [] });
      const now = changes.filter(({ from }) => from === 'Plain').map(({ id }) => id);
      if (untended || !now.includes(home.id)) continue;
      ground.delete(tile);
      pieces.push(site);
      for (const id of now) pleased.add(id);
      break;
    }
  }
  const preview = pieces.length ? previewBeauty(t, { pieces, roads: [] }) : undefined;
  const pleasant = homes.filter(({ id }) => pleased.has(id)).length;
  return {
    district,
    pieces,
    coins: preview?.cost.coins ?? 0,
    homes: pleasant,
    all: homes.length,
    problem: !homes.length ? DISTRICT.noBed : (preview?.problem ?? DISTRICT.noRoom),
  };
}
export type BedPlan = NonNullable<ReturnType<typeof proposeBeds>>;

export function buildBeds(t: Town, plan: BedPlan) {
  const now = proposeBeds(t, plan.district);
  if (!now || now.problem || JSON.stringify(now.pieces) !== JSON.stringify(plan.pieces)) return false;
  return !!buildDesign(t, { pieces: now.pieces, roads: [] });
}

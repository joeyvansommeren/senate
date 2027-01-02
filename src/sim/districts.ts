import { isDistrictName, nameKey, QUARTERS } from '../data/districts';
import { BEST_QUALITY, PEOPLE_PER_FLOOR } from '../data/homes';
import { DISTRICT } from '../data/text/blocks';
import { beautyOf, beautyWord } from './beauty';
import { stillHungry } from './doorShop';
import { hasRoof, heatStep } from './fire';
import { neighbours, tileAt, tilesOf } from './ground';
import { missingNeeds, needsOf } from './homes';
import { FOODS } from './meals';
import { homesOn } from './rounds';
import { inTents, ruinsOf } from './ruins';
import type { Town } from './town';
import type { Bld, District, Need } from './types';

export const districtsOf = (t: Town) => (t.rules.blocks ? (t.state.freePlay?.districts ?? []) : []);
export const namedTiles = (t: Town) => new Set(districtsOf(t).flatMap((d) => d.tiles));
export function nextName(t: Town) {
  // A custom name retires the suggestion, too. Replay the choices in order, even after a load.
  const used = new Set<string>();
  const next = () => QUARTERS.find((name) => !used.has(nameKey(name))) ?? '';
  for (const district of districtsOf(t)) {
    used.add(nameKey(next()));
    used.add(nameKey(district.name));
  }
  return next();
}

/** Why this district cannot have this name. Empty if it can. */
function nameProblem(t: Town, name: string, own?: District) {
  if (!isDistrictName(name)) return DISTRICT.name;
  return districtsOf(t).some((d) => d !== own && nameKey(d.name) === nameKey(name)) ? DISTRICT.used : '';
}
const cleanName = (name: string) => name.trim().normalize();
/** Puts this list in the book, as one thing that the player can take back. */
function change(t: Town, districts: District[]) {
  const free = t.state.freePlay!;
  const before = free.districts;
  if (districts.length) free.districts = districts;
  else delete free.districts;
  t.revision++;
  t.remember(() => {
    if (before) free.districts = before;
    else delete free.districts;
    t.revision++;
  });
}
/** A new district, or other ground and another name for one that is there ("old"). Gives the reason if that is not
 * possible. */
export function nameDistrict(t: Town, name: string, tiles: Iterable<number>, old?: District) {
  if (!t.rules.blocks || !t.state.freePlay) return DISTRICT.off;
  const clean = cleanName(name);
  const problem = nameProblem(t, clean, old);
  if (problem) return problem;
  const all = districtsOf(t);
  const taken = new Set(all.flatMap((d) => (d === old ? [] : d.tiles)));
  const ground = [...new Set(tiles)].sort((a, b) => a - b);
  if (
    !ground.length ||
    ground.some((i) => !Number.isInteger(i) || i < 0 || i >= t.map.size ** 2 || taken.has(i))
  )
    return DISTRICT.ground;
  const now = { name: clean, tiles: ground };
  change(t, old ? all.map((d) => (d === old ? now : d)) : [...all, now]);
  return '';
}
/** Only the name goes: nothing on the ground changes. */
export function removeDistrict(t: Town, district: District) {
  if (districtsOf(t).includes(district))
    change(
      t,
      districtsOf(t).filter((d) => d !== district),
    );
}
/** The district in which this tile lies. */
export const districtAt = (t: Town, tile: number) => districtsOf(t).find((d) => d.tiles.includes(tile));

/** Even a new building across a boundary belongs to one district, by its first tile. */
export function buildingsIn(t: Town, district: District) {
  const tiles = new Set(district.tiles);
  return t.state.blds.filter((b) => tiles.has(tileAt(t, b.x, b.y)));
}

/** Households using the same water or a walk of the same shop. A large temple must not join the entire town. */
export function suggestDistrict(t: Town) {
  if (!t.rules.blocks || !t.state.freePlay) return [];
  const taken = namedTiles(t);
  const free = (b: Bld) => tilesOf(t, b).every((i) => !taken.has(i));
  const groups = new Map<number, Set<Bld>>();
  function share(id: number, home: Bld) {
    const group = groups.get(id) ?? new Set();
    group.add(home);
    groups.set(id, group);
  }
  for (const home of t.state.blds)
    if (home.kind === 'plot' && home.at.water && free(home)) share(home.at.water, home);
  const walks = new Map(t.state.beats.filter((b) => !b.broken).map((b) => [b.id, b.tiles]));
  for (const shop of t.state.blds)
    if (shop.kind === 'food' || shop.kind === 'goods') {
      for (const beat of shop.beats)
        for (const id of homesOn(t, walks.get(beat) ?? [])) {
          const home = t.bld(id)!;
          if (free(home)) share(shop.id, home);
        }
    }
  // A shrine or baths can serve several streets. Prefer the smaller group if it exists.
  if (![...groups.values()].some((homes) => homes.size > 1)) {
    for (const home of t.state.blds) {
      if (home.kind !== 'plot' || !free(home)) continue;
      for (const id of [home.at.shrine, home.at.baths]) if (id) share(id, home);
    }
  }
  const best = [...groups.values()].sort((a, b) => b.size - a.size)[0];
  if (!best || best.size < 2) return [];
  const ground = new Set<number>();
  const include = (b: Bld) => {
    for (const tile of tilesOf(t, b)) {
      ground.add(tile);
      for (const near of neighbours(t, tile)) if (!t.buildingAt[near] && !taken.has(near)) ground.add(near);
    }
  };
  for (const home of best) include(home);
  // Keep the shared services in the quarter, too, without claiming a neighbour's ground.
  for (const [id, homes] of groups) {
    const place = t.bld(id);
    if (place && free(place) && [...homes].some((home) => best.has(home))) include(place);
  }
  return closeGaps(t, ground, taken);
}
/** What lies between them belongs to them too: a well, a shrine, a corner of the street. A quarter with holes is no quarter. */
function closeGaps(t: Town, ground: Set<number>, taken: Set<number>) {
  for (let round = 0; round < 3; round++) {
    const beside = new Set(
      [...ground].flatMap((tile) => neighbours(t, tile)).filter((tile) => !ground.has(tile)),
    );
    const seen = new Set<number>();
    for (const tile of beside) {
      if (seen.has(tile)) continue;
      const b = t.bld(t.buildingAt[tile]);
      const own = b ? tilesOf(t, b) : [tile];
      for (const one of own) seen.add(one);
      if (own.some((one) => taken.has(one))) continue;
      const around = own.flatMap((one) => neighbours(t, one)).filter((one) => !own.includes(one));
      // Three of four sides, so that it does not grow out into the fields.
      if (around.filter((one) => ground.has(one)).length < around.length * 0.6) continue;
      for (const one of own) ground.add(one);
    }
  }
  return [...ground];
}

export function districtReport(t: Town, district: District) {
  const buildings = buildingsIn(t, district);
  const plots = buildings.filter((b) => b.kind === 'plot' && b.live);
  const homes = plots.filter((b) => !b.site);
  const ruins = ruinsOf(t).filter((r) => r.floors && district.tiles.includes(tileAt(t, r.x, r.y)));
  const rebuilding = plots.filter((b) => b.site);
  const tents =
    ruins.reduce((n, r) => n + inTents(r), 0) +
    rebuilding.reduce((n, b) => n + b.floors * PEOPLE_PER_FLOOR, 0);
  const first = ruins[0] ?? rebuilding[0];
  const quality = needsOf(t).map(() => 0);
  // Nobody has to become Handsome, so its wishes are not missing.
  const needsNow = (home: Bld) => missingNeeds(t, home, Math.min(home.q + 1, BEST_QUALITY));
  const missing = new Map<Need, number>();
  let floors = 0,
    food = 0,
    points = 0;
  for (const home of homes) {
    floors += home.floors;
    quality[home.q]++;
    // Only food behind these doors. The town's stores may have to feed several districts.
    food += home.pantry
      ? FOODS.reduce((sum, g) => sum + (home.pantry?.[g] ?? 0), 0)
      : home.got.food * home.floors;
    points += beautyOf(t, home);
    const [need] = needsNow(home);
    if (need) missing.set(need, (missing.get(need) ?? 0) + 1);
  }
  const most = [...missing].sort((a, b) => b[1] - a[1])[0];
  const hungry = homes.filter(stillHungry);
  // The door to go to first: the hungriest one, else the poorest of those that miss what most of them miss.
  const [worst] = hungry.length
    ? hungry.sort((a, b) => b.hungry - a.hungry || a.q - b.q)
    : homes.filter((home) => most && needsNow(home)[0] === most[0]).sort((a, b) => a.q - b.q);
  const warm = buildings.filter((b) => hasRoof(b) && heatStep(b.heat) > 0).length;
  return {
    people: floors * PEOPLE_PER_FLOOR + tents,
    tents,
    fire: first && tileAt(t, first.x, first.y),
    quality,
    food: floors ? Math.floor(food / floors) : null,
    most,
    hungry: hungry.length,
    worst: worst?.id,
    warm,
    beauty: homes.length ? beautyWord(points / homes.length) : null,
  };
}

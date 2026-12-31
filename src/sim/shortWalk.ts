// A jar can be filled at any running fountain. A family's usual errand can still lead elsewhere.
import { SHORT_WALK } from '../data/episodes/four';
import { WALK_GUIDE } from '../data/text/shortWalk';
import { publicWater } from './beautyCare';
import { doorsOf, dryPlaces, stepsAround, tileAt } from './ground';
import { homesOn } from './rounds';
import { settledHome } from './story/facts';
import { ONE_PIPE } from './streetWater';
import type { Town } from './town';
import type { Bld, ScenarioBook } from './types';
import { stagesOf, waterSupply } from './works';

export function shortWalks(t: Town, includeSites = false) {
  const dry = dryPlaces(t);
  const fountains = t
    .listOf('fountain', ['fountain'])
    .filter((b) => (includeSites || !b.site) && !b.paused && !dry.has(b.id));
  const close = stepsAround(
    t,
    fountains.flatMap((b) => doorsOf(t, b)),
    SHORT_WALK,
  );
  return (home: Bld) => {
    if (!doorsOf(t, home).some((door) => close.has(door))) return 'far';
    return settledHome(home) ? 'counted' : 'near';
  };
}

/** Leave out doors already covered by a fountain, including one still being built. */
export function newShortWalks(t: Town, near: Map<number, number>) {
  const walk = shortWalks(t, true);
  const tiles = [...near].filter(([, steps]) => steps <= SHORT_WALK).map(([tile]) => tile);
  const homes = homesOn(t, tiles);
  for (const id of homes) {
    const home = t.bld(id)!;
    if (!settledHome(home) || walk(home) !== 'far') homes.delete(id);
  }
  return homes;
}

/** A new roof can take a home out of the count without making its walk any longer. */
export function walkAdvice(t: Town, homes: Bld[], target: number, book: ScenarioBook) {
  if (t.listOf('fountain', ['fountain']).some((b) => b.site)) return WALK_GUIDE.building;
  const walk = shortWalks(t);
  const far = homes.filter((home) => walk(home) === 'far');
  if (homes.length - far.length >= target) return WALK_GUIDE.settling;
  const supply = waterSupply(t);
  if (publicWater(t) + ONE_PIPE <= supply) return;
  const { told } = book;
  if (told.first === undefined) return WALK_GUIDE.first;
  if (told.offer === undefined) return WALK_GUIDE.may;
  if (supply === ONE_PIPE) return WALK_GUIDE.september;
  if (told.cups === undefined) {
    if (far.length && (told.chalk !== undefined || told.list !== undefined))
      return { ...WALK_GUIDE.survey, place: tileAt(t, far[0].x, far[0].y) };
    return WALK_GUIDE.cups;
  }
  if (supply === 2 * ONE_PIPE) return WALK_GUIDE.january;
  const conduit = t.state.blds.find((b) => b.kind === 'conduit');
  const canDig = !!conduit?.work && !conduit.work.running && conduit.work.done < stagesOf(t, conduit).length;
  return WALK_GUIDE.full(canDig);
}

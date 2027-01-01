// The brewhouse: when he works, what he waits for, and the water that he needs.

import { BREW, BREW_YEAR, BREWER, brewCosts } from '../data/beer';
import { BUILDINGS } from '../data/buildings';
import { FOUNTAINS } from '../data/fountains';
import { TERRAIN } from '../data/terrain';
import { WAITING } from '../data/text';
import { BREW_WORDS } from '../data/text/beer';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { drinks } from './fountains';
import { priceGift } from './gods';
import { add, countMade, countUsed, noGoods, noRoom, stockOf, type Wait } from './goods';
import { doorsOf, dryPlaces, inside, stepsAround, tileAt } from './ground';
import { countPeople } from './homes';
import { upkeepRate } from './money';
import { has, spaceIn } from './stores';
import type { Town } from './town';
import { mostLoads, priceOf } from './trade';
import type { Bld, FreePlay, Good } from './types';

/** The town said yes to him, now or on his second visit. */
export const hasBrewer = (book: Pick<FreePlay, 'news'> | null | undefined) =>
  book?.news?.events.brewer?.taken !== undefined ||
  book?.news?.events['brewerAgain-clavenna']?.taken !== undefined;

/** The granary at which he stops: the one with most barley, in a town that is large enough and can pay for
 * his house. */
export function granaryForBrewer(t: Town): Bld | undefined {
  if (!t.rules.barley || t.state.money < BREWER.coins || countPeople(t) < BREWER.people) return undefined;
  const [best] = t
    .listOf('granary', ['granary'])
    .filter((b) => !b.site && doorsOf(t, b).length)
    .sort((a, b) => has(b, 'barley') - has(a, 'barley') || a.id - b.id);
  return best && has(best, 'barley') >= BREWER.barley ? best : undefined;
}

/** His house stands, or there is beer: on a shelf, on a cart or in a home. Then nobody can take back the yes. */
export const hasBrewed = ({ state: { blds, walkers, freePlay } }: Town) =>
  [...blds, ...(freePlay?.ruins ?? [])].some(({ kind }) => kind === 'brewhouse') ||
  blds.some((b) => !!b.beer || b.stock.beer !== undefined) ||
  walkers.some(
    (w) => w.carry === 'beer' || w.trip?.stops.some(({ good }) => good === 'beer') || !!w.trip?.load.beer,
  );

const FRESH: number[] = [TERRAIN.water, TERRAIN.fish, TERRAIN.ford];
export const isBrewing = (t: Town) => BREW.months.includes(today(t).month);
/** Is there water near enough for his kettle: a well or a fountain down the street, or the lake? */
export function hasBrewWater(t: Town, x: number, y: number, doors: number[]): boolean {
  const { size } = BUILDINGS.brewhouse;
  for (let b = y - BREW.shore; b < y + size + BREW.shore; b++)
    for (let a = x - BREW.shore; a < x + size + BREW.shore; a++)
      if (inside(t, a, b) && FRESH.includes(t.map.terrain[tileAt(t, a, b)])) return true;
  const near = stepsAround(t, doors, BREW.water);
  return t
    .listOf('wells and fountains', ['well', ...FOUNTAINS])
    .some(
      (b) =>
        !b.site &&
        drinks(b) &&
        (!t.state.freePlay?.visits || (!b.paused && !dryPlaces(t).has(b.id))) &&
        doorsOf(t, b).some((door) => near.has(door)),
    );
}
const waterOf = (t: Town, b: Bld) => hasBrewWater(t, b.x, b.y, doorsOf(t, b));
const NEEDS = Object.entries(BREW.needs) as [Good, number][];

/** Why no new kettle goes on the fire. Undefined if one can. */
export function brewWait(t: Town, b: Bld): Wait | undefined {
  if (b.fire) return undefined;
  if (!isBrewing(t)) return { why: 'rest', text: BREW_WORDS.rest };
  if (!waterOf(t, b)) return { why: 'land', text: BREW_WORDS.water };
  if (spaceIn(t, b, 'beer') < BREW.gives) return { why: 'room', text: noRoom(t, 'beer') };
  if (stockOf(t, 'beer') >= BREW.most) return { why: 'enough', text: WAITING.beer };
  const lacking = NEEDS.find(([good, units]) => has(b, good) < units);
  return lacking && { why: 'goods', text: noGoods(t, lacking[0]) };
}
/** Each tick with its people there. */
export function stepBrew(t: Town, b: Bld) {
  if (b.fire) {
    // The last kettle of the winter is still finished.
    if (--b.fire.ticksLeft > 0) return;
    delete b.fire;
    add(b, 'beer', BREW.gives);
    countMade(t, 'beer', BREW.gives);
    return;
  }
  // The question about water is slow, and one kettle more or less an hour later is no matter.
  if ((t.state.tick + b.id) % 20 || brewWait(t, b)) return;
  for (const [good, units] of NEEDS) {
    add(b, good, -units);
    countUsed(t, good, units);
  }
  b.fire = { ticksLeft: BREW.takes * MONTH };
}

/** What a brewhouse takes, costs and gives in a full year, in loads and coins. */
export function brewYear(t: Town) {
  const { barley, beer } = BREW_YEAR;
  const sold = Math.min(beer, mostLoads(t, BREWER.buyer, 'beer', 'sell'));
  const costs = brewCosts(upkeepRate(t));
  // The usual price, because it is a whole year. Only Mercury stays all year.
  const price = priceOf(t, 'beer', 'sell') * priceGift(t, 'sell');
  return { barley, beer, costs, sold, earns: Math.round(sold * price) };
}

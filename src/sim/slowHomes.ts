// A town has room for more people, and they do not come. The panel of one home knows why. This asks all of them, so that the guide can
// say how many wait, for what, and what helps.
import { FOOD_OFFERS } from '../data/freePlay';
import { MAX_FLOORS } from '../data/homes';
import { SLOW_HOMES } from '../data/text/homes';
import { fullPlace } from './errands';
import { fedByLand, offersOf, roomToSow } from './freePlay';
import { tileAt } from './ground';
import { countFloors, homesWithoutFood, missingNeeds } from './homes';
import { isCutOff, type Look, moreWater, streetTo } from './story/advice';
import { savesOnRooms } from './taxes';
import type { Town } from './town';
import type { GuideStep } from './types';

export type SlowLook = Look & Pick<GuideStep, 'offers'>;
/** What to do first. Without a tool it only takes time, and it says so. */
export function whyFewPeople(t: Town): SlowLook {
  const plots = t.listOf('plot', ['plot']).filter(({ site }) => !site);
  const cutOff = plots.find((b) => isCutOff(t, b));
  if (cutOff) return streetTo(t, cutOff);
  const empty = plots.filter(({ live }) => !live);
  if (empty.some(({ at }) => at.water === undefined)) return moreWater(t);
  const homes = plots.filter(({ live }) => live);
  /** A home with one floor that has not even water and food goes first. */
  const poor = homes.filter(({ q }) => !q);
  for (const need of ['water', 'food'] as const) {
    const without = poor.filter((home) => missingNeeds(t, home, 1).includes(need));
    if (!without.length) continue;
    if (need === 'water') return moreWater(t);
    const [{ x, y }] = without;
    return { task: SLOW_HOMES.round(without.length), tool: 'food', place: tileAt(t, x, y) };
  }
  const hungry = homesWithoutFood(t);
  if (hungry) return moreFood(t, hungry);
  const low = homes.filter((home) => home.floors < MAX_FLOORS[home.q]);
  const full = low.filter((home) => fullPlace(t, home)?.kind === 'well');
  if (full.length)
    return { task: SLOW_HOMES.water(full.length), tool: 'well', place: tileAt(t, full[0].x, full[0].y) };
  if (low.some((home) => savesOnRooms(t, home))) return { task: SLOW_HOMES.tax, tool: null };
  return { task: empty.length ? SLOW_HOMES.empty(empty.length) : SLOW_HOMES.soon, tool: null };
}
/** They would build one more floor today if the food lasted. First the land that is there, then more of it. */
function moreFood(t: Town, homes: number): SlowLook {
  const house = roomToSow(t);
  if (house) return { task: SLOW_HOMES.sow(homes), tool: 'field', place: tileAt(t, house.x, house.y) };
  // What is sown and built feeds them all. It only has to be cut first.
  if (fedByLand(t) >= countFloors(t) + homes) return { task: SLOW_HOMES.harvest(homes), tool: null };
  const offers = offersOf(t, FOOD_OFFERS[t.map.key] ?? []);
  return offers.length
    ? { task: SLOW_HOMES.food(homes), tool: null, offers }
    : { task: SLOW_HOMES.buy(homes), tool: null };
}

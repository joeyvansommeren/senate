// Why did a family leave? It had no food for months, and the player wants to know where the food got stuck: in the fields,
// on the way to the shop, or in the street.
import { FOOD_WARNING } from '../data/story';
import { LEFT } from '../data/text';
import { foodMonths } from './goods';
import { doorsOf } from './ground';
import { sellsFood } from './market';
import { FOODS } from './meals';
import { trouble } from './staff';
import { has } from './stores';
import type { Town } from './town';
import type { Bld } from './types';

/** In one or two sentences, for the notice. "home" is the plot that is empty now. */
export function whyLeft(t: Town, home: Bld): string {
  if (foodMonths(t) < FOOD_WARNING.last) return LEFT.noFood;
  const doors = doorsOf(t, home);
  const rounds = t.state.beats.filter(
    (beat) => !beat.broken && doors.some((door) => beat.tiles.includes(door)),
  );
  const shops = t.state.blds.filter(
    (b) => sellsFood(b) && !b.site && rounds.some((beat) => b.beats.includes(beat.id)),
  );
  const { story } = t.state;
  const isLater =
    !!story && !story.allTools && !story.tools.includes('food') && !t.state.blds.some(sellsFood);
  if (!shops.length) return isLater ? LEFT.noShopYet : LEFT.noHawker;
  const works = shops.filter((shop) => !trouble(t, shop));
  if (!works.length) {
    const why = trouble(t, shops[0]);
    return LEFT.stopped(why[0].toLowerCase() + why.slice(1));
  }
  return works.some((shop) => FOODS.some((good) => has(shop, good) > 0)) ? LEFT.soldOut : LEFT.empty;
}

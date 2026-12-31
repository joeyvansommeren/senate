// Look in the pantry without changing it. The same cook and hawker decide what a visit could change.
import { BEST_QUALITY } from '../data/homes';
import { homesOf, livesFinely, takesBread } from './hawkers';
import { onSale, sellsFood } from './market';
import {
  ateGreens,
  eat,
  eatsThreeFoods,
  eatsVaried,
  mealsOf,
  OTHER_FOOD,
  portionsShort,
  shopping,
} from './meals';
import { trouble } from './staff';
import type { Town } from './town';
import type { Bld } from './types';

/** The next meal, and the portions that a shop on the round has for a full dish. Without such a shop there is nothing to say:
 * the granary may be full of pork, and the cause above the meal already names what the town lacks. */
export function supper(t: Town, home: Bld) {
  const wantsBread = takesBread(t, home);
  const fine = livesFinely(t, home);
  const copy = { ...home, got: { ...home.got }, pantry: home.pantry && { ...home.pantry } };
  const dish = eat(copy, wantsBread, fine) ? copy.meals!.at(-1) : undefined;
  const third = t.rules.handsome && home.q >= BEST_QUALITY && !eatsThreeFoods(home);
  if (!wantsBread || (eatsVaried(home) && !third)) return { dish };

  const shops = t.state.blds.filter((b) => sellsFood(b) && homesOf(t, b).includes(home) && !trouble(t, b));
  const vegetables =
    t.rules.water && (home.pantry?.vegetables || shops.some((shop) => shop.stock.vegetables));
  const choices = OTHER_FOOD.filter(
    (good) =>
      (good !== 'vegetables' || vegetables) &&
      (!third || !(mealsOf(home).includes(good) || (good === 'vegetables' && ateGreens(home)))),
  )
    .map((good) => ({ good, short: portionsShort(home, good) }))
    .sort((a, b) => a.short - b.short);
  if (!choices.length || choices[0].short <= 0) return { dish };
  for (const shop of shops) {
    const visit = new Map(shopping(shop, { ...home }, true, 0, fine));
    const need = choices.find(({ good, short }) => onSale(shop, good) && (visit.get(good) ?? 0) >= short);
    if (need) return { dish, need, shop };
  }
  return { dish };
}

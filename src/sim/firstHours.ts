import { BUILDINGS } from '../data/buildings';
import { LOAD } from '../data/goods';
import { FOOD_WARNING } from '../data/story';
import { FIRST_HOURS } from '../data/text/firstHours';
import { FREE_HUNGER, FREE_POOR } from '../data/text/freePlay';
import { RANK_ACT_SAYS, RANK_ACT_WORDS } from '../data/text/rankActs';
import { buildSites } from './buildSites';
import { served } from './councilWorks';
import { doorsAt, doorsOf, tileAt, tilesBetween, xyOf } from './ground';
import { homesOf, takesBread } from './hawkers';
import { hasNeed } from './homes';
import { sellsFood } from './market';
import { FOODS } from './meals';
import { chestOf } from './money';
import { nearest, placesFor } from './places';
import { nextRank, nextRankDef } from './rank';
import { spotFor } from './spots';
import { availableAt, has, isOpenStore } from './stores';
import { beforeShop, freeHands, isCutOff } from './story/advice';
import type { Scene } from './story/facts';
import { tradeRows, underOrder } from './trade';
import type { GuideStep } from './types';

/** At a distant door the seller can walk farther than the cart can go.
 * Offer one site that joins both journeys, even if a nearer shop already stands empty. */
export function foodWithinReach({ t, homes, money, food }: Scene): GuideStep | undefined {
  // Only steer the opening. Later the town is already choosing shops for a varied table.
  const next = nextRankDef(t)?.id;
  if ((next !== 'vicus' && next !== 'forum') || food <= FOOD_WARNING.last) return;
  const { cost, jobs, fetch, size } = BUILDINGS.food;
  if (money < cost || freeHands(t) < jobs) return;
  const hungry = homes.filter((home) => home.hungry > 0 && !isCutOff(t, home));
  if (!hungry.length) return;
  const stores = placesFor(t, 'grain');
  const stocked = stores.filter(
    (b) => isOpenStore(b) && !isCutOff(t, b) && FOODS.some((good) => availableAt(t, b, good) > 0),
  );
  if (!stocked.length) return;
  // An empty granary can fill again. Only a road that is too long calls for a different site.
  const reaches = (doors: number[], sources = stores) =>
    sources.some((store) => tilesBetween(t, doors, doorsOf(t, store), true) <= fetch!);
  const far = hungry.filter((home) => !reaches(doorsOf(t, home)));
  if (!far.length) return;
  const shops = t.state.blds.filter(sellsFood);
  const missed = far.filter(
    (home) =>
      !shops.some(
        (shop) =>
          homesOf(t, shop).includes(home) && (shop.site || shop.kind !== 'food' || reaches(doorsOf(t, shop))),
      ),
  );
  if (!missed.length) return;
  const worst = missed.sort((a, b) => b.hungry - a.hungry)[0];
  // The usual list of causes has the word first.
  if (beforeShop({ t, homes, money, food } as Scene, worst)) return;
  const distance = (tile: number) => {
    const [x, y] = xyOf(t, tile);
    return Math.hypot(worst.x - x, worst.y - y);
  };
  const sites = [...buildSites(t, 'food')].sort((a, b) => distance(a) - distance(b));
  for (const place of sites) {
    if (!reaches(doorsAt(t, ...xyOf(t, place), size), stocked)) continue;
    if (!served(t, 'food', place, [worst]).length) continue;
    return {
      id: 'hunger',
      say: FREE_HUNGER.say,
      task: FIRST_HOURS.shop,
      done: false,
      offers: [{ tool: 'food', place }],
    };
  }
}

/** One granary has bread. A second has grain but its sellers cannot fetch bread from the first.
 * Only speak when the normal advice has run out and a better table is still needed. */
export function localBakery({ t, money }: Scene): GuideStep | undefined {
  const { cost, jobs, size } = BUILDINGS.bakery;
  if (nextRankDef(t)?.deed !== 'table' || money < chestOf(t) + cost || freeHands(t) < jobs) return;
  const granaries = placesFor(t, 'bread').filter(isOpenStore);
  if (granaries.length < 2) return;
  const bakers = t.state.blds.filter((b) => b.kind === 'bakery');
  if (!bakers.length || bakers.some((b) => b.site || b.paused || !b.staffed)) return;
  const destinations = new Set(bakers.map((b) => nearest(t, doorsOf(t, b), granaries)?.place));
  const supplied = granaries.filter((g) => destinations.has(g));
  const others = granaries.filter(
    (g) => !supplied.includes(g) && !has(g, 'bread') && availableAt(t, g, 'grain'),
  );
  if (!others.length || !supplied.length) return;
  if (!nextRank(t)?.steps.some((step) => step.what === 'table' && !step.isDone)) return;
  for (const shop of t.state.blds) {
    if (shop.kind !== 'food' || !isOpenStore(shop) || has(shop, 'bread')) continue;
    const doors = doorsOf(t, shop);
    if (nearest(t, doors, supplied, BUILDINGS.food.fetch)) continue;
    const store = nearest(t, doors, others, BUILDINGS.food.fetch)?.place;
    if (!store || !homesOf(t, shop).some((home) => takesBread(t, home) && !hasNeed(t, home, 'bread')))
      continue;
    const spot = spotFor(t, 'bakery', tileAt(t, store.x, store.y));
    if (!spot || spot.street) continue;
    const site = doorsAt(t, ...xyOf(t, spot.tile), size);
    if (nearest(t, site, granaries)?.place !== store) continue;
    return {
      id: 'rank-bread',
      say: RANK_ACT_SAYS.praefectura,
      task: RANK_ACT_WORDS.tasks.bread,
      tool: 'bakery',
      place: spot.tile,
      done: false,
    };
  }
}

/** Before the first bakery, grain is only one of the foods on the shelves. Once the harvest
 * is in, trim an order only if it would still cost the town coins. Count carts already on the way. */
export function saveForBread({ t, food, money }: Scene): GuideStep | undefined {
  if (money >= 0 || food <= FOOD_WARNING.first || t.state.blds.some((b) => b.kind === 'bakery')) return;
  const grain = tradeRows(t).find(
    (row) =>
      row.good === 'grain' &&
      row.order.kind === 'buy' &&
      row.order.loads > 1 &&
      row.stock >= LOAD &&
      underOrder(t, row.partner, 'grain') > 0,
  );
  if (!grain) return;
  return {
    id: 'debt',
    say: FREE_POOR.say,
    task: RANK_ACT_WORDS.less('grain', 1),
    good: 'grain',
    done: false,
  };
}

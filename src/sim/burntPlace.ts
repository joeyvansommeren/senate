// A fire took a workplace that the town cannot do without. The ruin keeps its ground and its streets, and costs half the
// price, so the guide asks for that before anything else.
import { BUILDINGS } from '../data/buildings';
import { CREDIT } from '../data/rules';
import { BURNT_PLACE, TENTS_WORDS } from '../data/text/fire';
import { doorsAt, doorsOf, tileAt, tilesBetween } from './ground';
import { homesOf } from './hawkers';
import { inTents, rebuildPrice, rebuildProblem, ruinsOf } from './ruins';
import { spotFor } from './spots';
import { kindsOf } from './story/facts';
import type { Town } from './town';
import type { GuideStep, Kind, Ruin } from './types';

/** Bread goes from the oven to a shop only through a granary, and the cart of a shop goes only so far. So a second granary
 * at the other end of the town does not help. One that is being built counts. */
function shopNeeds(t: Town, ruin: Ruin) {
  const { size, fetch } = { size: BUILDINGS[ruin.kind].size, fetch: BUILDINGS.food.fetch! };
  const standing = kindsOf(t, ruin.kind).map((b) => doorsOf(t, b));
  const there = doorsAt(t, ruin.x, ruin.y, size);
  return kindsOf(t, 'food').some((shop) => {
    const doors = doorsOf(t, shop);
    const reaches = (place: number[]) => tilesBetween(t, doors, place, true) <= fetch;
    return homesOf(t, shop).length > 0 && reaches(there) && !standing.some(reaches);
  });
}

const isNeeded: Partial<Record<Kind, (t: Town, ruin: Ruin) => boolean>> = {
  granary: shopNeeds,
  store: (t) => !kindsOf(t, 'store').length,
  bakery: (t) => !kindsOf(t, 'bakery').length,
};

/** The ruin that stops the town, and what it costs to build again. Small debts are no reason to wait: without bread the
 * homes pay less each month. */
export function burntPlace(t: Town): GuideStep | undefined {
  for (const kind of ['granary', 'store', 'bakery'] as const) {
    const ruin = ruinsOf(t).find((r) => r.kind === kind && isNeeded[kind]!(t, r));
    if (!ruin || rebuildProblem(t, ruin)) continue;
    const { coins } = rebuildPrice(ruin);
    if (t.state.money - coins < CREDIT / 2) continue;
    return {
      id: 'build-again',
      say: BURNT_PLACE.say[kind],
      task: BURNT_PLACE.task(kind, coins),
      place: tileAt(t, ruin.x, ruin.y),
      done: false,
    };
  }
}

/** So many months the notice of the fire has the word alone, and longer than so many nobody sleeps in a tent without his word. */
const TENTS = { from: 1, most: 12 };
/** Families who wait for their roof. "isLate": only those who have waited for a year, and they go before everything else. */
export function tentsFirst(t: Town, isLate = false): GuideStep | undefined {
  const homes = ruinsOf(t)
    .filter((r) => r.floors && t.month() - r.month >= (isLate ? TENTS.most : TENTS.from))
    .sort((a, b) => a.month - b.month || a.id - b.id);
  const coinsNow = Math.max(0, t.state.money);
  const ready = homes.find((r) => !rebuildProblem(t, r) && rebuildPrice(r).coins <= coinsNow);
  const ruin = ready ?? (isLate ? homes[0] : undefined);
  // Below zero the debt has the word: a roof on credit helps nobody.
  if (!ruin || (!ready && t.state.money < 0)) return undefined;
  const { coins, wood } = rebuildPrice(ruin);
  const people = homes.reduce((sum, one) => sum + inTents(one), 0);
  const say = TENTS_WORDS.say(people);
  if (!ready && coins <= coinsNow) {
    // Only wood is lacking. Where somebody cuts it, it comes by itself.
    const foresters = kindsOf(t, 'forester');
    const resting = foresters.find((b) => b.paused);
    if (foresters.some((b) => !b.paused)) return undefined;
    const task = TENTS_WORDS.wood(wood, !!resting);
    if (resting) return { id: 'tents', say, task, place: tileAt(t, resting.x, resting.y), done: false };
    const spot = spotFor(t, 'forester', t.map.places.wood ?? t.map.gate);
    if (!spot || spot.street || t.state.money < BUILDINGS.forester.cost) return undefined;
    return { id: 'tents', say, task, tool: 'forester', place: spot.tile, done: false };
  }
  return {
    id: ready ? 'build-again' : 'tents',
    say,
    task: ready ? TENTS_WORDS.again(coins) : TENTS_WORDS.coins(coins),
    place: tileAt(t, ruin.x, ruin.y),
    done: false,
  };
}

// A fire took a workplace that the town cannot do without. The ruin keeps its ground and its streets, and costs half the
// price, so the guide asks for that before anything else.
import { BUILDINGS } from '../data/buildings';
import { CREDIT } from '../data/rules';
import { BURNT_PLACE } from '../data/text/fire';
import { doorsAt, doorsOf, tileAt, tilesBetween } from './ground';
import { homesOf } from './hawkers';
import { rebuildPrice, rebuildProblem, ruinsOf } from './ruins';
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

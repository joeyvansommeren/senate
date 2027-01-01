// The towns of players, from each released version since 1.0: every map, every level, scenarios, and in every second free town one of each
// building that the version had. They open today, live a year as they did then, and can be saved again. Whoever changes a table or adds a
// good sees here whether those towns survive it. A new version joins them with tools/pack-towns.ts.
import { expect, test } from 'bun:test';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import { MONTH } from '../src/data/year';
import { countPeople } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
import type { State } from '../src/sim/types';
import { monthsOf, packedTowns } from './released-towns';

/** A repair may move a few people and coins. More than this is a change that a player of a running town would notice. */
const MAY_DIFFER = {
  people: 20,
  money: 60,
}; /** One town whose player ordered fish beside grain that fills each cart. It comes now on the second cart, and people stay who left in the
 * autumn before for want of a second food: 970 in place of 940. */
const STAY_FOR_FISH = { town: 'Economy, 31 December: faesulae, pottery, roman, month 59', people: 30 };

for (const { from, name, save, people, money } of await packedTowns())
  test(`${from}: ${name}`, () => {
    const { town } = loadTown(JSON.stringify(save));
    if (!town) throw new Error('This town does not open any more.');
    // A story, a war or an aim that cannot be read is left out, and the town lives on without it. Nobody would see that in its coins.
    const books = ({ freePlay }: State) =>
      (['scenario', 'saga', 'war', 'aim'] as const).filter((book) => freePlay?.[book]);
    expect(books(town.state)).toEqual(books(save.state));
    const months = monthsOf(town.state);
    let second = 0;
    const seen = new Set(town.state.walkers.map(({ trip }) => trip));
    for (let i = 0; i < months * MONTH; i++) {
      town.step();
      // The second cart sets out in the same moment as the first one, and after it.
      const now = town.state.walkers.flatMap(({ trip }) => (trip && !seen.has(trip) ? [trip] : []));
      for (const [n, trip] of now.entries()) {
        seen.add(trip);
        if (now.findIndex(({ partner }) => partner === trip.partner) === n) continue;
        for (const { good, units, price = GOOD_DEFS[good].costs! } of trip.stops)
          second += (units * price) / LOAD;
      }
    }
    const more = { people: countPeople(town) - people, money: town.state.money - money };
    // What the second carts bring is paid, and nothing else may cost more than before.
    expect(more.money).toBeGreaterThanOrEqual(-MAY_DIFFER.money - second);
    expect(more.money).toBeLessThanOrEqual(MAY_DIFFER.money);
    const isFishTown = `${from}: ${name}`.startsWith(STAY_FOR_FISH.town);
    if (isFishTown) expect(second).toBeGreaterThan(0);
    expect(more.people).toBeGreaterThanOrEqual(-MAY_DIFFER.people);
    expect(more.people).toBeLessThanOrEqual(isFishTown ? STAY_FOR_FISH.people : MAY_DIFFER.people);
    expect(loadTown(saveTown(town)).town).not.toBeNull();
  }, 30000);

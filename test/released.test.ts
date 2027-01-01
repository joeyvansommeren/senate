// The towns of players, from each released version since 1.0: every map, every level, scenarios, and in every second free town one of each
// building that the version had. They open today, live a year as they did then, and can be saved again. Whoever changes a table or adds a
// good sees here whether those towns survive it. A new version joins them with tools/pack-towns.ts.
import { expect, test } from 'bun:test';
import { MONTH } from '../src/data/year';
import { countPeople } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
import { packedTowns } from './released-towns';

/** A repair may move a few people and coins. More than this is a change that a player of a running town would notice. */
const MAY_DIFFER = { people: 20, money: 60 };

for (const { from, name, save, people, money } of await packedTowns())
  test(`${from}: ${name}`, () => {
    const { town } = loadTown(JSON.stringify(save));
    if (!town) throw new Error('This town does not open any more.');
    const months = town.state.freePlay?.scenario ? 6 : 12;
    for (let i = 0; i < months * MONTH; i++) town.step();
    expect(Math.abs(countPeople(town) - people)).toBeLessThanOrEqual(MAY_DIFFER.people);
    expect(Math.abs(town.state.money - money)).toBeLessThanOrEqual(MAY_DIFFER.money);
    expect(loadTown(saveTown(town)).town).not.toBeNull();
  }, 30000);

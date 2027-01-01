// Towns from before the rules of the coast (plan 38), saved with the code of 1 January 2027. What stands, stays: each opens and has the same
// coins at every tick of the next 24 months, and the same goods. They hold a port at the sea on land, ports at rivers with and without a way to
// the sea, one with heavy dues, a coaster of our own on a river, one on the stocks and one under way from a quay, yards at a pool, oysters in
// fresh water, a high bank, and the narrows of Comum.
// The goods of "port-in-the-narrows" are those of branch heart without the coast. Since 38dbf094 a handful of beans no longer stops the bread
// of a Plain street, so from month 11 on there is one unit of bread less. Its coins are the old ones at every tick.

import { expect, test } from 'bun:test';
import { MONTH } from '../src/data/year';
import { stockOf } from '../src/sim/goods';
import { loadTown, saveTown } from '../src/sim/save';
import type { Good, Walker } from '../src/sim/types';
import { wayUnderSail } from '../src/sim/water';
import { hullOf, touches } from './hulls';

interface Old {
  save: unknown;
  goods: Good[];
  /** At the end of each month: coins, buildings, and units of each good. */
  months: number[][];
  /** For each month a hash of the coins after every tick: a payment on another day is another month. */
  ticks: string[];
}
const zip = await Bun.file(new URL('./fixtures/coast-towns.json.gz', import.meta.url)).bytes();
const towns: Record<string, Old> = JSON.parse(new TextDecoder().decode(Bun.gunzipSync(zip)));
const round = (n: number) => Math.round(n * 100) / 100;

for (const [name, { save, goods, months, ticks }] of Object.entries(towns))
  test(`${name}: opens and goes on as before`, () => {
    const t = loadTown(JSON.stringify(save)).town!;
    expect(t).not.toBeNull();
    const now = { months: [] as number[][], ticks: [] as string[] };
    for (const _ of months) {
      const coins = new Bun.CryptoHasher('sha1');
      for (let i = 0; i < MONTH; i++) {
        t.step();
        coins.update(`${Math.round(t.state.money * 100)} `);
      }
      t.news.length = 0;
      now.ticks.push(coins.digest('hex').slice(0, 8));
      now.months.push([
        round(t.state.money),
        t.state.blds.length,
        ...goods.map((good) => round(stockOf(t, good))),
      ]);
    }
    expect(now.months).toEqual(months);
    expect(now.ticks).toEqual(ticks);
    expect(loadTown(saveTown(t)).town).not.toBeNull();
  }, 30000);

test('at an older port at a river one sees barges, and at one by the sea ships, clear of all that stands there', () => {
  const sails = (name: string, partner: 'puteoli' | 'utica') => {
    const t = loadTown(JSON.stringify(towns[name].save)).town!;
    const port = t.listOf('port', ['port'])[0];
    const vessel = partner === 'utica' ? 'grainship' : 'coaster';
    // As traders.ts sends him.
    const way = wayUnderSail(t, port, vessel)!;
    const path = partner === 'utica' && way.length > 8 ? way.slice(4) : way;
    return [path, [...path].reverse()].map((tiles) => {
      const trip = { partner, year: 1, stops: [], load: {} };
      const w = {
        id: 1,
        job: 'barge',
        bld: port.id,
        path: tiles,
        trip,
        i: 0,
        t: 0,
        wait: 0,
      } as unknown as Walker;
      expect(touches(t, w), `${name} ${partner}`).toBeUndefined();
      return hullOf(t, w);
    });
  };
  for (const name of ['port-above-the-ford', 'river-port-with-coaster'])
    for (const partner of ['puteoli', 'utica'] as const)
      expect(sails(name, partner)).toEqual(['barge', 'barge']);
  expect(sails('sea-port', 'puteoli')).toEqual(['coaster', 'coaster']);
  expect(sails('sea-port', 'utica')).toEqual(['grainship', 'grainship']);
});

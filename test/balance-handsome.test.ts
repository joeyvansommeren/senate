// A sensible player and one Handsome street: when it comes, what it costs, what it brings, and what it does to who does not
// want it. The table of all ten towns: bun tools/free.ts --people=600
import { expect, test } from 'bun:test';
import { RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { Town } from '../src/sim/town';
import type { MapDef, State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { type FreeYear, liveFree } from './players/freeYears';
import { Steward, TRADES, type Ways } from './players/steward';
import { during } from './switches';

const live = (map: MapDef, plan: keyof typeof TRADES, ways: Partial<Ways>) => {
  const player = new Steward(map, TRADES[plan], { people: 600, ...ways });
  return { player, years: liveFree(player, 10) };
};
const firstIn = (years: FreeYear[]) => years.find(({ handsomeHomes }) => handsomeHomes > 0)?.year;
const copyOf = (t: Town): State => JSON.parse(JSON.stringify(t.state));

for (const [map, plan] of [
  [VALLEY, 'wheat'],
  [RIVER_MOUTH, 'fish'],
] as const)
  test(`${map.key}, ${plan}: a Handsome street comes in year 6 to 9 and does not flood the chest`, () => {
    const { player, years } = live(map, plan, {});
    const plain = live(map, plan, { wantsHandsome: false }).years;
    expect(firstIn(years)).toBeGreaterThanOrEqual(6);
    expect(firstIn(years)).toBeLessThanOrEqual(9);
    expect(years.at(-1)!.handsomeHomes).toBeGreaterThanOrEqual(3);
    expect(firstIn(plain)).toBeUndefined();
    expect(years.at(-1)!.coins).toBeLessThan(plain.at(-1)!.coins * 1.15);
    expect(player.forHandsome).toBeGreaterThan(50);

    // A saved town goes on in the same way.
    const { t } = player;
    expect(isWhole(copyOf(t), map)).toBe(true);
    const loaded = new Town(map, copyOf(t));
    for (let i = 0; i < 3 * MONTH; i++) {
      t.step();
      loaded.step();
    }
    expect(JSON.stringify(loaded.state) === JSON.stringify(t.state)).toBe(true);
  }, 60000);

test('a town that never builds a Fine place lives as if there was no Handsome house', () => {
  const homesOf = ({ t }: Steward) => JSON.stringify([t.state.money, t.state.blds, t.state.flows]);
  const now = live(RIVER_MOUTH, 'mixed', { wantsHandsome: false }).player;
  const before = during({ handsome: false }, () => live(RIVER_MOUTH, 'mixed', {}).player);
  expect(homesOf(now) === homesOf(before)).toBe(true);
}, 60000);

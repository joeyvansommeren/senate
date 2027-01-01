// The player who only does what the sign says: see tools/obedient.ts. The guide itself is measured there, over 40 years.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { FREE_MAPS } from '../src/data/maps';
import { doorsOf, tilesBetween } from '../src/sim/ground';
import { placesFor } from '../src/sim/places';
import { Town } from '../src/sim/town';
import { obey, sentenceOf } from './players/obedient';

const play = (months: number) => {
  const t = new Town(FREE_MAPS.find(({ key }) => key === 'comum')!, 'freePlay', 'roman');
  return { t, log: obey(t, months) };
};

test('two years of obedience: the first rank, the same each time, and each food shop near a granary', () => {
  const { t, log } = play(24);
  expect(log.ranks.length).toBeGreaterThan(0);
  expect(log.ranks[0]).toBeLessThan(24);
  expect(log.ruined).toBeUndefined();
  expect(log.told.length).toBeGreaterThan(20);
  expect(log.longest.ticks).toBeGreaterThan(0);
  const shops = t.state.blds.filter(({ kind }) => kind === 'food');
  expect(shops.length).toBeGreaterThan(0);
  for (const shop of shops)
    expect(
      placesFor(t, 'grain').some(
        (b) => tilesBetween(t, doorsOf(t, shop), doorsOf(t, b), true) <= BUILDINGS.food.fetch!,
      ),
    ).toBe(true);
  const again = play(24);
  expect(again.t.state.tick).toBe(t.state.tick);
  expect(again.t.state.money).toBe(t.state.money);
  expect(again.log.told).toEqual(log.told);
});

test('a sentence with another number is the same sentence', () => {
  expect(sentenceOf('Wait until there are 1,320 coins.')).toBe(sentenceOf('Wait until there are 295 coins.'));
  expect(sentenceOf('Place a well.')).not.toBe(sentenceOf('Place a shrine.'));
});

// The landing in the hand: where the fish are, and the nearest bank from which a boat reaches them.
import { expect, test } from 'bun:test';
import { FREE_MAPS } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { FISH_WORDS } from '../src/data/text/shore';
import { fishTiles, goodBanks, nearestBank } from '../src/sim/fishBanks';
import { placeProblem, tileAt, xyOf } from '../src/sim/ground';
import { streetWays } from '../src/sim/spots';
import { Town } from '../src/sim/town';
import { firstStreets, reachAndPlace } from './players/free';

for (const map of FREE_MAPS)
  test(`${map.key}: each good bank takes a landing, and the nearest one is named`, () => {
    const t = new Town(map, 'freePlay', 'roman');
    firstStreets(t);
    const fish = fishTiles(t);
    expect(fish.length).toBe([...map.terrain].filter((kind) => kind === TERRAIN.fish).length);
    const banks = goodBanks(t);
    expect(banks.length > 0).toBe(fish.length > 0);
    for (const tile of banks)
      expect([undefined, 'street', 'money']).toContain(placeProblem(t, 'landing', ...xyOf(t, tile)));
    if (!banks.length) return;
    const [x, y] = [0, map.size - 1];
    const near = nearestBank(t, x, y)!;
    const least = Math.min(...banks.map((tile) => Math.hypot(xyOf(t, tile)[0] - x, xyOf(t, tile)[1] - y)));
    expect(Math.abs(near.tiles - least)).toBeLessThanOrEqual(1);
    // What he names can be built. With a street to it the landing stands exactly there.
    const ways = streetWays(t);
    expect(ways.tiles.size).toBeGreaterThan(0);
    t.state.money = 5000;
    const b = reachAndPlace(t, 'landing', near.tile)!;
    expect(b.kind).toBe('landing');
    const [a, c] = xyOf(t, near.tile);
    expect(Math.hypot(b.x - a, b.y - c)).toBeLessThanOrEqual(3);
  });

test('a bank on which something stands is no good bank any more', () => {
  const t = new Town(FREE_MAPS.find(({ key }) => key === 'river-mouth')!, 'freePlay', 'roman');
  firstStreets(t);
  t.state.money = 5000;
  const first = goodBanks(t);
  const b = reachAndPlace(t, 'landing', first[0])!;
  expect(goodBanks(t)).not.toContain(tileAt(t, b.x, b.y));
});

test('the words name the reason first', () => {
  expect(FISH_WORDS.nearest('No fish within 15 steps', 1)).toBe(
    'No fish within 15 steps. A good bank is 1 tile away',
  );
  expect(FISH_WORDS.way(12)).toBe('A good bank, 12 tiles away');
});

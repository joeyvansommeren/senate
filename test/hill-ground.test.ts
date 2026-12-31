// The ground of a hillside must tell what the rule says: a player finds the place for his vines without reading anything.
import { expect, test } from 'bun:test';
import { FREE_MAPS } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { isHill } from '../src/sim/groveLand';
import { Town } from '../src/sim/town';
import { MOOD_COUNT, MOODS, moodsOf } from '../src/view/moods';

const OPEN: number[] = [TERRAIN.grass, TERRAIN.meadow, TERRAIN.dry];
const [PLAIN, LUSH, MEADOW, DRY] = ['plain', 'lush', 'meadow', 'dry'].map((name) =>
  (MOODS as readonly string[]).indexOf(name),
);

for (const map of FREE_MAPS)
  test(`the hills of ${map.key} look like hills, and other land does not`, () => {
    const { grass, hill } = moodsOf(new Town(map, 'freePlay'));
    const { size, terrain } = map;
    const count = { hills: 0, dryHills: 0, others: 0, dryOthers: 0 };
    terrain.forEach((land, tile) => {
      if (!OPEN.includes(land)) return;
      const [x, y] = [tile % size, Math.floor(tile / size)];
      let [dry, green, stony] = [0, 0, 0];
      for (const corner of [0, 1, size + 1, size + 2]) {
        const at = y * (size + 1) + x + corner;
        const much = (mood: number) => grass[at * MOOD_COUNT + mood];
        dry += much(DRY);
        green += Math.max(much(PLAIN), much(LUSH), much(MEADOW));
        stony += hill[at] / 4;
      }
      if (isHill({ map }, tile)) {
        // Stones lie on every one of them.
        expect(stony).toBeGreaterThan(0.15);
        count.hills++;
        if (dry > green) count.dryHills++;
      } else {
        count.others++;
        if (dry > green) count.dryOthers++;
      }
    });
    expect(count.dryHills / count.hills).toBeGreaterThan(0.85);
    expect(count.dryOthers / count.others).toBeLessThan(0.12);
  });

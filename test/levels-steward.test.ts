import { expect, test } from 'bun:test';
import { FREE_MAPS } from '../src/data/maps';
import { stewardRun } from './players/levels';
import { TRADES } from './players/steward';

for (const map of FREE_MAPS)
  for (const trade of Object.values(TRADES))
    test(`${map.key}, ${trade.name}: on stern the Steward can still support a town of 600`, () => {
      const { firstDecent, years } = stewardRun(map, 'stern', trade, 12);
      expect(firstDecent).toBeGreaterThan(0);
      expect(firstDecent).toBeLessThanOrEqual(48);
      expect(years[9].people).toBeGreaterThanOrEqual(550);
      // He pays 400 coins for his second baths in some year. So the question is not one bad month, but if the chest fills
      // again: two years later it must hold coins.
      expect(years[11].coins).toBeGreaterThan(0);
      expect(years[11].people).toBeGreaterThanOrEqual(550);
    }, 60000);

// Free play: is the lake near Comum fair to five plans? It rewards who takes a little from every height. Look at a town with:
// bun tools/free.ts lake mixed --people=600 --did
import { expect, test } from 'bun:test';
import { COMUM } from '../src/data/maps';
import { RANKS } from '../src/data/rank';
import { testFivePlans } from './players/fivePlans';
import { liveFree } from './players/freeYears';
import { Steward, TRADES } from './players/steward';

// The homes grow later than in the valley, and take the plates that a partner asked for. The potters have one pit of clay for
// three kilns, and a stage of the temple empties their store. So two orders in ten years may come late. That costs nothing.
// Some homes of the potters leave each spring, and one pace of the player is one draw. In thirty of them the deepest fall after
// year seven was 0.052 in the middle and 0.143 at worst. Without news from other towns it was 0.052 and 0.117. Both ways 2 of
// the 30 passed 0.1, and no bad news stood in any month of a fall.
testFivePlans(COMUM, 'mixed', { late: 2, uneven: ['pottery'] });

test('comum: the last rank is possible before year 10', () => {
  // It asks for 750 people, so this player goes on building homes.
  const years = liveFree(new Steward(COMUM, TRADES.wheat), 9);
  expect(Math.max(...years.map(({ rank }) => rank))).toBe(RANKS.length);
}, 20000);

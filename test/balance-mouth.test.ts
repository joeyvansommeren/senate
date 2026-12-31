// Free play: is the river mouth fair to five plans, and does it reward another one than the valley?
import { RIVER_MOUTH } from '../src/data/maps';
import { testFivePlans } from './players/fivePlans';

// A known fault. With six paces, from 105 to 280 ticks, the fisher ends in the middle with 2,793 coins and the mixed player with
// 4,199: he has 0.67 of it, and the limit is 0.8. Before full dishes it was 0.75. The dish is fair to him: he ends with the same
// coins without that rule, because a pantry full of one food always makes a full dish. It helps the other one, and the fisher buys
// grain for 724 coins a year against 266. Vegetables are meant to help him.
testFivePlans(RIVER_MOUTH, 'fish', { isUnfair: true });

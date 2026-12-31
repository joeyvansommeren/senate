// Free play: is the valley of Arretium fair to five plans? The numbers and their reasons are in
// docs/plan/07-round-1-living-land.md. Look at a town with: bun tools/free.ts valley wheat --people=600 --did
import { VALLEY } from '../src/data/maps';
import { testFivePlans } from './players/fivePlans';

// Since the farmhouses the mixed plan is the better one here, and that is what we want: who takes a little of everything buys
// no food at all. Wheat alone stays a living. It earns 1,090 to 1,430 coins a year at three paces, with the old farms 1,000 to
// 1,030, and it has 600 people in Handsome homes for it.
//
// Since prices move, the potter hears another partner in his fifth year, while he grows from 570 to 690 people in one autumn, and is a
// load late. Before it he filled that order with 57 of 60 units. Over all maps and eight starts 15 of 261 orders for pots came late
// with prices that stand still, and 17 of 266 with these.
testFivePlans(VALLEY, 'mixed', { lateOf: { pottery: 1 } });

// Free play: is the valley of Arretium fair to five plans? The numbers and their reasons are in
// docs/plan/07-round-1-living-land.md. Look at a town with: bun tools/free.ts valley wheat --people=600 --did
import { VALLEY } from '../src/data/maps';
import { testFivePlans } from './players/fivePlans';

// Since the farmhouses the mixed plan is the better one here, and that is what we want: who takes a little of everything buys
// no food at all. Wheat alone stays a living. It earns 1,090 to 1,430 coins a year at three paces, with the old farms 1,000 to
// 1,030, and it has 600 people in Handsome homes for it.
testFivePlans(VALLEY, 'mixed');

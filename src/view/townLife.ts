// All who are only a picture: crews at work, herds, dogs and hens, wild animals, birds. The rules know none of them.

import type { Town } from '../sim/town';
import type { Aside } from './apart';
import { type Birds, drawBirds, newBirds } from './birds';
import { drawBrewer } from './brewer';
import { type ClerkRounds, drawClerks, newClerkRounds } from './clerks';
import { drawCrews, newShifts, type Shifts } from './crews';
import { newStreets, type Streets } from './doors';
import { type Families, newFamilies } from './family';
import { drawFire, type FirePicture, newFire } from './fire';
import { drawFlocks, type Flock } from './flocks';
import { drawGardeners } from './gardeners';
import { drawGoats } from './goats';
import { drawHarbour } from './harbour';
import { drawIron } from './iron';
import { endLife, forgetCreatures, forgetLife } from './life';
import { drawMoments, type Moments, newMoments } from './moments';
import { drawMoorings } from './moorings';
import { isFlat } from './plans';
import { drawPloughing } from './ploughing';
import { drawPorts } from './port';
import { drawPriests } from './priests';
import { drawRichPeople, newStrolls, type Strolls } from './richPeople';
import { drawPoet } from './roadVisit';
import { drawTents, newTents, type Tents } from './ruins';
import { drawShore } from './shore';
import type { View } from './view';
import { drawVisit, type Lags, newLags, stepLags } from './visit';
import { drawSlipways } from './waterFoot';
import { drawWild, newWild, type Wild } from './wild';
import { drawWolf } from './wolf';
import { drawYards, newYards, type Yards } from './yards';

export { newLife, stepLife } from './life';

/** What each group remembers between two pictures. */
export interface TownLife {
  shifts: Shifts;
  /** By how much the people of a workplace are behind the clock. */
  lags: Lags;
  /** How far the animals of herds have stepped aside. */
  aside: Aside;
  streets: Streets;
  families: Families;
  moments: Moments;
  flocks: Map<number, Flock>;
  yards: Yards;
  wild: Wild;
  birds: Birds;
  fire: FirePicture;
  tents: Tents;
  /** The walks of the people of the rich houses. */
  strolls: Strolls;
  clerks: ClerkRounds;
}
export const newTownLife = (): TownLife => ({
  shifts: newShifts(),
  lags: newLags(),
  aside: new Map(),
  streets: newStreets(),
  families: newFamilies(),
  moments: newMoments(),
  flocks: new Map(),
  yards: newYards(),
  wild: newWild(),
  birds: newBirds(),
  fire: newFire(),
  tents: newTents(),
  strolls: newStrolls(),
  clerks: newClerkRounds(),
});

/** In the plans, where the town lies flat, only the people of the rules show. */
export function drawTownLife(v: View, t: Town, part: number) {
  if (isFlat(v)) {
    forgetCreatures(v.life);
    return;
  }
  stepLags(v, t);
  drawCrews(v, t);
  drawVisit(v, t, part);
  drawHarbour(v, t, part);
  drawPorts(v, t);
  drawSlipways(v, t);
  drawMoorings(v, t);
  drawShore(v, t);
  drawIron(v, t);
  drawWolf(v, t, part);
  drawPoet(v, t, part);
  drawBrewer(v, t, part);
  drawFire(v, t);
  drawTents(v, t);
  drawGardeners(v, t);
  drawPloughing(v, t);
  drawFlocks(v, t);
  drawMoments(v, t);
  drawRichPeople(v, t);
  drawClerks(v, t);
  drawPriests(v, t);
  drawYards(v, t);
  drawWild(v, t);
  drawGoats(v, t);
  drawBirds(v, t);
  endLife(v);
}

export function forgetTownLife(v: View) {
  forgetLife(v);
  v.townLife = newTownLife();
}

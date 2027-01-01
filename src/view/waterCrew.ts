// Who is at work in the yards by the water. Where each of them stands comes from the models: see art/water_points.py. They are a picture
// of the hands that the rules pay, so a yard without people shows nobody.

import { isLaunch } from '../data/hulls';
import { today } from '../sim/calendar';
import { hutOf } from '../sim/shore';
import { stepsOf } from '../sim/slip';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { turned } from './camera';
import type { Pose } from './poses';
import type { Worker } from './posts';
import points from './waterPoints.json';

interface Spot {
  x: number;
  y: number;
  side: number;
}
/** In which clothes somebody stands when a visitor holds up the work. */
const WHO: Partial<Record<Pose, string>> = { adze: 'manB', pegs: 'manD', tarbrush: 'manC' };
const at = (does: Pose, { x, y, side }: Spot): Worker => ({
  who: WHO[does] ?? 'builder',
  does,
  at: [x, y],
  looks: side,
});
const { spots } = points.slip;
const PULLS: Pose[] = ['launchpull', 'launchpullB', 'launchpullC'];
const [SAW] = spots.sawpair;
const PLANK = at('adze', spots.adze[0]);

/** Seen from this side, does the hull stand before this spot? Nobody shows through her planks. */
const HULL = { x: 0.77, y: -1 };
const isBehindHull = ({ x, y }: Spot, side: number) => {
  const near = (at: { x: number; y: number }) => {
    const [a, b] = turned(at.x, -at.y, 0, side);
    return a + b;
  };
  return near({ x, y }) < near({ x: HULL.x, y });
};

/** The people at the stocks, by what the step asks. "side" is the way the yard looks in the picture. */
export function slipCrew(b: Bld, side: number): Worker[] {
  // Four stay without an order. One of them always finds a plank.
  if (!b.hull || !b.work?.running) return b.staffed ? [PLANK] : [];
  const step = stepsOf(b)[b.work.done];
  if (isLaunch(step))
    return spots.launchpull
      .filter((spot) => !isBehindHull(spot, side))
      .map((spot, i) => at(PULLS[i % PULLS.length], spot));
  const saws = at('sawpair', SAW);
  switch (step.id) {
    case 'pitch':
      return [...spots.tarbrush.map((spot) => at('tarbrush', spot)), PLANK];
    case 'mend':
      return [at('tarbrush', spots.tarbrush[0]), at('pegs', spots.pegs[2]), PLANK];
    case 'keel':
      return [saws, ...spots.adze.map((spot) => at('adze', spot))];
    default:
      return [saws, ...spots.pegs.map((spot) => at('pegs', spot)), PLANK];
  }
}

/** Squares of the pans in which somebody rakes now: the white ones, because there is salt under the rake in the picture. */
const RAKES = [8, 7, 5];
/** On the bank between the first and the second row. */
const GATES: Worker = { who: 'manC', at: [-0.43, -1.25], to: [-0.43, 1.15], looks: 1, looksThere: 1 };
/** Do you see the front of a building that looks this way in the picture, or its back? */
export const showsFront = (side: number) => {
  const [a, b] = turned(0, 1, 0, side);
  return a + b > 0;
};
/** The people of the pans, of the vats and of an oyster bed. "side" is the way it looks in the picture. */
export function shoreCrew(t: Town, b: Bld, side: number): Worker[] {
  if (b.kind === 'pans') {
    // The first sea water stands in them, so there is no salt to rake yet. One of them goes along the bank and looks at the gates.
    const { month } = today(t);
    if (month < 6) return [GATES];
    // The third square is white only when the heaps stand there.
    return RAKES.slice(0, month < 8 ? 2 : 3).map((i) => ({
      ...at('panrake', points.pans.spots.panrake[i]),
      who: i % 2 ? 'womanB' : 'manC',
    }));
  }
  if (b.kind === 'sauceyard') {
    // The first one stands before the roof, so from behind the roof hides him. The one at the kettle stands beside it.
    const [first, second] = points.sauceyard.spots.saucestir;
    const seen = showsFront(side) ? [first, second] : [second];
    return seen.map((spot) => ({ ...at('saucestir', spot), who: 'manE' }));
  }
  // The hut sends one of them, while the others wade.
  const { month } = today(t);
  if (b.kind !== 'oysterbed' || month === 7 || month === 8 || !hutOf(t, b)?.staffed) return [];
  return [at('oyster_wade', points.oysterbed.spots.oyster_wade[b.id % 3])];
}

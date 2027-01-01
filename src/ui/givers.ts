// Who gives a home what it needs, and which of them are near enough.
import { BUILDINGS } from '../data/buildings';
import { GOD_HOUSES } from '../data/gods';
import { drinks } from '../sim/fountains';
import { doorsOf, stepsAround } from '../sim/ground';
import { doesWorkOf } from '../sim/market';
import { homesOn } from '../sim/rounds';
import { moreSteps } from '../sim/sundial';
import type { Town } from '../sim/town';
import type { Bld, Kind, Need } from '../sim/types';

/** Who gives it. The first one is the tool that we offer. */
export const GIVERS: Partial<Record<Need, Kind[]>> = {
  water: ['well', 'fountain', 'fountainWall'],
  variety: ['food'],
  cloth: ['goods'],
  thirdFood: ['food'],
  newCloth: ['goods'],
  moreWater: ['fountain', 'fountainWall'],
  fountain: ['fountain', 'fountainWall'],
  shrine: ['shrine', 'temple', ...GOD_HOUSES],
  baths: ['baths', 'largeBaths'],
  food: ['food'],
  bread: ['food'],
  goods: ['goods'],
  repair: ['yard'],
  watch: ['watch'],
};

/** The temple is a shrine only when its altar stands. */
const isGiver = (b: Bld) => (!b.work || b.work.done > 0) && drinks(b);

/** Does this place lie near enough, or does its hawker walk past? */
function serves(town: Town, b: Bld, home: Bld) {
  const { reach = 16, rounds } = BUILDINGS[b.kind];
  if (rounds)
    return town.state.beats.some(
      (beat) => b.beats.includes(beat.id) && homesOn(town, beat.tiles).has(home.id),
    );
  const near = stepsAround(town, doorsOf(town, b), reach + moreSteps(town, b));
  return doorsOf(town, home).some((door) => near.has(door));
}

/** All who could give it to this home, if they work. */
export const giversNear = (town: Town, home: Bld, need: Need): Bld[] => {
  const kinds = GIVERS[need] ?? [];
  return town.state.blds.filter(
    (b) => kinds.some((kind) => doesWorkOf(b, kind)) && isGiver(b) && serves(town, b, home),
  );
};

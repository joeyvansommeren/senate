// What must always be true of the ships of the town, in the form of the laws of the town.

import { LOAD } from '../src/data/goods';
import { CARRIAGE, HULLS, isWarHull, MOST_OWN } from '../src/data/hulls';
import { FLEET } from '../src/data/war/ships';
import { isOnStocks, ownShips, shipsOf } from '../src/sim/ships';
import { stepsOf } from '../src/sim/slip';
import type { Town } from '../src/sim/town';
import type { Good } from '../src/sim/types';
import { isAway } from '../src/sim/voyages';
import { isArmed } from '../src/sim/war/book';
import { canSail } from '../src/sim/ways';
import type { Law } from './law';

/** The most coins that our own ships can save in one tick: each of them comes home full. */
export const mostSaved = (t: Town) =>
  ownShips(t).reduce((sum, { kind }) => sum + 2 * HULLS[kind].loads * CARRIAGE, 0);

/** A ship is in one place only, never sails over land or a low bridge, and a hull never holds more than its step takes. */
export const SHIPS: Law = {
  name: 'ships',
  when: 'step',
  isFor: (t) => !!t.state.freePlay && !t.state.freePlay.scenario,
  *wrong(t) {
    const ships = shipsOf(t);
    if (new Set(ships.map(({ id }) => id)).size < ships.length) yield 'two ships with one number';
    const grows = t.listOf('slip', ['slip']).filter(({ hull }) => hull && hull.mends === undefined);
    const own = ownShips(t).length + grows.filter(({ hull }) => HULLS[hull!.kind].loads).length;
    if (own > MOST_OWN) yield `${own} ships of our own`;
    const ofWar = ships.filter(({ kind }) => isWarHull(kind));
    if (ofWar.length + grows.filter(({ hull }) => isWarHull(hull!.kind)).length > FLEET.most)
      yield `${ofWar.length} ships of war`;
    for (const shed of t.listOf('ship sheds', ['shipshed'])) {
      const here = ofWar.filter(({ home }) => home === shed.id).length;
      if (here > FLEET.bays) yield `${here} ships lie in shed ${shed.id}`;
    }
    for (const b of t.listOf('slip', ['slip']))
      if (b.hull && isWarHull(b.hull.kind) && !isArmed(t)) yield `yard ${b.id} works for a war, at peace`;
    for (const ship of ships) {
      const trips = t.state.walkers.filter(({ trip }) => trip?.own === ship.id);
      if (trips.length > 1) yield `ship ${ship.id} makes ${trips.length} trips at once`;
      if (isAway(t, ship) && isOnStocks(t, ship)) yield `ship ${ship.id} is at sea and in the yard`;
      for (const w of trips) {
        const units = Object.values(w.trip!.load).reduce((sum, some) => sum + some, 0);
        const brings = w.trip!.stops.reduce((sum, stop) => sum + stop.units, 0);
        if (Math.max(units, brings) > HULLS[ship.kind].loads * LOAD + 1e-6)
          yield `ship ${ship.id} carries ${units} units and brings ${brings}`;
        if (!w.path.every((tile) => canSail(t, tile))) yield `ship ${ship.id} sails over land`;
      }
    }
    for (const { trip } of t.state.walkers)
      if (trip?.own !== undefined && !ships.some(({ id }) => id === trip.own))
        yield `a trip of ship ${trip.own}, and she is not there`;
    for (const b of t.listOf('slip', ['slip'])) {
      const step = stepsOf(b)[b.work!.done];
      if (b.hull && !step) yield `the hull in yard ${b.id} has no step ${b.work!.done}`;
      for (const [good, units] of Object.entries(b.work!.got))
        if (units > (step?.goods[good as Good] ?? 0) + 1e-6) yield `yard ${b.id} holds ${units} ${good}`;
    }
  },
};

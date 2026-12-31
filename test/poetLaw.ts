import { POET, QUIET_STEPS, ROOM } from '../src/data/episodes/five';
import { LOAD } from '../src/data/goods';
import { STORY_EVERY } from '../src/data/story';
import { foodUnits } from '../src/sim/goods';
import { doorsOf, dryPlaces, pathBetween } from '../src/sim/ground';
import { FOODS } from '../src/sim/meals';
import { bookOf, scenarioGoals } from '../src/sim/scenario';
import type { Law } from './law';

/** Check the whole street from the buildings outwards, independently of the visitor's steps. */
export const POET_COUNT: Law = {
  name: 'the poet sleeps on a good road and counts only local listeners',
  when: 'step',
  isFor: (t) => bookOf(t)?.id === POET,
  *wrong(t) {
    const { poet, state } = bookOf(t)!;
    if (!poet) return yield 'no visitor book';
    if (state !== 'open') return;
    const { walk, arrived, reading, sold } = poet;
    if (
      arrived !== undefined &&
      (!walk ||
        arrived !== walk.began + (walk.way.length - 1) * STORY_EVERY ||
        arrived > t.state.tick ||
        walk.empty ||
        walk.smoke ||
        walk.loud ||
        !walk.water)
    )
      yield 'Ruso never finished a good walk';
    if (reading && arrived === undefined) yield 'Ruso read before he arrived';
    const { blds } = t.state;
    const room = blds.find((b) => b.kind === 'plot' && b.x === ROOM.x && b.y === ROOM.y && !b.site && b.live);
    const way = room && pathBetween(t, [t.map.gate], doorsOf(t, room));
    const onRoad = blds.filter((b) => !b.site && doorsOf(t, b).some((tile) => way?.includes(tile)));
    const water = onRoad.some((b) => b.kind === 'fountain' && !b.paused && !dryPlaces(t).has(b.id));
    const spoiled = onRoad.some(
      (b) =>
        b.kind === 'kiln' ||
        (b.kind === 'food' && (!b.staffed || b.paused || FOODS.every((g) => !b.stock[g]))),
    );
    const quiet = way && !way.slice(-QUIET_STEPS).some((tile) => t.busy[tile]);
    const hall = blds.find((b) => b.kind === 'theatre');
    const listeners =
      reading && hall?.id === reading.theatre && pathBetween(t, [t.map.gate], doorsOf(t, hall))
        ? reading.listeners
        : 0;
    const floors = blds.reduce((n, b) => n + (b.kind === 'plot' && b.live ? b.floors : 0), 0);
    const counts: Record<string, number> = {
      guest: Number(arrived !== undefined && water && !spoiled && quiet),
      listeners,
      back: listeners,
      pots: Math.floor(sold / LOAD),
      neighbours: floors * 10,
      bread: floors ? Math.floor((10 * foodUnits(t)) / Math.max(28, floors)) / 10 : 0,
    };
    for (const goal of scenarioGoals(t))
      if (Object.hasOwn(counts, goal.id) && goal.now !== Math.min(goal.of, counts[goal.id]))
        yield `${goal.id} says ${goal.now} while the town has ${counts[goal.id]}`;
  },
};

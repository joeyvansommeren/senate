// What must always be true of the weather, in the form of the laws of the town.
import { FLOOD, STORM, WEATHER_AT } from '../src/data/weather';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { floodPaidNow, onLowGround, riverNow } from '../src/sim/flood';
import { isStormNear, stormPaidNow, windNow } from '../src/sim/storm';
import type { Town } from '../src/sim/town';
import { snowNow } from '../src/sim/weather';
import type { Law } from './law';

/** Snow lies only in the cold months, only in a town that knows it, and it saves nothing but that. */
export const SNOW_LAW: Law = {
  name: 'snow',
  when: 'tick',
  isFor: (t: Town) => !!t.state.freePlay,
  *wrong(t) {
    const depth = snowNow(t);
    const { snow, scenario } = t.state.freePlay!;
    if (snow !== undefined && (snow !== true || scenario))
      yield 'a town that knows no snow has a word about it';
    if (!depth) return;
    if (!snow) yield 'it snows on an older town';
    if (depth < 0 || depth > 1) yield `snow of ${depth}`;
    const { month } = today(t);
    if (![12, 1, 2].includes(month)) yield `it snows in month ${month}`;
  },
};

interface River {
  tick: number;
  money: number;
  stage?: string;
  last?: number;
  warned?: boolean;
}
/** The river is named two months before it comes, only where the map says low ground, and it takes coins once, on one day, and
 * never more than its part of the chest. */
export const RIVER_LAW: Law<River> = {
  name: 'river',
  when: 'tick',
  isFor: (t: Town) => !!t.state.freePlay?.flood,
  begin: (t) => ({
    tick: t.state.tick,
    money: t.state.money,
    stage: riverNow(t),
    last: t.state.freePlay!.flood!.last,
  }),
  *wrong(t, kept) {
    const { last, paid = 0 } = t.state.freePlay!.flood!;
    const stage = riverNow(t);
    if (stage === 'high' && kept.stage !== 'high' && kept.stage !== 'rises')
      yield `the river comes, and nobody heard of it (${kept.stage ?? 'nothing'} before)`;
    if (last !== kept.last && last !== undefined) {
      kept.warned = false;
      if (last !== t.month() || t.state.tick % MONTH !== WEATHER_AT) yield 'the river rises on another day';
      const story = t.state.freePlay!.scenario;
      if (story?.id === 'her-line') {
        if (last !== 6 && last !== 18) yield `an extra winter at Pisae in month ${last}`;
        const warning = story.told[last === 6 ? 'sacks' : 'name'];
        if (!(warning + 3 <= last + FLOOD.comes)) yield 'less than three months to prepare for the water';
      } else {
        if (last < FLOOD.after || last % 12 !== FLOOD.rises) yield `the river rises in month ${last}`;
        if (t.state.money < FLOOD.coins) yield 'the river comes to a poor town';
      }
    }
    if (kept.warned === false && last !== undefined) {
      const notice = t.state.freePlay!.wall.at(-1);
      if (notice?.key === 'riverRises' && notice.tick >= last * MONTH) kept.warned = true;
      else if (t.month() > last) yield 'September passed without a flood warning on the wall';
    }
    // The player can act and the law can look again before the clock moves.
    const now = kept.tick === t.state.tick ? 0 : floodPaidNow(t);
    // The wages of that day were paid at another tick.
    if (now > Math.max(0, kept.money) * FLOOD.most + 1e-6)
      yield `the river takes ${now} of ${kept.money} coins`;
    if (now && !onLowGround(t).length) yield 'the river takes coins, and nothing stands on the low ground';
    if (paid < 0) yield 'the river pays';
    Object.assign(kept, { tick: t.state.tick, money: t.state.money, stage, last });
  },
};

/** No boat sets out in the wind, few trees fall, and the tiles cost little. */
export const STORM_LAW: Law<{ boats: Set<number>; tick: number }> = {
  name: 'storm',
  when: 'tick',
  isFor: (t: Town) => !!t.state.freePlay?.storm,
  begin: (t) => ({ boats: boatsOf(t), tick: t.state.tick }),
  *wrong(t, kept) {
    const { last, paid = 0, trees = 0 } = t.state.freePlay!.storm!;
    const wind = windNow(t);
    if (wind || isStormNear(t)) {
      const boats = boatsOf(t);
      if (wind) for (const id of boats) if (!kept.boats.has(id)) yield `boat ${id} sets out in the wind`;
      kept.boats = boats;
    }
    if (last !== undefined && (last < STORM.after || last % 12 !== STORM.month))
      yield `a storm in month ${last}`;
    if (paid < 0 || paid > STORM.most) yield `the wind costs ${paid} coins`;
    if (trees > STORM.trees) yield `${trees} trees fell`;
    const now = kept.tick === t.state.tick ? 0 : stormPaidNow(t);
    kept.tick = t.state.tick;
    if (now && t.state.money + now < STORM.coins) yield 'a poor town pays for the wind';
  },
};
const boatsOf = (t: Town) => new Set(t.state.walkers.filter(({ job }) => job === 'boat').map(({ id }) => id));

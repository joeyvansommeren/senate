import { ELITE, ELITE_ROOM, HOUSE_FAMILIES, LIKED_WARES, WARES } from '../src/data/elite';
import { MONTH } from '../src/data/year';
import { elitesOf, isShut, liveLevel } from '../src/sim/elite';
import { monthlyTax } from '../src/sim/money';
import { jobsOf } from '../src/sim/staff';
import type { Town } from '../src/sim/town';
import type { Law } from './law';

const levels = (t: Town) =>
  new Map(elitesOf(t).map((b) => [b.id, { level: b.house!.level, shut: isShut(b) }]));

/** The houses of the rich give no hands, pay only while somebody lives there, and never jump over a level. */
export const RICH_HOUSES: Law<{ tick: number; levels: ReturnType<typeof levels> }> = {
  name: 'rich houses',
  when: 'step',
  isFor: (t) => !!t.state.freePlay && !t.state.freePlay.scenario,
  begin: (t) => ({ tick: t.state.tick, levels: levels(t) }),
  *wrong(t, before) {
    const houses = elitesOf(t);
    const now = t.month();
    if (houses.length > ELITE.mostInSave) yield `${houses.length} rich houses`;
    const names = houses.flatMap(({ family }) => (family === undefined ? [] : [family]));
    if (new Set(names).size < names.length) yield 'two rich houses with one name';
    for (const b of houses) {
      const { house } = b;
      if (!house) {
        yield `house ${b.id} without a book`;
        continue;
      }
      if (b.floors || b.q || jobsOf(t, b)) yield `rich house ${b.id} has floors or hands`;
      if (!liveLevel(b) && monthlyTax(t, b)) yield `empty house ${b.id} pays tax`;
      if (liveLevel(b) && b.family === undefined) yield `house ${b.id} has people and no name`;
      for (const [good, units] of Object.entries(b.stock))
        if (!(units >= 0 && units <= (ELITE_ROOM[good as keyof typeof ELITE_ROOM] ?? 0)))
          yield `house ${b.id} holds ${units} ${good}`;
      for (const [good, months] of Object.entries(house.left))
        if (
          ![...WARES, ...LIKED_WARES].some((one) => one === good) ||
          !(months > 0 && months <= ELITE.packMonths)
        )
          yield `house ${b.id} has ${months} months of ${good}`;
      for (const [kind, month] of Object.entries(house.ate))
        if (!HOUSE_FAMILIES.some((one) => one === kind) || month > now)
          yield `house ${b.id} ate ${kind} in ${month}`;
      const old = before.levels.get(b.id);
      // Three months lie between two steps, up or down. Between two looks that lie close together there can be one.
      const steps = Math.max(1, Math.ceil((t.state.tick - before.tick) / (ELITE.up * MONTH)));
      if (old?.level && Math.abs(old.level - house.level) > steps)
        yield `house ${b.id} went from level ${old.level} to ${house.level}`;
    }
    Object.assign(before, { tick: t.state.tick, levels: levels(t) });
  },
};

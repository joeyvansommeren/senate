import type { Level } from '../../src/data/levels';
import { MONTH } from '../../src/data/year';
import { countPeople } from '../../src/sim/homes';
import { Town } from '../../src/sim/town';
import type { MapDef } from '../../src/sim/types';
import { type FreeLog, followGuide } from './free';
import { varied } from './starts';
import { Steward, TRADES } from './steward';

/** The same mixed town with or without the watch, or a player who does only what the guide says, with one of the openings.
 * He never builds a watch and never builds again. */
export function fireRun(map: MapDef, plan: 'watch' | 'unwatched' | number, level: Level, start = 0) {
  const steward =
    typeof plan === 'number'
      ? undefined
      : new Steward(map, TRADES.mixed, { people: 600, watch: plan === 'watch' }, level);
  const t = varied(steward?.t ?? new Town(map, 'freePlay', level), start);
  const log: FreeLog = { tasks: [], built: [] };
  const book = t.state.freePlay!;
  const fire = watchFires(t);
  for (let i = 0; i < 120 * MONTH && !book.ruined; i++) {
    if (typeof plan === 'number') followGuide(t, plan, log);
    else if (steward && i % steward.ways.pause === 0) steward.act();
    t.step();
    fire.read();
    t.news.length = 0;
  }
  return fire.report();
}

/** The level and fire checks can read the same ten years. Read the notices before clearing them. */
export function watchFires(t: Town) {
  let visited = false;
  let before: number | undefined;
  const warnings: number[] = [];
  const fires: number[] = [];
  const jumped: number[] = [];
  let roofs = 0;
  let lowest = t.state.money;
  function read() {
    // Read the painted signs, including their actual dates. Queued notices do not count.
    for (const n of t.news)
      if (n.what === 'notice') {
        if (n.key === 'fire-before') before = t.month();
        if (n.key === 'fire-smell') warnings.push(t.month());
        if (n.key === 'fire-burning') fires.push(t.month());
        if (n.key === 'fire-jumped') jumped.push(t.month());
        if (n.key === 'fire-ruin') roofs++;
      }
    lowest = Math.min(lowest, t.state.money);
    if (!visited && t.state.tick % MONTH === 0)
      visited = t.state.blds.some((b) => b.kind === 'plot' && b.watched !== undefined);
  }
  const report = () => ({
    months: t.month(),
    ruined: t.state.freePlay!.ruined,
    visited,
    before,
    warnings,
    fires,
    jumped,
    roofs,
    lowest: Math.round(lowest),
    people: countPeople(t),
    coins: Math.round(t.state.money),
  });
  return { read, report };
}

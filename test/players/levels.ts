// Ten years from the first day in March. See tools/levels.ts for the table.
import type { Level } from '../../src/data/levels';
import { MONTH } from '../../src/data/year';
import { countPeople } from '../../src/sim/homes';
import { Town } from '../../src/sim/town';
import type { MapDef } from '../../src/sim/types';
import { type FreeLog, followGuide } from './free';
import { varied } from './starts';
import { Steward, TRADES, type Trade } from './steward';

/** Builds like the other potter, but leaves the sales page untouched for three years. He takes no order of the year: these
 * runs measure the level. */
class CarelessPotter extends Steward {
  override act() {
    this.ways.sells = this.t.month() >= 36;
    super.act();
  }
}

export function stewardRun(map: MapDef, level: Level, trade: Trade | 'careless', years = 10, start = 0) {
  const player =
    trade === 'careless'
      ? new CarelessPotter(map, TRADES.pottery, { people: 600, takesOrders: false }, level)
      : new Steward(map, trade, { people: 600 }, level);
  return live(
    varied(player.t, start),
    () => {
      if (player.t.state.tick % player.ways.pause === 0) player.act();
    },
    years,
  );
}

export function guideRun(map: MapDef, level: Level, offer: number, start = 0) {
  const t = varied(new Town(map, 'freePlay', level), start);
  return followForTenYears(t, offer);
}

export function followForTenYears(t: Town, offer: number, afterTick?: () => void) {
  const log: FreeLog = { tasks: [], built: [] };
  return live(t, () => followGuide(t, offer, log), 10, afterTick);
}

/** "lateDebt" is the time below zero after five years, in months. */
function live(t: Town, act: () => void, many: number, afterTick?: () => void) {
  const years: { people: number; coins: number }[] = [];
  let firstDecent = 0;
  let debt = 0;
  let ticksBelow = 0;
  for (let month = 1; month <= many * 12; month++) {
    for (let tick = 0; tick < MONTH; tick++) {
      act();
      // A building can empty the chest just before taxes come in. A cart can do it between pay days.
      const before = t.state.money;
      t.step();
      afterTick?.();
      t.news.length = 0;
      if (t.state.freePlay!.ruined) throw new Error(`The town was ruined in month ${month}`);
      const low = Math.min(before, t.state.money);
      if (low < 0 && month > 60) ticksBelow++;
      debt = Math.max(debt, -low);
    }
    if (!firstDecent && t.state.blds.some((b) => b.q >= 2)) firstDecent = month;
    if (month % 12 === 0) years.push({ people: countPeople(t), coins: Math.round(t.state.money) });
  }
  return { firstDecent, debt: Math.round(debt), lateDebt: Math.round(ticksBelow / MONTH), years };
}

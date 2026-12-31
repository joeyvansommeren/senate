// Look once a month. Use only the guide, the first card and a few clear spaces on the opening streets.
import { PAVING } from '../../src/data/stone';
import { MONTH } from '../../src/data/year';
import { buildCrossing } from '../../src/sim/crossings';
import { doorsOf, tileAt } from '../../src/sim/ground';
import { paveWithStone } from '../../src/sim/paving';
import { setShow } from '../../src/sim/shows';
import { guide } from '../../src/sim/story';
import type { Town } from '../../src/sim/town';
import type { GuideStep } from '../../src/sim/types';
import { readBeer } from './beer';
import { readRiver } from './highWater';
import { readKnot } from './knot';
import { readPoet } from './poet';
import type { ScenarioPlan } from './scenario';
import { readWedding } from './wedding';

function check(why: string) {
  if (why) throw new Error(why);
}
function put(t: Town, kind: 'food' | 'plot', x: number, y: number) {
  if (!t.place(kind, x, y)) throw new Error(`Cannot place ${kind} at ${x},${y}`);
}

export function localReader(id: string): ScenarioPlan {
  const row = [
    [19, 25],
    [21, 25],
    [19, 27],
    [21, 27],
    [23, 27],
    [29, 27],
  ];
  const read: Record<string, (t: Town, step: GuideStep) => void> = {
    'the-poet': readPoet,
    'the-wedding-ladder': readWedding,
    'the-weight-of-a-knot': readKnot,
    'the-empty-chair': readBeer,
    'her-line': readRiver,
    'two-hems'(t, { tool, task }) {
      if (!t.month() && task.includes('Theatre'))
        for (const month of [6, 9, 12]) check(setShow(t, month, 'reading'));
      if (tool === 'plot') {
        put(t, 'plot', 19, 27);
        put(t, 'plot', 21, 27);
      }
    },
    'the-white-oar'(t, { say, task }) {
      const buy = /Buy grain from Mediolanum when under (\d+)/i.exec(say);
      if (t.month() || !buy || !task.includes('Keep at home to 0')) return;
      check(t.setTrade('mediolanum', 'grain', { kind: 'buy', loads: Number(buy[1]) }));
      check(t.setTrade('mediolanum', 'fish', { kind: 'sell', loads: 0 }));
    },
    'the-island-cart'(t, { tool, say, task }) {
      if (tool === 'street' && !t.state.freePlay!.crossings?.length)
        buildCrossing(t, tileAt(t, 32, 33), tileAt(t, 28, 33), 'timberHigh');
      if (task.includes('Sell to Pisae')) check(t.setTrade('pisae', 'grain', { kind: 'sell', loads: 2 }));
      const buy = /Buy grain from Cortona.*under (\d+)/i.exec(`${say} ${task}`);
      if (buy) {
        check(t.setTrade('pisae', 'grain', { kind: 'none', loads: 0 }));
        check(t.setTrade('cortona', 'grain', { kind: 'buy', loads: Number(buy[1]) }));
      }
      if (task.includes('Pay Sabina')) check(t.payLoan());
      if (tool !== 'plot') return;
      if (say.includes('Food shop') && !t.buildingAt[tileAt(t, 26, 34)]) put(t, 'food', 26, 34);
      else if (task.includes('two House plots') && !t.buildingAt[tileAt(t, 25, 31)]) {
        put(t, 'plot', 25, 31);
        put(t, 'plot', 27, 31);
      }
    },
    'the-doorstones'(t, { tool, task }) {
      const buy = /Buy grain from Pisae when under (\d+)/i.exec(task);
      if (buy) check(t.setTrade('pisae', 'grain', { kind: 'buy', loads: Number(buy[1]) }));
      if (tool === 'plot') {
        const [x, y] = row.shift()!;
        put(t, 'plot', x, y);
      }
      if (tool !== 'street') return;
      for (const home of t.listOf('plot', ['plot'])) {
        const doors = doorsOf(t, home);
        if (!doors.some((d) => t.state.roads[d] === PAVING.level)) paveWithStone(t, [doors[0]]);
      }
    },
  };
  return {
    name: 'guide',
    wins: true,
    ways: { pause: MONTH },
    answers: {},
    trade: { name: 'none', food: [], earns: [] },
    act(t) {
      const step = guide(t);
      if (step) read[id](t, step);
      return true;
    },
  };
}

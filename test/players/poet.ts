import { MONTH_NAMES } from '../../src/data/text';
import { MONTH } from '../../src/data/year';
import { tileAt } from '../../src/sim/ground';
import { setShow } from '../../src/sim/shows';
import type { Town } from '../../src/sim/town';
import type { GuideStep } from '../../src/sim/types';
import type { ScenarioPlan } from './scenario';

function check(result: string | boolean) {
  if (result !== '' && result !== true) throw new Error(`The poet's order failed (${result})`);
}

function move(t: Town) {
  check(t.remove(tileAt(t, 15, 25)));
  check(!!t.place('kiln', 3, 20));
}
function water(t: Town) {
  check(!!t.place('fountain', 25, 25));
}

const common: ScenarioPlan = {
  name: 'straight',
  wins: true,
  ways: { pause: MONTH },
  trade: { name: 'potters', food: [], earns: [] },
  answers: { yard: 'carry', supper: 'feed', plate: 'lamp' },
  orders: [
    ['pisae', 'pottery', { kind: 'sell', loads: 0 }],
    ['cortona', 'pottery', { kind: 'sell', loads: 0 }],
    ['pisae', 'grain', { kind: 'buy', loads: 10 }],
  ],
  act(t) {
    if (!t.month()) {
      move(t);
      water(t);
      check(setShow(t, 12, 'reading'));
    }
    return true;
  },
};

export const POET_PLANS: ScenarioPlan[] = [
  common,
  {
    ...common,
    name: 'lower',
    answers: { yard: 'stay', supper: 'pay', plate: 'name' },
    act(t) {
      if (!t.month()) {
        check(t.pave([14, 15, 16, 17, 18].map((x) => tileAt(t, x, 29))));
        check(t.remove(tileAt(t, 17, 24)));
        check(setShow(t, 12, 'reading'));
      }
      return true;
    },
  },
];

// A monthly reader knows where the clay, shrine and free spaces are. The orders come from the guide.
export function readPoet(t: Town, { tool, say, task }: GuideStep) {
  if (tool === 'kiln' && say.includes('Remove')) {
    check(!!t.place('kiln', 3, 20));
    check(t.remove(tileAt(t, 15, 25)));
  }
  if (tool === 'fountain' && !t.buildingAt[tileAt(t, 25, 25)]) water(t);
  if (task.includes('then A reading')) {
    const month = MONTH_NAMES.findIndex((name) => task.includes(`Choose ${name.slice(0, 3)},`));
    check(setShow(t, month + 1, 'reading'));
  }
  const buy = /Buy when under to (\d+)/.exec(`${say} ${task}`);
  if (buy) check(t.setTrade('pisae', 'grain', { kind: 'buy', loads: Number(buy[1]) }));
  if (task.includes('Sell pottery to Pisae and Cortona') && task.includes('Keep at home to 0'))
    for (const partner of ['pisae', 'cortona'] as const)
      check(t.setTrade(partner, 'pottery', { kind: 'sell', loads: 0 }));
}

// The street forks at the Store. Nobody else gives orders for these towns.
import { MONTH } from '../../src/data/year';
import { strikeCoin } from '../../src/sim/coin';
import type { Town } from '../../src/sim/town';
import type { GuideStep } from '../../src/sim/types';
import { elbow } from '../towns';
import type { ScenarioPlan } from './scenario';

function check(problem: string) {
  if (problem) throw Error(problem);
}

function flocks(t: Town, count: number) {
  if (!t.pave(elbow(t, 101, 56, 101, 44)) || !t.pave(elbow(t, 101, 44, 105, 44)))
    throw Error('No street to the meadow');
  for (const x of [100, 104].slice(0, count))
    if (!t.place('sheep', x, 42)) throw Error('No room for the flock');
}

function yard(t: Town) {
  if (!t.pave(elbow(t, 101, 56, 99, 56)) || !t.place('goldWasher', 97, 55))
    throw Error('No road to the sand');
  check(strikeCoin(t, 'fish'));
  if (!t.place('mint', 97, 57)) throw Error('No room for the mint');
}

function plan(name: string, folds: number, answers: Record<string, string>): ScenarioPlan {
  return {
    name,
    wins: true,
    trade: { name, food: [], earns: [] },
    ways: { pause: MONTH },
    answers,
    orders: [['mediolanum', 'grain', { kind: 'buy', loads: 5 }]],
    act(t) {
      if (!t.month() && folds) {
        flocks(t, folds);
        check(t.setTrade('clavenna', 'wool', { kind: 'sell', loads: 0 }));
      }
      // Start on the stream in May. A town that starts uphill adds its yard in September.
      if (answers.pledge && t.month() === (folds ? 4 : 0)) yard(t);
      return true;
    },
  };
}

export const KNOT_PLANS = [
  plan('mint', 0, { scales: 'pay', doors: 'open', pledge: 'full' }),
  plan('wool', 2, { scales: 'wait', doors: 'shut', road: 'wool' }),
  plan('both', 1, { scales: 'pay', doors: 'open', pledge: 'half' }),
  plan('scales', 1, { scales: 'pay', doors: 'open', road: 'send' }),
  plan('sample', 2, { scales: 'pay', doors: 'shut', pledge: 'keep' }),
];

// The reader takes the last answer in each letter and follows the wool instructions.
export function readKnot(t: Town, { task, say }: GuideStep) {
  if (task.includes('two Sheepfolds') && !t.listOf('sheep', ['sheep']).length) flocks(t, 2);
  const buy = /Buy from Mediolanum\. Set Buy when under to (\d+)/.exec(task);
  if (buy && say.includes('Grain'))
    check(t.setTrade('mediolanum', 'grain', { kind: 'buy', loads: Number(buy[1]) }));
  if (say.includes('Wool') && task.includes('Sell to Clavenna') && task.includes('Keep at home to 0'))
    check(t.setTrade('clavenna', 'wool', { kind: 'sell', loads: 0 }));
}

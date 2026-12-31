// The bank keeps the harvest close. The hill sends everything up the long road from the first summer.
import { MONTH } from '../../src/data/year';
import { tileAt, whyNot } from '../../src/sim/ground';
import type { Town } from '../../src/sim/town';
import type { GuideStep, Kind } from '../../src/sim/types';
import type { ScenarioPlan } from './scenario';

function put(t: Town, kind: Kind, x: number, y: number) {
  const b = t.place(kind, x, y);
  if (!b) throw Error(`${kind} at ${x},${y}. ${whyNot(t, kind, x, y)}`);
  return b;
}

function buy(t: Town, loads: number) {
  const why = t.setTrade('pisae', 'grain', { kind: 'buy', loads });
  if (why) throw Error(why);
}

const row = (t: Town, places: number[][]) => {
  for (const [x, y] of places) put(t, 'plot', x, y);
};
const monthly = {
  trade: { name: 'grain', food: [], earns: [] },
  ways: { pause: MONTH },
  wins: true,
};

export const RIVER_PLANS: ScenarioPlan[] = [
  {
    ...monthly,
    name: 'hill',
    answers: { sacks: 'sell', boat: 'lend', name: 'post' },
    act(t) {
      const month = t.month();
      const [bank, high] = t.listOf('granary', ['granary']);
      if (!month) {
        put(t, 'granary', 56, 42);
        t.setOrder(bank.id, 'grain', { kind: 'clears', loads: 14 });
      }
      if (month === 1) {
        t.setOrder(high.id, 'grain', { kind: 'fetches', loads: 14 });
        put(t, 'well', 60, 41);
        put(t, 'food', 60, 42);
      }
      if (month === 2)
        row(t, [
          [57, 37],
          [60, 38],
          [57, 39],
          [60, 36],
        ]);
      if (month === 4) t.pause(bank.id, true);
      if (month === 9) buy(t, 14);
      return true;
    },
  },
  {
    ...monthly,
    name: 'bank',
    answers: { sacks: 'keep', boat: 'stay', name: 'oar' },
    act(t) {
      const month = t.month();
      const [bank, high] = t.listOf('granary', ['granary']);
      if (!month) put(t, 'well', 34, 32);
      if (month === 1)
        row(t, [
          [35, 28],
          [35, 30],
          [32, 34],
          [34, 34],
        ]);
      if (month === 5) put(t, 'granary', 56, 42);
      if (month === 6) t.setOrder(high.id, 'grain', { kind: 'fetches', loads: 8 });
      if (month === 5 || month === 17) t.setOrder(bank.id, 'grain', { kind: 'clears', loads: 14 });
      if (month === 11) t.setOrder(bank.id, 'grain', { kind: 'takes', loads: 14 });
      return true;
    },
  },
];

// As in the other local stories the reader knows where the empty plots are, and takes the last answer.
export function readRiver(t: Town, { task, say, tool }: GuideStep) {
  const [bank, high] = t.listOf('granary', ['granary']);
  if (tool === 'granary' && !high) put(t, 'granary', 56, 42);
  const fetch = /Fetches and set Up to (\d+)/.exec(task);
  if (fetch && high && !high.site) t.setOrder(high.id, 'grain', { kind: 'fetches', loads: Number(fetch[1]) });
  if (tool === 'plot' && say.includes('Well') && say.includes('Food shop')) {
    if (!t.buildingAt[tileAt(t, 46, 32)]) {
      put(t, 'well', 46, 32);
      put(t, 'food', 46, 34);
    } else if (task.includes('Choose House plot'))
      row(t, [
        [47, 31],
        [49, 31],
        [47, 34],
        [49, 34],
      ]);
  }
  if (task.includes('Clears out')) t.setOrder(bank.id, 'grain', { kind: 'clears', loads: 14 });
  const order = /Buy from Pisae\. Set Buy when under to (\d+)/.exec(task);
  if (order) buy(t, Number(order[1]));
}

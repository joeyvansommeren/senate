// Three surveys of Faesulae. The reader lays a street at the foot of the hill.
// The other two builders use the terraces above it or the meadow by the gate.
import { MONTH } from '../../src/data/year';
import { layFarm } from '../../src/sim/fields';
import { tileAt, whyNot } from '../../src/sim/ground';
import { layPress } from '../../src/sim/groves';
import type { Town } from '../../src/sim/town';
import type { GuideStep } from '../../src/sim/types';
import type { ScenarioPlan } from './scenario';

type Site = [number, number];
function put(
  t: Town,
  kind: 'food' | 'well' | 'plot' | 'winePress' | 'olivePress' | 'farmhouse',
  x: number,
  y: number,
) {
  const b =
    kind === 'winePress' || kind === 'olivePress'
      ? layPress(t, kind, x, y)
      : kind === 'farmhouse'
        ? layFarm(t, x, y)
        : t.place(kind, x, y);
  if (!b) throw new Error(`${kind} at ${x},${y} in month ${t.month()}: ${whyNot(t, kind, x, y)}`);
}
const orders: ScenarioPlan['orders'] = [
  ['cortona', 'stone', { kind: 'sell', loads: 0 }],
  ['pisae', 'grain', { kind: 'buy', loads: 9 }],
];
const trade = { name: 'stone', food: [], earns: [] };
const ridge: Site[] = [
  [25, 20],
  [25, 18],
  [25, 15],
  [29, 11],
  [32, 11],
  [30, 8],
];
const meadow: Site[] = [
  [20, 26],
  [21, 29],
  [30, 26],
  [32, 26],
  [30, 29],
  [35, 29],
];

export const WEDDING_PLANS: ScenarioPlan[] = [
  {
    name: 'ridge',
    wins: true,
    trade,
    ways: { pause: MONTH },
    orders,
    answers: { rungs: 'stone', hook: 'neighbours', moulds: 'keep' },
    act(t) {
      const month = t.month();
      if (month === 0) put(t, 'winePress', 29, 18);
      if (month === 1) put(t, 'olivePress', 34, 11);
      if (month === 3) put(t, 'farmhouse', 28, 29);
      if (month === 6) {
        put(t, 'well', 23, 16);
        put(t, 'food', 23, 12);
      }
      if (month === 10) {
        put(t, 'well', 28, 9);
        put(t, 'food', 28, 11);
      }
      const site = ridge[month - 7];
      if (site) put(t, 'plot', ...site);
      return true;
    },
  },
  {
    name: 'meadow',
    wins: true,
    trade,
    ways: { pause: MONTH },
    orders,
    answers: { rungs: 'grain', hook: 'smith', moulds: 'sell' },
    act(t) {
      const month = t.month();
      if (month === 0) put(t, 'winePress', 35, 25);
      if (month === 1) put(t, 'olivePress', 25, 25);
      if (month === 5) put(t, 'well', 22, 27);
      if (month === 8) {
        put(t, 'well', 33, 29);
        put(t, 'food', 32, 29);
      }
      const site = meadow[month - 6];
      if (site) put(t, 'plot', ...site);
      return true;
    },
  },
];

const windows: Site[] = [
  [25, 22],
  [27, 22],
  [29, 22],
  [32, 21],
  [34, 21],
  [36, 21],
];
export function readWedding(t: Town, { tool, say, task }: GuideStep) {
  if (tool === 'winePress') put(t, tool, 25, 18);
  if (tool === 'olivePress') put(t, tool, 32, 18);
  const buy = /Buy from Pisae\. Set Buy when under to (\d+)/.exec(task);
  if (buy) {
    const why = t.setTrade('pisae', 'grain', { kind: 'buy', loads: Number(buy[1]) });
    if (why) throw new Error(why);
  }
  if (task.includes('Sell to Cortona') && task.includes('Keep at home to 0')) {
    const why = t.setTrade('cortona', 'stone', { kind: 'sell', loads: 0 });
    if (why) throw new Error(why);
  }
  if (tool !== 'plot') return;
  if (say.includes('Street') && !t.state.roads[tileAt(t, 32, 24)]) {
    // Two clear tiles between each row of plants and the street for the plots.
    t.pave([
      ...Array.from({ length: 9 }, (_, i) => tileAt(t, 24 + i, 24)),
      ...Array.from({ length: 9 }, (_, i) => tileAt(t, 32 + i, 23)),
    ]);
    return;
  }
  if (task.includes('Well') && !t.buildingAt[tileAt(t, 28, 25)]) {
    put(t, 'well', 28, 25);
    put(t, 'well', 35, 24);
  }
  if (task.includes('Food shop') && !t.buildingAt[tileAt(t, 30, 25)]) {
    put(t, 'food', 30, 25);
    put(t, 'food', 36, 24);
  }
  for (const [x, y] of windows)
    if (!t.buildingAt[tileAt(t, x, y)]) {
      put(t, 'plot', x, y);
      break;
    }
}

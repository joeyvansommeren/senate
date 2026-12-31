import { tileAt } from '../../src/sim/ground';
import type { Town } from '../../src/sim/town';
import type { Kind } from '../../src/sim/types';
import type { ScenarioPlan } from './scenario';
import { TRADES } from './steward';

function add(t: Town, kind: Kind, ...places: [number, number][]) {
  for (const [x, y] of places) if (!t.buildingAt[tileAt(t, x, y)] && t.place(kind, x, y)) return true;
  return false;
}
const trade = TRADES.wheat;
const pots: NonNullable<ScenarioPlan['orders']> = [
  ['pisae', 'pottery', { kind: 'sell', loads: 2 }],
  ['pisae', 'grain', { kind: 'buy', loads: 9 }],
];

export const WATER_PLANS: ScenarioPlan[] = [
  {
    name: 'corners',
    trade,
    wins: true,
    orders: pots,
    answers: { offer: 'wait', terms: 'sell', cups: 'yard' },
    act(t) {
      // Supply the existing rows with the water already running.
      add(t, 'fountain', [17, 25], [27, 25], [27, 28]);
      return true;
    },
  },
  {
    name: 'neighbours',
    trade,
    wins: true,
    orders: [
      ['cortona', 'pottery', { kind: 'sell', loads: 1 }],
      ['pisae', 'grain', { kind: 'buy', loads: 10 }],
    ],
    answers: { offer: 'wait', terms: 'pass', cups: 'oven' },
    act(t) {
      // Bring the houses to the water. Only two fountains.
      if (!add(t, 'fountain', [17, 25], [27, 25])) add(t, 'plot', [14, 25]);
      return true;
    },
  },
  {
    name: 'channel',
    trade,
    wins: true,
    orders: pots,
    answers: { offer: 'early', terms: 'pass', cups: 'home' },
    act(t) {
      // Begin with the outlying doors. Use the extra water to fill in the middle.
      if (add(t, 'fountain', [15, 25], [28, 25], [27, 28])) return true;
      const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
      if (conduit.work!.done === 2) {
        if (!conduit.work!.running && t.month() >= 2) t.startStage(conduit.id);
      } else add(t, 'fountain', [18, 25], [23, 23], [21, 28]);
      return true;
    },
  },
  { name: 'reader', wins: true, trade, answers: {}, byGuide: true },
  {
    name: 'long walks',
    trade,
    wins: false,
    orders: pots,
    answers: { offer: 'wait', terms: 'pass', cups: 'home' },
    act(t) {
      // One fountain at each end and one in the middle. Six steps are good enough for him.
      add(t, 'fountain', [12, 25], [32, 24], [23, 23]);
      return true;
    },
  },
  { name: 'idle', trade, wins: false, answers: {}, isIdle: true },
];

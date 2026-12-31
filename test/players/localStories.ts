// The same orders as a player can give on the programme, the streets and the trade page.
import { PAVING } from '../../src/data/stone';
import { MONTH } from '../../src/data/year';
import { buildCrossing } from '../../src/sim/crossingSites';
import { doorsOf, tileAt } from '../../src/sim/ground';
import { paveWithStone } from '../../src/sim/paving';
import { setShow } from '../../src/sim/shows';
import { theatreOf } from '../../src/sim/theatre';
import type { Town } from '../../src/sim/town';
import { BEER_PLANS } from './beer';
import { RIVER_PLANS } from './highWater';
import { KNOT_PLANS } from './knot';
import { POET_PLANS } from './poet';
import type { ScenarioPlan } from './scenario';
import { TRADES } from './steward';
import { WEDDING_PLANS } from './wedding';

const idle: ScenarioPlan = { name: 'idle', trade: TRADES.wheat, answers: {}, isIdle: true };
const plain = { people: 300, staysPlain: true, wantsComfort: false, plotTurn: 2 } as const;
const cross =
  (kind: 'timberHigh' | 'ferry'): ScenarioPlan['act'] =>
  (t) => {
    if (!t.state.freePlay!.crossings?.length)
      return !!buildCrossing(t, tileAt(t, 32, 33), tileAt(t, 28, 33), kind);
    if (t.month() < 11) return false;
    if (!t.buildingAt[tileAt(t, 26, 34)]) return !!t.place('food', 26, 34);
    return settle(t, [
      [25, 31],
      [27, 31],
    ]);
  };

function settle(t: Town, plots: number[][]) {
  for (const [x, y] of plots) if (!t.buildingAt[tileAt(t, x, y)] && t.place('plot', x, y)) return true;
  return false;
}
const row = [
  [19, 25],
  [21, 25],
  [22, 22],
  [24, 22],
  [14, 25],
  [19, 27],
  [21, 27],
  [23, 27],
  [29, 27],
];

export const LOCAL_PLANS: Record<string, ScenarioPlan[]> = {
  'the-poet': [...POET_PLANS, idle],
  'the-wedding-ladder': [...WEDDING_PLANS, idle],
  'the-weight-of-a-knot': [...KNOT_PLANS, idle],
  'the-empty-chair': [...BEER_PLANS, idle],
  'her-line': [...RIVER_PLANS, idle],
  'two-hems': [
    {
      name: 'readings',
      wins: true,
      trade: TRADES.wheat,
      ways: plain,
      answers: { hem: 'weave', pie: 'keep', seam: 'now' },
      orders: [['pisae', 'grain', { kind: 'buy', loads: 10 }]],
      act(t) {
        // A small town can afford a reading even when the street would cancel.
        const dates = theatreOf(t)!.theatre!.programme;
        if (dates[1] !== 'reading') return !setShow(t, 6, 'reading');
        if (dates[2] !== 'reading') return !setShow(t, 9, 'reading');
        if (dates[3] !== 'reading') return !setShow(t, 12, 'reading');
        return settle(t, [
          [19, 27],
          [21, 27],
          [23, 27],
          [29, 27],
        ]);
      },
    },
    {
      name: 'company',
      wins: true,
      trade: { name: 'stage', food: ['farm', 'pigs', 'beans'], earns: ['kiln', 'kiln'] },
      ways: { ...plain, people: 360 },
      answers: { hem: 'dye', pie: 'send', seam: 'later' },
      act(t) {
        const dates = theatreOf(t)!.theatre!.programme;
        if (dates[1] === 'nothing') return !setShow(t, 6, 'mime');
        if (dates[0] === 'nothing') return !setShow(t, 3, 'play');
        if (dates[3] === 'street') return !setShow(t, 12, 'reading');
        return settle(t, [
          [14, 25],
          [24, 22],
          [17, 27],
          [19, 27],
        ]);
      },
    },
    idle,
  ],
  'the-white-oar': [
    {
      name: 'washers',
      wins: true,
      trade: TRADES.wheat,
      ways: { pause: MONTH },
      answers: { beam: 'sell', share: 'feed' },
      orders: [
        ['mediolanum', 'grain', { kind: 'buy', loads: 11 }],
        ['mediolanum', 'fish', { kind: 'sell', loads: 0 }],
      ],
      act(t) {
        // Let the two landings fish first. One winter's dust pays the bill in June.
        if (t.month() === 6 && !t.place('goldWasher', 97, 55)) throw Error('No hut at the stream');
        if (t.month() === 12) {
          const hut = t.state.blds.find((b) => b.kind === 'goldWasher')!;
          t.remove(hut.y * t.map.size + hut.x);
        }
        return true;
      },
    },
    {
      name: 'fishers',
      wins: true,
      trade: TRADES.fish,
      ways: { pause: MONTH },
      answers: { beam: 'keep', share: 'save' },
      orders: [
        ['mediolanum', 'grain', { kind: 'buy', loads: 8 }],
        ['mediolanum', 'fish', { kind: 'sell', loads: 1 }],
      ],
      act(t) {
        // Diversify supper rather than emptying the landing for every sale.
        if (t.month() === 3) {
          const why = t.setTrade('clavenna', 'beans', { kind: 'buy', loads: 3 });
          if (why) throw Error(why);
        }
        return true;
      },
    },
    idle,
  ],
  'the-island-cart': [
    {
      name: 'bridge',
      wins: true,
      act: cross('timberHigh'),
      trade: { name: 'pots', food: ['farm', 'landing'], earns: ['kiln', 'kiln', 'kiln'] },
      ways: { ...plain, people: 410, sells: false },
      answers: { wheel: 'wheels', bill: 'pay' },
      orders: [
        ['pisae', 'pottery', { kind: 'sell', loads: 0 }],
        ['cortona', 'grain', { kind: 'buy', loads: 10 }],
      ],
      paysFrom: 18,
      keeps: 250,
    },
    {
      name: 'ferry',
      wins: true,
      act: cross('ferry'),
      trade: { name: 'boats', food: ['landing', 'landing', 'landing'], earns: ['sheep', 'landing'] },
      ways: { ...plain, people: 380, sells: false },
      answers: { wheel: 'step', bill: 'wait' },
      orders: [
        ['pisae', 'fish', { kind: 'sell', loads: 0 }],
        ['pisae', 'wool', { kind: 'sell', loads: 0 }],
        ['cortona', 'grain', { kind: 'buy', loads: 10 }],
      ],
      paysFrom: 25,
      keeps: 300,
    },
    idle,
  ],
  'the-doorstones': [
    {
      name: 'row',
      wins: true,
      trade: { name: 'pots', food: ['farm', 'pigs'], earns: ['kiln', 'kiln'] },
      ways: { ...plain, people: 380 },
      answers: { marks: 'leave', shared: 'bake', keysBack: 'early', work: 'pay' },
      orders: [['pisae', 'grain', { kind: 'buy', loads: 10 }]],
      act(t) {
        if (settle(t, row)) return true;
        // Pave in pairs as whole loads arrive, starting at the gate end of the row.
        for (let x = 14; x <= 30; x += 2)
          if (t.state.roads[tileAt(t, x, 24)] !== PAVING.level)
            return paveWithStone(t, [tileAt(t, x, 24), tileAt(t, x + 1, 24)]);
        return false;
      },
    },
    {
      name: 'doors',
      wins: true,
      trade: TRADES.wheat,
      ways: { ...plain, people: 340, sells: false },
      answers: { marks: 'sell', shared: 'wait', keysBack: 'stay', work: 'food' },
      orders: [
        ['pisae', 'grain', { kind: 'buy', loads: 10 }],
        ['cortona', 'stone', { kind: 'sell', loads: 1 }],
      ],
      act(t) {
        // Use the stone only at doors. Sell the blocks we no longer need.
        if (settle(t, row)) return true;
        for (const home of t.state.blds) {
          if (home.kind !== 'plot' || !home.live) continue;
          const doors = doorsOf(t, home);
          if (doors.length && !doors.some((d) => t.state.roads[d] === PAVING.level))
            return paveWithStone(t, [doors[0]]);
        }
        return false;
      },
    },
    idle,
  ],
};

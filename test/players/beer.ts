// Each order is available on the farmhouse, the street, or the trade page.
import { MONTH } from '../../src/data/year';
import { placePiece } from '../../src/sim/beautyBuildings';
import { restOf, sowFields } from '../../src/sim/fields';
import { tileAt, whyNot } from '../../src/sim/ground';
import type { Town } from '../../src/sim/town';
import type { GuideStep, Kind } from '../../src/sim/types';
import type { ScenarioPlan } from './scenario';

function put(t: Town, kind: Kind, x: number, y: number) {
  if (!t.place(kind, x, y)) throw Error(`${kind} ${x},${y}: ${whyNot(t, kind, x, y)}`);
}
function field(t: Town, barley: number) {
  const farm = t.listOf('farmhouses', ['farmhouse'])[0];
  // Divide one field before sowing. The page player cannot see the farm's new capacity between strokes.
  const tiles = restOf(t, farm.id, 'barley');
  if (!sowFields(t, 'barley', tiles.slice(0, barley)) || !sowFields(t, 'millet', tiles.slice(barley)))
    throw Error('Cannot sow both crops');
}
function bench(t: Town, x: number, y: number) {
  if (!placePiece(t, 'bench', tileAt(t, x, y))) throw Error(`No bench at ${x},${y}`);
}
function oldStreet(t: Town) {
  bench(t, 107, 66);
  bench(t, 113, 66);
}
function farmStreet(t: Town) {
  if (!t.pave(Array.from({ length: 13 }, (_, i) => tileAt(t, 102 + i, 76)))) throw Error('No farm street');
  put(t, 'well', 107, 77);
  for (const x of [104, 108]) for (const y of [74, 77]) put(t, 'plot', x, y);
  put(t, 'food', 106, 75);
  bench(t, 107, 75);
}

const trade = { name: 'grain', food: [], earns: [] };
export const BEER_PLANS: ScenarioPlan[] = [
  {
    name: 'fields',
    wins: true,
    trade,
    ways: { pause: MONTH },
    answers: { street: 'edge', wool: 'feed', chair: 'mind' },
    orders: [['mediolanum', 'grain', { kind: 'buy', loads: 8 }]],
    act(t) {
      if (!t.month()) field(t, 18);
      if (t.month() === 2) farmStreet(t);
      if (t.month() === 4) put(t, 'brewhouse', 110, 77);
      if (t.month() === 12) {
        const why = t.setTrade('clavenna', 'beans', { kind: 'buy', loads: 3 });
        if (why) throw Error(why);
      }
      return true;
    },
  },
  {
    name: 'neighbours',
    wins: true,
    trade,
    ways: { pause: MONTH },
    answers: { street: 'old', wool: 'later', chair: 'guest' },
    orders: [['mediolanum', 'grain', { kind: 'buy', loads: 5 }]],
    act(t) {
      if (!t.month()) field(t, 12);
      if (t.month() === 2) put(t, 'brewhouse', 117, 68);
      if (t.month() === 5) oldStreet(t);
      return true;
    },
  },
];

// As in the other guide readings, the reader knows where the clear spaces are.
export function readBeer(t: Town, { say, task, tool, good }: GuideStep) {
  const sow = /sow (\d+) tiles of Barley for the old street/.exec(say);
  if (sow && task.includes('then Millet')) field(t, Number(sow[1]));
  const buy = /Buy from (Mediolanum|Clavenna)\. Set Buy when under to (\d+)/.exec(task);
  if (buy && good) {
    const partner = buy[1] === 'Mediolanum' ? 'mediolanum' : 'clavenna';
    const why = t.setTrade(partner, good, { kind: 'buy', loads: Number(buy[2]) });
    if (why) throw Error(why);
  }
  if (tool === 'brewhouse') put(t, 'brewhouse', 117, 68);
  if (tool === 'bench') bench(t, 107, 66);
}

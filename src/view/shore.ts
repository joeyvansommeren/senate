// People who stand in the water, the traps of a weir from bank to bank, and what the buildings of the shore look like in each month.

import { tileHash } from '../data/hash';
import { OYSTERS, WADERS_SHOWN } from '../data/shore';
import { MONTH } from '../data/year';
import { today } from '../sim/calendar';
import { catchPart, flatsOf, isShoreTime, isThin, stockOfWork } from '../sim/shore';
import { weirLine } from '../sim/shoreSide';
import { windNow } from '../sim/storm';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { snowNow } from '../sim/weather';
import { groundAt, headingTo } from './camera';
import { isNear, place } from './life';
import type { View } from './view';

/** Which side of the picture of a weir: its river runs along y in the model. */
export const weirSide = (t: Town, b: Pick<Bld, 'x' | 'y'>) => (weirLine(t, b.x, b.y)?.alongX ? 1 : 0);

/** The pans by the month: rain, the first water, drying, white, and the heaps. */
const PANS = [5, 5, 5, 1, 1, 2, 3, 4, 4, 5, 5, 5];
/** The number in the name of the picture. "isHeld": it is in the hand, and shows what it will be. */
export function shoreStage(
  t: Town,
  b: Partial<Bld> & Pick<Bld, 'kind'>,
  isHeld: boolean,
): number | undefined {
  const all = (good: 'fish' | 'shellfish' | 'sauce') => b.stock?.[good] ?? 0;
  switch (b.kind) {
    case 'shorehut':
      return isHeld ? 2 : all('shellfish') >= 30 ? 3 : all('shellfish') >= 8 ? 2 : 1;
    case 'oysterbed':
      return isHeld ? 2 : (b.grown ?? 0) >= OYSTERS.months ? 3 : (b.grown ?? 0) >= 2 ? 2 : 1;
    case 'weir':
      return all('fish') >= 10 && isShoreTime(t, 'weir') ? 2 : 1;
    case 'pans': {
      if (isHeld) return 4;
      // Nobody rakes: the sea stands in it.
      const stage = PANS[today(t).month - 1];
      return stage < 5 && !b.staffed ? 1 : stage;
    }
    case 'sauceyard':
      return isHeld ? 2 : all('sauce') >= 20 ? 3 : b.staffed && all('fish') ? 2 : 1;
  }
}

/** What they do, how many pictures it has, and milliseconds of each. */
const DOES = [
  ['rake_wade', 6, 330],
  ['feel_wade', 4, 600],
  ['oyster_wade', 4, 420],
] as const;
/** They look for another place so often. */
const STAYS = MONTH / 2;

export function drawShore(v: View, t: Town) {
  // While snow lies they gather from the bank, and nobody sees that from here.
  if (snowNow(t)) return drawWeirs(v, t);
  let shown = 0;
  for (const b of t.listOf('shorehut', ['shorehut'])) {
    if (shown >= WADERS_SHOWN.town) break;
    const stock = stockOfWork(t, b);
    if (b.site || !b.staffed || !stock || !isShoreTime(t, 'shorehut') || windNow(t)) continue;
    // They stay at home while the water rests.
    if ((!b.takes && isThin(t, stock.tile)) || !catchPart(t, stock.tile)) continue;
    if (!isNear(v, t, b.x + 1, b.y + 1, 10)) continue;
    const flats = flatsOf(t, b);
    const turn = Math.floor(t.state.tick / STAYS);
    for (let i = 0; i < Math.min(WADERS_SHOWN.hut, WADERS_SHOWN.town - shown); i++) {
      const chance = tileHash(b.id * 7 + i * 13, turn + i);
      const tile = flats[(chance + Math.floor((i * flats.length) / WADERS_SHOWN.hut)) % flats.length];
      const [x, y] = [(tile % t.map.size) + 0.5, Math.floor(tile / t.map.size) + 0.5];
      const [who, pictures, time] = DOES[i % DOES.length];
      const pose = Math.floor(v.life.clock / time + chance) % pictures;
      const heading = headingTo(v, (chance >>> 3) % 2 ? 1 : -1, 0);
      place(v, t, `wader ${b.id} ${i}`, `P${who}_${pose}_${heading}`, { x, y, up: groundAt(t, x, y) });
    }
    shown += WADERS_SHOWN.hut;
  }
  drawWeirs(v, t);
}

/** The picture is two tiles wide. The rest of the river gets the same fence once more. */
function drawWeirs(v: View, t: Town) {
  for (const b of t.listOf('weir', ['weir'])) {
    const line = weirLine(t, b.x, b.y);
    if (b.site || !line || !isNear(v, t, b.x + 1, b.y + 1, 6)) continue;
    const own = line.alongX ? b.y : b.x;
    const last = line.from + line.width - 2;
    const starts = Array.from({ length: Math.ceil(line.width / 2) }, (_, i) =>
      Math.min(last, line.from + 2 * i),
    );
    for (const at of starts) {
      if (at === own) continue;
      const [x, y] = line.alongX ? [b.x + 1, at + 1] : [at + 1, b.y + 1];
      const name = `weir_1_0_${(weirSide(t, b) + v.turn) % 4}`;
      place(v, t, `weir ${b.id} ${at}`, name, { x, y, up: groundAt(t, b.x, b.y), shade: `${name}_s` });
    }
  }
}

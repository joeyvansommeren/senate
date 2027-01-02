import { sidesOf } from '../data/footprint';
import { FACT } from '../data/text/screen';
import { stillHungry } from '../sim/doorShop';
import { waitOf } from '../sim/goods';
import { homesOf } from '../sim/hawkers';
import { sellsFood } from '../sim/market';
import { foodsOf } from '../sim/meals';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { groupOf } from '../ui/groups';
import { LEVEL, project } from './camera';
import type { Lens, View } from './view';

export type Service = 'labour' | 'meals' | 'worship';
export const isService = (lens: Lens): lens is Service =>
  lens === 'labour' || lens === 'meals' || lens === 'worship';
type Sign = { b: Bld; mark: string; words: string };
/** One pass over active rounds. The dots count food families actually eaten, not goods on a shelf. */
export function serviceSigns(t: Town, lens: Service) {
  const signs: Sign[] = [];
  const { blds } = t.state;
  const fed = new Set(
    lens === 'meals'
      ? blds
          .filter((b) => sellsFood(b) && b.staffed && !b.site && !b.paused)
          .flatMap((shop) => homesOf(t, shop))
      : [],
  );
  const reasons = new Map<string, number>();
  for (const b of blds) {
    if (lens === 'labour') {
      if (groupOf(b.kind) !== 'work') continue;
      const { text, why } = waitOf(t, b);
      if (b.site || why === 'rest' || why === 'enough' || b.paused)
        signs.push({ b, mark: 'Ⅱ', words: text || FACT.rest });
      else if (!text) signs.push({ b, mark: '✓', words: FACT.runs });
      else {
        if (!reasons.has(text)) reasons.set(text, reasons.size + 1);
        signs.push({ b, mark: `!${reasons.get(text)}`, words: text });
      }
    } else if (b.kind === 'plot' && b.live) {
      if (lens === 'worship')
        signs.push(
          b.at.shrine === undefined
            ? { b, mark: '×', words: FACT.shrine }
            : { b, mark: '✓', words: FACT.served },
        );
      else
        signs.push(
          stillHungry(b)
            ? { b, mark: '!', words: FACT.hungry }
            : !fed.has(b)
              ? { b, mark: '×', words: FACT.miss }
              : { b, mark: String(foodsOf(b)), words: FACT.reach(foodsOf(b)) },
        );
    }
  }
  return signs;
}
export function drawService(v: View, t: Town, lens: Service) {
  const pen = v.layers.drinking;
  for (const { b, mark } of serviceSigns(t, lens)) {
    const [w, h] = sidesOf(b);
    const [x, y] = project(v, t, b.x + w / 2, b.y + h / 2, t.map.height[b.y * t.map.size + b.x] * LEVEL);
    const color = mark === '×' || mark.startsWith('!') ? 0x873d33 : 0x214f65;
    pen.circle(x, y, 13).fill(0xfbf5e4).stroke({ color, width: 2 });
    const stroke = { color, width: 3 };
    if (mark === '✓')
      pen
        .moveTo(x - 7, y)
        .lineTo(x - 2, y + 5)
        .lineTo(x + 7, y - 6)
        .stroke(stroke);
    else if (mark === '×')
      pen
        .moveTo(x - 6, y - 6)
        .lineTo(x + 6, y + 6)
        .moveTo(x + 6, y - 6)
        .lineTo(x - 6, y + 6)
        .stroke(stroke);
    else if (mark === 'Ⅱ')
      pen
        .rect(x - 6, y - 6, 4, 12)
        .rect(x + 2, y - 6, 4, 12)
        .fill(color);
    else {
      const bad = mark.startsWith('!');
      const dots = Number(bad ? mark.slice(1) : mark);
      if (bad)
        pen
          .rect(x - 9, y - 7, 3, 9)
          .circle(x - 7.5, y + 5, 1.8)
          .fill(color);
      if (!dots && !bad) pen.circle(x, y, 5).stroke(stroke);
      for (let i = 0; i < dots; i++) {
        const cols = bad ? 2 : 3;
        const n = Math.min(cols, dots - Math.floor(i / cols) * cols);
        pen
          .circle(
            x + (bad ? 3 : 0) + ((i % cols) - (n - 1) / 2) * 6,
            y + (Math.floor(i / cols) - (Math.ceil(dots / cols) - 1) / 2) * 6,
            2.4,
          )
          .fill(color);
      }
    }
  }
}

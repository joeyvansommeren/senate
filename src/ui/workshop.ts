// The clerk's desk. The two grains repeat at their native size. Only the rim is cut into nine parts.
import type { Good } from '../sim/types';
import { colour, materials, tile } from './materials';
import { painted } from './paint';

// The lip of a drawer. All strokes land on whole pixels.
function fittings() {
  tile('pull', 9, 14, (pen) => {
    for (let x = 0; x < 9; x++) {
      const step = Math.max(0, 5 - x);
      pen.fillStyle = colour(46);
      pen.fillRect(x, step, 1, 14 - 2 * step);
      if (x === 0 || x === 8) continue;
      pen.fillStyle = colour(x === 6 ? 21 : 18);
      pen.fillRect(x, step + 1, 1, 11 - 2 * step);
      pen.fillStyle = colour(22);
      pen.fillRect(x, step + 1, 1, 1);
    }
  });
}

export function dressWorkshop() {
  materials();
  fittings();
}

export const goodPicture = (good: Good) => painted(good);

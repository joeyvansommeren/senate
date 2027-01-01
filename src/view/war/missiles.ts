// What flies in a fight: stones, javelins and arrows. Each leaves the hand of a man whose arm is there in the picture, and comes down at one
// of those whom his band throws at. The rules know only the band, so nothing here decides who falls.
import { COLOURS } from '../../data/look';
import { LIMITS } from '../../data/war/rules';
import { BAND, type Unit } from '../../data/war/units';
import type { Town } from '../../sim/town';
import { fightOf } from '../../sim/war/battle';
import { type Point, project } from '../camera';
import { surfaceAt } from '../height';
import { isFlat } from '../plans';
import type { View } from '../view';
import { LEAVES_HAND, throwOf } from './fighters';

/** Milliseconds in the air for each tile and for the start, pixels that it rises for each tile, its length as a part of the way, and how
 * thick it is. A stone has no length. */
const FLIES: Partial<Record<Unit, { tile: number; rises: number; long: number; thick: number }>> = {
  slinger: { tile: 62, rises: 3, long: 0, thick: 2.2 },
  roadslinger: { tile: 62, rises: 3, long: 0, thick: 2.2 },
  peltast: { tile: 120, rises: 9, long: 20, thick: 2.2 },
  archer: { tile: 70, rises: 9, long: 14, thick: 1.8 },
};
const START = 120;
/** Pixels above the ground: the hand, and the chest of who is hit. */
const [HAND, CHEST] = [30, 16];

/** After the men, for it looks where they stand. */
export function drawMissiles(v: View, t: Town) {
  const f = fightOf(t);
  if (!f || f.winner !== undefined || isFlat(v)) return;
  const pen = v.walls.arrows;
  let flying = 0;
  f.bands.forEach((band, i) => {
    const kind = FLIES[band.unit];
    if (!kind || band.aim === undefined) return;
    const target = f.bands[band.aim];
    for (let n = 0; n < band.men && flying < LIMITS.arrows; n++) {
      const since = (throwOf(v, band, i * BAND + n) ?? 0) - LEAVES_HAND;
      const man = v.war.men.get(`fight ${i} ${n}`);
      const his = v.war.men.get(`fight ${band.aim} ${(n * 5 + f.seed) % Math.max(1, target.men)}`);
      if (since < 0 || !man || !his) continue;
      const tiles = Math.sqrt((his.x - man.x) ** 2 + (his.y - man.y) ** 2);
      const part = since / (START + kind.tile * tiles);
      if (part >= 1) continue;
      flying++;
      const [x0, y0] = project(v, t, man.x, man.y, (man.up ?? surfaceAt(t, man.x, man.y)) + HAND);
      const [x1, y1] = project(v, t, his.x, his.y, (his.up ?? surfaceAt(t, his.x, his.y)) + CHEST);
      const high = kind.rises * tiles;
      const point = (q: number): Point => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q - 4 * high * q * (1 - q)];
      if (!kind.long) {
        pen.circle(...point(part), kind.thick).fill(COLOURS.ink);
        continue;
      }
      const way = Math.max(1, Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2));
      pen
        .moveTo(...point(Math.max(0, part - kind.long / way)))
        .lineTo(...point(part))
        .stroke({ width: kind.thick, color: COLOURS.ink });
    }
  });
}

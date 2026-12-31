// In October two oxen and a man plough what was cut, one furrow after the other. Behind them the stubble turns to bare soil,
// tile by tile: see ploughTurn() in fieldPlants.ts.
import { today } from '../sim/calendar';
import { fieldsOf } from '../sim/fieldLand';
import { xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import { headingTo } from './camera';
import { EMPTY_YARD } from './farmyard';
import { PLOUGH_MONTH, ploughWay } from './fieldPlants';
import { surfaceAt } from './height';
import { isNear, place } from './life';
import { stateOf } from './states';
import type { View } from './view';

/** Where one field ends and the next one lies farther away, nobody sees them cross over. */
const FAR = 1.5;

/** Between which two tiles the team is now, and how far, 0 to 1. */
export function teamAt(t: Town, farm: number): { from: number; to: number; part: number } | undefined {
  const { month, part } = today(t);
  if (month !== PLOUGH_MONTH) return undefined;
  const way = ploughWay(t, fieldsOf(t, farm));
  if (way.length < 2) return undefined;
  const far = Math.min(part * way.length, way.length - 0.001);
  // In the middle of a tile it is as old as ploughTurn() says.
  const at = Math.max(0, far - 0.5);
  const i = Math.min(way.length - 2, Math.floor(at));
  return { from: way[i], to: way[i + 1], part: Math.min(1, at - i) };
}

export function drawPloughing(v: View, t: Town) {
  if (today(t).month !== PLOUGH_MONTH) return;
  for (const b of t.listOf('farmhouses', ['farmhouse'])) {
    if (b.site || EMPTY_YARD.includes(stateOf(t, b)) || !isNear(v, t, b.x, b.y, 8)) continue;
    const team = teamAt(t, b.id);
    if (!team) continue;
    const [x, y] = xyOf(t, team.from);
    const [toX, toY] = xyOf(t, team.to);
    const [dx, dy] = [toX - x, toY - y];
    if (Math.hypot(dx, dy) > FAR) continue;
    const [px, py] = [x + 0.5 + dx * team.part, y + 0.5 + dy * team.part];
    const step = Math.floor(team.part * 16) % 8;
    place(v, t, `plough ${b.id}`, `Pplough_${step}_${headingTo(v, dx, dy)}`, {
      x: px,
      y: py,
      up: surfaceAt(t, px, py),
    });
  }
}

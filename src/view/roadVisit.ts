// The town records whole steps. Between two looks the visitor walks along that same road.
import { STORY_EVERY } from '../data/story';
import { xyOf } from '../sim/ground';
import { walkingTo } from '../sim/poet';
import type { Town } from '../sim/town';
import { headingTo, type Point } from './camera';
import { surfaceAt } from './height';
import { place } from './life';
import type { View } from './view';

export function visitorPoint(t: Town, way: number[], steps: number): Point {
  const i = Math.min(Math.floor(steps), way.length - 1);
  const [x, y] = xyOf(t, way[i]);
  const [nx, ny] = xyOf(t, way[Math.min(i + 1, way.length - 1)]);
  const share = steps - i;
  return [x + 0.5 + (nx - x) * share, y + 0.5 + (ny - y) * share];
}

export function drawPoet(v: View, t: Town, part: number) {
  const book = t.state.freePlay?.scenario;
  const visit = book?.poet;
  if (!visit?.walk || book?.state !== 'open' || visit.arrived !== undefined) return;
  const { began, way } = visit.walk;
  const steps = (t.state.tick - began + part) / STORY_EVERY;
  const i = Math.floor(steps);
  if (i < 0 || i >= way.length - 1) return;
  const room = walkingTo(t, visit.walk);
  if (!room) return;
  const [x, y] = visitorPoint(t, way, steps);
  const [nextX, nextY] = xyOf(t, way[i + 1]);
  const heading = headingTo(v, nextX + 0.5 - x, nextY + 0.5 - y);
  place(v, t, `crew ${room.id} poet`, `PmanD_${Math.floor(steps * 8) % 8}_${heading}`, {
    x,
    y,
    up: surfaceAt(t, x, y),
  });
}

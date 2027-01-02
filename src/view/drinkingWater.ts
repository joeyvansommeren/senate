import { sidesOf } from '../data/footprint';
import type { Town } from '../sim/town';
import { LEVEL, project } from './camera';
import { drawService, isService } from './servicePlans';
import type { View } from './view';
import { drinkingWater } from './waterPlan';

export function drawDrinkingWater(v: View, t: Town, changed: boolean) {
  const { drinking: pen, signs } = v.layers;
  const active = v.lens === 'drinking' || isService(v.lens);
  signs.visible = !active;
  pen.visible = active;
  if (!active || !changed) return;
  pen.clear();
  if (isService(v.lens)) return drawService(v, t, v.lens);
  for (const b of t.state.blds) {
    const source = drinkingWater(t, b);
    if (!source) continue;
    const [w, h] = sidesOf(b);
    const [x, y] = project(v, t, b.x + w / 2, b.y + h / 2, t.map.height[b.y * t.map.size + b.x] * LEVEL);
    const color = source === 'dry' ? 0x873d33 : 0x214f65;
    pen.circle(x, y, 13).fill(0xfbf5e4).stroke({ color, width: 2 });
    if (source === 'fountain') {
      pen
        .moveTo(x, y - 9)
        .lineTo(x + 6, y)
        .bezierCurveTo(x + 10, y + 11, x - 10, y + 11, x - 6, y)
        .closePath()
        .fill(color);
    } else if (source === 'well') pen.circle(x, y, 6).stroke({ color, width: 3 });
    else if (source === 'pipe')
      pen
        .moveTo(x - 7, y - 5)
        .lineTo(x + 4, y - 5)
        .lineTo(x + 4, y + 7)
        .stroke({ color, width: 5 });
    else
      pen
        .moveTo(x - 6, y - 6)
        .lineTo(x + 6, y + 6)
        .moveTo(x + 6, y - 6)
        .lineTo(x - 6, y + 6)
        .stroke({ color, width: 4 });
  }
}

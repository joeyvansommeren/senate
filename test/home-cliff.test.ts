import { expect, test } from 'bun:test';
import { makeVillage } from '../src/ui/village';
import { hillBand } from '../src/view/bands';
import { depthOfBuilding } from '../src/view/buildings';
import { depthOf, groundAt } from '../src/view/camera';
import type { View } from '../src/view/view';

test('the cliff beside the title hut cannot cut through its tub or a later house', () => {
  const town = makeVillage();
  const hut = town.state.blds.find((b) => b.kind === 'plot' && b.x === 23 && b.y === 30)!;
  expect(hut.live).toBe(true);
  expect(groundAt(town, 23, 32)).toBeGreaterThan(groundAt(town, hut.x, hut.y));
  for (const turn of [0, 1, 2, 3]) {
    const view = { turn } as View;
    const middle = depthOf(view, town, hut.x + 1, hut.y + 1);
    const front = Math.max(
      ...[23.5, 24.5].flatMap((x) => [30.5, 31.5].map((y) => depthOf(view, town, x, y))),
    );
    if (!turn) expect(hillBand(depthOf(view, town, 23.5, 32.5))).toBe(hillBand(front));
    for (const q of [0, 1, 2, 3, 4]) {
      const depth = depthOfBuilding(view, town, { ...hut, q });
      expect(depth).toBeGreaterThan(hillBand(front));
      expect(depth).toBeLessThan(middle + 1); // A walker on the first street square stays in front.
      expect(depth).toBeLessThan(hillBand(front + 1));
    }
  }
});

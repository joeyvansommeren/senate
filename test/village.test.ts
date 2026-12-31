// The village behind the title: every building must find its place, also when the map or the prices change.
import { expect, test } from 'bun:test';
import { MONTH } from '../src/data/year';
import { Town } from '../src/sim/town';
import { makeVillage } from '../src/ui/village';

test('the village of the title stands complete, and lives on for a year', () => {
  const refused: string[] = [];
  const { place } = Town.prototype;
  Town.prototype.place = function (kind, x, y) {
    const b = place.call(this, kind, x, y);
    if (!b) refused.push(`${kind} ${x},${y}`);
    return b;
  };
  const village = makeVillage();
  Town.prototype.place = place;
  expect(refused).toEqual([]);

  const homes = () => village.state.blds.filter((b) => b.kind === 'plot' && b.live);
  expect(new Set(homes().map((b) => b.q))).toEqual(new Set([0, 1, 2]));
  expect(village.state.walkers.length).toBeGreaterThan(20);
  const before = homes().length;
  for (let i = 0; i < 12 * MONTH; i++) village.step();
  expect(homes().length).toBeGreaterThanOrEqual(before);
  // The temple stays half built, because that is the picture.
  expect(village.state.blds.find((b) => b.kind === 'temple')?.work?.running).toBe(true);
});

// Every man of a fight has a picture in all that he does, whatever his band is told. Without one he is gone for that moment.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { OUR_UNITS, UNITS, type Unit } from '../../src/data/war/units';
import { fightOf } from '../../src/sim/war/battle';
import { type Fight, isThere } from '../../src/sim/war/fight';
import { type Comes, lineUp } from '../../src/sim/war/line';
import { loadArt, missingSprites } from '../../src/view/art';
import { draw, newView, standInPage } from '../page-view';
import { anyOrder, readyTown, untilFight } from './war-town';

let back = () => {};
beforeAll(async () => {
  back = standInPage();
  await loadArt();
});
afterAll(() => back());

const THEIRS = (Object.keys(UNITS) as Unit[]).filter(
  (unit) => !(OUR_UNITS as readonly Unit[]).includes(unit),
);
/** So many of them fit beside each other. */
const some = (units: readonly Unit[], from: number): Comes[] => [
  ...[0, 1, 2].map((i) => ({ unit: units[(from + i) % units.length] })),
];

test('a man never does what nobody drew, whatever arms and orders he has', () => {
  const before = new Set(missingSprites);
  let seed = 1;
  const roll = (n: number) => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return (seed >>> 16) % n;
  };
  for (let round = 0; round < Math.max(OUR_UNITS.length, THEIRS.length); round++) {
    const t = readyTown();
    untilFight(t);
    const f = fightOf(t) as Fight;
    const fresh = lineUp(
      { x: f.x, y: f.y, wide: f.wide, deep: f.deep, ours: f.ours },
      round + 1,
      some(OUR_UNITS, round),
      some(THEIRS, round),
    );
    f.bands = fresh.bands.map((b, i) => ({ ...b, ...(b.side ? {} : { band: f.bands[i]?.band }) }));
    const v = newView();
    v.centre(t, f.x + f.wide / 2, f.y + f.deep / 2);
    for (let beat = 0; beat < 60 && f.winner === undefined && f.bands.some(isThere); beat++) {
      if (!roll(3)) anyOrder(t, roll);
      for (let i = 0; i < 20; i++) t.step();
      draw(v, t, 6);
    }
  }
  expect([...missingSprites].filter((name) => name.startsWith('P') && !before.has(name))).toEqual([]);
}, 120_000);

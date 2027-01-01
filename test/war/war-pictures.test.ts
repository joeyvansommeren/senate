// On a website the pictures of a theme come when the town needs them. Here every picture that a fight or a yard shows must lie in a theme
// that the town called for: then nobody waits for a picture in the middle of a fight, and no photo of the town misses one.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { WAR_KINDS } from '../../src/data/war/pieces';
import { sizeOf } from '../../src/data/war/units';
import type { Town } from '../../src/sim/town';
import { beginFight } from '../../src/sim/war/battle';
import { warOf } from '../../src/sim/war/book';
import { answerRaid, sendRaid } from '../../src/sim/war/raids';
import { chooseWar } from '../../src/sim/war/setting';
import { holdArt, loadArt, showArtOf, themesOf, waitsForArt } from '../../src/view/art';
import type { View } from '../../src/view/view';
import { add } from '../god-town';
import { draw, newView, standInPage } from '../page-view';
import { close } from './ring';
import { readyTown, untilFight, warTown } from './war-town';

let back = () => {};
beforeAll(async () => {
  back = standInPage();
  await loadArt();
});
afterAll(() => back());

/** Opens the town with all that it calls for. From then on nothing more comes. */
async function openWith(t: Town) {
  showArtOf(t);
  await holdArt(t).ready;
  const page = globalThis.pageParts!;
  const { takeSheet, unpack } = page;
  const never = () => new Promise<never>(() => {});
  Object.assign(page, { isWhole: false, takeSheet: never, unpack: never });
  return () => void Object.assign(page, { isWhole: true, takeSheet, unpack });
}
/** One look at this place from each side. */
function lookAround(v: View, t: Town, x: number, y: number) {
  for (let turn = 0; turn < 4; turn++) {
    v.rotate(t, 1);
    v.centre(t, x, y);
    draw(v, t, 2);
    if (waitsForArt()) return `turn ${turn}, tick ${t.state.tick}`;
  }
  return '';
}

/** Bands, and men on their way who are many enough to try a wall. */
function visited(): Town {
  const t = readyTown(80);
  delete warOf(t)!.coming;
  warOf(t)!.setting = 'wars';
  const [, levy] = warOf(t)!.bands;
  levy.unit = 'rider';
  Object.assign(levy, {
    men: levy.men.slice(0, sizeOf('rider')),
    arms: { shields: 8, blades: 8, horses: 8 },
  });
  return t;
}
for (const [what, answer, unit] of [
  ['a siege with a ram, ladders and stones', 'shut', 'ram'],
  ['a fight in the open with riders', 'go', 'rider'],
] as const)
  test(`${what} shows nothing that did not come with the town`, async () => {
    const t = visited();
    if (answer === 'shut') close(t);
    const raid = sendRaid(t, 1, 80, 'unpaid')!;
    raid.brings = ['ladders', 'ram', 'onager'];
    expect(answerRaid(t, answer)).toBe(true);
    const shut = await openWith(t);
    try {
      if (answer === 'shut') untilFight(t);
      else beginFight(t, warOf(t)!, raid, warOf(t)!.bands);
      expect(warOf(t)!.fight!.bands.map((one) => one.unit as string)).toContain(unit);
      const v = newView();
      let shields = 0;
      for (let i = 0; warOf(t)!.fight && i < 1500; i++) {
        t.step();
        if (i % 60) continue;
        const { x, y, wide, deep } = warOf(t)!.fight!;
        expect(lookAround(v, t, x + wide / 2, y + deep / 2)).toBe('');
        shields += [...v.life.creatures.keys()].filter((key) => key.endsWith(' shield')).length;
      }
      expect(shields).toBeGreaterThan(10);
    } finally {
      shut();
    }
  }, 60_000);

test('at peace the yards, the walls and the wool of the last war show nothing that did not come with the town', async () => {
  const { t } = warTown('raids');
  close(t);
  const places = WAR_KINDS.flatMap((kind, i) => [
    add(t, kind, 30 + 5 * (i % 4), 5 + 5 * Math.floor(i / 4), { staffed: true }),
    add(t, kind, 52 + 5 * (i % 4), 5 + 5 * Math.floor(i / 4), { site: 900 }),
  ]);
  chooseWar(t, 'peace');
  expect(warOf(t)!.setting).toBe('peace');
  expect(themesOf(t)).toContain('walls');
  const shut = await openWith(t);
  try {
    const v = newView();
    for (const { x, y } of [...places, { x: 15, y: 24 }]) expect(lookAround(v, t, x, y)).toBe('');
    for (let i = 0; i < 600; i++) t.step();
    expect(lookAround(v, t, 15, 24)).toBe('');
  } finally {
    shut();
  }
}, 60_000);

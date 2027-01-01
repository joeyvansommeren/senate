// The pictures of the great works on the card of the computer: what somebody still sees is never thrown away. The page itself is not
// here, so the paper that they are drawn on is a paper without pixels.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { ImageSource, Sprite, type Texture } from 'pixi.js';
import type { Great } from '../src/data/greatWorks';
import { loadTheme, show } from '../src/view/art';
import { artName } from '../src/view/artName';
import { GREAT_LIMITS, greatLook } from '../src/view/greatParts';
import { frontOf } from '../src/view/greatPicture';
import { forgetRace, raceBodies } from '../src/view/race';
import { SheetSource } from '../src/view/sheetBatcher';
import type { View } from '../src/view/view';
import { build, greatTown } from './great-town';

const before = ['document', 'pageParts', 'Path2D'].map(
  (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
);
let papers = 0;
/** Sheets that somebody asked for. None comes before a test sends them. */
const waiting: (() => void)[] = [];
const SHEET = () => ({ picture: { width: 1, height: 1 }, file: new Blob() });
beforeAll(() => {
  const picture = (width: number, height: number) => ({
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4),
  });
  const createElement = () => {
    papers++;
    const canvas = { width: 1, height: 1, getContext: () => pen };
    const own = {
      canvas,
      createImageData: picture,
      getImageData: (_x: number, _y: number, width: number, height: number) => picture(width, height),
    };
    const pen = new Proxy(own, { get: (one, key) => Reflect.get(one, key) ?? (() => {}) });
    return canvas;
  };
  Object.assign(globalThis, {
    document: { createElement },
    pageParts: {
      isHere: () => true,
      unpack: () => new Promise((resolve) => waiting.push(() => resolve(SHEET().picture))),
      takeSheet: () => new Promise((resolve) => waiting.push(() => resolve(SHEET()))),
    },
    Path2D: class {
      moveTo() {}
      lineTo() {}
      closePath() {}
    },
  });
});
afterAll(async () => {
  // Another test file in the same process may ask for one of these sheets, and would wait for ever.
  for (let i = 0; i < 10; i++) {
    for (const send of waiting.splice(0)) send();
    await Bun.sleep(1);
  }
  for (const [key, own] of before)
    if (own) Object.defineProperty(globalThis, key, own);
    else Reflect.deleteProperty(globalThis, key);
});
const nameOf = (kind: Great, side: number, states = greatLook({ kind })[1]) =>
  `gw-${kind}_${states}_0_${side}`;

test('a work that is still in sight keeps its picture while another one grows', async () => {
  const seen = (['circus', 'greatArch'] as const).flatMap((kind) =>
    [0, 1, 2, 3].map((side) => ({ name: nameOf(kind, side), own: show(new Sprite(), nameOf(kind, side)) })),
  );
  const gone = show(new Sprite(), nameOf('greatBronze', 0));
  const old = gone.texture;
  gone.destroy();
  const grows = new Sprite();
  for (let states = 1; states <= GREAT_LIMITS.picturesKept + 1; states++)
    show(grows, nameOf('greatTemple', 0, states));
  await new Promise((resolve) => setTimeout(resolve, 1100));
  for (const { name, own } of seen) {
    expect(own.texture.destroyed, name).toBe(false);
    expect(own.texture.source, name).not.toBeNull();
    if (name.includes('Arch')) expect(frontOf(name)?.destroyed, name).toBe(false);
  }
  expect(grows.texture.destroyed).toBe(false);
  // Nobody sees this one any more, so the card has its room back.
  expect(old.destroyed).toBe(true);
});

test('a race counts the homes once, draws each team once, and gives everything back when the town is closed', async () => {
  const loaded = loadTheme(artName('circus') as Parameters<typeof loadTheme>[0]);
  for (const send of waiting.splice(0)) send();
  await loaded;
  const { t, near } = greatTown({ homes: 30 });
  const b = Object.assign(build(t, 'store', near), { kind: 'circus', stock: {} });
  b.work = { done: 5, running: false, ticksLeft: 0, got: {} };
  b.races = { last: { tick: t.state.tick, won: 'red', homes: 20 } };
  t.rebuild(true);
  const life = { clock: 0, townTime: t.state.tick };
  const v = { life, hasSnow: false } as unknown as View;
  const figure = {};
  let scans = 0;
  const listOf = t.listOf.bind(t);
  t.listOf = (name, kinds) => {
    if (name === 'plot') scans++;
    return listOf(name, kinds);
  };
  const seen = new Set<Texture>();
  const run = () => {
    const before = papers;
    for (let i = 0; i < 400; i++) {
      life.clock = i * 16;
      life.townTime = t.state.tick + i * 2;
      for (const one of raceBodies(v, t, b, figure, 0)) seen.add(one.texture);
    }
    return papers - before;
  };
  // Four colours, eight eighths of a turn and eight steps: a picture, its cloth and two papers for each at most.
  expect(run()).toBeGreaterThan(4);
  expect(scans).toBeLessThanOrEqual(1);
  // The same laps again need no new paper.
  expect(run()).toBe(0);
  const teams = [...seen].filter(
    (one) => one.source instanceof ImageSource && !(one.source instanceof SheetSource),
  );
  expect(teams.length).toBeGreaterThan(4);
  // Another town is opened: its map has no circus, and nobody asks about this one again.
  forgetRace(figure);
  expect(teams.filter((one) => !one.destroyed)).toEqual([]);
});

// Which sheets lie on the graphics card, and for what the clock waits. The card is not here: it only remembers what it was given.
import { afterAll, afterEach, beforeAll, expect, spyOn, test } from 'bun:test';
import { Container, Sprite, type WebGLRenderer } from 'pixi.js';
import sheets from '../art/out/sheets.json';
import sprites from '../art/out/sprites.json';
import { mapOf } from '../src/data/maps';
import { Town } from '../src/sim/town';
import type { Bld, Walker } from '../src/sim/types';
import {
  giveArtTo,
  holdArt,
  loadArt,
  loadTheme,
  show,
  showArtOf,
  stepCard,
  themesOf,
  waitsForArt,
} from '../src/view/art';
import { forgetStrips, hideStrips, showStrips, showWaist } from '../src/view/strips';
import type { View } from '../src/view/view';
import { standInPage } from './page-view';

const CARD = 77;
const stage = new Container();
const world = stage.addChild(new Container());
const view = { layers: { things: world } } as unknown as View;
type OnCard = { _gpuData: Record<number, unknown> };
let back = () => {};
let now = 1e6;
let clock: { mockRestore(): void };
beforeAll(async () => {
  back = standInPage();
  Object.assign(globalThis, {
    Image: class {
      onload = () => {};
      set src(_: string) {
        queueMicrotask(() => this.onload());
      }
    },
  });
  clock = spyOn(performance, 'now').mockImplementation(() => now);
  const initSource = (source: OnCard) => {
    source._gpuData[CARD] = {};
  };
  giveArtTo({ uid: CARD, texture: { initSource } } as unknown as WebGLRenderer, stage);
  await loadArt();
});
afterAll(async () => {
  clock.mockRestore();
  // The next test file has no card. What this one still had to forget, it forgets while the page is there.
  giveArtTo();
  await Bun.sleep(1200);
  back();
});
afterEach(() => {
  for (const one of world.removeChildren()) one.destroy({ children: true });
});

const has = (s: Sprite) => CARD in (s.texture.source as unknown as OnCard)._gpuData;
/** The card draws everything that is visible, and what it draws lies on it. */
function drawAll(box: Container = stage) {
  if (!box.visible) return;
  if (box instanceof Sprite) (box.texture.source as unknown as OnCard)._gpuData[CARD] ??= {};
  for (const child of box.children) drawAll(child);
}
async function pass(seconds: number) {
  for (let i = 0; i < seconds; i++) {
    now += 1000;
    drawAll();
    stepCard(now);
    await Promise.resolve();
  }
}
const put = (name: string) => world.addChild(show(new Sprite(), name));

test('the shade of a great work that is out of sight leaves the card after a minute, and comes with its next picture', async () => {
  await loadTheme('circus' as Parameters<typeof loadTheme>[0]);
  const shade = put('gws_circus_102_0_0');
  await pass(70);
  expect(has(shade)).toBe(true);
  // A work outside the window hides its box.
  world.visible = false;
  await pass(70);
  expect(has(shade)).toBe(false);
  world.visible = true;
  await pass(1);
  expect(has(shade)).toBe(true);
});

test('the stands of a race lie in strips, and their sheet leaves the card when the race is over', async () => {
  await loadTheme('circus' as Parameters<typeof loadTheme>[0]);
  const figure = {};
  const body = show(new Sprite(), 'gwl_circus_stands_0_0');
  const cut = () => ({ depth: 1, until: Number.POSITIVE_INFINITY });
  showStrips(view, figure, [body], [0, 0], cut, 1);
  await pass(70);
  expect(has(body)).toBe(true);
  hideStrips(figure);
  await pass(70);
  expect(has(body)).toBe(false);
  forgetStrips(figure);
});

test('a garden wall is no great work: its sheet stays on the card with the house that shares it', async () => {
  await loadTheme('free');
  const wall = put('gwall_1_0_0');
  await pass(10);
  wall.destroy();
  await pass(70);
  expect(has(show(new Sprite(), 'gwall_1_0_0'))).toBe(true);
});

const free = () => new Town(mapOf('arretium-open'), 'freePlay');
test('wool and cloth on a shelf or on the way, and oxen, bring their theme without a weaver', () => {
  const asks = (change: (t: Town) => void) => {
    const t = free();
    change(t);
    return (themesOf(t) as string[]).includes('later');
  };
  const store = (stock: Bld['stock']) => (t: Town) =>
    void t.state.blds.push({ id: 1e6, kind: 'store', x: 0, y: 0, stock } as unknown as Bld);
  const walker = (one: Partial<Walker>) => (t: Town) => void t.state.walkers.push(one as Walker);
  expect(asks(() => {})).toBe(false);
  expect(asks(store({ wood: 4 }))).toBe(false);
  expect(asks(store({ wool: 4 }))).toBe(true);
  expect(asks(store({ cloth: 4 }))).toBe(true);
  expect(asks(walker({ job: 'cart', carry: 'wood', units: 4 }))).toBe(false);
  expect(asks(walker({ job: 'cart', carry: 'cloth', units: 4 }))).toBe(true);
  expect(asks(walker({ job: 'cart', carry: 'vegetables', units: 4 }))).toBe(true);
  // The ox cart lies where the last pack put it, and every town with oxen has that theme.
  const oxCart = sheets[sprites.Poxcart_0_0[0]];
  for (const one of [{ job: 'cart', carry: 'stone' }, { job: 'ox' }] as Partial<Walker>[]) {
    const t = free();
    walker(one)(t);
    expect(themesOf(t) as string[]).toContain(oxCart);
  }
});

for (const [way, name] of [
  ['over a bridge', 'god_diana_2_0_0'],
  ['through high wheat', 'brewhouse_1_0_0'],
] as const)
  test(`the clock waits for a picture that shows only in pieces, as of somebody who goes ${way}`, async () => {
    const t = free();
    showArtOf(t);
    await holdArt(t).ready;
    // From here on it is the page of the website, and this one sheet does not come.
    const page = globalThis.pageParts!;
    const { takeSheet } = page;
    Object.assign(page, { isWhole: false, takeSheet: () => new Promise(() => {}) });
    try {
      expect(waitsForArt()).toBe(false);
      const figure = {};
      const body = put(name);
      body.visible = false;
      expect(waitsForArt()).toBe(false);
      if (way === 'over a bridge')
        showStrips(view, figure, [body], [0, 0], () => ({ depth: 1, until: Number.POSITIVE_INFINITY }), 1);
      else showWaist(view, figure, [body], [0, 0], { up: 5, low: 1, high: 2 }, 1);
      expect(waitsForArt()).toBe(true);
      hideStrips(figure);
      expect(waitsForArt()).toBe(false);
      forgetStrips(figure);
    } finally {
      Object.assign(page, { isWhole: true, takeSheet });
    }
  });

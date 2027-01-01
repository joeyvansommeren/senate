// Whole pictures of whole towns, drawn by the real View on a page without pixels. What is asked here is what stands where: nobody
// can see a colour. The checks in a real browser are in tools/check-page.ts.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { type Container, type Graphics, Sprite } from 'pixi.js';
import sprites from '../art/out/sprites.json';
import { BUILDINGS } from '../src/data/buildings';
import { ARRETIUM, COMUM, mapOf } from '../src/data/maps';
import { layFarm } from '../src/sim/fields';
import { gapTo, placeProblem, tilesIn } from '../src/sim/ground';
import { burnDown } from '../src/sim/ruins';
import { Town } from '../src/sim/town';
import { makeVillage } from '../src/ui/village';
import { topOfTower } from '../src/view/aqueducts';
import { holdArt, loadArt, preparePicture, show } from '../src/view/art';
import { addDust, addHaze } from '../src/view/effects';
import { colourOfBeat } from '../src/view/people';
import type { View } from '../src/view/view';
import { craneNow, type YardLook } from '../src/view/yard';
import { aqueductTown } from './aqueduct-town';
import { bigTown } from './big-town';
import { draw, newView, standInPage } from './page-view';

let back = () => {};
beforeAll(async () => {
  back = standInPage();
  await loadArt();
});
afterAll(() => back());

const count = (box: Container): number => box.children.reduce((sum, one) => sum + 1 + count(one), 0);
/** How much hangs in each layer that moves with the camera, from back to front. */
const layersOf = (v: View) => v.world.children.map(count);
/** The ground comes in pieces, a few milliseconds of it in each picture, so a busy computer needs more of them. */
function drawAll(v: View, t: Town) {
  // No land beside the screen: how much of that is ready depends on the clock.
  v.waits = true;
  let same = 0;
  for (let i = 0, last = ''; same < 10 && i < 1000; i++) {
    draw(v, t);
    const now = layersOf(v).join();
    same = now === last ? same + 1 : 0;
    last = now;
  }
  expect(same).toBe(10);
}
const nothing = () => layersOf(newView());

/** A free town with a farmhouse and its first field, as near to the gate as it may stand. */
function farmTown() {
  const t = new Town(mapOf('arretium-open')!, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.money = 1e5;
  const { size, start } = t.map;
  for (let far = 1; far < 14; far++) for (const side of [1, -1, size, -size]) t.pave([start[1] + side * far]);
  for (let y = 1; y < size - 4; y++)
    for (let x = 1; x < size - 4; x++) {
      const farm = layFarm(t, x, y, 'wheat');
      if (farm) return { t, farm };
    }
  throw new Error('No room for a farm');
}

test('the soil of the last town does not lie on the land of the next one', async () => {
  const { t, farm } = farmTown();
  const v = newView();
  await holdArt(t).ready;
  v.centre(t, farm.x, farm.y);
  draw(v, t, 5);
  expect(v.fields.soil.children.length).toBeGreaterThan(0);
  v.reset();
  expect(layersOf(v)).toEqual(nothing());
  // The story has no fields, so nobody would clear them later.
  const story = new Town(ARRETIUM);
  await holdArt(story).ready;
  v.centre(story, farm.x, farm.y);
  draw(v, story, 5);
  expect(v.fields.soil.children).toHaveLength(0);
}, 30000);

test('the people of an ironworks stand in front of their yard, however the map is turned', async () => {
  const t = new Town(COMUM, 'freePlay');
  t.state.freePlay!.card = -1;
  t.state.money = 1e6;
  const spot = ironSpot(t);
  t.pave(gapTo(t, new Set(tilesIn(t, ...spot, BUILDINGS.ironworks.size)))!);
  const b = t.place('ironworks', ...spot)!;
  Object.assign(b, { site: 0, stock: { wood: 20 } });
  t.rebuild();
  b.staffed = true;
  const v = newView();
  await holdArt(t).ready;
  v.centre(t, b.x + 1, b.y + 1);
  for (let turn = 0; turn < 4; turn++) {
    draw(v, t, 5);
    const people = v.life.creatures.get(`ore yard ${b.id}`)!.body;
    const { box } = v.buildings.get(b.id)!;
    expect(people.parent).toBe(box.parent);
    expect([turn, people.zIndex > box.zIndex]).toEqual([turn, true]);
    v.rotate(t, 1);
  }
}, 30000);
/** The first place beside the ore in the east that a street can reach. */
function ironSpot(t: Town): [x: number, y: number] {
  for (let y = 30; y < t.map.size - 4; y++)
    for (let x = 70; x < t.map.size - 4; x++) {
      const problem = placeProblem(t, 'ironworks', x, y);
      if (problem && problem !== 'street') continue;
      if (gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS.ironworks.size)))) return [x, y];
    }
  throw new Error('No place for an ironworks');
}

test('a plant that was drawn before its sheet came leaves nothing behind when it goes', async () => {
  const page = globalThis.pageParts!;
  const { takeSheet } = page;
  let send = () => {};
  const sent = new Promise<void>((resolve) => {
    send = resolve;
  });
  let asked = false;
  page.takeSheet = async (number) => {
    asked = true;
    await sent;
    return takeSheet(number);
  };
  // The first picture of a sheet that nobody has asked for yet.
  const name = Object.keys(sprites).find((one) => {
    show(new Sprite(), one).destroy();
    return asked;
  })!;
  page.takeSheet = takeSheet;
  const living = show(new Sprite(), name);
  for (let i = 0; i < 20; i++) show(new Sprite(), name).destroy();
  send();
  await preparePicture(name, () => true);
  const { texture } = living;
  for (let i = 0; i < 20; i++) show(new Sprite(), name).destroy();
  living.destroy();
  expect(texture.destroyed).toBe(false);
  expect(texture.listenerCount('update')).toBe(0);
}, 30000);

test('a town with everything in it leaves an empty view for the next one, in every layer', async () => {
  const t = bigTown(128, 3000)!;
  const [home, shop] = (['plot', 'food'] as const).map((kind) => t.state.blds.find((b) => b.kind === kind)!);
  burnDown(t, home);
  for (let i = 0; i < 300; i++) t.step();
  const v = newView();
  await holdArt(t).ready;
  v.centre(t, shop.x, shop.y);
  const held = () => ({
    buildings: v.buildings.size,
    ruins: v.ruins.size,
    figures: v.figures.size,
    creatures: v.life.creatures.size,
    aqueducts: v.aqueducts.size,
  });
  for (let turn = 0; turn < 4; turn++) {
    for (let i = 0; i < 30; i++) {
      t.step();
      draw(v, t);
    }
    for (const [what, size] of Object.entries(held()))
      expect([turn, what, size > 0]).toEqual([turn, what, true]);
    v.rotate(t, 1);
  }
  // A building that was placed a moment ago, and a great stone that fell.
  addDust(v, [0, 0], 2, 1, 1e9);
  addHaze(v, [0, 0], 1, 1, 1e9);
  v.reset();
  for (const [what, size] of Object.entries(held())) expect([what, size]).toEqual([what, 0]);
  // Signs and lines go with the first picture of the next town. Then nothing tells that there was another one before.
  const next = new Town(ARRETIUM);
  await holdArt(next).ready;
  const fresh = newView();
  for (const one of [v, fresh]) {
    one.centre(next, 20, 20);
    one.rotate(next, (4 - one.turn) % 4);
    drawAll(one, next);
  }
  expect(layersOf(v)).toEqual(layersOf(fresh));
}, 60000);

test('the sign above a seller follows the colour of his round when an older round goes', async () => {
  const t = makeVillage();
  const v = newView();
  await holdArt(t).ready;
  v.lens = 'rounds';
  const [first] = t.state.beats;
  const mine = t.addBeat([...first.tiles].reverse())!;
  const shop = t.state.blds.find((b) => b.kind === 'goods')!;
  shop.beats = [mine.id];
  const seller = () => t.state.walkers.find((w) => w.job === 'round' && w.beat === mine.id);
  for (let i = 0; i < 6000 && !seller(); i++) t.step();
  v.centre(t, shop.x, shop.y);
  draw(v, t);
  const { id } = seller()!;
  const colour = () => {
    const plate = v.figures.get(id)!.mark!.children[0] as Graphics;
    const drawn = plate.context.instructions.find(({ action }) => action === 'stroke')!;
    return (drawn.data as { style: { color: number } }).style.color;
  };
  const before = colourOfBeat(t, mine.id);
  expect(colour()).toBe(before);
  t.dropBeat(first.id);
  expect(colourOfBeat(t, mine.id)).not.toBe(before);
  draw(v, t);
  expect(colour()).toBe(colourOfBeat(t, mine.id));
}, 30000);

test('a water tower counts as high as it is from the day on which it is ready', async () => {
  const { t, b } = aqueductTown({});
  Object.assign(b.work!, { done: 0, running: false });
  b.site = 0;
  t.rebuild();
  const v = newView();
  await holdArt(t).ready;
  v.centre(t, b.x, b.y);
  for (let done = 0; done <= 4; done++) {
    b.work!.done = done;
    t.revision++;
    draw(v, t, 3);
    expect([done, v.buildings.get(b.id)!.high]).toEqual([done, topOfTower(t, b.id)]);
  }
  expect(topOfTower(t, b.id)).toBeGreaterThan(100);
}, 30000);

test('the crane of a yard begins again in another town, also when the yard has the same number', () => {
  const look = (block: number): YardLook => ({ ...({} as YardLook), block, isWorking: true });
  const v = newView();
  // It went to the front of its block in the town of before.
  for (let clock = 1000; clock < 9000; clock += 400) craneNow(look(2), 7, clock);
  expect(craneNow(look(2), 7, 9000).step).toBe(6);
  v.reset();
  const fresh = craneNow(look(0), 8, 9400);
  expect(craneNow(look(0), 7, 9400)).toEqual(fresh);
});

// People, carts, animals and marks on hills. The findings are in docs/review/14-codex-land-review.md.
import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { HEIGHTS } from '../src/data/maps/heights';
import { tileAt, xyOf } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import { buildingUnder } from '../src/view/buildings';
import { LEVEL, project, rotate } from '../src/view/camera';
import { newCarts } from '../src/view/carts';
import { newGuests } from '../src/view/guests';
import { shapeOf, surfaceAt } from '../src/view/height';
import { newLife } from '../src/view/life';
import { edgesOf } from '../src/view/marks';
import { drawPeople, type Figure, placeOfWalker, putOnRamp, walkerUnder } from '../src/view/people';
import { roam } from '../src/view/roam';
import type { View } from '../src/view/view';

const TURNS = [0, 1, 2, 3];
/** As much of a view as the camera and the people need. */
function newView(turn = 0) {
  const world = {
    x: 0,
    y: 0,
    scale: { x: 1, y: 1 },
    position: { set: (x: number, y: number) => Object.assign(world, { x, y }) },
  };
  const view = {
    turn,
    world,
    app: { screen: { width: 1280, height: 800 } },
    lens: 'none',
    hints: {},
    chosen: {},
    figures: new Map(),
    fronts: new Map(),
    guests: newGuests(),
    carts: newCarts(),
    life: newLife(),
    speed: 1,
  };
  return view as unknown as View;
}
/** Where a place stands on the screen, "up" pixels above level 0. */
const onScreen = (v: View, t: Town, x: number, y: number, up: number) => {
  const [px, py] = project(v, t, x, y, up);
  return [v.world.x + px, v.world.y + py] as const;
};
const streets = (t: Town, tiles: [number, number][]) => t.pave(tiles.map(([x, y]) => tileAt(t, x, y)));
const line = (n: number, at: (i: number) => [number, number]) => Array.from({ length: n }, (_, i) => at(i));

/** The clay pit below the hill sends carts up the ramp of column 9 to the store. */
function hillTown() {
  const t = new Town(VALLEY, 'freePlay');
  streets(t, [
    ...line(18, (i) => [3 + i, 24]),
    ...line(13, (i) => [9, 23 - i]),
    [10, 13],
    [10, 14],
    ...line(4, (i) => [5, 23 - i]),
  ]);
  t.pause(1, true);
  expect(t.place('well', 12, 23)).not.toBeNull();
  for (const x of [10, 12, 14, 16, 18]) t.place('plot', x, 25);
  expect(t.place('claypit', 5, 18)).not.toBeNull();
  expect(t.place('store', 6, 11)).not.toBeNull();
  return t;
}

test('turning keeps the same place in the middle, also on a hill, and four turns lead back', () => {
  const t = new Town(VALLEY, 'test');
  const tile = tileAt(t, 49, 8);
  const up = t.map.height[tile] * LEVEL;
  expect(up).toBeGreaterThan(2 * LEVEL);
  const v = newView();
  const [px, py] = project(v, t, 49.5, 8.5, up);
  v.world.position.set(640 - px, 400 - py);
  const start = [v.world.x, v.world.y];
  for (let i = 0; i < 4; i++) {
    rotate(v, t, 1);
    const [x, y] = onScreen(v, t, 49.5, 8.5, up);
    expect(Math.abs(x - 640) + Math.abs(y - 400)).toBeLessThan(3);
  }
  expect([v.world.x, v.world.y]).toEqual(start);
});

test('a click on a hill does not choose the well behind it', () => {
  const t = new Town(HEIGHTS, 'test');
  t.state.money = 1e6;
  streets(t, [
    [22, 9],
    [22, 8],
  ]);
  const well = t.place('well', 23, 8)!;
  const hits = TURNS.map((turn) => {
    const v = newView(turn);
    return buildingUnder(v, t, ...onScreen(v, t, 23.5, 8.5, surfaceAt(t, 23.5, 8.5) + 14))?.id;
  });
  // The hill stands in the north-east. Codex took the picture of the well away: from two sides no pixel changed.
  expect(hits).toEqual([undefined, undefined, well.id, well.id]);
});

test('visitors stand on the ground, on their own side of a wall, and can be chosen only where you see them', () => {
  const t = new Town(VALLEY, 'freePlay');
  streets(t, [...line(8, (i) => [3 + i, 24]), ...line(11, (i) => [10, 23 - i])]);
  const well = t.place('well', 9, 13)!;
  t.place('plot', 11, 14);
  const views = TURNS.map(newView);
  let visits = 0;
  let hidden = 0;
  for (let i = 0; i < 1200; i++) {
    t.step();
    for (const w of t.state.walkers) {
      if (w.job !== 'resident' || !w.left || w.i || w.wait <= 0 || w.path[0] !== tileAt(t, 10, 13)) continue;
      visits++;
      views.forEach((v, turn) => {
        const { at, x, y } = placeOfWalker(v, t, w);
        expect(project(v, t, x, y, surfaceAt(t, x, y))[1]).toBeCloseTo(at[1], 1);
        expect(tileAt(t, Math.floor(x), Math.floor(y))).not.toBe(tileAt(t, well.x, well.y));
        // Two may stand so close together that the other one is nearer.
        const found = walkerUnder(v, t, at[0], at[1] - 14);
        if (turn === 0) expect(found).toBeDefined();
        // Close to the wall the hill covers him whole, when you look from behind it.
        else if (turn === 2 && x < 10.25) {
          hidden++;
          expect(found?.id).not.toBe(w.id);
        }
      });
    }
  }
  expect(visits).toBeGreaterThan(20);
  expect(hidden).toBeGreaterThan(10);
});

test('on a ramp the wheels, the donkey and the driver stand on the street', () => {
  const t = hillTown();
  let onRamp = 0;
  let mostApart = 0;
  for (let i = 0; i < 3000; i++) {
    t.step();
    for (const w of t.state.walkers) {
      const far = w.i + (w.wait > 0 ? 0 : w.t / 24);
      const { path } = w;
      // The straight part of the way, where the whole cart is on column 9.
      const isStraight = [-1, 0, 1, 2].every((n) => path[w.i + n] && xyOf(t, path[w.i + n])[0] === 9);
      if (w.job !== 'cart' || !isStraight || w.wait > 0) continue;
      const [, y0] = xyOf(t, path[w.i]);
      const dy = Math.sign(xyOf(t, path[w.i + 1])[1] - y0);
      const part = far - w.i;
      if (part >= 1) continue;
      const y = y0 + 0.5 + dy * part;
      const up = surfaceAt(t, 9.5, y);
      const heading = dy < 0 ? 2 : 0;
      const bodies = [0, 1, 2].map(() => ({ y: 0, skew: { y: 0 } }));
      const f = { parts: ['cart', 'donkey', 'driver'], bodies } as unknown as Figure;
      if (!putOnRamp(t, w, f, heading, far, up)) continue;
      onRamp++;
      // Heading 0 shows the cart, the driver and the donkey, from back to front. Heading 2 is the other way round.
      const [cart, driver] = heading === 0 ? [bodies[0], bodies[1]] : [bodies[2], bodies[0]];
      expect(Math.abs(up - cart.y - surfaceAt(t, 9.5, y - dy * 0.42))).toBeLessThan(3);
      expect(Math.abs(up - driver.y - surfaceAt(t, 9.5, y + dy * 0.52))).toBeLessThan(8);
      mostApart = Math.max(mostApart, Math.abs(cart.y - driver.y));
    }
  }
  expect(onRamp).toBeGreaterThan(50);
  expect(mostApart).toBeGreaterThan(10);
});

test('the line round the streets of a preview lies on the ramp', () => {
  const t = new Town(VALLEY, 'freePlay');
  streets(t, [...line(7, (i) => [3 + i, 24]), ...line(13, (i) => [9, 23 - i])]);
  const { climbs } = shapeOf(t);
  const band = new Set(line(9, (i) => [9, 11 + i]).map(([x, y]) => tileAt(t, x, y)));
  expect([...band].some((tile) => climbs[tile])).toBe(true);
  for (const turn of TURNS) {
    const v = newView(turn);
    const edges = edgesOf(v, t, band);
    // Two long sides and two ends, without a step between two tiles.
    expect(edges.length).toBe(20);
    const ends = edges.flat().map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`);
    for (const one of ends) expect(ends.filter((other) => other === one).length).toBe(2);
  }
});

test('guests and carts are forgotten when they are gone, also when nobody saw them', () => {
  const t = hillTown();
  const v = newView();
  // The screen is somewhere else.
  v.frame = { left: 1e6, right: 1e6 + 10, top: 0, bottom: 10 };
  let most = 0;
  const seen = new Set<number>();
  for (let i = 0; i < 4000; i++) {
    t.step();
    drawPeople(v, t, 0);
    const ids = [...v.guests.keys(), ...v.carts.keys()];
    for (const id of ids) seen.add(id);
    most = Math.max(most, ids.length);
    for (const id of ids) expect(t.state.walkers.some((w) => w.id === id)).toBe(true);
  }
  expect(seen.size).toBeGreaterThan(most);
});

test('an animal beside a cliff stands on the ground under its feet', () => {
  const t = new Town(VALLEY, 'test');
  const { isUneven } = shapeOf(t);
  const gait = {
    tile: 1000,
    rest: 3000,
    stays: 2,
    lane: (_: number, axis: 0 | 1, n: number) => (((n + axis) % 3) - 1) * 0.35,
  };
  let uneven = 0;
  for (let tile = 0; tile < isUneven.length; tile++) {
    if (!isUneven[tile] || tile % 3) continue;
    for (const clock of [500, 4000, 9100]) {
      const { x, y, up } = roam(t, { tiles: [tile], ways: [[tile]] }, gait, tile, 0, clock);
      expect(Math.abs(up - surfaceAt(t, x, y))).toBeLessThan(0.01);
      if (Math.abs(up - t.map.height[tile] * LEVEL) > 10) uneven++;
    }
  }
  expect(uneven).toBeGreaterThan(20);
});

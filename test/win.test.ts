// Can the test maps be won? These towns pay for everything themselves. No extra money.
import { expect, test } from 'bun:test';
import { TEST_MAPS } from '../src/data/maps/test';
import { doorsAt, inside, placeProblem, stepsAround, tileAt, tilesIn, towerReaches } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import { play, spotFinder, starWishes, twoStars, valleyLoop, way } from './towns';

type Result = ReturnType<typeof play>;

/** Tries the most promising places and tells how it went. */
function playBest<Place extends { room: number }>(places: Place[], playAt: (place: Place) => Result | null) {
  let wins = 0;
  let best: (Result & { place?: Place }) | undefined;
  for (const place of places.sort((p, q) => q.room - p.room).slice(0, 10)) {
    const result = playAt(place);
    if (!result) continue;
    if (result.when > 0) wins++;
    if (!best || result.comfort > best.comfort) best = { ...result, place };
  }
  return { wins, places: Math.min(10, places.length), best };
}

test('the valley can be won with one good loop and a little more', () => {
  const { town, wishes, area } = valleyLoop();
  const result = play(town, wishes, area, 60);
  expect(result.when, JSON.stringify(result)).toBeGreaterThan(0);
});

/** How many homes fit within 6 steps of this crossing? */
function roomAround(t: Town, x: number, y: number) {
  const near = stepsAround(t, [tileAt(t, x, y)], 6);
  const used = new Set<number>();
  let homes = 0;
  for (let b = y - 8; b < y + 8; b++)
    for (let a = x - 8; a < x + 8; a++) {
      if (placeProblem(t, 'plot', a, b)) continue;
      const tiles = tilesIn(t, a, b, 2);
      if (tiles.some((tile) => used.has(tile)) || !doorsAt(t, a, b, 2).some((door) => near.has(door)))
        continue;
      for (const tile of tiles) used.add(tile);
      homes++;
    }
  return homes;
}

test('the dry terrace can be won with two stars', () => {
  const places: { x: number; y: number; gap: number; down: number; room: number }[] = [];
  for (let y = 12; y <= 40; y += 2)
    for (let x = 6; x <= 28; x += 2)
      for (const [gap, down] of [
        [12, 0],
        [0, -12],
        [12, -6],
      ]) {
        const t = twoStars(x, y, gap, down);
        const [x2, y2] = [x + gap, y + down];
        if (!t || !towerReaches(t, x, y) || !inside(t, x2, y2) || !towerReaches(t, x2, y2)) continue;
        places.push({ x, y, gap, down, room: roomAround(t, x, y) + roomAround(t, x2, y2) });
      }
  const result = playBest(places, ({ x, y, gap, down }) => {
    const t = twoStars(x, y, gap, down)!;
    return play(t, starWishes(t, x, y, gap, down), [0, 0, 42, 42], 40);
  });
  expect(result.best!.comfort, JSON.stringify(result)).toBeGreaterThan(300);
}, 60000);

test('compare: a loop on the dry terrace', () => {
  const map = TEST_MAPS[1];
  const empty = new Town(map);
  const ring = (x: number, y: number, w: number, h: number) => {
    const tiles: number[] = [];
    for (let i = 0; i < w; i++) tiles.push(tileAt(empty, x + i, y), tileAt(empty, x + i, y + h - 1));
    for (let j = 0; j < h; j++) tiles.push(tileAt(empty, x, y + j), tileAt(empty, x + w - 1, y + j));
    return tiles;
  };
  const places: { x: number; y: number; w: number; h: number; room: number }[] = [];
  for (const [w, h] of [
    [13, 13],
    [17, 9],
    [9, 17],
  ])
    for (let y = 4; y + h < 42; y++)
      for (let x = 4; x + w < 40; x++) {
        const tiles = ring(x, y, w, h);
        const level = map.height[tiles[0]];
        if (tiles.some((tile) => map.terrain[tile] || Math.abs(map.height[tile] - level) > 1)) continue;
        const t = new Town(map);
        t.pave(tiles);
        if (!towerReaches(t, x, y) || !towerReaches(t, x + w, y + h)) continue;
        let room = 0;
        for (let b = y - 2; b < y + h + 2; b++)
          for (let a = x - 2; a < x + w + 2; a++) if (!placeProblem(t, 'plot', a, b)) room++;
        places.push({ x, y, w, h, room });
      }
  const result = playBest(places, ({ x, y, w, h }) => {
    const t = new Town(map);
    t.pave(ring(x, y, w, h));
    const link = way(t, map.start[2], tileAt(t, x, y + h - 1));
    if (!link) return null;
    t.pave(link);
    const spot = spotFinder(t, 0);
    const [right, bottom] = [x + w - 1, y + h - 1];
    const wishes = [
      spot('fountain', x, y),
      spot('store', x - 4, bottom + 2),
      spot('food', x, bottom),
      spot('shrine', x + 1, y),
      spot('goods', x, bottom),
      spot('yard', x + 2, bottom),
      spot('fountain', right, bottom),
      spot('shrine', right, bottom - 1),
      spot('watch', right, y + 2),
      spot('baths', right, y + 1),
    ];
    return play(t, wishes, [0, 0, 42, 42], 40);
  });
  // Only a comparison: a loop is allowed to lose on this map.
  console.log('terrace, one loop:', JSON.stringify(result));
}, 60000);

// Towns that the tests build. The player pays for everything himself: no extra money.

import { BUILDINGS } from '../src/data/buildings';
import { TEST_MAPS } from '../src/data/maps/test';
import { MONTH } from '../src/data/year';
import { loadOf } from '../src/sim/errands';
import {
  doorsAt,
  doorsOf,
  gapTo,
  inside,
  neighbours,
  placeProblem,
  stepsAround,
  tileAt,
  tilesIn,
  waterUsed,
  xyOf,
} from '../src/sim/ground';
import { comfortablePeople, countFloors, countPeople, hasNeed } from '../src/sim/homes';
import { betterRound } from '../src/sim/rounds';
import { countJobs, countWorkers } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';

export type Wish = [kind: Kind, x: number, y: number];
export type Area = [x0: number, y0: number, x1: number, y1: number];

export const sizeOf = (kind: Kind) => BUILDINGS[kind].size;

/** Tiles from one place to another: first left or right, then up or down. */
export function elbow(t: Town, x0: number, y0: number, x1: number, y1: number) {
  let x = x0,
    y = y0;
  const tiles = [tileAt(t, x, y)];
  while (x !== x1) {
    x += Math.sign(x1 - x);
    tiles.push(tileAt(t, x, y));
  }
  while (y !== y1) {
    y += Math.sign(y1 - y);
    tiles.push(tileAt(t, x, y));
  }
  return tiles;
}

/** Shortest buildable way, round trees and rocks. */
export function way(t: Town, from: number, to: number) {
  const before = new Map<number, number>([[from, from]]),
    queue = [from];
  for (let i = 0; i < queue.length && !before.has(to); i++)
    for (const next of neighbours(t, queue[i]))
      if (
        !before.has(next) &&
        !t.map.terrain[next] &&
        Math.abs(t.map.height[next] - t.map.height[queue[i]]) <= 1
      ) {
        before.set(next, queue[i]);
        queue.push(next);
      }
  if (!before.has(to)) return null;
  const tiles = [to];
  while (tiles[tiles.length - 1] !== from) tiles.push(before.get(tiles[tiles.length - 1])!);
  return tiles;
}

/** A simple player: a list of wishes, bought when there is money, workers and room. */
export function play(t: Town, wishes: Wish[], area: Area, months: number, eachMonth?: () => void) {
  const todo = [...wishes];
  let when = -1;
  for (let i = 0; i < months * MONTH; i++) {
    if (i % 60 === 0) {
      const idle = countWorkers(t) - countJobs(t);
      const dry = t.state.blds.filter((b) => b.kind === 'plot' && !hasNeed(t, b, 'water')).length;
      if (todo.length && t.state.money > 150) {
        const [kind, x, y] = todo[0];
        if (idle >= BUILDINGS[kind].jobs || !countFloors(t)) {
          const problem = placeProblem(t, kind, x, y);
          if (!problem) {
            t.place(kind, x, y);
            todo.shift();
          } else if (problem !== 'money') todo.shift();
        }
      }
      const wet = new Set<number>();
      for (const b of t.state.blds)
        if ((b.kind === 'well' && loadOf(t, b.id) < 7) || (b.kind === 'fountain' && loadOf(t, b.id) < 80))
          for (const tile of stepsAround(t, doorsOf(t, b), 6).keys()) wet.add(tile);
      const reserved = (x: number, y: number) =>
        todo.some(([k, a, b]) => a < x + 2 && b < y + 2 && a + sizeOf(k) > x && b + sizeOf(k) > y);
      let plots = 0;
      if (dry < 3 && t.state.money > 60)
        for (let y = area[1]; y <= area[3] && plots < 2; y++)
          for (let x = area[0]; x <= area[2] && plots < 2; x++)
            if (
              !placeProblem(t, 'plot', x, y) &&
              doorsAt(t, x, y, 2).some((q) => wet.has(q)) &&
              !reserved(x, y)
            ) {
              t.place('plot', x, y);
              plots++;
            }
      if (i % 600 === 0)
        for (const b of t.state.beats) {
          const better = betterRound(t, b);
          if (better) t.changeBeat(b.id, better);
        }
    }
    t.step();
    if (eachMonth) {
      if ((i + 1) % MONTH === 0) eachMonth();
    } else if (t.state.won) {
      when = t.state.won / MONTH;
      break;
    }
  }
  return {
    when,
    comfort: comfortablePeople(t),
    people: countPeople(t),
    money: Math.round(t.state.money),
    water: waterUsed(t),
    todo: todo.length,
  };
}

/** The wet valley with one good loop. */
export function valleyLoop(): { town: Town; wishes: Wish[]; area: Area } {
  const t = new Town(TEST_MAPS[0]);
  t.pave(elbow(t, 3, 20, 10, 20));
  t.pave(elbow(t, 10, 14, 24, 14));
  t.pave(elbow(t, 24, 14, 24, 24));
  t.pave(elbow(t, 24, 24, 10, 24));
  t.pave(elbow(t, 10, 24, 10, 14));
  const wishes: Wish[] = [
    ['well', 11, 19],
    ['store', 5, 21],
    ['food', 9, 21],
    ['fountain', 11, 15],
    ['shrine', 11, 18],
    ['goods', 9, 19],
    ['yard', 8, 23],
    ['fountain', 23, 15],
    ['shrine', 18, 15],
    ['fountain', 23, 23],
    ['fountain', 11, 23],
    ['shrine', 18, 23],
    ['shrine', 23, 19],
    ['watch', 8, 16],
    ['baths', 15, 15],
  ];
  return { town: t, wishes, area: [8, 12, 26, 27] };
}

/** The streets of two stars on the dry terrace: one at x, y and one a little further. Null if there is no way. */
export function twoStars(x: number, y: number, gap: number, down: number) {
  const t = new Town(TEST_MAPS[1]),
    x2 = x + gap,
    y2 = y + down;
  const a = way(t, t.map.start[2], tileAt(t, x, y)),
    b = way(t, tileAt(t, x, y), tileAt(t, x2, y2));
  if (!a || !b) return null;
  const arms = (cx: number, cy: number) => {
    const tiles: number[] = [];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      for (let k = 0; k <= 6; k++) {
        const ax = cx + dx * k,
          ay = cy + dy * k,
          tile = tileAt(t, ax, ay);
        if (
          !inside(t, ax, ay) ||
          t.map.terrain[tile] ||
          t.map.height[tile] !== t.map.height[tileAt(t, cx, cy)]
        )
          break;
        tiles.push(tile);
      }
    return tiles;
  };
  t.pave(a);
  t.pave(b);
  t.pave(arms(x, y));
  t.pave(arms(x2, y2));
  return t;
}

/** Finds free places close to a point, and remembers what is already promised. */
export function spotFinder(t: Town, nearest: number) {
  const taken: number[] = [];
  return (kind: Kind, cx: number, cy: number): Wish => {
    for (let r = nearest; r < 9; r++)
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r || placeProblem(t, kind, cx + i, cy + j)) continue;
          const tiles = tilesIn(t, cx + i, cy + j, sizeOf(kind));
          if (tiles.some((q) => taken.includes(q))) continue;
          taken.push(...tiles);
          return [kind, cx + i, cy + j];
        }
    return [kind, -1, -1];
  };
}

/** What the player buys for two stars, in this order. */
export function starWishes(t: Town, x: number, y: number, gap: number, down: number): Wish[] {
  const x2 = x + gap,
    y2 = y + down,
    spot = spotFinder(t, 1);
  const middleX = Math.round((x + x2) / 2),
    middleY = Math.round((y + y2) / 2);
  const fountain1 = spot('fountain', x, y),
    shrine1 = spot('shrine', x, y);
  const fountain2 = spot('fountain', x2, y2),
    shrine2 = spot('shrine', x2, y2);
  const baths = spot('baths', middleX, middleY),
    watch = spot('watch', middleX, middleY),
    yard = spot('yard', middleX, middleY);
  const food1 = spot('food', x, y),
    goods1 = spot('goods', x, y),
    food2 = spot('food', x2, y2),
    goods2 = spot('goods', x2, y2);
  const store = spot('store', Math.max(4, x - 7), Math.min(40, Math.round((y + 34) / 2)));
  return [fountain1, store, food1, shrine1, goods1, yard, fountain2, food2, shrine2, goods2, watch, baths];
}

/** The nearest free place to the gate, joined to it. */
export function near(t: Town, kind: Kind, isGood: (x: number, y: number) => boolean = () => true): Bld {
  const [gx, gy] = xyOf(t, t.map.gate);
  for (let r = 1; r < t.map.size; r++)
    for (let y = Math.max(0, gy - r); y <= Math.min(t.map.size - 1, gy + r); y++)
      for (let x = Math.max(0, gx - r); x <= Math.min(t.map.size - 1, gx + r); x++) {
        if (Math.max(Math.abs(x - gx), Math.abs(y - gy)) !== r || !isGood(x, y)) continue;
        const why = placeProblem(t, kind, x, y);
        if (why && why !== 'street') continue;
        const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)));
        if (!gap || (gap.length && !t.pave(gap))) continue;
        const b = t.place(kind, x, y);
        if (b) return Object.assign(b, { site: 0 });
      }
  throw new Error(`no place for ${kind}`);
}

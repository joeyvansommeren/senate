import { expect, test } from 'bun:test';
import sprites from '../art/out/sprites.json';
import { tileAt } from '../src/sim/ground';
import type { Town } from '../src/sim/town';
import type { Walker } from '../src/sim/types';
import { type AqueductPlan, IN_HAND, lineOf, lookOf, STAGE } from '../src/view/aqueductPlan';
import { shadeRows } from '../src/view/aqueductShade';
import { HALF_WALL, partsOf, towerParts } from '../src/view/aqueducts';
import { placeOfBoat } from '../src/view/boats';
import { depthOf, project } from '../src/view/camera';
import { allOver, hitsPier } from '../src/view/underDeck';
import { archNear, cutAt } from '../src/view/underLine';
import type { View } from '../src/view/view';
import { aqueductTown, corners } from './aqueduct-town';
import { playWith } from './switches';

playWith({ bigTown: true });

const TURNS = [0, 1, 2, 3];
const looking = (turn: number) =>
  ({ turn, world: { x: 0, y: 0, scale: { x: 1, y: 1 } }, fronts: new Map() }) as unknown as View;
const namesOf = (t: Town, plan: AqueductPlan, turn: number) => {
  const line = lineOf(t, plan);
  const names = line.links.flatMap((link) => partsOf(looking(turn), t, plan, line, link));
  const tower = TURNS.flatMap((street) => towerParts(looking(turn), t, plan, line, street).parts);
  return [...names, ...tower].map(({ name }) => name);
};
/** Water and drops have more pictures than the first one. */
const framesOf = (name: string) =>
  /^aqwater/.test(name)
    ? [1, 2, 3, 4].map((n) => name.replace('_1_', `_${n}_`))
    : /^aqleak/.test(name)
      ? [1, 2, 3].map((n) => name.replace('_1_', `_${n}_`))
      : [name];

test('every stage, height, corner and side has all its pictures', () => {
  const missing = new Set<string>();
  for (const way of [1, -1])
    for (const isTurned of [false, true]) {
      const { t, plan } = aqueductTown({ way, isTurned });
      const states: Partial<AqueductPlan>[] = [0, 1, 2, 3, 4].flatMap((done) => [
        { done, part: undefined },
        ...[0, 0.15, 0.4, 0.55, 0.8, 0.99].map((part) => ({ done, part })),
      ]);
      const gaps = plan.line.map((_, broken) => ({ done: 5, part: undefined, broken }));
      for (const state of [...states, { done: 5, part: undefined }, ...gaps])
        for (const turn of TURNS)
          for (const name of namesOf(t, { ...plan, ...state }, turn).flatMap(framesOf))
            if (!(name in sprites)) missing.add(name);
    }
  expect([...missing]).toEqual([]);
});

test('the channel lies on one level from the spring to the tower', () => {
  const { t, plan } = aqueductTown({});
  const line = lineOf(t, { ...plan });
  const ups = line.links.slice(1).map((link) => {
    const parts = partsOf(looking(0), t, { ...plan, done: 5 }, line, link);
    return Math.max(
      ...parts.filter(({ name }) => /^aq(top|ground|bend_1|groundbend)/.test(name)).map(({ up }) => up),
    );
  });
  // A low channel is drawn from the ground on, an arch from one level lower.
  const channel = line.links.slice(1).map(({ lift }, i) => ups[i] + (lift ? 36 : 0));
  expect(new Set(channel).size).toBe(1);
  expect(line.links.filter(({ isBend }) => isBend)).toHaveLength(corners);
});

test('the work goes from the spring to the town, and never back', () => {
  const { t, plan } = aqueductTown({});
  const line = lineOf(t, plan);
  const rank = { none: 0, pegs: 1, trench: 2, rising: 3, ready: 4 };
  let before = line.links.map(() => 0);
  for (let done = 0; done < 5; done++)
    for (let part = 0; part <= 1; part += 0.02) {
      const now = line.links.map((link) => {
        const look = lookOf({ ...plan, done, part }, line, link);
        return (
          rank[look.is] +
          (look.is === 'rising' ? look.levels / 10 : 0) +
          (look.is === 'ready' && look.isTwin ? 1 : 0)
        );
      });
      now.forEach((value, i) => {
        expect(value).toBeGreaterThanOrEqual(before[i]);
      });
      // Only some arches are in hand at the same time.
      expect(now.filter((value) => value >= 3 && value < 4).length).toBeLessThanOrEqual(IN_HAND + 1);
      before = now;
    }
  expect(line.links.slice(1).every((link) => lookOf({ ...plan, done: 5 }, line, link).is === 'ready')).toBe(
    true,
  );
});

test('who goes through an arch comes after the far half and before the near half, a cart also in between', () => {
  const { t, plan } = aqueductTown({});
  const line = lineOf(t, plan);
  const street = line.links.find(({ tile }) => t.state.roads[tile])!;
  const [mx, my] = [street.x + 0.5, street.y + 0.5];
  for (const turn of TURNS) {
    const v = looking(turn);
    const row = depthOf(v, t, mx, my);
    for (const lane of [-0.24, 0, 0.24])
      for (let far = -1.4; far <= 1.4; far += 0.1) {
        const [x, y] = street.way[0] ? [mx + lane, my + far] : [mx + far, my + lane];
        const link = archNear(t, x, y, 1);
        expect(link).toBe(street);
        const cut = cutAt(v, t, street, x, y);
        const [px] = project(v, t, x, y);
        const isNearer = depthOf(v, t, mx - street.way[1], my + street.way[0]) > row;
        const across = street.way[0] ? far : -far * street.way[1];
        const nearer = isNearer ? across : -across;
        if (Math.abs(Math.abs(nearer) - HALF_WALL) < 0.03) continue;
        const { depth } = cut(px);
        if (nearer < -HALF_WALL) expect(depth).toBeLessThan(row - HALF_WALL);
        else if (nearer > HALF_WALL) expect(depth).toBeGreaterThan(row + HALF_WALL);
        else expect(depth).toBe(row);
      }
  }
});

test('a barge goes through the middle of an arch and never through a pier', () => {
  const { t, plan, river } = aqueductTown({});
  expect(allOver(t).filter(({ isBridge }) => !isBridge)).toHaveLength(1);
  const v = looking(0);
  for (const x of river)
    for (const goal of river) {
      const line = lineOf(t, plan).links.find((link) => link.x === x)!;
      const path: number[] = [];
      for (let y = line.y - 7; y <= line.y; y++) path.push(tileAt(t, x, y));
      const way = Math.sign(goal - x);
      for (let a = x; a !== goal; a += way) path.push(tileAt(t, a + way, line.y));
      for (let y = line.y + 1; y < line.y + 8; y++) path.push(tileAt(t, goal, y));
      for (let i = 0; i < path.length - 1; i++)
        for (let ticks = 0; ticks < 24; ticks += 4) {
          const w = {
            id: 1,
            job: 'barge',
            bld: 0,
            path,
            i,
            t: ticks,
            wait: 0,
            units: 0,
          } as unknown as Walker;
          const place = placeOfBoat(v, t, w, 0);
          expect(hitsPier(t, place.x, place.y, place.heading % 2 === 1, 1.05, 0.3)).toBe(false);
        }
    }
});

test('the sun shines through the arches, and a line without work throws no shade', () => {
  const { t, plan } = aqueductTown({});
  for (const turn of TURNS) {
    const v = { turn } as View;
    expect(shadeRows(v, t, { ...plan, done: 0 })).toEqual([]);
    const area = (done: number) =>
      shadeRows(v, t, { ...plan, done }).reduce((sum, [, , width]) => sum + width, 0);
    const [arches, all] = [area(STAGE.bridge), area(STAGE.tower)];
    expect(arches).toBeGreaterThan(1000);
    expect(all).toBeGreaterThan(arches);
  }
});

test('at a broken arch the water stops, and the rest of the line stands', () => {
  const { t, plan } = aqueductTown({});
  const line = lineOf(t, plan);
  const broken = line.links.findIndex(({ lift, isBend }) => lift > 2 && !isBend);
  const wet = line.links.map((link) =>
    partsOf(looking(0), t, { ...plan, broken }, line, link).some(({ name }) => name.startsWith('aqwater')),
  );
  expect(wet.slice(broken).some(Boolean)).toBe(false);
  expect(wet.slice(1, broken).every(Boolean)).toBe(true);
});

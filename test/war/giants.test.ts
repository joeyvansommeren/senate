// A fight on the ground beside a giant, and a siege of a wall that runs along it. The bands go round it, no law of the town breaks, and
// it opens again at each moment.
import { expect, test } from 'bun:test';
import { sizeOf, spanOf } from '../../src/data/footprint';
import { GREAT, type Great } from '../../src/data/greatWorks';
import { FINE } from '../../src/data/war/rules';
import { inside, tileAt, tilesIn, tilesOf } from '../../src/sim/ground';
import { loadTown, saveTown } from '../../src/sim/save';
import { newBuilding, type Town } from '../../src/sim/town';
import { finishFight } from '../../src/sim/war/battle';
import { warOf } from '../../src/sim/war/book';
import { answerRaid } from '../../src/sim/war/raids';
import { buildWalls, planWall } from '../../src/sim/war/walls';
import { TownLaw } from '../law';
import { LAWS } from '../laws';
import { ringTown } from './siegeTown';
import { anyOrder, readyTown, untilFight } from './war-town';

/** A finished giant on this corner, or one that has just begun to grow. Undefined if something stands there. */
function giantOn(t: Town, kind: Great, x: number, y: number) {
  const [wide, deep] = spanOf(sizeOf({ kind }));
  if (!inside(t, x, y) || !inside(t, x + wide - 1, y + deep - 1)) return undefined;
  const ground = tilesIn(t, x, y, [wide, deep]);
  if (ground.some((tile) => t.buildingAt[tile] || t.state.roads[tile])) return undefined;
  const b = newBuilding(t.state.next++, kind, x, y);
  const stages = GREAT[kind].stages;
  const quarters = stages.filter(({ many }) => many).map(({ asks }) => asks![0]);
  Object.assign(b.work!, { done: stages.length, quarters, inUse: true });
  t.state.blds.push(b);
  t.rebuild(true);
  return b;
}

for (const kind of ['colosseum', 'greatCircus'] as const)
  test(`bands fight beside the ${kind} and never in it`, () => {
    // Where they would meet without it.
    const plain = readyTown();
    answerRaid(plain, 'go');
    untilFight(plain);
    const { x, y, wide, deep } = warOf(plain)!.fight!;
    let fought = 0;
    // All places that take a part of that ground, and six of them from all over it.
    const [long, short] = spanOf(sizeOf({ kind }));
    const places: [number, number][] = [];
    for (let a = x - long + 3; a < x + wide - 3; a++)
      for (let c = y - short + 3; c < y + deep - 3; c++)
        if (giantOn(readyTown(), kind, a, c)) places.push([a, c]);
    expect(places.length).toBeGreaterThan(0);
    for (const [a, c] of places.filter((_, i) => i % Math.ceil(places.length / 6) === 0)) {
      const t = readyTown();
      const b = giantOn(t, kind, a, c)!;
      const own = new Set(tilesOf(t, b));
      answerRaid(t, 'go');
      const law = new TownLaw(t, LAWS);
      for (let i = 0; i < 2000 && !warOf(t)!.fight; i++) {
        t.step();
        law.check(false);
      }
      if (!warOf(t)!.fight) continue;
      fought++;
      let seed = 7;
      const roll = (most: number) => {
        seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
        return (seed >> 8) % most;
      };
      for (let i = 0; i < 400 && warOf(t)!.fight; i++) {
        if (i % 40 === 0) anyOrder(t, roll);
        t.step();
        const [wrong] = law.check(false);
        expect(wrong).toBeUndefined();
        for (const band of warOf(t)!.fight?.bands ?? [])
          if (band.men && inside(t, Math.floor(band.x / FINE), Math.floor(band.y / FINE)))
            expect(own.has(tileAt(t, Math.floor(band.x / FINE), Math.floor(band.y / FINE)))).toBe(false);
        if (i % 100 === 0) expect(loadTown(saveTown(t)).town, `step ${i}`).toBeTruthy();
      }
      if (warOf(t)!.fight) finishFight(t);
      expect(law.check(true)).toEqual([]);
      expect(t.bld(b.id)).toBe(b);
      expect(loadTown(saveTown(t)).town).toBeTruthy();
    }
    expect(fought).toBeGreaterThan(0);
  }, 120000);

test('a wall runs along a giant on each side of it, and takes none of its ground', () => {
  for (const kind of ['colosseum', 'greatCircus'] as const) {
    const t = readyTown();
    t.state.money = 60000;
    for (const store of t.state.blds.filter((b) => b.kind === 'store'))
      Object.assign(store.stock, { stone: 400, wood: 200 });
    const { size } = t.map;
    /** Each of the four sides has had a wall. */
    const built = new Set<number>();
    for (let y = 8; y < size - 30 && built.size < 4; y += 2)
      for (let x = 8; x < size - 30 && built.size < 4; x += 2) {
        const b = giantOn(t, kind, x, y);
        if (!b) continue;
        const [wide, deep] = spanOf(sizeOf(b));
        const own = tilesOf(t, b);
        const sides = [
          Array.from({ length: wide + 2 }, (_, i) => tileAt(t, x - 1 + i, y - 1)),
          Array.from({ length: deep }, (_, i) => tileAt(t, x + wide, y + i)),
          Array.from({ length: wide + 2 }, (_, i) => tileAt(t, x - 1 + i, y + deep)),
          Array.from({ length: deep }, (_, i) => tileAt(t, x - 1, y + i)),
        ];
        // Over its own ground there goes none.
        expect(planWall(t, [own[0]]).why).not.toBe('');
        for (const [i, line] of sides.entries()) {
          const free = line.filter((tile) => !planWall(t, [tile]).why && !t.state.roads[tile]);
          if (free.length < 5 || buildWalls(t, planWall(t, free))) continue;
          built.add(i);
          for (const tile of own) expect(t.buildingAt[tile]).toBe(b.id);
          expect(loadTown(saveTown(t)).town).toBeTruthy();
        }
        delete warOf(t)!.walls;
        t.state.blds.splice(t.state.blds.indexOf(b), 1);
        t.rebuild(true);
      }
    expect(built.size, kind).toBe(4);
  }
}, 60000);

for (const kind of ['colosseum', 'greatCircus'] as const)
  test(`ladders, a ram and stones at a wall beside the ${kind}`, () => {
    const meets = ringTown(80, ['ladders', 'ram', 'onager']);
    answerRaid(meets, 'shut');
    untilFight(meets);
    const { x, y, wide, deep } = warOf(meets)!.fight!;
    const [long, short] = spanOf(sizeOf({ kind }));
    const places: [number, number][] = [];
    const isFree = (a: number, c: number) => !!giantOn(ringTown(80, ['ladders']), kind, a, c);
    for (let a = x - long + 2; a < x + wide - 2; a += 3)
      for (let c = y - short + 2; c < y + deep - 2; c += 3) if (isFree(a, c)) places.push([a, c]);
    expect(places.length).toBeGreaterThan(0);
    for (const [a, c] of places.filter((_, i) => i % Math.ceil(places.length / 4) === 0)) {
      const t = ringTown(80, ['ladders', 'ram', 'onager']);
      const b = giantOn(t, kind, a, c)!;
      const own = tilesOf(t, b);
      answerRaid(t, 'shut');
      untilFight(t);
      const law = new TownLaw(t, LAWS);
      for (let i = 0; i < 600 && warOf(t)!.fight; i++) {
        t.step();
        expect(law.check(false)[0]).toBeUndefined();
      }
      expect(loadTown(saveTown(t)).town).toBeTruthy();
      if (warOf(t)!.fight) finishFight(t);
      for (const tile of own) expect(t.buildingAt[tile]).toBe(b.id);
      expect(loadTown(saveTown(t)).town).toBeTruthy();
    }
  }, 120000);

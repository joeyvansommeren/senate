import { describe, expect, test } from 'bun:test';
import { Journal, replay } from '../../src/blackbox/replay';
import { FREE_MAPS } from '../../src/data/maps';
import { TERRAIN } from '../../src/data/terrain';
import { AT_WORK, LOW_GATE, OPEN_GROUND, SHUT, STRETCH } from '../../src/data/war/walls';
import { isJoined, pathBetween, tileAt, tilesOf, xyOf } from '../../src/sim/ground';
import { loadTown, saveTown } from '../../src/sim/save';
import { countWorkers } from '../../src/sim/staff';
import type { Town } from '../../src/sim/town';
import { fightOf, finishFight } from '../../src/sim/war/battle';
import { warOf } from '../../src/sim/war/book';
import { ODDS, type Odds, oddsOf } from '../../src/sim/war/odds';
import {
  answerProblem,
  answerRaid,
  fullestStore,
  heldGoal,
  menFor,
  raidOf,
  sendRaid,
} from '../../src/sim/war/raids';
import {
  breakWall,
  buildWalls,
  holdsAt,
  isClosed,
  isShut,
  mendWall,
  planGate,
  planTower,
  planWall,
  strengthOf,
  wallAt,
  wallsOf,
  wayIn,
} from '../../src/sim/war/walls';
import { add } from '../god-town';
import { close, leaveTheRoad, planRing, read, toHold, until } from './ring';
import { live, readyTown, run, untilFight, warTown } from './war-town';

describe('the line', () => {
  test('a wall over a street gets a gate, and the street goes on', () => {
    const { t } = warTown();
    const { size } = t.map;
    const street = t.state.roads.findIndex(
      (road, tile) =>
        road > 0 &&
        !planWall(t, [tile]).why &&
        [1, size].some((step) =>
          [-3, -2, -1, 1, 2, 3].every(
            (n) => !planWall(t, [tile + n * step]).why && !t.state.roads[tile + n * step],
          ),
        ),
    );
    const step = [1, size].find((one) => !t.state.roads[street + one] && !t.state.roads[street - one])!;
    const plan = planWall(
      t,
      [-3, -2, -1, 0, 1, 2, 3].map((n) => street + n * step),
    );
    expect(plan.why).toBe('');
    expect(plan.parts.map(({ kind, tiles }) => `${kind} ${tiles.length}`).sort()).toEqual([
      'gate 3',
      'wall 2',
      'wall 2',
    ]);
    const before = saveTown(t);
    expect(buildWalls(t, plan)).toBe('');
    expect(t.state.roads[street]).toBeGreaterThan(0);
    expect(t.buildingAt[street]).toBe(0);
    expect(t.buildingAt[street + step]).not.toBe(0);
    // Nothing else can stand there, and one step back takes all of it away.
    expect(planWall(t, [street + step]).parts).toEqual([]);
    t.undo();
    expect(wallsOf(t)).toEqual([]);
    expect(JSON.parse(saveTown(t)).state.money).toBe(JSON.parse(before).state.money);
  });
  test('a long line is stretches of eight, and a gate or a tower takes its tiles out of one', () => {
    const { t } = warTown();
    t.state.money = 20_000;
    leaveTheRoad(t);
    const plan = planRing(t, toHold(t), 0)!;
    buildWalls(t, plan);
    const all = wallsOf(t);
    for (const w of all) if (w.kind === 'wall') expect(w.tiles.length).toBeLessThanOrEqual(STRETCH);
    const tiles = all.flatMap((w) => w.tiles);
    expect(new Set(tiles).size).toBe(tiles.length);
    const tower = tiles.map((tile) => planTower(t, ...xyOf(t, tile))).find(({ why }) => !why)!;
    expect(buildWalls(t, tower)).toBe('');
    const now = wallsOf(t).flatMap((w) => w.tiles);
    expect(new Set(now).size).toBe(now.length);
    const gate = wallsOf(t)
      .filter(({ kind }) => kind === 'wall')
      .flatMap((w) => w.tiles.map((tile) => planGate(t, tile)))
      .find(({ why }) => !why)!;
    expect(gate.street).toHaveLength(1);
    expect(buildWalls(t, gate)).toBe('');
    expect(t.state.roads[gate.street[0]]).toBe(1);
  });
  test('two pieces that touch only with a corner leave a gap', () => {
    const { t } = warTown();
    close(t);
    const store = fullestStore(t)!;
    expect(wayIn(t, store)).toBeUndefined();
    const w = wallsOf(t).find(({ kind, tiles }) => kind === 'wall' && tiles.length > 2)!;
    breakWall(t, w.tiles[1]);
    expect(wayIn(t, store)).toContain(w.tiles[1]);
  });
  test('on each map the land and a wall can close a town, and clay lies there', () => {
    for (const map of FREE_MAPS)
      expect(
        map.terrain.some((kind) => kind === TERRAIN.clay),
        map.key,
      ).toBe(true);
  });
  test('a town at peace has no such tool', () => {
    const { t } = warTown();
    warOf(t)!.setting = 'peace';
    expect(buildWalls(t, planRing(t, toHold(t), 0)!)).not.toBe('');
  });
});

describe('the work', () => {
  test('a part waits for its loads, takes hands and time, and only so many are in work', () => {
    const { t } = warTown();
    t.state.money = 20_000;
    leaveTheRoad(t);
    const store = t.state.blds.find(({ kind }) => kind === 'store')!;
    store.stock.clay = 0;
    buildWalls(t, planRing(t, toHold(t), 0)!);
    const parts = wallsOf(t).length;
    live(t, 2);
    expect(wallsOf(t).every(({ got, ticksLeft }) => !got && ticksLeft > 0)).toBe(true);
    let done = 0;
    for (let i = 0; i < 14 && done < 3; i++) {
      store.stock.clay = 160;
      store.stock.wood = 160;
      live(t, 1);
      expect(wallsOf(t).filter(({ staffed }) => staffed).length).toBeLessThanOrEqual(AT_WORK);
      done = wallsOf(t).filter(({ ticksLeft }) => !ticksLeft).length;
    }
    expect(done).toBeGreaterThanOrEqual(3);
    expect(wallsOf(t)).toHaveLength(parts);
  });
  test('who mends a hole pays, waits and has a whole wall', () => {
    const { t } = warTown();
    close(t);
    const [w] = wallsOf(t).filter(({ kind }) => kind === 'wall');
    breakWall(t, w.tiles[0]);
    expect(holdsAt(t, w.tiles[0])).toBe(false);
    const { money } = t.state;
    expect(mendWall(t, wallAt(t, w.tiles[0])!)).toBe('');
    expect(t.state.money).toBeLessThan(money);
    t.state.blds.find(({ kind }) => kind === 'store')!.stock.clay = 160;
    live(t, 3);
    expect(holdsAt(t, w.tiles[0])).toBe(true);
  });
});

describe('shut gates', () => {
  test('only a closed ring can be shut, and the page can say where it is open', () => {
    const { t } = warTown();
    sendRaid(t, 2, 16);
    expect(answerProblem(t, raidOf(t)!, 'shut')).toBe('noWall');
    close(t);
    expect(answerProblem(t, raidOf(t)!, 'shut')).toBeUndefined();
    breakWall(t, wallsOf(t).find(({ kind }) => kind === 'wall')!.tiles[0]);
    expect(answerProblem(t, raidOf(t)!, 'shut')).toBe('open');
  });
  test('a small band sits, nobody walks through, and the town keeps its road', () => {
    const { t } = warTown();
    close(t);
    const aim = fullestStore(t)!;
    const doors = tilesOf(t, aim)
      .flatMap((tile) => [tile - 1, tile + 1, tile - t.map.size, tile + t.map.size])
      .filter((tile) => t.state.roads[tile]);
    sendRaid(t, 1, 16);
    const stock = { ...aim.stock };
    const free = countWorkers(t);
    expect(answerRaid(t, 'shut')).toBe(true);
    expect(countWorkers(t)).toBe(free - SHUT.crew * wallsOf(t).filter(({ kind }) => kind !== 'wall').length);
    until(t, () => isShut(t));
    if (wallsOf(t).some(({ kind }) => kind === 'gate')) {
      expect(pathBetween(t, [t.map.gate], doors)).toBeFalsy();
      expect(isJoined(t, [t.map.gate], doors)).toBe(true);
    }
    until(t, () => raidOf(t)?.waits !== undefined);
    const saved = read(saveTown(t));
    expect(raidOf(saved)?.waits).toBe(raidOf(t)!.waits);
    until(t, () => !raidOf(t));
    until(saved, () => !raidOf(saved));
    expect(saved.state.tick).toBe(t.state.tick);
    expect(warOf(t)!.past.at(-1)!.how).toBe('shut');
    expect(isShut(t)).toBe(false);
    expect(aim.stock.grain ?? 0).toBeGreaterThan(0);
    expect(stock.grain).toBeGreaterThan(0);
  });
  test('who opens the door or goes out while they sit there does it on that day', () => {
    for (const answer of ['give', 'go'] as const) {
      const t = readyTown(16);
      delete warOf(t)!.coming;
      close(t);
      sendRaid(t, 1, 16);
      answerRaid(t, 'shut');
      until(t, () => raidOf(t)?.waits !== undefined);
      expect(answerRaid(t, answer)).toBe(true);
      expect(isShut(t)).toBe(false);
      finishFight(t);
      expect(raidOf(t)).toBeUndefined();
      expect(['give', 'won', 'lost']).toContain(warOf(t)!.past.at(-1)!.how);
      expect(read(saveTown(t)).state).toEqual(t.state);
    }
  });
  test('a store outside is what they take, and the one behind the wall is safe', () => {
    const { t } = warTown();
    close(t);
    const inside = fullestStore(t)!;
    const before = inside.stock.grain!;
    // A granary at the road, before the wall.
    const near = tileAt(t, 1, 25);
    const b = add(t, 'granary', 1, 25, { stock: { grain: 200 }, staffed: true });
    t.rebuild(true);
    expect(t.buildingAt[near]).toBe(b.id);
    sendRaid(t, 1, 16);
    expect(answerRaid(t, 'shut')).toBe(true);
    until(t, () => !raidOf(t));
    const past = warOf(t)!.past.at(-1)!;
    expect([past.how, past.loads]).toEqual(['shut', 4]);
    expect(inside.stock.grain!).toBeGreaterThan(before - 120);
  });
  test('small bands walk on when they see a closed ring with men on it, and nobody has to answer', () => {
    const { t } = warTown();
    close(t);
    const book = warOf(t)!;
    Object.assign(book, { since: -100 });
    t.state.coins = { ...t.state.coins, sold: new Array(12).fill(100) };
    expect(menFor(t, book)).toBeLessThanOrEqual(strengthOf(t, 0));
    // Each month somebody may look at the town, and no month before counts.
    const months = (n: number, isDone: () => boolean) => {
      for (let i = 0; i < n && !isDone(); i++) live(t, 1);
      expect(isDone()).toBe(true);
    };
    months(30, () => book.past.some(({ how }) => how === 'passed'));
    expect(raidOf(t)).toBeUndefined();
    // With a hole in it the next one comes.
    for (const w of [...wallsOf(t)]) breakWall(t, w.tiles[0]);
    book.past = [];
    months(30, () => !!raidOf(t));
  });
  test('the odds on the wall are asked before the gates are shut, and are better than outside', () => {
    const t = readyTown(64);
    close(t);
    const raid = raidOf(t)!;
    const rank = (odds?: { odds: Odds }) => ODDS.indexOf(odds!.odds);
    const { bands } = warOf(t)!;
    expect(rank(oddsOf(t, raid, bands, heldGoal(t)))).toBeLessThanOrEqual(rank(oddsOf(t, raid, bands)));
  });
  test('no wall stands on the open ground at the road', () => {
    const { t } = warTown();
    for (let x = 0; x < OPEN_GROUND; x++) expect(planWall(t, [tileAt(t, x, 40)]).why).not.toBe('');
    expect(planGate(t, tileAt(t, 2, 24)).why).not.toBe('');
  });
  test('many men break a gate that nobody holds', () => {
    const { t } = warTown();
    close(t);
    sendRaid(t, 1, 64);
    answerRaid(t, 'shut');
    until(t, () => !raidOf(t));
    expect(warOf(t)!.past.at(-1)!.how).toBe('give');
    expect(wallsOf(t).filter(({ broken }) => broken)).toHaveLength(1);
    expect(isShut(t)).toBe(false);
  });
  test('ours on the wall: the same end with a save in the middle and in the black box, and holes stay', () => {
    let holes = 0;
    for (const men of [112, 160]) {
      const t = readyTown(men);
      delete warOf(t)!.coming;
      close(t);
      sendRaid(t, 1, men);
      expect(answerRaid(t, 'shut')).toBe(true);
      until(t, () => !!fightOf(t));
      const f = fightOf(t)!;
      expect(f.walls!.length).toBeGreaterThan(3);
      for (const b of f.bands.filter(({ side }) => !side))
        expect(holdsAt(t, tileAt(t, b.x >> 4, b.y >> 4))).toBe(true);
      const journal = new Journal(t);
      for (let i = 0; i < 200; i++) {
        t.step();
        journal.stepped();
      }
      expect(replay(journal.snapshot()).state).toEqual(t.state);
      const saved = read(saveTown(t));
      expect(fightOf(saved)).toEqual(fightOf(t));
      finishFight(t);
      finishFight(saved);
      expect(warOf(saved)!.past).toEqual(warOf(t)!.past);
      expect(wallsOf(saved)).toEqual(wallsOf(t));
      expect(isShut(t)).toBe(false);
      holes += wallsOf(t).filter(({ broken }) => broken).length;
    }
    expect(holes).toBeGreaterThan(0);
  });
  test('without the answer the wall stays open and the fight is outside', () => {
    const t = readyTown(32);
    close(t);
    untilFight(t);
    expect(fightOf(t)!.walls).toBeUndefined();
    expect(run(t, 100)).toBeUndefined();
  });
});

test('a wall that makes no sense in a save goes, and the town stays', () => {
  const { t } = warTown();
  close(t);
  const save = JSON.parse(saveTown(t));
  const { walls } = save.state.freePlay.war;
  const many = walls.length;
  walls[0].tiles = [-1, 6];
  walls[1].broken = [-5];
  walls[2].ticksLeft = -3;
  const opened = read(JSON.stringify(save));
  expect(wallsOf(opened)).toHaveLength(many - 3);
  run(opened, 50);
});

describe('the fence on a bank', () => {
  const ring = (t: Town) => {
    t.state.money = 20_000;
    leaveTheRoad(t);
    const plan = planRing(t, toHold(t), 0, 'fence')!;
    expect(plan.why).toBe('');
    return plan;
  };
  test('closes the ring for a part of the coins, and a wall drawn over it takes its place', () => {
    const { t } = warTown();
    const plan = ring(t);
    expect(buildWalls(t, plan)).toBe('');
    for (const w of wallsOf(t)) w.ticksLeft = 0;
    t.rebuild(true);
    expect(isClosed(t)).toBe(true);
    const line = wallsOf(t).flatMap(({ kind, tiles }) => (kind === 'fence' ? tiles : []));
    const wall = planWall(t, line);
    expect(wall.parts.every(({ kind }) => kind === 'wall')).toBe(true);
    const gates = plan.parts.filter(({ kind }) => kind === 'gate');
    expect(gates.every(({ low }) => low)).toBe(true);
    const fence = plan.coins - LOW_GATE.coins * gates.length;
    expect(wall.coins).toBeGreaterThan(2 * fence);
    // A fence over a fence, or over a wall, is nothing to build.
    expect(planWall(t, line, 'fence').parts).toEqual([]);
    expect(buildWalls(t, wall)).toBe('');
    expect(wallsOf(t).some(({ kind }) => kind === 'fence')).toBe(false);
    expect(loadTown(saveTown(t)).town!.state).toEqual(t.state);
    // The gate of bricks comes in the place of the gate of planks in the same way.
    const [gate] = wallsOf(t).filter(({ kind }) => kind === 'gate');
    const bricks = planWall(t, gate.tiles);
    expect(bricks.parts).toEqual([{ kind: 'gate', tiles: gate.tiles }]);
    // And back again, with one step.
    t.undo();
    expect(wallsOf(t).some(({ kind }) => kind === 'wall')).toBe(false);
  });
  test('counts less for who looks at it from the hill, and holds less in a fight', () => {
    const t = readyTown(64);
    const { t: other } = warTown();
    for (const [town, kind] of [
      [t, 'fence'],
      [other, 'wall'],
    ] as const) {
      town.state.money = 20_000;
      if (kind === 'fence') ring(town);
      else leaveTheRoad(town);
      buildWalls(town, planRing(town, toHold(town), 0, kind)!);
      for (const w of wallsOf(town)) w.ticksLeft = 0;
      town.rebuild(true);
    }
    expect(strengthOf(t, 0)).toBeLessThan(strengthOf(other, 0));
    delete warOf(t)!.coming;
    sendRaid(t, 1, 112);
    expect(answerRaid(t, 'shut')).toBe(true);
    until(t, () => !!warOf(t)!.fight);
    const { walls } = warOf(t)!.fight!;
    expect(walls!.some(({ low }) => low)).toBe(true);
    const again = loadTown(saveTown(t)).town!;
    expect(again.state).toEqual(t.state);
    finishFight(t);
    finishFight(again);
    expect(again.state).toEqual(t.state);
  });
});

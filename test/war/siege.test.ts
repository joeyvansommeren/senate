// Engines before a wall: who brings them, what each of them does, what is left afterwards, and the bolt thrower of our own.
import { expect, test } from 'bun:test';
import { Journal, replay } from '../../src/blackbox/replay';
import { UNIT_LINES } from '../../src/data/text/war';
import { BRINGS, ENEMIES } from '../../src/data/war/enemies';
import { BAND, UNITS, type Unit } from '../../src/data/war/units';
import { AT_WALL } from '../../src/data/war/walls';
import { tileAt } from '../../src/sim/ground';
import { loadTown, saveTown } from '../../src/sim/save';
import type { Town } from '../../src/sim/town';
import type { Raid } from '../../src/sim/types';
import { formBand } from '../../src/sim/war/bands';
import { fightOf, finishFight } from '../../src/sim/war/battle';
import { isReady, lacksOf, warOf } from '../../src/sim/war/book';
import { ourCaptain, THEIR_CAPTAINS } from '../../src/sim/war/captain';
import type { WallGround } from '../../src/sim/war/field';
import {
  between,
  type Captain,
  type Fight,
  isOnTower,
  isThere,
  type Look,
  stepBeat,
} from '../../src/sim/war/fight';
import { flatLand, type Land, SHUT, TOWER, WALL } from '../../src/sim/war/land';
import { type Comes, type Ground, lineUpAtWall, playOut } from '../../src/sim/war/line';
import { theirBands } from '../../src/sim/war/odds';
import { answerRaid, priceOfPeace, raidOf, sendRaid } from '../../src/sim/war/raids';
import { buildWalls, isInside, planTower, wallAt, wallsOf } from '../../src/sim/war/walls';
import { holdsWall, placeOnWall } from '../../src/view/war/onWall';
import { add } from '../god-town';
import { leaveTheRoad, planRing, toHold } from './ring';
import { live, readyTown, run, warTown } from './war-town';

const GROUND: Ground = { x: 0, y: 0, wide: 24, deep: 16, ours: 0 };
const ROW = 4;
const flat = flatLand(GROUND);
const tiles = Array.from({ length: GROUND.wide * GROUND.deep }, (_, i) => i);
const rowOf = (i: number) => Math.floor(i / GROUND.wide);
/** A straight wall with one gate in the middle. */
const land: Land = {
  ...flat,
  kind: Uint8Array.from(tiles, (i) => (rowOf(i) === ROW ? (i % GROUND.wide === 12 ? TOWER : WALL) : 0)),
  inside: Uint8Array.from(tiles, (i) => (rowOf(i) < ROW ? 1 : 0)),
};
const of = (unit: Unit, n = 1): Comes[] => Array.from({ length: n }, () => ({ unit }));
const place = (x: number, y: number, look: Look) => ({ x: x * 16 + 8, y: y * 16 + 8, look });
function siege(ours: Comes[], brings: Raid['brings'], towers = 0, seed = 1, men = 48): Fight {
  const theirs = theirBands({ who: 'unpaid', men, brings } as Raid, true);
  const spots = [6, 18].slice(0, towers).map((x) => ({ x: x * 16, y: ROW * 16 }));
  const wall: WallGround = {
    ...GROUND,
    places: [
      ...ours.map((_, i) => place([10, 15, 5, 20][i], ROW, 0)),
      ...theirs.map((_, i) => place([7, 12, 17, 10, 14][i], i > 2 ? 12 : 10, 2)),
    ],
    walls: Array.from({ length: GROUND.wide }, (_, x) => ({
      tile: ROW * GROUND.wide + x,
      left: AT_WALL.holds[x === 12 ? 'gate' : 'wall'],
      ...(x === 12 && { gate: true as const }),
    })),
    towers: spots.map((one) => ({ ...one, left: AT_WALL.silent })),
    seats: [...spots.map((one) => ({ ...one, look: 0 as Look })), place(12, 1, 0)],
  };
  return lineUpAtWall(wall, seed * 7919, ours, theirs);
}
/** Plays until this is true, and gives the second, or undefined. */
function when(f: Fight, is: () => boolean): number | undefined {
  while (f.winner === undefined) {
    if (is()) return f.beat;
    stepBeat(f, [ourCaptain, THEIR_CAPTAINS.unpaid], land);
  }
  return is() ? f.beat : undefined;
}
const wonOf = (ours: Comes[], brings: Raid['brings'], towers = 0) => {
  let won = 0;
  for (let seed = 1; seed <= 20; seed++)
    won += playOut(siege(ours, brings, towers, seed), THEIR_CAPTAINS.unpaid, land).winner === 0 ? 1 : 0;
  return 5 * won;
};

test('a ram goes to the gate and opens it, and the crew does not stop for who strikes at it', () => {
  const f = siege(of('spearman', 2), ['ram']);
  const gate = f.walls![12];
  const opened = when(f, () => gate.left <= 0);
  expect(opened).toBeGreaterThan(10);
  expect(f.walls!.filter(({ left }) => left <= 0)).toEqual([gate]);
});
test('a stone thrower makes the towers silent first, then opens the wall, and comes no nearer', () => {
  const f = siege(of('spearman', 2), ['onager'], 2);
  const engine = f.bands.find(({ unit }) => unit === 'onager')!;
  const { x, y } = engine;
  const silent = when(f, () => f.towers!.some(({ left }) => left <= 0))!;
  expect(silent).toBeGreaterThan(30);
  expect(f.walls!.every(({ left }) => left > 0)).toBe(true);
  const both = when(f, () => f.towers!.every(({ left }) => left <= 0))!;
  expect(both).toBeGreaterThan(silent);
  expect(f.walls!.every(({ left }) => left > 0)).toBe(true);
  expect(when(f, () => f.walls!.some(({ left }) => left <= 0))).toBeGreaterThan(both);
  expect([engine.x, engine.y]).toEqual([x, y]);
});
test('with ladders they are over an empty piece, and it is no hole', () => {
  // One band on the left, and nobody on the right.
  const f = siege(of('levy', 1), ['ladders'], 0, 1, 32);
  f.bands[0].x = 2 * 16 + 8;
  const climbed = when(f, () => f.walls!.some(({ up = 0 }) => up >= AT_WALL.climbs));
  expect(climbed).toBeDefined();
  expect(f.walls!.every(({ left }) => left > 0)).toBe(true);
});
test('each engine has something that helps against it', () => {
  const spears = of('spearman', 2);
  expect(wonOf(spears, ['onager'])).toBeLessThan(30);
  expect(wonOf([...spears, ...of('ballista')], ['onager'])).toBeGreaterThan(80);
  expect(wonOf(of('spearman', 3), ['onager'])).toBeGreaterThan(70);
  expect(wonOf([...spears, ...of('ballista')], ['ladders', 'ram', 'onager'], 2)).toBeGreaterThan(80);
});
test('our bolt thrower stands on a tower, where nobody comes to it', () => {
  const f = siege([...of('spearman', 1), ...of('ballista')], [], 1);
  const ours = f.bands[1];
  expect(isOnTower(f, ours)).toBe(true);
  while (f.winner === undefined) {
    stepBeat(f, [ourCaptain, THEIR_CAPTAINS.unpaid], land);
    if (f.walls!.every(({ left }) => left > 0)) expect(f.bands.some(({ foe }) => foe === 1)).toBe(false);
  }
});

/** A town with a ring of wall and two towers, and soldiers on their way. */
function ringTown(men: number, brings: Raid['brings']): Town {
  const t = readyTown(men);
  delete warOf(t)!.coming;
  warOf(t)!.setting = 'wars';
  t.state.money = 20_000;
  leaveTheRoad(t);
  buildWalls(t, planRing(t, toHold(t), 0)!);
  const gate = wallsOf(t).find(({ kind }) => kind === 'gate')!.tiles[1];
  const [gx, gy] = [gate % t.map.size, Math.floor(gate / t.map.size)];
  for (const dy of [-5, 4]) {
    const plan = planTower(t, gx, gy + dy);
    if (!plan.why && plan.parts[0].tiles.some((tile) => wallAt(t, tile))) buildWalls(t, plan);
  }
  for (const w of wallsOf(t)) w.ticksLeft = 0;
  t.rebuild(true);
  sendRaid(t, 1, men, 'unpaid');
  raidOf(t)!.brings = brings;
  return t;
}
test('the unpaid look at the wall, and bring what it asks for; the road band never does', () => {
  const bringsOf = (who: 'road' | 'unpaid') => {
    const t = ringTown(64, undefined);
    delete warOf(t)!.coming;
    sendRaid(t, 4, 64, who);
    const raid = raidOf(t)!;
    live(t, 2);
    return { groups: Math.ceil(raid.men / BAND), brings: raid.brings ?? [], t };
  };
  expect(bringsOf('road').brings).toEqual([]);
  const { groups, brings, t } = bringsOf('unpaid');
  const hasTower = wallsOf(t).some(({ kind }) => kind === 'tower');
  for (const [what, from] of Object.entries(BRINGS) as [keyof typeof BRINGS, number][])
    if (what !== 'onager' || hasTower) expect([what, brings.includes(what)]).toEqual([what, groups >= from]);
});
test('a siege ends the same with a save in each part of it and in the black box, and its holes stay', () => {
  const begin = () => {
    const t = ringTown(80, ['ladders', 'ram', 'onager']);
    expect(answerRaid(t, 'shut')).toBe(true);
    for (let i = 0; i < 2000 && !fightOf(t); i++) t.step();
    expect(fightOf(t)!.bands.some(({ unit }) => unit === 'ram')).toBe(true);
    return t;
  };
  const one = begin();
  let other = begin();
  while (fightOf(other)) {
    run(other, 97);
    const { town } = loadTown(saveTown(other));
    expect(town!.state).toEqual(other.state);
    other = town!;
  }
  finishFight(one);
  expect(other.state.freePlay!.war!.past).toEqual(one.state.freePlay!.war!.past);
  expect(wallsOf(other).map(({ broken }) => broken)).toEqual(wallsOf(one).map(({ broken }) => broken));
  const t = begin();
  const journal = new Journal(t);
  for (let i = 0; i < 400; i++) {
    t.step();
    journal.stepped();
  }
  expect(replay(journal.snapshot()).state).toEqual(t.state);
});
test('in the open they come without engines, and ask more than others to go away', () => {
  const t = ringTown(48, ['ladders', 'ram']);
  expect(priceOfPeace(t, raidOf(t)!)).toBeGreaterThanOrEqual(48 * ENEMIES.unpaid.pay! - 10);
  answerRaid(t, 'go');
  for (let i = 0; i < 2000 && !fightOf(t); i++) t.step();
  expect(fightOf(t)!.walls).toBeUndefined();
  expect(fightOf(t)!.bands.some(({ unit, ladders }) => !!UNITS[unit].engine || ladders)).toBe(false);
});
test('a crew gets one engine out of the yard, and loses it only when it runs', () => {
  const { t } = warTown();
  add(t, 'engineyard', 28, 25);
  t.rebuild();
  const band = formBand(t, 'ballista')!;
  expect(band.men).toHaveLength(UNITS.ballista.crew!);
  expect(lacksOf(band)).toEqual([{ piece: 'ballistas', men: 1 }]);
  live(t, 14);
  expect(isReady(band)).toBe(true);
  expect(band.arms).toEqual({ ballistas: 1 });
  for (const isLost of [false, true]) {
    const town = loadTown(saveTown(t)).town!;
    // Spears beside it, or nobody.
    if (!isLost) {
      const spears = formBand(town, 'spearman')!;
      Object.assign(spears, { drill: 4, arms: { shields: 16, blades: 16 } });
    }
    sendRaid(town, 1, 16);
    answerRaid(town, 'go');
    for (let i = 0; i < 2000 && !fightOf(town); i++) town.step();
    finishFight(town);
    const book = warOf(town)!;
    expect(book.past.at(-1)!.how).toBe(isLost ? 'lost' : 'won');
    expect((book.bands[0].arms.ballistas ?? 0) + book.pieces.ballistas).toBe(isLost ? 0 : 1);
  }
});
test('in the picture nobody of ours stands before the wall, as long as nobody sent him out', () => {
  const t = ringTown(80, ['ladders', 'ram', 'onager']);
  expect(answerRaid(t, 'shut')).toBe(true);
  for (let i = 0; i < 2000 && !fightOf(t); i++) t.step();
  const f = fightOf(t)!;
  const tileOf = (x: number, y: number) => tileAt(t, Math.floor(x), Math.floor(y));
  const isHome = (tile: number) => isInside(t, tile) || !!wallAt(t, tile);
  let atGate = 0;
  const look = () => {
    const all: string[] = [];
    for (const [i, b] of f.bands.entries()) {
      if (b.side || !isThere(b) || !holdsWall(f, b)) continue;
      if (wallAt(t, tileOf(b.x / 16, b.y / 16))!.kind === 'gate') atGate++;
      const places = Array.from({ length: 16 }, (_, n) => placeOnWall(t, f, i, n));
      for (const [n, [x, y]] of places.entries())
        expect([f.beat, n, isHome(tileOf(x, y))]).toEqual([f.beat, n, true]);
      all.push(...places.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`));
    }
    // No two of ours on one spot, whichever band they belong to.
    expect([f.beat, new Set(all).size]).toEqual([f.beat, all.length]);
  };
  while (f.winner === undefined && fightOf(t)) {
    look();
    run(t, 20);
  }
  // Each part of the ring, for a band that is sent there, and for two that are sent to both sides of a gate.
  const [one, other] = f.bands.flatMap((b, i) => (!b.side && b.unit !== 'ballista' ? [i] : []));
  const send = (i: number, tile: number) =>
    Object.assign(f.bands[i], {
      doing: 'stands',
      men: 16,
      x: (f.x + (tile % f.wide)) * 16 + 8,
      y: (f.y + Math.floor(tile / f.wide)) * 16 + 8,
    });
  for (const { tile, left } of f.walls!) {
    if (left <= 0) continue;
    for (const next of [tile, tile + 1, tile + 2, tile + f.wide, tile + 2 * f.wide]) {
      if (!f.walls!.some((piece) => piece.tile === next && piece.left > 0)) continue;
      f.beat++;
      send(one, tile);
      send(other, next);
      look();
    }
  }
  expect(atGate).toBeGreaterThan(0);
});
test('spears hold a wall better than anybody else with a shield or a bow, as their card says', () => {
  expect(UNIT_LINES.spearman).toContain('The best on a wall');
  for (const brings of [[], ['ladders'], ['ram']] as Raid['brings'][]) {
    const spears = wonOf(of('spearman', 2), brings);
    expect(spears).toBeGreaterThanOrEqual(95);
    for (const other of ['levy', 'slinger', 'peltast', 'archer'] as const)
      expect([other, wonOf(of(other, 2), brings) < spears]).toEqual([other, true]);
  }
});

test('nobody stands idle a hand away from a man whom he could strike, because a friend at the gate pushes him back', () => {
  for (const brings of [['ram'], ['ladders', 'ram', 'onager']] as Raid['brings'][])
    for (let seed = 1; seed <= 10; seed++) {
      const f = siege(of('spearman', 2), brings, 0, seed);
      const waits = f.bands.map(() => 0);
      while (f.winner === undefined) {
        stepBeat(f, [ourCaptain, THEIR_CAPTAINS.unpaid], land);
        if (!f.walls!.some(({ left }) => left <= 0)) continue;
        f.bands.forEach((b, i) => {
          // Somebody of the other side whom nobody meets from the front.
          const isFree = f.bands.some(
            (o, foe) =>
              o.side !== b.side &&
              isThere(o) &&
              !UNITS[o.unit].engine &&
              between(b, o) < 24 &&
              !f.bands.some((x) => isThere(x) && x.foe === foe && x.at === 'front'),
          );
          // It also takes a step now and then, and is pushed back.
          const isIdle =
            isThere(b) &&
            !UNITS[b.unit].engine &&
            b.foe === undefined &&
            (b.doing === 'stands' || b.doing === 'walks');
          waits[i] = isFree && isIdle ? waits[i] + 1 : 0;
          expect(waits[i], `seed ${seed}, band ${i}`).toBeLessThan(20);
        });
      }
    }
});

test('who stands right behind an engine walks past its crew, and the fight does not wait for them', () => {
  const f = siege(of('spearman'), ['onager']);
  // The gate is down, so the engine has nothing more to do and stays where it is.
  f.walls!.find(({ gate }) => gate)!.left = 0;
  const engine = f.bands.find(({ unit }) => unit === 'onager')!;
  const [ours] = f.bands;
  const [first, ...others] = f.bands.filter((b) => b.side && b !== engine);
  Object.assign(ours, place(10, 5, 0));
  Object.assign(engine, place(10, 9, 2));
  Object.assign(first, place(10, 13, 2));
  for (const b of others) b.doing = 'home';
  // A house before our men: nobody walks straight at them, but from tile to tile, and the engine stands on one of those.
  const house: Land = {
    ...land,
    kind: Uint8Array.from(land.kind, (kind, i) => (i === 7 * GROUND.wide + 10 ? SHUT : kind)),
  };
  const stays: Captain = (now) => now.bands.map(() => ({ manner: 'hold' }));
  for (let i = 0; i < 90 && first.foe === undefined; i++) stepBeat(f, [stays, THEIR_CAPTAINS.unpaid], house);
  expect(first.foe).toBe(0);
});

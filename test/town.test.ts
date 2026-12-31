import { expect, test } from 'bun:test';
import { TEST_MAPS } from '../src/data/maps/test';
import { ROUND_MAX_STEPS } from '../src/data/rules';
import { MONTH } from '../src/data/year';
import { tileAt, waterUsed, whyNot } from '../src/sim/ground';
import { comfortablePeople, countPeople, hasNeed } from '../src/sim/homes';
import { monthlyBalance } from '../src/sim/money';
import { betterRound, homesOn, roundSteps } from '../src/sim/rounds';
import { countWorkers, filledJobs } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import type { Kind } from '../src/sim/types';
import { type Area, elbow, valleyLoop } from './towns';

// In these towns money is no problem.
function run(t: Town, months: number) {
  for (let i = 0; i < months * MONTH; i++) t.step();
}
function put(t: Town, kind: Kind, x: number, y: number) {
  t.state.money = Math.max(t.state.money, 3000);
  const problem = whyNot(t, kind, x, y);
  if (problem) throw new Error(`${kind} ${x},${y}: ${problem}`);
  return t.place(kind, x, y)!;
}
function fillWithHomes(t: Town, [x0, y0, x1, y1]: Area, max = 99) {
  let homes = 0;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++)
      if (homes < max && !whyNot(t, 'plot', x, y)) {
        put(t, 'plot', x, y);
        homes++;
      }
  return homes;
}
const homesOfQuality = (t: Town) =>
  [0, 1, 2, 3].map((q) => t.state.blds.filter((b) => b.kind === 'plot' && b.q === q).length);

/** A 13 x 13 loop with everything that a Comfortable house wants. */
function loopTown() {
  const t = new Town(TEST_MAPS[0]);
  t.pave(elbow(t, 3, 20, 10, 20));
  t.pave(elbow(t, 10, 14, 22, 14));
  t.pave(elbow(t, 22, 14, 22, 26));
  t.pave(elbow(t, 22, 26, 10, 26));
  t.pave(elbow(t, 10, 26, 10, 14));
  const buildings: [Kind, number, number][] = [
    ['store', 5, 21],
    ['food', 9, 21],
    ['goods', 9, 19],
    ['fountain', 11, 15],
    ['fountain', 21, 15],
    ['fountain', 21, 25],
    ['fountain', 11, 25],
    ['shrine', 16, 15],
    ['shrine', 16, 25],
    ['shrine', 11, 20],
    ['shrine', 21, 20],
    ['yard', 8, 23],
    ['watch', 8, 16],
    ['baths', 12, 15],
  ];
  for (const [kind, x, y] of buildings) put(t, kind, x, y);
  fillWithHomes(t, [8, 12, 24, 28]);
  return t;
}

test('one round covers a whole loop and fits the limit', () => {
  const t = loopTown();
  expect(t.state.beats.length).toBe(1);
  const beat = t.state.beats[0];
  expect(roundSteps(t, beat.tiles)).toBeLessThanOrEqual(ROUND_MAX_STEPS);
  expect(homesOn(t, betterRound(t, beat) ?? beat.tiles).size).toBeGreaterThan(20);
});

test('a loop town becomes comfortable and pays for itself', () => {
  const t = loopTown();
  run(t, 30);
  console.log('loop:', {
    homesOfQuality: homesOfQuality(t),
    people: countPeople(t),
    comfortable: comfortablePeople(t),
    staff: `${filledJobs(t)} / ${countWorkers(t)}`,
    water: waterUsed(t),
    perMonth: Math.round(monthlyBalance(t)),
  });
  expect(comfortablePeople(t)).toBeGreaterThan(800);
});

test('a star needs one fountain where the loop needs four', () => {
  const t = new Town(TEST_MAPS[0]);
  t.pave(elbow(t, 3, 20, 24, 20));
  t.pave(elbow(t, 18, 14, 18, 26));
  put(t, 'store', 5, 21);
  put(t, 'fountain', 17, 19);
  put(t, 'shrine', 19, 19);
  put(t, 'food', 17, 21);
  put(t, 'goods', 19, 21);
  put(t, 'yard', 13, 21);
  put(t, 'watch', 13, 18);
  const homes = fillWithHomes(t, [11, 12, 26, 28]);
  run(t, 30);
  const wet = t.state.blds.filter((b) => b.kind === 'plot' && hasNeed(t, b, 'fountain')).length;
  console.log('star:', {
    homes,
    withFountain: wet,
    rounds: t.state.beats.map((b) => [roundSteps(t, b.tiles), homesOn(t, b.tiles).size]),
    homesOfQuality: homesOfQuality(t),
    people: countPeople(t),
  });
  expect(wet).toBeGreaterThan(14);
});

test('the first small town can start from nothing', () => {
  const t = new Town(TEST_MAPS[0]);
  t.pave(elbow(t, 3, 20, 14, 20));
  fillWithHomes(t, [8, 18, 14, 19], 3);
  put(t, 'well', 12, 21);
  run(t, 2);
  put(t, 'store', 5, 21);
  put(t, 'food', 9, 21);
  fillWithHomes(t, [10, 18, 15, 22], 4);
  const before = Math.round(t.state.money);
  run(t, 5);
  console.log('start:', {
    people: countPeople(t),
    homesOfQuality: homesOfQuality(t),
    money: `${before} -> ${Math.round(t.state.money)}`,
    perMonth: monthlyBalance(t).toFixed(1),
  });
  expect(t.state.blds.some((b) => b.q === 1)).toBe(true);
});

test('same commands, same town', () => {
  const a = loopTown();
  const b = loopTown();
  run(a, 8);
  run(b, 8);
  expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
});

test('a saved town goes on in the same way', () => {
  const a = loopTown();
  run(a, 5);
  const b = new Town(TEST_MAPS[0], JSON.parse(JSON.stringify(a.state)));
  run(a, 5);
  run(b, 5);
  expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
});

test('a cut street breaks the round, and repair brings it back', () => {
  const t = loopTown();
  const cut = tileAt(t, 16, 14);
  t.remove(cut);
  expect(t.state.beats[0].broken).toBe(true);
  t.pave([cut]);
  expect(t.state.beats[0].broken).toBe(false);
});

test('undo gives back the money and the building', () => {
  const t = new Town(TEST_MAPS[0]);
  const before = t.state.money;
  t.place('well', 2, 21);
  expect(t.state.money).toBe(before - 20);
  t.undo();
  expect(t.state.money).toBe(before);
  expect(t.state.blds.length).toBe(0);
});

test('service stops when the shop goes, after the pantry is empty', () => {
  const t = loopTown();
  run(t, 20);
  const shop = t.state.blds.find((b) => b.kind === 'food')!;
  const before = comfortablePeople(t);
  t.remove(tileAt(t, shop.x, shop.y));
  run(t, 1);
  expect(comfortablePeople(t)).toBeGreaterThan(before * 0.8);
  run(t, 7);
  expect(comfortablePeople(t)).toBe(0);
});

test('speed: a full town', () => {
  const t = loopTown();
  run(t, 20);
  const start = performance.now();
  run(t, 12);
  const year = performance.now();
  t.rebuild(true);
  for (const beat of t.state.beats) betterRound(t, beat);
  const end = performance.now();
  console.log(
    `speed: one year ${Math.round(year - start)} ms, rebuild and better rounds ${(end - year).toFixed(1)} ms`,
  );
});

test('undo of a shop while its hawker walks does not stop the town', () => {
  const t = loopTown();
  run(t, 3);
  const plot = t.state.blds.find((b) => b.kind === 'plot')!;
  const shop = t.state.blds.find((b) => b.kind === 'food')!;
  t.remove(tileAt(t, plot.x, plot.y));
  const cells = [0, 1].flatMap((i) => [0, 1].map((j) => [plot.x + i, plot.y + j]));
  const [x, y] = cells.find(([x, y]) => !whyNot(t, 'food', x, y))!;
  const again = t.place('food', x, y)!;
  for (let i = 0; i < 2 * MONTH && !t.state.walkers.some((w) => w.bld === again.id); i++) t.step();
  expect(t.state.walkers.some((w) => w.bld === again.id)).toBe(true);
  t.undo();
  run(t, 2);
  expect(t.bld(shop.id)).toBeDefined();
});

test('building numbers above 65,536 still work', () => {
  const t = new Town(TEST_MAPS[0]);
  t.state.next = 65536;
  const road = t.map.start[2] + 1;
  t.pave([road]);
  const [x, y] = [road % t.map.size, Math.floor(road / t.map.size) + 1];
  const well = t.place('well', x, y)!;
  expect(t.buildingAt[tileAt(t, x, y)]).toBe(well.id);
  expect(t.place('well', x, y)).toBeNull();
  expect(t.remove(tileAt(t, x, y))).toBe(true);
});

test('automatic rounds improve once a month, not with each street tile', () => {
  const { town: t, wishes } = valleyLoop();
  for (const [kind, x, y] of wishes.slice(0, 3)) t.place(kind, x, y);
  t.setAuto(true);
  for (let y = 12; y < 28; y += 2) for (let x = 8; x < 26; x += 2) t.place('plot', x, y);
  const before = JSON.stringify(t.state.beats);
  t.pave([tileAt(t, 23, 13)]);
  expect(JSON.stringify(t.state.beats)).toBe(before);
  const homes = homesOn(t, t.state.beats[0].tiles).size;
  for (let i = 0; i < 850; i++) t.step();
  expect(homesOn(t, t.state.beats[0].tiles).size).toBeGreaterThanOrEqual(homes);
});

// The clock of the tests. It counts the work of the processor and not the time on the wall, because on a Mac that is busy with something
// else a test waits for its turn, and that says nothing about the game. Loaded before all tests: see bunfig.toml.
//
// A limit in a test, such as "}, 30000)", is meant for a quiet Mac. Bun would measure it on the wall. Here it is a limit of work, and a test
// gets twice as much of it, because a busy Mac also gives the slower of its cores. A test that goes over it fails with its own words.
// It counts all threads of a test, and it cannot see work in a child process. A test that waits for ever is only stopped after half an hour.

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  test as bunTest,
  describe,
  expect,
  expectTypeOf,
  jest,
  mock,
  setSystemTime,
  spyOn,
} from 'bun:test';
import { appendFileSync } from 'node:fs';

/** A copy: below, the names of Bun get other functions, and then the names of this import have those. */
const real = {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  jest,
  mock,
  setSystemTime,
  spyOn,
  test: bunTest,
};

/** Milliseconds that this process has worked, in all its threads. */
export function workNow() {
  const { user, system } = process.cpuUsage();
  return (user + system) / 1000;
}
/** A stopwatch. It gives the milliseconds of work since its start, and never more than the time on the wall: Bun also tidies up in other
 * threads, which a test need not pay. Use it in place of performance.now(). */
export function watch() {
  const [work, wall] = [workNow(), performance.now()];
  return () => Math.min(workNow() - work, performance.now() - wall);
}
/** A machine of GitHub is slower still, and check.yml gives more. */
const SLOW_CORES = Number(process.env.TEST_LIMITS_TIMES ?? 2);
/** For a test that measures a time itself. Strict on a Mac, and wider on a machine of GitHub, which is slower. It fails with the same word as
 * a limit of a whole test, because only such a failure may be tried again: see onlySlow in tools/check-groups.ts. */
export function quickEnough(ms: number, most: number, what = 'this') {
  const limit = most * Number(process.env.TEST_LIMITS_TIMES ?? 1);
  if (!(ms <= limit))
    throw new Error(`Too slow: ${what} took ${ms.toFixed(3)} ms, and its limit is ${limit.toFixed(3)} ms.`);
}
/** A fixed piece of work, of the kind that the rules do: objects, lists and a table. It never changes, so its time says how fast the core is. */
const pieces = Array.from({ length: 6000 }, (_, id) => ({
  id,
  x: (id * 7) % 192,
  y: (id * 13) % 192,
  heat: 0,
}));
const table = new Map(pieces.map((piece) => [piece.id, piece]));
function fixedWork() {
  let sum = 0;
  for (const piece of pieces) {
    const other = table.get((piece.id * 31) % pieces.length)!;
    piece.heat = (piece.heat + Math.abs(piece.x - other.x) + Math.abs(piece.y - other.y)) % 100;
    if (piece.heat > 50) sum += other.id;
  }
  return sum;
}
/** Milliseconds of that work on a quiet Mac. */
const FIXED = 0.1;
/** What small parts of the game cost, whatever else the computer does. A single time says how busy it is: a core can be taken away or be one
 * of the slow ones. So the same play runs several times, each from the same state, and of each part only the fastest time counts. Then the
 * fixed work, done between the rounds, says how fast the cores were. Gives milliseconds of a quiet Mac. Measured with a load of 18 to 36, and
 * on the slow cores alone, no number was twice its usual one. So a limit between two and three times that one finds code that became slower. */
export function costOf<Name extends string>(
  play: () => Record<Name, number[]>,
  rounds = 9,
): Record<Name, number[]> {
  let fixed = Number.POSITIVE_INFINITY;
  let best: Record<Name, number[]> | undefined;
  const pace = () => {
    for (let i = 0; i < 60; i++) {
      const spent = watch();
      fixedWork();
      fixed = Math.min(fixed, spent());
    }
  };
  for (let round = 0; round < rounds; round++) {
    pace();
    const times = play();
    best ??= times;
    for (const name of Object.keys(times) as Name[]) {
      if (times[name].length !== best[name].length)
        throw new Error(`Round ${round + 1} did other work: ${name}`);
      best[name] = best[name].map((ms, i) => Math.min(ms, times[name][i]));
    }
  }
  pace();
  for (const name of Object.keys(best!) as Name[])
    best![name] = best![name].map((ms) => (ms * FIXED) / fixed);
  return best!;
}
/** For a test without a limit of its own. */
const USUAL = 15_000;
const HANGS = 30 * 60_000;

let usual = USUAL;
let playing = '';
/** Another file begins, and it says its own limits. */
export function beginFile(file: string) {
  playing = file;
  usual = USUAL;
}

type Body = Parameters<typeof beforeAll>[0];
/** Bun also allows a body that calls "done". No test here does. */
type Simple = () => unknown;
function timed(name: string, body: Body, limit = usual) {
  return async () => {
    const spent = watch();
    await (body as Simple)();
    const work = spent();
    if (process.env.CHECK_TEST_TIMES && name)
      appendFileSync(process.env.CHECK_TEST_TIMES, `${JSON.stringify([playing, name, work / 1000])}\n`);
    if (work > SLOW_CORES * limit)
      throw new Error(
        `Too slow: ${(work / 1000).toFixed(1)} s of work for the processor, and its limit is ${SLOW_CORES} times ${limit / 1000} s.`,
      );
  };
}
/** One that is known to fail: see test.failing of Bun. */
const failing = (name: string, body: Body, limit?: number) =>
  real.test.failing(name, timed(name, body, limit), HANGS);
const test = Object.assign(
  (name: string, body: Body, limit?: number) => real.test(name, timed(name, body, limit), HANGS),
  { failing, skip: real.test.skip, todo: real.test.todo },
);
// On GitHub, Bun stops at the first look at test.only, also when no test uses it. So nobody looks before a test asks for it.
Object.defineProperty(test, 'only', { get: () => real.test.only });
const hook = (of: typeof real.beforeAll) => (body: Body, limit?: number) => of(timed('', body, limit), HANGS);

real.mock.module('bun:test', () => ({
  ...real,
  test,
  it: test,
  beforeAll: hook(real.beforeAll),
  beforeEach: hook(real.beforeEach),
  afterEach: hook(real.afterEach),
  setDefaultTimeout: (limit: number) => {
    usual = limit;
  },
}));

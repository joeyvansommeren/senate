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
/** A limit in milliseconds for a test that compares a time itself. Strict on a Mac, and wider on a machine of GitHub, which is slower. */
export const atMost = (ms: number) => ms * Number(process.env.TEST_LIMITS_TIMES ?? 1);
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

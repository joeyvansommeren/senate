import { expect, test } from 'bun:test';
import {
  afterRetry,
  failures,
  groups,
  onlySlow,
  slower,
  timings,
  withWork,
  workersAt,
} from '../tools/check-groups';
import { quickEnough } from './clock';

test('the three workers take the longest batches first and run every file exactly once', () => {
  const ordinary = Array.from({ length: 24 }, (_, i) => `test/${i}.test.ts`);
  const measured = Object.fromEntries(ordinary.map((file, i) => [file, i + 1]));
  const special = ['big-speed', 'fire-speed', 'stone-balance', 'theatre-balance', 'pit', 'wanted-years'].map(
    (name) => `test/${name}.test.ts`,
  );
  const random = ['test/random-player.test.ts', 'test/grove-law.test.ts'];
  const { apart, walks, batches } = groups([...ordinary, ...special, ...random], measured);
  expect(apart).toEqual(special);
  expect(walks).toEqual(random);
  expect(batches.flatMap((b) => b.files).sort()).toEqual(ordinary.sort());
  expect(batches.every((b) => b.seconds === 25)).toBe(true);
  const added = 'test/players/play-new.test.ts';
  const next = groups([...ordinary, added], measured);
  expect(next.batches.flatMap((b) => b.files)).toContain(added);
});

test('each failure belongs to its own file, even when two names are the same', () => {
  const log = 'test/one.test.ts:\n(fail) same\n(fail) more [3.05ms]\n\ntest/two.test.ts:\n(fail) same';
  expect(failures(log)).toEqual(['test/one.test.ts', 'test/one.test.ts', 'test/two.test.ts']);
  expect(failures('(fail) outside a file')).toEqual(['']);
});

test('the timing report keeps names and fails on missing results', () => {
  const xml = `<testsuites name="bun test" tests="1"><testsuite>
    <testcase name="&quot;one&quot; &amp; two" classname="" time="0.05" file="test/a.test.ts" />
  </testsuite></testsuites>`;
  expect(timings(xml)).toEqual([{ file: 'test/a.test.ts', name: '"one" & two', seconds: 0.05 }]);
  expect(() => timings(xml.replace('tests="1"', 'tests="2"'))).toThrow();
  expect(() => timings(xml.slice(0, -1))).toThrow();
  expect(() => timings(xml.replace('0.05', 'unknown'))).toThrow();
  expect(() => timings(xml.replace('tests="1"', 'tests="1" skipped="1"'))).toThrow();
});

test('the two readers of a town run together, even with no previous times', () => {
  const files = ['fire-players', 'town-order', 'levels-guide', 'balance-start'].map(
    (name) => `test/${name}.test.ts`,
  );
  const { batches } = groups(files, {});
  expect(batches).toHaveLength(2);
  expect(batches[0].files.sort()).toEqual([files[0], files[2]]);
  expect(batches[1].files.sort()).toEqual([files[3], files[1]]);
});

test('fewer groups run at once when the Mac has much else to do', () => {
  expect([2, 15, 16, 31, 32, 75].map((load) => workersAt(load, 16))).toEqual([3, 3, 2, 2, 1, 1]);
});

test('a test that became slower is named, whatever the wall said', () => {
  const row = (name: string, seconds: number) => ({ file: 'test/a.test.ts', name, seconds });
  // The wall saw a minute, and the processor worked for two seconds. Two tests may have one name.
  const lines = [2, 5].map((seconds) => JSON.stringify(['test/a.test.ts', 'one', seconds])).join('\n');
  expect(withWork([row('one', 60), row('one', 61), row('failed', 9)], lines)).toEqual([
    row('one', 2),
    row('one', 5),
    row('failed', 9),
  ]);
  const before = [row('one', 2), row('two', 2), row('small', 0.01), row('gone', 1)];
  const now = [row('one', 3.9), row('two', 4.1), row('small', 0.5), row('new', 9)];
  expect(slower(before, now)).toEqual([{ ...row('two', 4.1), was: 2 }]);
});

test('a file that fails only behind another one is no good file', () => {
  expect(afterRetry(false, true)).toBe('together');
  expect(afterRetry(false, false)).toBe('bad');
  // A core that had something else to do is no fault of a measurement.
  expect(afterRetry(true, true)).toBe('good');
  expect(afterRetry(true, false)).toBe('bad');
});

test('only a file whose failures were all too slow gets another chance', () => {
  const log = [
    'test/fire-speed.test.ts:',
    '(pass) another one [1.00ms]',
    'error: Too slow: this took 1.37 ms, and its limit is 1.00 ms.',
    '(fail) fire takes under a millisecond [390.46ms]',
    '',
    // This file measures too, and here its save is wrong.
    'test/pit.test.ts:',
    'error: Too slow: 31.0 s of work for the processor, and its limit is 2 times 15 s.',
    '(fail) a pit in a large town [31000.00ms]',
    'error: expect(received).toBe(expected)',
    '(fail) a save of a pit [3.00ms]',
    'test/gone.test.ts:',
    'TypeError: undefined is not an object',
    '(fail) a town [1.00ms]',
    '(fail) one without a word [1.00ms]',
  ].join('\n');
  expect([...onlySlow(log)]).toEqual(['test/fire-speed.test.ts']);
});
test('a measurement says the word that the check looks for', () => {
  expect(() => quickEnough(5, 1e-9)).toThrow(/^Too slow: /);
  expect(() => quickEnough(Number.NaN, 1)).toThrow(/^Too slow: /);
  quickEnough(1, 2);
});

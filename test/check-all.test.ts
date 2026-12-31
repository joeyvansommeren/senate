import { expect, test } from 'bun:test';
import { failures, groups, timings } from '../tools/check-groups';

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

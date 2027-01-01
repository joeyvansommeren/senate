// Runs before all tests: see bunfig.toml. Bun plays all test files in one process, so a rule or a number that one file changes
// and leaves changed is another game for all files after it. Once that kept two broken tests green for a whole day.
// When the next file loads, everything of the last one is over: then each shared table must be as it was.
import { afterAll } from 'bun:test';
import { appendFileSync, statSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { workTables } from '../src/view/workTables';
import { beginFile, workNow } from './clock';

// build.ts gives the game these tables. Here nobody builds it.
Object.assign(globalThis, { WORK_TABLES: workTables() });

const folder = resolve(import.meta.dir, '../src/data');
/** All tables of src/data, not the maps: they are large, and no rule writes in them. */
const files = [...new Bun.Glob('**/*.ts').scanSync(folder)]
  .filter((file) => !file.startsWith('maps/'))
  .sort();
const tables = await Promise.all(files.map((file) => import(resolve(folder, file))));

/** When each file of the game and of its tests last changed. Bun loads a file only when a test asks for it, so a pull or an
 * edit in the middle of a run plays old rules against new tests. That once looked like a cache that leaked. */
const root = resolve(import.meta.dir, '..');
const timesNow = () =>
  new Map(
    [...new Bun.Glob('{src,test}/**/*.ts').scanSync(root)].map((file) => [
      file,
      statSync(resolve(root, file), { throwIfNoEntry: false })?.mtimeMs,
    ]),
  );
const times = timesNow();
function movedFiles() {
  const now = timesNow();
  return [...new Set([...times.keys(), ...now.keys()])].filter((file) => times.get(file) !== now.get(file));
}

/** A text of everything in a table. Functions cannot change, only go away. */
const textOf = (value: unknown) =>
  JSON.stringify(value, (_, one) => {
    if (typeof one === 'function') return `function ${one.name}`;
    if (one instanceof Map || one instanceof Set) return [...one];
    return one === undefined ? 'undefined' : one;
  });
const look = () => files.map((file, i) => ({ file, text: textOf({ ...tables[i] }) }));
let before = look();
let playing = '';
const guilty: string[] = [];
let started = 0;
function check(next: string) {
  // Include work at module scope, such as the towns grown before the first test in corner.test.ts.
  if (process.env.CHECK_FILE_TIMES && playing)
    appendFileSync(
      process.env.CHECK_FILE_TIMES,
      `${JSON.stringify([playing, (workNow() - started) / 1000])}\n`,
    );
  started = workNow();
  const now = look();
  for (const [i, { file, text }] of now.entries())
    if (text !== before[i].text) guilty.push(`${playing} leaves src/data/${file} changed`);
  // Each file answers for itself only.
  before = now;
  playing = next;
  beginFile(next);
}

Bun.plugin({
  name: 'guard',
  setup(build) {
    build.onLoad({ filter: /\.test\.ts$/ }, async ({ path }) => {
      check(relative(root, path));
      return { contents: await Bun.file(path).text(), loader: 'ts' };
    });
  },
});
afterAll(() => {
  check('');
  const moved = movedFiles();
  if (moved.length)
    throw new Error(
      `${moved.length} files changed while the tests ran, so this run proves nothing. Run it again:\n${moved.slice(0, 5).join('\n')}`,
    );
  if (guilty.length) throw new Error(`Use the helpers of test/switches.ts:\n${guilty.join('\n')}`);
});

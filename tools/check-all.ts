// bun tools/check-all.ts, from the project root. As in checks.sh, run the page once after the tests.
import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { cpus, loadavg, tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import {
  afterRetry,
  failures,
  groups,
  onlySlow,
  slower,
  type Timing,
  timings,
  withWork,
  workersAt,
} from './check-groups';

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
function snapshot() {
  // Include new tests, tools, art, the index and edits that were undone during the run.
  const paths = git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
    .split('\0')
    .filter(Boolean);
  return JSON.stringify([
    git('rev-parse', 'HEAD'),
    git('status', '--porcelain', '-uno'),
    paths.map((path) => {
      const s = lstatSync(path, { bigint: true, throwIfNoEntry: false });
      return [path, String(s?.ctimeNs), String(s?.mtimeNs), String(s?.size)];
    }),
  ]);
}
const started = performance.now();
const before = snapshot();
const label = `${basename(process.cwd())} at ${git('rev-parse', '--short', 'HEAD')}`;
const logs = mkdtempSync(join(tmpdir(), 'check-all-'));
console.log(`Checking ${label}. Logs in ${logs}`);
const files = [...new Bun.Glob('test/**/*.test.ts').scanSync('.')].sort();
if (!files.length) throw Error('No test files found');
const report = Bun.file('dist/check-times.json');
const last: { files?: Record<string, number>; tests?: Timing[]; counts?: string } = (await report.exists())
  ? await report.json()
  : {};
const { apart, walks, batches } = groups(files, last.files ?? {});
const tests: Timing[] = [];
const times: Record<string, number> = {};
const retry = new Set<string>();
/** Those of them that were only too slow. */
const slow = new Set<string>();
/** A measurement of speed gets so many more tries alone. A core that had something else to do is not slow three times. */
const TRIES = 3;
let ok = true;

async function run(name: string, args: string[], env = {}) {
  const child = Bun.spawn([process.execPath, ...args], {
    stdout: 'pipe',
    stderr: 'pipe',
    env: { ...process.env, NO_COLOR: '1', ...env },
  });
  const [code, out, err] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  const log = `${out}\n${err}`;
  await Bun.write(join(logs, `${name}.log`), log);
  return { code, log };
}

/** Gives true if all of it passed. "isLast" says that a failure now is one. */
async function check(name: string, group: string[], alone = false, isLast = alone): Promise<boolean> {
  const xml = join(logs, `${name}.xml`);
  const clock = join(logs, `${name}.times`);
  const work = join(logs, `${name}.work`);
  const { code, log } = await run(
    name,
    // The limits of the tests count work and no time on the wall: see test/clock.ts.
    ['test', '--reporter=junit', `--reporter-outfile=${xml}`, ...group.map((f) => `./${f}`)],
    { CHECK_FILE_TIMES: clock, CHECK_TEST_TIMES: work },
  );
  const failed = failures(log);
  if (code || failed.length) console.error(log);
  for (const file of failed) if (group.includes(file) && !alone) retry.add(file);
  const slowHere = onlySlow(log);
  if (!alone) for (const file of slowHere) slow.add(file);
  // It failed again, and now for another reason.
  else for (const file of failed) if (!slowHere.has(file)) slow.delete(file);
  // A crash, import error or a failed shared-table guard must never disappear behind a retry.
  const total = Number(/^ *(\d+) fail$/m.exec(log)?.[1]);
  if (
    code !== Number(failed.length > 0) ||
    total !== failed.length ||
    failed.some((f) => !group.includes(f)) ||
    /^ *[1-9]\d* errors?$/m.test(log) ||
    (isLast && failed.length)
  )
    ok = false;
  try {
    const rows = withWork(timings(readFileSync(xml, 'utf8')), await Bun.file(work).text());
    const elapsed: Record<string, number> = Object.fromEntries(
      readFileSync(clock, 'utf8')
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line)),
    );
    const ran = new Set(rows.map((r) => r.file));
    if (ran.size !== group.length || group.some((f) => !ran.has(f) || !Number.isFinite(elapsed[f])))
      throw Error(
        `Missing or unexpected file in ${name}. Expected ${group.join(', ')}. Ran ${[...ran].join(', ')}`,
      );
    if (!alone) {
      tests.push(...rows);
      Object.assign(times, elapsed);
    }
    console.log(
      `${name}: ${rows.length} tests in ${group.length} files, ${failed.length} failed, ${Object.values(
        elapsed,
      )
        .reduce((a, b) => a + b, 0)
        .toFixed(1)} s`,
    );
  } catch (error) {
    console.error(name, error);
    ok = false;
  }
  return !failed.length;
}
let batch = 0;
/** Other work on this Mac goes on too. The first worker always works, and the others wait while there is more to do than cores. */
async function turn(number: number) {
  while (number > workersAt(loadavg()[0], cpus().length)) await Bun.sleep(10_000);
}
async function worker(number: number, first: string[] = []) {
  for (const file of first) await check(basename(file), [file]);
  while (batches.length) {
    await turn(number);
    const next = batches.shift();
    if (next) await check(`group-${++batch}`, next.files);
  }
}
console.log(`Load ${loadavg()[0].toFixed(0)} on ${cpus().length} cores`);
await Promise.all([worker(1, walks), worker(2), worker(3)]);
if (apart.length) await check('apart', apart);
for (const file of retry) {
  const tries = slow.has(file) ? TRIES : 1;
  let passed = false;
  for (let i = 1; i <= tries && !passed; i++)
    passed = await check(`alone-${i}-${basename(file)}`, [file], true, i === tries);
  if (afterRetry(slow.has(file), passed) !== 'together') continue;
  ok = false;
  console.error(`GOOD ALONE, BAD TOGETHER: ${file}. A file before it in its group leaves something changed.`);
}
console.log(`${tests.length} tests in ${Object.keys(times).length} files. Slowest 40 tests:`);
for (const { file, name, seconds } of tests.sort((a, b) => b.seconds - a.seconds).slice(0, 40))
  console.log(`${seconds.toFixed(2)} s  ${file}  ${name}`);
// A first report of this kind has nothing to compare with: before, the times were those on the wall.
const grown = last.counts === 'work' ? slower(last.tests ?? [], tests) : [];
if (grown.length)
  console.log(`SLOWER: ${grown.length} tests need more than twice the work of the last check:`);
for (const { file, name, seconds, was } of grown)
  console.log(`${was.toFixed(2)} -> ${seconds.toFixed(2)} s  ${file}  ${name}`);
console.log('Slowest 40 files, including setup:');
for (const [file, time] of Object.entries(times)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 40))
  console.log(`${time.toFixed(2)} s  ${file}`);
if (Object.keys(times).length === files.length) {
  mkdirSync('dist', { recursive: true });
  await Bun.write(report, JSON.stringify({ label, counts: 'work', files: times, tests }, null, 2));
  console.log('All times in dist/check-times.json');
} else ok = false;
const page = await run('page', ['run', 'check-page']);
if (page.code || !/^0 bad,/m.test(page.log) || /^BAD/m.test(page.log)) {
  ok = false;
  console.error(page.log);
} else
  console.log(
    page.log
      .split('\n')
      .filter((line) => /^(size |handbook |0 bad,)/.test(line))
      .join('\n'),
  );
// The form of the website, from the same build.
const small = await run('small', ['tools/check-small.ts']);
if (small.code || !/^0 bad$/m.test(small.log)) {
  ok = false;
  console.error(small.log);
} else console.log('The small form of the website: 0 bad');
if (snapshot() !== before) {
  console.error('The files changed during the check. Run it again.');
  ok = false;
}
console.log(`Total ${((performance.now() - started) / 1000).toFixed(1)} s`);
if (ok) console.log(`ALL GOOD for ${label}`);
else process.exitCode = 1;

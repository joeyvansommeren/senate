// bun tools/check-all.ts, from the project root. As in checks.sh, run the page once after the tests.
import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { failures, groups, type Timing, timings } from './check-groups';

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
const { apart, walks, batches } = groups(files, (await report.exists()) ? (await report.json()).files : {});
const tests: Timing[] = [];
const times: Record<string, number> = {};
const retry = new Set<string>();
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

async function check(name: string, group: string[], alone = false) {
  const xml = join(logs, `${name}.xml`);
  const clock = join(logs, `${name}.times`);
  const { code, log } = await run(
    name,
    // Bun stops a test after 5 seconds, and on a busy Mac that proves nothing. Tests of speed have limits of their own.
    [
      'test',
      '--timeout=30000',
      '--reporter=junit',
      `--reporter-outfile=${xml}`,
      ...group.map((f) => `./${f}`),
    ],
    { CHECK_FILE_TIMES: clock },
  );
  const failed = failures(log);
  if (code || failed.length) console.error(log);
  for (const file of failed) if (group.includes(file) && !alone) retry.add(file);
  // A crash, import error or a failed shared-table guard must never disappear behind a retry.
  const total = Number(/^ *(\d+) fail$/m.exec(log)?.[1]);
  if (
    code !== Number(failed.length > 0) ||
    total !== failed.length ||
    failed.some((f) => !group.includes(f)) ||
    /^ *[1-9]\d* errors?$/m.test(log) ||
    (alone && failed.length)
  )
    ok = false;
  try {
    const rows = timings(readFileSync(xml, 'utf8'));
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
}
let batch = 0;
async function worker(first: string[] = []) {
  for (const file of first) await check(basename(file), [file]);
  for (let next = batches.shift(); next; next = batches.shift()) await check(`group-${++batch}`, next.files);
}
await Promise.all([worker(walks), worker(), worker()]);
if (apart.length) await check('apart', apart);
for (const file of retry) await check(`alone-${basename(file)}`, [file], true);
console.log(`${tests.length} tests in ${Object.keys(times).length} files. Slowest 40 tests:`);
for (const { file, name, seconds } of tests.sort((a, b) => b.seconds - a.seconds).slice(0, 40))
  console.log(`${seconds.toFixed(2)} s  ${file}  ${name}`);
console.log('Slowest 40 files, including setup:');
for (const [file, time] of Object.entries(times)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 40))
  console.log(`${time.toFixed(2)} s  ${file}`);
if (Object.keys(times).length === files.length) {
  mkdirSync('dist', { recursive: true });
  await Bun.write(report, JSON.stringify({ label, files: times, tests }, null, 2));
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
if (snapshot() !== before) {
  console.error('The files changed during the check. Run it again.');
  ok = false;
}
console.log(`Total ${((performance.now() - started) / 1000).toFixed(1)} s`);
if (ok) console.log(`ALL GOOD for ${label}`);
else process.exitCode = 1;

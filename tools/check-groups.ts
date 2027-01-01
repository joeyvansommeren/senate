// The first run uses estimates for long plays. Later runs use the last measurement in this checkout.
// A time is only a scheduling hint. Discovery, pass/fail and time limits never depend on it.
const seconds: Record<string, number> = {
  'levels-guide': 150,
  'fire-players': 120,
  'levels-steward': 90,
  corner: 85,
  'big-growth': 80,
  'balance-sizes': 58,
  'balance-lake': 48,
  'pit-law': 45,
  'balance-start': 40,
  'balance-handsome': 36,
  'balance-valley': 30,
  'balance-mouth': 30,
  'visit-law': 30,
  'news-law': 30,
  'grove-repairs-3': 24,
  'great-trust': 40,
  annals: 20,
  'play-two': 15,
  'all-systems': 12,
  'grove-repairs-2': 12,
  'grove-repairs': 12,
};

export function groups(files: string[], measured: Record<string, number>) {
  // The balance tests start their own three players. The pit imports modules in child processes.
  // Keep the frame budgets away from other tests, even on a first run.
  const apart = files.filter((f) =>
    /(-speed|\/(wanted-years|stone-balance|theatre-balance|pit|water-scale|staff|table-review))\.test\.ts$/.test(
      f,
    ),
  );
  // Two long random walks have work limits and a timeout. Give each a fresh process on the same
  // worker, so they never compete with each other. The clock tests above run without other workers.
  const walks = files.filter((f) => /\/(random-player|grove-law)\.test\.ts$/.test(f));
  // Keep readers of the same town in one process. Either file can still run alone.
  const pending = new Set(files.filter((file) => !apart.includes(file) && !walks.includes(file)));
  const pairs = [
    ['test/levels-guide.test.ts', 'test/fire-players.test.ts'],
    ['test/balance-start.test.ts', 'test/town-order.test.ts'],
    ['test/annals.test.ts', 'test/balance-sizes.test.ts'],
  ];
  const jobs = [...pairs, ...Array.from(pending, (file) => [file])]
    .map((set) => set.filter((file) => pending.delete(file)))
    .filter((set) => set.length)
    .map((set) => ({
      set,
      time: set.reduce((total, file) => total + (measured[file] ?? seconds[file.slice(5, -8)] ?? 1), 0),
      tie: Math.random(),
    }));
  // Deal the longest files first. Several batches per worker let a free worker help a slower one.
  const batches = Array.from({ length: 12 }, () => ({ files: [] as string[], seconds: 0 }));
  for (const { set, time } of jobs.sort((a, b) => b.time - a.time || a.tie - b.tie)) {
    const next = batches.reduce((a, b) => (a.seconds <= b.seconds ? a : b));
    next.files.push(...set);
    next.seconds += Math.max(time, 0.01);
  }
  return {
    apart,
    walks,
    batches: batches.filter((b) => b.files.length).sort((a, b) => b.seconds - a.seconds),
  };
}

export interface Timing {
  file: string;
  name: string;
  seconds: number;
}

// Bun hides passing test names when its output is piped. Read its JUnit report, including tests
// declared in a helper. Keep the console log for errors in imports, hooks and the process itself.
export function timings(xml: string): Timing[] {
  const tests: Timing[] = [];
  for (const [tag] of xml.matchAll(/<testcase [^>]*>/g)) {
    const attr = (key: string) => {
      const match = new RegExp(` ${key}="([^"]*)"`).exec(tag);
      if (!match) throw Error(`Missing ${key} in ${tag}`);
      return match[1]
        .replaceAll('&quot;', '"')
        .replaceAll('&apos;', "'")
        .replaceAll('&gt;', '>')
        .replaceAll('&lt;', '<')
        .replaceAll('&amp;', '&');
    };
    const seconds = Number(attr('time'));
    if (!Number.isFinite(seconds) || seconds < 0) throw Error(`Invalid test time in ${tag}`);
    tests.push({ file: attr('file'), name: attr('name'), seconds });
  }
  if (
    !xml.includes('</testsuites>') ||
    tests.length !== Number(/<testsuites .*? tests="(\d+)"/.exec(xml)?.[1])
  )
    throw Error('Incomplete Bun test report');
  if (/<testsuites [^>]*skipped="[1-9]/.test(xml)) throw Error('Bun skipped tests');
  return tests;
}

export function failures(log: string) {
  const failed: string[] = [];
  let file = '';
  for (const line of log.split('\n')) {
    if (/^test\/.*\.test\.ts:$/.test(line)) file = line.slice(0, -1);
    if (line.startsWith('(fail) ')) failed.push(file);
  }
  return failed;
}

// bun tools/pit-law.ts [first seed] [number of towns] [processes]
// e.g. bun tools/pit-law.ts 17 1 1 to repeat one failure, including its reduction.
import { MONTH } from '../src/data/year';
import type { Town } from '../src/sim/town';
import { compareFuture, TownLaw } from '../test/law';
import { LAWS } from '../test/laws';
import { type Move, planMoves } from './pit-moves';
import { copyTown, opening, yards } from './pit-openings';

type Step = Move | { name: string; compare: number; interval: number };
const reloadStep = (compare: number, interval: number) => ({
  name: `reload and compare ${compare} ticks`,
  compare,
  interval,
});
interface Failure {
  tick: number;
  wrong: string;
  steps: Step[];
}
const signature = (wrong: string) =>
  wrong.startsWith('helpers:') || wrong.includes('outlook') ? wrong : wrong.replace(/\d+/g, '#');

/** Try all shorter subsequences in increasing length. The small number of moves per town makes
 * this exact. Failed commands are not steps. Keep the same symptom, not just any failed law. */
function* choices(steps: Step[], length: number, from = 0): Generator<Step[]> {
  if (!length) {
    yield [];
    return;
  }
  for (let i = from; i <= steps.length - length; i++)
    for (const rest of choices(steps, length - 1, i + 1)) yield [steps[i], ...rest];
}

function shortest(start: Town, failure: Failure): Failure {
  const name = failure.wrong.split(':')[0];
  const wanted = signature(failure.wrong);
  const laws = LAWS.filter((law) => law.name === name);
  for (let size = 0; size < failure.steps.length; size++) {
    for (const steps of choices(failure.steps, size)) {
      if (name === 'reload' && !steps.some((step) => 'compare' in step)) continue;
      const t = copyTown(start);
      const law = new TownLaw(t, laws);
      let valid = true;
      for (const step of steps) {
        if ('act' in step) {
          if (!step.act(t)) {
            valid = false;
            break;
          }
        } else if ('compare' in step) {
          // A shorter replay can diverge sooner. Stop the printed replay at that exact tick.
          const before = t.state.tick;
          const failed = compareFuture(t, step.compare, undefined, step.interval);
          if (failed && signature(failed.wrong) === wanted)
            return {
              tick: before + failed.elapsed,
              wrong: failed.wrong,
              steps: [...steps.slice(0, -1), reloadStep(failed.elapsed, step.interval)],
            };
        } else {
          for (let i = 0; i < step.ticks; i++) {
            t.step();
            if (t.state.tick % MONTH === 0) law.check();
          }
        }
      }
      if (!valid) continue;
      const wrong = law.check(true).find((one) => signature(one) === wanted);
      if (wrong) return { tick: t.state.tick, wrong, steps };
    }
  }
  return failure;
}

export function playPit(seed: number, short = false) {
  const setup = opening(seed);
  const start = setup.t;
  const moves = planMoves(setup);
  const t = copyTown(start);
  const law = new TownLaw(t, LAWS);
  const steps: Step[] = [];
  const failures = new Map<string, Failure>();
  const counts: Record<string, number> = {
    [t.map.key]: 1,
    [setup.theme]: 1,
    yards: yards(t).length,
    farmhouse: t.state.blds.filter((b) => b.kind === 'farmhouse').length,
    ticks: 0,
    full: 0,
  };
  const found = (wrong: string, last?: Step) => {
    const key = signature(wrong);
    if (!failures.has(key))
      failures.set(key, { tick: t.state.tick, wrong, steps: last ? [...steps, last] : steps.slice() });
  };
  const check = (all: boolean, last?: Step) => {
    if (all) counts.full++;
    for (const wrong of law.check(all)) found(wrong, last);
  };
  // Every tick in the daily test. In the survey only long waits use sampling. The books
  // and walkers still run every tick, and both sides of each move get two full checks.
  function wait(ticks: number) {
    const before = t.state.tick;
    const interval = short || ticks <= 40 ? 1 : 8;
    const tick = (i: number) => {
      counts.ticks++;
      t.news.length = 0;
      check(i <= 2 || i >= ticks - 1 || i % interval === 0, { name: `wait ${i}`, ticks: i });
    };
    const failure = compareFuture(t, ticks, tick, interval);
    if (!failure) return;
    const { wrong, elapsed: compare } = failure;
    if (!failures.has(signature(wrong)))
      failures.set(signature(wrong), {
        tick: before + compare,
        wrong,
        steps: [...steps, reloadStep(compare, interval)],
      });
    // If even the trial failed, the live town must still take the planned steps.
    if (t.state.tick === before)
      for (let i = 1; i <= ticks; i++) {
        t.step();
        tick(i);
      }
  }
  check(true);
  for (const move of moves) {
    if ('act' in move) {
      if (!move.act(t)) throw Error(`seed ${seed}: cannot reproduce ${move.name}`);
      steps.push(move);
      check(true);
    } else {
      wait(move.ticks);
      steps.push(move);
    }
    const kind = move.name.split(' ')[0];
    counts[kind] = (counts[kind] ?? 0) + 1;
    if (kind === 'raze') {
      const route = move.name.split(' ').slice(0, -1).join(' ');
      counts[route] = (counts[route] ?? 0) + 1;
    }
  }
  wait(short && setup.theme !== 'farm' ? 12 : 4 * MONTH);
  const reports = [...failures.values()].map((failure) => {
    const { tick, wrong, steps } = shortest(start, failure);
    const list: string[] = [];
    let elapsed = 0;
    for (const step of steps) {
      if ('ticks' in step) {
        elapsed += step.ticks;
        continue;
      }
      if (elapsed) list.push(`wait ${elapsed}`);
      elapsed = 0;
      list.push(step.name);
    }
    if (elapsed) list.push(`wait ${elapsed}`);
    return `seed ${seed} ${t.map.key} ${setup.theme}, tick ${tick}: ${wrong}\n  ${list.join(' → ') || 'opening'}`;
  });
  return { counts, reports };
}

function add(total: Record<string, number>, more: Record<string, number>) {
  for (const [key, n] of Object.entries(more)) total[key] = (total[key] ?? 0) + n;
}
function batch(from: number, towns: number) {
  const totals: Record<string, number> = { failed: 0, errors: 0, towns: 0 };
  for (let seed = from; seed < from + towns; seed++) {
    try {
      const { counts, reports } = playPit(seed);
      add(totals, counts);
      totals.towns++;
      if (reports.length) {
        totals.failed++;
        console.error(reports.join('\n'));
      }
    } catch (error) {
      // An incomplete run is not evidence that the game broke a law. Still try the other seeds.
      totals.errors++;
      console.error(`seed ${seed} did not finish`, error);
    }
  }
  return totals;
}
async function run(from: number, towns: number, processes: number) {
  const start = performance.now();
  const totals: Record<string, number> = {};
  if (processes === 1) add(totals, batch(from, towns));
  else
    await Promise.all(
      Array.from({ length: processes }, async (_, i) => {
        const offset = Math.floor((i * towns) / processes);
        const count = Math.floor(((i + 1) * towns) / processes) - offset;
        const child = Bun.spawn(
          [process.execPath, import.meta.path, '--worker', String(from + offset), String(count)],
          { stdout: 'pipe', stderr: 'inherit' },
        );
        const result = await new Response(child.stdout).text();
        if (await child.exited) throw Error(`worker ${i + 1} failed`);
        add(totals, JSON.parse(result));
      }),
    );
  const seconds = (performance.now() - start) / 1000;
  console.log(
    `${totals.towns} towns from ${from} in ${seconds.toFixed(1)} s on ${processes} processes, ${((60 * totals.towns) / seconds).toFixed(1)} towns/minute`,
  );
  console.log(JSON.stringify(totals));
  if (totals.errors) process.exitCode = 2;
  else if (totals.failed) process.exitCode = 1;
}
if (import.meta.main) {
  const args = Bun.argv.slice(2);
  if (args[0] === '--worker') console.log(JSON.stringify(batch(Number(args[1]), Number(args[2]))));
  else {
    const [from = 1, towns = 100, processes = 1] = args.map(Number);
    if (
      args.length > 3 ||
      ![from, towns, processes].every((n) => Number.isSafeInteger(n) && n >= 1) ||
      !Number.isSafeInteger(from + towns)
    )
      throw Error('Use bun tools/pit-law.ts [first seed] [towns] [processes] with positive integers');
    await run(from, towns, Math.min(processes, towns));
  }
}

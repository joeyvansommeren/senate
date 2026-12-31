// The very first program of the page. It stands before the packed parts: the patterns of the land need none of them, so they are
// begun while the browser still reads the rest of the page. The book has no land and leaves this program out.
import type { GroundNoise } from '../view/groundNoise';
import type { PatternWish } from '../view/rockWorker';
import type { Patterns } from './pageParts';
import { problem as reportProblem, scriptError } from './problems';

/** The program of src/view/rockWorker.ts, filled in by build.ts. */
declare const ROCK_WORKER: string;
/** Programs beside the page make the patterns of the rocks and the ground. What they cannot make, the game makes itself: see
 * src/view/rocks.ts, groundNoise.ts and groundPatches.ts. Each takes the next pattern as soon as it is free,
 * so all of them are ready at about the same time, on a quick computer and on a slow one. */
const PROGRAMS = Math.max(4, Math.min(8, (navigator.hardwareConcurrency || 4) - 2));
type Job = [wish: PatternWish, done: (made: never) => void, failed: (problem: unknown) => void];
function workOut(jobs: Job[]) {
  const url = URL.createObjectURL(new Blob([ROCK_WORKER], { type: 'text/javascript' }));
  let open = 0;
  const finish = (problem?: unknown) => {
    for (const [, , failed] of jobs.splice(0)) failed(problem);
    URL.revokeObjectURL(url);
  };
  for (let n = 0; n < PROGRAMS && jobs.length; n++) {
    let worker: Worker;
    try {
      worker = new Worker(url);
    } catch (problem) {
      reportProblem('worker', problem);
      // Some browsers allow no worker beside a page from disk. Workers that already started can finish the queue.
      if (open === 0) finish(problem);
      break;
    }
    open++;
    let job: Job | undefined;
    const stop = (problem?: unknown) => {
      worker.terminate();
      if (--open === 0) finish(problem);
    };
    const fail = (problem: unknown) => {
      reportProblem('worker', problem);
      job?.[2](problem);
      stop(problem);
    };
    const next = () => {
      job = jobs.shift();
      if (!job) return stop();
      try {
        worker.postMessage(job[0]);
      } catch (problem) {
        fail(problem);
      }
    };
    worker.onmessage = ({ data }) => {
      job![1](data as never);
      next();
    };
    worker.onerror = (event) => {
      event.preventDefault();
      fail(scriptError(event));
    };
    worker.onmessageerror = fail;
    next();
  }
}

/** Filled in by build.ts: so many patterns of the rocks and patches of the ground. */
declare const PATTERNS: { faces: number; patches: number };
function landscape(): Patterns {
  const jobs: Job[] = [];
  const wish = <Made>(what: PatternWish) =>
    new Promise<Made>((done, failed) => {
      jobs.push([what, done as Job[1], failed]);
    });
  const count = (n: number) => Array.from({ length: n }, (_, i) => i);
  // The slowest ones first: the first rock takes as long as four others.
  const rocks = Promise.all(count(PATTERNS.faces).map((face) => wish<Uint8Array>({ face })));
  const ground = wish<GroundNoise>('noise');
  const patches = Promise.all(count(PATTERNS.patches).map((patch) => wish<Uint8Array>({ patch })));
  // The game hears of a failure when it takes them.
  for (const one of [rocks, ground, patches]) one.catch(() => {});
  workOut(jobs);
  return { rocks, ground, patches };
}
globalThis.patterns = landscape();

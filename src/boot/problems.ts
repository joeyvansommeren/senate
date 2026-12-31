// The landscape workers start before the game script. Hold their errors only until it can hear them.
import type { Task } from '../blackbox/report';

type Listener = (task: Task, problem: unknown) => void;
declare global {
  var gameProblem: Listener | undefined;
  var earlyProblems: [Task, unknown][] | undefined;
}

export function problem(task: Task, error: unknown) {
  if (globalThis.gameProblem) globalThis.gameProblem(task, error);
  else {
    globalThis.earlyProblems ??= [];
    if (globalThis.earlyProblems.length < 200) globalThis.earlyProblems.push([task, error]);
  }
}

export function listenForProblems(hear: Listener) {
  globalThis.gameProblem = hear;
  for (const [task, error] of globalThis.earlyProblems ?? []) hear(task, error);
  globalThis.earlyProblems = undefined;
}

/** A worker on disk may give only the line and column. */
export function scriptError(event: ErrorEvent) {
  if (event.error instanceof Error) return event.error;
  const error = new Error();
  if (event.lineno) error.stack = `at script:${event.lineno}:${event.colno}`;
  return error;
}

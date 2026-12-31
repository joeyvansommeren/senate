// Works out the forecast of the harvest while the browser has nothing else to do. A copy of the town lives until
// December for it. That is far too long for one picture, so it goes in small steps between them.
import { type Forecasts, forecasting, isForecastNew } from '../sim/farms';
import type { Town } from '../sim/town';
import { ask } from './ask';
import { commands, game } from './game';

/** Milliseconds of work between two pictures. */
const SLICE = 4;
const whenIdle = window.requestIdleCallback ?? ((work: () => void) => setTimeout(work, 30));

/** The town that somebody asked about, and what is left to do. */
let job: { town: Town; steps: Generator<void, void> } | null = null;

/** The last forecast. If the town has changed since, a new one is on its way. */
export function forecastNow(): Forecasts | undefined {
  const { town } = game;
  if (!isForecastNew(town) && job?.town !== town) {
    const isIdle = !job;
    job = { town, steps: forecasting(town) };
    if (isIdle) whenIdle(goOn);
  }
  return ask.forecast(town);
}
function goOn() {
  if (job && job.town !== game.town) job = null;
  if (!job) return;
  const end = performance.now() + SLICE;
  while (performance.now() < end)
    if (job.steps.next().done) {
      job = null;
      commands.refresh();
      return;
    }
  whenIdle(goOn);
}

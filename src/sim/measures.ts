// The numbers that goals, hints and events ask about. An episode or a scenario names one of these and says how much is
// wanted, so a new goal needs no new code.
import type { Measure, SceneMeasure } from '../data/episodes/script';
import { WORKS } from '../data/works';
import { type Facts, inLoads, kindsOf, type Scene } from './story/facts';

/** With one decimal. */
export const decimal = (n: number) => Math.floor(n * 10) / 10;

export const SCENE_MEASURES: Record<SceneMeasure, (f: Scene) => number> = {
  people: (f) => f.people,
  plainPeople: (f) => f.plainPeople,
  decentHomes: (f) => f.decentHomes,
  settledHomes: (f) => f.settledHomes,
  foodMonths: (f) => decimal(f.food),
  templeStages: (f) => f.temple,
  templeOpen: (f) => Number(f.temple >= WORKS.temple.length),
  kilns: ({ t }) => kindsOf(t, 'kiln').length,
};
export const MEASURES: Record<Measure, (f: Facts) => number> = {
  ...SCENE_MEASURES,
  potteryLoads: (f) => inLoads(f.story.delivered),
  orderLoads: (f) => inLoads(f.story.order?.sent ?? 0),
  debtPaid: (f) => (f.story.debt ? 0 : 1),
};

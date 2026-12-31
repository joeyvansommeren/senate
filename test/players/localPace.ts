// Count the first appearance of each guide task and each actual letter. Wall notices and changed numbers do not count.
import { LETTER_GAP, scenarioOf } from '../../src/data/scenarios';
import { bookOf, scenarioGoals } from '../../src/sim/scenario';
import { guide } from '../../src/sim/story';
import { playScenario, type ScenarioPlan } from './scenario';

export function measurePace(id: string, plan: ScenarioPlan, start: number) {
  const def = scenarioOf(id);
  const tasks = new Map<string, number>();
  let first: number | undefined;
  const { town, report } = playScenario(def, plan, start, undefined, (t) => {
    const step = guide(t);
    if (step && !tasks.has(step.id)) tasks.set(step.id, t.month());
    if (
      first === undefined &&
      scenarioGoals(t).every((g) => !g.main || (g.atMost ? g.now <= g.of : g.now >= g.of))
    )
      first = t.month();
    if (step?.counts && !plan.isIdle && !t.countNow())
      throw new Error('The guide offered a count that failed');
  });
  const book = bookOf(town)!;
  const end = town.month();
  const letters = def.moments
    .filter((m) => m.from && m.id in book.told)
    .map((m) => book.told[m.id])
    .sort((a, b) => a - b);
  for (const [i, month] of letters.entries()) {
    // A letter can come before the player chooses to count later in that same month.
    if (month < 2 || month > end || month >= book.ends || (i > 0 && month - letters[i - 1] < LETTER_GAP))
      throw new Error(`${id} ${plan.name} ${start}: letters in months ${letters}, end ${end}`);
  }
  const dates = [0, ...tasks.values(), ...letters, end].sort((a, b) => a - b);
  let gap = 0;
  for (let i = 1; i < dates.length; i++) gap = Math.max(gap, dates[i] - dates[i - 1] - 1);
  return { town, report, first, end, gap, letters, tasks };
}

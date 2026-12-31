// bun tools/local-pace.ts the-island-cart 16
import { scenarioOf } from '../src/data/scenarios';
import { bookOf } from '../src/sim/scenario';
import { measurePace } from '../test/players/localPace';
import { localReader } from '../test/players/localReader';
import { LOCAL_PLANS } from '../test/players/localStories';
import { starts } from '../test/players/starts';

const [, , id, count = '16'] = Bun.argv;
const many = Number(count);
if (!LOCAL_PLANS[id] || !Number.isInteger(many) || many < 1)
  throw new Error('Give the name of a local story and a number of starts.');
const def = scenarioOf(id);
function range(list: number[]) {
  return list.length ? `${Math.min(...list)}–${Math.max(...list)}` : 'none';
}
for (const name of ['guide', ...LOCAL_PLANS[id].map((p) => p.name)]) {
  const ready: number[] = [];
  const ends: number[] = [];
  let won = 0,
    gap = 0,
    hungry = 0;
  for (const start of starts(many)) {
    const plan = name === 'guide' ? localReader(id) : LOCAL_PLANS[id].find((p) => p.name === name)!;
    const run = measurePace(id, plan, start);
    const book = bookOf(run.town)!;
    if (run.report?.isWon) won++;
    if (run.first !== undefined) ready.push(run.first);
    ends.push(run.end);
    gap = Math.max(gap, run.gap);
    hungry = Math.max(hungry, book.hungryMonths);
    if (
      !start ||
      !run.report ||
      run.report.isWon !== !!plan.wins ||
      run.gap > 5 ||
      (plan.wins && def.earlyCount && run.end === def.months)
    ) {
      console.log(
        id,
        name,
        start,
        book.state,
        run.first,
        run.end,
        run.gap,
        'letters',
        run.letters.join(','),
        'tasks',
        [...run.tasks.values()].join(','),
        run.report?.say,
      );
    }
    if (
      !run.report ||
      run.report.isWon !== !!plan.wins ||
      run.gap > 5 ||
      (plan.wins && run.first === undefined) ||
      (name === 'guide' && book.hungryMonths)
    )
      process.exitCode = 1;
  }
  console.log(
    'RESULT',
    id,
    name,
    `${won}/${many}`,
    'goals',
    range(ready),
    'end',
    range(ends),
    'gap',
    gap,
    'hungry',
    hungry,
  );
}

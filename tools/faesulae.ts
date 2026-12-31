// One batch at a time. Example: bun tools/faesulae.ts stern 0 3
import { OFFERS } from '../src/data/freePlay';
import { LEVELS, type Level } from '../src/data/levels';
import { FAESULAE } from '../src/data/maps';
import { guideRun } from '../test/players/levels';
import { starts } from '../test/players/starts';

const level = Bun.argv[2] as Level;
const first = Number(Bun.argv[3] ?? 0);
const count = Number(Bun.argv[4] ?? 3);
if (
  !Object.hasOwn(LEVELS, level) ||
  !Number.isInteger(first) ||
  first < 0 ||
  !Number.isInteger(count) ||
  count < 1
)
  throw new Error('Use bun tools/faesulae.ts calm|roman|stern [first start] [number of starts]');

for (const offset of starts(count)) {
  const start = first + offset;
  for (const [offer, { tool }] of OFFERS[FAESULAE.key].entries()) {
    // guideRun calls varied before the guide acts or the clock advances.
    const { firstDecent, debt, lateDebt, years } = guideRun(FAESULAE, level, offer, start);
    console.log(
      JSON.stringify({
        level,
        start,
        tool,
        firstDecent,
        debt,
        yearFive: years[4].coins,
        lateDebt,
        ...years[9],
      }),
    );
  }
}

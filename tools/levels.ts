// One map and level at a time: bun tools/levels.ts stern valley
import { OFFERS } from '../src/data/freePlay';
import { LEVELS, type Level } from '../src/data/levels';
import { RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { guideRun, stewardRun } from '../test/players/levels';
import { TRADES } from '../test/players/steward';

const level = process.argv[2] as Level;
const place = process.argv[3];
if (!Object.hasOwn(LEVELS, level) || !['valley', 'mouth'].includes(place))
  throw new Error('Use bun tools/levels.ts calm|roman|stern valley|mouth');
const map = place === 'valley' ? VALLEY : RIVER_MOUTH;

console.log(`## ${map.name} (${level})\n`);
console.log(
  '| Player | First Decent month | Deepest debt | Last month in debt | Year 2 | Year 5 | Year 10 |',
);
console.log('|---|---:|---:|---:|---:|---:|---:|');
function row(player: string, run: ReturnType<typeof stewardRun>) {
  const { firstDecent, debt, lateDebt, years } = run;
  const counts = [2, 5, 10].map((year) => {
    const { people, coins } = years[year - 1];
    return `${people}/${coins}`;
  });
  console.log(`| ${[player, firstDecent || '–', debt, lateDebt || '–', ...counts].join(' | ')} |`);
}

for (const trade of Object.values(TRADES)) row(`Steward, ${trade.name}`, stewardRun(map, level, trade));
for (const [i, offer] of OFFERS[map.key].entries()) row(`Guide, ${offer.tool}`, guideRun(map, level, i));
row('Careless potter', stewardRun(map, level, 'careless'));

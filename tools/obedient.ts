// The measure for the guide of free play: one line for each map about a town whose mayor only does what the sign says.
//   bun tools/obedient.ts                          four maps, 40 years, start 0
//   bun tools/obedient.ts --map comum --years 10   one map, and fewer years
//   bun tools/obedient.ts --start 3 --level stern  another start, another level
//   bun tools/obedient.ts --offer 1 --told         his second choice of work, with all that the sign said
import { LEVELS, type Level } from '../src/data/levels';
import { FREE_MAPS } from '../src/data/maps';
import { RANKS } from '../src/data/rank';
import { MONTH } from '../src/data/year';
import { Town } from '../src/sim/town';
import { obey, standsNow } from '../test/players/obedient';
import { varied } from '../test/players/starts';

const option = (name: string, usual: string) => {
  const at = Bun.argv.indexOf(`--${name}`);
  return at < 0 ? usual : (Bun.argv[at + 1] ?? '');
};
const number = (name: string, usual: number) => {
  const value = Number(option(name, String(usual)));
  if (!Number.isInteger(value) || value < 0) throw new RangeError(`--${name} wants a whole number`);
  return value;
};
const [years, start, offer] = [number('years', 40), number('start', 0), number('offer', 0)];
const level = option('level', 'roman') as Level;
if (!(level in LEVELS)) throw new RangeError(`--level is one of ${Object.keys(LEVELS).join(', ')}`);
const only = option('map', '');
const maps = FREE_MAPS.filter(({ key }) => !only || key === only);
if (!maps.length) throw new RangeError(`--map is one of ${FREE_MAPS.map(({ key }) => key).join(', ')}`);

/** "year 3, March" says nothing about the time that a person waits. So also the minutes at normal speed. */
const when = (month: number) => `year ${Math.floor(month / 12) + 1} (${Math.round(month * 0.7)} min)`;
for (const map of maps) {
  const town = varied(new Town(map, 'freePlay', level), start);
  const began = performance.now();
  const log = obey(town, years * 12, offer);
  const seconds = Math.round((performance.now() - began) / 1000);
  const { people, coins } = standsNow(town);
  const ranks = log.ranks.map((month, i) => `${RANKS[i].id} ${when(month)}`).join(', ') || 'no rank';
  const turns = [...log.turns].sort((a, b) => b[1] - a[1]);
  const cannot = [...log.cannot].sort((a, b) => b[1].times - a[1].times);
  const { longest } = log;
  const sum = turns.reduce((all, [, times]) => all + times, 0);
  console.log(
    [
      `${map.key}: ${ranks}`,
      log.lowest < 0
        ? `debt up to ${Math.round(-log.lowest)} coins, ${log.monthsInDebt} months below zero`
        : 'no debt',
      log.ruined === undefined ? 'not ruined' : `RUINED in ${when(log.ruined)}`,
      `longest ${Math.round(longest.ticks / MONTH)} months from ${when(longest.from)}: "${longest.sentence}"`,
      `${log.long.length} sentences of more than a year`,
      `${sum} turns within a month${turns.length ? `, most ${turns[0][1]}: ${turns[0][0]}` : ''}`,
      `${cannot.length} tasks that he could not do${cannot.length ? `: ${cannot.map(([task, { times, month }]) => `"${task}" ×${times} from year ${Math.floor(month / 12) + 1}`).join('; ')}` : ''}`,
      `at the end ${people} people, ${coins} coins`,
      `${seconds} s`,
    ].join(' | '),
  );
  if (!Bun.argv.includes('--told')) continue;
  for (const { month, id, task, did = '' } of log.told)
    console.log(`  ${when(month)} [${id}] ${task} -> ${did}`);
  for (const { sentence, months, from } of log.long)
    console.log(`  ${months} months from ${when(from)}: ${sentence}`);
}

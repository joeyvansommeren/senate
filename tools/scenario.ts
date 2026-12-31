// For writers of scenarios: is the file right, and can it be won?
// bun tools/scenario.ts check src/data/scenarios/creditor.yaml     says in plain words what is wrong
// bun tools/scenario.ts play src/data/scenarios/creditor.yaml      three players live in it, and tell what happened
//                                                               With a number behind it he plays each from so many starts, and
// a name takes one player only: how often he wins, and the lowest, middle and highest number of each goal.
import { FREE_MAPS } from '../src/data/maps';
import { addScenario } from '../src/data/scenarios';
import type { ScenarioDef } from '../src/data/scenarios/form';
import { readScenario } from '../src/data/scenarios/read';
import { countPeople } from '../src/sim/homes';
import { bookOf, FILLED, scenarioGoals } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { PLANS, playScenario, USUAL_PLANS } from '../test/players/scenario';

const [what, path, many, only] = process.argv.slice(2);
if (!path || !['check', 'play'].includes(what)) {
  console.log('Use: bun tools/scenario.ts check <file>\n     bun tools/scenario.ts play <file>');
  process.exit(1);
}

/** The definition, or every mistake in plain words. */
async function read(): Promise<{ def: ScenarioDef | null; problems: string[] }> {
  const file = Bun.file(path);
  if (!(await file.exists())) return { def: null, problems: [`There is no file ${path}.`] };
  const source = await file.text();
  let raw: unknown;
  try {
    raw = Bun.YAML.parse(source);
  } catch (error) {
    return {
      def: null,
      problems: [
        `The file cannot be read: ${(error as Error).message}. Look at the spaces before each line, and put a text with ": " in it between quotes.`,
      ],
    };
  }
  const { def, draft, problems } = readScenario(raw);
  addScenario(draft);
  const wrong = [
    ...problems.map((problem) => withLine(source, problem)),
    ...(FREE_MAPS.some(({ key }) => key === draft.map) ? buildScenario(draft).problems : []),
    ...unknownNumbers(draft),
  ];
  return { def: wrong.length ? null : def, problems: wrong };
}
/** Bun gives us the values without line numbers. Follow the lists in the writer's file, including short lines in braces. */
function withLine(source: string, problem: string) {
  const match = /^(map|goals|moments)(?:, number (\d+))?/.exec(problem);
  if (!match) return problem;
  const [, section, item] = match;
  const answer = /, answer (\d+)/.exec(problem)?.[1];
  const lines = source.split('\n');
  let at = lines.findIndex((line) => line.startsWith(`${section}:`));
  if (at < 0) return problem;
  // Look only at the dashes of this list. The answers are another list inside it.
  function entry(start: number, wanted: number) {
    let indent: number | undefined;
    let found = 0;
    for (let i = start + 1; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*(#|$)/.test(line)) continue;
      const spaces = line.search(/\S/);
      if (spaces <= lines[start].search(/\S/)) break;
      if (!line.trimStart().startsWith('- ')) continue;
      indent ??= spaces;
      if (spaces === indent && ++found === wanted) return i;
    }
    return start;
  }
  if (item) at = entry(at, Number(item));
  if (answer || problem.includes(', answers:')) {
    for (let i = at + 1; i < lines.length && !/^\s*- /.test(lines[i]); i++)
      if (/^\s*answers:/.test(lines[i])) {
        at = answer ? entry(i, Number(answer)) : i;
        break;
      }
  }
  return `Line ${at + 1}, ${problem}`;
}

/** "{sent}" is filled in by the game. A name that it does not know would stay in the text. */
function unknownNumbers(def: ScenarioDef): string[] {
  const names = [...JSON.stringify(def).matchAll(/\{(\w+)\}/g)].map(([, name]) => name);
  return [...new Set(names)]
    .filter((name) => !FILLED.includes(name))
    .map((name) => `texts: I do not know the number {${name}}. I know: ${FILLED.join(', ')}.`);
}

const { def, problems } = await read();
if (!def) {
  console.log(`${problems.length} ${problems.length === 1 ? 'thing is' : 'things are'} wrong:\n`);
  for (const problem of problems) console.log(`- ${problem}`);
  process.exit(1);
}
const { town } = buildScenario(def);
console.log(
  `"${def.name}" is right. ${countPeople(town)} people, ${def.months} months, ${def.moments.length} moments.`,
);

if (what === 'play' && many) {
  for (const plan of (PLANS[def.id] ?? USUAL_PLANS).filter(({ name }) => !only || name === only)) {
    const plays = Array.from({ length: Number(many) }, (_, start) => playScenario(def, plan, start));
    const won = plays.filter(({ report }) => report?.isWon).length;
    console.log(`\n${plan.name}: wins ${won} of ${many}`);
    // A player can fall back to a free answer when the planned one is too dear.
    for (const [letter, answer] of Object.entries(plan.answers)) {
      const choice = `${letter}/${answer}`;
      const used = plays.filter(({ town }) => bookOf(town)!.answers.includes(choice)).length;
      console.log(`  ${choice}: ${used} of ${many}`);
    }
    const middle = (what: string, list: number[]) => {
      const sorted = list.sort((a, b) => a - b);
      console.log(`  ${what.padEnd(44)} ${sorted[0]} / ${sorted[sorted.length >> 1]} / ${sorted.at(-1)}`);
    };
    for (const { id, text, of, measure, chosen } of def.goals)
      if (!chosen)
        middle(
          `${text} (${of})`,
          plays.map(
            ({ town, report }) =>
              bookOf(town)!.result?.[measure] ?? report?.goals.find((goal) => goal.id === id)?.now ?? 0,
          ),
        );
    middle(
      'people',
      plays.map(({ town }) => countPeople(town)),
    );
    middle(
      'coins',
      plays.map(({ town }) => Math.round(town.state.money)),
    );
    middle(
      'lowest coins',
      plays.map(({ months }) => Math.min(...months.map(({ coins }) => coins))),
    );
  }
} else if (what === 'play')
  for (const plan of PLANS[def.id] ?? USUAL_PLANS) {
    const played = playScenario(def, plan);
    const { report, months, log } = played;
    const end = played.town.state.freePlay!.ruined ? 'RUINED' : report?.isWon ? 'WON' : 'LOST';
    console.log(
      `\n${plan.name}: ${end} after ${played.town.month()} months, ${countPeople(played.town)} people`,
    );
    for (const { text, now, of, state } of scenarioGoals(played.town))
      console.log(`  ${state === 'done' ? 'yes' : 'no '}  ${text}: ${now} of ${of}`);
    const each = months.filter(({ month }) => month % 12 === 0);
    console.log(`  coins each year: ${each.map(({ coins }) => coins).join(', ')}`);
    console.log(`  what happened: ${log.join('; ')}`);
  }

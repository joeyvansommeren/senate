// For writers of sagas: is the folder right, and how does it read?
// bun tools/saga.ts check src/data/sagas/the-rivers     says in plain words what is wrong, with file and line, and what has to wait
// bun tools/saga.ts read src/data/sagas/the-rivers      prints the whole story as one page for each road. Read it aloud
// bun tools/saga.ts play src/data/sagas/the-rivers 8    a careful player lives through it from so many starts, and somebody who does nothing
import { readdir } from 'node:fs/promises';
import { addSaga } from '../src/data/sagas';
import type { Episode, SagaDef } from '../src/data/sagas/form';
import { readSaga } from '../src/data/sagas/read';
import type { MomentDef } from '../src/data/scenarios/form';
import { MONTH_NAMES, yearName } from '../src/data/text';
import { buildEpisode } from '../src/sim/saga';
import { unknownInTexts } from '../src/sim/scenario';
import { playSaga } from '../test/players/saga';
import { withLine } from './storyLines';

/** A file can come from a stranger, so nobody reads it before he knows its size. */
const MOST_BYTES = 200_000;
/** The files of a folder by their names, and their source for the line numbers. */
export async function filesIn(folder: string) {
  const files: Record<string, unknown> = {};
  const sources: Record<string, string> = {};
  const problems: string[] = [];
  const names = (await readdir(folder).catch(() => [])).filter((name) => name.endsWith('.yaml')).sort();
  for (const file of names) {
    const name = file.slice(0, -5);
    if (Bun.file(`${folder}/${file}`).size > MOST_BYTES) {
      problems.push(`${file}: This file is larger than ${MOST_BYTES / 1000} KB. An episode has about 12.`);
      files[name] = {};
      continue;
    }
    sources[name] = await Bun.file(`${folder}/${file}`).text();
    try {
      files[name] = Bun.YAML.parse(sources[name]);
    } catch (error) {
      problems.push(
        `${file}: The file cannot be read: ${(error as Error).message}. Look at the spaces before each line, and put a text with ": " in it between quotes.`,
      );
      files[name] = {};
    }
  }
  return { files, sources, problems };
}
/** Everything that is wrong, and what has to wait. */
export async function checkSaga(folder: string) {
  const { files, sources, problems } = await filesIn(folder);
  const read = readSaga(files);
  const { draft, notYet } = read;
  const numbered = (problem: string) => {
    const [, name, rest] = /^([\w-]+)\.yaml, (.*)$/s.exec(problem) ?? [];
    return name && sources[name] ? `${name}.yaml, ${withLine(sources[name], rest)}` : problem;
  };
  const wrong = [...problems, ...(problems.length ? [] : read.problems.map(numbered))];
  if (!wrong.length)
    for (const episode of draft.episodes) {
      const { file, town } = episode.episode;
      if (episode.episode.ready) {
        // What is hidden in it depends on the episodes before.
        addSaga(draft);
        wrong.push(
          ...buildEpisode(episode).problems.map((one) => `ready-${episode.episode.number}.yaml, ${one}`),
        );
      }
      if (town === 'new') wrong.push(...buildEpisode(episode).problems.map((one) => `${file}.yaml, ${one}`));
      for (const name of unknownInTexts(episode))
        notYet.push(`${file}.yaml, texts: Nobody can fill in {${name}} yet.`);
    }
  return { draft, problems: wrong, notYet, def: wrong.length || notYet.length ? null : draft };
}

// ---------- reading ----------
/** Each way through the saga, by the answers that choose a road. */
export function roadsOf({ episodes }: SagaDef): Episode[][] {
  let roads: Episode[][] = [[]];
  for (const number of new Set(episodes.map(({ episode }) => episode.number))) {
    const here = episodes.filter(({ episode }) => episode.number === number);
    roads = roads.flatMap((road) => here.map((one) => [...road, one]));
  }
  return roads;
}
function page(saga: SagaDef, road: Episode[]): string {
  const lines: string[] = [`# ${saga.name}`, '', saga.page, ''];
  for (const def of road) {
    const dateOf = (month: number) => {
      const at = def.start.month - 1 + month;
      return `${MONTH_NAMES[at % 12]} ${yearName(def.start.year + Math.floor(at / 12))}`;
    };
    lines.push('', `## ${def.episode.number}. ${def.name}`, `${dateOf(0)} to ${dateOf(def.months)}`, '');
    for (const { at, say } of def.episode.returns) lines.push(`(${at}) ${say}`);
    lines.push(
      ...def.cards.map((card) => `> ${card}`),
      '',
      ...def.goals.map(({ text, of, main }) => `- ${text} ${of}${main ? '' : ' (small)'}`),
    );
    for (const { say, task } of def.guide) lines.push('', say, `  **${task}**`);
    const inOrder = [...def.moments].sort((a, b) => (a.when.from ?? 0) - (b.when.from ?? 0));
    for (const moment of inOrder) lines.push('', ...letter(saga, moment, dateOf));
    if (def.episode.turn)
      lines.push(
        '',
        `The turn: ${def.episode.turn.gone.join()} goes. ${def.episode.turn.new.map(({ text, of }) => `${text} ${of}`).join()} comes.`,
      );
    lines.push(
      '',
      `### ${def.won.title}`,
      def.won.say,
      ...def.won.you.map(({ when, say }) => `- ${when.chosen?.join(' and ') ?? 'else'}: ${say}`),
    );
    lines.push(`“${def.won.thanks.line}” ${def.won.thanks.who}`, '', `### ${def.lost.title}`, def.lost.say);
  }
  return lines.join('\n');
}
function letter(
  { people }: SagaDef,
  { from, when, says, choices, remember }: MomentDef,
  dateOf: (month: number) => string,
) {
  const only = [
    ...(when.chosen ?? []),
    ...(when.goalDone ? [`${when.goalDone} done`] : []),
    ...(when.goalLost ? [`${when.goalLost} missed`] : []),
  ];
  return [
    `**${when.from === undefined ? '' : `${dateOf(when.from)}. `}${from ? people[from]?.name : 'On the wall'}**${only.length ? ` (if ${only.join(', ')})` : ''}`,
    says,
    ...choices.map(({ button, tells }) => `- ${button}. ${tells ?? ''}`),
    ...(remember ? [`(remembered: ${remember})`] : []),
  ];
}

// ---------- the command ----------
if (import.meta.main) {
  const [what, path, many] = process.argv.slice(2);
  if (!path || !['check', 'read', 'play'].includes(what)) {
    console.log(
      'Use: bun tools/saga.ts check <folder>\n     bun tools/saga.ts read <folder>\n     bun tools/saga.ts play <folder> [starts]',
    );
    process.exit(1);
  }
  const { def, draft, problems, notYet } = await checkSaga(path.replace(/\/$/, ''));
  const list = (title: string, lines: string[]) => {
    if (lines.length) console.log(`${title}\n\n${lines.map((line) => `- ${line}`).join('\n')}\n`);
  };
  list(`${problems.length} ${problems.length === 1 ? 'thing is' : 'things are'} wrong:`, problems);
  list(`${notYet.length} ${notYet.length === 1 ? 'thing has' : 'things have'} to wait for the game:`, notYet);
  if (what === 'read') for (const road of roadsOf(draft)) console.log(page(draft, road), '\n\n');
  else if (!def) process.exit(1);
  else
    console.log(
      `"${def.name}" is right. ${def.episodes.length} episodes, ${roadsOf(def).length} ${roadsOf(def).length === 1 ? 'road' : 'roads'}.`,
    );
  if (what === 'play' && def) {
    addSaga(def);
    for (const plan of ['careful', 'idle'] as const) {
      const plays = Array.from({ length: Number(many ?? 1) }, (_, start) => playSaga(def.id, plan, start));
      for (const [i] of plays[0].entries()) {
        const here = plays.flatMap((play) => play[i] ?? []);
        console.log(
          `${plan}, ${here[0]?.name}: wins ${here.filter(({ isWon }) => isWon).length} of ${plays.length}. ${here[0]?.goals}`,
        );
      }
    }
  }
}

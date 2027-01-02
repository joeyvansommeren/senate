// Reads the folder of a saga: one file with the page and the people, and one for each episode. Nothing in it is code, and nobody
// trusts it: a name that is not known, a text that is too long or a block in the wrong place gives one plain sentence with its
// file, and never a broken page.
import { BUILDINGS } from '../buildings';
import { ALL_GOODS } from '../goods';
import { FREE_MAPS } from '../maps';
import type { PersonDef, ScenarioDef } from '../scenarios/form';
import { FACES, plain, readScenario } from '../scenarios/read';
import { type Episode, isEpisode, PART_TOOLS, PARTS, type Part, type SagaDef } from './form';

type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const SAGA_LINES = [
  'id',
  'name',
  'line',
  'minutes',
  'home',
  'page',
  'people',
  'remembers',
  'warns',
  'debt',
  'episodes',
];
/** Of the page, in words. */
const MOST = { name: 6, line: 14, page: 40, warns: 14, debt: 30, who: 6 };
const MOST_EPISODES = 12;

export interface SagaFile {
  def: SagaDef | null;
  /** What could be read, also when something is wrong. */
  draft: SagaDef;
  /** "3.yaml, turn: One goal goes and one comes." */
  problems: string[];
  /** What is right, and what this version of the game cannot do yet. */
  notYet: string[];
}
/** The files by their names without the end: "saga", "1", "4-hill". "endings" belongs to a later step. */
export function readSaga(files: Record<string, unknown>): SagaFile {
  const problems: string[] = [];
  const notYet: string[] = [];
  const say = (at: string, what: string) => problems.push(`saga.yaml, ${at}: ${what}`);
  const raw = isFields(files.saga) ? files.saga : {};
  if (!isFields(files.saga))
    problems.push('saga.yaml: This file is missing, or it is no list of names and values.');
  for (const key of Object.keys(raw))
    if (!SAGA_LINES.includes(key))
      say('the file', `I do not know "${key.slice(0, 40)}". Here I know: ${SAGA_LINES.join(', ')}.`);
  const text = (value: unknown, at: string, most: number) => {
    if (typeof value !== 'string' || !value.trim()) {
      say(at, 'There is no text here.');
      return '';
    }
    const words = value.trim().split(/\s+/).length;
    if (words > most) say(at, `This has ${words} words. The most is ${most}.`);
    if (value.length > most * 30) say(at, 'This text is far too long.');
    return value.trim().replace(/\s*\n\s*/g, ' ');
  };
  const id = plain(raw.id);
  // "-away" is the name of its other town in the saves.
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(id) || id.endsWith('-away'))
    say('id', 'Use only small letters, numbers and "-", for example "the-rivers".');
  const [, least, most] = /^(\d+)\s*to\s*(\d+)$/.exec(plain(raw.minutes)) ?? [];
  if (!most) say('minutes', 'Write it like "150 to 210".');
  const minutes: [number, number] = [Number(least), Number(most)];
  const line = text(raw.line, 'line', MOST.line);
  const home = isFields(raw.home) ? raw.home : {};
  if (!FREE_MAPS.some(({ key }) => key === home.map))
    say('home, map', `Choose one of these maps: ${FREE_MAPS.map(({ key }) => key).join(', ')}.`);
  const yearOf = (value: unknown, at: string) => {
    const [, year, era] = /^(\d{1,3}) (BCE|CE)$/.exec(plain(value)) ?? [];
    if (!Number(year)) say(at, 'Write it like "10 BCE".');
    // The rules count 1 CE as 0.
    return era === 'BCE' ? -Number(year) : Number(year) - 1;
  };
  const people: Record<string, PersonDef> = Object.fromEntries(
    Object.entries(isFields(raw.people) ? raw.people : {}).map(([key, value]) => {
      const at = `people, ${key.slice(0, 40)}`;
      const one = isFields(value) ? value : {};
      const face = FACES.find((name) => name === one.face);
      if (!face)
        (/^[a-z]+$/.test(plain(one.face)) ? notYet : problems).push(
          `saga.yaml, ${at}, face: There is no face "${plain(one.face).slice(0, 40)}" yet. There are: ${FACES.join(', ')}.`,
        );
      return [
        key,
        {
          name: text(one.name, `${at}, name`, MOST.name),
          who: text(one.who, `${at}, who`, MOST.who),
          face: face ?? FACES[0],
          ...(one.born !== undefined && { born: yearOf(one.born, `${at}, born`) }),
        },
      ];
    }),
  );
  const remembers = (Array.isArray(raw.remembers) ? raw.remembers : []).map(plain);

  // ---------- the episodes, in the order of their numbers ----------
  const numberOf = (name: string) => Number.parseInt(name, 10);
  const names = Object.keys(files)
    .filter((name) => /^\d+(-[a-z0-9]+)?$/.test(name))
    .sort((a, b) => numberOf(a) - numberOf(b) || (a < b ? -1 : 1))
    .slice(0, MOST_EPISODES);
  for (const name of Object.keys(files)) {
    if (name === 'endings') notYet.push('endings.yaml: Endings come with step 9.');
    else if (/^ready-\d+$/.test(name)) continue;
    else if (name !== 'saga' && !names.includes(name))
      problems.push(`${name.slice(0, 40)}.yaml: Name an episode by its number, "1.yaml" or "4-hill.yaml".`);
  }
  if (!names.length) problems.push('There is no episode. The first one is the file 1.yaml.');
  const answersOf = (raw: unknown) =>
    (isFields(raw) && Array.isArray(raw.moments) ? raw.moments : []).flatMap((one) =>
      !isFields(one)
        ? []
        : [
            ...(Array.isArray(one.answers)
              ? one.answers.map((answer) => `${plain(one.id)}/${isFields(answer) ? plain(answer.id) : ''}`)
              : []),
            ...(one.remember ? [plain(one.remember)] : []),
          ],
    );
  const known = new Set<string>();
  const drafts: Episode[] = [];
  for (const name of names) {
    const earlier = names.filter((one) => numberOf(one) < numberOf(name));
    // Only what the saga promises to remember crosses over.
    const answers = earlier
      .flatMap((one) => answersOf(files[one]))
      .filter((answer) => remembers.includes(answer.split('/')[0]));
    const file = readScenario(files[name], {
      id,
      file: name,
      people,
      minutes,
      line,
      earlier: answers,
      remembers,
    });
    problems.push(...file.problems.map((problem) => `${name}.yaml, ${problem}`));
    notYet.push(...file.notYet.map((one) => `${name}.yaml, ${one}`));
    for (const answer of answersOf(files[name])) known.add(answer.split('/')[0]);
    if (isEpisode(file.draft)) drafts.push(file.draft);
  }
  for (const one of remembers)
    if (!known.has(one)) say('remembers', `No letter of any episode is called "${one.slice(0, 40)}".`);
  for (const [name, file] of Object.entries(files)) {
    const [, number] = /^ready-(\d+)$/.exec(name) ?? [];
    if (!number) continue;
    const ready = readReady(file, plain(home.map), (at, what) =>
      problems.push(`${name}.yaml, ${at}: ${what}`),
    );
    const whose = drafts.filter(
      ({ episode }) => episode.number === Number(number) && episode.town === 'home',
    );
    if (!whose.length)
      problems.push(`${name}.yaml: No episode with this number is played in the town of the player.`);
    for (const { episode } of whose) episode.ready = ready;
  }
  checkOrder(drafts, problems);
  checkRoads(drafts, problems);
  checkTools(drafts, problems);
  const last = Math.max(0, ...drafts.map(({ episode }) => episode.number));
  const all = raw.episodes === undefined ? last : Number(raw.episodes);
  if (!Number.isInteger(all) || all < last || all > MOST_EPISODES)
    say(
      'episodes',
      `Write how many there will be, ${last} to ${MOST_EPISODES}. Leave it out if all are here.`,
    );
  const def: SagaDef = {
    id,
    all,
    name: text(raw.name, 'name', MOST.name),
    line,
    minutes,
    home: { map: plain(home.map), family: text(home.family, 'home, family', 2) },
    page: text(raw.page, 'page', MOST.page),
    people,
    remembers,
    ...(raw.warns !== undefined && { warns: text(raw.warns, 'warns', MOST.warns) }),
    ...(raw.debt !== undefined && { debt: text(raw.debt, 'debt', MOST.debt) }),
    episodes: drafts,
  };
  return { def: problems.length || notYet.length ? null : def, draft: def, problems, notYet };
}

/** A town for who has none: coins, goods in loads, and the same lines as the town of a first episode. */
function readReady(
  raw: unknown,
  map: string,
  say: (at: string, what: string) => void,
): Episode['episode']['ready'] {
  const file = isFields(raw) ? raw : {};
  for (const key of Object.keys(file))
    if (!['coins', 'stock', 'town'].includes(key))
      say('the file', `I do not know "${key.slice(0, 40)}". Here I know: coins, stock, town.`);
  const isCount = (n: unknown, most: number): n is number =>
    Number.isInteger(n) && Number(n) >= 0 && Number(n) <= most;
  if (!isCount(file.coins, 100_000)) say('coins', 'Write a whole number from 0 to 100000.');
  const stock = Object.entries(isFields(file.stock) ? file.stock : {});
  for (const [good, loads] of stock)
    if (!(ALL_GOODS as string[]).includes(good) || !isCount(loads, 200))
      say('stock', `"${good.slice(0, 40)}" needs a good and a number of loads from 0 to 200.`);
  const lines = Array.isArray(file.town) ? file.town.map(plain) : [];
  if (!lines.length || lines.length > 400 || lines.some((line) => line.length > 80))
    say('town', 'Write a list of 1 to 400 short lines, such as "street 3,24 to 9,24".');
  return {
    map,
    coins: Number(file.coins),
    stock: Object.fromEntries(stock),
    town: lines.slice(0, 400),
  } as Episode['episode']['ready'];
}

/** Does one episode lead to the next? */
function checkOrder(episodes: Episode[], problems: string[]) {
  const say = ({ episode }: Episode, what: string) => problems.push(`${episode.file}.yaml, ${what}`);
  const monthOf = ({ start }: ScenarioDef) => start.year * 12 + start.month - 1;
  const numbers = [...new Set(episodes.map(({ episode }) => episode.number))];
  numbers.forEach((number, i) => {
    const here = episodes.filter((one) => one.episode.number === number);
    if (number !== i + 1) say(here[0], `number: After ${i} comes ${i + 1}, and not ${number}.`);
    if (here.length > 1)
      for (const one of here)
        if (!one.episode.when?.chosen?.length)
          say(one, 'when: Two episodes have this number. Say which answer leads here.');
    for (const one of here) {
      if (number === 1 && one.episode.town !== 'new')
        say(one, 'town: The first episode needs a list of streets and homes, or an empty one.');
      if (number === 1 && one.episode.stockAside) say(one, 'stock: Nobody has set anything aside yet.');
      const before = episodes.filter(({ episode }) => episode.number === number - 1);
      for (const last of before)
        if (monthOf(one) < monthOf(last) + last.months)
          say(one, `starts: Episode ${number - 1} ends later than this.`);
    }
  });
}

/** Each answer of the letter that parts the roads leads to just one episode. */
function checkRoads(episodes: Episode[], problems: string[]) {
  for (const number of new Set(episodes.map(({ episode }) => episode.number))) {
    const here = episodes.filter((one) => one.episode.number === number);
    const roads = here.flatMap((one) =>
      one.episode.when?.chosen?.length ? [{ one, chosen: one.episode.when.chosen }] : [],
    );
    if (!roads.length) continue;
    const say = (file: string, what: string) => problems.push(`${file}.yaml, when: ${what}`);
    const [letter] = roads[0].chosen[0].split('/');
    for (const { one, chosen } of roads)
      if (chosen.length !== 1 || chosen[0].split('/')[0] !== letter)
        say(
          one.episode.file,
          `All roads to one number part at the same letter, each with one answer. The first one is "${letter}".`,
        );
    const moment = episodes.flatMap(({ moments }) => moments).find(({ id }) => id === letter);
    for (const { id } of moment?.choices ?? []) {
      const answer = `${letter}/${id}`;
      const ways = roads.filter(({ chosen }) => chosen.includes(answer));
      if (!ways.length) say(here[0].episode.file, `The answer "${answer}" leads nowhere.`);
      if (ways.length > 1) say(ways[1].one.episode.file, `Two episodes wait for "${answer}".`);
    }
  }
}
/** What an episode hides stays hidden in that town until one opens it. So its guide may not ask for it. */
function checkTools(episodes: Episode[], problems: string[]) {
  let hidden: Part[] = [];
  const wasOpen = new Set<string>();
  for (const one of episodes) {
    const { file, town, hides, opens, closed } = one.episode;
    const before = town === 'new' ? [] : hidden;
    const now = PARTS.filter(
      (part) => (before.includes(part) || hides.includes(part)) && !opens.includes(part),
    );
    // A road that leads away leaves the town at home as it was.
    if (town === 'home' || one.episode.number === 1) hidden = now;
    const shut = new Set<string>([...closed, ...now.flatMap((part) => [...PART_TOOLS[part]])]);
    // What he could build before may stand there.
    for (const kind of Object.keys(BUILDINGS)) if (!shut.has(kind)) wasOpen.add(kind);
    for (const { id, measure, parts, easier } of [...one.goals, ...(one.episode.turn?.new ?? [])])
      for (const part of [...(parts ?? [{ measure }]), ...(easier ? (easier.parts ?? [easier]) : [])]) {
        const [what, which] = part.measure.split(':');
        const isShut =
          what === 'feast' ? shut.has(which) : ['stages', 'built'].includes(what) && !wasOpen.has(which);
        if (isShut)
          problems.push(`${file}.yaml, goals, ${id}: "${which}" is hidden or closed in this episode.`);
      }
    one.guide.forEach(({ tool }, i) => {
      if (tool && shut.has(tool))
        problems.push(
          `${file}.yaml, guide, number ${i + 1}, tool: "${tool}" is hidden or closed in this episode.`,
        );
    });
  }
}

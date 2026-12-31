// Makes the website of the game in dist/web: the page, the game itself and its pictures. Use: bun run build && bun web/build.ts
// [base] [address]. The base is the folder on the website, such as /senate/. Without it the page also opens from the disk.
import { cp, mkdir, rm } from 'node:fs/promises';
import { EPISODE_LIST } from '../src/data/episodes';
import { SCENARIOS } from '../src/data/scenarios';

const [base = './', address = 'https://www.joeyvansommeren.com/senate/'] = process.argv.slice(2);
const onSite = base !== './';
// On the website the files lie in the folder of that name, so that one set of links works everywhere.
const out = `dist/web${onSite ? base.replace(/\/$/, '') : ''}`;
const GITHUB = 'https://github.com/joeyvansommeren/senate';

/** What the accounts of the town in the pictures said on the first of each month: money, people, free hands, food. */
const YEAR = {
  june: ['June, 15 BCE', '908', '2,090', '283', '4 months'],
  september: ['September, 15 BCE', '1,179', '2,130', '358', '5 months'],
  november: ['November, 15 BCE', '1,211', '2,180', '393', '5 months'],
  january: ['January, 14 BCE', '1,282', '2,130', '390', '5 months'],
  april: ['April, 14 BCE', '1,817', '2,130', '340', '4 months'],
};

const safe = (text: string) => text.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
/** The first two episodes play before anybody writes letters, so they have no line of their own. */
const FIRST: Record<number, string> = {
  1: 'You are free since yesterday. The kiln has been cold for longer.',
  2: 'The harvest and the big order fall in the same month.',
};
const stories = [...EPISODE_LIST, ...SCENARIOS].map(
  (story) =>
    `<li><b>${safe(story.name)}</b>${safe('line' in story ? story.line : FIRST[(story as { number: number }).number]!)}</li>`,
);

// A real letter of the game, as somebody writes it and as a player reads it.
const FILE = 'her-line';
const LETTER = 'boat';
const source = await Bun.file(`src/data/scenarios/${FILE}.yaml`).text();
const yaml = source
  .split(/\n(?= {2}- id: )/)
  .find((part) => part.startsWith(`  - id: ${LETTER}\n`))!
  .replace(/^ {2}/gm, '')
  .trim();
interface Story {
  people: Record<string, { name: string; who: string }>;
  moments: { id: string; from: string; says: string; answers: { button: string }[] }[];
}
const story = Bun.YAML.parse(source) as Story;
const { from, says, answers } = story.moments.find(({ id }) => id === LETTER)!;
const writer = story.people[from]!;
const buttons = answers.map(({ button }) => `<span>${safe(button)}</span>`).join('');
const letter = `<b>${safe(writer.name)}, ${safe(writer.who)}</b><p>${safe(says)}</p><div class="answers">${buttons}</div>`;

const words: Record<string, string> = {
  base,
  address,
  ext: onSite ? '' : '.html',
  github: GITHUB,
  home: onSite ? '/' : 'https://joeyvansommeren.com',
  size: String(Math.round(Bun.file('dist/index.html').size / 1e6)),
  count: String(stories.length),
  stories: stories.join('\n'),
  yaml: safe(yaml),
  letter,
  year: JSON.stringify(YEAR),
  about: JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: 'Senate',
    url: address,
    description: 'A free Roman city-builder in pixel art. Play it in your browser or keep a copy.',
    image: `${address}media/june.webp`,
    genre: 'City-building game',
    gamePlatform: 'Web browser',
    playMode: 'SinglePlayer',
    inLanguage: 'en',
    isAccessibleForFree: true,
    license: `${GITHUB}/blob/main/LICENSE`,
    author: { '@type': 'Person', name: 'Joey van Sommeren', url: 'https://www.joeyvansommeren.com' },
  }),
  skin: await Bun.file('web/skin.css').text(),
};
const page = (await Bun.file('web/page.html').text()).replace(/\{(\w+)\}/g, (all, word) => words[word] ?? all);

await rm('dist/web', { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp('web/media', `${out}/media`, { recursive: true });
await cp('dist/index.html', `${out}/play.html`);
await Bun.write(`${out}/index.html`, page);
console.log('page', Math.round(page.length / 1024), 'KB,', stories.length, 'stories');

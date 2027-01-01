// Makes the website of the game in dist/web: the page, the game itself and its pictures. The game is there twice: a small page that
// fetches its files when a town needs them, and the complete game in one file, to keep. Use: bun run build && bun web/build.ts
// [base] [address] [--release=first|next]. The base is the folder on the website, such as /senate/. Without it the page also opens from the disk.
import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { EPISODE_LIST } from '../src/data/episodes';
import { SCENARIOS } from '../src/data/scenarios';
import { type FileList, keepFiles, siteToKeep } from '../tools/keepFiles';
import { SHARE } from '../tools/share-picture';

/** Where the page really is: for search engines, and for the picture of a shared link. When joeyvansommeren.com/senate leads here, this is the
 * one line to change. */
const ADDRESS = 'https://senate-seven.vercel.app/senate';
const [base = './', address = ADDRESS] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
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
  shareWidth: String(SHARE.width),
  shareHeight: String(SHARE.height),
  // A page from the disk may not fetch a file beside it. There the complete game plays.
  play: onSite ? 'play' : 'offline.html',
  offline: onSite ? 'offline' : 'offline.html',
  github: GITHUB,
  home: 'https://www.joeyvansommeren.com',
  size: String(Math.round(Bun.file('dist/index.html').size / 1e6)),
  film: String(Math.round(Bun.file('web/media/town.mp4').size / 1e6)),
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
    image: `${address}/media/share.jpg`,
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
await cp('dist/small/index.html', `${out}/play.html`);
await cp('dist/small/files', `${out}/files`, { recursive: true });
await cp('dist/index.html', `${out}/offline.html`);
const files = await readdir(`${out}/files`);
// The setting stands in vercel.json. See tools/keepFiles.ts.
const release = process.argv.find((arg) => arg.startsWith('--release='))?.split('=')[1];
const site = siteToKeep(release, process.env);
const { list, old, left } = site
  ? await keepFiles(`${site}${base}`, files, new Date().toISOString().slice(0, 10), release === 'first')
  : { list: { now: files, gone: {} } satisfies FileList, old: new Map<string, Uint8Array>(), left: 0 };
if (left) console.warn(`${left} older files had no room. Pages that are open for a long time may miss them.`);
for (const [file, bytes] of old) await Bun.write(`${out}/files/${file}`, bytes);
await Bun.write(`${out}/files.json`, JSON.stringify(list));
await Bun.write(`${out}/index.html`, page);
// Whoever gets the link sees this picture, and nobody here would notice that it is gone.
const shared = /property="og:image" content="([^"]+)"/.exec(page)?.[1] ?? '';
const picture = Bun.file(out + shared.slice(address.length));
if (!shared.startsWith(`${address}/`) || !(await picture.exists()))
  throw Error(`The picture of a shared link does not exist: ${shared || 'none'}`);
// The page tells its size, and a chat refuses a large file. In a JPEG the part FFC0 or FFC2 holds the height and the width.
const bytes = Buffer.from(await picture.arrayBuffer());
let part = 2;
while (part < bytes.length && ![0xc0, 0xc2].includes(bytes[part + 1])) part += 2 + bytes.readUInt16BE(part + 2);
const [height, width] = [bytes.readUInt16BE(part + 5), bytes.readUInt16BE(part + 7)];
if (width !== SHARE.width || height !== SHARE.height || bytes.length >= SHARE.most)
  throw Error(`The picture of a shared link is ${width} x ${height} and ${bytes.length} bytes. Run: bun tools/share-picture.ts`);
console.log('page', Math.round(page.length / 1024), 'KB,', stories.length, 'stories,', files.length, 'files and', old.size, 'of older releases');

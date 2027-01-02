// Makes one file that opens without a server. The code goes into it packed, and the sprite sheets as they are, both as text:
// see src/boot. Nothing is read from anywhere else. The same code and sheets also become dist/small: a small page with files
// beside it, for the website. web/build.ts puts it there.
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { toText } from './src/boot/bytes';
import { PAGE_OPEN } from './src/data/text/page-open';
import { TITLE } from './src/data/text/ui';
import { PATCH_NAMES } from './src/view/groundPatches';
import { FACE_KINDS } from './src/view/rockSizes';
import { workTables } from './src/view/workTables';
import { licenceText, ownText } from './tools/licences';
import { neededSheets, rowsOn, wordsOfCode } from './tools/neededSheets';
import { COMPLETE, FIRST_VISIT, weigh } from './tools/pageSize';
import { reportWords } from './tools/reportWords';
import { sheetFiles } from './tools/sheets';

// Use: bun run build.ts [entry] [out]. Without names it makes the game; tools/scale.ts makes a page of its own.
const [entry = 'src/ui/main.ts', out = 'dist/index.html'] = process.argv.slice(2);

// A study can build from art/make.sh's OUT without replacing the checked-in sheets.
const dir = resolve(process.env.ART_DIR ?? 'art/out');

const now = new Date();
const built = `${now.getDate()} ${now.toLocaleString('en-GB', { month: 'long' })} ${now.getFullYear()}`;

/** How the great works grow, as the artist wrote it: src/view/workTables.ts. */
const greatWorks = workTables(resolve(dir, 'works'));
const works = JSON.stringify(greatWorks);

const isGame = entry === 'src/ui/main.ts';
const drawn: Record<string, number[]> = await Bun.file(resolve(dir, 'sprites.json')).json();
const themes: string[] = await Bun.file(resolve(dir, 'sheets.json')).json();
// The art is ahead of the rules. What no rule can show stays out: see tools/neededSheets.ts. A study keeps all of it.
const bookPages = isGame ? await bookArt() : undefined;
/** For tools/check-small.ts: "all" leaves nothing out, and is what the two forms are compared with. "without:gods" leaves out one
 * theme too many, to see that the check notices. */
const wish = process.env.SHEETS;
const sheets =
  isGame && wish !== 'all'
    ? neededSheets(drawn, themes, await wordsOfCode(), greatWorks, bookPages!.names)
    : new Set(themes.keys());
if (wish?.startsWith('without:'))
  for (const [i, theme] of themes.entries()) if (theme === wish.slice('without:'.length)) sheets.delete(i);
const table = rowsOn(drawn, sheets);
/** A land outside Italy is a program of its own, and only that one knows the places of its pictures: see src/view/lands.ts. */
const LANDS = ['north'];
const rowsOf = (isIn: (theme: string) => boolean) =>
  rowsOn(table, new Set([...sheets].filter((i) => isIn(themes[i]))));
const home = isGame ? rowsOf((theme) => !LANDS.includes(theme)) : table;
const left = new Set(themes.filter((_, i) => !sheets.has(i)));
if (left.size)
  console.log(`not in the game yet: ${themes.length - sheets.size} sheets of`, [...left].join(', '));

async function bundle(file: string, more: Partial<Bun.BuildConfig> = {}) {
  const made = await Bun.build({
    entrypoints: [file],
    target: 'browser',
    minify: true,
    splitting: false,
    define: { BUILT: JSON.stringify(built), WORK_TABLES: works },
    ...more,
  });
  if (!made.success) {
    console.error(made.logs);
    process.exit(1);
  }
  return made.outputs[0].text();
}
// A worker is a file of its own, and this game is one file. So its code lies in the game as text.
const packer = await bundle('src/blackbox/packWorker.ts');
const painter = await bundle('src/view/italyWorker.ts');
/** Pictures in art/out that the code imports by themselves. */
const pictures = new Map<string, Uint8Array>();
const artConfig = (rows: typeof table): Partial<Bun.BuildConfig> => ({
  // The names stay in the page that measures, so that a profile can be read.
  plugins: [
    {
      name: 'art-tables',
      setup(build) {
        // The programs for the graphics card stand in these files as text, so their comments would travel to every player.
        build.onLoad({ filter: /\/src\/view\/.*\.ts$/ }, async ({ path }) => ({
          contents: (await Bun.file(path).text()).replace(/^[ \t]*\/\/.*$/gm, ''),
          loader: 'ts',
        }));
        // Keep the desk pictures inside the compressed program, even in a build with no output folder.
        build.onLoad({ filter: /\/art\/icons\/.*\.png$/ }, async ({ path }) => ({
          contents: `data:image/png;base64,${Buffer.from(await Bun.file(path).bytes()).toString('base64')}`,
          loader: 'text',
        }));
        // The snow mask in roofs.webp uses the sheet positions from the same draw.
        build.onResolve({ filter: /\/art\/out\/[\w/-]+\.(json|webp)$/ }, ({ path }) => ({
          path: resolve(dir, path.split('/art/out/').at(-1)!),
        }));
        build.onLoad({ filter: /\/sprites\.json$/ }, () => ({
          contents: JSON.stringify(rows),
          loader: 'json',
        }));
        // Those of the artist that are no sheets are parts of their own, and on the website files of their own, which a town fetches
        // when snow comes: see src/view/pictureFiles.ts. A new one needs no line here.
        build.onLoad({ filter: /\.webp$/ }, async ({ path }) => {
          if (!path.startsWith(`${dir}/`)) return undefined;
          const name = path.slice(dir.length + 1, -'.webp'.length).replace(/\W/g, '_');
          pictures.set(name, await Bun.file(path).bytes());
          return { contents: `export default "part:${name}"`, loader: 'js' };
        });
        // The page is one file, so a small picture of a panel stands in the code.
        build.onLoad({ filter: /\.webp$/ }, async ({ path }) => ({
          contents: `export default "data:image/webp;base64,${(await Bun.file(path).bytes()).toBase64()}"`,
          loader: 'js',
        }));
      },
    },
  ],
});
const commit =
  Bun.spawnSync(['git', 'rev-parse', '--short=12', 'HEAD']).stdout.toString().trim() || 'unknown';
const code = await bundle(entry, {
  ...artConfig(home),
  define: {
    BUILD_COMMIT: JSON.stringify(commit),
    REPORT_WORKER: JSON.stringify(packer),
    REPORT_WORDS: JSON.stringify(reportWords()),
    BUILT: JSON.stringify(built),
    WORK_TABLES: works,
    ITALY_PAINTER: JSON.stringify(painter),
  },
  minify: { whitespace: true, syntax: true, identifiers: isGame },
});

/** Packed as small as the browser can still read it. */
const pack = (text: string) => Bun.deflateSync(text, { level: 12, library: 'libdeflate' });
const landPacks = isGame
  ? await Promise.all(
      LANDS.map(async (land): Promise<[string, Uint8Array]> => {
        const own = rowsOf((theme) => theme === land);
        return [land, pack(await bundle(`src/lands/${land}.ts`, { ...artConfig(own), format: 'iife' }))];
      }),
    )
  : [];
const parts: [name: string, bytes: Uint8Array][] = [
  ['code', pack(code)],
  ...landPacks,
  ...(await Promise.all(
    sheetFiles(drawn)
      .map((file, i) => ({ file, i }))
      .filter(({ i }) => sheets.has(i))
      .map(
        async ({ file, i }): Promise<[string, Uint8Array]> => [
          `sheet${i}`,
          await Bun.file(resolve(dir, file)).bytes(),
        ],
      ),
  )),
  ...[...pictures].sort(([a], [b]) => a.localeCompare(b)),
];
/** What the first program must know of a sheet: see src/boot/boot.ts. */
function marksOf(name: string) {
  return themes[Number(name.replace('sheet', ''))] === 'town' ? ' data-first' : '';
}
const partOf = (name: string, bytes: Uint8Array) =>
  `<script type="text/plain" data-part="${name}" data-size="${bytes.length}" data-sum="${Bun.hash.crc32(bytes)}"${marksOf(name)}>${toText(bytes)}</script>\n`;
const text = parts.map(([name, bytes]) => partOf(name, bytes));
/** The same part as a file. Its name holds a hash of what is in it, so a browser may keep it for ever: other bytes have another name. */
function fileOf(name: string, bytes: Uint8Array) {
  const hash = new Bun.CryptoHasher('sha256').update(bytes).digest('hex').slice(0, 16);
  const isCode = name === 'code' || LANDS.includes(name);
  const kind = isCode ? name : name.startsWith('sheet') ? 'sheet' : 'picture';
  return `files/${kind}-${hash}.${isCode ? 'bin' : 'webp'}`;
}
const linkOf = (name: string, bytes: Uint8Array) =>
  `<script type="text/plain" data-part="${name}" data-file="${fileOf(name, bytes)}" data-size="${bytes.length}" data-sum="${Bun.hash.crc32(bytes)}"${marksOf(name)}></script>\n`;
const rockWorker = await bundle('src/view/rockWorker.ts');
const patterns = await bundle('src/boot/patterns.ts', {
  format: 'iife',
  define: {
    ROCK_WORKER: JSON.stringify(rockWorker),
    PATTERNS: JSON.stringify({ faces: FACE_KINDS.length, patches: PATCH_NAMES.length }),
  },
});
const boot = await bundle('src/boot/boot.ts', { format: 'iife' });
// The game says how much of it has arrived. The book alone and the pages that measure need no bar.
const openingCode = isGame ? await bundle('src/boot/opening.ts', { format: 'iife' }) : '';
const openingOf = (marks: string) =>
  `<div id="opening" class="box" ${marks}><p>${TITLE.name}</p><div role="progressbar" aria-label="${PAGE_OPEN.opening}" aria-valuemin="0" aria-valuemax="100"></div></div><script>${openingCode}</script>\n`;
const opening = isGame
  ? openingOf(`data-total="${parts.reduce((sum, [, bytes]) => sum + bytes.length, 0)}"`)
  : '';
const pictureProblem = `<p id="packed-picture-problem" role="status" hidden>${PAGE_OPEN.damagedPicture}</p>`;
const styles = await Bun.file('src/ui/handbook/reader.css').text();
const page = (await Bun.file('index.html').text()).replace('</style>', () => `${styles}</style>`);
// Whoever gets this file gets our licences, and those of the libraries in it. Two dashes would end the comment.
// It stands after the title, because a browser looks for the letters of the page in its first lines.
const thanks = `<!--\n${`${ownText()}\n\n# The work of others in this page\n\n${licenceText()}`.replaceAll('--', '- -')}\n-->\n`;
const pageOf = (opening: string, parts: string[]) =>
  page
    .replace('</title>', () => `</title>\n${thanks}`)
    .replace(
      '<!--PARTS-->',
      () =>
        `${opening}<script>${patterns}</script>\n${pictureProblem}${parts.join('')}<script>${boot}</script>`,
    );
const file = pageOf(opening, text);
if (isGame) {
  const warning = weigh(COMPLETE, Buffer.byteLength(file));
  if (warning) console.warn(warning);
}
await Bun.write(out, file);
console.log('size', Math.round(Buffer.byteLength(file) / 1024), 'KB');

if (isGame && out === 'dist/index.html') {
  const small = pageOf(
    openingOf('data-files'),
    parts.map(([name, bytes]) => linkOf(name, bytes)),
  );
  // A website packs the page itself on its way, about as well as this.
  const packed = Bun.gzipSync(small, { level: 9 }).length;
  const first = parts.filter(([name]) => name === 'code' || marksOf(name));
  const visit = first.reduce((sum, [, bytes]) => sum + bytes.length, packed);
  const warning = weigh(FIRST_VISIT, visit);
  if (warning) console.warn(warning);
  await rm('dist/small', { recursive: true, force: true });
  await Bun.write('dist/small/index.html', small);
  await Promise.all(parts.map(([name, bytes]) => Bun.write(`dist/small/${fileOf(name, bytes)}`, bytes)));
  console.log(
    'small page',
    Math.round(Buffer.byteLength(small) / 1024),
    'KB,',
    parts.length,
    'files, first visit',
    Math.round(visit / 1024),
    'KB',
  );
}

// The book can travel alone. Leave out the landscape workers and sheets that no illustration uses.
if (isGame && out === 'dist/index.html') {
  const { pages, pieces, palette: ground } = bookPages!;
  const shown = new Set<string>();
  const rows: Record<string, number[]> = {};
  for (const name of bookPages!.names) {
    rows[name] = table[name];
    shown.add(`sheet${table[name][0]}`);
  }
  const art = { parts: pieces, rows, ground, ...bookPages!.sizes };
  // Ship just the finished pages in the separate file. No scenario scripts or letters.
  const reader = await bundle('src/ui/handbook/standalone.ts', {
    define: { BOOK_ART: JSON.stringify(art) },
    plugins: [
      ...artConfig(home).plugins!,
      {
        name: 'handbook-pages',
        setup(build) {
          // The map renderer imports the simulation, including its story scripts.
          build.onResolve({ filter: /^\.\/bookArt$/ }, () => ({
            path: resolve('src/ui/handbook/fileArt.ts'),
          }));
          build.onLoad({ filter: /\/data\/(scenarios\/|text\/(story|notices)\.ts$)/ }, ({ path }) => {
            throw Error(`The offline handbook must not include story scripts: ${path}`);
          });
          build.onLoad({ filter: /\/data\/handbook\/index\.ts$/ }, () => ({
            contents: `export const handbook=()=>${JSON.stringify(pages)}`,
            loader: 'js',
          }));
        },
      },
    ],
  });
  const palette = page.match(/:root\s*\{[^}]*\}/)?.[0];
  if (!palette) throw Error('Missing town colours');
  const panelStyles =
    page.match(/^\.(?:paint(?:\.[a-z]+)?|year\[role=img\][^{]*)\{[^}]*\}/gm)?.join('') ?? '';
  const book = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
 <title>Senate · Handbook</title><meta name="viewport" content="width=device-width,initial-scale=1">
 <style>${palette}${panelStyles}${styles}</style></head><body class="book-page"><div id="stage" class="book"></div>
 ${pictureProblem}${partOf('code', pack(reader))}${text.filter((_, i) => shown.has(parts[i][0])).join('')}<script>${boot}</script></body></html>`;
  await Bun.write('dist/handbook.html', book);
  console.log('handbook', Math.round(Buffer.byteLength(book) / 1024), 'KB');
}

/** The pages of the handbook, and the pieces of each of their pictures. */
async function bookArt() {
  const { handbook } = await import('./src/data/handbook');
  const { bookParts, groundPalette, PATCH, TILE_X, TILE_Y } = await import('./src/ui/handbook/bookArt');
  const { scene } = await import('./src/data/handbook/scenes');
  const { BOOK } = await import('./src/data/handbook/reader');
  const pages = handbook();
  const pictures = new Set([BOOK.cover]);
  for (const { picture, scene: id, ladder } of pages) {
    if (picture) pictures.add(picture);
    if (id) for (const [name] of scene(id, ladder).pieces) pictures.add(name);
  }
  const pieces = Object.fromEntries([...pictures].map((key) => [key, bookParts(key)]));
  const names = new Set(Object.values(pieces).flatMap((all) => all.map(({ name }) => name)));
  return { pages, pieces, names, palette: [...groundPalette()], sizes: { PATCH, TILE_X, TILE_Y } };
}

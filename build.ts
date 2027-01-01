// Makes one file that opens without a server. The code goes into it packed, and the sprite sheets as they are, both as text:
// see src/boot. Nothing is read from anywhere else.
import { resolve } from 'node:path';
import { toText } from './src/boot/bytes';
import { PAGE_OPEN } from './src/data/text/page-open';
import { TITLE } from './src/data/text/ui';
import { PATCH_NAMES } from './src/view/groundPatches';
import { FACE_KINDS } from './src/view/rockSizes';
import { workTables } from './src/view/workTables';
import { licenceText, ownText } from './tools/licences';
import { pageSize } from './tools/pageSize';
import { reportWords } from './tools/reportWords';
import { sheetFiles } from './tools/sheets';

// Use: bun run build.ts [entry] [out]. Without names it makes the game; tools/scale.ts makes a page of its own.
const [entry = 'src/ui/main.ts', out = 'dist/index.html'] = process.argv.slice(2);

// A study can build from art/make.sh's OUT without replacing the checked-in sheets.
const dir = resolve(process.env.ART_DIR ?? 'art/out');

const now = new Date();
const built = `${now.getDate()} ${now.toLocaleString('en-GB', { month: 'long' })} ${now.getFullYear()}`;

/** How the great works grow, as the artist wrote it: src/view/workTables.ts. */
const works = JSON.stringify(workTables(resolve(dir, 'works')));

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
const artConfig: Partial<Bun.BuildConfig> = {
  // The names stay in the page that measures, so that a profile can be read.
  plugins: [
    {
      name: 'art-tables',
      setup(build) {
        // Keep the desk pictures inside the compressed program, even in a build with no output folder.
        build.onLoad({ filter: /\/art\/icons\/.*\.png$/ }, async ({ path }) => ({
          contents: `data:image/png;base64,${Buffer.from(await Bun.file(path).bytes()).toString('base64')}`,
          loader: 'text',
        }));
        // The snow mask in roofs.webp uses the sheet positions from the same draw.
        build.onResolve({ filter: /\/art\/out\/\w+\.(json|webp)$/ }, ({ path }) => ({
          path: resolve(dir, path.split('/').at(-1)!),
        }));
        // The page is one file, so a small picture of a panel stands in the code.
        build.onLoad({ filter: /\.webp$/ }, async ({ path }) => ({
          contents: `export default "data:image/webp;base64,${(await Bun.file(path).bytes()).toBase64()}"`,
          loader: 'js',
        }));
      },
    },
  ],
};
const commit =
  Bun.spawnSync(['git', 'rev-parse', '--short=12', 'HEAD']).stdout.toString().trim() || 'unknown';
const code = await bundle(entry, {
  ...artConfig,
  define: {
    BUILD_COMMIT: JSON.stringify(commit),
    REPORT_WORKER: JSON.stringify(packer),
    REPORT_WORDS: JSON.stringify(reportWords()),
    BUILT: JSON.stringify(built),
    WORK_TABLES: works,
    ITALY_PAINTER: JSON.stringify(painter),
  },
  minify: { whitespace: true, syntax: true, identifiers: entry === 'src/ui/main.ts' },
});

/** Packed as small as the browser can still read it. */
const pack = (text: string) => Bun.deflateSync(text, { level: 12, library: 'libdeflate' });
const table = await Bun.file(resolve(dir, 'sprites.json')).json();
const themes: string[] = await Bun.file(resolve(dir, 'sheets.json')).json();
const parts: [name: string, bytes: Uint8Array][] = [
  ['code', pack(code)],
  ...(await Promise.all(
    sheetFiles(table).map(
      async (file, i): Promise<[string, Uint8Array]> => [
        `sheet${i}`,
        await Bun.file(resolve(dir, file)).bytes(),
      ],
    ),
  )),
];
/** What the first program must know of a sheet: see src/boot/boot.ts. */
function marksOf(name: string) {
  return themes[Number(name.replace('sheet', ''))] === 'town' ? ' data-first' : '';
}
const partOf = (name: string, bytes: Uint8Array) =>
  `<script type="text/plain" data-part="${name}" data-size="${bytes.length}" data-sum="${Bun.hash.crc32(bytes)}"${marksOf(name)}>${toText(bytes)}</script>\n`;
const text = parts.map(([name, bytes]) => partOf(name, bytes));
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
const opening =
  entry === 'src/ui/main.ts'
    ? `<div id="opening" class="box" data-total="${parts.reduce((sum, [, bytes]) => sum + bytes.length, 0)}"><p>${TITLE.name}</p><div role="progressbar" aria-label="${PAGE_OPEN.opening}" aria-valuemin="0" aria-valuemax="100"></div></div><script>${await bundle('src/boot/opening.ts', { format: 'iife' })}</script>\n`
    : '';
const pictureProblem = `<p id="packed-picture-problem" role="status" hidden>${PAGE_OPEN.damagedPicture}</p>`;
const styles = await Bun.file('src/ui/handbook/reader.css').text();
const page = (await Bun.file('index.html').text()).replace('</style>', () => `${styles}</style>`);
// Whoever gets this file gets our licences, and those of the libraries in it. Two dashes would end the comment.
// It stands after the title, because a browser looks for the letters of the page in its first lines.
const thanks = `<!--\n${`${ownText()}\n\n# The work of others in this page\n\n${licenceText()}`.replaceAll('--', '- -')}\n-->\n`;
const file = page
  .replace('</title>', () => `</title>\n${thanks}`)
  .replace(
    '<!--PARTS-->',
    () => `${opening}<script>${patterns}</script>\n${pictureProblem}${text.join('')}<script>${boot}</script>`,
  );
if (entry === 'src/ui/main.ts') {
  const warning = pageSize(Buffer.byteLength(file));
  if (warning) console.warn(warning);
}
await Bun.write(out, file);
console.log('size', Math.round(Buffer.byteLength(file) / 1024), 'KB');

// The book can travel alone. Leave out the landscape workers and sheets that no illustration uses.
if (entry === 'src/ui/main.ts' && out === 'dist/index.html') {
  const { handbook } = await import('./src/data/handbook');
  const { bookParts, groundPalette, PATCH, TILE_X, TILE_Y } = await import('./src/ui/handbook/bookArt');
  const { scene } = await import('./src/data/handbook/scenes');
  const { BOOK } = await import('./src/data/handbook/reader');
  const pages = handbook();
  const sheets = new Set<number>();
  const pictures = new Set([BOOK.cover]);
  for (const { picture, scene: id, ladder } of pages) {
    if (picture) pictures.add(picture);
    if (id) for (const [name] of scene(id, ladder).pieces) pictures.add(name);
  }
  const parts = Object.fromEntries([...pictures].map((key) => [key, bookParts(key)]));
  const rows: Record<string, number[]> = {};
  for (const pieces of Object.values(parts))
    for (const { name } of pieces) {
      const row = table[name];
      if (!row) throw Error(`Missing handbook picture: ${name}`);
      rows[name] = row;
      sheets.add(row[0]);
    }
  const art = { parts, rows, ground: [...groundPalette()], PATCH, TILE_X, TILE_Y };
  // Ship just the finished pages in the separate file. No scenario scripts or letters.
  const reader = await bundle('src/ui/handbook/standalone.ts', {
    define: { BOOK_ART: JSON.stringify(art) },
    plugins: [
      ...artConfig.plugins!,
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
 ${pictureProblem}${partOf('code', pack(reader))}${text.filter((_, i) => sheets.has(i - 1)).join('')}<script>${boot}</script></body></html>`;
  await Bun.write('dist/handbook.html', book);
  console.log('handbook', Math.round(Buffer.byteLength(book) / 1024), 'KB');
}

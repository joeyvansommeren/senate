// Which sheets a build takes along. The art may be far ahead of the rules: a sheet whose pictures no rule can show stays in
// art/out and out of the game, and comes back by itself with the first line of code that names one of them.
import { isPictureOf } from '../src/view/artName';
import type { PartsTable } from '../src/view/partsTable';

/** The first number of each picture is that of its sheet. */
type Rows = Record<string, number[]>;
/** Words for a reader name many things that nobody draws. */
const ONLY_WORDS = /^data\/(text|scenarios|handbook)\//;

/** Every word in the code of the game, without its comments, its types and its texts. */
export async function wordsOfCode(folder = 'src'): Promise<Set<string>> {
  const files = [...new Bun.Glob('**/*.ts').scanSync(folder)].filter((file) => !ONLY_WORDS.test(file)).sort();
  const bare = new Bun.Transpiler({ loader: 'ts', target: 'browser' });
  const words = new Set<string>();
  for (const file of files)
    for (const [word] of bare
      .transformSync(await Bun.file(`${folder}/${file}`).text())
      .matchAll(/[A-Za-z]+/g))
      words.add(word);
  return words;
}

/** Drawn, and kept for a later land: see docs/plan/44-the-pictures-of-the-north.md. */
const RESTING = ['northRest'];
/** A great work: the game finds its pictures in the table of that work and nowhere else. */
const GREAT = /^gw[a-z]?_/;
/** A word of the code may be a part of a name: "plot" and "barley" make "plotbarley". */
const SHORTEST = 3;
function isKnown(word: string, words: Set<string>): boolean {
  if (words.has(word)) return true;
  for (let cut = SHORTEST; cut <= word.length - SHORTEST; cut++)
    if (words.has(word.slice(0, cut)) && words.has(word.slice(cut))) return true;
  return false;
}
/** Can the code make this name? Each of its words must stand somewhere. People have a P before theirs. */
const isNamed = (name: string, words: Set<string>) =>
  (name.replace(/_s$/, '').match(/[A-Za-z]+/g) ?? []).every(
    (word) => isKnown(word, words) || (word[0] === 'P' && isKnown(word.slice(1), words)),
  );

/** The numbers of the sheets that this game needs. "themes" has the theme of each sheet, "works" the tables of the great works
 * with rules, and "also" the names that somebody asks for in another way. */
export function neededSheets(
  rows: Rows,
  themes: string[],
  words: Set<string>,
  works: Pick<PartsTable, 'name'>[],
  also: Iterable<string> = [],
): Set<number> {
  const needed = new Set<number>();
  const open = new Set<string>(['town']);
  for (const [name, [sheet]] of Object.entries(rows)) {
    // "goose" and "woman" may stand in the code, and still she rests.
    if (RESTING.includes(themes[sheet])) continue;
    if (!GREAT.test(name)) {
      // A theme is loaded as a whole. So one picture of it that the code names brings all its sheets.
      if (!open.has(themes[sheet]) && isNamed(name, words)) open.add(themes[sheet]);
    } else if (
      name.startsWith('gwp_') ? works.length > 0 : works.some((work) => isPictureOf(name, work.name))
    )
      // Two works can share a picture. The one that is not there yet brings only the sheet with that picture.
      needed.add(sheet);
  }
  for (const name of also) {
    if (!rows[name]) throw Error(`The game asks for a picture that is not drawn: ${name}`);
    needed.add(rows[name][0]);
  }
  for (const [sheet, theme] of themes.entries()) if (open.has(theme)) needed.add(sheet);
  return needed;
}

/** The pictures on these sheets. A sheet keeps its number, because the picture of the roofs counts with it. */
export const rowsOn = <Row extends number[]>(rows: Record<string, Row>, sheets: Set<number>) =>
  Object.fromEntries(Object.entries(rows).filter(([, [sheet]]) => sheets.has(sheet)));

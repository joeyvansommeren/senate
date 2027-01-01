// For build.ts and the tests: never in the page. It reads each table that the artist wrote, and stops
// the build with plain words if one of them cannot be used.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { GREAT_WORKS } from '../data/greatWorks';
import { artName } from './artName';
import { type PartsTable, tableProblems } from './partsTable';

const ART = resolve(process.env.ART_DIR ?? join(import.meta.dir, '../../art/out'));
/** Only of works that have rules: a table may come long before them, and a player never sees it then. */
export function workTables(
  folder = join(ART, 'works'),
  works: readonly string[] = GREAT_WORKS,
): PartsTable[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((file) => works.some((kind) => file === `${artName(kind)}.json`))
    .sort()
    .map((file) => {
      const table = JSON.parse(readFileSync(join(folder, file), 'utf8')) as PartsTable;
      const wrong = tableProblems(table);
      if (`${table.name}.json` !== file) wrong.unshift(`the file has another name than "${table.name}"`);
      if (wrong.length) throw new Error(`${file}: ${wrong.join('. ')}.`);
      return table;
    });
}

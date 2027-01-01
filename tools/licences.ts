// The licence texts of everybody whose code is inside the game. MIT, ISC and BSD ask that they travel with each copy.
// bun tools/licences.ts writes THIRD-PARTY.md; build.ts puts the same text at the top of the page.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

interface Library {
  name: string;
  version: string;
  licence: string;
  text: string;
}
const ROOT = resolve(import.meta.dir, '..');
/** A library lies beside its user, or higher up. */
function folderOf(name: string, from: string): string | undefined {
  for (let at = from; ; at = dirname(at)) {
    const folder = join(at, 'node_modules', name);
    if (existsSync(join(folder, 'package.json'))) return folder;
    if (at === dirname(at)) return undefined;
  }
}
/** Our own dependencies, and everything that they bring along. Tools for building are not in the game. */
export function libraries(): Library[] {
  const found = new Map<string, Library>();
  const look = (folder: string) => {
    const { dependencies = {} } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
    for (const name of Object.keys(dependencies)) {
      // Descriptions for the editor. Nothing of them is in the game.
      if (/^@types\/|^@webgpu\/types$/.test(name)) continue;
      const own = folderOf(name, folder);
      if (!own) throw new Error(`${name} is not installed`);
      const { version, license } = JSON.parse(readFileSync(join(own, 'package.json'), 'utf8'));
      if (found.has(`${name}@${version}`)) continue;
      const file = readdirSync(own).find((file) => /^(licen[cs]e|copying)/i.test(file));
      found.set(`${name}@${version}`, {
        name,
        version,
        licence: typeof license === 'string' ? license : 'see its text',
        text: file ? readFileSync(join(own, file), 'utf8').trim() : '',
      });
      look(own);
    }
  };
  look(ROOT);
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}
export const licenceText = () =>
  libraries()
    .map(
      ({ name, version, licence, text }) =>
        `## ${name} ${version} (${licence})\n\n${text || `This library names its licence, ${licence}, and brings no text of it. https://www.npmjs.com/package/${name}`}`,
    )
    .join('\n\n');
const own = (file: string) => readFileSync(join(ROOT, file), 'utf8').trim();
/** Our own terms travel with each copy too, and where the real one comes from. */
export const ownText = () =>
  `Senate, https://github.com/joeyvansommeren/senate\n\n# The code\n\n${own('LICENSE')}\n\n${own('LICENSE-ART.md')}`;
export const THIRD_PARTY = () =>
  `# The work of others in Senate\n\nThese libraries are inside the game. Thank you. \`bun tools/licences.ts\` writes this page.\n\n${licenceText()}\n`;

if (import.meta.main) {
  await Bun.write(join(ROOT, 'THIRD-PARTY.md'), THIRD_PARTY());
  for (const { name, version, licence, text } of libraries())
    console.log(name, version, licence, text ? '' : 'NO TEXT');
}

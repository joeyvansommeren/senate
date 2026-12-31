// Old and imported saves can carry fields the current game doesn't know. Only ship identifiers
// from the rules and their data. Read neither the player's file nor anything outside src.
import { readFileSync } from 'node:fs';

export function reportWords() {
  const words = new Set(
    'length save version revision waiting failed ok yes no action answer place open remove map load news speed screen close ledger tool slow error step draw refresh worker storage window unhandledrejection webgl frame picture'.split(
      ' ',
    ),
  );
  for (const file of new Bun.Glob('src/{sim,data}/**/*.{ts,yaml}').scanSync('.')) {
    if (file.startsWith('src/data/text/') || file.startsWith('src/data/handbook/')) continue;
    const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*|^#.*$/gm, '');
    for (const word of source.match(/[a-zA-Z][a-zA-Z0-9_]*/g) ?? []) words.add(word);
  }
  // Include action names from the controls, without taking labels or text fields.
  for (const file of new Bun.Glob('src/ui/**/*.ts').scanSync('.')) {
    const source = readFileSync(file, 'utf8');
    for (const [, id] of source.matchAll(/(?:data-do=|data-change=|id: )['"]([a-zA-Z0-9_-]+)['"]/g))
      for (const part of id.split('-')) words.add(part);
  }
  return [...words].sort().join(' ');
}

import { expect, test } from 'bun:test';
import { libraries, ownText, THIRD_PARTY } from '../tools/licences';

test('every library in the game brings its licence, and THIRD-PARTY.md names them all', async () => {
  const all = libraries();
  expect(all.map(({ name }) => name)).toContain('pixi.js');
  for (const { name, licence } of all) expect(licence, name).toMatch(/MIT|ISC|BSD|Apache|0BSD|Unlicense/);
  expect(await Bun.file('THIRD-PARTY.md').text()).toBe(THIRD_PARTY());
});
test('the build puts them at the top of the page', async () => {
  const build = await Bun.file('build.ts').text();
  expect(build).toContain('licenceText()');
  expect(build).toContain('ownText()');
  expect(ownText()).toContain('MIT License');
  expect(ownText()).toContain('creativecommons.org/licenses/by/4.0');
});

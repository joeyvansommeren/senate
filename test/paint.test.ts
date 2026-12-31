import { expect, test } from 'bun:test';
import more from '../art/icons/more-24.json';
import { DESIGNS, PIECES } from '../src/data/beauty';
import { ALL_GOODS } from '../src/data/goods';
import { GOOD_ICONS, NEED_NAMES } from '../src/data/text';
import { GROUPS } from '../src/ui/groups';
import { painted } from '../src/ui/paint';

test('each group, tool, form and home sign has a painted picture', () => {
  const tools = GROUPS.flatMap(({ name, tools, more = [] }) => [name, ...tools, ...more]);
  const actions = ['find', 'copy', 'remove', 'undo', 'left', 'right', 'bridge', 'burns', 'smoke'];
  for (const name of [
    ...tools,
    ...Object.keys(PIECES),
    ...Object.values(DESIGNS).flat(),
    ...actions,
    ...Object.keys(NEED_NAMES),
  ])
    expect(painted(name), name).toContain('class="paint ');
});

test('each good has a different picture, including the goods in free play', () => {
  const pictures = ALL_GOODS.map((good) => painted(GOOD_ICONS[good]));
  expect(pictures).not.toContain('');
  expect(new Set(pictures).size).toBe(ALL_GOODS.length);
});

test('each picture for the great works, the hill, the mint, visitors and letters exists in both sizes', () => {
  for (const name of Object.keys(more)) {
    expect(painted(name), name).toContain('class="paint more"');
    expect(painted(name, true), name).toContain('class="paint moreLarge"');
  }
});

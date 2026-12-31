// The mint: it is at work once, and cold before and after it.
import { expect, test } from 'bun:test';
import sheets from '../art/out/sheets.json';
import table from '../art/out/sprites.json';
import { VALLEY } from '../src/data/maps';
import { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { spriteName, WORK_INSIDE, WORK_LOOPS } from '../src/view/pictures';
import { View } from '../src/view/view';

const rows = table as Record<string, number[]>;

test('all pictures of the mint are there, in a theme of their own', () => {
  const names = [0, 1, 2, 3].flatMap((side) => [
    ...[1, 2].flatMap((state) => [`mint_${state}_0_${side}`, `mint_${state}_0_${side}_s`]),
    ...Array.from({ length: WORK_LOOPS.mint! }, (_, i) => `mint_work_${i + 1}_0_${side}`),
  ]);
  for (const name of names) {
    expect(rows[name], name).toBeDefined();
    expect(sheets[rows[name][0]]).toBe('mint');
  }
  // Nothing else lies on the sheets that a town without a mint does not need.
  const others = Object.keys(rows).filter(
    (name) => sheets[rows[name][0]] === 'mint' && !names.includes(name),
  );
  expect(others).toEqual([]);
  expect(WORK_INSIDE.mint).toBeGreaterThan(0);
});

test('it is open only while it works, and in the hand of the player', () => {
  const t = new Town(VALLEY, 'freePlay');
  const v = new View();
  const mint = { id: 5, kind: 'mint', x: 20, y: 20, site: 0, stock: {} } as unknown as Bld;
  expect(spriteName(v, t, mint, 'works')).toStartWith('mint_1_0_');
  for (const state of ['nobody', 'paused', 'rests', 'cutOff'] as const)
    expect(spriteName(v, t, mint, state)).toStartWith('mint_2_0_');
  expect(spriteName(v, t, { ...mint, site: 100 }, 'site')).toStartWith('site3_');
  expect(spriteName(v, t, { kind: 'mint', x: 20, y: 20 })).toStartWith('mint_1_0_');
});

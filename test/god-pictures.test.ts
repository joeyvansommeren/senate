// Which pictures lie on each other for the temple of a god: the table in art/README.md.
import { expect, test } from 'bun:test';
import table from '../art/out/sprites.json';
import { GOD_IDS, GODS, type God, OPEN } from '../src/data/gods';
import { newBuilding } from '../src/sim/town';
import points from '../src/view/godPoints.json';
import { godLayers, godLook, godSide } from '../src/view/gods';
import { add, godTown, raise } from './god-town';
import { playWith } from './switches';

playWith({ gods: true });

const at = (god: God, done: number, running = false, site = 0) => {
  const { t } = godTown();
  const b = add(t, god, 10, 21, { site });
  b.god = { whole: false };
  Object.assign(b.work!, { done, running });
  return [godLook(b, false).join('_'), ...godLayers(t, b)];
};

test('every stage, altar and garland is on the sheets, on four sides, and so is who serves there', () => {
  const isThere = (name: string) => expect(name in table, name).toBe(true);
  for (const god of GOD_IDS)
    for (let side = 0; side < 4; side++) {
      for (let done = 0; done <= OPEN; done++)
        for (const running of [false, done < OPEN]) {
          const [look, ...layers] = at(god, done, running);
          const name = `${look}_0_`;
          isThere(`${name}${godSide(name, side)}`);
          for (const layer of layers) isThere(`${layer}_${side}`);
        }
      isThere(`godfeast_${god}_1_0_${side}`);
      for (const who of ['priest', 'priestess']) {
        for (let i = 0; i < 8; i++) isThere(`P${who}_${i}_${side}`);
        for (let i = 0; i < 4; i++) isThere(`P${who}_stand_${i}_${side}`);
      }
    }
});

test('two stages from shared parts, and two of his own', () => {
  expect(at('jupiter', 0, false, 100)).toEqual(['godsite5_1']);
  expect(at('jupiter', 0, true)).toEqual(['godsite5_1']);
  expect(at('jupiter', 1)).toEqual(['godsite5_1', 'godaltar_jupiter_1_0']);
  expect(at('jupiter', 1, true)).toEqual(['godsite5_2', 'godaltar_jupiter_1_0']);
  expect(at('jupiter', 2, true)).toEqual(['godsite5_2', 'godaltar_jupiter_1_0']);
  expect(at('jupiter', 3)).toEqual(['god_jupiter_3']);
  expect(at('jupiter', 4)).toEqual(['god_jupiter_4']);
  expect(at('mercury', 1)).toEqual(['godsite2_1', 'godaltar_mercury_1_0']);
  // The plan of these three fits no other.
  for (const god of ['vulcan', 'diana', 'hercules'] as const) expect(at(god, 2)).toEqual([`god_${god}_2`]);
});

test('in the hand a temple is whole, and a site has only two sides', () => {
  const b = newBuilding(1, 'venus', 0, 0);
  expect(godLook(b, true)).toEqual(['god_venus', 4]);
  expect([0, 1, 2, 3].map((side) => godSide('godsite4_', side))).toEqual([0, 1, 0, 1]);
  expect(godSide('god_venus_', 3)).toBe(3);
});

test('garlands lie on the temple whose guests are out, and on no other', () => {
  const { t, homes } = godTown();
  const vulcan = raise(t, 'vulcan', { x: 8 });
  const mercury = raise(t, 'mercury', { x: 13 });
  expect(godLayers(t, vulcan)).toEqual([]);
  t.state.walkers.push({
    id: t.state.next++,
    job: 'resident',
    bld: homes[0].id,
    path: [1, 2],
    i: 0,
    t: 0,
    wait: 0,
    place: vulcan.id,
    stays: 400,
  });
  expect(godLayers(t, vulcan)).toEqual(['godfeast_vulcan_1_0']);
  expect(godLayers(t, mercury)).toEqual([]);
});

test('the points of the models have the size of the rules', () => {
  for (const god of GOD_IDS) expect(points[god].size).toBe(GODS[god].size);
});

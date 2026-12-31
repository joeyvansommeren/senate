// What a second reader looked for in the rule of beauty, and the defects that he found.
import { expect, test } from 'bun:test';
import { PIECES, type PieceKind } from '../src/data/beauty';
import { WORKS } from '../src/data/works';
import { MONTH, SCHEDULE } from '../src/data/year';
import { beautyAt, beautyDetails, gradeOf, recountBeauty } from '../src/sim/beauty';
import { buildDesign, placePiece, removePieceAt } from '../src/sim/beautyBuildings';
import { piecesOf } from '../src/sim/beautyLayout';
import { proposeAvenue, proposeGarden, proposeLine, proposeSquare } from '../src/sim/beautyPlans';
import { honours } from '../src/sim/beautySites';
import { waiting } from '../src/sim/goods';
import { tileAt, xyOf } from '../src/sim/ground';
import { missingNeeds } from '../src/sim/homes';
import { countWorkers } from '../src/sim/staff';
import { streetLevel } from '../src/sim/streets';
import { Town } from '../src/sim/town';
import type { State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { potter } from './beauty-town';
import { finishSites, put, run, SMALL, settlers, valley } from './small-valley';
import { during } from './switches';

const copyOf = (t: Town): State => JSON.parse(JSON.stringify(t.state));

test('with the switch off a new town has no new field, no new need and no paved street', () => {
  const p = during({ beauty: false }, () => {
    const t = new Town(SMALL, 'freePlay');
    for (const key of ['pleasant', 'pieces', 'gardeners']) expect(t.state.freePlay).not.toHaveProperty(key);
    const p = potter();
    const home = put(p.t, 'plot', 10, 18);
    expect(missingNeeds(p.t, home, 3)).not.toContain('pleasant');
    // Beautiful enough, and still the street that the homes made.
    placePiece(p.t, 'orchard', p.at(10, 15));
    expect(beautyAt(p.t, p.at(13, 20))).toBeGreaterThanOrEqual(2);
    placePiece(p.t, 'plane', p.at(13, 17));
    expect(beautyAt(p.t, p.at(13, 20))).toBeGreaterThanOrEqual(3);
    expect(streetLevel(p.t, p.at(13, 20))).toBe(0);
    return p;
  });
  expect(streetLevel(p.t, p.at(13, 20))).toBe(2);
});

test('people of a workshop that waits are not paid, but they are no spare gardeners', () => {
  const t = valley('freePlay');
  // Exactly the hands of the two kilns.
  const homes = settlers(t, 7);
  t.pause(t.state.blds.find((b) => b.kind === 'family')!.id, true);
  const kilns = [put(t, 'kiln', 12, 21), put(t, 'kiln', 14, 21)];
  finishSites(t);
  for (const home of homes) home.got.food = 3;
  run(t, SCHEDULE.shareEvery);
  expect(kilns.every((kiln) => kiln.staffed && waiting(t, kiln))).toBe(true);
  expect(countWorkers(t) - 20).toBeLessThan(3);
  const bed = placePiece(t, 'herbs', tileAt(t, 20, 10))!;
  expect(t.state.freePlay!.gardeners ?? 0).toBe(0);
  expect(gradeOf(t, bed)).toBe(0);
  expect(t.state.freePlay!.pay.hands).toBe(0);
});

test('one small bed beside a court stays a small bed', () => {
  const { t, at } = potter();
  const court = placePiece(t, 'orchard', at(10))!;
  const bed = placePiece(t, 'herbs', at(13))!;
  // Ten joined tiles: more than four, fewer than twelve.
  expect([gradeOf(t, court), gradeOf(t, bed)]).toEqual([3, 2]);
  for (const x of [14, 15]) placePiece(t, 'herbs', at(x));
  expect(gradeOf(t, bed)).toBe(3);
});

test('trees along a street are a row, over the gap between them and over the street', () => {
  const { t, at } = potter();
  const [first] = [4, 6, 8].map((x) => placePiece(t, 'kerb', at(x))!);
  expect(gradeOf(t, first)).toBe(1);
  const last = placePiece(t, 'kerb', at(10))!;
  expect([gradeOf(t, first), gradeOf(t, last)]).toEqual([2, 2]);
  t.remove(at(8));
  expect([gradeOf(t, first), gradeOf(t, last)]).toEqual([1, 1]);
  t.undo();
  // A plane tree at the same distance is no part of it.
  placePiece(t, 'plane', at(12));
  expect(gradeOf(t, piecesOf(t).at(-1)!)).toBe(1);
  const plan = proposeAvenue(t, at(14, 5), at(21, 5));
  expect(buildDesign(t, plan)).toBeTruthy();
  expect(beautyDetails(t, at(16, 5))!.families).toMatchObject({ street: 2, stone: 1 });
});

test('a memorial outlives its temple, also in a save', () => {
  const { t, at } = potter();
  const temple = put(t, 'temple', 10, 16);
  Object.assign(temple, { site: 0 });
  temple.work!.done = WORKS.temple.length;
  expect(honours(t)).toContain('work-temple');
  expect(placePiece(t, 'trophy', at(5), undefined, 'work-temple')).toBeTruthy();
  t.remove(at(10, 16));
  expect(isWhole(copyOf(t), SMALL)).toBe(true);
  // Its right comes back with its removal, and not a second time.
  expect(honours(t)).not.toContain('work-temple');
  t.remove(at(5));
  expect(honours(t).filter((key) => key === 'work-temple')).toHaveLength(1);
});

test('looking at a plan changes nothing, whatever it holds', () => {
  const { t, at } = potter();
  for (const x of [5, 6, 7, 9]) placePiece(t, 'herbs', at(x));
  placePiece(t, 'pool', at(8));
  // Between two sharings the gardeners stay, also when somebody could go.
  t.state.blds.find((b) => b.kind === 'plot')!.floors = 0;
  const views = () => t.state.roads.map((_, tile) => beautyAt(t, tile));
  const before = JSON.stringify({ state: t.state, views: views(), revision: t.revision });
  const plans = [
    () => proposeSquare(t, at(4, 12), at(12, 15), 'sacred'),
    () => proposeGarden(t, at(5, 9), at(9, 12), 'water'),
    () => proposeLine(t, at(4, 14), at(9, 14), 'wall'),
    () => proposeAvenue(t, at(4, 16), at(12, 16)),
  ];
  for (const plan of plans) {
    expect(plan().problem).toBe('');
    expect(JSON.stringify({ state: t.state, views: views(), revision: t.revision })).toBe(before);
  }
  recountBeauty(t);
  expect(JSON.stringify({ state: t.state, views: views(), revision: t.revision })).toBe(before);
});

test('a town without any piece stays without the field after a look', () => {
  const { t, at } = potter();
  const before = JSON.stringify(t.state);
  proposeSquare(t, at(4, 12), at(12, 15));
  expect(JSON.stringify(t.state)).toBe(before);
});

test('gardens never take hands from the harvest or from work, month after month', () => {
  const { t, at } = potter();
  for (let i = 0; i < 90; i++) placePiece(t, 'herbs', at(4 + (i % 15), 4 + Math.floor(i / 15)));
  for (let i = 0; i < 6 * MONTH; i++) {
    for (const b of t.state.blds) if (b.kind === 'plot') b.got.food = 3;
    t.step();
    if (t.state.tick % 100) continue;
    const bare = new Town(SMALL, {
      ...copyOf(t),
      freePlay: { ...copyOf(t).freePlay!, pieces: [], gardeners: 0 },
    });
    bare.rebuild();
    const staffed = (town: Town) => town.state.blds.map((b) => [b.id, b.staffed, b.crop?.hands]);
    t.rebuild();
    expect(staffed(t)).toEqual(staffed(bare));
  }
});

// ---------- anything a restless player could do ----------
function dice(seed: number) {
  let now = seed;
  return (below: number) => {
    now = (Math.imul(now, 1103515245) + 12345) & 0x7fffffff;
    return Math.floor((now / 0x7fffffff) * below) % below;
  };
}
const KINDS = Object.keys(PIECES) as PieceKind[];
for (const seed of [1, 22, 333, 4444])
  test(`the kept count, the save and a new count agree under any mix of commands (${seed})`, () => {
    const roll = dice(seed);
    const start = potter();
    let { t } = start;
    t.state.freePlay!.deeds.push('oaks', 'barge');
    const any = () => tileAt(t, 3 + roll(30), 8 + roll(18));
    const views = (town: Town) => town.state.roads.map((_, tile) => beautyAt(town, tile));
    beautyAt(t, 0);
    for (let turn = 0; turn < 160; turn++) {
      const tile = any();
      const what = roll(12);
      if (what < 4) placePiece(t, KINDS[roll(KINDS.length)], tile);
      if (what === 4) placePiece(t, 'wall', tile, tile + (roll(2) ? 1 : t.map.size));
      if (what === 5) removePieceAt(t, tile, roll(2) ? tile + 1 : undefined);
      if (what === 6) t.remove(piecesOf(t)[roll(piecesOf(t).length)]?.tile ?? tile);
      if (what === 7) t.undo();
      if (what === 8) t.pave([tile, tile + 1, tile + 2]);
      if (what === 9)
        t.place((['well', 'kiln', 'shrine', 'plot', 'fountain', 'pigs'] as const)[roll(6)], ...xyOf(t, tile));
      if (what === 10) proposeSquare(t, tile, any());
      if (what === 11) {
        const plan = (roll(2) ? proposeGarden : proposeAvenue)(t, tile, tile + 2 + t.map.size * 2 * roll(2));
        if (!plan.problem) buildDesign(t, plan);
      }
      run(t, roll(3) * 30);
      const kept = views(t);
      const copy = new Town(SMALL, copyOf(t));
      expect(isWhole(copyOf(t), SMALL), `turn ${turn}`).toBe(true);
      expect(views(copy), `turn ${turn}, what ${what}`).toEqual(kept);
      if (turn % 20 === 0) t = copy;
    }
    // Everything can be taken back, and then nothing of it is left behind.
    while (t.canUndo) t.undo();
    recountBeauty(t);
    expect(isWhole(copyOf(t), SMALL)).toBe(true);
  }, 20000);

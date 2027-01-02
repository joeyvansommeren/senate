// What the tools "Gardens" need from the rules, and when the town hears of them.
import { expect, test } from 'bun:test';
import { DESIGNS, DRAWN_PIECES, PIECES } from '../src/data/beauty';
import { VALLEY } from '../src/data/maps';
import { TERRAIN } from '../src/data/terrain';
import { MONTH } from '../src/data/year';
import { beautyOf, gradeOf } from '../src/sim/beauty';
import { buildDesign, placePiece } from '../src/sim/beautyBuildings';
import { piecesOf } from '../src/sim/beautyLayout';
import { proposeGarden, proposeLine } from '../src/sim/beautyPlans';
import { missingNeeds } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
import { tools } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { BAR_TOOLS, groupOf } from '../src/ui/groups';
import { lossOf } from '../src/ui/losses';
import { potter } from './beauty-town';
import { put, valley } from './small-valley';

const live = { live: true, floors: 1 };

test('every piece has a tool, and only free play has gardens', () => {
  const free = tools(new Town(VALLEY));
  // The lines are forms of one tool, and a memorial comes with its first deed.
  const others = DRAWN_PIECES.filter((kind) => !(free as string[]).includes(kind));
  expect(new Set(others)).toEqual(new Set([...DESIGNS.border, 'trophy'] as const));
  expect(free).toContain('border');
  for (const tool of free) if (!BAR_TOOLS.includes(tool)) expect(groupOf(tool), tool).toBeDefined();
  for (const mode of ['story', 'test'] as const) expect(tools(valley(mode))).not.toContain('garden');
});

test('a deed opens the memorial, and the memorial closes it again', () => {
  const { t, at, conduit } = potter();
  // A mended conduit is such a deed too.
  conduit.work!.done = 1;
  expect(tools(t)).not.toContain('trophy');
  t.state.freePlay!.deeds.push('barge');
  expect(tools(t)).toContain('trophy');
  expect(placePiece(t, 'trophy', at(10, 14))).toBeTruthy();
  expect(tools(t)).not.toContain('trophy');
  t.undo();
  expect(tools(t)).toContain('trophy');
});

test('a plan counts homes that come closer, and those that arrive', () => {
  const { t, at } = potter();
  Object.assign(put(t, 'plot', 10, 18), live);
  const first = proposeLine(t, at(10, 16), at(12, 16), 'hedge');
  expect([first.closer, first.pleasant]).toEqual([1, 0]);
  const home = t.state.blds.at(-1)!;
  const kinds = ['herbs', 'plane', 'urn'] as const;
  kinds.forEach((kind, i) => {
    expect(placePiece(t, kind, at(9 + i, 16)), kind).toBeTruthy();
  });
  expect(beautyOf(t, home)).toBeGreaterThanOrEqual(3);
});

test('water and old trees leave a hole in a garden, and do not forbid it', () => {
  const { t, at } = potter();
  const terrain = t.map.terrain as Uint8Array;
  const before = terrain[at(10, 15)];
  terrain[at(10, 15)] = TERRAIN.water;
  const plan = proposeGarden(t, at(10, 15), at(14, 19));
  terrain[at(10, 15)] = before;
  expect(plan.problem).toBe('');
  expect(plan.pieces.some(({ tile }) => tile === at(10, 15))).toBe(false);
});

test('Remove tells which homes lose their pleasant surroundings', () => {
  const { t, at } = potter();
  const home = put(t, 'plot', 10, 18);
  Object.assign(home, live);
  for (const [i, kind] of (['herbs', 'plane', 'urn'] as const).entries()) placePiece(t, kind, at(9 + i, 16));
  const points = beautyOf(t, home);
  const loss = lossOf(t, at(10, 16))!;
  expect(loss.services.includes('pleasant')).toBe(points === 3);
  expect(loss.homes.includes(home.id)).toBe(points === 3);
});

test('a new town asks for Pleasant, a town from before does not, also after its own save', () => {
  const t = new Town(VALLEY);
  t.pave(Array.from({ length: 8 }, (_, i) => t.map.gate + i));
  const home = t.place('plot', 4, 25)!;
  Object.assign(home, live);
  expect(missingNeeds(t, home, 3)).toContain('pleasant');
  const save = JSON.parse(saveTown(t));
  delete save.state.freePlay.pleasant;
  let old = loadTown(JSON.stringify(save)).town!;
  for (let i = 0; i < 2; i++) {
    expect(missingNeeds(old, old.bld(home.id)!, 3)).not.toContain('pleasant');
    old = loadTown(saveTown(old)).town!;
  }
  // Its player may build gardens all the same.
  expect(tools(old)).toContain('garden');
});

test('the sign writer speaks of gardens once, after some Decent homes, and not to who has one', () => {
  const says = (decent: number, change: (t: Town) => void = () => {}) => {
    const { t, homes } = potter();
    t.state.money = 2000;
    t.state.freePlay!.pleasant = true;
    for (const home of homes.slice(0, decent)) home.q = 2;
    change(t);
    for (let i = 0; i < MONTH / 4; i++) t.step();
    return t.state.freePlay!.seen.includes('gardens');
  };
  expect([says(0), says(2), says(4)]).toEqual([false, false, true]);
  expect(says(4, (t) => placePiece(t, 'herbs', 10 * t.map.size + 10))).toBe(false);
  expect(says(4, (t) => delete t.state.freePlay!.pleasant)).toBe(false);
});

test('one more of each piece costs what the list says', () => {
  const { t, at } = potter();
  t.state.freePlay!.deeds.push('barge');
  for (const kind of DRAWN_PIECES) {
    const before = t.state.money;
    const across = PIECES[kind].joins === 'wall' ? at(5, 13) : undefined;
    if (!placePiece(t, kind, at(5, 12), across)) throw new Error(kind);
    expect(before - t.state.money, kind).toBe(PIECES[kind].coins);
    t.undo();
    expect([t.state.money, piecesOf(t).length], kind).toEqual([before, 0]);
  }
});

test('a drawn garden counts as one great garden, with and without water', () => {
  for (const done of [2, 0]) {
    const { t, at, conduit } = potter();
    conduit.work!.done = done;
    t.rebuild();
    for (const style of ['formal', 'orchard'] as const) {
      const built = buildDesign(t, proposeGarden(t, at(8, 12), at(14, 18), style))!;
      const hedge = built.find(({ kind }) => kind === 'hedge')!;
      expect(gradeOf(t, hedge), `${style} ${done}`).toBe(3);
      t.undo();
    }
  }
});

// When the pictures of a town come: what the title needs, what every town needs, and what waits for the first building of its kind.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import kinds from '../art/out/sheets.json';
import { ARRETIUM, FREE_MAPS, mapOf } from '../src/data/maps';
import { PARTNER_DEFS } from '../src/data/trade';
import { MONTH } from '../src/data/year';
import { Town } from '../src/sim/town';
import type { Bld, Kind, Walker } from '../src/sim/types';
import { chooseWar } from '../src/sim/war/setting';
import { makeVillage } from '../src/ui/village';
import { asBackdrop, holdArt, loadArt, themesOf } from '../src/view/art';
import { draw, newView, standInPage } from './page-view';
import { followGuide } from './players/free';

/** The sheets that the page asked for since the last look. */
const asked = new Set<number>();
let back = () => {};
beforeAll(async () => {
  back = standInPage();
  const page = globalThis.pageParts!;
  const { takeSheet } = page;
  page.takeSheet = (number) => {
    asked.add(number);
    return takeSheet(number);
  };
  await loadArt();
});
afterAll(() => back());

const free = () => new Town(mapOf('arretium-open'), 'freePlay');
const withOne = (kind: Kind, more: Partial<Bld> = {}) => {
  const t = free();
  t.state.blds.push({ id: 1e6, kind, x: 0, y: 0, stock: {}, work: { done: 1 }, ...more } as unknown as Bld);
  return themesOf(t) as string[];
};

test('every town brings what it meets in its first months, and only a town without farmhouses the old farms', () => {
  for (const map of FREE_MAPS) {
    const themes = themesOf(new Town(map, 'freePlay')) as string[];
    expect(themes).toContain('soon');
    for (const late of ['lateHomes', 'temple', 'river', 'later', 'oldFarms'])
      expect(themes, map.key).not.toContain(late);
  }
  expect(themesOf(new Town(ARRETIUM))).toContain('oldFarms');
});

test('the best homes come one step before the first family moves up, and the others with their first building', () => {
  expect(withOne('plot', { q: 1, floors: 1 })).not.toContain('lateHomes');
  expect(withOne('plot', { q: 2, floors: 1 })).toContain('lateHomes');
  expect(withOne('plot', { q: 1, floors: 2 })).toContain('lateHomes');
  expect(withOne('temple')).toContain('temple');
  for (const kind of ['landing', 'quay'] as const) expect(withOne(kind)).toContain('river');
  for (const kind of ['baths', 'weaver', 'watch'] as const) expect(withOne(kind)).toContain('later');
});

test('a ship that still sails home keeps her pictures after her quay is gone', () => {
  const t = free();
  const sails = (partner: string) => {
    t.state.walkers = [
      { id: 1e6, job: 'barge', bld: 1e6, path: [0], trip: { partner } } as unknown as Walker,
    ];
    return themesOf(t) as string[];
  };
  const [small, large] = [false, true].map(
    (isLarge) => Object.entries(PARTNER_DEFS).find(([, { vessel }]) => !!vessel === isLarge)![0],
  );
  expect(sails(small)).toContain('river');
  expect(sails(small)).not.toContain('port');
  expect(sails(large)).toContain('river');
  expect(sails(large)).toContain('port');
});

test('a town that may be visited has the pictures of war, of walls and of horses before anybody is announced', () => {
  const war = ['war', 'walls', 'horses'];
  const themes = (t: Town) => (themesOf(t) as string[]).filter((one) => [...war, 'warships'].includes(one));
  const t = free();
  expect(themes(t)).toEqual([]);
  for (const setting of ['raids', 'wars'] as const) {
    chooseWar(t, setting);
    expect(t.state.freePlay!.war!.coming).toBeUndefined();
    expect(themes(t), setting).toEqual(war);
  }
  // A town that the player arms later has them from the day of his choice.
  chooseWar(t, 'peace');
  t.step();
  chooseWar(t, 'raids');
  expect(themes(t)).toContain('war');
  while (t.state.freePlay!.war!.setting === 'peace') t.step();
  expect(themes(t)).toEqual(war);
  // And one at peace only for what still stands.
  const book = t.state.freePlay!.war!;
  book.walls = [{ id: 1e6, kind: 'wall', tiles: [32 * t.map.size + 30], ticksLeft: 0, staffed: false }];
  chooseWar(t, 'peace');
  expect(themes(t)).toEqual(['war', 'walls']);
  t.state.blds.push({ id: 1e6 + 1, kind: 'horseyard', x: 0, y: 0, stock: {} } as unknown as Bld);
  expect(themes(t)).toEqual(war);
});

test('the village behind the title asks for no theme but the town', () => {
  expect(themesOf(asBackdrop(makeVillage()))).toEqual(['town']);
});

// Until the sheets are packed with these themes there is nothing to see.
const whenPacked = kinds.includes('soon') ? test : test.skip;

whenPacked('the title shows only the theme "town" until the next one had time to come', () => {
  const t = asBackdrop(makeVillage());
  const v = newView();
  v.centre(t, 19, 24);
  asked.clear();
  // Six seconds. Later a porter comes out with a load, and a home gets its third floor.
  for (let i = 0; i < 120; i++) {
    t.step();
    if (i % 4 === 0) draw(v, t);
  }
  expect([...asked].map((number) => kinds[number])).toEqual([]);
});

whenPacked(
  'a guided town of a year asks for nothing late but its first landing, from any side',
  async () => {
    const late = new Set<string>();
    for (const map of ['arretium-open', 'comum'].map(mapOf)) {
      const t = new Town(map, 'freePlay');
      t.state.freePlay!.card = -1;
      const v = newView();
      const log = { tasks: [], built: [] };
      for (let i = 0; i < 12 * MONTH; i++) {
        followGuide(t, 0, log);
        t.step();
        if (i % 210) continue;
        if (i % 840 === 0) await holdArt(t).ready;
        asked.clear();
        const own = themesOf(t) as string[];
        const home = t.state.blds.find(({ kind }) => kind === 'family')!;
        v.centre(t, home.x, home.y);
        v.rotate(t, 1);
        draw(v, t);
        for (const number of asked) if (!own.includes(kinds[number])) late.add(`${map.key} ${kinds[number]}`);
      }
    }
    // Other themes, such as the inn of a pedlar, came with their first picture before too.
    expect([...late].filter((one) => / (lateHomes|temple|oldFarms|later|soon)$/.test(one))).toEqual([]);
  },
  120_000,
);

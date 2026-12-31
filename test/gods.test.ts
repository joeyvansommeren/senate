// A temple for one of the eight gods stands: places by rank, what each god wants, the four stages, the altar as a shrine, beauty
// and removal. What a roof gives is in god-powers.test.ts, saves are in gods-save.test.ts.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { canBurn } from '../src/data/fire';
import { GOD_IDS, GODS, type God, godStages, OPEN } from '../src/data/gods';
import { GOOD_DEFS, LOAD } from '../src/data/goods';
import { SCENARIOS } from '../src/data/scenarios';
import { TERRAIN } from '../src/data/terrain';
import { ALTAR } from '../src/data/works';
import { beautyAt } from '../src/sim/beauty';
import { placePiece } from '../src/sim/beautyBuildings';
import { floorsServed } from '../src/sim/errands';
import { godPlaces, godTemples, isWelcome, likesPlace } from '../src/sim/gods';
import { placeProblem, tileAt, whyNot } from '../src/sim/ground';
import { hasNeed } from '../src/sim/homes';
import { rulesOfScenario } from '../src/sim/scenario';
import { jobsOf } from '../src/sim/staff';
import { freePlayTools } from '../src/sim/story/tools';
import type { Town } from '../src/sim/town';
import { stagesOf } from '../src/sim/works';
import { add, godTown, raise } from './god-town';
import { MAIN, put, runFed, SOUTH, valley } from './small-valley';
import { during, playWith } from './switches';

playWith({ gods: true });

const SOUTH_SIDE = MAIN + 1;
/** Two kilns, so that Vulcan comes. */
function withKilns(rank?: number) {
  const { t, homes } = godTown(rank);
  add(t, 'kiln', 13, 18);
  return { t, homes };
}

test('a town has places by its rank, and Ceres takes none', () => {
  const places = [0, 1, 2, 3, 4].map((rank) => godPlaces(godTown(rank).t));
  expect(places).toEqual([0, 1, 1, 2, 3]);
  const { t } = withKilns(0);
  expect(placeProblem(t, 'vulcan', 10, SOUTH_SIDE)).toBe('godPlaces');
  expect(whyNot(t, 'vulcan', 10, SOUTH_SIDE)).toBe('Vicus brings our first place for a god');
  put(t, 'temple', 10, SOUTH_SIDE);
  t.state.freePlay!.rank = 1;
  expect(whyNot(t, 'vulcan', 30, SOUTH_SIDE)).toBe('');
});

test('one temple for each god, and a removed one frees its place at once', () => {
  const { t } = withKilns(2);
  const b = put(t, 'vulcan', 10, SOUTH_SIDE);
  // It counts from its first tile, also as a building site.
  expect(b.site).toBeGreaterThan(0);
  expect(placeProblem(t, 'vulcan', 30, SOUTH_SIDE)).toBe('sameGod');
  t.state.coins = { sold: [...Array(11).fill(0), 100] };
  expect(whyNot(t, 'mercury', 30, SOUTH_SIDE)).toBe(
    'Our place for a god is taken. Praefectura brings one more',
  );
  t.state.freePlay!.rank = 4;
  expect(whyNot(t, 'mercury', 30, SOUTH_SIDE)).toBe('');
  t.state.freePlay!.rank = 2;
  const money = t.state.money;
  t.remove(tileAt(t, 10, SOUTH_SIDE));
  expect(t.state.money).toBe(money);
  expect(whyNot(t, 'mercury', 30, SOUTH_SIDE)).toBe('');
  t.undo();
  expect(whyNot(t, 'mercury', 30, SOUTH_SIDE)).not.toBe('');
  expect(godTemples(t).map(({ kind }) => kind)).toEqual(['vulcan']);
});

test('the ground and the street speak before the god', () => {
  const { t } = godTown(0);
  expect(placeProblem(t, 'vulcan', 5, 24)).toBe('terrain');
  expect(placeProblem(t, 'vulcan', 10, SOUTH_SIDE + 3)).toBe('street');
});

test('each god asks for something of his own, once', () => {
  const { t, homes } = godTown(3);
  const now = (god: God) => isWelcome(t, god, { kind: god, x: 32, y: SOUTH_SIDE });
  expect(GOD_IDS.filter(now)).toEqual([]);
  t.state.freePlay!.rank = 4;
  add(t, 'weaver', 26, 5);
  add(t, 'kiln', 26, 8);
  for (const x of [2, 5, 8]) add(t, 'store', x, 5);
  t.state.coins = { sold: [...Array(11).fill(0), 100] };
  const quay = add(t, 'quay', 11, 5, { paused: true });
  expect(now('portunus')).toBe(false);
  Object.assign(quay, { paused: false, staffed: true });
  expect(GOD_IDS.filter(now)).toEqual(['jupiter', 'minerva', 'vulcan', 'hercules', 'portunus', 'mercury']);
  // Beside the wood of the valley there are trees enough.
  expect(isWelcome(t, 'diana', { kind: 'diana', x: 14, y: SOUTH_SIDE })).toBe(true);
  // Trees, urns and herbs in the two columns between the homes.
  add(t, 'store', 26, 11, { stock: { pottery: 160, wood: 160 }, staffed: true });
  const pleasant = () => homes.filter((home) => hasNeed(t, home, 'pleasant')).length;
  const seen = new Set<number>();
  for (let y = 3; y < 15; y++)
    for (const x of [35, 41]) {
      placePiece(t, (['plane', 'urn', 'herbs'] as const)[y % 3], tileAt(t, x, y));
      t.rebuild();
      seen.add(pleasant());
      expect(now('venus')).toBe(pleasant() >= 5);
    }
  expect([Math.min(...seen) < 5, Math.max(...seen) >= 5]).toEqual([true, true]);
});

test('all eight go up in four stages with the prices of the plan', () => {
  const sums = Object.fromEntries(
    GOD_IDS.map((god) => {
      const coins = godStages(god).reduce((sum, stage) => sum + stage.coins, 0);
      const goods = godStages(god)
        .flatMap((stage) => Object.entries(stage.goods))
        .reduce(
          (sum, [good, units]) => sum + (units / LOAD) * GOOD_DEFS[good as keyof typeof GOOD_DEFS].costs!,
          0,
        );
      return [god, [coins, coins + goods]];
    }),
  );
  expect(sums.vulcan).toEqual([550, 550 + 5 * 38 + 4 * 25 + 2 * 95]);
  expect(sums.diana).toEqual([900, 900 + 10 * 38 + 10 * 25 + 2 * 95]);
  expect(sums.jupiter).toEqual([1500, 1500 + 14 * 38 + 14 * 25 + 4 * 95]);
  expect(sums.mercury).toEqual(sums.vulcan);
  for (const god of GOD_IDS) {
    expect(godStages(god)).toHaveLength(OPEN);
    // A map may have no stone.
    expect(godStages(god).some(({ goods }) => goods.stone)).toBe(false);
    expect(BUILDINGS[god]).toEqual({ size: GODS[god].size, cost: 0, jobs: 0 });
    expect(canBurn(god)).toBe(false);
  }
});

/** Goods and hands enough, until the next stage is ready. */
function finishStage(t: Town, id: number, homes: ReturnType<typeof godTown>['homes']) {
  const b = t.bld(id)!;
  const { done } = b.work!;
  expect(t.startStage(id)).toBe('');
  for (let i = 0; i < 12 && b.work!.done === done; i++) runFed(t, homes, 0.5);
  expect(b.work!.done).toBe(done + 1);
}

test('from the first stone to the open doors: a shrine, beauty, a power, a feast', () => {
  const { t, homes } = withKilns();
  const store = add(t, 'store', 26, SOUTH_SIDE);
  store.stock = { wood: 160, clay: 160, pottery: 100 };
  t.pause(t.state.blds.find((b) => b.kind === 'family')!.id, true);
  t.pause(t.state.blds.find((b) => b.kind === 'kiln')!.id, true);
  const b = put(t, 'vulcan', 10, SOUTH_SIDE);
  const home = put(t, 'plot', 14, SOUTH_SIDE);
  Object.assign(home, { live: true, floors: 1 });
  runFed(t, [...homes, home], 0.4);
  expect(hasNeed(t, home, 'shrine')).toBe(false);
  const beside = tileAt(t, 16, 19);
  const plain = beautyAt(t, beside);

  finishStage(t, b.id, [...homes, home]);
  expect(floorsServed(t, b)).toBe(ALTAR.maxFloors);
  expect(hasNeed(t, home, 'shrine')).toBe(true);
  expect(beautyAt(t, beside)).toBe(plain);
  finishStage(t, b.id, [...homes, home]);
  expect(beautyAt(t, beside)).toBe(plain + 1);
  finishStage(t, b.id, [...homes, home]);
  // A home stands three tiles away.
  expect(b.god).toEqual({ whole: false });
  t.news = [];
  finishStage(t, b.id, [...homes, home]);
  expect(t.month() - b.god!.opened!).toBeLessThan(2);
  expect(t.news.some(({ what, id }) => what === 'feast' && id === b.id)).toBe(true);
  expect(stagesOf(t, b)).toHaveLength(4);
  expect(jobsOf(t, b)).toBe(0);
  expect(t.startStage(b.id)).not.toBe('');
});

test('Undo takes back a stage that has begun, and nothing that is ready', () => {
  const { t, homes } = withKilns();
  const b = put(t, 'vulcan', 10, SOUTH_SIDE);
  runFed(t, homes, 0.4);
  const money = t.state.money;
  t.startStage(b.id);
  expect(t.state.money).toBeLessThan(money);
  t.undo();
  expect(b.work!.running).toBe(false);
  expect(t.state.money).toBe(money);
});

test('what each god likes follows from the town around his temple', () => {
  const { t } = godTown();
  const at = (god: God, x = 10, y = SOUTH_SIDE) => likesPlace(t, god, { kind: god, x, y });
  // All ground of this valley is equally high.
  expect(at('jupiter')).toBe(true);
  expect(at('vulcan')).toBe(true);
  const home = add(t, 'plot', 21, SOUTH_SIDE, { live: true, floors: 1 });
  expect(at('vulcan', 10)).toBe(true);
  expect(at('vulcan', 11)).toBe(false);
  home.live = false;
  expect(at('vulcan', 11)).toBe(true);

  expect([at('minerva'), at('hercules')]).toEqual([true, false]);
  add(t, 'store', 26, SOUTH_SIDE);
  // Now its carts go past to the gate.
  expect([at('minerva'), at('hercules')]).toEqual([false, true]);

  expect(at('mercury')).toBe(false);
  add(t, 'food', 20, 19);
  expect(at('mercury')).toBe(true);
  expect(at('mercury', 5)).toBe(false);

  expect(at('portunus', SOUTH + 1, 26)).toBe(false);
  add(t, 'quay', SOUTH + 6, 27);
  expect(at('portunus', SOUTH + 1, 26)).toBe(true);

  // Eight grown trees within three tiles. A stump is no tree.
  expect(at('diana', 32, SOUTH_SIDE)).toBe(false);
  expect(at('diana', 14, 19)).toBe(true);
  for (const [tile, ground] of t.map.terrain.entries())
    if (ground === TERRAIN.wood) t.state.freePlay!.felled[tile] = 0;
  expect(at('diana', 14, 19)).toBe(false);
});

test('Venus does not count her own roses', () => {
  const { t } = godTown();
  const venus = raise(t, 'venus');
  const tile = tileAt(t, venus.x, venus.y);
  // Two points on every place and one from the walls, and still she wants more.
  expect(beautyAt(t, tile)).toBeGreaterThanOrEqual(3);
  expect(likesPlace(t, 'venus', venus)).toBe(false);
});

test('episodes and scenarios know only Ceres', () => {
  const story = valley('story');
  expect(placeProblem(story, 'vulcan', 10, SOUTH_SIDE)).toBe('closed');
  expect(story.rules.gods).toBe(false);
  for (const { id } of SCENARIOS) expect(rulesOfScenario(id).gods).toBe(false);
  const { t } = godTown();
  expect(freePlayTools(t)).toContain('vulcan');
  during({ gods: false }, () => {
    expect(freePlayTools(t)).not.toContain('vulcan');
    expect(placeProblem(t, 'vulcan', 10, SOUTH_SIDE)).toBe('closed');
  });
});

test('Ceres keeps her five stages and takes no place', () => {
  const { t } = godTown(1);
  const ceres = put(t, 'temple', 10, SOUTH_SIDE);
  expect(stagesOf(t, ceres)).toHaveLength(5);
  expect(ceres.god).toBeUndefined();
  expect(godTemples(t)).toEqual([]);
});

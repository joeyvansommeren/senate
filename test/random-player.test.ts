import { expect, test } from 'bun:test';
import { COUNCIL } from '../src/data/council';
import { COMUM, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { pinFamily, writeYear } from '../src/sim/annals';
import { stepBench } from '../src/sim/bench';
import { councilOf, doCouncilWork, stepCouncil } from '../src/sim/council';
import { riverNow } from '../src/sim/flood';
import { tileAt } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { followOrders } from '../src/sim/storeCarts';
import { Town } from '../src/sim/town';
import type { MapDef } from '../src/sim/types';
import { stoneStart, storyChoices } from '../tools/random-openings';
import { RANDOM_GAMES, randomPlayer, takeBench } from '../tools/random-player';
import { run } from './small-valley';
import { during } from './switches';

test('free play on every map, The Creditor and the first council survive repeated Undo and reload', () => {
  // The first games last 180 moves each. Keep the full council game when another map goes before it.
  // Seed 1 saw no rich family after the merge of the great works and the coast. Seed 3 has all of it, in 21 s at a load of 24.
  const counts = randomPlayer(3, 180 * (RANDOM_GAMES.council + 1) + 1);
  for (const key of [
    'build',
    'remove',
    'pave',
    'undo',
    'cross',
    'stage',
    'piece',
    'design',
    'copy',
    'district',
    'change',
    'erase',
    'letter',
    'order',
    'council',
    'trade',
    'store',
    'crews',
    'potters',
    'pause',
    // A rich family comes, and gives something.
    'rich',
    'time',
  ])
    expect(counts[key] ?? 0, key).toBeGreaterThan(0);
}, 60000);

/** Plays one short town after another until all of these have happened. Each change of a rule gives other towns, so a fixed
 * seed would soon miss one. */
function shortPlays(map: MapDef, start = 0, from?: (t: Town) => boolean) {
  const openings = new Map<MapDef, string>();
  // Prepare each weather year before the first tick. Only this series shares the opening.
  if (start) openings.set(map, stoneStart(map, start));
  // What comes once in some years needs a town that stands just before it, or only a lucky seed would see it.
  if (from) {
    const { town } = loadTown(openings.get(map)!);
    while (!from(town!)) run(town!, 1);
    openings.set(map, saveTown(town!));
  }
  const seen = new Map<number, string[]>();
  return (wanted: string[], most = 10) => {
    const missing = new Set(wanted);
    for (let seed = 1; seed <= most && missing.size; seed++) {
      if (!seen.has(seed)) seen.set(seed, Object.keys(randomPlayer(seed, 180, map, 0, openings)));
      for (const key of seen.get(seed)!) missing.delete(key);
    }
    expect([...missing], map.key).toEqual([]);
  };
}
// Stone and farmhouses watch exactly the same valley games. Each change of rules starts a new series.
const valley = shortPlays(VALLEY);
test('stone reaches both kinds of piers, the quarry order, worn deck and ruin', () => {
  const wanted = [
    'quarry',
    'pave',
    'stone',
    'stone-bridge',
    'mend-worn',
    'notice',
    'masons',
    'piers-stone',
    'piers-timber',
    'store-stone',
    'trade-stone',
    'keep-eight',
    'rebuild',
    'clear',
    'drag',
    // At the rock and in the wood: a yard goes and leaves its block, and somebody builds where the men wanted to cut.
    'raze',
    'rock',
    'floor',
    'ox',
    'left-block',
    'trunk',
  ];
  // Timber piers are rare: most towns have no wood left for them.
  valley(wanted, 25);
}, 120000);

test('the pits at the lake and at the river mouth survive everything that a player does there', () => {
  // Keep the map and seed coverage for the quarry. The broader runs exercise favours.
  during({ favours: false }, () => {
    // With the ports of plan 38 a yard goes at Comum first in seed 12. Measured on 1 January 2027 at a load of 24: 53 s for those twelve, and
    // 18 s for the seven seeds of the river mouth.
    shortPlays(COMUM)(['floor', 'left-block', 'raze', 'rock'], 12);
    shortPlays(RIVER_MOUTH)(['floor', 'left-block', 'raze', 'rock']);
  });
}, 90000);

test('the theatre, its year, its stages and answers, the family, its bench, and the price of a street', () => {
  const { family, theatre, cycle, council } = RANDOM_GAMES;
  const missing = new Set([
    'theatre',
    'show',
    'benches',
    'stageWall',
    'firstNight',
    'pin',
    'bench',
    'near',
    'quiet',
    // Somebody asks a favour, and the player says yes or no.
    'wish',
    'favour',
  ]);
  // Another seed plays other towns, and each change of a rule does the same. The first three games have all of it today, in a third
  // of the time that ten games took. The others play only when a rule has changed what those three find.
  const games = [
    [5, family, 840],
    [5, theatre + cycle, 420],
    [5, theatre + 2 * cycle, 420],
    ...[2, 9, 10, 7].flatMap((seed) => [
      [seed, family, 840],
      [seed, theatre + cycle, 420],
      [seed, theatre + 2 * cycle, 420],
      [seed, theatre + 3 * cycle, 200],
      [seed, council, 360],
    ]),
  ];
  for (const [seed, game, steps] of games)
    if (missing.size)
      for (const key of Object.keys(randomPlayer(seed, steps, undefined, game))) missing.delete(key);
  expect([...missing]).toEqual([]);
  // Beside other work it took 128 seconds.
}, 300000);

test('the story player can take the road, pay, continue and call the count early', () => {
  expect(storyChoices(2)).toEqual(['gift', 'pay', 'next-episode', 'count-now']);
}, 60000);

test('a town with farmhouses, crops, ditches and pumps survives the same', () => {
  valley(['farm', 'sow', 'fill', 'weed', 'dig', 'undo', 'time', 'copy', 'remove']);
}, 60000);

test(
  'snow lies on a town at Comum while somebody plays there',
  () => shortPlays(COMUM, 2)(['snow', 'time'], 6),
  60000,
);

test('the random player sees the river rise, flood and leave mud', () => {
  shortPlays(
    VALLEY,
    2,
    (t) => riverNow(t) === 'rises',
  )(['river-rises', 'river-high', 'river-mud', 'time'], 6);
}, 60000);

test('the random player stays through a storm at the lake', () => {
  shortPlays(COMUM, 1)(['wind', 'storm', 'time'], 6);
}, 60000);

function street() {
  const t = new Town(VALLEY, 'freePlay');
  t.pave(Array.from({ length: 26 }, (_, i) => tileAt(t, 3 + i, 24)));
  return t;
}

// These are promises of Undo that the first version of the player misunderstood.
test('a town with barley and dry springs survives the same', () => {
  const rules = { fields: true, water: true, barley: true, drought: true };
  during(rules, () => shortPlays(VALLEY)(['farm', 'sow', 'fill', 'undo', 'time']));
}, 60000);

test('944805, step 4963: clear empty shelves, build a well, let the store finish, undo the well', () => {
  const t = street();
  const store = t.place('granary', 9, 25)!;
  t.setOrder(store.id, 'beans', { kind: 'clears', loads: 9 });
  const well = t.place('well', 15, 25)!;
  followOrders(t, store);
  t.undo();
  expect(t.bld(well.id)).toBeUndefined();
  expect(t.bld(store.id)?.orders?.beans).toEqual({ kind: 'refuses', loads: 0 });
});
test('944805, step 20513: place a temple, agree to the altar while the site is open, undo once', () => {
  const t = street();
  // The council pays for no altar that nobody can walk to.
  Object.assign(t.place('plot', 16, 25)!, { site: 0, live: true, floors: 2, q: 1 });
  t.rebuild();
  t.state.freePlay!.rank = COUNCIL.rank;
  stepCouncil(t);
  const place = tileAt(t, 12, 25);
  Object.assign(councilOf(t)!, {
    state: 'asked',
    from: t.state.next,
    asks: [{ member: 'herennia', work: 'temple', stage: 0, place, nth: 0 }],
  });
  const temple = t.place('temple', 12, 25)!;
  expect(temple.site).toBeGreaterThan(0);
  expect(doCouncilWork(t, 0)).toBe('');
  t.undo();
  expect(t.bld(temple.id)).toBeUndefined();
  stepCouncil(t);
  expect(councilOf(t)!.state).toBe('asked');
});

test('the random player can give both answers to a family, and undo the gift', () => {
  const t = street();
  const book = t.state.freePlay!;
  for (const x of [9, 19, 21, 23]) {
    const home = t.place('plot', x, 25)!;
    Object.assign(home, { site: 0, live: true, q: 2, floors: 1 });
    if (x === 9) {
      home.family = 11;
      pinFamily(t, home.id);
    }
  }
  t.place('well', 21, 23)!.site = 0;
  t.rebuild();
  writeYear(t, -27);
  writeYear(t, -26);
  t.state.tick = 22 * MONTH + COUNCIL.sitsAt;
  stepBench(t);
  for (const [i, by] of ['door', 'well'].entries()) {
    expect(takeBench(t, () => i)).toContain(`bench ${by}`);
    expect(takeBench(t, () => i)).toBeUndefined();
    t.undo();
    expect(book.bench?.placed).toBeUndefined();
  }
});

test('the brewer hears yes and no from him, his house comes and goes, and all laws of the town see the beer', () => {
  const rules = { fields: true, water: true, barley: true, drought: true, news: true };
  during(rules, () =>
    shortPlays(COMUM)(['answer-yes', 'answer-no', 'kettle', 'drinks', 'undo', 'remove'], 12),
  );
  // Beside other work it took 210 seconds.
}, 420000);

test('the shore, the port and the ore survive the same', () => {
  shortPlays(RIVER_MOUTH)(['shorehut', 'weir', 'pans', 'takes', 'ironworks'], 20);
  // A tunnel grows old only in some of these towns, so its questions have a test of their own: iron.test.ts.
  shortPlays(COMUM)(['ironworks', 'years'], 20);
  // Alone it takes 70 seconds, and beside a full check it took 176.
}, 360000);

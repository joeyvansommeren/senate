// The defects that docs/review/15-codex-round-2-review.md found and that need no page. The numbers are those of the review.
// The ranks (5 to 7 and 17) are in rank.test.ts, the pictures and the screens in tools/check-page.ts.
import { expect, test } from 'bun:test';
import { ARRETIUM, VALLEY } from '../src/data/maps';
import { RANKS } from '../src/data/rank';
import { FREE_STEP_WORDS, LEFT, NEED_NAMES, RANK_CARDS, RANK_PAGE, TROUBLE } from '../src/data/text';
import { GAP_TASK } from '../src/data/text/story';
import { MONTH } from '../src/data/year';
import { fullPlace } from '../src/sim/errands';
import { waiting } from '../src/sim/goods';
import { doorsOf, tileAt } from '../src/sim/ground';
import { whyLeft } from '../src/sim/leaving';
import { send } from '../src/sim/people';
import { loadTown, saveTown } from '../src/sim/save';
import { guide } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { traderArrives } from '../src/sim/traders';
import type { Good, Walker } from '../src/sim/types';
import { ICONS } from '../src/ui/icons';
import { makeMusic } from '../src/ui/music';
import type { Phrase } from '../src/ui/musicWriter';
import { seeded } from '../src/ui/soundDsp';
import { topicOf, walkerSays } from '../src/ui/speech';
import { welcomeSays } from '../src/ui/welcome';
import { newCarts, shownCart, stepCartGaps } from '../src/view/carts';
import { isAtWater } from '../src/view/guests';
import { connect, firstStreets } from './players/free';
import { LOOP, STAR } from './players/plans';
import { newPlayer } from './players/player';
import { finishSites, put, run, settlers, valley } from './small-valley';

test('9: hunger behind a cut street points at the gap', () => {
  const player = newPlayer(LOOP);
  const { t } = player;
  const gap = tileAt(t, 11, 24);
  let isCut = false;
  for (let i = 0; i < 17000; i++) {
    if (!isCut && i % 100 === 0) player.act();
    t.step();
    if (!isCut && guide(t)?.gift) {
      isCut = t.remove(gap);
      expect(t.place('food', 14, 25)).not.toBeNull();
    }
    const now = isCut ? guide(t) : null;
    if (now?.id !== 'hunger' || now.task !== GAP_TASK(1)) continue;
    expect(now.place).toBe(gap);
    return;
  }
  throw new Error('nobody was hungry');
});

test('10: the road builder finishes his street between the episodes', () => {
  for (const plan of [LOOP, STAR]) {
    const player = newPlayer(plan);
    const { t } = player;
    const story = t.state.story!;
    while (story.card >= 0) player.act();
    let tiles: number[] = [];
    for (let i = 0; i < 19000 && !story.ended; i++) {
      if (i % 100 === 0) player.act();
      const last = t.state.walkers.find(
        (w) => w.job === 'merchant' && w.units && w.carry === 'pottery' && w.place === undefined,
      );
      const isNearGate = last && last.i >= last.path.length - 8 && story.delivered + last.units! >= 200;
      if (!tiles.length && isNearGate && t.takePaving('homes')) tiles = [...story.paving!.tiles];
      t.step();
    }
    expect(story.paving!.tiles.length).toBeGreaterThan(5);
    t.startEpisode(2);
    expect(tiles.filter((tile) => t.state.roads[tile] !== 3)).toEqual([]);
  }
});

/** A store with 40 units of pottery, and a merchant from Cortona who came for them at the end of December. */
function lateMerchant() {
  const t = valley('freePlay');
  const store = put(t, 'store', 35, 21);
  settlers(t, 5, 2);
  finishSites(t);
  store.stock.pottery = 40;
  t.setTrade('cortona', 'pottery', { kind: 'sell', loads: 0 });
  t.state.tick = 9 * MONTH + 421;
  run(t, 420);
  return { t, store };
}
test('11: only a sale that was paid stands in the annals', () => {
  const { t, store } = lateMerchant();
  const { annals } = t.state.freePlay!;
  expect(annals).toHaveLength(1);
  expect(store.stock.pottery).toBe(40);
  expect(annals![0].sold).toBe(0);
  // He pays in January, so the sale belongs to the new year.
  const other = lateMerchant().t;
  t.remove(tileAt(t, 20, 20));
  for (const town of [t, other]) run(town, 12 * MONTH);
  const soldIn = (town: Town) => town.state.freePlay!.annals!.map(({ sold }) => sold);
  expect(soldIn(t)[1]).toBe(0);
  expect(soldIn(other)[1]).toBeGreaterThanOrEqual(40);
  // A save from before this count knows what is still on its way.
  const old = lateMerchant().t;
  delete old.state.freePlay!.trade.paid;
  old.state.freePlay!.trade.year = -27;
  run(old, 1);
  expect(soldIn(old).at(-1)).toBe(0);
});

test('12: "Continue" says what a great work waits for', () => {
  const t = new Town(VALLEY, 'freePlay');
  t.state.freePlay!.card = -1;
  firstStreets(t);
  const home = t.place('plot', 8, 25)!;
  const conduit = t.state.blds.find((b) => b.kind === 'conduit')!;
  connect(t, conduit);
  for (let i = 0; i < 1000 && !home.live; i++) t.step();
  expect(t.startStage(conduit.id)).toBe('');
  const { town } = loadTown(saveTown(t));
  const why = waiting(town!, town!.bld(conduit.id)!);
  expect(why).toBe(TROUBLE.workers(6));
  expect(welcomeSays(town!)).toStartWith(`The work on the Old conduit stands still. ${why}.`);
});

test('13: people name the place that is full, and who comes from a shrine has no jar', () => {
  const t = new Town(ARRETIUM);
  t.startEpisode(2);
  t.state.story!.card = -1;
  t.state.money = 100000;
  t.pave(Array.from({ length: 26 }, (_, x) => tileAt(t, x, 24)));
  const well = t.place('well', 13, 25)!;
  const shrine = t.place('shrine', 14, 25)!;
  const homes = [
    [8, 25],
    [10, 25],
    [12, 22],
    [14, 22],
    [16, 22],
    [18, 22],
  ].map(([x, y], i) => Object.assign(t.place('plot', x, y)!, { live: true, q: 1, floors: i < 4 ? 2 : 1 }));
  for (const b of t.state.blds) b.site = 0;
  for (const home of homes) home.got.food = 3;
  t.rebuild();
  const home = homes[5];
  expect(fullPlace(t, home)).toBe(well);
  const w: Walker = {
    ...{ id: 5, job: 'resident', bld: home.id, place: shrine.id, i: 0, t: 0, wait: 0 },
    path: [tileAt(t, 14, 24), tileAt(t, 15, 24)],
  };
  const heard = (topic: string) => {
    const lines: string[] = [];
    for (let i = 0; i < 60; i++) if (topicOf(t, w, i) === topic) lines.push(topic);
    return lines.length;
  };
  expect(topicOf(t, w, 0)).toBe('full');
  const said = Array.from({ length: 24 }, () => walkerSays(t, w));
  expect(said.some((line) => /well/.test(line))).toBe(true);
  expect(said.filter((line) => /[Rr]oom|Too many/.test(line) && /shrine/.test(line))).toEqual([]);
  Object.assign(w, { i: 1, left: 1, place: undefined });
  expect(isAtWater(t, w)).toBe(false);
  expect(heard('withJar')).toBe(0);
  // Who comes from the well has one.
  w.path = [tileAt(t, 13, 24), tileAt(t, 14, 24)];
  expect(isAtWater(t, w)).toBe(true);
  expect(heard('withJar')).toBeGreaterThan(0);
});

test('14: the music of the slider ends with the settings, if the town makes none', () => {
  const played: { faded?: number }[] = [];
  let time = 0;
  let slow: (() => void) | undefined;
  let isSlow = false;
  const music = makeMusic<Phrase>(
    {
      now: () => time,
      make: (phrase, ready) => {
        if (isSlow) slow = () => ready(phrase);
        else ready(phrase);
      },
      start: () => {
        const one: (typeof played)[number] = {};
        played.push(one);
        return (seconds) => {
          one.faded = seconds;
        };
      },
    },
    seeded(3),
  );
  const at = (quiet: boolean, tries: boolean) => {
    time += 0.25;
    music.hear({ people: 100, season: 'spring', quiet, tries });
  };
  at(true, true);
  music.ask(0, 'slider');
  at(true, true);
  expect(played).toEqual([{}]);
  at(true, false);
  expect(played[0].faded).toBeGreaterThan(0);
  // One that is not ready yet does not begin any more.
  isSlow = true;
  at(true, true);
  music.ask(0, 'slider');
  at(true, false);
  slow!();
  at(true, false);
  expect(played).toHaveLength(1);
  // The phrase of a card plays in pause, and at speed 1 the slider may be heard to its end.
  isSlow = false;
  music.ask(0, 'card');
  at(true, false);
  expect(played).toHaveLength(2);
  expect(played[1].faded).toBeUndefined();
  time += 60;
  music.ask(0, 'slider');
  at(false, false);
  expect(played[2].faded).toBeUndefined();
});

test('18: a merchant who goes on to the next store does not jump', () => {
  const t = valley('freePlay');
  const a = put(t, 'store', 8, 21);
  const b = put(t, 'store', 21, 21);
  settlers(t, 5, 2);
  finishSites(t);
  for (const store of [a, b]) store.stock.pottery = 20;
  t.state.walkers = [];
  const path = Array.from({ length: 9 }, (_, i) => 20 * t.map.size + i);
  send(t, 'cart', a.id, path, { i: 8, wait: 28 });
  const stops = [a, b].map(({ id }) => ({
    way: 'out' as const,
    good: 'pottery' as Good,
    units: 20,
    place: id,
  }));
  const merchant = send(t, 'merchant', a.id, path, {
    ...{ i: 8, place: a.id },
    trip: { partner: 'pisae', stops, load: {}, year: -27 },
  });
  const carts = newCarts();
  const xNow = () => {
    stepCartGaps(t, carts, 0);
    const { w } = shownCart(t, carts, merchant, 0);
    return (w.path[w.i] % t.map.size) + w.t / 16;
  };
  let before = xNow();
  expect(before).toBeCloseTo(5.9);
  traderArrives(t, merchant);
  expect(merchant.path[1]).toBe(path[8] + 1);
  for (let i = 0; i < 300; i++) {
    const x = xNow();
    expect(x).toBeGreaterThanOrEqual(before - 1e-6);
    // In one tick a cart goes a sixteenth of a tile, and a little more when it catches up.
    expect(x - before).toBeLessThan(0.1);
    before = x;
    if (merchant.wait) merchant.wait--;
    else if (merchant.i < merchant.path.length - 1 && ++merchant.t === 16)
      Object.assign(merchant, { t: 0, i: merchant.i + 1 });
  }
  expect(before).toBeGreaterThan(18);
  expect(doorsOf(t, b)).toContain(merchant.path.at(-1)!);
});

test('20: each sentence about a good is right for beans and for bread', () => {
  const t = valley('freePlay');
  const who: Partial<Walker>[] = [
    { job: 'round' },
    { job: 'cart', units: 20 },
    { job: 'cart', units: 0 },
    {
      ...{ job: 'merchant', place: 1, units: 40 },
      trip: {
        ...{ partner: 'cortona', year: -27, load: {} },
        stops: [{ way: 'in', good: 'beans', units: 40, place: 1 }],
      },
    },
  ];
  for (const more of who) {
    const w = { id: 5, bld: 99, i: 0, t: 0, wait: 0, path: [904], carry: 'beans', ...more } as Walker;
    for (let i = 0; i < 12; i++)
      expect(walkerSays(t, w)).not.toMatch(
        /\b(is|this|was) beans|beans (is|was|goes)|beans[^.]*\. It\b.*\bcame/i,
      );
  }
});

// ---------- the diary ----------
test('the first words of free play name the first rank', () => {
  const { say } = FREE_STEP_WORDS.street;
  expect(say).not.toMatch(/no goals/i);
  expect(say).toContain(RANK_CARDS[RANKS[0].id].roman);
});

test('two different foods: the words name them, and the sign is no fish', () => {
  const table = RANKS.find(({ deed }) => deed === 'table')!;
  // The goal is short, and the sentence below it in the ledger has the exact rule.
  const exact = RANK_PAGE.asks(table);
  for (const words of [exact, RANK_PAGE.steps.table]) expect(words).not.toContain('something else');
  for (const food of ['beans', 'pork', 'fish']) expect(exact).toContain(food);
  expect(NEED_NAMES.variety).toBeDefined();
  expect(ICONS.variety).not.toContain('M3 12c3.500-6 10-6');
});

test('a family that left: the notice says which delivery failed', () => {
  const t = valley('freePlay');
  settlers(t, 6, 2);
  const homes = [10, 12].map((x) => put(t, 'plot', x, 21));
  const shop = put(t, 'food', 8, 21);
  put(t, 'granary', 21, 21).stock.grain = 400;
  finishSites(t);
  t.rebuild();
  expect(shop.beats.length).toBeGreaterThan(0);
  const beat = t.state.beats.find(({ id }) => shop.beats.includes(id))!;
  const home = homes.find((one) => doorsOf(t, one).some((door) => beat.tiles.includes(door)))!;
  shop.stock = { grain: 40 };
  expect(whyLeft(t, home)).toBe(LEFT.soldOut);
  shop.stock = {};
  expect(whyLeft(t, home)).toBe(LEFT.empty);
  shop.staffed = false;
  expect(whyLeft(t, home)).toBe(LEFT.stopped('needs 3 workers'));
  shop.beats = [];
  expect(whyLeft(t, home)).toBe(LEFT.noHawker);
  for (const b of t.state.blds) b.stock = {};
  expect(whyLeft(t, home)).toBe(LEFT.noFood);
});

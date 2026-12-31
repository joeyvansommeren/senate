// Small coins run short once. The town waits, cuts the old ones in half, or strikes a coin of its own with a picture from its
// life. It never earns anything.
import { expect, test } from 'bun:test';
import { BUILDINGS } from '../src/data/buildings';
import { COIN, type CoinPicture, PLAIN_PICTURES } from '../src/data/coin';
import { COIN_NAMES, COIN_REASONS, COIN_WORDS } from '../src/data/text/coin';
import { VOICES } from '../src/data/text/voices';
import { MONTH } from '../src/data/year';
import { annalWords, writeYear } from '../src/sim/annals';
import { today } from '../src/sim/calendar';
import {
  coinFace,
  coinOf,
  coinPictures,
  coinQuestion,
  halveCoins,
  isCoinShort,
  strikeCoin,
  wantsMint,
} from '../src/sim/coin';
import { placeProblem, xyOf } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { monthlyTax } from '../src/sim/money';
import { freePlayTools } from '../src/sim/story/tools';
import { Town } from '../src/sim/town';
import type { State } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { SMALL, village } from './small-valley';
import { during, playWith } from './switches';

playWith({ coin: true });

const run = (t: Town, ticks: number) => {
  for (let i = 0; i < ticks; i++) {
    t.step();
    t.news.length = 0;
  }
};
const copy = (t: Town) => JSON.parse(JSON.stringify(t.state)) as State;
/** People without a house belong to the town as well, and only their number matters here. */
const crowd = (t: Town, families: number) => {
  t.state.freePlay!.homeless = Array.from({ length: families }, (_, i) => ({
    id: i + 1,
    floors: 1,
    month: t.month(),
  }));
};
/** A village with a council, and so many people that small coins run short. */
function large(): Town {
  const t = village('freePlay');
  const free = t.state.freePlay!;
  Object.assign(t.state, { money: 5000, tick: 36 * MONTH });
  free.trade.year += 3;
  free.rank = 4;
  free.council = {
    ...{ since: 0, met: 9, asks: [], state: 'quiet', chosen: 0, from: 0 },
    ...{ made: [], memory: {}, stones: [] },
  } as NonNullable<typeof free.council>;
  for (const b of t.state.blds) b.site = 0;
  for (const b of t.state.blds) if (b.kind === 'plot') Object.assign(b, { live: true, floors: 3, q: 2 });
  crowd(t, 100);
  t.rebuild();
  return t;
}
/** On the wall of the sign writer, or in the line to it. */
const painted = (t: Town, key: string) =>
  [...t.state.freePlay!.queue, ...t.state.freePlay!.wall].filter((notice) => notice.key === key).length;
function asked(): Town {
  const t = large();
  expect(countPeople(t)).toBeGreaterThanOrEqual(COIN.people);
  t.state.freePlay!.coin = { state: 'short', since: t.month() };
  t.revision++;
  return t;
}
/** On the first free place. */
function build(t: Town) {
  for (let i = 0; i < SMALL.size ** 2; i++) {
    const mint = t.place('mint', ...xyOf(t, i));
    if (!mint) continue;
    mint.site = 0;
    t.rebuild();
    return mint;
  }
  throw new Error('No place');
}

test('the question comes once, to a town of 1,000 with a council, and to nobody else', () => {
  const t = large();
  const small = large();
  crowd(small, 0);
  const old = large();
  during({ coin: false }, () => run(old, 2 * MONTH));
  for (const one of [t, small]) run(one, 2 * MONTH);
  expect(coinOf(t)?.state).toBe('short');
  expect(painted(t, 'coin-short')).toBe(1);
  expect(coinOf(small)).toBeUndefined();
  expect(old.state.freePlay!.coin).toBeUndefined();
  expect(isWhole(copy(t), SMALL)).toBeTrue();
});

test('while it is short a twentieth of the taxes stays out, for a year at most, and nobody has to act', () => {
  const t = asked();
  const home = t.state.blds.find((b) => b.kind === 'plot' && b.live)!;
  const now = monthlyTax(t, home);
  const full = during({ coin: false }, () => monthlyTax(t, home));
  expect(now / full).toBeCloseTo(COIN.taxes);
  expect(coinQuestion(t)).toMatchObject({ isShort: true, canHalve: true, left: 12, cost: 240, hands: 6 });
  run(t, 13 * MONTH);
  expect(coinOf(t)?.state).toBe('passed');
  expect(painted(t, 'coin-passed')).toBe(1);
  expect(isCoinShort(t)).toBeFalse();
  // He can still have his coin, and there is nothing left to cut.
  expect(coinQuestion(t)).toMatchObject({ isShort: false, canHalve: false });
});

test('halves are free and help at once, and Undo gives the old coins back', () => {
  const t = asked();
  const { money } = t.state;
  expect(halveCoins(t)).toBeTrue();
  expect(isCoinShort(t)).toBeFalse();
  expect(t.state.money).toBe(money);
  expect(halveCoins(t)).toBeFalse();
  expect(t.undo()).toBeTrue();
  expect(coinOf(t)?.state).toBe('short');
  expect(isCoinShort(t)).toBeTrue();
});

test('six to eight pictures, from what the town is, and always something plain', () => {
  const t = asked();
  const pictures = coinPictures(t);
  expect(pictures.length).toBeGreaterThanOrEqual(6);
  for (const own of ['kiln', 'ear'] as const) expect(pictures).toContain(own);
  for (const not of ['temple', 'fish', 'boat', 'mask', 'petronius'] as const)
    expect(pictures).not.toContain(not);
  // Everything at once: a proud town still has only eight, and still a hare.
  const [, , any] = t.state.blds;
  t.state.freePlay!.council!.stones = [
    { member: 'herennia', work: 'statue', month: 1, ids: [any.id] } as never,
  ];
  for (const [i, kind] of (['quay', 'landing', 'sheep', 'quarry'] as const).entries())
    t.state.blds.push({ ...structuredClone(any), id: 900 + i, kind });
  const proud = coinPictures(t);
  expect(proud).toHaveLength(8);
  expect(new Set(proud).size).toBe(8);
  for (const one of ['herennia', 'hare', 'boat'] as const) expect(proud).toContain(one);
  expect(PLAIN_PICTURES).toHaveLength(4);
});

test('he chooses a hare, places the mint, and after two months of work the coin is out', () => {
  const t = asked();
  expect(freePlayTools(t)).not.toContain('mint');
  expect(placeProblem(t, 'mint', 30, 5)).toBe('closed');
  expect(strikeCoin(t, 'boat')).toBe(COIN_WORDS.noPicture);
  expect(strikeCoin(t, 'hare')).toBe('');
  // Another thought before the first blow costs nothing.
  expect(strikeCoin(t, 'ox')).toBe('');
  expect(t.undo()).toBeTrue();
  expect(coinOf(t)).toMatchObject({ state: 'wanted', picture: 'hare' });
  expect(freePlayTools(t)).toContain('mint');
  const { money } = t.state;
  const mint = build(t);
  expect(t.state.money).toBe(money - BUILDINGS.mint.cost);
  expect(placeProblem(t, 'mint', 1, 1)).toBe('oneMint');
  expect(isCoinShort(t)).toBeTrue();
  let ticks = 0;
  for (; wantsMint(t) && ticks < 4 * MONTH; ticks++) {
    mint.staffed = true;
    run(t, 1);
    if (ticks % 100 === 0) expect(isWhole(copy(t), SMALL)).toBeTrue();
    // The dies are cut: now it is too late for another picture.
    if (ticks === 50) expect(strikeCoin(t, 'ox')).toBe(COIN_WORDS.closed);
  }
  expect(ticks).toBeGreaterThanOrEqual(COIN.striking);
  expect(ticks).toBeLessThan(COIN.striking + MONTH);
  expect(coinFace(t)).toMatchObject({ picture: 'hare' });
  expect(coinFace(t)!.names).toHaveLength(2);
  expect(isCoinShort(t)).toBeFalse();
  expect(painted(t, 'deed-coin')).toBe(1);
  expect(isWhole(copy(t), SMALL)).toBeTrue();
  // The crew goes home, and nobody pays for an empty mint.
  run(t, 60);
  expect(mint.staffed).toBeFalse();
  expect(coinQuestion(t)).toBeUndefined();
  // The book says it, in the first year without greater news, and once.
  const lines = [0, 1, 2, 3, 4, 5].map((n) => {
    writeYear(t, today(t).year + n);
    return t.state.freePlay!.annals!.at(-1)!;
  });
  const pages = lines.filter(({ line }) => line === 'coin');
  expect(pages).toHaveLength(1);
  expect(annalWords(pages[0])).toContain('coin of our own');
  // What is out stays out, also when the mint is gone. Undo cannot call it back.
  t.remove(mint.y * SMALL.size + mint.x);
  for (let i = 0; i < 5; i++) t.undo();
  expect(coinFace(t)?.picture).toBe('hare');
  expect(isWhole(copy(t), SMALL)).toBeTrue();
});

test('the mint is paid for good as soon as it works: Undo gives no coins back, and takes the step before it', () => {
  const t = large();
  while (!coinOf(t)) run(t, 1);
  const place = () => {
    for (let tile = 0; tile < t.map.size ** 2; tile++) {
      const [x, y] = xyOf(t, tile);
      if (!placeProblem(t, 'mint', x, y)) return t.place('mint', x, y)!;
    }
    throw new Error('no place');
  };
  // Before the first blow everything can be taken back.
  t.pause(t.state.blds[0].id, false);
  strikeCoin(t, 'hare');
  let before = t.state.money;
  place();
  expect(t.state.money).toBe(before - BUILDINGS.mint.cost);
  t.undo();
  expect(t.state.money).toBe(before);
  const mint = place();
  mint.site = 0;
  t.rebuild();
  for (let i = 0; i < 50; i++) {
    mint.staffed = true;
    run(t, 1);
  }
  expect(coinOf(t)!.worked).toBeGreaterThan(0);
  before = t.state.money;
  for (let i = 0; i < 5; i++) t.undo();
  expect(t.bld(mint.id)).toBeDefined();
  expect(t.state.money).toBeLessThan(before + BUILDINGS.mint.cost);
  while (coinOf(t)!.state !== 'struck') {
    mint.staffed = true;
    run(t, 1);
  }
  for (let i = 0; i < 5; i++) t.undo();
  expect(t.state.blds.filter((b) => b.kind === 'mint')).toHaveLength(1);
});

test('the question never counts below zero: after an Undo of the halves, months later, the shortage is over', () => {
  const t = large();
  while (!coinOf(t)) run(t, 1);
  halveCoins(t);
  t.state.tick += (COIN.short + 2) * MONTH;
  t.undo();
  const question = coinQuestion(t);
  expect(question?.left ?? 0).toBe(0);
  expect([question?.isShort ?? false, question?.canHalve ?? false]).toEqual([false, false]);
});

test('no answer puts coins in the chest that were not there: the coin of the town only costs', () => {
  const [halved, struck] = [asked(), asked()];
  halveCoins(halved);
  strikeCoin(struck, 'ox');
  build(struck);
  for (const t of [halved, struck]) run(t, 14 * MONTH);
  expect(struck.state.money).toBeLessThan(halved.state.money);
});

test('random mayors answer, think again, build, pull down, pause and undo, and the town stays whole', () => {
  const states = new Set<string>();
  for (const seed of [5, 77, 1234, 9001]) {
    let now = seed;
    const roll = (n: number) => {
      now = (now * 48271) % 2147483647;
      return now % n;
    };
    const t = asked();
    let isOut = false;
    // One of them waits for a year before he does anything.
    if (seed === 77) run(t, 13 * MONTH);
    states.add(coinOf(t)!.state);
    for (let step = 0; step < 50; step++) {
      const what = roll(9);
      const mint = t.state.blds.find((b) => b.kind === 'mint');
      const pictures = coinPictures(t);
      if (what === 0 || step < 2) halveCoins(t);
      if (what === 1 || what === 2) strikeCoin(t, pictures[roll(pictures.length)]);
      if (what === 3 && !mint) for (let i = 0; i < 300 && !t.place('mint', roll(40), roll(28)); i++);
      if (what === 4) t.undo();
      if (what === 5 && mint && roll(3) === 0) t.remove(mint.y * SMALL.size + mint.x);
      if (what === 6 && mint) t.pause(mint.id, !mint.paused);
      if (what === 7) crowd(t, roll(2) * 100);
      for (let ticks = 40 + roll(400); ticks > 0; ticks -= 20) {
        // There is always a crew, or no coin would ever come out.
        for (const b of t.state.blds)
          if (b.kind === 'mint') Object.assign(b, { site: 0, staffed: wantsMint(t) && !b.paused });
        run(t, 20);
      }
      const state = copy(t);
      if (!isWhole(state, SMALL))
        throw new Error(`${seed} ${step} ${what} ${JSON.stringify(state.freePlay!.coin)}`);
      // Nothing calls back a coin that is out.
      if (isOut) expect(coinFace(t)).toBeDefined();
      isOut = !!coinFace(t);
      states.add(coinOf(t)!.state);
      if (step % 10) continue;
      const loaded = new Town(SMALL, state);
      for (const one of [loaded, t]) run(one, 100);
      expect(JSON.stringify(loaded.state) === JSON.stringify(t.state)).toBeTrue();
    }
  }
  expect([...states].sort()).toEqual(['halved', 'passed', 'short', 'struck', 'wanted'].sort());
}, 30000);

test('a save with a wrong coin stays closed', () => {
  const t = asked();
  const wrong = (coin: unknown) => {
    const state = copy(t);
    Object.assign(state.freePlay!, { coin });
    return isWhole(state, SMALL);
  };
  const since = t.month();
  expect(wrong({ state: 'short', since })).toBeTrue();
  expect(wrong({ state: 'gold', since })).toBeFalse();
  expect(wrong({ state: 'short', since: since + 1 })).toBeFalse();
  expect(wrong({ state: 'wanted', since })).toBeFalse();
  expect(wrong({ state: 'wanted', since, picture: '<b>' })).toBeFalse();
  expect(wrong({ state: 'struck', since, picture: 'hare' })).toBeFalse();
  expect(wrong({ state: 'struck', since, picture: 'hare', names: ['petronius', 'avillius'] })).toBeTrue();
  expect(
    wrong({ state: 'struck', since, picture: 'avillius', names: ['petronius', 'avillius'] }),
  ).toBeFalse();
  expect(wrong(null)).toBeFalse();
});

test('each picture has its words, and they fit', () => {
  const count = (words: string) => words.split(/\s+/).length;
  for (const [picture, says] of Object.entries(COIN_REASONS) as [CoinPicture, string][]) {
    expect(count(says), says).toBeLessThanOrEqual(16);
    expect(count(COIN_WORDS.struck(picture, ['Petronius', 'Avillius'])), picture).toBeLessThanOrEqual(25);
    for (const line of VOICES.coinNew)
      expect(count(line.replace('{coin}', COIN_NAMES[picture].the)), line).toBeLessThanOrEqual(14);
  }
  const { says, laterSays } = COIN_WORDS.question;
  for (const line of [COIN_WORDS.short, COIN_WORDS.passed, COIN_WORDS.halved, says, laterSays])
    expect(count(line), line).toBeLessThanOrEqual(25);
});

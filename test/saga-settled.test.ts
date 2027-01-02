// Review 55: Codex about episodes 4 and 5. The numbers are his. What is settled stays settled, and nothing disappears on the way home.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { SAGAS } from '../src/data/sagas';
import { asideRows, setAside, takeBack, whyNotBack } from '../src/sim/aside';
import { stockOf } from '../src/sim/goods';
import { tilesIn, xyOf } from '../src/sim/ground';
import { missingNeeds, waitsForFood } from '../src/sim/homes';
import { isLightPlace } from '../src/sim/lighthouse';
import {
  beginSaga,
  buildEpisode,
  comeHome,
  goOn,
  isInOtherTown,
  lookAtGate,
  nextEpisode,
  sagaGuide,
  sagaOf,
} from '../src/sim/saga';
import { loadTown } from '../src/sim/save';
import { bookOf, letterNow, scarText, scenarioGoals } from '../src/sim/scenario';
import { Town } from '../src/sim/town';
import { at, episode, five } from './players/fifth';

const JULY = 28;
const NOVEMBER = 32;
const DECEMBER = 33;
const fate = (t: Town) =>
  [...sagaOf(t)!.answers, ...bookOf(t)!.answers].filter((one) => one.startsWith('himilco/'));
const woodAboard = (t: Town, loads: number) => {
  bookOf(t)!.aside = loads ? { wood: loads * LOAD } : {};
};

test('his fate is settled on 1 November, also when all the rest is done, and the count stays in December', () => {
  const t = five(3);
  bookOf(t)!.goals.friends = 'done';
  at(t, JULY);
  expect(bookOf(t)!.turned).toBeTruthy();
  at(t, NOVEMBER);
  expect(fate(t)).toEqual(['himilco/missing']);
  expect(bookOf(t)!.state).toBe('open');
  // A light that burns a month later changes nothing for him.
  Object.assign(t.listOf('lighthouse', ['lighthouse'])[0].work!, { done: 4, inUse: true, answer: 'boats' });
  at(t, DECEMBER);
  expect(bookOf(t)!.state).toBe('won');
  expect(fate(t)).toEqual(['himilco/missing']);
});
test('after 1 November nobody can change it: the wood stays away, and the guide asks for none', () => {
  for (const [loads, end] of [
    [4, 'himilco/came'],
    [0, 'himilco/missing'],
  ] as const) {
    const t = five(3);
    at(t, JULY);
    woodAboard(t, loads);
    at(t, NOVEMBER);
    const before = bookOf(t)!.goals.fire;
    expect([before, ...fate(t)]).toEqual([loads ? 'done' : 'lost', end]);
    expect(asideRows(t)).toEqual([]);
    expect(whyNotBack(t, 'wood')).not.toBe('');
    takeBack(t, 'wood');
    setAside(t, 'wood');
    woodAboard(t, loads ? 0 : 9);
    at(t, NOVEMBER);
    expect(bookOf(t)!.goals.fire).toBe(before);
    expect(fate(t)).toEqual([end]);
    expect(sagaGuide(t)?.task ?? '').not.toMatch(/wood aside/);
  }
});
test('the captain writes in July, whatever letter came in June', () => {
  const t = five(1);
  at(t, 1);
  bookOf(t)!.told.boy = JULY - 1;
  at(t, JULY);
  expect(bookOf(t)!.told.late).toBe(JULY);
});
test('only the first month brings an offer of stone, and only one of the two', () => {
  const t = five(0);
  at(t, 0);
  expect(Object.keys(bookOf(t)!.told)).toContain('short');
  Object.assign(t.listOf('lighthouse', ['lighthouse'])[0].work!, {
    done: 1,
    running: false,
    ticksLeft: 0,
    got: {},
  });
  at(t, JULY - 1);
  expect(Object.keys(bookOf(t)!.told)).not.toContain('crooked');
});
test('a light that was taken down in autumn does not burn in December', () => {
  const t = five(4);
  bookOf(t)!.goals.friends = 'done';
  at(t, JULY);
  woodAboard(t, 4);
  at(t, NOVEMBER);
  expect(scenarioGoals(t).find(({ id }) => id === 'light')!.state).toBe('done');
  t.state.blds = t.state.blds.filter(({ kind }) => kind !== 'lighthouse');
  t.rebuild();
  at(t, DECEMBER);
  expect(bookOf(t)).toMatchObject({ state: 'open', missed: true });
});
test('the man of Saturius comes each November, also in the third year', () => {
  const t = five(1);
  bookOf(t)!.answers.push('name/his');
  bookOf(t)!.told.name = 8;
  const paid: number[] = [];
  for (const month of [20, 32, 44]) {
    bookOf(t)!.ends = 60;
    at(t, month - 1);
    const before = { ...bookOf(t)!.told };
    at(t, month);
    if (JSON.stringify(before) !== JSON.stringify(bookOf(t)!.told)) paid.push(month);
  }
  expect(paid).toEqual([20, 32, 44]);
});

// ---------- the doors ----------
function afterThree(answers: string[]): Town {
  const t = beginSaga('the-rivers');
  while (t.state.freePlay!.card >= 0) t.nextCard();
  const saga = sagaOf(t)!;
  saga.done = SAGAS[0].episodes
    .slice(0, 2)
    .map(({ id }) => ({ episode: id, state: 'won' as const, month: 0 }));
  Object.assign(saga.book, {
    id: 'the-rivers/3',
    goals: {},
    told: {},
    answers,
    state: answers.length ? 'won' : 'lost',
    letter: null,
    result: { months: 0 },
  });
  return t;
}
test('the road that the game chose is remembered as if Marcus had chosen it', () => {
  const home = afterThree([]);
  const away = goOn(home, { withScar: true })!;
  expect(sagaOf(away)!.book.id).toBe('the-rivers/4-hill');
  expect(sagaOf(away)!.answers).toContain('where/hill');
  Object.assign(bookOf(away)!, { state: 'won', letter: null, result: { months: 0 } });
  const t = comeHome(home, away)!;
  while (t.state.freePlay!.card >= 0) t.nextCard();
  at(t, 0, false);
  expect(['crooked', 'short']).toContain(letterNow(t)!.id);
});
test('without a place for the mole the door of episode 4 stays shut and says why, and no load disappears', () => {
  const home = afterThree(['where/hill']);
  const free = goOn(new Town(home.map, structuredClone(home.state)))!;
  Object.assign(bookOf(free)!, {
    state: 'won',
    letter: null,
    sentHome: { stone: 5 * LOAD },
    result: { months: 0 },
  });
  // Something stands on all the open water.
  const t = new Town(home.map, structuredClone(home.state));
  const sea = Array.from(t.map.terrain, (_, tile) => tile).flatMap((tile) =>
    isLightPlace(t, ...xyOf(t, tile)) ? [tile] : [],
  );
  expect(sea.length).toBeGreaterThan(0);
  const taken = new Set<number>();
  for (const tile of sea)
    for (const one of tilesIn(t, ...xyOf(t, tile), 4)) {
      if (taken.has(one)) continue;
      taken.add(one);
      const [x, y] = xyOf(t, one);
      t.state.blds.push({ ...structuredClone(t.state.blds[0]), id: t.state.next++, kind: 'shrine', x, y });
    }
  t.rebuild();
  const gate = lookAtGate(t, nextEpisode(t)!);
  expect([gate.isOpen, gate.says[0]]).toEqual([false, expect.stringContaining('mole')]);
  expect(goOn(t)).toBeUndefined();
  expect(lookAtGate(home, nextEpisode(home)!).isOpen).toBe(true);
  // A save from before that rule: then the stone lies at home.
  sagaOf(t)!.parted = sagaOf(free)!.parted;
  const before = stockOf(t, 'stone');
  const back = comeHome(t, free);
  if (back) {
    const atGate = back.state.freePlay!.atGate?.stone ?? 0;
    expect(stockOf(back, 'stone') + atGate - before).toBeGreaterThanOrEqual(4 * LOAD);
  }
});
test('who lost by people alone hears that all of it came', () => {
  for (const [file, good, of] of [
    ['4-hill', 'stone', 5],
    ['4-valley', 'wood', 7],
  ] as const) {
    const t = buildEpisode(episode(file)).town;
    for (const [loads, words] of [
      [of, /^All of the/],
      [1, /^Not all of the/],
    ] as const) {
      bookOf(t)!.sentHome = { [good]: loads * LOAD };
      expect(scarText(t)).toMatch(words);
    }
  }
});
test('the bench is in the story only if it stands there', () => {
  const home = afterThree(['where/hill']);
  for (let tile = 0; tile < home.map.terrain.length; tile++)
    if (!home.buildingAt[tile]) home.state.roads[tile] = 1;
  home.rebuild();
  const away = goOn(new Town(home.map, structuredClone(home.state)));
  expect(away === undefined || isInOtherTown(away)).toBe(true);
  const says = (t: Town) => t.state.freePlay!.queue.map(({ text }) => text).join(' ');
  const clear = afterThree(['where/hill']);
  const other = goOn(clear)!;
  Object.assign(bookOf(other)!, { state: 'won', letter: null, result: { months: 0 } });
  const t = comeHome(clear, other)!;
  const hasBench = (t.state.freePlay!.pieces ?? []).some(({ kind }) => kind === 'bench');
  expect(says(t).includes('bench')).toBe(hasBench);
});

// ---------- people ----------
test('a home waits for food only if food is all that it waits for', async () => {
  const t = loadTown((await Bun.file('test/fixtures/valley-by-hand.json').json()).end).town!;
  const low = t.state.blds.filter((b) => b.kind === 'plot' && waitsForFood(t, b));
  expect(low.length).toBe(7);
  const [home] = low;
  home.q = 0;
  // It becomes better first, and that is another month.
  expect(missingNeeds(t, home, 1)).toEqual([]);
  expect(waitsForFood(t, home)).toBe(false);
  home.q = 1;
  home.at = {};
  expect(waitsForFood(t, home)).toBe(false);
});
test('Saturius grows older with the years', () => {
  const t = five(1);
  at(t, 0);
  const { saturius } = episode('5').people;
  expect(saturius.born).toBeDefined();
  expect(JSON.stringify(episode('5').moments)).not.toContain('sixty-one');
});

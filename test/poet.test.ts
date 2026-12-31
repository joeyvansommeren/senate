import { expect, test } from 'bun:test';
import { episodeAfter } from '../src/data/episodes';
import { CUPS, FIRST_AUGUST, POET, ROOM } from '../src/data/episodes/five';
import { RETURN, RIVER_GATES } from '../src/data/episodes/four';
import { LOAD } from '../src/data/goods';
import { SCENARIOS, scenarioOf } from '../src/data/scenarios';
import { readScenario } from '../src/data/scenarios/read';
import file from '../src/data/scenarios/the-poet.yaml';
import { STORY_EVERY } from '../src/data/story';
import { MONTH } from '../src/data/year';
import { markCartWay } from '../src/sim/errands';
import { tileAt } from '../src/sim/ground';
import { poetRoad, poetRoom } from '../src/sim/poet';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, FILLED, letterNow, scenarioGoals, scenarioReport } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { setShow } from '../src/sim/shows';
import { guide } from '../src/sim/story';
import { theatreOf } from '../src/sim/theatre';
import type { Town } from '../src/sim/town';
import { firstDay } from '../src/ui/scenarioStart';
import { TownLaw } from './law';
import { measurePace } from './players/localPace';
import { localReader } from './players/localReader';
import { POET_PLANS } from './players/poet';
import { PLANS, playScenario, type ScenarioPlan } from './players/scenario';
import { POET_COUNT } from './poetLaw';
import { LOCAL_COUNT } from './scenarioLaw';

const def = scenarioOf(POET);
const [straight, lower] = POET_PLANS;
const gateDay = FIRST_AUGUST * MONTH;
const guest = (t: Town) => bookOf(t)!.poet!;
const goal = (t: Town, id: string) => scenarioGoals(t).find((g) => g.id === id)!.now;
function begin(plan?: ScenarioPlan) {
  const { town: t, problems } = buildScenario(def);
  expect(problems).toEqual([]);
  prepare(t, plan);
  return t;
}
function prepare(t: Town, plan?: ScenarioPlan) {
  while (t.state.freePlay!.card >= 0) t.nextCard();
  for (const order of plan?.orders ?? []) expect(t.setTrade(...order)).toBe('');
  plan?.act?.(t);
}
function advance(t: Town, tick: number, plan = straight) {
  while (t.state.tick < tick) {
    const page = letterNow(t);
    if (page) expect(t.answerLetter(plan.answers[page.id] ?? page.choices.at(-1)?.id)).toBe(true);
    t.step();
    t.news.length = 0;
  }
}
function reopen(t: Town) {
  const text = saveTown(t);
  const next = loadTown(text);
  if (!next.town) throw new Error(next.problem);
  expect(saveTown(next.town) === text).toBe(true);
  return next.town;
}

test('the fifth plate closes the story and only this book can count the poet', () => {
  expect(episodeAfter(4)?.id).toBe(POET);
  expect(episodeAfter(5)).toBeUndefined();
  expect(SCENARIOS).not.toContain(def);
  expect(readScenario(file).problems).toEqual([]);
  expect(readScenario({ ...file, id: 'other' }).problems.join()).toContain('Only the poet');
  for (const [, word] of JSON.stringify(def).matchAll(/\{(\w+)\}/g)) expect(FILLED).toContain(word);
  expect(def.moments.filter((m) => m.choices.length)).toHaveLength(3);
  const t = begin();
  expect(guide(t)).toMatchObject({ tool: 'kiln', place: tileAt(t, ROOM.x, ROOM.y) });
  expect(theatreOf(t)?.work?.done).toBe(3);
  expect(guest(t)).toEqual({ sold: 0 });
});

for (const [plan, steps] of [
  [straight, 30],
  [lower, 40],
] as const) {
  test(`${plan.name}: the count and his words survive a save on the walk and at the middle letter`, () => {
    const t = begin(plan);
    const law = new TownLaw(t, [POET_COUNT, LOCAL_COUNT]);
    advance(t, gateDay + 15 * STORY_EVERY + 7, plan);
    expect(guest(t).walk?.way).toHaveLength(steps + 1);
    expect(guest(t).arrived).toBeUndefined();
    expect(goal(t, 'guest')).toBe(0);
    let next = reopen(t);
    law.goesOn(next);
    for (const month of [7, 11, 25]) {
      for (const town of [t, next]) advance(town, month * MONTH, plan);
      expect(saveTown(next) === saveTown(t)).toBe(true);
      expect(law.check(true)).toEqual([]);
      expect(guest(next).arrived).toBe(gateDay + steps * STORY_EVERY);
      if (month === 7) {
        const letter = letterNow(next)!.says;
        expect(letter).toContain(`${steps} steps`);
        expect(letter).toContain(`For ${plan === straight ? 14 : 13} of them the carts kept time.`);
        expect(letter.split(/\s+/).length).toBeLessThanOrEqual(55);
      }
      if (month === 11) {
        expect(letterNow(next)?.says).toContain('The handle fits my thumb');
        next = reopen(next);
        law.goesOn(next);
      }
    }
    expect(scenarioReport(next)?.isWon).toBe(true);
    expect(scenarioReport(next)?.you).toContain(plan === straight ? 'turned the plate over' : 'your name');
    expect(guest(next).sold).toBeGreaterThanOrEqual(14 * LOAD);
    const lamps = bookOf(next)!.goals;
    expect(lamps.back === 'done').toBe(plan === straight);
    expect(lamps.yardFund === 'done').toBe(plan === lower);
    expect(scenarioReport(reopen(next))).toEqual(scenarioReport(t));
  });
}

test('a shortcut brings back the old kiln even after a good visit', () => {
  const t = begin(lower);
  const hole = tileAt(t, 17, 24);
  advance(t, 6 * MONTH, lower);
  expect(goal(t, 'guest')).toBe(1);
  expect(t.pave([hole])).toBe(true);
  expect(poetRoad(t).problem).toBe('smoke');
  expect(goal(t, 'guest')).toBe(0);
  expect(t.remove(hole)).toBe(true);
  expect(goal(t, 'guest')).toBe(1);
  expect(t.remove(tileAt(t, ROOM.x, ROOM.y))).toBe(true);
  expect(guide(t)?.tool).toBe('plot');
  expect(goal(t, 'guest')).toBe(0);
});

test('opening the shop after he passes cannot change what he saw, even across a save', () => {
  const town = begin(straight);
  advance(town, gateDay + 13 * STORY_EVERY);
  const shop = town.state.blds.find((b) => b.kind === 'food' && b.x === 14)!;
  town.pause(shop.id, true);
  expect(guest(town).walk?.empty).toBe(false);
  advance(town, gateDay + 14 * STORY_EVERY);
  expect(guest(town).walk?.empty).toBe(true);
  town.pause(shop.id, false);
  const t = reopen(town);
  expect(poetRoad(t).problem).toBeUndefined();
  advance(t, gateDay + 30 * STORY_EVERY);
  expect(guest(t).arrived).toBeUndefined();
  expect(goal(t, 'guest')).toBe(0);
  advance(t, 7 * MONTH);
  expect(guest(t).arrived).toBe(6 * MONTH + 30 * STORY_EVERY);
  expect(goal(t, 'guest')).toBe(1);
});

test('the gate is the starting place, not one of the steps with cart tracks', () => {
  const t = begin(lower);
  const { way, carts } = poetRoad(t);
  expect(way![0]).toBe(t.map.gate);
  expect(t.busy[t.map.gate]).toBe(1);
  expect(carts).toBe(way!.slice(1).filter((tile) => t.busy[tile]).length);
  advance(t, gateDay, lower);
  expect(guest(t).walk?.carts).toBe(0);
});

test('Undo before time passes keeps his walk, but even a brief cut sends him back', () => {
  const t = begin(lower);
  advance(t, gateDay + 20 * STORY_EVERY, lower);
  const tile = tileAt(t, 17, 29);
  expect(t.remove(tile)).toBe(true);
  expect(t.undo()).toBe(true);
  t.step();
  expect(guest(t).walk?.began).toBe(gateDay);
  expect(t.remove(tile)).toBe(true);
  t.step();
  expect(guest(t).walk).toBeUndefined();
  expect(t.undo()).toBe(true);
  const next = reopen(t);
  advance(next, 6 * MONTH, lower);
  expect(guest(next).arrived).toBeUndefined();
  expect(guest(next).walk?.began).toBe(6 * MONTH);
});

test('a shorter street during the walk cancels it even if the old street is intact', () => {
  const t = begin(lower);
  advance(t, gateDay + 20 * STORY_EVERY, lower);
  expect(t.pave([tileAt(t, 17, 24)])).toBe(true);
  expect(poetRoad(t).way).toHaveLength(31);
  t.step();
  expect(guest(t).walk).toBeUndefined();
  advance(t, 7 * MONTH, lower);
  expect(guest(t).arrived).toBeUndefined();
  expect(guest(t).walk?.way).toHaveLength(31);
});

test('equal detours agree after a save, and cutting the chosen one still stops the walk', () => {
  for (const rows of [
    [30, 28],
    [28, 30],
  ]) {
    const t = begin(lower);
    for (const y of rows) expect(t.pave([16, 17, 18].map((x) => tileAt(t, x, y)))).toBe(true);
    expect(t.remove(tileAt(t, 17, 29))).toBe(true);
    const north = tileAt(t, 17, 28);
    const south = tileAt(t, 17, 30);
    const preview = poetRoad(t).way!;
    expect(preview).toHaveLength(43);
    expect(preview).toContain(north);
    expect(preview).not.toContain(south);
    advance(t, gateDay + 5 * STORY_EVERY, lower);
    const copy = reopen(t);
    expect(guest(copy).walk?.way).toEqual(preview);
    expect(poetRoad(copy).way).toEqual(preview);
    expect(copy.remove(north)).toBe(true);
    expect(poetRoad(copy).way).toHaveLength(preview.length);
    expect(poetRoad(copy).way).toContain(south);
    copy.step();
    expect(guest(copy).walk).toBeUndefined();
  }
});

test('a missing street stops the walk and only a fresh walk can finish', () => {
  const t = begin(lower);
  advance(t, gateDay + 20 * STORY_EVERY, lower);
  const tile = tileAt(t, 17, 29);
  expect(t.remove(tile)).toBe(true);
  advance(t, t.state.tick + STORY_EVERY, lower);
  expect(guest(t).walk).toBeUndefined();
  expect(t.pave([tile])).toBe(true);
  advance(t, 6 * MONTH, lower);
  expect(guest(t).walk?.began).toBe(6 * MONTH);
  expect(guest(t).arrived).toBeUndefined();
  advance(t, 7 * MONTH, lower);
  expect(goal(t, 'guest')).toBe(1);
});

test('only doors on this walk matter and only the last six steps need quiet', () => {
  const t = begin(lower);
  const shop = t.state.blds.find((b) => b.kind === 'food' && b.x === 14)!;
  shop.stock = {};
  expect(poetRoad(t).problem).toBeUndefined();
  const tap = t.state.blds.find((b) => b.kind === 'fountain')!;
  tap.paused = true;
  expect(poetRoad(t).problem).toBe('water');
  tap.paused = false;
  const way = poetRoad(t).way!;
  markCartWay(t, [way.at(-7)!]);
  expect(poetRoad(t).problem).toBeUndefined();
  markCartWay(t, [way.at(-6)!]);
  expect(poetRoad(t).problem).toBe('loud');
  const other = begin(straight);
  advance(other, 2 * MONTH);
  const food = other.state.blds.find((b) => b.kind === 'food' && b.x === 14)!;
  food.stock = {};
  expect(poetRoad(other).problem).toBe('empty');
  food.stock.grain = 1;
  expect(poetRoad(other).problem).toBeUndefined();
  food.staffed = false;
  expect(poetRoad(other).problem).toBe('empty');
  food.staffed = true;
  food.paused = true;
  expect(poetRoad(other).problem).toBe('empty');
});

test('a real reading before arrival and strangers in the seats do not count', () => {
  const t = begin(straight);
  expect(setShow(t, 6, 'reading')).toBe('');
  advance(t, 4 * MONTH);
  expect(theatreOf(t)?.theatre?.last?.show).toBe('reading');
  expect(goal(t, 'listeners')).toBe(0);
  advance(t, 10 * MONTH);
  const house = theatreOf(t)!;
  const show = house.theatre!.last!;
  expect(show.show).toBe('reading');
  expect(show.strangers).toBeGreaterThan(0);
  expect(guest(t).reading?.listeners).toBe(show.locals);
  const cut = tileAt(t, 12, 16);
  expect(t.remove(cut)).toBe(true);
  expect(goal(t, 'listeners')).toBe(16); // The south door still faces a street.
  expect(t.remove(tileAt(t, 22, 18))).toBe(true);
  expect(goal(t, 'listeners')).toBe(0);
  expect(guide(t)?.id).toBe('poet-theatre-road');
  expect(t.pave([cut])).toBe(true);
  expect(goal(t, 'listeners')).toBe(16);
  expect(t.remove(tileAt(t, house.x, house.y))).toBe(true);
  expect(goal(t, 'listeners')).toBe(0);
  expect(guide(t)?.tool).toBe('theatre');
});

test('the guide wins with no earlier town and an idle town misses its first count', () => {
  const run = measurePace(POET, localReader(POET), 15);
  expect(run.report?.isWon).toBe(true);
  expect(run.gap).toBeLessThanOrEqual(5);
  expect(run.letters).toEqual([3, 7, 11, 15, 19, 23]);
  expect(bookOf(run.town)!.hungryMonths).toBe(0);
  const idle = measurePace(POET, PLANS[POET].find((p) => p.isIdle)!, 0);
  expect(idle.report?.isWon).toBe(false);
  expect(bookOf(idle.town)!.ends).toBe(37);
  expect(guest(idle.town).sold).toBe(0);
  expect(guest(idle.town).arrived).toBeUndefined();
  expect(poetRoom(idle.town)).toBeDefined();
});

test('a broken walk or an old visit costs no town', () => {
  const t = begin(straight);
  advance(t, gateDay + 400);
  const p = guest(t);
  p.walk!.way[3] = p.walk!.way[7];
  p.arrived = gateDay;
  p.reading = { theatre: 0, listeners: 99 };
  p.sold = -20;
  const repaired = loadTown(saveTown(t)).town!;
  expect(guest(repaired)).toEqual({ sold: 0 });
  advance(repaired, 7 * MONTH);
  expect(goal(repaired, 'guest')).toBe(1);
  const old = buildScenario(scenarioOf(RETURN)).town;
  const before = saveTown(old);
  bookOf(old)!.poet = p;
  expect(saveTown(loadTown(saveTown(old)).town!) === before).toBe(true);
});

for (const [i, gate] of RIVER_GATES.entries()) {
  test(`one cup remembers ${gate} and ${CUPS[i]} through two saved journeys`, () => {
    const play = (id: string, name: string, previous?: Town) => {
      const plan = PLANS[id].find((p) => p.name === name)!;
      const { town, report } = playScenario(scenarioOf(id), plan, 0, previous);
      expect(report?.isWon).toBe(true);
      return reopen(town);
    };
    const river = play('the-mark', ['potter', 'fisher', 'shepherd'][i]);
    const street = play(RETURN, ['corners', 'neighbours', 'channel'][i], river);
    const t = firstDay(def, {
      readSave: (name) => (name === 'scenario-the-second-handle' ? street : null),
      isSameGame: () => false,
    });
    expect(guest(t)).toEqual({ gate, cups: CUPS[i], sold: 0 });
    expect(bookOf(t)!.river).toBeUndefined();
    const plan = i === 1 ? lower : straight;
    prepare(t, plan);
    advance(t, 11 * MONTH, plan);
    const line = letterNow(reopen(t))!.says;
    expect(line).toContain(['own yard', 'both your names', 'your yard by the river'][i]);
    expect(line).toContain(['string', 'Gaius', 'my own'][i]);
    expect(t.answerLetter()).toBe(true);
    advance(t, def.months * MONTH, plan);
    expect(scenarioReport(t)?.isWon).toBe(true);
    expect(bookOf(t)!.told.cup).toBe(11);
    bookOf(street)!.state = 'open';
    expect(guest(buildScenario(def, street).town)).toEqual({ sold: 0 });
  }, 20000);
}

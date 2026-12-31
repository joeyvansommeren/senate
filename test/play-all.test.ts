import { beforeAll, expect, test } from 'bun:test';
import { runInNewContext } from 'node:vm';
import { EPISODE_LIST } from '../src/data/episodes';
import { CUPS, POET } from '../src/data/episodes/five';
import { RETURN, RIVER_GATES } from '../src/data/episodes/four';
import { LEVELS } from '../src/data/levels';
import { ARRETIUM, FREE_MAPS, VALLEY } from '../src/data/maps';
import { TOWN_SHARE } from '../src/data/patron';
import { hasLocalGoals, SCENARIOS, scenarioOf } from '../src/data/scenarios';
import { WORK_YEAR } from '../src/data/trust';
import { GROVE, PRESSES } from '../src/data/vines';
import { MONTH, TICK_MS } from '../src/data/year';
import { gardenJobs, workingGardeners } from '../src/sim/beautyCare';
import { fieldsOf, layFarm } from '../src/sim/fields';
import { plantsOf } from '../src/sim/groveLand';
import { answerWalk } from '../src/sim/patron';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { guide } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { hirePotters } from '../src/sim/trust';
import { ask } from '../src/ui/ask';
import { firstDay } from '../src/ui/scenarioStart';
import { forPlayer, patronChoice, pilot, result } from '../tools/play-pilot';
import { difference, type Plays, parts, QUIET_LIMIT, walk, watchGuide } from '../tools/play-routes';
import type { PagePlayer } from '../tools/play-screen';
import { potter } from './beauty-town';
import { firstStreets } from './players/free';
import { elbow } from './towns';
import { streetTown } from './two-streets-town';

test('each part has its own name, and a fresh visitor can reach it', () => {
  const all = parts();
  expect(new Set(all.map(({ name }) => name.toLowerCase())).size).toBe(all.length);
  const roads = all.flatMap((part) => (part.kind === 'episode' ? [part.road] : []));
  expect(roads.map((road) => road.at(-1))).toEqual(
    EPISODE_LIST.flatMap((episode) =>
      episode.id === RETURN || episode.id === POET ? RIVER_GATES.map(() => episode) : [episode],
    ),
  );
  for (const road of roads) {
    expect(road[0].number).toBe(1);
    for (let i = 1; i < road.length; i++) expect(road[i].after).toBe(road[i - 1].number);
  }
  expect(all.flatMap((p) => (p.kind === 'scenario' ? [p.id] : []))).toEqual(
    SCENARIOS.flatMap((s) =>
      Array(
        s.id === 'the-weight-of-a-knot' ? 5 : s.id === 'the-doorstones' ? 3 : hasLocalGoals(s) ? 2 : 1,
      ).fill(s.id),
    ),
  );
  const free = all.flatMap((p) => (p.kind === 'free' ? [p] : []));
  expect(free.map((p) => [p.map, p.level, p.months])).toEqual(
    FREE_MAPS.flatMap(({ key }) => Object.keys(LEVELS).map((level) => [key, level, 72])),
  );
  expect(new Set(free.map((p) => p.start)).size).toBe(free.length);
  for (const kind of ['first', 'lost', 'long']) expect(all.filter((p) => p.kind === kind)).toHaveLength(1);
  expect(all).toContainEqual(expect.objectContaining({ kind: 'long', months: 300 }));
});

test('the first minute follows the actual guide, with Undo and a save halfway', () => {
  let t = new Town(ARRETIUM);
  while (t.state.story!.card >= 0) t.nextCard();
  const until = (tick: number) => {
    while (t.state.tick < tick) t.step();
    return guide(t)?.tool;
  };
  const minute = 60_000 / TICK_MS;
  const road = walk.street.map(([x, y]) => y * t.map.size + x);
  const { money, roads } = structuredClone(t.state);
  expect(until(0)).toBe('street');
  expect(t.pave(road)).toBe(true);
  expect(t.undo()).toBe(true);
  expect(t.state.roads).toEqual(roads);
  expect(t.state.money).toBe(money);
  expect(t.pave(road)).toBe(true);
  expect(until(100)).toBe('plot');
  for (const tile of walk.plots) expect(t.place('plot', ...tile)).toBeTruthy();
  expect(until(200)).toBe('well');
  expect(t.place('well', ...walk.well)).toBeTruthy();
  until(minute / 2);
  const save = saveTown(t);
  t = loadTown(save).town!;
  expect(saveTown(t)).toBe(save);
  expect(guide(t)?.tool).toBe('food');
  expect(t.place('food', ...walk.food)).toBeTruthy();
  until(minute);
  expect(t.state.blds.filter((b) => b.kind === 'plot' && b.at.water !== undefined)).toHaveLength(6);
  expect(t.state.blds.find((b) => b.kind === 'food')?.beats.length).toBeGreaterThan(0);
});

test('one report on the 18th consecutive month, even across a save', () => {
  expect(QUIET_LIMIT).toBe(18);
  const watch = watchGuide();
  for (let i = 1; i < QUIET_LIMIT; i++) expect(watch.look('Wait', 0)).toBeUndefined();
  expect(watch.look('Wait', 0)).toContain('nothing new');
  expect(watch.look('Wait', 1)).toBeUndefined();
  for (let i = 1; i < QUIET_LIMIT - 1; i++) expect(watch.look('Wait', 1)).toBeUndefined();
  expect(watch.look('Sell', 1)).toBeUndefined();
  expect(watch.longest()).toBe(QUIET_LIMIT);
});

// The page loads its own copy of the player. Keep its private lists separate from the town's.
let screen: string;
beforeAll(async () => {
  const bundle = await Bun.build({
    entrypoints: ['tools/play-screen.ts'],
    target: 'browser',
    format: 'iife',
  });
  if (!bundle.success) throw new AggregateError(bundle.logs);
  screen = await bundle.outputs[0].text();
});

function pagePlayer(town: Town) {
  const window = {} as { player: PagePlayer };
  const game = { town, ask, view: { app: { stop() {}, render() {} } }, frame() {} };
  const body = { innerText: '', classList: { contains: () => false }, querySelectorAll: () => [] };
  const document = { body, querySelector: () => null, querySelectorAll: () => [] };
  runInNewContext(screen, { window, game, document, performance, structuredClone });
  return window.player;
}

for (const part of parts().filter((p) => p.plays?.['the-wedding-ladder']))
  test(`${part.name} plants both presses in the first spring with the separate page player`, () => {
    const { town } = buildScenario(scenarioOf('the-wedding-ladder'));
    while (town.state.freePlay!.card >= 0) town.nextCard();
    const player = pagePlayer(town);
    player.start(false, 0, part.plays);
    player.advance(2 * MONTH);
    for (const kind of PRESSES) {
      const press = town.state.blds.find((b) => b.kind === kind)!;
      expect(plantsOf(town, press.id), kind).toHaveLength(GROVE.most);
    }
  });

/** Use the same monthly stops as the page, including a new pilot after a reload. */
function journey(id: string, plays: Plays, previous?: Town) {
  const def = scenarioOf(id);
  let town = firstDay(def, {
    current: previous,
    atCount: !!previous,
    readSave: () => null,
    isSameGame: () => false,
  });
  while (town.state.freePlay!.card >= 0) town.nextCard();
  if (previous && id === POET) {
    const book = town.state.freePlay!.scenario!;
    expect(book.river).toBeUndefined();
    expect(book.poet).toEqual(pagePlayer(previous).promises().poet);
    expect(book.poet?.sold).toBe(0);
  }
  const start = () => {
    const player = pagePlayer(town);
    player.start(false, 0, plays);
    return player;
  };
  let player = start();
  let counted = false;
  for (let month = 1; month <= def.months && result(town) === 'open'; month++) {
    for (let turn = 0; ; turn++) {
      if (turn > 32) throw Error(`Stuck in ${id} month ${month}`);
      const { choice } = player.advance(month * MONTH);
      if (!choice) break;
      if (choice.kind === 'letter') expect(town.answerLetter(choice.answer)).toBe(true);
      else if (choice.kind === 'pay-loan') expect(town.payLoan()).toBe('');
      else if (choice.kind === 'count-now') {
        expect(guide(town)?.counts).toBe(true);
        counted = town.countNow();
        expect(counted).toBe(true);
      } else throw Error(`Unexpected ${choice.kind}`);
    }
    if (month === Math.floor(def.months / 2)) {
      const saved = saveTown(town);
      town = loadTown(saved).town!;
      player = start();
      expect(difference(JSON.parse(saved).state, JSON.parse(saveTown(town)).state)).toBeUndefined();
    }
  }
  expect(result(town), id).toBe('won');
  expect(counted).toBe(!!plays[id].count);
  return town;
}

for (const def of [scenarioOf(RETURN), scenarioOf(POET), ...SCENARIOS.filter(hasLocalGoals)])
  test(`the page player takes every answer in ${def.id} and wins after a reload`, () => {
    const answers = new Set<string>();
    const gates = new Set<string>();
    for (const { plays } of parts()) {
      if (!plays?.[def.id] || (def.id === RETURN && plays[POET])) continue;
      const river = def.id === RETURN || def.id === POET ? journey('the-mark', plays) : undefined;
      const previous = def.id === POET ? journey(RETURN, plays, river) : river;
      const town = journey(def.id, plays, previous);
      const book = town.state.freePlay!.scenario!;
      if (previous && def.id === POET) {
        const street = previous.state.freePlay!.scenario!;
        const gate = street.river!.gate;
        const cups = CUPS.find((cup) => street.answers.includes(`cups/${cup}`));
        expect(cups).toBeDefined();
        expect(book.poet).toMatchObject({ gate, cups });
        gates.add(gate);
      } else if (previous) {
        const gate = book.river!.gate;
        expect(previous.state.freePlay!.scenario!.answers).toContain(`whose/${gate}`);
        gates.add(gate);
      }
      for (const answer of book.answers) answers.add(answer);
    }
    if (def.id === RETURN || def.id === POET) expect([...gates]).toEqual([...RIVER_GATES]);
    const expected = def.moments.flatMap((m) => m.choices.map((c) => `${m.id}/${c.id}`));
    expect([...answers].sort()).toEqual(expected.sort());
  }, 60000);

test('the player finds land, then checks the price of the walk against the treasury', () => {
  const t = new Town(VALLEY, 'freePlay');
  t.pave(elbow(t, 0, 24, 26, 24));
  const home = t.place('plot', 2, 25)!;
  Object.assign(home, { live: true, q: 3, floors: 3, family: 0 });
  const shrine = t.place('shrine', 13, 25)!;
  shrine.site = 0;
  const book = t.state.freePlay!;
  book.patron = { home: home.id, family: 0 };
  t.rebuild();
  const land = patronChoice(t);
  if (land?.kind !== 'land' || !land.site) throw Error('No house for the family');
  const house = t.place('patron', ...land.site)!;
  house.site = 0;
  book.patron = { family: 0, house: house.id, suppliedUntil: 12, again: 0, walk: shrine.id };
  t.rebuild();
  t.state.money = TOWN_SHARE - 1;
  expect(patronChoice(t)).toEqual({ kind: 'walk', id: shrine.id, pay: false });
  t.state.money++;
  expect(patronChoice(t)).toEqual({ kind: 'walk', id: shrine.id, pay: true });
  expect(answerWalk(t, shrine.id, true)).toBe(true);
  expect(patronChoice(t)).toBeUndefined();
});

test('the player stops for a vote and for winter work, once each', () => {
  const t = streetTown();
  expect(pilot(t)(t.state.tick + 100).choice).toEqual({ kind: 'streets' });
  const winter = streetTown(false);
  winter.state.tick = 21 * MONTH;
  winter.state.freePlay!.trust!.last = WORK_YEAR.shortfall;
  const go = pilot(winter);
  const until = winter.state.tick + 101;
  expect(go(until).choice).toEqual({ kind: 'potters' });
  hirePotters(winter, true);
  expect(go(until).choice).toBeUndefined();
});

test('the pilot plants the garden in the same town that pays its crew', () => {
  const { t } = potter();
  const book = t.state.freePlay!;
  book.seen.push('step-decent');
  book.rank = 3;
  book.corner = { act: 'pleasant', month: 0 };
  expect(guide(t)?.tool).toBe('garden');
  expect(gardenJobs(t)).toBe(0);
  expect(pilot(t)(1).steps).toBe(1);
  expect(book.pieces).toHaveLength(9);
  expect(workingGardeners(t)).toBeGreaterThan(0);
  expect(gardenJobs(t)).toBe(workingGardeners(t));
});

test('a letter at the month boundary waits for the page and survives reopening', () => {
  const { town } = buildScenario(scenarioOf('creditor'));
  while (town.state.freePlay!.card >= 0) town.nextCard();
  const play = pilot(town, true);
  expect(play(MONTH).choice).toBeUndefined();
  expect(play(2 * MONTH).choice).toBeUndefined();
  const { choice, steps } = play(3 * MONTH);
  expect(steps).toBe(MONTH);
  if (choice?.kind !== 'letter') throw Error('The letter was skipped');
  expect(choice.letter).toBe('list');
  const save = saveTown(town);
  const copy = loadTown(save).town!;
  expect(difference(JSON.parse(save).state, JSON.parse(saveTown(copy)).state)).toBeUndefined();
  const resume = pilot(copy, true);
  expect(resume(4 * MONTH)).toMatchObject({ choice, steps: 0 });
  expect(copy.answerLetter(choice.answer)).toBe(true);
  expect(resume(4 * MONTH).steps).toBe(MONTH);
});

test('the player sees a new field, a street over it and Undo, without editing the town when it looks', () => {
  const town = new Town(VALLEY, 'freePlay', 'calm');
  firstStreets(town);
  const reader = forPlayer(town);
  const farm = layFarm(reader, 14, 25, 'wheat')!;
  const check = () => {
    const before = saveTown(town);
    guide(reader);
    const tiles = fieldsOf(reader, farm.id);
    expect(tiles).toEqual(fieldsOf(town, farm.id));
    expect(saveTown(town)).toBe(before);
    return tiles;
  };
  const tile = check()[0];
  expect(tile).toBeDefined();
  expect(town.pave([tile])).toBe(true);
  expect(check()).not.toContain(tile);
  expect(town.undo()).toBe(true);
  expect(check()).toContain(tile);
});

test('save checks ignore object order but name the first missing or changed value', () => {
  const before = { coins: 3, blds: [{ id: 1 }, { id: 2 }] };
  expect(difference(before, { blds: before.blds, coins: 3 })).toBeUndefined();
  expect(difference(before, { ...before, blds: [...before.blds].reverse() })).toContain('state.blds.0.id');
  expect(difference(before, { coins: 3 })).toContain('state.blds');
  expect(difference(before, { ...before, coins: 0 })).toContain('from 3 to 0');
  expect(difference([], {})).toBeDefined();
});

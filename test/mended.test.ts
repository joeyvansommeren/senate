// Repairs of the second code review: docs/review/48-code-panels.md and 49-code-stories.md.

import { expect, test } from 'bun:test';
import { ANNAL_LINES } from '../src/data/annals';
import { MARKET_HALL } from '../src/data/bigTown';
import { BUILDINGS } from '../src/data/buildings';
import { COUNCIL_MEMBERS, COUNCIL_WANTS } from '../src/data/council';
import { FOOD_KINDS, FREE_STEPS, LAND_KINDS } from '../src/data/freePlay';
import { YIELDS } from '../src/data/land';
import { RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { PORT } from '../src/data/posts';
import { FEATURES } from '../src/data/scenarios/form';
import { MEASURE_NAMES } from '../src/data/scenarios/read';
import {
  BUILDING_NAMES,
  MARK_NAMES,
  NEED_CAUSES,
  NEED_NAMES,
  NEED_REASONS,
  SMOKE_FROM,
  TROUBLE,
  WAITING,
  WORKPLACE,
} from '../src/data/text';
import { ANNAL_WORDS, quietNames } from '../src/data/text/annals';
import { ROUND_NAMES } from '../src/data/text/cardWords';
import { COUNCIL_NOTICES, COUNCIL_THINGS, councilAsk, thingOf } from '../src/data/text/council';
import { TABLE } from '../src/data/text/meals';
import { CUT_OFF, RANK_ACT_WORDS } from '../src/data/text/rankActs';
import { STAGE_HELP, WAIT_WORDS } from '../src/data/text/story';
import { VOICES } from '../src/data/text/voices';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { waitOf } from '../src/sim/goods';
import { isStaked } from '../src/sim/greatWorks';
import { doorsOf, gapTo, tilesIn } from '../src/sim/ground';
import { hasNeed, smokerAt } from '../src/sim/homes';
import { FOODS } from '../src/sim/meals';
import { jobsOf } from '../src/sim/staff';
import { guide } from '../src/sim/story';
import { stepKey } from '../src/sim/story/steps';
import { Town } from '../src/sim/town';
import type { CouncilAsk, CouncilWork, Kind, Walker } from '../src/sim/types';
import { mark } from '../src/ui/icons';
import { quietLines } from '../src/ui/speech';
import { standsStill } from '../src/ui/standsStill';
import { lookOf } from '../src/view/looks';
import { build, greatTown, live } from './great-town';
import { harbour, ready, SEA, SHORE } from './water-town';

test('the pedlar answers the first question in every month, for his number is below zero', () => {
  const t = new Town(VALLEY, 'freePlay');
  const lines: readonly string[] = VOICES.pedlar;
  for (let month = 1; month <= 24; month++) {
    const w: Walker = { id: -month, job: 'pedlar', bld: 0, path: [t.map.gate], i: 0, t: 0, wait: 0 };
    for (const line of quietLines(t, w)) expect(lines).toContain(line);
    expect(typeof lookOf('pedlar', -month)).toBe('string');
  }
});

test('a building that only rests is nothing that needs the player', () => {
  const { t, near } = greatTown({ homes: 20 });
  while (today(t).month !== 1) live(t, 1);
  for (const kind of ['camp', 'brickyard', 'goldWasher', 'farmhouse'] as const) {
    const b = build(t, 'store', near);
    Object.assign(b, { kind, stock: {}, staffed: true });
  }
  t.rebuild(true);
  for (const b of t.state.blds) b.staffed = true;
  const rests = t.state.blds.filter((b) => ['rest', 'enough'].includes(waitOf(t, b).why));
  expect(rests.map(({ kind }) => kind)).toEqual(expect.arrayContaining(['camp', 'brickyard']));
  for (const b of rests) expect(standsStill(t, b), b.kind).toBe('');
});

test('a port, an inn or a hall that works and has no hands or no goods stands on page Town', () => {
  const t = harbour(24);
  const port = ready(t, 'port', 30, SEA - 2);
  Object.assign(port.work!, { done: PORT.crane });
  const hall = ready(t, 'marketHall', 36, SHORE - BUILDINGS.marketHall.size);
  Object.assign(hall.work!, { done: 2 });
  t.rebuild(true);
  port.staffed = false;
  hall.staffed = false;
  expect(standsStill(t, port)).toBe(TROUBLE.workers(jobsOf(t, port)));
  expect(standsStill(t, hall)).toBe(TROUBLE.workers(jobsOf(t, hall)));
  // With hands it still has nothing to sell.
  hall.staffed = true;
  expect(standsStill(t, hall)).toBe(WAITING.anyFood);
  // The stage that runs has its own line, and who needs no hands has none.
  port.work!.running = true;
  expect(standsStill(t, port)).toBe('');
  const temple = ready(t, 'temple', 42, SHORE - BUILDINGS.temple.size);
  temple.work!.done = 2;
  expect(standsStill(t, temple)).toBe('');
});

test('who walks a round, what a year was like, and each wish of the council has its words', () => {
  for (const kind of Object.keys(BUILDINGS) as Kind[])
    if (BUILDINGS[kind].rounds) expect(ROUND_NAMES[kind], kind).toBeTruthy();
  const words = ANNAL_WORDS as Record<string, string>;
  // These three write their own sentence.
  for (const line of ANNAL_LINES)
    if (!['theatre', 'rome', 'quietNames'].includes(line)) expect(words[line], line).toBeTruthy();
  const all = (n: number) => Array.from({ length: n }, (_, stage) => stage);
  // The fourth stage of an aqueduct is a wish of its own, called "pipe".
  const stages: Partial<Record<CouncilWork, number[]>> = {
    temple: all(5),
    marketHall: all(MARKET_HALL.length),
    aqueduct: [0, 1, 2, 4],
  };
  for (const member of COUNCIL_MEMBERS)
    for (const work of COUNCIL_WANTS[member])
      for (const stage of stages[work] ?? [0])
        for (let nth = 0; nth < 4; nth++) {
          const ask = { member, work, stage, nth, place: 0 } as CouncilAsk;
          const name = `${member} ${work} ${stage}`;
          expect(COUNCIL_THINGS[thingOf(ask)], name).toBeTruthy();
          expect(councilAsk(ask), name).toMatch(/[a-z]{3}/);
          expect(COUNCIL_NOTICES.done(ask), name).not.toMatch(/“”|undefined/);
        }
});

test('one load is one load, beans are more than one, and a mark says what it means', () => {
  expect(WORKPLACE.stock('1', '1')).toBe('1 of 1 load');
  expect(WORKPLACE.stock('0.5', '12')).toBe('0.5 of 12 loads');
  expect([WORKPLACE.sum('1'), WORKPLACE.sum('0')]).toEqual(['1 load', '0 loads']);
  expect(TABLE.inStore('beans')).toStartWith('There are beans in the Granary.');
  expect(TABLE.inStore('pork')).toStartWith('There is pork in the Granary.');
  expect(TABLE.inPantry('vegetables')).toStartWith('There are vegetables');
  for (const state of ['open', 'done', 'lost'] as const)
    expect(mark(state)).toContain(`role="img" aria-label="${MARK_NAMES[state]}"`);
});

test('a home with bad air knows which building makes it', () => {
  for (const kind of ['kiln', 'brickyard', 'ironworks'] as const) {
    const { t, near } = greatTown({ homes: 6 });
    const home = t.state.blds.find((b) => b.kind === 'plot')!;
    expect(smokerAt(t, home)).toBeUndefined();
    const smoke = build(t, 'store', [home.x, home.y]);
    Object.assign(smoke, { kind, stock: {} });
    // A kiln that stands too far away is not the reason.
    Object.assign(build(t, 'store', [near[0] + 20, near[1]]), { kind: 'kiln', stock: {} });
    t.rebuild(true);
    expect(hasNeed(t, home, 'air'), kind).toBe(false);
    expect(smokerAt(t, home)?.id, kind).toBe(smoke.id);
    expect(SMOKE_FROM(kind)).toContain(BUILDING_NAMES[kind].toLowerCase());
  }
  for (const words of [NEED_CAUSES.air, NEED_REASONS.air]) expect(words).not.toContain('kiln');
});

// docs/review/49-code-stories.md, 6 and 7.
test('stakes that nobody has begun need no street', () => {
  const { t, near } = greatTown({ homes: 20 });
  const sentence = () => guide(t)?.task ?? '';
  const before = sentence();
  const tomb = build(t, 'store', near);
  Object.assign(tomb, { kind: 'roundTomb', stock: {}, work: { done: 0, got: {} } });
  // It lies beyond every street, and one could be drawn.
  for (const door of doorsOf(t, tomb)) t.state.roads[door] = 0;
  t.rebuild(true);
  expect(isStaked(tomb)).toBe(true);
  expect(sentence()).toBe(before);
  // Once somebody begins, the carts must come there.
  Object.assign(tomb.work!, { running: true, ticksLeft: 9 * MONTH });
  t.rebuild(true);
  expect(guide(t)?.id).toBe('cutOff');
});

test('the gatherers’ hut and the weir are a first choice too, and both feed a town', () => {
  const { t, near } = greatTown({ homes: 6, map: RIVER_MOUTH });
  build(t, 'well', near);
  build(t, 'food', near);
  for (const b of t.state.blds) t.pave(gapTo(t, new Set(tilesIn(t, b.x, b.y, BUILDINGS[b.kind].size))) ?? []);
  // After the first Decent home he speaks of other things. The first steps are behind us.
  for (const b of t.state.blds) if (b.kind === 'plot') b.q = 1;
  t.state.freePlay!.seen.push(
    ...FREE_STEPS.slice(
      0,
      FREE_STEPS.findIndex(({ id }) => id === 'land'),
    ).map(({ id }) => stepKey(id)),
  );
  t.rebuild(true);
  expect(guide(t)?.id).toBe('land');
  // He names the shore too, so that somebody who begins with shells knows that he has chosen.
  expect(guide(t)?.task).toMatch(/fish.*shells.*sheep.*clay.*Choose one/i);
  build(t, 'shorehut', near);
  t.rebuild(true);
  expect(guide(t)?.id).not.toBe('land');
  // Whatever brings food from the land or the water is in both lists.
  const feeds = (Object.keys(YIELDS) as Kind[]).filter((kind) => FOODS.includes(YIELDS[kind]!.good));
  expect(feeds.filter((kind) => !FOOD_KINDS.includes(kind))).toEqual([]);
  expect(FOOD_KINDS.filter((kind) => !LAND_KINDS.includes(kind))).toEqual([]);
});

test('the name of each building reads well inside a sentence', () => {
  const sentences = (kind: Kind) => [
    CUT_OFF.task(kind),
    WAIT_WORDS.hands(kind),
    RANK_ACT_WORDS.noRoom(kind),
    RANK_ACT_WORDS.closer(kind, kind),
    STAGE_HELP.site(kind),
    STAGE_HELP.hands(kind),
    STAGE_HELP.first(kind),
    SMOKE_FROM(kind),
  ];
  for (const kind of Object.keys(BUILDING_NAMES) as Kind[])
    for (const line of sentences(kind)) {
      expect(line).not.toMatch(/\b[Tt]he the\b|\b[Aa] the\b|\bceres\b|\bjupiter\b|\b[Aa] [aeo]/);
      expect(line).not.toMatch(
        /\ba (large )?baths|\ba salt pans|\ba gold washers|(pans|baths|washers) (has|is|needs)\b/,
      );
    }
  expect(WAIT_WORDS.hands('pans')).toStartWith('The salt pans have too few hands.');
  expect(CUT_OFF.task('roundTomb')).toStartWith('No street joins the round tomb');
  expect(CUT_OFF.task('temple')).toStartWith('No street joins the temple of Ceres');
});

test('the words know every food, and a name of three letters stays whole', () => {
  const lists = [NEED_NAMES.variety, NEED_CAUSES.variety, TABLE.noOther];
  // Shells and vegetables are a second food as well, so a list of three is never the whole list.
  for (const words of lists) expect(words.toLowerCase()).not.toMatch(/(pork|fish)[^.]* or (pork|fish)\b/);
  expect(quietNames('Gus')).toContain('Three children were called Gus');
  expect(quietNames('Ateius')).toContain('Three girls were called Ateia');
});

// docs/review/50-code-tools.md, the small findings.
test('the guide for writers names everything that a story can count and open', async () => {
  const text = await Bun.file('docs/guide/write-a-story.md').text();
  expect(Object.keys(MEASURE_NAMES).filter((name) => !text.includes(name))).toEqual([]);
  expect(FEATURES.filter((name) => !text.includes(`[${name}`) && !text.includes(`, ${name}]`))).toEqual([]);
});

test('the rules know no clock and no chance of their own, so the same town always gives the same result', async () => {
  // It only stops a search for a moment, so that the page can draw. What it finds stays the same.
  const allowed = ['src/sim/coast.ts'];
  const found: string[] = [];
  for (const file of new Bun.Glob('src/sim/**/*.ts').scanSync('.')) {
    const code = (await Bun.file(file).text()).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    if (/Math\.random|Date\.now|new Date\b|performance\.now|crypto\./.test(code)) found.push(file);
  }
  expect(found).toEqual(allowed);
});

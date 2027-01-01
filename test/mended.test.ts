// Repairs of the second code review: docs/review/48-code-panels.md and 49-code-stories.md.

import { expect, test } from 'bun:test';
import { ANNAL_LINES } from '../src/data/annals';
import { MARKET_HALL } from '../src/data/bigTown';
import { BUILDINGS } from '../src/data/buildings';
import { COUNCIL_MEMBERS, COUNCIL_WANTS } from '../src/data/council';
import { VALLEY } from '../src/data/maps';
import { PORT } from '../src/data/posts';
import { TROUBLE, WAITING } from '../src/data/text';
import { ANNAL_WORDS } from '../src/data/text/annals';
import { ROUND_NAMES } from '../src/data/text/cardWords';
import { COUNCIL_NOTICES, COUNCIL_THINGS, councilAsk, thingOf } from '../src/data/text/council';
import { VOICES } from '../src/data/text/voices';
import { today } from '../src/sim/calendar';
import { waitOf } from '../src/sim/goods';
import { jobsOf } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import type { CouncilAsk, CouncilWork, Kind, Walker } from '../src/sim/types';
import { standsStill } from '../src/ui/standsStill';
import { lookOf } from '../src/view/looks';
import { build, greatTown, live } from './great-town';
import { harbour, ready, SEA, SHORE } from './water-town';

test('the pedlar answers the first question in every month, for his number is below zero', async () => {
  const t = new Town(VALLEY, 'freePlay');
  const lines: readonly string[] = VOICES.pedlar;
  for (let month = 1; month <= 24; month++) {
    // Only the first question counts, and the page remembers it. So each month has a page of its own.
    const page: typeof import('../src/ui/speech') = await import(`../src/ui/speech.ts?month=${month}`);
    const w: Walker = { id: -month, job: 'pedlar', bld: 0, path: [t.map.gate], i: 0, t: 0, wait: 0 };
    expect(lines).toContain(page.walkerSays(t, w));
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

// Review 56: episodes 1 to 5 played by hand. The numbers are those of the coordinator's list.
import { expect, test } from 'bun:test';
import { LOAD } from '../src/data/goods';
import { SAGAS } from '../src/data/sagas';
import { buildingCalled } from '../src/data/text/sagas';
import { asideRows } from '../src/sim/aside';
import { gapTo, tilesOf } from '../src/sim/ground';
import { nearPlaces, wantedOf } from '../src/sim/nearPlaces';
import { beginSaga, buildEpisode, sagaGuide } from '../src/sim/saga';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, countScenarioNow, scenarioGoals, scenarioReport } from '../src/sim/scenario';
import { isTooLate, monthsToBuild } from '../src/sim/stillTime';
import type { Town } from '../src/sim/town';
import type { Bld } from '../src/sim/types';
import { at, episode, five } from './players/fifth';

const JULY = 28;
const NOVEMBER = 32;
const DECEMBER = 33;
const goalOf = (t: Town, id: string) => scenarioGoals(t).find((goal) => goal.id === id)!;
const light = (t: Town) => t.listOf('lighthouse', ['lighthouse'])[0];
const wall = (t: Town) => t.state.freePlay!.queue.map(({ text }) => text).join('\n');
const letterText = (id: string) => JSON.stringify(episode('5').moments.find((one) => one.id === id));

test('1: a light that burns brings him home without any wood, and the guide asks for none', () => {
  const t = five(4);
  bookOf(t)!.goals.friends = 'done';
  at(t, JULY);
  expect(goalOf(t, 'fire').state).toBe('done');
  expect(sagaGuide(t)?.task ?? '').not.toContain('aside');
  expect(asideRows(t)).toEqual([]);
  at(t, NOVEMBER);
  expect(bookOf(t)!.told.cameIn).toBe(NOVEMBER);
  expect(bookOf(t)!.told.missing).toBeUndefined();
});
test('1: without a light the letter, the goal and the line of October name both ways', () => {
  expect(letterText('late')).toMatch(/tower/);
  expect(letterText('late')).toMatch(/four loads of wood/);
  const t = five(3);
  at(t, JULY);
  const fire = goalOf(t, 'fire');
  expect([fire.state, fire.day]).toEqual(['open', '1 November 14 CE']);
  expect(fire.note).toMatch(/4 wood.*or.*light/i);
  at(t, NOVEMBER - 1);
  expect(wall(t)).toMatch(/fire/);
});
test('5: who saw a fire on the mole does not speak of a tower that burns', () => {
  const { cases } = episode('5').moments.find((one) => one.id === 'cameIn')!;
  expect(cases).toHaveLength(2);
  expect(cases![0].when.goalDone).toBe('light');
  expect(cases![1].say).toContain('mole');
});
test('2: the last page says nothing that did not happen', () => {
  const end = (answers: string[]) => {
    const t = five(4, ['where/hill', 'marcus/stays']);
    at(t, 1);
    bookOf(t)!.answers.push(...answers);
    Object.assign(bookOf(t)!, { state: 'won', letter: null, result: { months: 33 } });
    const { title, say, you, thanks } = scenarioReport(t)!;
    return [title, say, you, thanks.line].join(' ');
  };
  expect(end(['himilco/missing'])).not.toMatch(/comes home/i);
  for (const name of ['name/his', 'above/titus', 'above/late'])
    expect(end(['himilco/came', name]), name).not.toContain('no letters');
  expect(end(['himilco/came', 'name/ours', 'above/white'])).toContain('no letters');
});

// ---------- the guide builds ----------
test('3: the guide leads to the camp, the street, the stage and its goods, and speaks of partners while they work', () => {
  const t = five(1);
  at(t, 1);
  expect(sagaGuide(t)!.tool).toBe('camp');
  const b = light(t);
  const { x, y } = b;
  const camp = {
    ...structuredClone(t.state.blds[0]),
    id: t.state.next++,
    kind: 'camp',
    x: x + 6,
    y,
    site: 0,
  } as Bld;
  t.state.blds.push(camp);
  t.rebuild();
  expect(sagaGuide(t)).toMatchObject({ tool: 'street' });
  expect(sagaGuide(t)!.task).toContain('lighthouse');
  t.state.money = 5000;
  expect(t.pave(gapTo(t, new Set(tilesOf(t, b)))!)).toBe(true);

  t.rebuild();
  t.state.money = 5000;
  expect(sagaGuide(t)!.task).toBe('Click the lighthouse. Begin this stage: The foot.');
  Object.assign(b.work!, { running: true, ticksLeft: 5000, got: {} });
  t.revision++;
  expect(sagaGuide(t)!.task).toMatch(/^The lighthouse is being built\. (Waits for|Needs)/);
  expect(sagaGuide(t)!.task).not.toContain('The the');
});
test('8: a port that is placed and not begun gets its next step', () => {
  const two = SAGAS[0].episodes[1];
  const { town: t } = buildEpisode({
    ...two,
    map: SAGAS[0].episodes[0].map,
    episode: { ...two.episode, town: 'new' },
  });
  while (t.state.freePlay!.card >= 0) t.nextCard();
  const port = {
    ...structuredClone(t.state.blds[0]),
    id: t.state.next++,
    kind: 'port',
    x: 3,
    y: 3,
    site: 0,
  } as Bld;
  port.work = { done: 0, running: false, ticksLeft: 0, got: {} };
  t.state.blds.push(port);
  t.rebuild();
  const { task, tool } = sagaGuide(t)!;
  expect(task).not.toMatch(/Place/);
  expect(tool).not.toBe('port');
});
test('7: one "the", no goal that is said to be gone when it is done, and no wish that can come true no more', () => {
  expect(buildingCalled('lighthouse')).toBe('lighthouse');
  const t = five(1);
  at(t, 1);
  bookOf(t)!.goals.friends = 'done';
  at(t, JULY);
  expect(wall(t)).not.toContain('gone from the list');
  expect(wall(t)).toContain('A new goal');
  const sold = five(1);
  at(sold, 1);
  bookOf(sold)!.answers.push('name/his');
  bookOf(sold)!.told.name = 2;
  at(sold, 3);
  expect(goalOf(sold, 'ours').state).toBe('lost');
});

// ---------- time ----------
test('a feast that comes too soon is said, and the goods for the boat are named in place of it', () => {
  const three = SAGAS[0].episodes[2];
  const { town: t } = buildEpisode({
    ...three,
    map: SAGAS[0].episodes[0].map,
    episode: { ...three.episode, town: 'new' },
  });
  while (t.state.freePlay!.card >= 0) t.nextCard();
  const quay = {
    ...structuredClone(t.state.blds[0]),
    id: t.state.next++,
    kind: 'quay',
    x: 3,
    y: 3,
    site: 0,
    staffed: true,
  } as Bld;
  const port = { ...structuredClone(quay), id: t.state.next++, kind: 'port', x: 8, y: 3 } as Bld;
  port.work = { done: 2, running: false, ticksLeft: 0, got: {} };
  t.state.blds.push(quay, port);
  t.state.blds.push({
    ...structuredClone(quay),
    id: t.state.next++,
    kind: 'granary',
    x: 14,
    y: 3,
    stock: { grain: 200 },
  } as Bld);
  t.rebuild();
  for (const [i, { id }] of three.moments.entries()) bookOf(t)!.told[id] = -100 - i;
  bookOf(t)!.turned = { month: 12, easier: [] };
  t.state.tick = 15 * 840 + 1;
  t.revision++;
  const guide = sagaGuide(t)!;
  expect(guide.say).toMatch(/temple needs \d+ more months/);
  expect(guide.say).toMatch(/boat still needs 6 food, 2 pottery, 1 wood/);
  // Nothing of it lies in the stores yet. So the temple goes on, for the feast after this one.
  expect(guide.task).toMatch(/quay|emple/);
});
test('when all is done and his fate is told, the count can come at once, and not before', () => {
  const t = five(3);
  bookOf(t)!.goals.friends = 'done';
  at(t, JULY);
  bookOf(t)!.aside = { wood: 4 * LOAD };
  at(t, NOVEMBER);
  at(t, DECEMBER);
  expect(bookOf(t)!.missed).toBe(true);
  expect(countScenarioNow(t)).toBe(false);
  Object.assign(light(t).work!, { done: 4, inUse: true, answer: 'boats' });
  at(t, DECEMBER + 2);
  expect(sagaGuide(t)).toMatchObject({ counts: true });
  expect(countScenarioNow(t)).toBe(true);
  expect(bookOf(t)!.state).toBe('won');
  // Who is quicker than the captain waits for him.
  const quick = five(4);
  bookOf(quick)!.goals.friends = 'done';
  at(quick, JULY);
  expect(countScenarioNow(quick)).toBe(false);
  expect(sagaGuide(quick)?.counts).toBeUndefined();
});

// ---------- real people ----------
test('9: nobody in a saga hears news from Rome that is thirty years old', () => {
  const t = beginSaga('the-rivers');
  while (t.state.freePlay!.card >= 0) t.nextCard();
  for (const id of ['janus', 'grain', 'virgil', 'games'])
    expect(t.state.freePlay!.queue.some(({ key }) => key === id)).toBe(false);
  const five5 = five(1);
  five5.state.freePlay!.saga!.hidden = [];
  for (let m = 1; m < 32; m++) at(five5, m);
  const keys = [...five5.state.freePlay!.queue, ...(five5.state.freePlay!.wall ?? [])].map(({ key }) => key);
  expect(keys.filter((key) => ['janus', 'grain', 'virgil', 'games'].includes(key))).toEqual([]);
});

// ---------- Codex, second look ----------
test('a goal that is reached has its tick as soon as the town opens', () => {
  const t = five(1);
  at(t, 2);
  const text = JSON.parse(saveTown(t));
  text.state.freePlay.saga.book.goals.friends = 'open';
  text.state.freePlay.saga.book.goals.light = 'open';
  const b = text.state.blds.find(({ kind }: Bld) => kind === 'lighthouse');
  Object.assign(b.work, { done: 4, answer: 'boats', inUse: true });
  expect(goalOf(loadTown(JSON.stringify(text)).town!, 'light').state).toBe('done');
});
test('beside a ring no wood is better than the one under it', async () => {
  for (const name of ['start', 'bad', 'end']) {
    const t = loadTown((await Bun.file('test/fixtures/valley-by-hand.json').json())[name]).town!;
    t.state.money = 3000;
    const wanted = wantedOf(t, 'forester');
    for (const { tile, units, coins } of nearPlaces(t, t.map.gate, wanted)) {
      const size = t.map.size;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const [x, y] = [(tile % size) + dx, Math.floor(tile / size) + dy];
          if (!wanted.lacksStreet(x, y)) continue;
          const [near] = nearPlaces(t, t.map.gate, {
            ...wanted,
            name: `one ${x},${y}`,
            lacksStreet: (a, b) => a === x && b === y && wanted.lacksStreet(a, b),
          });
          if (near && near.tile === y * size + x)
            expect(units === 240 || near.units! - near.coins <= units! - coins, `${name} ${x},${y}`).toBe(
              true,
            );
        }
    }
  }
});
test('the time that a great work still needs is counted in months, and not in hands', () => {
  const t = five(1);
  at(t, 3);
  const b = light(t);
  Object.assign(b.work!, { running: true, ticksLeft: 36 * 840, got: {} });
  t.revision++;
  // Foot 3, floors 6, fire 1.
  expect(monthsToBuild(t, 'lighthouse', 4)).toBe(10);
  b.work!.ticksLeft = 12 * 840;
  expect(monthsToBuild(t, 'lighthouse', 4)).toBe(8);
  expect(isTooLate(t)).toBe(false);
  expect(sagaGuide(t)!.say).not.toContain('will not be ready');
});

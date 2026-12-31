import { expect, test } from 'bun:test';
import { BlackBox } from '../src/blackbox/box';
import { Journal, replay } from '../src/blackbox/replay';
import {
  bounded,
  browserOf,
  failure,
  forReport,
  pack,
  REPORT_KEY,
  type Report,
} from '../src/blackbox/report';
import { ARRETIUM, VALLEY } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { playReport, readReport } from '../tools/replay';
import { reportWords } from '../tools/reportWords';
import { varied } from './players/starts';

const ids = new Set(reportWords().split(' '));
const head: Report = {
  version: '1.0',
  commit: 'abc',
  browser: 'other',
  window: [1280, 720],
  tick: 0,
  events: [],
};

function run(log: Journal, ticks: number) {
  for (let i = 0; i < ticks; i++) {
    log.town.step();
    log.stepped();
  }
}

for (const start of [0, 3, 17])
  test(`replay from start ${start}, including Undo across the month`, async () => {
    const town = varied(new Town(VALLEY, 'freePlay', 'stern'), start);
    const log = new Journal(town);
    log.record(() => {
      while (town.state.freePlay!.card >= 0) town.nextCard();
      town.pave(Array.from({ length: 16 }, (_, i) => 24 * town.map.size + 3 + i));
    });
    run(log, 20);
    log.record(() => town.place('plot', 5, 25));
    expect(replay(log.snapshot()).state).toEqual(town.state);
    run(log, MONTH - 19);
    expect(JSON.parse(log.snapshot().save).state.tick).toBe(MONTH);
    expect(log.snapshot().acts).toHaveLength(0);
    log.record(() => town.undo());
    run(log, 12);
    log.record(() => town.setAuto(false));
    log.record(() => town.place('plot', 8, 25));
    run(log, 27);
    const recording = log.snapshot();
    expect(saveTown(replay(recording))).toBe(saveTown(town));
    const text = bounded({ ...head, tick: recording.tick, replay: await pack(recording, ids) });
    expect(loadTown(readReport(text).recording.save).town).toBeTruthy();
    expect(playReport(text).town.state).toEqual(
      replay(forReport({ save: saveTown(town), acts: [], tick: recording.tick }, ids)).state,
    );
  });

test('one compressed file hides outside words, including paths, notices, actions and former district names', async () => {
  const town = new Town(VALLEY);
  const free = town.state.freePlay!;
  free.names = { town: 'Roma', family: 'Cato' };
  free.districts = [{ name: 'Secret', tiles: [123] }];
  free.wall.push({ key: 'news', tick: 0, text: 'Secret note', kind: 'news' });
  free.annals = [
    {
      year: 1,
      people: 3,
      coins: 12,
      sold: 0,
      line: 'Secret',
      show: { kind: 'play', people: 2, district: 'Secret' },
    },
  ];
  Object.assign(free, { Secret: 'Secret' });
  const log = new Journal(town);
  log.record(() => {
    free.districts![0].name = 'Secret Two';
    free.names!.town = 'New Town';
    free.names!.family = 'Marcellus';
  });
  const problem = new TypeError('Secret');
  problem.stack = 'TypeError: Secret\n   at Secret (file:///Users/Secret/my.html:10:21)\n@blob:Secret:3:42';
  const event = failure('draw', problem, 0);
  expect(event.stack).toEqual(['10:21', '3:42']);
  const text = bounded({
    ...head,
    browser: browserOf('Secret Chrome/120.0 Secret'),
    events: [event],
    replay: await pack(log.snapshot(), ids),
  });
  const copy = readReport(text);
  expect(JSON.stringify(copy)).not.toContain('Secret');
  expect(copy.report.browser).toBe('Chrome/120');
  const played = playReport(text).town;
  for (const name of ['Roma', 'Cato', 'New Town', 'Marcellus'])
    expect(JSON.stringify(copy.recording).includes(name), name).toBe(false);
  expect(played.state.freePlay!.names).toBeUndefined();
  expect(replay(log.snapshot()).state.freePlay!.names).toEqual({ town: 'New Town', family: 'Marcellus' });
  expect(played.state.freePlay!.districts?.[0].name).toBe('District 2');
  expect(free.districts[0].name).toBe('Secret Two');
});

test('the byte and storage limits include the envelope and key', () => {
  const report = { ...head, replay: 'x'.repeat(260000), events: [{ tick: 0, action: '界'.repeat(10000) }] };
  expect(JSON.parse(bounded(report)).replay).toBeTruthy();
  expect((bounded(report, true).length + REPORT_KEY.length) * 2).toBeLessThanOrEqual(500000);
  report.replay += 'x'.repeat(10000);
  expect(JSON.parse(bounded(report)).omitted).toBe('size');
  expect(Buffer.byteLength(bounded(report))).toBeLessThanOrEqual(300000);
});

test('a report cannot call code, follow prototypes or advance past its month', () => {
  const recording = new Journal(new Town(ARRETIUM)).snapshot();
  expect(() => replay({ ...recording, tick: MONTH + 1 })).toThrow('Bad tick');
  expect(() =>
    replay({ ...recording, acts: [{ tick: 0, changes: [[['__proto__', 'bad'], true]] }] }),
  ).toThrow('Bad field');
  expect(() => replay({ ...recording, tick: 1 })).toThrow('Clock stopped');
});

test('a partially applied tick never gets into the file and replay reaches the same failing step', async () => {
  const box = new BlackBox(ids);
  const town = new Town(ARRETIUM);
  town.state.story!.card = -1;
  box.open(town);
  box.change(() => town.pave([24 * town.map.size + 5]));
  for (let i = 0; i < 42; i++) {
    town.step();
    box.stepped();
  }
  const last = saveTown(town);
  const fail = (t: Town) => {
    if (t.state.tick !== 42) return t.step();
    t.state.money = -999;
    t.state.tick++;
    throw new RangeError('a private path');
  };
  let recovered: Town | undefined;
  box.onStop = (t) => {
    recovered = t;
  };
  try {
    fail(town);
  } catch (error) {
    box.stop('step', error);
  }
  expect(saveTown(recovered!)).toBe(last);
  expect(box.stopped).toBe(true);
  const text = bounded(await box.report());
  expect(text).not.toContain('private');
  expect(readReport(text).report.fault).toMatchObject({ task: 'step', tick: 42, error: 'RangeError' });
  expect(() => playReport(text, fail)).toThrow('a private path');
  expect(playReport(text).town.state.tick).toBe(43);
});

test('the third fault stays paused without another question and the minute slides', async () => {
  const box = new BlackBox(ids);
  box.open(new Town(ARRETIUM));
  const shown: boolean[] = [];
  box.onStop = (_, show) => shown.push(show);
  for (const time of [0, 1000, 2000, 60500, 63000]) {
    box.stopped = false;
    box.stop('draw', new TypeError(), time);
    box.stop('draw', new TypeError(), time);
    expect(box.stopped).toBe(true);
  }
  expect(shown).toEqual([true, true, false, false, true]);
  expect((await box.report()).events.filter((e) => e.action === 'error')).toHaveLength(5);
});

test('the ring keeps 200 events and marks long work by name', async () => {
  const box = new BlackBox(ids);
  for (let i = 0; i < 250; i++) box.note('place', 'plot', i);
  box.slow('load', performance.now());
  box.slow('save', performance.now() - 210);
  const { events } = await box.report();
  expect(events).toHaveLength(200);
  expect(events[0].tile).toBe(51);
  expect(events[199]).toMatchObject({ action: 'slow', task: 'save' });
});

test('the replay knows which families Undo reserves, while a reopened town has no false Undo button', async () => {
  const town = new Town(VALLEY);
  town.act(() => {}, undefined, 31);
  const log = new Journal(town);
  expect(replay(log.snapshot()).familiesInUndo()).toEqual([31]);
  log.record(() => town.act(() => {}, undefined, 42));
  const file = bounded({ ...head, replay: await pack(log.snapshot(), ids) });
  const result = playReport(file).town;
  expect(result.canUndo).toBe(true);
  expect(result.familiesInUndo()).toEqual([31, 42]);
  expect(replay(log.snapshot(), true).canUndo).toBe(false);
  log.record(() => town.clearUndo());
  expect(replay(log.snapshot()).canUndo).toBe(false);
});

test('every scenario still opens and follows the same turns after packing', async () => {
  const { BOOKS } = await import('../src/data/scenarios');
  const { buildScenario } = await import('../src/sim/scenarioTown');
  for (const [index, book] of BOOKS.entries()) {
    const town = varied(buildScenario(book).town, index + 1);
    const journal = new Journal(town);
    journal.record(() => {
      while (town.state.freePlay!.card >= 0) town.nextCard();
    });
    run(journal, 35);
    const recording = journal.snapshot();
    const text = bounded({ ...head, tick: recording.tick, replay: await pack(recording, ids) });
    expect(loadTown(readReport(text).recording.save).town, book.id).toBeTruthy();
    const clean = (t: Town) => JSON.stringify(t.state, (key, value) => (key === 'text' ? '' : value));
    expect(clean(playReport(text).town) === clean(town), book.id).toBe(true);
  }
});

for (const task of ['draw', 'refresh'] as const)
  test(`a broken ${task} cannot change a save or run again by itself`, async () => {
    const box = new BlackBox(ids);
    let town = new Town(ARRETIUM);
    town.state.story!.card = -1;
    box.open(town);
    box.onStop = (restored) => {
      town = restored;
    };
    for (let i = 0; i < 18; i++) {
      town.step();
      box.stepped();
    }
    const safe = saveTown(town);
    let runs = 0;
    const fail = (t: Town) => {
      runs++;
      if (t.state.tick !== 18) return;
      t.state.money = -9000;
      throw new ReferenceError('Outside words');
    };
    for (let i = 0; i < 4; i++) box.guard(task, () => fail(town));
    expect(runs).toBe(1);
    expect(saveTown(town)).toBe(safe);
    expect(box.maySave(town)).toBe(false);
    box.stopped = false;
    box.guard(task, () => fail(town));
    const file = await box.file();
    const { report, town: copy } = playReport(file);
    expect(report.fault?.task).toBe(task);
    expect(JSON.parse(readReport(file).recording.save).state.tick).toBe(0);
    expect(() => fail(copy)).toThrow(ReferenceError);
    expect(saveTown(town)).toBe(safe);
    box.stopped = false;
    expect(box.guard('step', () => town.step())).toBe(true);
    expect(town.state.tick).toBe(19);
  });

test('one slot is overwritten and an unfinished report yields to a save', async () => {
  const box = new BlackBox(ids);
  const items = new Map<string, string>();
  const store = {
    setItem: (id: string, text: string) => {
      items.set(id, text);
    },
  };
  const town = new Town(ARRETIUM);
  box.open(town);
  await box.flush(store);
  box.note('action', 'settings');
  await box.flush(store);
  expect(items.size).toBe(1);
  const text = items.get(REPORT_KEY)!;
  expect(playReport(text).report.events.at(-1)?.detail).toBe('settings');
  box.note('speed', '4');
  const pending = box.flush(store);
  box.yieldSpace();
  items.clear();
  await pending;
  expect(items.size).toBe(0);
  await box.flush(store);
  expect(items.size).toBe(0);
  expect(playReport(await box.file()).report.events.at(-1)?.detail).toBe('4');
});

test('after a restart only known diagnostic fields leave the browser slot', async () => {
  const { previousFile } = await import('../src/blackbox/report');
  const box = new BlackBox(ids);
  box.open(new Town(ARRETIUM));
  box.note('action', 'settings');
  box.stop('refresh', new RangeError('Outside'));
  const original = JSON.parse(await box.file());
  original.comment = 'Outside';
  original.fault.message = 'Outside';
  original.fault.stack.push('file:///Outside:4:2');
  original.events.push({ action: 'Outside', detail: 'Outside', tick: 0 });
  const file = await previousFile(JSON.stringify(original), ids);
  expect(file).toBeTruthy();
  expect(file).not.toContain('Outside');
  const { report, town } = playReport(file!);
  expect(report.fault?.task).toBe('refresh');
  expect(report.events.some((e) => e.detail === 'settings')).toBe(true);
  expect(town.map.key).toBe(ARRETIUM.key);
});

test('the trail includes kinds and tiles for work with and without building numbers', async () => {
  const box = new BlackBox(ids);
  const town = new Town(VALLEY);
  const free = town.state.freePlay!;
  while (free.card >= 0) town.nextCard();
  box.open(town);
  const tile = 24 * town.map.size + 3;
  box.change(() => town.pave(Array.from({ length: 16 }, (_, i) => tile + i)));
  box.change(() => town.place('plot', 5, 25));
  box.change(() => {
    free.fields = { 20: { crop: 'beans', farm: 0, grown: 0, made: 0 } };
    free.groves = { 21: { plant: 'olive', press: 0, since: 0 } };
    free.irrigation = { ditches: [{ source: 22, tiles: [23, 24] }], troughs: [25] };
  });
  const places = (await box.report()).events.filter((e) => e.action === 'place');
  expect(places.some((e) => e.detail === 'street' && e.tile! >= tile && e.tile! < tile + 16)).toBe(true);
  for (const [kind, at] of [
    ['plot', 25 * town.map.size + 5],
    ['beans', 20],
    ['olive', 21],
    ['ditch', 24],
    ['fieldTrough', 25],
  ] as const)
    expect(
      places.some((e) => e.detail === kind && e.tile === at),
      kind,
    ).toBe(true);
});

import { expect, test } from 'bun:test';
import { BlackBox, box } from '../src/blackbox/box';
import { bounded, REPORT_KEY, words } from '../src/blackbox/report';
import { listenForProblems } from '../src/boot/problems';
import { ARRETIUM } from '../src/data/maps';
import { Town } from '../src/sim/town';
import { pictureFrom } from '../src/ui/pictureWorker';
import { claimSave, findSave, passSave, writeSave } from '../src/ui/saves';
import { playReport } from '../tools/replay';
import { reportWords } from '../tools/reportWords';

test('a second fault cannot erase a street saved while the clock stood still', () => {
  const local = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const items = new Map<string, string>();
  const step = Town.prototype.step;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => items.set(key, value),
      removeItem: (key: string) => items.delete(key),
    },
  });
  try {
    const town = new Town(ARRETIUM);
    town.state.story!.card = -1;
    box.open(town);
    claimSave(town);
    const tile = 24 * town.map.size + 5;
    box.change(() => town.pave([tile]));
    expect(town.state.roads[tile]).toBeTruthy();
    expect(writeSave('game', town, [])).toBe(true);
    const safe = items.get('senate-save-game')!;
    town.step();
    box.stepped();
    let restored!: Town;
    box.onStop = (t) => {
      restored = t;
      passSave(town, t);
    };
    Town.prototype.step = () => {
      throw new Error('Failure during replay');
    };
    box.stop('draw', new RangeError());
    Town.prototype.step = step;
    box.stopped = false;
    expect(restored.state.tick).toBe(0);
    writeSave('game', restored, []);
    expect(items.get('senate-save-game') === safe).toBe(true);
    restored.step();
    box.stepped();
    expect(writeSave('game', restored, [])).toBe(true);
    expect([...items.values()].includes(safe)).toBe(true);
  } finally {
    Town.prototype.step = step;
    Object.assign(box, new BlackBox());
    if (local) Object.defineProperty(globalThis, 'localStorage', local);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('a failed save, broken input, worker and full store never displace the good town', async () => {
  const local = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const worker = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  const hear = globalThis.gameProblem;
  const previous = globalThis.earlyProblems;
  const before = new Set(words);
  for (const word of reportWords().split(' ')) words.add(word);
  const items = new Map<string, string>();
  const key = 'senate-save-game';
  let full = false;
  const storage = {
    getItem: (id: string) => items.get(id) ?? null,
    setItem: (id: string, text: string) => {
      if (full || items.has(REPORT_KEY)) throw new DOMException('Private name', 'QuotaExceededError');
      items.set(id, text);
    },
    removeItem: (id: string) => items.delete(id),
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    const town = new Town(ARRETIUM);
    town.state.story!.card = -1;
    box.open(town);
    claimSave(town);
    expect(writeSave('game', town, [])).toBe(true);
    const safe = items.get(key);
    full = true;
    town.step();
    box.stepped();
    expect(writeSave('game', town, [])).toBe(false);
    expect(items.get(key)).toBe(safe);
    full = false;
    items.set(REPORT_KEY, 'old report');
    expect(writeSave('game', town, [])).toBe(true);
    expect(items.has(REPORT_KEY)).toBe(false);
    const next = items.get(key);
    items.set('senate-save-january', 'not JSON');
    expect(findSave('january')).toEqual({ town: null, problem: 'damaged' });
    const bad = {
      toJSON() {
        throw new TypeError('Private name');
      },
    };
    Object.assign(town.state, { bad });
    expect(writeSave('game', town, [])).toBe(false);
    Reflect.deleteProperty(town.state, 'bad');
    expect(items.get(key)).toBe(next);
    listenForProblems((task, error) => box.problem(task, error));
    Object.defineProperty(globalThis, 'Worker', {
      configurable: true,
      value: class {
        constructor() {
          throw new ReferenceError('Private name');
        }
      },
    });
    await expect(pictureFrom('nothing', {})).rejects.toThrow('Private name');
    const text = bounded(await box.report());
    const { report, town: copy } = playReport(text);
    expect(copy.state.tick).toBe(1);
    expect(text).not.toContain('Private name');
    for (const task of ['worker', 'save', 'load', 'storage']) {
      const error = report.events.find((e) => e.task === task && e.error);
      expect(error?.stack?.length, task).toBeGreaterThan(0);
    }
    expect(findSave('game').town!.state.tick).toBe(1);
    let restored!: Town;
    box.onStop = (t) => {
      restored = t;
      passSave(town, t);
    };
    town.state.money = -10000000;
    box.stop('step', new Error());
    expect(writeSave('game', town, [])).toBe(false);
    expect(writeSave('game', restored, [])).toBe(false);
    expect(items.get(key)).toBe(next);
    box.stopped = false;
    restored.step();
    expect(writeSave('game', restored, [])).toBe(true);
    expect(findSave('game').town!.state.tick).toBe(2);
    // A second fault during the rebuild leaves us at the start. Never write over the later save.
    const last = items.get(key);
    const latest = restored;
    box.onStop = (t) => {
      passSave(latest, t);
      restored = t;
    };
    box.stepped();
    const step = Town.prototype.step;
    try {
      Town.prototype.step = () => {
        throw new Error('Failure during replay');
      };
      box.stop('draw', new RangeError());
    } finally {
      Town.prototype.step = step;
    }
    expect(restored.state.tick).toBe(0);
    box.stopped = false;
    expect(writeSave('game', restored, [])).toBe(false);
    expect(items.get(key)).toBe(last);
    expect(findSave('game').town!.state.tick).toBe(2);
  } finally {
    Object.assign(box, new BlackBox());
    words.clear();
    for (const word of before) words.add(word);
    globalThis.gameProblem = hear;
    globalThis.earlyProblems = previous;
    if (local) Object.defineProperty(globalThis, 'localStorage', local);
    else Reflect.deleteProperty(globalThis, 'localStorage');
    if (worker) Object.defineProperty(globalThis, 'Worker', worker);
    else Reflect.deleteProperty(globalThis, 'Worker');
  }
});

test('the replay retries a failed save and the load trial at the reported tick', async () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const items = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      setItem: (key: string, text: string) => items.set(key, text),
      getItem: (key: string) => items.get(key) ?? null,
      removeItem: (key: string) => items.delete(key),
    },
  });
  const original = JSON.stringify;
  const step = Town.prototype.step;
  const before = new Set(words);
  for (const word of reportWords().split(' ')) words.add(word);
  try {
    const town = new Town(ARRETIUM);
    town.state.story!.card = -1;
    town.step();
    claimSave(town);
    box.open(town);
    expect(writeSave('game', town, [])).toBe(true);
    const safe = items.get('senate-save-game');
    const refuseSave = () => {
      JSON.stringify = ((value: unknown) => {
        const save = value as { state?: { tick: number }; version?: number };
        if (save?.version && save.state?.tick === 1) throw new RangeError('Save failed on tick 1');
        return original(value);
      }) as typeof JSON.stringify;
    };
    refuseSave();
    expect(writeSave('game', town, [])).toBe(false);
    JSON.stringify = original;
    const failure = await box.file();
    expect(JSON.parse(failure).fault.task).toBe('save');
    refuseSave();
    expect(() => playReport(failure)).toThrow('Save failed on tick 1');
    JSON.stringify = original;
    expect(items.get('senate-save-game')).toBe(safe);

    Town.prototype.step = function () {
      if (this.state.tick === 1) throw new TypeError('Load failed on tick 1');
      return step.call(this);
    };
    expect(findSave('game').town).toBeNull();
    const load = await box.file();
    expect(JSON.parse(load).fault.task).toBe('load');
    expect(() => playReport(load)).toThrow('Load failed on tick 1');
    Town.prototype.step = step;
    expect(items.get('senate-save-game')).toBe(safe);
    expect(findSave('game').town?.state.tick).toBe(1);
    expect(playReport(load).town.state.tick).toBe(1);
    town.step();
    expect(town.state.tick).toBe(2);
  } finally {
    JSON.stringify = original;
    Town.prototype.step = step;
    Object.assign(box, new BlackBox());
    words.clear();
    for (const word of before) words.add(word);
    if (saved) Object.defineProperty(globalThis, 'localStorage', saved);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

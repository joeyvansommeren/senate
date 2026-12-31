import { expect, test } from 'bun:test';
import { COUNCIL } from '../src/data/council';
import { ARRETIUM, VALLEY } from '../src/data/maps';
import { SCENARIOS } from '../src/data/scenarios';
import { MONTH } from '../src/data/year';
import { doCouncilWork, stepCouncil } from '../src/sim/council';
import { loadTown, saveTown } from '../src/sim/save';
import { letterNow } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { openingCard } from '../src/sim/story';
import { Town } from '../src/sim/town';
import type { FreePlay } from '../src/sim/types';
import { keyOf, putTown, type Store } from '../src/ui/places';
import { freeSave, furtherSave } from '../src/ui/saveNames';
import { packTowns, unpackTowns } from '../src/ui/townFile';
import { during } from './switches';
import { streetTown } from './two-streets-town';

test('only new free towns hear the two streets', () => {
  const town = new Town(VALLEY, 'freePlay');
  expect(town.state.freePlay!.twoStreets).toEqual({});
  const old = during({ twoStreets: false }, () => new Town(VALLEY, 'freePlay'));
  expect(old.state.freePlay!.twoStreets).toBeUndefined();
  const earlier = JSON.parse(saveTown(town));
  delete earlier.state.freePlay.pleasant;
  expect(loadTown(JSON.stringify(earlier)).town!.state.freePlay!.twoStreets).toBeUndefined();
  expect(loadTown(saveTown(old)).town!.state.freePlay!.twoStreets).toBeUndefined();
});

test('a stray note about two streets cannot cost a town its save', () => {
  const t = new Town(VALLEY, 'freePlay');
  for (const note of [
    null,
    [],
    false,
    { old: 1 },
    { offered: 1 },
    { waiting: {} },
    { offered: 0, waiting: null },
  ]) {
    const save = JSON.parse(saveTown(t));
    save.state.freePlay.twoStreets = note;
    const town = loadTown(JSON.stringify(save)).town;
    expect(town, JSON.stringify(note)).not.toBeNull();
    expect(town!.state.freePlay!.twoStreets).toBeUndefined();
  }
});

test('scenarios do not take a street record from a save', () => {
  for (const def of SCENARIOS) {
    const { town } = buildScenario(def);
    expect(town.state.freePlay?.twoStreets).toBeUndefined();
    const save = JSON.parse(saveTown(town));
    save.state.freePlay.twoStreets = {};
    expect(loadTown(JSON.stringify(save)).town!.state.freePlay!.twoStreets).toBeUndefined();
  }
});

test('a council founded before the two streets keeps its next ordinary meeting byte for byte', () => {
  const old = during({ twoStreets: false }, () => saveTown(streetTown(false)));
  const next = () => {
    const t = loadTown(old).town!;
    expect(t.state.freePlay!.twoStreets).toBeUndefined();
    stepCouncil(t);
    expect(t.state.freePlay!.council!.state).toBe('asked');
    return saveTown(t);
  };
  expect(next()).toBe(during({ twoStreets: false }, next));
});

const openings = [
  { id: 'episode one', open: () => new Town(ARRETIUM, 'story') },
  {
    id: 'episode two',
    open: () => {
      const t = new Town(ARRETIUM, 'story');
      t.startEpisode(2);
      return t;
    },
  },
  ...SCENARIOS.map((def) => ({ id: def.id, open: () => buildScenario(def).town })),
];
for (const { id, open } of openings) {
  test(`${id} keeps the same first year byte for byte with the switch off`, () => {
    const play = () => {
      const t = open();
      while (openingCard(t)) t.nextCard();
      for (let i = 0; i < 12 * MONTH; i++) {
        const letter = letterNow(t);
        if (letter) expect(t.answerLetter(letter.choices.at(-1)?.id)).toBe(true);
        t.step();
      }
      expect(t.state.tick).toBe(12 * MONTH);
      return saveTown(t);
    };
    expect(play()).toBe(during({ twoStreets: false }, play));
  });
}

test('a copy and an imported town each keep their own waiting family and date', async () => {
  const original = streetTown();
  expect(doCouncilWork(original, 1)).toBe('');
  const text = saveTown(original);
  const saves = [{ name: freeSave(VALLEY.key), text }];
  const file = await unpackTowns(await packTowns({ towns: [{ saves, pictures: [] }], marks: {} }));
  if (typeof file === 'string') throw Error(file);
  const data = new Map<string, string>();
  const store: Store = {
    get: (key) => data.get(key) ?? null,
    set: (key, value) => {
      data.set(key, value);
      return true;
    },
    remove: (key) => data.delete(key),
    keys: (prefix) => [...data.keys()].filter((key) => key.startsWith(prefix)),
  };
  for (const copy of [true, false]) {
    const id = copy ? 'copy' : 'file';
    const name = furtherSave(VALLEY.key, id);
    expect(putTown(store, name, copy ? saves : file.towns[0].saves, id, copy)).toBe(true);
    const restored = loadTown(store.get(keyOf(store, name))!);
    if (!restored.town) throw Error(restored.problem);
    expect(restored.stamp.town).toBe(id);
    expect(saveTown(restored.town)).toBe(text);
    restored.town.state.tick += COUNCIL.returnAfter * MONTH;
    stepCouncil(restored.town);
    expect(restored.town.state.freePlay!.queue.filter((n) => n.key === 'street-return')).toHaveLength(1);
    expect(saveTown(original)).toBe(text);
  }
});

test('a stale waiting list cannot send a second letter in the return month', () => {
  const t = streetTown();
  expect(doCouncilWork(t, 0)).toBe('');
  const note = structuredClone(t.state.freePlay!.twoStreets);
  while (openingCard(t)) t.nextCard();
  for (let i = 0; i < COUNCIL.returnAfter * MONTH; i++) t.step();
  const replies = ({ queue, wall }: FreePlay) => [...queue, ...wall].filter((n) => n.key === 'street-return');
  expect(replies(t.state.freePlay!)).toHaveLength(1);
  expect(loadTown(saveTown(t)).town).not.toBeNull();
  const save = JSON.parse(saveTown(t));
  save.state.freePlay.twoStreets = note;
  const copy = loadTown(JSON.stringify(save)).town!;
  stepCouncil(copy);
  expect(replies(copy.state.freePlay!)).toHaveLength(1);
});

test('a broken list of waiting doors is dropped and the council work stays', () => {
  const town = streetTown();
  doCouncilWork(town, 0);
  const c = town.state.freePlay!.council!;
  const { doors } = town.state.freePlay!.twoStreets!.waiting!;
  for (const change of [
    { doors: [null, doors[0]] },
    { doors: [doors[0], doors[0]] },
    { doors: [{ ...doors[0], from: 'Splendid' }, doors[1]] },
    { doors: [doors[0], { ...doors[1], id: town.state.next }] },
    { home: 0 },
    { family: -1 },
    { quality: 5 },
    { month: town.month() + 1 },
    { place: c.asks[0].place },
  ]) {
    const save = JSON.parse(saveTown(town));
    Object.assign(save.state.freePlay.twoStreets.waiting, change);
    const reloaded = loadTown(JSON.stringify(save)).town!;
    expect(reloaded.state.freePlay!.twoStreets).toBeUndefined();
    expect(reloaded.state.freePlay!.council).toEqual(c);
  }
});

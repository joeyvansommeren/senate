// Somebody adds a good, a switch, a book, a walker or a shelf. Then every older town still opens, and does not find the new thing by
// itself. Most of this the compiler asks for: the lines with "@ts-expect-error" turn red in "bun run check" when it stops asking.
import { expect, test } from 'bun:test';
import { allOf } from '../src/data/allOf';
import { ALL_GOODS, GOODS, LATER_GOODS, type LaterGood, LOAD, placesOfGood, ROOM } from '../src/data/goods';
import { FREE_MAPS } from '../src/data/maps';
import { goodsWith, RUNNING_TOWNS, type Switch } from '../src/data/modes';
import { SCENARIOS } from '../src/data/scenarios';
import { WARES } from '../src/data/wares';
import { type Book, withoutFirstBooks } from '../src/sim/books';
import { newFreePlay } from '../src/sim/freePlay';
import { loadTown, saveTown } from '../src/sim/save';
import { buildScenario } from '../src/sim/scenarioTown';
import { rulesOf, Town } from '../src/sim/town';
import type { Good, Job, Kind, State } from '../src/sim/types';
import { packedTowns } from './released-towns';

test('the first ten goods are a list of names, and no later good is in a town without its rule', () => {
  expect(GOODS).toEqual([
    ...(['grain', 'bread', 'beans', 'pork', 'fish'] as const),
    ...(['clay', 'wood', 'pottery', 'wool', 'cloth'] as const),
  ]);
  expect([...GOODS, ...LATER_GOODS].sort()).toEqual([...ALL_GOODS].sort());
  const off = { barley: false, beer: false, brick: false, fields: false, stone: false } as const;
  expect(goodsWith({ ...off, water: false, vines: false, minting: false })).toEqual(GOODS);
  // With every rule on, only the wares still wait for their first building.
  const on = { barley: true, beer: true, brick: true, fields: true, stone: true } as const;
  const all = goodsWith({ ...on, water: true, vines: true, minting: true });
  expect(ALL_GOODS.filter((good) => !all.includes(good)).sort()).toEqual([...WARES].sort());
  // @ts-expect-error A new good says which towns know it.
  const forgets: Record<LaterGood, boolean> = { stone: true };
  expect(Object.keys(forgets)).toHaveLength(1);
});

test('each book of a first day is in the one list, so no older town and no scenario gets one by itself', () => {
  const always = ['card', 'deeds', 'felled', 'pay', 'queue', 'ruined', 'seen', 'staffOrder', 'trade', 'wall'];
  for (const map of FREE_MAPS)
    for (const level of ['calm', 'roman', 'stern'] as const)
      expect(Object.keys(withoutFirstBooks(newFreePlay(map, level))).sort()).toEqual(always);
  const mayHave = [
    'pleasant',
    'fuel',
    'rank',
    'goodMonths',
    'fireFrom',
    'fields',
    'pit',
    'barley',
    'gold',
    'flood',
  ];
  for (const def of SCENARIOS) {
    const free = buildScenario(def).town.state.freePlay!;
    const others = Object.keys(withoutFirstBooks(free));
    const first = Object.keys(free).filter((book) => !others.includes(book));
    expect([def.id, first.filter((book) => !mayHave.includes(book))]).toEqual([def.id, []]);
  }
});

test('a good may lie wherever a building has room for it, as the lists by hand said', () => {
  const posts: Kind[] = ['port', 'gateInn'];
  const byHand: Partial<Record<Good, Kind[]>> = {
    wine: ['patron', 'elite', 'winePress', 'store', 'food', 'marketHall', 'quay', ...posts],
    oil: ['patron', 'elite', 'olivePress', 'store', 'goods', 'marketHall', 'quay', ...posts],
    barley: ['farmhouse', 'granary', 'food', 'marketHall', 'bakery', 'brewhouse', ...posts],
    beer: ['brewhouse', 'store', 'food', 'marketHall', 'quay', ...posts],
    brick: ['brickyard', 'store', 'quay', ...posts],
    bronze: ['store', 'quay', ...posts],
    marble: ['store', 'quarry', 'quay', ...posts],
    stone: ['store', 'quarry'],
  };
  for (const [good, places] of Object.entries(byHand))
    expect([good, placesOfGood(good as Good).sort()]).toEqual([good, places.sort()]);
  for (const [kind, shelf] of Object.entries(ROOM))
    for (const good of Object.keys(shelf)) expect(placesOfGood(good as Good)).toContain(kind as Kind);
});

test('a list of words that a save may hold has every word of its type', () => {
  expect(allOf<'one' | 'two'>({ one: true, two: true })).toEqual(['one', 'two']);
  // @ts-expect-error A new job of a walker is in the list, or a town is refused while he walks.
  expect(allOf<Job>({ round: true, cart: true })).toHaveLength(2);
});

test('a switch that new towns have is off in every running town, unless its line says otherwise', async () => {
  const opened = (Object.keys(RUNNING_TOWNS) as Switch[]).filter(
    (one) => !['all', 'see rulesOf'].includes(RUNNING_TOWNS[one]),
  );
  expect(opened).toContain('evenSmoke');
  const without = new Set<Switch>();
  for (const { name, save } of await packedTowns()) {
    const { freePlay } = save.state;
    if (freePlay!.scenario) continue;
    const rules = rulesOf(save.state);
    for (const one of opened) {
      const isThere = freePlay![RUNNING_TOWNS[one] as Book] !== undefined;
      expect([name, one, rules[one]]).toEqual([name, one, isThere]);
      if (!isThere) without.add(one);
    }
  }
  expect([...without].sort()).toEqual(opened.sort());
  const fresh = new Town(FREE_MAPS[0], 'freePlay');
  for (const one of opened) expect([one, fresh.rules[one]]).toEqual([one, true]);
  // A town keeps the same object, because everybody asks for it all the time.
  const [old] = await packedTowns();
  expect(rulesOf(old.save.state)).toBe(rulesOf(structuredClone(old.save.state)));
  // @ts-expect-error A new switch says what it does in the towns that are there already.
  const forgets: Record<Switch, string> = { fire: 'all' };
  expect(Object.keys(forgets)).toHaveLength(1);
});

test('whatever lies on a shelf that a building has, its town opens again', async () => {
  // The fullest towns: one of nearly each building that their version had.
  const full = (await packedTowns()).filter(({ name }) => name.includes('other kinds')).slice(-3);
  const seen = new Set<string>();
  for (const { save } of full) {
    const t = loadTown(JSON.stringify(save)).town!;
    for (const b of t.state.blds) {
      if (b.site || b.work?.running) continue;
      for (const good of Object.keys(ROOM[b.kind] ?? {}) as Good[]) {
        if (!t.rules.goods.includes(good) || b.stock[good]) continue;
        // Only a town that found the white vein cuts marble.
        if (good === 'marble' && b.kind === 'quarry' && !t.state.freePlay!.marble) continue;
        b.stock[good] = LOAD;
        seen.add(`${b.kind} ${good}`);
      }
    }
    const open = (state: State) => loadTown(saveTown(new Town(t.map, state))).town;
    if (open(t.state)) continue;
    // Which one is it?
    for (const [i, b] of t.state.blds.entries())
      for (const good of Object.keys(b.stock) as Good[]) {
        const state = structuredClone(save.state);
        if (!state.blds[i]) continue;
        state.blds[i].stock[good] = b.stock[good];
        expect([b.kind, good, open(state) !== null]).toEqual([b.kind, good, true]);
      }
    throw new Error('All shelves together close this town.');
  }
  expect(seen.size).toBeGreaterThan(40);
}, 30000);

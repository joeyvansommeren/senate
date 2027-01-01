// The town keeps each list of its buildings under a name. Two lists with one name would give whoever asks second the list of the other.
import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { BUILDINGS } from '../src/data/buildings';
import { GREAT } from '../src/data/greatWorks';
import { stepGames } from '../src/sim/games';
import { placeProblem } from '../src/sim/ground';
import { paymentsAhead } from '../src/sim/payments';
import { WATER_POSTS } from '../src/sim/posts';
import { circusOf, paidByGuests } from '../src/sim/races';
import { wholeGiant } from './giant-town';
import { playWith } from './switches';

playWith({ brick: true, greatWorks: true, fields: true, water: true });

test('a name of a list is always for the same kinds, and the name of a building is for that building alone', async () => {
  const lists = new Map<string, Set<string>>();
  for await (const file of new Glob('src/**/*.ts').scan('.')) {
    const text = await Bun.file(file).text();
    for (const [, name, kinds] of text.matchAll(/listOf\(\s*'([^']+)',\s*([^)]+?),?\s*\)/g)) {
      const all = lists.get(name) ?? new Set();
      const own = kinds === 'WATER_POSTS' ? `['${WATER_POSTS.join("','")}']` : kinds;
      lists.set(name, all.add(own.replace(/\s/g, '')));
    }
  }
  expect(lists.size).toBeGreaterThan(20);
  const wrong = [...lists].filter(
    ([name, kinds]) => kinds.size > 1 || (Object.hasOwn(BUILDINGS, name) && !kinds.has(`['${name}']`)),
  );
  expect(wrong.map(([name, kinds]) => `${name}: ${[...kinds]}`)).toEqual([]);
});

test('who asks where a second small work fits hears no, and the giant keeps its day and its people', () => {
  for (const small of ['circus', 'amphitheatre'] as const)
    for (const isToolFirst of [true, false]) {
      const { t, b } = wholeGiant(small, 1);
      if (small === 'circus') b.races = { last: { tick: t.state.tick, won: 'red', homes: 1 } };
      const before = paymentsAhead(t, 12);
      expect(before).toHaveLength(1);
      t.revision++;
      t.rebuild(true);
      const ask = () => {
        const why = new Set<string | undefined>();
        for (let y = 0; y < t.map.size; y += 3)
          for (let x = 0; x < t.map.size; x += 3) why.add(placeProblem(t, small, x, y));
        expect([...why]).toEqual(['oneWork']);
      };
      const has = () => {
        expect(paymentsAhead(t, 12)).toEqual(before);
        if (small === 'circus') {
          expect(circusOf(t)?.id).toBe(b.id);
          expect(paidByGuests(t)).toBeGreaterThan(0);
        }
      };
      for (const step of isToolFirst ? [ask, has, ask] : [has, ask, has]) step();
      expect(b.work!.done).toBe(GREAT[b.kind as 'colosseum'].stages.length);
      stepGames(t, 0);
    }
});

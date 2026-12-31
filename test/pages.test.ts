// The first line of each page of the ledger, and the groups of the tools: plain functions, without a page.
import { expect, test } from 'bun:test';
import { LARGE_BUILDINGS } from '../src/data/bigTown';
import { BUILDINGS } from '../src/data/buildings';
import { MODES } from '../src/data/modes';
import { BUILDING_NAMES } from '../src/data/text';
import { FIELD_NAMES } from '../src/data/text/fieldWater';
import type { Kind } from '../src/sim/types';
import {
  countOf,
  foodSays,
  goodsSay,
  homesWant,
  joinedTrouble,
  listOf,
  lossSays,
  moneySays,
  nearestGoal,
  peopleSay,
  placeSays,
  townSays,
} from '../src/ui/conclusions';
import { findTools, GROUPS, groupOf, groupsWith, type ToolName } from '../src/ui/groups';

test('equal troubles become one sentence', () => {
  expect(joinedTrouble('Kiln', 1, 'Waits for clay')).toBe('Kiln waits for clay');
  expect(joinedTrouble('Kiln', 3, 'Waits for clay')).toBe('3 kilns wait for clay');
  expect(joinedTrouble('Bakery', 2, 'Needs 12 workers')).toBe('2 bakeries need 12 workers each');
  expect(joinedTrouble('Food shop', 2, 'No street touches it')).toBe('2 food shops: no street touches it');
});

test('the note at the pointer says what goes and what comes', () => {
  expect(lossSays(17, ['food', 'watch'], 0)).toBe('17 homes lose food and the Watch post');
  expect(lossSays(1, ['water'], 2)).toBe('1 home loses water. 2 places lose the way to the gate');
  expect(lossSays(9, ['food', 'goods', 'watch', 'baths'], 0)).toBe(
    '9 homes lose food, pottery, the Watch post and more',
  );
  expect(lossSays(0, [], 0)).toBe('');
  const hut = { good: 'Pork', units: 100, land: 'oaks', store: { name: 'Granary', steps: 12 } };
  const forester = { name: 'Forester', tiles: 5, loses: true };
  expect(placeSays({ ...hut, shares: [forester] })).toBe(
    '100 pork a year. Takes 5 oaks from the forester. Granary 12 steps',
  );
  expect(placeSays({ ...hut, shares: [], store: { name: 'Granary' } })).toBe(
    '100 pork a year. No granary yet',
  );
  const boats = { good: 'Fish', units: 70, land: 'fish', store: hut.store };
  expect(placeSays({ ...boats, shares: [{ name: 'Landing', tiles: 9, loses: true }] })).toBe(
    '70 fish a year. Shares the fish with the landing. Granary 12 steps',
  );
});

test('names are counted as a person would', () => {
  expect(['Kiln', 'Bakery', 'Baths', 'Your house'].map((name) => countOf(name, 1))).toEqual([
    'a kiln',
    'a bakery',
    'a baths',
    'your house',
  ]);
  expect(countOf("Builders' yard", 2)).toBe("2 builders' yards");
  expect(listOf(['a', 'b', 'c'])).toBe('a, b and c');
});

test('the page "Town" says how much there is to do and what comes first', () => {
  const calm = { people: 60, things: 0, isPoor: false, isHungry: false };
  expect(townSays(calm)).toBe('Nothing needs you now.');
  expect(townSays({ ...calm, people: 0 })).toBe('Nobody lives here yet.');
  expect(townSays({ ...calm, things: 1, isHungry: true })).toBe('One thing needs you.');
  expect(townSays({ ...calm, things: 3, isHungry: true, isPoor: true })).toBe(
    '3 things need you. Food comes first.',
  );
  expect(townSays({ ...calm, things: 2, isPoor: true })).toBe('2 things need you. Money comes first.');
});

test('the page "People" names what stands still', () => {
  const town = { people: 60, short: 0, free: 0, still: [] };
  expect(peopleSay({ ...town, people: 0 })).toBe('Nobody lives here yet.');
  expect(peopleSay(town)).toBe('Everybody has work.');
  expect(peopleSay({ ...town, free: 5 })).toBe('5 hands are free.');
  expect(peopleSay({ ...town, short: 10, still: [['Kiln', 1]] })).toBe(
    '10 hands are missing. A kiln stands still.',
  );
  const two: [string, number][] = [
    ['Bakery', 1],
    ['Kiln', 2],
  ];
  expect(peopleSay({ ...town, short: 32, still: two })).toBe(
    '32 hands are missing. A bakery and 2 kilns stand still.',
  );
  expect(peopleSay({ ...town, short: 40, still: [...two, ['Baths', 1]] })).toBe(
    '40 hands are missing. 4 places stand still.',
  );
});

test('the page "Food" compares the food with the harvest', () => {
  const harvest: [number, number] = [6, 7];
  const say = (month: number, food: number, fields = true) =>
    foodSays({ people: 60, month, food, harvest: fields ? harvest : undefined });
  expect(say(2, 3)).toBe('Food for 3 months, until May. The harvest is in June.');
  expect(say(2, 6)).toBe('Food for 6 months, until August. That is after the harvest.');
  expect(say(11, 3)).toBe('Food for 3 months, until February. The harvest is in June.');
  expect(say(6, 1)).toBe('Food for 1 month, until July. The harvest comes in now.');
  expect(say(2, 0)).toBe('Less than a month of food remains. The harvest is in June.');
  expect(say(2, 3, false)).toBe('Food for 3 months, until May.');
  expect(say(2, 12)).toBe('Food for 12 months.');
  expect(say(2, 20)).toBe('Food for 20 months.');
  expect(foodSays({ people: 0, food: 0, month: 3 })).toBe('Nobody eats here yet.');
});

test('the pages about goods and money give one reason', () => {
  expect(goodsSay({ missing: ['Clay', 'Wood'], sold: 900, any: true })).toBe('Clay and wood are missing.');
  expect(goodsSay({ missing: [], sold: 900, any: true })).toBe('Trade brought 900 coins.');
  expect(goodsSay({ missing: [], sold: 0, any: true })).toBe('Nothing is sold yet.');
  expect(moneySays([['taxes', 80.4]], 80)).toBe('Up 80 coins in all.');
  expect(
    moneySays(
      [
        ['taxes', 300],
        ['wages', -500],
        ['building', -90],
      ],
      -290,
    ),
  ).toBe('Down 290 coins in all. Most went to wages.');
  expect(moneySays([], 0)).toBe('Income and spending match.');
  expect(
    homesWant(0, [
      ['Bread', 2],
      ['A shrine', 5],
    ]),
  ).toBe('5 want a shrine');
  expect(homesWant(1, [['Bread', 2]])).toBe('1 has no food');
});

test('the folded goals show the nearest date, and else the first big goal that needs work', () => {
  const goal = { main: false, now: 0, of: 8, state: 'open' as const };
  const people = { ...goal, id: 'people', main: true, due: 9 };
  const order = { ...goal, id: 'order', due: 7 };
  const debt = { ...goal, id: 'debt', due: 30 };
  const plain = { ...goal, id: 'plain', main: true };
  expect(nearestGoal([people, order])?.id).toBe('order');
  expect(nearestGoal([people, { ...order, state: 'lost' as const }])?.id).toBe('people');
  expect(nearestGoal([plain, debt])?.id).toBe('plain');
  expect(nearestGoal([plain, { ...debt, due: 4 }])?.id).toBe('debt');
  expect(nearestGoal([{ ...plain, state: 'done' as const }])).toBeUndefined();
});

test('each tool has one group, and the order never changes', () => {
  const all = GROUPS.flatMap(({ tools, more = [] }) => [...tools, ...more]);
  expect(new Set(all).size).toBe(all.length);
  // These stand on the map from the start.
  // Large works have rules but no tools until the free play switch opens.
  const fixed: Kind[] = ['family', 'conduit'];
  if (!MODES.freePlay.bigTown) fixed.push(...LARGE_BUILDINGS);
  if (!MODES.freePlay.stone) fixed.push('quarry');
  if (!MODES.freePlay.theatre) fixed.push('theatre');
  if (!MODES.freePlay.coin) fixed.push('mint');
  const lost = (Object.keys(BUILDINGS) as Kind[]).filter((kind) => !fixed.includes(kind) && !groupOf(kind));
  expect(lost).toEqual([]);
  expect(groupsWith(['kiln', 'street', 'claypit']).map(({ tools }) => tools)).toEqual([
    ['street'],
    ['claypit', 'kiln'],
  ]);
});

test('the search puts the best name first', () => {
  const tools: ToolName[] = GROUPS.flatMap((group) => (group.name === 'gardens' ? [] : group.tools));
  const names: Record<string, string> = {
    ...BUILDING_NAMES,
    ...FIELD_NAMES,
    street: 'Street',
    round: 'Draw a round',
    field: 'Fields',
  };
  const find = (words: string) => findTools(words, tools, (tool) => names[tool]);
  expect(find('gra')).toEqual(['granary']);
  expect(find('ST').slice(0, 2)).toEqual(['street', 'store']);
  expect(find('shop')).toEqual(['food', 'goods']);
  expect(find('water')).toEqual(['pump', 'well', 'fountain', 'aqueduct', 'baths', 'largeBaths']);
  expect(find(' ')).toEqual(tools);
  expect(find('zzz')).toEqual([]);
});

// The names that a player gives to his family and his town.
import { expect, test } from 'bun:test';
import { RIVER_MOUTH } from '../src/data/maps';
import { RANK_CARDS } from '../src/data/text';
import { annalWords } from '../src/sim/annals';
import { freeCards, mapWords } from '../src/sim/freePlay';
import { cleanName, namesFrom } from '../src/sim/names';
import { loadTown, saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';

test('a name keeps its letters, accents, spaces, apostrophes and hyphens, and at most 18 of them', () => {
  for (const [typed, name] of [
    ['Appuleius', 'Appuleius'],
    ['  Willow   Ford  ', 'Willow Ford'],
    ["L'Aquila", "L'Aquila"],
    ['Città-Nova', 'Città-Nova'],
    ['Città', 'Città'],
    ['Εύβοια', 'Εύβοια'],
    ['-- Roma --', 'Roma'],
    ['Rome 2', 'Rome'],
    ['<b onclick="x">Rome</b>', 'b onclick x Rome b'],
    ['Tiberius Claudius Nero', 'Tiberius Claudius'],
    ['ab cdefghijklmnopq rst', 'ab cdefghijklmnopq'],
    ['123 !?', ''],
    ['', ''],
  ])
    expect(cleanName(typed)).toBe(name);
  expect([...cleanName('ä'.repeat(40))]).toHaveLength(18);
  // Whoever cleans a name twice has the same name.
  for (const typed of ["O'' Brien", 'a- -b', "d'-Or"])
    expect(cleanName(cleanName(typed))).toBe(cleanName(typed));
});
test('a town without names is saved as it always was, and Vibius is no name to remember', () => {
  expect(namesFrom('', ' ')).toBeUndefined();
  expect(namesFrom('Vibius', '')).toBeUndefined();
  expect(namesFrom('Norbanus', '')).toEqual({ family: 'Norbanus' });
  expect(namesFrom('Vibius', 'Willow Ford')).toEqual({ town: 'Willow Ford' });
});
test('the names are in the save, on the first card and in the words of the land', () => {
  const t = new Town(RIVER_MOUTH);
  expect(mapWords(t).name).toBe('The river mouth, near Pisae');
  t.state.freePlay!.names = namesFrom('Statilius', 'Willow Ford');
  const { town } = loadTown(saveTown(t));
  expect(town!.state.freePlay!.names).toEqual({ family: 'Statilius', town: 'Willow Ford' });
  expect(mapWords(town!).name).toBe('Willow Ford');
  expect(freeCards(town!)[0]).toStartWith('You are Statilius Hilarus,');
});
test('a save with something else in the place of a name does not open', () => {
  for (const names of [
    {},
    [],
    'Rome',
    { town: '' },
    { town: '<img src=x>' },
    { town: 'Rome\n' },
    { town: 'x'.repeat(19) },
    { town: 5 },
    { town: 'Rome', rank: 'king' },
  ]) {
    const t = new Town(RIVER_MOUTH);
    Object.assign(t.state.freePlay!, { names });
    expect([names, loadTown(saveTown(t)).town]).toEqual([names, null]);
  }
});

test('the book of the years and the stone at the gate know both names', () => {
  const quiet = (family?: string) => annalWords({ line: 'quietNames', year: -20 }, {}, family);
  expect(quiet()).toStartWith('Three girls were called Vibia this year.');
  expect(quiet('Statilius')).toStartWith('Three girls were called Statilia this year.');
  expect(quiet('Norbanus')).toStartWith('Three girls were called Norbana this year.');
  expect(quiet('Città')).toStartWith('Three children were called Città this year.');
  expect(RANK_CARDS.vicus.say('Pisae')).toStartWith('I put our name on a stone');
  expect(RANK_CARDS.vicus.say('Pisae', 'Willow Ford')).toStartWith('I put Willow Ford on a stone');
});

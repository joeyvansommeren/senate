// Which picture of the north stands in the place of one of Italy. The whole game keeps the names of Italy, and art.ts asks here for a town
// in the north. People there are Romans: they build Roman homes and wear what they wear at home. Only the large farm with its roof of
// reed, the brewhouse and a tree that falls are of this land. See docs/plan/44-the-pictures-of-the-north.md.
import type { NorthThing } from '../data/text/northCards';

const OWN: [RegExp, string][] = [
  [/^brewhouse_/, 'nbrewhouse_'],
  // It has one picture for work, rest and winter.
  [/^farmhouse_\d_/, 'nlong_1_'],
  [/^fallingoak_/, 'nfalling_'],
];
const find = (name: string) => {
  const [names, own] = OWN.find(([names]) => names.test(name)) ?? [];
  return names ? name.replace(names, own!) : name;
};

/** The card of a tree or an animal. A young tree and a grove have their kind behind the season. */
const THINGS: [RegExp, NorthThing][] = [
  [/^(alder|nyoung_\d_1|ngrove_\d_2)_/, 'alder'],
  [/^(noak|nyoung_\d_2)_/, 'northernOak'],
  [/^(beech|nyoung|ngrove|nedge)_/, 'beech'],
  [/^nwillow_/, 'willow'],
  [/^nhazel_/, 'hazel'],
  [/^Pn(cow[ABC]|calf)_/, 'cow'],
  [/^Pngoose[ABC]_/, 'goose'],
  [/^Pnbeaver_/, 'beaver'],
];
export const thingOf = (name: string) => THINGS.find(([names]) => names.test(name))?.[1];

const known = new Map<string, string>();
/** Asked many times for each picture of the game, so it remembers. A name of the north stays as it is. */
export function northName(name: string): string {
  let found = known.get(name);
  if (found === undefined) {
    found = find(name);
    known.set(name, found);
  }
  return found;
}

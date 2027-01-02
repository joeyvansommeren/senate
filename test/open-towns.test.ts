// On the website the pictures of a town may take minutes. Nothing may change in the storage before they are here: isPainted() in
// src/ui/late.ts. These are all the ways in which a town comes on the screen. Who adds one says here how it waits, and adds it to
// "saves" in tools/check-small.ts when it can replace or move a save.
import { expect, test } from 'bun:test';

const WAYS: Record<string, string> = {
  newGame: 'askFresh() waits, and then compares the save with the one in its question',
  newScenario: 'askFresh() waits, and then compares the save with the one in its question',
  newFreePlay: 'foundTown() waits. A town of free play takes an empty place',
  goOnIn: 'goOnWith(), goBack() and playHere() wait and read the save again. openPlace: see disk.ts',
  goOnInto: 'next-episode waits before it writes the end, and play-episode in askFresh()',
  enterNext:
    'waits for the town behind the door of a saga. In another place than that of the town on the screen askFresh() waits and asks',
  askEpisodeAgain: 'askFresh() waits, and then compares the save with the one in its question',
  playFree: 'waits for the copy. It takes an empty place, and the town of the saga keeps its own',
  'to-january': 'waits, and looks if another window wrote the save',
  toTitle: 'writes nothing, and shows the village until the pictures of the town are here',
  open: 'only for automatic checks',
};
/** The name of the function or of the action in which each of these calls stands. */
function callers(source: string, call: RegExp) {
  const found = new Set<string>();
  let inside = '';
  for (const line of source.split('\n')) {
    inside = /^(?:async )?function (\w+)/.exec(line)?.[1] ?? /^ {2}'?([\w-]+)'?: /.exec(line)?.[1] ?? inside;
    if (call.test(line) && !line.startsWith('function')) found.add(inside);
  }
  return [...found].sort();
}
const main = await Bun.file('src/ui/main.ts').text();

test('every way to open a town is known, and says how it waits for its pictures', async () => {
  expect(callers(main, /\benter\(/)).toEqual(Object.keys(WAYS).sort());
  expect(callers(main, /\bgoOnIn\(/)).toEqual(['goBack', 'goOnWith', 'openPlace', 'playHere']);
  expect(callers(main, /\bgoOnInto\(/)).toEqual(['next-episode', 'play-episode']);
  expect(callers(main, /\bnewFreePlay\(/)).toEqual(['foundTown', 'open']);
  for (const one of await Array.fromAsync(new Bun.Glob('src/ui/**/*.ts').scan()))
    if (one !== 'src/ui/main.ts' && one !== 'src/ui/disk.ts')
      expect(await Bun.file(one).text(), one).not.toMatch(/commands\.openPlace\(|game\.town = (?!town;)/);
});

test('in each of them the wait stands before the first change of a save', async () => {
  const bodyOf = (source: string, start: string) => {
    const from = source.indexOf(start);
    if (from < 0) throw new Error(`${start} is gone`);
    return source.slice(from, source.indexOf('\n}', from));
  };
  const first = (body: string, writes: RegExp) => {
    const wait = body.indexOf('isPainted(');
    expect(wait).toBeGreaterThan(0);
    expect(wait).toBeLessThan(body.search(writes));
  };
  first(bodyOf(main, 'function foundTown('), /newFreePlay\(/);
  first(bodyOf(main, 'function goOnWith('), /playsNow\(/);
  first(main.slice(main.indexOf('  openPlace: (')), /playsNow\(/);
  expect(bodyOf(main, 'function enterNext(')).toContain('isPainted(next, go) && begin()');
  first(bodyOf(main, 'function playFree('), /claimSave\(|save\(\)/);
  first(bodyOf(main, 'async function goBack('), /goOnHere\(|playsNow\(/);
  first(bodyOf(main, 'async function playHere('), /playsNow\(|leaveAside\(|goOnHere\(/);
  first(main.slice(main.indexOf("'to-january'")), /passSave\(/);
  const next = main.slice(main.indexOf("'next-episode'"));
  first(next, /write\(endSave/);
  first(bodyOf(await Bun.file('src/ui/title.ts').text(), 'export function askFresh('), /begin\(\);/);
  first(bodyOf(await Bun.file('src/ui/disk.ts').text(), 'async function openOne('), /goInto\(row/);
});

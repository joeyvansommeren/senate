// A player calls his town, his family and his streets what he likes, also after a good. Then the town still opens.
import { expect, test } from 'bun:test';
import { ALL_GOODS } from '../src/data/goods';
import { MONTH } from '../src/data/year';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import { packedTowns } from './released-towns';

const WORDS = [...ALL_GOODS, 'brickyard', 'brewhouse', 'farmhouse', 'quarry'];
/** The same town with this word wherever a player writes one. */
function named(t: Town, word: string) {
  const free = t.state.freePlay!;
  free.names = { town: word, family: word };
  free.districts = [{ name: word, tiles: [t.map.start[2]] }];
  return loadTown(saveTown(t)).town;
}

const read = async (name: string) => {
  const zipped = new Uint8Array(await Bun.file(new URL(`./fixtures/${name}`, import.meta.url)).arrayBuffer());
  return new TextDecoder().decode(Bun.gunzipSync(zipped));
};

test('a town, a family and a street may have the name of any good, in old and in new towns', async () => {
  const old = loadTown(await read('farm-ferry-save.json.gz')).town!;
  expect(old.state.freePlay!.barley).toBeUndefined();
  const packed = (await packedTowns())
    .filter(({ name }) => !name.includes('month 9'))
    .filter((_, i) => i % 9 === 0);
  const towns = [old, ...packed.map(({ save }) => loadTown(JSON.stringify(save)).town!)];
  for (const [i, t] of towns.entries())
    for (const word of i ? ['barley', 'beer', 'brick', 'marble', 'salt', 'sauce'] : WORDS)
      expect([i, word, named(t, word) !== null]).toEqual([i, word, true]);
  const again = named(old, 'barley')!;
  for (let n = 0; n < MONTH; n++) again.step();
  expect(loadTown(saveTown(again)).town).not.toBeNull();
}, 60000);

test('a good that the town does not know is still found, in a field name and in a field', async () => {
  const text = await read('farm-ferry-save.json.gz');
  for (const change of [
    (t: Town) => Object.assign(t.state.blds[0].stock, { barley: 1 }),
    (t: Town) => Object.assign(t.state.walkers[0] ?? t.state.blds[0], { carry: 'beer' }),
    (t: Town) => Object.assign(t.state.blds[0].stock, { brick: 1 }),
  ]) {
    const t = loadTown(text).town!;
    change(t);
    expect(loadTown(saveTown(t)).town).toBeNull();
  }
});

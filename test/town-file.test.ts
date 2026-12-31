// The file with towns on the disk: whatever happened to it, either everything comes back or nothing does.
import { expect, test } from 'bun:test';
import { VALLEY } from '../src/data/maps';
import { saveTown } from '../src/sim/save';
import { Town } from '../src/sim/town';
import { packTowns, type TownFile, townGroups, unpackTowns } from '../src/ui/townFile';
import { varied } from './players/starts';

/** The first pieces of a JPEG of this size, and then something that is only for us. */
const picture = (text: string, width = 1200, height = 750) =>
  new Blob(
    [
      new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc0, 0, 11, 8, height >> 8, height & 255]),
      new Uint8Array([width >> 8, width & 255, 1, 1, 17, 0]),
      text,
    ],
    { type: 'image/jpeg' },
  );
const FILE: TownFile = {
  towns: [
    {
      saves: [
        { name: 'free-river-mouth', text: '{"version":2,"name":"Città · 川"}' },
        { name: 'january-river-mouth', text: '{"version":99}' },
      ],
      pictures: [
        { year: -27, tick: 5, rank: 2, picture: picture('large'), small: picture('small') },
        { year: -26, picture: picture('large again'), small: picture('', 144, 90) },
      ],
    },
    { saves: [{ name: 'game', text: 'not even a save' }], pictures: [], lacksPictures: true },
  ],
  marks: { 'plate-1': '[true,false,true]', 'best-creditor': '{"coins":3}' },
};
const bytesOf = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())];
const same = async (file: TownFile) => ({
  ...file,
  towns: await Promise.all(
    file.towns.map(async ({ saves, pictures }) => ({
      saves,
      pictures: await Promise.all(
        pictures.map(async (one) => ({
          ...one,
          picture: [one.picture.type, ...(await bytesOf(one.picture))],
          small: await bytesOf(one.small),
        })),
      ),
    })),
  ),
});

test('towns, pictures and lamps come back as they were, also a save that this version cannot read', async () => {
  const found = await unpackTowns(await packTowns(FILE));
  expect(typeof found).toBe('object');
  expect(await same(found as TownFile)).toEqual(await same(FILE));
});

test('a file that becomes unreadable before the first line gives a problem, not an exception', async () => {
  class LostFile extends Blob {
    override slice(): Blob {
      throw new Error('gone');
    }
  }
  expect(await unpackTowns(new LostFile())).toBe('broken');
});

test('a damaged version or a longer header cannot pass as a town file', async () => {
  const text = await (await packTowns({ towns: [], marks: {} })).text();
  for (const bad of ['zero', '0', '-1', '1.0', ''])
    expect(await unpackTowns(new Blob([text.replace('towns 1 ', `towns ${bad} `)]))).toBe('broken');
  expect(await unpackTowns(new Blob([text.replace('\n', ' more\n')]))).toBe('broken');
});
test('a file that is cut anywhere, or has one other letter, gives nothing at all', async () => {
  const bytes = new Uint8Array(await (await packTowns(FILE)).arrayBuffer());
  for (let length = 0; length < bytes.length; length++)
    expect([length, typeof (await unpackTowns(new Blob([bytes.slice(0, length)])))]).toEqual([
      length,
      'string',
    ]);
  for (let at = 0; at < bytes.length; at++) {
    const other = bytes.slice();
    other[at] ^= 1;
    const found = await unpackTowns(new Blob([other]));
    // The number of the version may only become a smaller one, and then the same rules read it.
    if (typeof found !== 'string') expect(String.fromCharCode(...bytes.slice(0, at))).toBe('senate-towns ');
  }
});
test('another file, a newer one and a wild one each say what they are', async () => {
  const text = await (await packTowns({ towns: [], marks: {} })).text();
  expect(await unpackTowns(new Blob(['PNG and so on']))).toBe('other');
  expect(await unpackTowns(new Blob([]))).toBe('other');
  expect(await unpackTowns(new Blob([text.replace('towns 1', 'towns 2')]))).toBe('version');
  expect(await unpackTowns(new Blob(['senate-towns 1 999999999999 0\n{}']))).toBe('broken');
  const wrong = async (town: Partial<TownFile['towns'][number]>) =>
    expect(
      await unpackTowns(await packTowns({ towns: [{ saves: [], pictures: [], ...town }], marks: {} })),
    ).toBe('broken');
  const good = picture('');
  for (const bad of [
    new Blob(['<svg/>'], { type: 'image/svg+xml' }),
    picture('', 30000, 30000),
    picture('', 0, 9),
  ]) {
    await wrong({ pictures: [{ year: 1, picture: bad, small: good }] });
    await wrong({ pictures: [{ year: 1, picture: good, small: bad }] });
  }
  await wrong({
    pictures: [
      { year: 1, picture: good, small: good },
      { year: 1, picture: good, small: good },
    ],
  });
  await wrong({
    saves: [
      { name: 'game', text: 'a' },
      { name: 'game', text: 'b' },
    ],
  });
  await wrong({ saves: Array.from({ length: 99 }, (_, i) => ({ name: `${i}`, text: '' })) });
  expect(await unpackTowns(new Blob([await packTowns(FILE), 'and more']))).toBe('broken');
  const marks = { 'save-game': 'x', settings: '{}', 'plate-1': '[true]' };
  expect(await unpackTowns(await packTowns({ towns: [], marks }))).toEqual({
    towns: [],
    marks: { 'plate-1': '[true]' },
  });
});

test('each file from Keep all opens, even when the 61st town shares the same map', async () => {
  const towns = Array.from({ length: 61 }, (_, i) => {
    const town = varied(new Town(VALLEY, 'freePlay'), i);
    const text = saveTown(town, { town: String(i + 1), revision: 1, waiting: [] });
    return { saves: [{ name: 'free-arretium-open', text }], pictures: [] };
  });
  const { marks } = FILE;
  expect(await unpackTowns(await packTowns({ towns, marks }))).toBe('broken');
  const opened = [];
  for (const group of townGroups(towns)) {
    const read = await unpackTowns(await packTowns({ towns: group, marks }));
    if (typeof read === 'string') throw new Error(read);
    expect(read.marks).toEqual(marks);
    opened.push(...read.towns);
  }
  expect(opened).toEqual(towns);
  expect(townGroups(towns.slice(0, 60))).toHaveLength(1);
  expect(townGroups(towns)).toHaveLength(2);
});

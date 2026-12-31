import { expect, test } from 'bun:test';
import master from '../art/detail_palette256.json';
import palette from '../art/out/palette.json';
import roofs from '../art/out/roofs.json';
import kinds from '../art/out/sheets.json';
import table from '../art/out/sprites.json';
import roofGrid from '../art/roof_grid.json';
import { sheetFiles } from '../tools/sheets';

test('sheet numbers stay in order after the tenth sheet, even if the table is shuffled', () => {
  const rows = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`test${i}`, [11 - i]]));
  const files = sheetFiles(rows);
  expect(files[2]).toBe('sheet2.webp');
  expect(files[10]).toBe('sheet10.webp');
  expect(() => sheetFiles({ first: [0], last: [2] })).toThrow('Missing sheet 1');
});

test('each packed picture fits in its sheet, and every sheet has its theme', async () => {
  const sizes = await Promise.all(
    sheetFiles(table).map(async (name) => {
      const header = new DataView(await Bun.file(`art/out/${name}`).slice(0, 25).arrayBuffer());
      // A WebP without loss: "VP8L", and then 14 bits for each side less one.
      if (header.getUint32(12) !== 0x5650384c) throw new Error(`${name} has lost something`);
      const sides = header.getUint32(21, true);
      return [(sides & 0x3fff) + 1, ((sides >> 14) & 0x3fff) + 1];
    }),
  );
  expect(kinds.length).toBe(sizes.length);
  for (const [name, [sheet, x, y, w, h]] of Object.entries(table)) {
    const [width, height] = sizes[sheet];
    if (x < 0 || y < 0 || w < 1 || h < 1 || x + w > width || y + h > height)
      throw new Error(`${name} falls outside sheet ${sheet}`);
  }
});

test('the ground is no picture: the page draws it', () => {
  // A pack from before brings it back, and a whole megabyte with it. art/README.md says how to pack it again.
  expect(Object.keys(table)).not.toContain('land');
});

test('the picture of the roofs belongs to these sheets', async () => {
  // Who packs the sheets again moves the pictures on them. Then art/roofs.py has to run again too.
  const file = Bun.file(new URL('../art/out/sprites.json', import.meta.url).pathname);
  expect(Bun.hash.crc32(await file.arrayBuffer())).toBe(roofs.sprites);
});

test('packing keeps the same 2 by 2 snow squares relative to each building', () => {
  for (const [name, grid] of Object.entries(roofGrid)) {
    const [, x, y, , , ax, ay] = table[name as keyof typeof table];
    expect([(x + ax) & 1, (y + ay) & 1], name).toEqual(grid);
  }
});

test('the packed palette preserves all 256 byte values including the clear pixel and two shadows', () => {
  expect(palette).toEqual(master);
  expect(new Set(palette.map((rgba) => rgba.join(','))).size).toBe(256);
  expect(palette.filter((rgba) => rgba[3] < 255)).toEqual([
    [0, 0, 0, 0],
    [38, 30, 44, 92],
    [38, 30, 44, 40],
  ]);
});

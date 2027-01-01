// The page carries its code and its pictures as text, and works out the patterns of the rocks itself.
import { expect, test } from 'bun:test';
import table from '../art/out/sprites.json';
import { fromText, toText } from '../src/boot/bytes';
import { makeGroundNoise, makeNoises, PATCH } from '../src/view/groundNoise';
import {
  groundSheet,
  loadGroundPatches,
  makePatch,
  PATCH_NAMES,
  patchNumbers,
  SHEET,
} from '../src/view/groundPatches';
import { makeFace } from '../src/view/rockPatterns';
import { FACE_KINDS } from '../src/view/rockSizes';
import { COMPLETE, FIRST_VISIT, weigh } from '../tools/pageSize';
import { sheetFiles } from '../tools/sheets';

/** Numbers that look like chance, and always the same ones. */
const someBytes = (size: number) => Uint8Array.from({ length: size }, (_, i) => (i * i * 31 + i * 7) >> 3);

test('bytes come back from the text of the page, whatever they are', () => {
  for (let size = 0; size < 40; size++) {
    for (const bytes of [someBytes(size), new Uint8Array(size), new Uint8Array(size).fill(255)])
      expect(fromText(toText(bytes), size)).toEqual(bytes);
    // 13 and 60 in all places of seven bits.
    for (const byte of [13, 26, 52, 60, 104, 120, 208, 240]) {
      const bytes = new Uint8Array(size).fill(byte);
      expect(fromText(toText(bytes), size)).toEqual(bytes);
    }
  }
});

test('the text of a real sheet survives a page: no 0, no carriage return, no "<", and a seventh more', async () => {
  const bytes = await Bun.file(`art/out/${sheetFiles(table).at(-1)}`).bytes();
  const text = toText(bytes);
  for (const never of ['\0', '\r', '<']) expect(text.includes(never)).toBe(false);
  // The way through the file: letters to UTF-8 and back.
  const read = new TextDecoder().decode(new TextEncoder().encode(text));
  expect(Bun.hash(fromText(read, bytes.length))).toBe(Bun.hash(bytes));
  expect(Buffer.byteLength(text) / bytes.length).toBeLessThan(1.15);
});

test('the patterns of the rocks are the same on every computer', () => {
  // If you wanted another look, take over the new numbers.
  const sums = FACE_KINDS.map((_, i) => Bun.hash.crc32(makeFace(i)));
  expect(sums).toEqual([
    264890443, 3051616761, 2834207680, 991477478, 2869075412, 2711456499, 739095770, 3911102198,
  ]);
});

test('the noise of the ground is the same on every computer, and holds each number equally often', () => {
  const noises = makeNoises();
  // Ripple, wave, cloud and grain. Only the river uses the shorter ripples.
  expect(noises.map((numbers) => Bun.hash.crc32(numbers))).toEqual([
    147371205, 3711141836, 2504284503, 33717639,
  ]);
  for (const numbers of noises) {
    const often = new Array<number>(16).fill(0);
    for (const number of numbers) often[number]++;
    for (const count of often) expect(count / (PATCH * PATCH)).toBeCloseTo(1 / 16, 2);
  }
  const { noise, chances } = makeGroundNoise();
  noises.forEach((numbers, colour) => {
    for (let i = 0; i < numbers.length; i += 231) expect(noise[i * 4 + colour]).toBe(numbers[i] * 17);
  });
  expect(chances.length).toBe(PATCH * PATCH * 3 * 4);
});

test('the patches of the ground are the same on every computer, and the book finds each one again', async () => {
  const patches = PATCH_NAMES.map((_, i) => makePatch(i));
  // Each number pins the pattern before the game applies seasonal colours.
  expect(Object.fromEntries(patches.map((numbers, i) => [PATCH_NAMES[i], Bun.hash.crc32(numbers)]))).toEqual({
    plain: 3655747664,
    lush: 2579348755,
    meadow: 3462966162,
    dry: 2478602633,
    trodden: 4249221948,
    marsh: 3936475862,
    sand: 2367279771,
    wood: 4234369244,
    earth: 15103882,
    gravel: 3568790041,
    pave: 2602536277,
    clay: 2062540319,
    farmland: 3029760385,
    mud: 3572847174,
    bed: 4050272886,
    dressed: 2339647473,
  });
  const alone = PATCH_NAMES.map((_, i) => patchNumbers(i));
  await loadGroundPatches();
  expect(PATCH_NAMES.map((_, i) => patchNumbers(i))).toEqual(alone);
  expect(alone).toEqual(patches);
  // Two four-bit numbers fit in each byte. Both sides fit the smallest WebGL 2 texture limit.
  expect(groundSheet().byteLength).toBe((PATCH * PATCH * PATCH_NAMES.length) / 2);
  expect(Math.max(SHEET.width, SHEET.height)).toBeLessThanOrEqual(2048);
});

test('each form of the game has a budget, with a warning before its end', () => {
  for (const [budget, warns, most] of [
    [COMPLETE, 56_000_000, 64_000_000],
    [FIRST_VISIT, 7_000_000, 8_000_000],
  ] as const) {
    expect(weigh(budget, warns - 1)).toBeUndefined();
    expect(weigh(budget, warns)).toContain(budget.name);
    expect(weigh(budget, most - 1)).toBeDefined();
    expect(() => weigh(budget, most)).toThrow('must stay below');
  }
});

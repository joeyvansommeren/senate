import { describe, expect, test } from 'bun:test';
import { PEAK_DB, type SoundName, VARIANTS } from '../src/data/sounds';
import {
  fireInParts,
  fireLoop,
  fullness,
  murmurInParts,
  murmurLoop,
  riverInParts,
  riverLoop,
  windInParts,
  windLoop,
} from '../src/ui/soundBed';
import { fromDb, seeded } from '../src/ui/soundDsp';
import { effect, effectInParts } from '../src/ui/soundHits';

const names = Object.keys(PEAK_DB) as SoundName[];

describe('sound', () => {
  test('every effect starts and ends at silence and stays under -14 dB', () => {
    for (const name of names) {
      const random = seeded(1);
      for (let i = 0; i < VARIANTS; i++) {
        const data = effect(name, random);
        expect(Math.abs(data[0]!)).toBeLessThan(0.001);
        expect(Math.abs(data.at(-1)!)).toBeLessThan(0.001);
        expect(data.every(Number.isFinite)).toBe(true);
      }
      expect(fromDb(PEAK_DB[name])).toBeLessThan(fromDb(-14));
    }
  });

  test('the variants of a hand sound are not the same', () => {
    for (const name of ['place', 'street', 'remove'] as const) {
      const random = seeded(1);
      const made = new Set(Array.from({ length: VARIANTS }, () => effect(name, random).slice(0, 400).join()));
      expect(made.size).toBe(VARIANTS);
    }
  });

  test('a loop has no jump where its end meets its start', () => {
    for (const loop of [windLoop, riverLoop, murmurLoop, fireLoop]) {
      const data = loop(4, seeded(2));
      let most = 0;
      for (let i = 1; i < data.length; i++) most = Math.max(most, Math.abs(data[i]! - data[i - 1]!));
      expect(Math.abs(data[0]! - data.at(-1)!)).toBeLessThan(most / 2);
    }
  });

  test('a long sound is made in many parts, and is the same sound', () => {
    const partsOf = (work: Generator<void, Float32Array>) => {
      let parts = 1;
      for (let next = work.next(); ; next = work.next(), parts++)
        if (next.done) return [parts, next.value] as const;
    };
    for (const [inParts, atOnce, least] of [
      [windInParts, windLoop, 5],
      [riverInParts, riverLoop, 5],
      [murmurInParts, murmurLoop, 20],
      [fireInParts, fireLoop, 5],
    ] as const) {
      const [parts, data] = partsOf(inParts(4, seeded(2)));
      expect(parts).toBeGreaterThanOrEqual(least);
      expect(data).toEqual(atOnce(4, seeded(2)));
    }
    const [parts, end] = partsOf(effectInParts('end', seeded(1)));
    expect(parts).toBeGreaterThan(3);
    expect(end).toEqual(effect('end', seeded(1)));
  });

  test('an empty screen has no river, no murmur and no fire', () => {
    expect(fullness({ people: 0, river: 0, kilns: 0 })).toEqual({ river: 0, murmur: 0, fire: 0 });
    expect(fullness({ people: 1000, river: 500, kilns: 9 })).toEqual({ river: 1, murmur: 1, fire: 1 });
  });
});

// The quiet background: wind, river, murmur, kiln fire and birds.
// The long ones are loops with no seam, scaled to the same average loudness.
import { FIRE, MURMUR, RIVER } from '../data/sounds';
import {
  between,
  closeLoop,
  fadeEnds,
  filter,
  finish,
  type InParts,
  mixAround,
  noise,
  pitchBetween,
  RATE,
  type Random,
  samples,
  scaleToPeak,
  scaleToRms,
} from './soundDsp';

/** Makes a loop of so many seconds. */
export type LoopMaker = (seconds: number, random: Random) => InParts<Float32Array>;
const atOnce =
  (make: LoopMaker) =>
  (seconds: number, random: Random): Float32Array =>
    finish(make(seconds, random));

export function* windInParts(seconds: number, random: Random): InParts<Float32Array> {
  const raw = noise(samples(seconds + 2), random);
  yield;
  // Twice through a low filter gives air, not hiss. The high filter removes rumble.
  filter(raw, 'low', 500, 0.6);
  yield;
  filter(raw, 'low', 900, 0.6);
  yield;
  filter(raw, 'high', 90);
  yield;
  return scaleToRms(closeLoop(raw, samples(2)));
}

const GRAINS_IN_PART = 100;
/** A small river: very many short drops of filtered noise, with many small bubbles. */
export function* riverInParts(seconds: number, random: Random): InParts<Float32Array> {
  const out = new Float32Array(samples(seconds));
  // The low water and the high water come in their own slow waves, so the sound seems to run.
  const low = waves(out.length, [3, 7, 13], 0.3, random);
  const high = waves(out.length, [5, 11, 19], 0.3, random);
  for (let i = 0; i < seconds * RIVER.grainsPerSecond; i++) {
    const at = Math.floor(random() * out.length);
    const length = samples(between(random, RIVER.grainSeconds));
    const hz = pitchBetween(random, RIVER.grainHz);
    const grain = filter(noise(length, random), 'band', hz, 3 + random() * 4);
    for (let j = 0; j < length; j++) grain[j]! *= Math.sin((Math.PI * j) / length) ** 2;
    const flow = hz < 800 ? low(at) : high(at);
    mixAround(out, grain, at, flow * (0.3 + random() ** 2 * 0.7) * (700 / hz) ** 0.5);
    if (i % GRAINS_IN_PART === 0) yield;
  }
  for (let i = 0; i < seconds * RIVER.bubblesPerSecond; i++) {
    const at = Math.floor(random() * out.length);
    mixAround(out, bubble(random), at, low(at));
  }
  yield;
  return scaleToRms(yield* filterLoop(out, [['low', RIVER.dullHz]]));
}

/** Slow swells around 1. Whole waves in one loop, so that the end meets the start. */
function waves(length: number, counts: number[], depth: number, random: Random) {
  const parts = counts.map((n) => ({ n, shift: random() * 6.283 }));
  return (i: number) =>
    Math.max(
      0.15,
      1 + parts.reduce((sum, w) => sum + depth * Math.sin((6.283 * w.n * i) / length + w.shift), 0),
    );
}

/** Filters two turns of a loop and keeps the second, so that the filter does not leave a seam. */
function* filterLoop(loop: Float32Array, steps: [kind: 'low' | 'high', hz: number][]): InParts<Float32Array> {
  const twice = new Float32Array(loop.length * 2);
  twice.set(loop);
  twice.set(loop, loop.length);
  for (const [kind, hz] of steps) {
    filter(twice, kind, hz);
    yield;
  }
  return twice.slice(loop.length);
}

/** A bubble rises in pitch while it dies. */
function bubble(random: Random): Float32Array {
  const out = new Float32Array(samples(between(random, [0.02, 0.05])));
  const hz = pitchBetween(random, [300, 1000]);
  const loud = 0.05 + random() * 0.1;
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length;
    phase += (6.283 * hz * (1 + 0.5 * t)) / RATE;
    out[i] = loud * Math.sin(phase) * Math.sin(Math.PI * t) ** 2;
  }
  return out;
}

const SWELL_IN_PART = 40_000;
/**
 * Far people: many speakers who each say short syllables and then keep quiet. A syllable is noise in a
 * broad band, never a steady tone, so that no voice and no word comes out.
 */
export function* murmurInParts(seconds: number, random: Random): InParts<Float32Array> {
  const out = new Float32Array(samples(seconds));
  for (let speaker = 0; speaker < MURMUR.speakers; speaker++) {
    const home = pitchBetween(random, MURMUR.toneHz);
    const near = 0.4 + random() * 0.6;
    const end = seconds + random() * seconds;
    let t = end - seconds;
    while (t < end) {
      for (let left = 2 + Math.floor(random() * 7); left > 0 && t < end; left--) {
        const length = between(random, MURMUR.syllableSeconds);
        const loud = near * (0.4 + random() * 0.6);
        const part = syllable(length, home * (0.7 + random() * 0.7), random);
        mixAround(out, part, samples(t), loud);
        const open = syllable(length, pitchBetween(random, MURMUR.openHz), random);
        mixAround(out, open, samples(t), loud * random() * 0.6);
        t += length * (0.7 + random() * 0.3);
      }
      t += between(random, MURMUR.pauseSeconds);
      yield;
    }
  }
  // The whole crowd also rises and falls, as talk does.
  const swell = waves(out.length, [4, 9, 23], 0.2, random);
  for (let i = 0; i < out.length; i++) {
    out[i]! *= swell(i);
    if (i % SWELL_IN_PART === 0) yield;
  }
  return scaleToRms(
    yield* filterLoop(out, [
      ['low', MURMUR.farHz],
      ['low', MURMUR.farHz * 1.6],
      ['high', 210],
    ]),
  );
}

/** A swell of noise in one broad band. */
function syllable(seconds: number, hz: number, random: Random): Float32Array {
  const out = filter(noise(samples(seconds), random), 'band', hz, 1.6 + random() * 1.2);
  for (let i = 0; i < out.length; i++) out[i]! *= Math.sin((Math.PI * i) / out.length) ** 2;
  return out;
}

/** The draught of a kiln: a low, unsteady rumble. */
export function* fireInParts(seconds: number, random: Random): InParts<Float32Array> {
  const raw = noise(samples(seconds + 1), random);
  yield;
  filter(raw, 'low', 190);
  yield;
  filter(raw, 'low', 320);
  yield;
  filter(raw, 'high', 70);
  yield;
  const out = closeLoop(raw, samples(1));
  const waves = [5, 17, 41].map((n) => ({ n: Math.round((n * seconds) / 8), shift: random() * 6.283 }));
  for (let i = 0; i < out.length; i++) {
    out[i]! *=
      1 + waves.reduce((sum, w) => sum + 0.18 * Math.sin((6.283 * w.n * i) / out.length + w.shift), 0);
    if (i % SWELL_IN_PART === 0) yield;
  }
  return scaleToRms(out);
}

export const windLoop = atOnce(windInParts);
export const riverLoop = atOnce(riverInParts);
export const murmurLoop = atOnce(murmurInParts);
export const fireLoop = atOnce(fireInParts);

/** One to three small snaps of burning wood. */
export function crackle(random: Random): Float32Array {
  const out = new Float32Array(samples(0.16));
  const snaps = 1 + Math.floor(random() * 3);
  for (let n = 0; n < snaps; n++) {
    const part = noise(samples(0.012), random);
    filter(part, 'band', pitchBetween(random, [700, 2600]), 1.2);
    for (let i = 0; i < part.length; i++) part[i]! *= Math.exp(-i / RATE / 0.0025);
    fadeEnds(part, 0.0008, 0.003);
    mixAround(out, part, samples(n * (0.02 + random() * 0.04)), 0.4 + random() * 0.6);
  }
  return scaleToPeak(out);
}

/** A far bird: a few whistled notes that slide. Each call is another song. */
export function birdSong(random: Random): Float32Array {
  const out = new Float32Array(samples(1.6));
  const base = pitchBetween(random, [2000, 3600]);
  const notes = 2 + Math.floor(random() * 4);
  const trill = random() < 0.35;
  let t = 0.02;
  for (let n = 0; n < notes; n++) {
    const length = trill ? 0.05 : between(random, [0.07, 0.18]);
    const from = base * between(random, [0.85, 1.2]);
    const to = from * between(random, [0.8, 1.3]);
    const loud = 0.5 + random() * 0.5;
    const start = samples(t);
    const count = samples(length);
    let phase = 0;
    for (let i = 0; i < count && start + i < out.length; i++) {
      const s = i / count;
      phase += (6.283 * (from + (to - from) * s)) / RATE;
      out[start + i] = loud * Math.sin(phase) * Math.sin(Math.PI * s) ** 2;
    }
    t += length + (trill ? 0.03 : between(random, [0.05, 0.22]));
  }
  return scaleToPeak(out);
}

/** How full each layer is for what is on the screen, 0 to 1. */
export function fullness(scene: { people: number; river: number; kilns: number }) {
  const unit = (n: number) => Math.min(1, Math.max(0, n || 0));
  return {
    river: unit(Math.sqrt(scene.river / RIVER.full)),
    murmur: scene.people < MURMUR.fewest ? 0 : unit(Math.sqrt(scene.people / MURMUR.full)),
    fire: unit(Math.sqrt(scene.kilns / FIRE.full)),
  };
}

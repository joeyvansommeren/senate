// The instruments: a plucked lyre with a wooden box, a low flute, a soft frame drum, and a small room.
// Nothing here needs a browser. All of it stops often, so that no picture waits for it.
import { DRUM, FLUTE, LEVEL, LYRE, ROOM } from '../data/music';
import type { Note, Phrase } from './musicWriter';
import {
  between,
  fadeEnds,
  filter,
  finish,
  type InParts,
  noise,
  RATE,
  type Random,
  samples,
} from './soundDsp';

/** Left and right. */
export type Stereo = [left: Float32Array, right: Float32Array];

/** So many samples between two stops: well under a millisecond of work. */
const PART = 2400;
const TURN = 2 * Math.PI;
/** Seconds after the last note in which the room dies away. */
const TAIL = 1.6;

/** The delay of an allpass filter at this pitch, in samples. */
const allpassDelay = (a: number, w: number) =>
  1 - (2 * Math.atan((a * Math.sin(w)) / (1 + a * Math.cos(w)))) / w;

/**
 * A string after Karplus and Strong: one turn of the string goes round and round, and loses a little of its high part
 * each time. The rest of the delay that is no whole sample comes from an allpass filter, so that the pitch is right.
 */
function* pluck(out: Float32Array, note: Note, random: Random): InParts<void> {
  const start = samples(note.at);
  const length = Math.min(samples(note.seconds), out.length - start);
  const fade = Math.min(length, samples(note.under ? 1.2 : 0.65));
  const attack = samples(0.005);
  const spot = between(random, LYRE.pluckAt);
  // A soft touch is also a dull touch.
  const bright = 900 + 2000 * note.loud;
  const strings = [
    { cents: LYRE.spreadCents / 2, gain: 0.65, ring: 1 },
    { cents: -LYRE.spreadCents / 2, gain: 0.35, ring: 1.35 },
  ];
  for (const { cents, gain, ring } of strings) {
    const hz = note.hz * 2 ** (cents / 1200);
    const w = (TURN * hz) / RATE;
    const dull = LYRE.dull * (220 / note.hz) ** 0.7 * between(random, [0.92, 1.08]);
    const lowpassDelay = Math.atan((dull * Math.sin(w)) / (1 - dull + dull * Math.cos(w))) / w;
    const lowpassGain = Math.hypot(1 - dull + dull * Math.cos(w), dull * Math.sin(w));
    const delay = RATE / hz - lowpassDelay;
    const whole = Math.floor(delay - 0.4);
    const rest = delay - whole;
    let a = (1 - rest) / (1 + rest);
    for (let i = 0; i < 4; i++) {
      const off = allpassDelay(a, w) - rest;
      a += (off * (1 + a) ** 2) / 2;
    }
    const seconds = LYRE.ring * ring * (220 / note.hz) ** 0.3;
    const keep = Math.min(0.99995, 10 ** (-3 / (hz * seconds)) / lowpassGain);

    // The first turn: the shape of a string that a finger lets go, a little different each time.
    const turn = new Float32Array(whole);
    let power = 0;
    for (let n = 1; n * hz < 5000; n++) {
      const part =
        ((Math.sin(n * Math.PI * spot) / n) * between(random, [0.85, 1.15])) / (1 + ((n * hz) / bright) ** 2);
      power += (part * part) / 2;
      for (let i = 0; i < whole; i++) turn[i]! += part * Math.sin((TURN * n * i) / whole);
    }
    const scale = (gain * note.loud * LEVEL.lyre) / Math.sqrt(power);
    yield;

    let low = 0;
    let before = 0;
    let after = 0;
    for (let i = 0, spotNow = 0; i < length; i++) {
      const now = turn[spotNow]!;
      const soft = i < attack ? 0.5 - 0.5 * Math.cos((Math.PI * i) / attack) : 1;
      const left = length - i;
      const end = left < fade ? 0.5 - 0.5 * Math.cos((Math.PI * left) / fade) : 1;
      out[start + i]! += now * scale * soft * end;
      const dulled = keep * ((1 - dull) * now + dull * low);
      low = now;
      after = a * dulled + before - a * after;
      before = dulled;
      turn[spotNow] = after;
      if (++spotNow === whole) spotNow = 0;
      if (i % PART === 0) yield;
    }
  }
  // The finger itself: a tiny soft noise.
  const touch = filter(noise(samples(0.02), random), 'low', 900);
  fadeEnds(touch, 0.004, 0.014);
  for (let i = 0; i < touch.length && start + i < out.length; i++)
    out[start + i]! += touch[i]! * note.loud * LEVEL.lyre * 0.12;
}

/** Four sines and some breath. The vibrato comes late, as a player does it. */
function* blow(out: Float32Array, note: Note, random: Random): InParts<void> {
  const start = samples(note.at);
  const length = Math.min(samples(note.seconds + FLUTE.release), out.length - start);
  const attack = samples(FLUTE.attack);
  const release = samples(FLUTE.release);
  const speed = FLUTE.vibratoHz * between(random, [0.93, 1.07]);
  const breath = yield* air(length, 'band', note.hz * 2, 1.5, random);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const t = i / RATE;
    const late = Math.min(1, Math.max(0, (t - 0.5) / 0.8));
    const wave = Math.sin(TURN * speed * t) * late;
    phase += (TURN * note.hz * (1 + (wave * FLUTE.vibratoCents * Math.LN2) / 1200)) / RATE;
    const rise = i < attack ? 0.5 - 0.5 * Math.cos((Math.PI * i) / attack) : 1;
    const left = length - i;
    const fall = left < release ? 0.5 - 0.5 * Math.cos((Math.PI * left) / release) : 1;
    let v = breath[i]! * FLUTE.breath;
    for (let n = 0; n < FLUTE.parts.length; n++) v += FLUTE.parts[n]! * Math.sin(phase * (n + 1));
    // One breath: it swells and gives way.
    const swell = 0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, (i / length) * 1.1) ** 0.7);
    out[start + i]! += v * rise * fall * swell * (1 + 0.05 * wave) * note.loud * LEVEL.flute;
    if (i % PART === 0) yield;
  }
}

/** A hand on a skin: a low round tone that falls a little, and air. */
function* beat(out: Float32Array, note: Note, random: Random): InParts<void> {
  const start = samples(note.at);
  const length = Math.min(samples(DRUM.ring * 7), out.length - start);
  const skin = yield* air(length, 'low', 320, 0.7, random);
  const attack = samples(0.007);
  const pitch = DRUM.hz * between(random, [0.98, 1.02]);
  let phase = 0;
  yield;
  for (let i = 0; i < length; i++) {
    const t = i / RATE;
    phase += (TURN * pitch * (1 + 0.12 * Math.exp(-t / 0.03))) / RATE;
    const rise = i < attack ? 0.5 - 0.5 * Math.cos((Math.PI * i) / attack) : 1;
    const v =
      Math.sin(phase) * Math.exp(-t / DRUM.ring) +
      DRUM.skin * Math.sin(phase * 1.59) * Math.exp(-t / (DRUM.ring * 0.5)) +
      skin[i]! * 0.5 * Math.exp(-t / 0.035);
    out[start + i]! += v * rise * note.loud * LEVEL.drum;
    if (i % PART === 0) yield;
  }
}

/** Filtered noise, made in parts. */
function* air(
  length: number,
  kind: 'low' | 'band',
  hz: number,
  q: number,
  random: Random,
): InParts<Float32Array> {
  const out = new Float32Array(length);
  const lap = samples(0.01);
  // Short pieces that fade into each other, because one filter over a long list would take too long.
  for (let at = 0; at < length; at += PART) {
    const piece = filter(noise(PART + lap, random), kind, hz, q);
    for (let i = 0; i < piece.length && at + i < length; i++) {
      const t = i < lap ? i / lap : i >= PART ? 1 - (i - PART) / lap : 1;
      out[at + i]! += piece[i]! * Math.sin((t * Math.PI) / 2);
    }
    yield;
  }
  return out;
}

const INSTRUMENTS = { lyre: pluck, flute: blow, drum: beat };

/** A band filter that keeps its state, for work in parts. */
function band(hz: number, q: number) {
  const w = (TURN * hz) / RATE;
  const alpha = Math.sin(w) / (2 * q);
  const b = alpha / (1 + alpha);
  const c = (2 * Math.cos(w)) / (1 + alpha);
  const d = (1 - alpha) / (1 + alpha);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return (x: number) => {
    const y = b * (x - x2) + c * y1 - d * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

/** The wooden box of the lyre rings along, and takes away a low push that no ear hears. */
function box() {
  const rings = LYRE.box.map(([hz, q, gain]) => ({ ring: band(hz!, q!), gain: gain! }));
  const down = Math.exp((-TURN * 45) / RATE);
  let [x1, y1] = [0, 0];
  return (data: Float32Array, from: number, to: number) => {
    for (let i = from; i < to; i++) {
      const string = data[i]!;
      let v = string;
      for (const { ring, gain } of rings) v += ring(string) * gain;
      y1 = v - x1 + down * y1;
      x1 = v;
      data[i] = y1;
    }
  };
}

/** The delays of the room, in samples. No two have a common part, so that no echo stands out. */
const WALLS = [601, 733, 881, 1031, 1181, 1361, 1523, 1709];
/** A small room: eight delays that feed each other, each a little duller at every turn. Adds itself to the sound. */
function room() {
  const lines = WALLS.map((length) => ({
    data: new Float32Array(length),
    gain: 10 ** ((-3 * length) / (RATE * ROOM.ring)),
    spot: 0,
    low: 0,
  }));
  return (wet: Float32Array, [left, right]: Stereo, from: number, to: number) => {
    for (let i = from; i < to; i++) {
      let [sum, a, b] = [0, 0, 0];
      for (let n = 0; n < 8; n++) {
        const line = lines[n]!;
        line.low = line.data[line.spot]! * (1 - ROOM.dull) + line.low * ROOM.dull;
        const heard = line.low * line.gain;
        sum += heard;
        if (n % 2) b += n & 2 ? heard : -heard;
        else a += n & 2 ? heard : -heard;
      }
      sum /= 4;
      const x = wet[i]!;
      for (let n = 0; n < 8; n++) {
        const line = lines[n]!;
        line.data[line.spot] = x + line.low * line.gain - sum;
        if (++line.spot === line.data.length) line.spot = 0;
      }
      left[i]! += a;
      right[i]! += b;
    }
  };
}

/** Where each instrument sits: how much of it is left and right. */
const SEATS = { lyre: [1.06, 0.94], flute: [0.85, 1.15], drum: [0.95, 1.05] } as const;

/** Makes the sound of a phrase. The same seed gives the same sound. */
export function* phraseInParts({ notes }: Phrase, random: Random): InParts<Stereo> {
  const end = Math.max(...notes.map((n) => n.at + n.seconds + (n.voice === 'flute' ? FLUTE.release : 0)));
  const length = samples(end + TAIL);
  const out: Stereo = [new Float32Array(length), new Float32Array(length)];
  yield;
  const wet = new Float32Array(length);
  yield;
  for (const voice of ['lyre', 'flute', 'drum'] as const) {
    const mine = notes.filter((note) => note.voice === voice);
    if (!mine.length) continue;
    const dry = new Float32Array(length);
    yield;
    for (const note of mine) yield* INSTRUMENTS[voice](dry, note, random);
    const body = voice === 'lyre' ? box() : undefined;
    const [left, right] = SEATS[voice];
    for (let from = 0; from < length; from += PART) {
      const to = Math.min(length, from + PART);
      body?.(dry, from, to);
      for (let i = from; i < to; i++) {
        const v = dry[i]!;
        out[0][i]! += v * left;
        out[1][i]! += v * right;
        wet[i]! += v * ROOM[voice];
      }
      yield;
    }
  }
  const echo = room();
  for (let from = 0; from < length; from += PART) {
    echo(wet, out, from, Math.min(length, from + PART));
    yield;
  }
  for (const side of out) fadeEnds(side, 0.002, TAIL / 2);
  return out;
}
export const phraseSound = (phrase: Phrase, random: Random): Stereo => finish(phraseInParts(phrase, random));

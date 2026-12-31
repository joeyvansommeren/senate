// Small tools to make sound as lists of numbers. Nothing here needs a browser.

/** Enough for soft sounds, and half the work of the full rate. */
export const RATE = 24000;

export type Random = () => number;

/** Work that stops for a moment at each yield, so that a picture can come between two parts. A long sound takes up to a
 * tenth of a second, and that would be six late pictures. */
export type InParts<T> = Generator<void, T>;
/** All parts at once. */
export function finish<T>(work: InParts<T>): T {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}

/** The same seed gives the same sound, so that a check can be repeated. */
export function seeded(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), a | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export const between = (random: Random, [low, high]: number[]) => low! + random() * (high! - low!);
/** Even over octaves, as ears hear pitch. */
export const pitchBetween = (random: Random, [low, high]: number[]) => low! * (high! / low!) ** random();
export const fromDb = (db: number) => 10 ** (db / 20);
export const samples = (seconds: number) => Math.round(seconds * RATE);

export function noise(length: number, random: Random): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) out[i] = random() * 2 - 1;
  return out;
}

/** A two-pole filter (the well known formulas of R. Bristow-Johnson). Changes the list itself. */
export function filter(data: Float32Array, kind: 'low' | 'high' | 'band', hz: number, q = 0.7): Float32Array {
  const w = (2 * Math.PI * hz) / RATE;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const a0 = 1 + alpha;
  const [b0, b1, b2] =
    kind === 'low'
      ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2]
      : kind === 'high'
        ? [(1 + cos) / 2, -1 - cos, (1 + cos) / 2]
        : [alpha, 0, -alpha];
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i]!;
    const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * cos * y1 - (1 - alpha) * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    data[i] = y;
  }
  return data;
}

/** Adds a short sound into a longer one. Past the end it goes on at the start, so a loop has no seam. */
export function mixAround(into: Float32Array, part: Float32Array, at: number, gain = 1) {
  for (let i = 0; i < part.length; i++) into[(at + i) % into.length]! += part[i]! * gain;
}

/** Turns a long noise into a loop: the extra tail fades into the start. */
export function closeLoop(data: Float32Array, overlap: number): Float32Array {
  const length = data.length - overlap;
  const out = data.slice(0, length);
  for (let i = 0; i < overlap; i++) {
    const t = (i / overlap) * (Math.PI / 2);
    out[i] = data[i]! * Math.sin(t) + data[length + i]! * Math.cos(t);
  }
  return out;
}

/** A soft start and a soft end: without them a speaker clicks. */
export function fadeEnds(data: Float32Array, inSeconds: number, outSeconds: number): Float32Array {
  const a = Math.max(1, samples(inSeconds));
  const b = Math.max(1, samples(outSeconds));
  for (let i = 0; i < a && i < data.length; i++) data[i]! *= 0.5 - 0.5 * Math.cos((Math.PI * i) / a);
  for (let i = 0; i < b && i < data.length; i++)
    data[data.length - 1 - i]! *= 0.5 - 0.5 * Math.cos((Math.PI * i) / b);
  return data;
}

export function scaleToPeak(data: Float32Array, peak = 1): Float32Array {
  let most = 0;
  for (const v of data) most = Math.max(most, Math.abs(v));
  if (most > 0) for (let i = 0; i < data.length; i++) data[i]! *= peak / most;
  return data;
}

export function scaleToRms(data: Float32Array, rms = 1): Float32Array {
  let sum = 0;
  for (const v of data) sum += v * v;
  const now = Math.sqrt(sum / data.length);
  if (now > 0) for (let i = 0; i < data.length; i++) data[i]! *= rms / now;
  return data;
}

/** A ringing part: a sine that dies away, with a soft start. */
export function addTone(
  into: Float32Array,
  at: number,
  hz: number,
  gain: number,
  decaySeconds: number,
  attackSeconds = 0.001,
) {
  const start = samples(at);
  const attack = Math.max(1, samples(attackSeconds));
  const step = (2 * Math.PI * hz) / RATE;
  for (let i = 0; start + i < into.length; i++) {
    const loud = gain * Math.exp(-i / RATE / decaySeconds) * Math.min(1, i / attack);
    into[start + i]! += loud * Math.sin(step * i);
  }
}

/** A tiny burst of filtered noise that dies away: the touch of one thing on another. */
export function addBurst(
  into: Float32Array,
  at: number,
  random: Random,
  kind: 'low' | 'high' | 'band',
  hz: number,
  gain: number,
  decaySeconds: number,
) {
  const burst = filter(noise(samples(decaySeconds * 6), random), kind, hz, 0.9);
  for (let i = 0; i < burst.length; i++) burst[i]! *= Math.exp(-i / RATE / decaySeconds);
  fadeEnds(scaleToPeak(burst, gain), 0.0015, decaySeconds);
  const start = samples(at);
  for (let i = 0; i < burst.length && start + i < into.length; i++) into[start + i]! += burst[i]!;
}

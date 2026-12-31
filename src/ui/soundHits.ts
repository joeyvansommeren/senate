// The short sounds: wood, clay, stone, coin, crack and the small bronze bell.
// Every list starts and ends at zero and has its highest point at 1.
import { BELLS, type SoundName } from '../data/sounds';
import {
  addBurst,
  addTone,
  between,
  fadeEnds,
  filter,
  finish,
  type InParts,
  type Random,
  samples,
  scaleToPeak,
} from './soundDsp';

type Maker = (out: Float32Array, random: Random) => void;

/** A knock on a beam: two dull ringing parts and the touch of the mallet. */
const wood: Maker = (out, random) => {
  const hz = between(random, [170, 270]);
  addTone(out, 0.004, hz, 1, between(random, [0.028, 0.05]), 0.002);
  addTone(out, 0.004, hz * between(random, [2.4, 2.9]), 0.45, 0.018);
  addBurst(out, 0.003, random, 'band', between(random, [700, 1400]), 0.5, 0.004);
};

/** A finger on a pot: a short, round, higher ring. */
const clay: Maker = (out, random) => {
  const hz = between(random, [520, 760]);
  const ring = between(random, [0.022, 0.045]);
  addTone(out, 0.003, hz, 1, ring, 0.0015);
  addTone(out, 0.003, hz * between(random, [1.52, 1.66]), 0.4, ring * 0.7);
  addTone(out, 0.003, hz * 2.3, 0.12, ring * 0.4);
  addBurst(out, 0.002, random, 'band', 1800, 0.18, 0.003);
};

/** A stone laid in sand: a thump, then a little grit. */
const stone: Maker = (out, random) => {
  addTone(out, 0.004, between(random, [110, 165]), 0.6, between(random, [0.018, 0.03]), 0.003);
  addBurst(out, 0.004, random, 'low', between(random, [600, 1100]), 1, between(random, [0.012, 0.022]));
  addBurst(out, between(random, [0.03, 0.07]), random, 'band', between(random, [1300, 2400]), 0.22, 0.008);
};

const tick: Maker = (out, random) => {
  addTone(out, 0.002, between(random, [420, 560]), 1, 0.008, 0.0015);
  addBurst(out, 0.002, random, 'band', 1200, 0.25, 0.002);
};

/** Two small coins touch. */
const coin: Maker = (out, random) => {
  const hz = between(random, [1500, 1900]);
  const second = between(random, [0.055, 0.085]);
  for (const [at, gain, pitch] of [
    [0.003, 1, 1],
    [second, 0.6, 1.09],
  ] as const) {
    addTone(out, at, hz * pitch, gain, 0.035);
    addTone(out, at, hz * pitch * 2.41, gain * 0.2, 0.018);
  }
};

/** A pot gets a crack: a few very short breaks and a dry ring. */
const crack: Maker = (out, random) => {
  let at = 0.004;
  for (let n = 0; n < 5; n++) {
    addBurst(
      out,
      at,
      random,
      'high',
      between(random, [1200, 2600]),
      n === 0 ? 1 : 0.25 + random() * 0.5,
      0.0035,
    );
    at += between(random, [0.008, 0.028]);
  }
  addTone(out, 0.004, between(random, [850, 1100]), 0.35, 0.035);
  addTone(out, 0.004, between(random, [1500, 1900]), 0.2, 0.025);
};

/** Each strike of bronze: the note, a low hum under it and two thin parts that die sooner. */
function* strike(out: Float32Array, at: number, hz: number, ring: number, gain: number): InParts<void> {
  addTone(out, at, hz, gain, ring, 0.014);
  yield;
  // A second sine very close by makes the slow shimmer of a real bell.
  addTone(out, at, hz + 0.9, gain * 0.35, ring * 0.9, 0.014);
  yield;
  addTone(out, at, hz * 0.5, gain * 0.18, ring * 1.1, 0.03);
  yield;
  addTone(out, at, hz * 2.01, gain * 0.2, ring * 0.45, 0.012);
  yield;
  addTone(out, at, hz * 2.76, gain * 0.08, ring * 0.25, 0.01);
  yield;
}

const HITS: Partial<Record<SoundName, { seconds: number; make: Maker }>> = {
  place: { seconds: 0.3, make: wood },
  street: { seconds: 0.2, make: stone },
  remove: { seconds: 0.25, make: clay },
  click: { seconds: 0.07, make: tick },
  coin: { seconds: 0.3, make: coin },
  crack: { seconds: 0.3, make: crack },
};

export type BellName = keyof typeof BELLS;
export const isBell = (name: SoundName): name is BellName => name in BELLS;

export const effect = (name: SoundName, random: Random): Float32Array => finish(effectInParts(name, random));
export function* effectInParts(name: SoundName, random: Random): InParts<Float32Array> {
  if (isBell(name)) {
    const bell = BELLS[name];
    const pitch = between(random, [0.995, 1.005]);
    const out = new Float32Array(samples(bell.step * (bell.notes.length - 1) + bell.ring * 3));
    for (const [i, note] of bell.notes.entries()) {
      yield* strike(out, 0.005 + i * bell.step, note * pitch, bell.ring, i ? 0.85 : 1);
    }
    return scaleToPeak(fadeEnds(out, 0.004, bell.ring));
  }
  const hit = HITS[name]!;
  const out = new Float32Array(samples(hit.seconds));
  hit.make(out, random);
  filter(out, 'high', 70);
  return scaleToPeak(fadeEnds(out, 0.0015, hit.seconds / 3));
}

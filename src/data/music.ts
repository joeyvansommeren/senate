// Every number of the music: the modes, the small motifs, the times and the levels.
import type { Season } from './sounds';

export const MUSIC = {
  /** Silent until the player asks for it. */
  volume: 0,
  /** Seconds of a phrase, from the first note until the last one has died away. */
  phraseSeconds: [5, 20],
  /** Silence between two phrases. After an open end the answer comes sooner. */
  gapSeconds: [26, 90],
  answerSeconds: [20, 36],
  /** The first phrase of a visit, and the first one after a pause, after speed 10 and after an important notice. */
  firstSeconds: [8, 16],
  afterPauseSeconds: [8, 20],
  afterNoticeSeconds: [30, 55],
  fadeSeconds: 1,
  /** So long before its first note a phrase is written and made. */
  readySeconds: 8,
  /** An asked phrase that is not ready after so many seconds comes too late. */
  askedSeconds: 5,
  /** So many phrases must pass before one may come back: much more than an hour of them. */
  remembers: 240,
  /** The two halves of the theme come together in this part of the phrases. */
  themeShare: 0.2,
  /** From so many people on the town has a flute and a drum, and this part of the phrases has them. */
  flute: { people: 200, share: 0.6 },
  drum: { people: 600, share: 0.5 },
};

/** The strings are tuned in pure fifths, as a lyre is: steps are fractions, not parts of an equal octave.
 * The names are the ancient ones (Lydian from C to C on white keys), not those of the later church.
 * From spring to winter the player tunes one string lower for each season. */
export const MODES: Record<
  Season,
  { name: string; home: number; steps: number[]; beatSeconds: [number, number] }
> = {
  spring: {
    name: 'Lydian',
    home: 293.66,
    steps: [1, 9 / 8, 81 / 64, 4 / 3, 3 / 2, 27 / 16, 243 / 128],
    beatSeconds: [0.6, 0.72],
  },
  summer: {
    name: 'Hypophrygian',
    home: 293.66,
    steps: [1, 9 / 8, 81 / 64, 4 / 3, 3 / 2, 27 / 16, 16 / 9],
    beatSeconds: [0.62, 0.75],
  },
  autumn: {
    name: 'Phrygian',
    home: 261.63,
    steps: [1, 9 / 8, 32 / 27, 4 / 3, 3 / 2, 27 / 16, 16 / 9],
    beatSeconds: [0.68, 0.82],
  },
  winter: {
    name: 'Hypodorian',
    home: 220,
    steps: [1, 9 / 8, 32 / 27, 4 / 3, 3 / 2, 128 / 81, 16 / 9],
    beatSeconds: [0.86, 1.02],
  },
};

/** The melody stays between these strings. 0 is the home note, -3 the string a fourth under it. */
export const RANGE = { low: -3, high: 7 };
/** The low strings that sound together with the melody, the first one that fits is taken. None is lower than `lowest`. */
export const LOW_STRINGS = { degrees: [-7, -10, -4], lowest: 96 };

/** One note of a motif: the string, and how many beats until the next note. */
export type Step = [degree: number, beats: number];

/** The theme of the town is `call`, then `fall`. Everything else is made from its two steps: the leap up, and the steps
 * down with one string left out. */
export const CALL: Step[] = [
  [0, 1.5],
  [4, 0.5],
  [3, 1],
  [1, 2],
];
export const FALL: Step[] = [
  [2, 1],
  [1, 1],
  [-3, 1],
  [0, 3],
];
/** Other ways to begin. */
export const OPENINGS: Step[][] = [
  // The call without its leap.
  [
    [4, 1],
    [3, 0.5],
    [1, 2.5],
  ],
  // The call in another walk.
  [
    [0, 1],
    [4, 1],
    [3, 0.5],
    [1, 2.5],
  ],
  // The leap in two halves.
  [
    [0, 1],
    [2, 0.5],
    [4, 1.5],
    [3, 0.5],
    [1, 2],
  ],
  // The leap from the string under home.
  [
    [-3, 1],
    [0, 0.5],
    [1, 2.5],
  ],
];
export const MIDDLES: Step[][] = [
  [
    [2, 1],
    [1, 2],
  ],
  [
    [0, 1],
    [-1, 0.5],
    [0, 0.5],
    [1, 2],
  ],
  [
    [4, 1.5],
    [5, 0.5],
    [4, 2],
  ],
  [
    [4, 0.5],
    [3, 0.5],
    [2, 1],
    [1, 0.5],
    [2, 1.5],
  ],
  [
    [0, 1.5],
    [3, 0.5],
    [2, 2],
  ],
  [
    [0, 1],
    [1, 0.5],
    [2, 2],
  ],
  [
    [2, 1.5],
    [1, 0.5],
    [0, 2],
  ],
  [
    [3, 1],
    [1, 1],
    [2, 2],
  ],
  [
    [0, 0.5],
    [1, 0.5],
    [2, 0.5],
    [4, 2.5],
  ],
  [
    [1, 1],
    [3, 0.5],
    [2, 0.5],
    [0, 2],
  ],
];
export const CLOSINGS: Step[][] = [
  [
    [2, 1.5],
    [1, 0.5],
    [0, 3],
  ],
  [
    [-1, 0.5],
    [-3, 1.5],
    [0, 3],
  ],
  [
    [1, 1],
    [0, 3],
  ],
  [
    [0, 1],
    [-3, 1],
    [0, 3],
  ],
  [
    [3, 1],
    [1, 1.5],
    [0, 3],
  ],
];
/** These do not end at home, and ask for an answer. */
export const OPEN_ENDS: Step[][] = [
  [
    [1, 1],
    [2, 0.5],
    [4, 3],
  ],
  [
    [2, 1],
    [0, 1],
    [1, 3],
  ],
  [
    [0, 0.5],
    [1, 0.5],
    [-3, 3],
  ],
];

/** The room, the wood and the loudness. */
export const LYRE = {
  /** Seconds until a string at 220 Hz is 60 dB softer. Higher strings die a little sooner. */
  ring: 4,
  /** Where the finger is, as a part of the string. */
  pluckAt: [0.13, 0.22],
  /** How much of its high part a string at 220 Hz loses in each turn, 0 to 0.5. */
  dull: 0.17,
  /** Two directions of the same string, so many cents from each other. */
  spreadCents: 0.8,
  /** The box: where it rings, how sharp, and how loud beside the string. */
  box: [
    [215, 2, 0.2],
    [430, 2.4, 0.22],
    [860, 2.2, 0.2],
  ],
};
export const FLUTE = {
  /** Loudness of the note, its octave and so on. */
  parts: [1, 0.2, 0.09, 0.02],
  attack: 0.22,
  release: 0.7,
  vibratoHz: 4.4,
  vibratoCents: 5,
  breath: 0.05,
};
export const DRUM = { hz: 98, ring: 0.16, skin: 0.45 };
export const ROOM = {
  /** Seconds until the room is 60 dB softer, and what it takes away from the high part. */
  ring: 1.5,
  dull: 0.42,
  lyre: 0.2,
  flute: 0.34,
  drum: 0.16,
};
export const LEVEL = { lyre: 0.05, flute: 0.014, drum: 0.027 };

// Writes the music: short phrases from the motifs of the town. Nothing here makes a sound.
import {
  CALL,
  CLOSINGS,
  FALL,
  LOW_STRINGS,
  MIDDLES,
  MODES,
  MUSIC,
  OPEN_ENDS,
  OPENINGS,
  RANGE,
  type Step,
} from '../data/music';
import type { Season } from '../data/sounds';
import { between, type Random } from './soundDsp';

export interface Note {
  voice: 'lyre' | 'flute' | 'drum';
  /** Seconds from the start of the phrase. */
  at: number;
  /** The string, 0 is home. A drum has none. */
  degree: number;
  hz: number;
  /** 0 to 1. */
  loud: number;
  /** How long the note may sound. */
  seconds: number;
  /** A low string under the melody. */
  under?: boolean;
}
export interface Phrase {
  season: Season;
  notes: Note[];
  /** Until the last note has died away. */
  seconds: number;
  /** It ends on a question. */
  open: boolean;
  /** The melody in words. Two phrases with the same words are the same phrase. */
  key: string;
}
export interface Wish {
  season: Season;
  people: number;
  /** One short phrase that ends at home, for a card or the end of an episode. */
  short?: boolean;
}

/** Hz of a string. Under home and above the octave the same steps go on. */
export function pitchOf(season: Season, degree: number) {
  const { home, steps } = MODES[season];
  const octave = Math.floor(degree / 7);
  return home * 2 ** octave * steps[degree - octave * 7]!;
}
/** Whole half steps between two strings. */
const halfSteps = (season: Season, a: number, b: number) =>
  Math.round(12 * Math.log2(pitchOf(season, b) / pitchOf(season, a)));

const TRITONE = 6;
/** How far the melody may jump from one motif to the next, in strings. */
const LARGEST_JOIN = 3;

/** The rules of a good melody: inside the range, no leap over a tritone, no string three times in a row. */
export function isGoodMelody(season: Season, degrees: number[]) {
  return degrees.every(
    (degree, i) =>
      degree >= RANGE.low &&
      degree <= RANGE.high &&
      (i === 0 || Math.abs(halfSteps(season, degrees[i - 1]!, degree)) !== TRITONE) &&
      !(i > 1 && degrees[i - 1] === degree && degrees[i - 2] === degree),
  );
}

const pick = <T>(random: Random, list: T[]) => list[Math.floor(random() * list.length)]!;
const moved = (motif: Step[], by: number): Step[] => motif.map(([degree, beats]) => [degree + by, beats]);
/** The strings where a motif may begin. Home comes most often. */
const PLACES = [0, 0, 0, 2, -3, 1];

/** The motifs of one phrase, one after the other. */
function plan(random: Random, short: boolean): { motifs: Step[][]; open: boolean } {
  const middle = () => moved(pick(random, MIDDLES), pick(random, PLACES));
  const dice = random();
  if (short) return { motifs: dice < 0.5 ? [CALL, FALL] : [CALL, pick(random, CLOSINGS)], open: false };
  // The theme itself, with something between its two halves.
  if (dice < MUSIC.themeShare) return { motifs: [CALL, middle(), FALL], open: false };
  const opening = random() < 0.25 ? moved(CALL, pick(random, [2, -3])) : pick(random, OPENINGS);
  const motifs = [opening, middle()];
  if (random() < 0.45) motifs.push(middle());
  const open = random() < 0.35;
  motifs.push(pick(random, open ? OPEN_ENDS : [FALL, ...CLOSINGS]));
  return { motifs, open };
}

const joinsWell = (motifs: Step[][]) =>
  motifs.every((motif, i) => i === 0 || Math.abs(motif[0]![0] - motifs[i - 1]!.at(-1)![0]) <= LARGEST_JOIN);

/** Remembers what it wrote, so that no phrase comes back soon. */
export function makeWriter(random: Random) {
  let told: string[] = [];
  /** How the last two phrases began, and how the last one ended. */
  let begins: Step[][] = [];
  let ends: Step[] = [];
  const isSame = (a: Step[], b: Step[]) => String(a) === String(b);

  function write({ season, people, short = false }: Wish): Phrase {
    for (let tries = 0; ; tries++) {
      const { motifs, open } = plan(random, short);
      const steps = motifs.flat();
      const degrees = steps.map(([degree]) => degree);
      if (!joinsWell(motifs) || !isGoodMelody(season, degrees)) continue;
      const key = steps.map(([degree, beats]) => `${degree}:${beats}`).join(' ');
      // A short phrase is the theme, and may be the same each time. There are not many of them.
      if (!short && told.includes(key) && tries < 500) continue;
      if (!short && (begins.some((motif) => isSame(motif, motifs[0]!)) || isSame(ends, motifs.at(-1)!)))
        continue;
      const phrase = perform(random, season, people, motifs);
      if (phrase.seconds < MUSIC.phraseSeconds[0]! || phrase.seconds > MUSIC.phraseSeconds[1]!) continue;
      told = [...told, key].slice(-MUSIC.remembers);
      begins = [...begins, motifs[0]!].slice(-2);
      ends = motifs.at(-1)!;
      return { ...phrase, season, open, key };
    }
  }
  return write;
}

/** Gives the motifs their time and loudness, as a hand would, and adds the low strings, the flute and the drum. */
function perform(random: Random, season: Season, people: number, motifs: Step[][]) {
  const beat = between(random, MODES[season].beatSeconds);
  const notes: Note[] = [];
  const play = (
    voice: Note['voice'],
    at: number,
    degree: number,
    loud: number,
    seconds: number,
    under = false,
  ) =>
    notes.push({
      voice,
      at: Math.max(0, at),
      degree,
      hz: pitchOf(season, degree),
      loud,
      seconds,
      ...(under && { under }),
    });
  /** The first low string that is an octave, a fifth or a fourth away from this one. */
  const lowFor = (degree: number) =>
    LOW_STRINGS.degrees.find(
      (low) =>
        pitchOf(season, low) >= LOW_STRINGS.lowest && [0, 5, 7].includes(halfSteps(season, low, degree) % 12),
    );

  const count = motifs.flat().length;
  /** Where each motif begins. */
  const starts: number[] = [];
  let at = 0.05;
  let n = 0;
  for (const [m, motif] of motifs.entries()) {
    const isLast = m === motifs.length - 1;
    starts.push(at);
    for (const [i, [degree, beats]] of motif.entries()) {
      const isEnd = isLast && i === motif.length - 1;
      // The phrase grows to its middle and then goes away. Long notes weigh a little more.
      const arch = Math.sin((Math.PI * (n + 0.5)) / count);
      const loud = 0.5 + 0.2 * arch + (beats >= 1.5 ? 0.08 : 0) + between(random, [-0.06, 0.06]);
      const slower = isLast ? 1.05 + 0.12 * (i / motif.length) : 1;
      const length = beats * beat * slower;
      const touch = at + between(random, [-0.014, 0.014]);
      const low = i === 0 || isEnd ? lowFor(degree) : undefined;
      // The low string first and the melody just after it, as a thumb and a finger do.
      if (low !== undefined) play('lyre', touch, low, loud * 0.62, isEnd ? 4.2 : length + 1.6, true);
      play('lyre', touch + (low === undefined ? 0 : 0.045), degree, loud, isEnd ? 4.2 : length + 0.7);
      if (!isEnd && beats >= 2 && random() < 0.4) {
        const answer = lowFor(degree);
        if (answer !== undefined) play('lyre', touch + beat, answer, 0.3 + random() * 0.1, 2.4, true);
      }
      at += length;
      n++;
    }
    // A breath between two motifs.
    if (!isLast) at += beat * between(random, [0.15, 0.5]);
  }
  const last = Math.max(...notes.map((note) => note.at));

  if (people >= MUSIC.flute.people && random() < MUSIC.flute.share) {
    const from = starts.at(-1)!;
    const end = motifs.at(-1)!.at(-1)![0];
    if (random() < 0.5) {
      // A long note under the last motif, then home, or the fifth below the end.
      const under = end === 1 || end === 4 ? -3 : 0;
      const before = starts.at(-2)!;
      play('flute', before + 0.1, under === 0 ? -3 : 0, 0.7, from - before + 0.2);
      play('flute', from + 0.15, under, 0.8, last - from + 1.6);
    } else {
      // An echo of how the call falls, when the lyre is at its end.
      const step = beat * 1.5;
      play('flute', last + 0.7 * beat, end + 2 > 4 ? end - 1 : end + 2, 0.6, step + 0.15);
      play('flute', last + 0.7 * beat + step, end, 0.75, 2.2);
    }
  }
  if (people >= MUSIC.drum.people && random() < MUSIC.drum.share) {
    for (const [i, start] of starts.entries()) {
      play('drum', start + 0.02, 0, 0.7 - 0.1 * i + random() * 0.1, 1);
      if (random() < 0.5) play('drum', start + 2 * beat, 0, 0.35 + random() * 0.1, 1);
    }
  }
  notes.sort((a, b) => a.at - b.at);
  // A last string is nearly silent after three seconds.
  const seconds = Math.max(...notes.map((n) => n.at + (n.voice === 'lyre' ? 3 : n.seconds)));
  return { notes, seconds };
}

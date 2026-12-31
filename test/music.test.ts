import { describe, expect, test } from 'bun:test';
import { CALL, LOW_STRINGS, MODES, MUSIC, RANGE } from '../src/data/music';
import type { Season } from '../src/data/sounds';
import { type MusicScene, makeMusic } from '../src/ui/music';
import { phraseInParts, phraseSound } from '../src/ui/musicDsp';
import { isGoodMelody, makeWriter, type Phrase, pitchOf } from '../src/ui/musicWriter';
import { RATE, seeded } from '../src/ui/soundDsp';

const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
const melodyOf = ({ notes }: Phrase) => notes.filter((n) => n.voice === 'lyre' && !n.under);
const cents = (a: number, b: number) => Math.abs(1200 * Math.log2(a / b));

/** A stage without sound. The time stands in `time`. */
function listen(seed: number) {
  const played: { phrase: Phrase; at: number; cut?: number; faded?: number }[] = [];
  const stage = {
    time: 0,
    played,
    now: () => stage.time,
    make: (phrase: Phrase, ready: (sound: Phrase) => void) => ready(phrase),
    start(_: Phrase, at: number, phrase: Phrase) {
      const one: (typeof played)[number] = { phrase, at };
      played.push(one);
      return (seconds: number) => {
        one.cut = stage.time;
        one.faded = seconds;
      };
    },
  };
  const music = makeMusic<Phrase>(stage, seeded(seed));
  const live = (seconds: number, scene: Partial<MusicScene> = {}) => {
    for (const end = stage.time + seconds; stage.time < end; stage.time += 0.25)
      music.hear({ people: 100, season: 'spring', quiet: false, ...scene });
  };
  return { stage, played, music, live };
}
/** Lives until a phrase sounds. */
function untilMusic(town: ReturnType<typeof listen>) {
  const before = town.played.length;
  while (town.played.length === before) town.live(0.25);
  town.live(2);
  return town.played.at(-1)!;
}

describe('music', () => {
  test('a melody stays on the strings of its season, in the range, and never leaps over a tritone', () => {
    const write = makeWriter(seeded(1));
    for (const season of SEASONS)
      for (let i = 0; i < 100; i++) {
        const phrase = write({ season, people: 900 });
        const degrees = melodyOf(phrase).map((n) => n.degree);
        expect(isGoodMelody(season, degrees)).toBe(true);
        expect(Math.min(...degrees)).toBeGreaterThanOrEqual(RANGE.low);
        expect(Math.max(...degrees)).toBeLessThanOrEqual(RANGE.high);
        for (const { voice, hz, degree } of phrase.notes)
          if (voice !== 'drum') {
            expect(hz).toBe(pitchOf(season, degree));
            expect(hz).toBeGreaterThanOrEqual(LOW_STRINGS.lowest);
          }
        expect(phrase.seconds).toBeGreaterThanOrEqual(MUSIC.phraseSeconds[0]!);
        expect(phrase.seconds).toBeLessThanOrEqual(MUSIC.phraseSeconds[1]!);
      }
  });

  test('from each season to the next one string changes, and winter is slower and lower', () => {
    for (const [i, season] of SEASONS.slice(1).entries()) {
      const before = MODES[SEASONS[i]!].steps;
      expect(MODES[season].steps.filter((step, n) => step !== before[n])).toHaveLength(1);
    }
    for (const season of SEASONS.slice(0, 3)) {
      expect(MODES.winter.home).toBeLessThan(MODES[season].home);
      expect(MODES.winter.beatSeconds[0]).toBeGreaterThan(MODES[season].beatSeconds[1]);
    }
  });

  test('in two hours no phrase comes back, and the theme of the town is there', () => {
    const { played, live } = listen(2);
    for (let i = 0; i < 60; i++) live(120, { season: SEASONS[i % 4]!, people: 700 });
    const keys = played.map(({ phrase }) => phrase.key);
    expect(keys.length).toBeGreaterThan(80);
    expect(new Set(keys).size).toBe(keys.length);
    const call = CALL.map((step) => step.join(':')).join(' ');
    const share = keys.filter((key) => key.startsWith(call)).length / keys.length;
    expect(share).toBeGreaterThan(0.15);
    expect(share).toBeLessThan(0.5);
  });

  test('between two phrases it is silent for 20 to 90 seconds, and most of the time there is no music', () => {
    const { played, live } = listen(3);
    live(3600);
    let sounding = 0;
    for (const [i, { phrase, at }] of played.entries()) {
      sounding += phrase.seconds;
      if (!i) continue;
      const gap = at - played[i - 1]!.at - played[i - 1]!.phrase.seconds;
      expect(gap).toBeGreaterThanOrEqual(20);
      expect(gap).toBeLessThanOrEqual(90.5);
    }
    expect(sounding / 3600).toBeLessThan(0.35);
  });

  test('the flute comes with 200 people and the drum with 600', () => {
    const voices = (people: number) => {
      const write = makeWriter(seeded(4));
      const phrases = Array.from({ length: 40 }, () => write({ season: 'summer', people }));
      return [...new Set(phrases.flatMap(({ notes }) => notes.map((n) => n.voice)))].sort();
    };
    expect(voices(199)).toEqual(['lyre']);
    expect(voices(200)).toEqual(['flute', 'lyre']);
    expect(voices(600)).toEqual(['drum', 'flute', 'lyre']);
  });

  test('pause and speed 10: it fades in one second, stays silent, and returns later', () => {
    const town = listen(5);
    const first = untilMusic(town);
    town.live(300, { quiet: true });
    expect(first.faded).toBe(1);
    expect(town.played).toHaveLength(1);
    const end = town.stage.time;
    const second = untilMusic(town);
    expect(second.at - end).toBeGreaterThanOrEqual(MUSIC.afterPauseSeconds[0]!);
    expect(second.at - end).toBeLessThan(100);
  });

  test('an important notice: it fades in one second and returns later', () => {
    const town = listen(6);
    const first = untilMusic(town);
    town.music.hush();
    expect(first.faded).toBe(1);
    const { cut } = first;
    expect(untilMusic(town).at - cut!).toBeGreaterThanOrEqual(MUSIC.afterNoticeSeconds[0]!);
  });

  test('a phrase that somebody asks for also sounds in pause, and only one at a time', () => {
    const { played, live, music } = listen(7);
    live(5, { quiet: true });
    music.ask();
    music.ask();
    live(20, { quiet: true });
    expect(played).toHaveLength(1);
    expect(played[0]!.cut).toBeUndefined();
    expect(played[0]!.phrase.seconds).toBeLessThan(13);
  });

  test('a phrase never waits into another season', () => {
    const { played, live } = listen(8);
    for (let i = 0; i < 200; i++) {
      const before = played.length;
      live(17, { season: SEASONS[i % 4]! });
      for (const { phrase } of played.slice(before)) expect(phrase.season).toBe(SEASONS[i % 4]!);
    }
    expect(played.length).toBeGreaterThan(20);
  });

  test('a string is in tune within 3 cents', () => {
    // Counts how far the phase of the first partial turns in half a second.
    const heard = (data: Float32Array, hz: number) => {
      const phase = (from: number) => {
        let [re, im] = [0, 0];
        const length = Math.round(0.4 * RATE);
        for (let i = 0; i < length; i++) {
          const v = data[from + i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / length));
          const angle = (2 * Math.PI * hz * (from + i)) / RATE;
          re += v * Math.cos(angle);
          im -= v * Math.sin(angle);
        }
        return Math.atan2(im, re);
      };
      const step = Math.round(0.2 * RATE);
      const turn = phase(5000 + step) - phase(5000);
      return hz + (Math.atan2(Math.sin(turn), Math.cos(turn)) / (2 * Math.PI)) * (RATE / step);
    };
    for (const season of SEASONS)
      for (const degree of [-7, -3, 0, 4, 7]) {
        const hz = pitchOf(season, degree);
        const note = { voice: 'lyre' as const, at: 0.05, degree, hz, loud: 0.7, seconds: 3 };
        const [left] = phraseSound({ season, notes: [note], seconds: 3, open: false, key: '' }, seeded(9));
        expect(cents(heard(left, hz), hz)).toBeLessThan(3);
      }
  });

  test('a phrase is soft, has no click, ends at silence, and is made in small parts', () => {
    const write = makeWriter(seeded(10));
    for (const season of ['summer', 'winter'] as const) {
      const work = phraseInParts(write({ season, people: 900 }), seeded(11));
      let parts = 1;
      let next = work.next();
      for (; !next.done; next = work.next()) parts++;
      expect(parts).toBeGreaterThan(300);
      for (const side of next.value) {
        let [peak, jump] = [0, 0];
        for (let i = 1; i < side.length; i++) {
          peak = Math.max(peak, Math.abs(side[i]!));
          jump = Math.max(jump, Math.abs(side[i]! - side[i - 1]!));
        }
        expect(peak).toBeGreaterThan(0.05);
        expect(peak).toBeLessThan(10 ** (-12 / 20));
        expect(jump).toBeLessThan(10 ** (-22 / 20));
        expect(Math.abs(side[0]!)).toBeLessThan(0.0001);
        expect(Math.abs(side.at(-1)!)).toBeLessThan(0.0001);
      }
    }
  });

  test('it is off until the player asks for it', () => {
    expect(MUSIC.volume).toBe(0);
  });
});

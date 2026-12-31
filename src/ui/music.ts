// When the town makes music: short phrases with long silences between them. It is silent in pause and at speed 10, and
// goes away when an important notice comes. What is written and how it sounds is in musicWriter.ts and musicDsp.ts.
import { MUSIC } from '../data/music';
import type { Season } from '../data/sounds';
import { phraseInParts, type Stereo } from './musicDsp';
import { makeWriter, type Phrase } from './musicWriter';
import { between, type InParts, RATE, type Random, seeded } from './soundDsp';

/** The town as the player of the lyre sees it. */
export interface MusicScene {
  /** People in the whole town. */
  people: number;
  season: Season;
  /** Pause or speed 10. */
  quiet: boolean;
  /** The settings are open, so the slider may be heard. */
  tries?: boolean;
}

/** Where the music sounds: the speaker of the game, or a file. */
export interface Stage<Sound> {
  /** Seconds. */
  now(): number;
  /** Makes the sound ahead of time and gives it when it is ready. */
  make(phrase: Phrase, ready: (sound: Sound) => void): void;
  /** Gives a function that lets it fade away in so many seconds. */
  start(sound: Sound, at: number, phrase: Phrase): (seconds: number) => void;
}

/** Who asked for a phrase outside the usual time. */
type Asked = 'card' | 'slider' | undefined;

export function makeMusic<Sound>(stage: Stage<Sound>, random: Random = Math.random) {
  const write = makeWriter(random);
  let next = stage.now() + between(random, MUSIC.firstSeconds);
  /** The next phrase, from the moment that it is written. */
  let waiting: { phrase: Phrase; sound?: Sound } | null = null;
  let playing: { until: number; asked: Asked; fade: (seconds: number) => void } | null = null;
  /** Counts up when an asked phrase is no longer wanted. */
  let asks = 0;
  let asking: Asked;
  let wasQuiet = false;
  let scene: MusicScene = { people: 0, season: 'spring', quiet: true };

  function begin(phrase: Phrase, sound: Sound, at: number, asked?: Asked) {
    const until = at + phrase.seconds;
    playing = { until, asked, fade: stage.start(sound, at, phrase) };
    next = Math.max(next, until + between(random, phrase.open ? MUSIC.answerSeconds : MUSIC.gapSeconds));
  }
  const isPlaying = () => !!playing && stage.now() < playing.until;
  function fade(seconds: number) {
    if (isPlaying()) playing!.fade(seconds);
    playing = null;
  }

  /** Call it a few times a second. */
  function hear(now: MusicScene) {
    scene = now;
    const time = stage.now();
    // The settings are closed, and the town is silent again.
    if (scene.quiet && !scene.tries) {
      if (playing?.asked === 'slider') fade(MUSIC.fadeSeconds);
      if (asking === 'slider') forgetAsked();
    }
    if (scene.quiet) {
      if (!playing?.asked) fade(MUSIC.fadeSeconds);
      wasQuiet = true;
      return;
    }
    if (wasQuiet) next = Math.max(next, time + between(random, MUSIC.afterPauseSeconds));
    wasQuiet = false;
    // The season went on while the phrase waited.
    if (waiting && waiting.phrase.season !== scene.season) waiting = null;
    if (!waiting && time > next - MUSIC.readySeconds) {
      const mine: { phrase: Phrase; sound?: Sound } = { phrase: write(scene) };
      waiting = mine;
      stage.make(mine.phrase, (sound) => {
        mine.sound = sound;
      });
    }
    if (waiting?.sound !== undefined && time > next - 0.4 && !isPlaying()) {
      const { phrase, sound } = waiting;
      waiting = null;
      begin(phrase, sound, Math.max(next, time + 0.05));
    }
  }

  function forgetAsked() {
    asks++;
    asking = undefined;
  }
  /** One short phrase now, also in pause: for a card, the end of an episode, or the slider. */
  function ask(delay = 0, why: Asked = 'card') {
    if (isPlaying() || asking) return;
    const asked = stage.now();
    const mine = ++asks;
    asking = why;
    const phrase = write({ ...scene, short: true });
    stage.make(phrase, (sound) => {
      if (mine !== asks) return;
      asking = undefined;
      const time = stage.now();
      if (time - asked < MUSIC.askedSeconds && !isPlaying())
        begin(phrase, sound, Math.max(asked + delay, time + 0.05), why);
    });
  }

  /** Something is more important: it fades, and comes back later. */
  function hush(seconds = MUSIC.fadeSeconds) {
    fade(seconds);
    forgetAsked();
    next = Math.max(next, stage.now() + between(random, MUSIC.afterNoticeSeconds));
  }

  return { hear, ask, hush };
}

/** The speaker of the game. */
export function speaker(
  ctx: BaseAudioContext,
  out: AudioNode,
  later: (job: InParts<void>) => void,
): Stage<AudioBuffer> {
  return {
    now: () => ctx.currentTime,
    make: (phrase, ready) =>
      later(
        (function* () {
          const sides: Stereo = yield* phraseInParts(phrase, seeded(Math.floor(Math.random() * 1e9)));
          yield;
          const buffer = ctx.createBuffer(2, sides[0].length, RATE);
          for (const [i, side] of sides.entries()) {
            buffer.getChannelData(i).set(side);
            yield;
          }
          ready(buffer);
        })(),
      ),
    start(sound, at) {
      const node = ctx.createBufferSource();
      const gain = ctx.createGain();
      node.buffer = sound;
      node.connect(gain).connect(out);
      node.start(at);
      node.onended = () => gain.disconnect();
      return (seconds) => {
        const now = ctx.currentTime;
        gain.gain.setValueAtTime(1, now);
        gain.gain.linearRampToValueAtTime(0, now + seconds);
        node.stop(now + seconds);
      };
    },
  };
}

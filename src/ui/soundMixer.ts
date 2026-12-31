// Puts the sounds together on a Web Audio context. All times are seconds on that context,
// so that a check can render the same mixer without a speaker.
import {
  BED_DB,
  BELL_RANK,
  BIRDS,
  FIRE,
  MIX,
  PEAK_DB,
  RIVER,
  type Season,
  type SoundName,
  VARIANTS,
  WIND,
} from '../data/sounds';
import {
  birdSong,
  crackle,
  fireInParts,
  fullness,
  type LoopMaker,
  murmurInParts,
  riverInParts,
  windInParts,
} from './soundBed';
import { between, finish, fromDb, type InParts, RATE, type Random, seeded } from './soundDsp';
import { effect, effectInParts, isBell } from './soundHits';

export interface Scene {
  /** People on the screen. */
  people: number;
  /** Tiles of the river on the screen. */
  river: number;
  /** Where the river is: -1 = left, 0 = middle, 1 = right. */
  x: number;
  /** Burning kilns on the screen. */
  kilns: number;
  season: Season;
}

export function makeMixer(
  ctx: BaseAudioContext,
  random: Random = Math.random,
  /** Runs the slow work of making a sound, one job after the other. The game does it between its pictures. */
  later: (job: InParts<void>) => void = finish,
) {
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  const buffer = (data: Float32Array) => {
    const out = ctx.createBuffer(1, data.length, RATE);
    out.getChannelData(0).set(data);
    return out;
  };
  const gainTo = (to: AudioNode, value = 0) => {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
  };
  const source = (sound: AudioBuffer, to: AudioNode, at: number, pan = 0) => {
    const node = ctx.createBufferSource();
    node.buffer = sound;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    node.connect(panner).connect(to);
    node.start(at);
    return node;
  };

  const layers = {
    wind: gainTo(master),
    river: gainTo(master),
    murmur: gainTo(master),
    fire: gainTo(master),
  };
  // The river comes from the side of the screen where it is.
  const riverSide = ctx.createStereoPanner();
  layers.river.disconnect();
  layers.river.connect(riverSide).connect(master);
  const windTone = ctx.createBiquadFilter();
  windTone.type = 'lowpass';
  windTone.frequency.value = WIND.toneHz[0]!;
  const breath = gainTo(layers.wind, WIND.breathLevel[0]!);
  windTone.connect(breath);

  // Two loops of other lengths, left and right: together they do not repeat for a long time.
  const make = seeded(753);
  const pair = (loop: LoopMaker, to: AudioNode, a: number, b: number) => {
    for (const [seconds, pan] of [
      [a, -0.4],
      [b, 0.4],
    ] as const) {
      later(
        (function* () {
          const node = source(buffer(yield* loop(seconds, make)), to, ctx.currentTime, pan);
          node.loop = true;
        })(),
      );
    }
  };

  const birdTone = ctx.createBiquadFilter();
  birdTone.type = 'lowpass';
  birdTone.frequency.value = BIRDS.farHz;
  birdTone.connect(gainTo(master, fromDb(BIRDS.peakDb)));
  const crackleGain = gainTo(layers.fire, fromDb(FIRE.crackleDb - BED_DB.fire));
  const birds: AudioBuffer[] = [];
  const crackles: AudioBuffer[] = [];
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!;

  // ---------- what is made before anybody needs it ----------
  const variants = new Map<SoundName, { list: AudioBuffer[]; seed: Random }>();
  const variantsOf = (name: SoundName) => {
    const known = variants.get(name) ?? { list: [], seed: seeded(name.length * 97 + name.charCodeAt(0)) };
    variants.set(name, known);
    return known;
  };
  function* prepare(names: SoundName[]): InParts<void> {
    for (const name of names) {
      const { list, seed } = variantsOf(name);
      while (list.length < VARIANTS) {
        list.push(buffer(yield* effectInParts(name, seed)));
        yield;
      }
    }
  }
  const names = Object.keys(PEAK_DB) as SoundName[];
  // The first click comes soon, and the bells come late.
  later(prepare(names.filter((name) => !isBell(name))));
  later(
    (function* () {
      for (let i = 0; i < 12; i++) {
        birds.push(buffer(birdSong(make)));
        yield;
      }
      for (let i = 0; i < 8; i++) crackles.push(buffer(crackle(make)));
    })(),
  );
  pair(windInParts, windTone, 9.1, 12.7);
  pair(riverInParts, layers.river, 8.3, 11.9);
  pair(murmurInParts, layers.murmur, 13.1, 17.3);
  pair(fireInParts, layers.fire, 7.7, 10.3);
  later(prepare(names.filter(isBell)));

  let scene: Scene = { people: 0, river: 0, x: 0, kilns: 0, season: 'spring' };
  let side = 0;
  const targets: Partial<Record<keyof typeof layers, number>> = {};
  const set = (name: keyof typeof layers, value: number, at: number) => {
    if (Math.abs((targets[name] ?? -1) - value) < 0.0005) return;
    targets[name] = value;
    layers[name].gain.setTargetAtTime(value, at, MIX.followSeconds / 2);
  };

  function hear(next: Scene, at = ctx.currentTime) {
    scene = next;
    const full = fullness(next);
    const to = Math.min(1, Math.max(-1, next.x || 0)) * RIVER.side;
    if (Math.abs(to - side) > 0.02) {
      side = to;
      riverSide.pan.setTargetAtTime(side, at, MIX.followSeconds / 2);
    }
    // The two loops of a pair add up, so each gets 3 dB less.
    const level = (name: keyof typeof BED_DB) => fromDb(BED_DB[name] - 3);
    set('wind', level('wind') * WIND.season[next.season], at);
    set('river', level('river') * full.river, at);
    set('murmur', level('murmur') * full.murmur, at);
    set('fire', level('fire') * full.fire, at);
  }

  let nextBreath = ctx.currentTime;
  let nextBird = ctx.currentTime + 2;
  let nextCrackle = ctx.currentTime + 1;

  /** Plans breaths of wind, bird songs and crackles up to the given time. */
  function tickTo(until: number) {
    // After a long stop, go on from now and do not play the missed ones in one heap.
    nextBreath = Math.max(nextBreath, ctx.currentTime);
    nextBird = Math.max(nextBird, ctx.currentTime);
    nextCrackle = Math.max(nextCrackle, ctx.currentTime);
    while (nextBreath < until) {
      const length = between(random, WIND.breathSeconds);
      const strength = random();
      const [low, high] = WIND.breathLevel;
      const [dull, bright] = WIND.toneHz;
      breath.gain.setTargetAtTime(low! + (high! - low!) * strength, nextBreath, length / 3);
      windTone.frequency.setTargetAtTime(dull! + (bright! - dull!) * strength, nextBreath, length / 3);
      nextBreath += length;
    }
    while (nextBird < until) {
      if (scene.season === BIRDS.season && birds.length) {
        const node = source(pick(birds), birdTone, nextBird, between(random, [-0.8, 0.8]));
        node.playbackRate.value = between(random, [0.9, 1.1]);
      }
      nextBird += between(random, BIRDS.gapSeconds);
    }
    while (nextCrackle < until) {
      if (fullness(scene).fire > 0 && crackles.length)
        source(pick(crackles), crackleGain, nextCrackle, between(random, [-0.3, 0.3]));
      nextCrackle += between(random, FIRE.crackleSeconds);
    }
  }

  // ---------- effects ----------
  const lastVariant = new Map<SoundName, number>();
  const lastPlayed = new Map<SoundName, number>();
  let voices: { from: number; to: number }[] = [];
  let lastBell = -Infinity;
  let waiting: {
    node: AudioBufferSourceNode;
    at: number;
    rank: number;
    voice: { from: number; to: number };
  } | null = null;

  function sound(name: SoundName): AudioBuffer {
    const { list, seed } = variantsOf(name);
    // Somebody was quicker than the preparation: one variant is enough for now.
    if (!list.length) list.push(buffer(effect(name, seed)));
    // Never the same variant twice in a row, if there are more.
    let n = Math.floor(random() * list.length);
    if (n === lastVariant.get(name)) n = (n + 1) % list.length;
    lastVariant.set(name, n);
    return list[n]!;
  }

  /** Returns true when the sound will be heard. */
  function play(name: SoundName, now = ctx.currentTime): boolean {
    if (now - (lastPlayed.get(name) ?? -Infinity) < MIX.sameSoundGap) return false;
    let at = now;
    let rank = 0;
    if (isBell(name)) {
      rank = BELL_RANK[name];
      if (waiting && waiting.at > now) {
        if (rank < waiting.rank) return false;
        // The new one takes the place of the one that waits.
        at = waiting.at;
        waiting.node.stop(0);
        voices = voices.filter((v) => v !== waiting!.voice);
      } else if (now - lastBell < MIX.bellGap) {
        // An improvement is not news when a bell just rang. A deed, goal or end waits its turn.
        if (rank === 0) return false;
        at = lastBell + MIX.bellGap;
      }
    }
    voices = voices.filter((v) => v.to > now);
    if (voices.filter((v) => v.from <= at && v.to > at).length >= MIX.effectsAtOnce) return false;
    const data = sound(name);
    const node = source(data, gainTo(master, fromDb(PEAK_DB[name]) * Math.SQRT2), at);
    const voice = { from: at, to: at + data.duration };
    voices.push(voice);
    lastPlayed.set(name, now);
    if (isBell(name)) {
      lastBell = at;
      waiting = { node, at, rank, voice };
    }
    return true;
  }

  /** The loudness of everything together, with a fade so that nothing jumps. */
  function level(value: number, seconds: number, at = ctx.currentTime) {
    master.gain.cancelScheduledValues(at);
    master.gain.setValueAtTime(master.gain.value, at);
    master.gain.linearRampToValueAtTime(value, at + seconds);
  }

  return { hear, tick: tickTo, play, level };
}

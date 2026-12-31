// The sound of the game, all made in code. Nothing sounds before the first click of the player.
import { MIX, type SoundName } from '../data/sounds';
import { type MusicScene, makeMusic, speaker } from './music';
import type { InParts } from './soundDsp';
import { makeMixer, type Scene } from './soundMixer';

export type { Scene, SoundName };

/** So often the next breaths, birds and crackles are planned, and so far ahead. */
const PLAN_EVERY_MS = 200;
const PLAN_AHEAD = 1;

let ctx: AudioContext | undefined;
let mixer: ReturnType<typeof makeMixer> | undefined;
/** The player has clicked. */
let started = false;
let on = true;
let volume = MIX.volume;
let timer: ReturnType<typeof setInterval> | undefined;
let sleep: ReturnType<typeof setTimeout> | undefined;

const audible = () => on && !document.hidden;
/** A slider feels even when the loudness goes with its square. */
const loudness = () => volume * volume;

/** Fades in and runs, or fades out and then stops the context, to save power. */
function apply(seconds: number) {
  if (!ctx || !mixer) return;
  clearTimeout(sleep);
  clearInterval(timer);
  if (audible()) {
    void ctx.resume();
    mixer.level(loudness(), seconds);
    mixer.tick(ctx.currentTime + PLAN_AHEAD);
    timer = setInterval(() => mixer!.tick(ctx!.currentTime + PLAN_AHEAD), PLAN_EVERY_MS);
  } else {
    mixer.level(0, MIX.fadeOutSeconds);
    music?.hush(MIX.fadeOutSeconds);
    sleep = setTimeout(() => void ctx!.suspend(), MIX.fadeOutSeconds * 1000 + 100);
  }
}

/** Sounds that still have to be made, the first one first. */
const jobs: InParts<void>[] = [];
/** Milliseconds of this work between two pictures, and the time until the next part. */
const SLICE = 3;
const PAUSE = 16;
/** All that this work took between two pictures, for the speed test. */
export const soundWork: number[] = [];

/** Makes all sounds in small parts, from the title on. That is half a second of work, and no picture waits for it.
 * Nothing sounds yet. */
export function prepareSound() {
  if (ctx || typeof AudioContext === 'undefined') return;
  ctx = new AudioContext();
  mixer = makeMixer(ctx, Math.random, later);
}
function later(job: InParts<void>) {
  jobs.push(job);
  if (jobs.length === 1) setTimeout(goOn, PAUSE);
}
function goOn() {
  const start = performance.now();
  while (jobs.length && performance.now() < start + SLICE) if (jobs[0]!.next().done) jobs.shift();
  soundWork.push(performance.now() - start);
  if (jobs.length) setTimeout(goOn, PAUSE);
}
/** All sounds are made. */
export const isSoundReady = () => !!ctx && !jobs.length;

/** Call this from the first click: a browser gives no sound before that. Calling it again does no harm. */
export function startSound() {
  prepareSound();
  if (!ctx) return;
  if (started) {
    if (audible() && ctx.state !== 'running') apply(MIX.fadeOutSeconds);
    return;
  }
  started = true;
  document.addEventListener('visibilitychange', () => apply(MIX.fadeOutSeconds));
  apply(MIX.fadeInSeconds);
}

export function setSoundOn(value: boolean) {
  if (on === value) return;
  on = value;
  if (started) apply(MIX.fadeOutSeconds);
}

export function setVolume(value: number) {
  volume = Math.min(1, Math.max(0, value));
  if (audible()) mixer?.level(loudness(), 0.1);
}

/** What is on the screen now. Call it a few times a second. */
export function hear(scene: Scene) {
  if (audible()) mixer?.hear(scene);
}

export function play(name: SoundName) {
  if (audible()) mixer?.play(name);
}

// ---------- music ----------
let music: ReturnType<typeof makeMusic> | undefined;
let musicGain: GainNode | undefined;
let musicVolume = 0;
let musicScene: MusicScene = { people: 0, season: 'spring', quiet: true };

/** 0 = no music, and then no work for it. */
export function setMusicVolume(value: number) {
  musicVolume = Math.min(1, Math.max(0, value));
  if (ctx) musicGain?.gain.setTargetAtTime(musicVolume ** 2, ctx.currentTime, 0.1);
  if (!musicVolume) music?.hush(0.5);
}
/** The player of the lyre comes when he is asked for the first time. */
function musicNow() {
  if (!ctx || !started || !musicVolume || !audible()) return undefined;
  if (!music) {
    musicGain = ctx.createGain();
    musicGain.gain.value = musicVolume ** 2;
    musicGain.connect(ctx.destination);
    music = makeMusic(speaker(ctx, musicGain, later));
    music.hear(musicScene);
  }
  return music;
}
/** The town as it is now. Call it a few times a second. */
export function hearMusic(scene: MusicScene) {
  musicScene = scene;
  musicNow()?.hear(scene);
}
/** One short phrase, also while the town stands still. */
export const playPhrase = (delay = 0) => musicNow()?.ask(delay);
/** The same for the slider. It ends with the settings, if the town makes no music then. */
export const tryMusic = () => musicNow()?.ask(0, 'slider');
/** An important notice comes: the music makes room for it. */
export const hushMusic = () => music?.hush();

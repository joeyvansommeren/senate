// Plays the music of the game into sound files, faster than time and without a browser, and measures them.
// Use: bun tools/music.ts <folder> [--notes]
// The files are as loud as the game with the slider of the music at its end. The other sounds are not in them.
// --notes also writes each note, with its time and pitch, so that another program can check the sound against it.
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { MODES, MUSIC } from '../src/data/music';
import { TICK_MS } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { countPeople } from '../src/sim/homes';
import { wall } from '../src/sim/story';
import { type MusicScene, makeMusic } from '../src/ui/music';
import { phraseSound, type Stereo } from '../src/ui/musicDsp';
import type { Phrase } from '../src/ui/musicWriter';
import { RATE, samples, seeded } from '../src/ui/soundDsp';
import { LOOP } from '../test/players/plans';
import { newPlayer } from '../test/players/player';

const args = process.argv.slice(2);
const folder = args.find((arg) => !arg.startsWith('--'));
if (!folder) throw new Error('Give the name of a folder');
mkdirSync(folder, { recursive: true });

/** The game looks at the music so often. */
const LOOK = 0.25;

interface Played {
  phrase: Phrase;
  at: number;
  sound: Stereo;
  /** When it began to fade, and for how long. */
  cut?: { at: number; seconds: number };
}

/** Plays so many seconds. "live" is what happens in the town until the next look. */
function record(seconds: number, seed: number, live: (time: number, hush: () => void) => MusicScene) {
  const random = seeded(seed);
  const played: Played[] = [];
  let time = 0;
  const music = makeMusic<Stereo>(
    {
      now: () => time,
      make: (phrase, ready) => ready(phraseSound(phrase, seeded(seed * 1000 + played.length))),
      start(sound, at, phrase) {
        const one: Played = { phrase, at, sound };
        played.push(one);
        return (length) => {
          one.cut = { at: time, seconds: length };
        };
      },
    },
    random,
  );
  for (; time < seconds; time += LOOK) music.hear(live(time, music.hush));
  const out: Stereo = [new Float32Array(samples(seconds)), new Float32Array(samples(seconds))];
  for (const { at, sound, cut } of played)
    for (const [side, data] of sound.entries()) {
      const start = samples(at);
      for (let i = 0; i < data.length && start + i < out[side]!.length; i++) {
        const left = cut ? 1 - ((start + i) / RATE - cut.at) / cut.seconds : 1;
        if (left <= 0) break;
        out[side]![start + i]! += data[i]! * Math.min(1, left);
      }
    }
  return { out, played };
}

/** 16 bits, with a trace of noise so that a soft end does not go in steps. */
function wav([left, right]: Stereo) {
  const random = seeded(1);
  const data = new DataView(new ArrayBuffer(44 + left.length * 4));
  const text = (at: number, words: string) => {
    for (let i = 0; i < words.length; i++) data.setUint8(at + i, words.charCodeAt(i));
  };
  text(0, 'RIFF');
  data.setUint32(4, 36 + left.length * 4, true);
  text(8, 'WAVEfmt ');
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 2, true);
  data.setUint32(24, RATE, true);
  data.setUint32(28, RATE * 4, true);
  data.setUint16(32, 4, true);
  data.setUint16(34, 16, true);
  text(36, 'data');
  data.setUint32(40, left.length * 4, true);
  for (let i = 0; i < left.length; i++)
    for (const [side, list] of [left, right].entries())
      data.setInt16(44 + i * 4 + side * 2, Math.round(list[i]! * 32767 + random() - random()), true);
  return data.buffer;
}

const inDb = (value: number) => (20 * Math.log10(value)).toFixed(1);

async function save(name: string, { out, played }: ReturnType<typeof record>) {
  const file = resolve(folder!, `${name}.wav`);
  await Bun.write(file, wav(out));
  let [peak, jump, silent] = [0, 0, 0];
  for (const side of out)
    for (let i = 1; i < side.length; i++) {
      peak = Math.max(peak, Math.abs(side[i]!));
      jump = Math.max(jump, Math.abs(side[i]! - side[i - 1]!));
    }
  // Silence: a tenth of a second that stays under -65 dB.
  const block = samples(0.1);
  for (let at = 0; at < out[0].length; at += block)
    if (out[0].subarray(at, at + block).every((v) => Math.abs(v) < 10 ** (-65 / 20))) silent += block;
  const lyre = played.flatMap(({ phrase }) => phrase.notes.filter((n) => n.voice === 'lyre' && !n.under));
  const sung = played.reduce((sum, { phrase }) => sum + phrase.seconds, 0);
  console.log(
    `${name}: ${played.length} phrases of ${played.map(({ phrase }) => Math.round(phrase.seconds)).join(', ')} s,`,
    `${(lyre.length / sung).toFixed(2)} notes a second, ${Math.round((silent / out[0].length) * 100)}% silence,`,
    `peak ${inDb(peak)} dBFS, largest jump ${inDb(jump)} dBFS`,
  );
  for (const { phrase, at, cut } of played) {
    const voices = [...new Set(phrase.notes.map((n) => n.voice))].join(', ');
    const mode = MODES[phrase.season].name;
    console.log(`  ${at.toFixed(1).padStart(6)} s  ${mode}, ${voices}${cut ? ', faded' : ''}: ${phrase.key}`);
  }
  if (args.includes('--notes'))
    await Bun.write(
      resolve(folder!, `${name}.json`),
      JSON.stringify(played.map(({ phrase, at, cut }) => ({ ...phrase, at, cut }))),
    );
  if (!Bun.which('afconvert')) return;
  const small = file.replace('.wav', '.m4a');
  rmSync(small, { force: true });
  const made = Bun.spawnSync(['afconvert', '-f', 'm4af', '-d', 'aac@48000', '-b', '128000', file, small]);
  if (made.exitCode) console.error(made.stderr.toString());
}

const always = (season: MusicScene['season'], people: number) => () => ({ season, people, quiet: false });
await save('1-spring-small-town', record(90, 272, always('spring', 120)));
await save('2-summer-large-town', record(90, 1, always('summer', 800)));
await save('3-winter', record(90, 3, always('winter', 400)));

/** Ten minutes of the first episode with a sensible player, at speed 1. */
function tenMinutes() {
  const player = newPlayer(LOOP);
  const { t } = player;
  while (t.state.story!.card >= 0) player.act();
  return (time: number, hush: () => void): MusicScene => {
    // He stops the town for half a minute to think.
    const quiet = time > 200 && time < 230;
    for (let n = 0; !quiet && n < (LOOK * 1000) / TICK_MS; n++) {
      if (t.state.tick % player.habits.pause === 0) player.act();
      t.step();
    }
    const news = t.news.splice(0);
    const isImportant = (key?: string) =>
      wall(t)
        .filter((notice) => notice.key === key)
        .at(-1)?.kind === 'important';
    if (news.some(({ what, key }) => what === 'notice' && isImportant(key))) {
      console.log(`  an important notice at ${time} s`);
      hush();
    }
    return { season: today(t).season, people: countPeople(t), quiet };
  };
}
await save('4-ten-minutes', record(600, 8, tenMinutes()));
console.log(`Silence between two phrases: ${MUSIC.gapSeconds.join(' to ')} s.`);

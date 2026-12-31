// Towns that players built with version 1 of the game, before stores had orders. They were saved by that version, lived
// there for 12 months more, and that end is stored too. Here they open and must live the same 12 months.
import { expect, test } from 'bun:test';
import { MONTH } from '../src/data/year';
import { loadTown, SAVE_VERSION, saveTown } from '../src/sim/save';
import type { State } from '../src/sim/types';
import { playEpisode } from './players/diary';
import { LOOP, STAR } from './players/plans';
import { type Habits, newPlayer } from './players/player';
import { asVersion1, fingerprint } from './version-1';

interface Old {
  save: { version: number; state: State; revision: number };
  /** The fingerprint after each of the 12 months. */
  months: string[];
  /** The state after 12 months. */
  after: State;
}
const file = (name: string) => Bun.file(new URL(`./fixtures/${name}`, import.meta.url));
const zipped = new Uint8Array(await file('version-1-saves.json.gz').arrayBuffer());
const OLD: Record<string, Old> = JSON.parse(new TextDecoder().decode(Bun.gunzipSync(zipped)));

for (const [name, { save, months, after }] of Object.entries(OLD))
  test(`a save of version 1 opens and lives on: ${name}`, () => {
    expect(save.version).toBe(1);
    const { town } = loadTown(JSON.stringify(save));
    expect(JSON.stringify(asVersion1(town!.state))).toBe(JSON.stringify(save.state));
    expect(JSON.parse(saveTown(town!)).version).toBe(SAVE_VERSION);
    const now = months.map(() => {
      for (let i = 0; i < MONTH; i++) town!.step();
      return fingerprint(town!.state);
    });
    expect(JSON.parse(JSON.stringify(asVersion1(town!.state)))).toEqual(after as never);
    expect(now).toEqual(months);
  });

const PLAYERS: Record<string, [typeof LOOP, Partial<Habits>]> = {
  loop: [LOOP, {}],
  star: [STAR, {}],
  'guided loop': [LOOP, { byGuide: true, people: [160, 360] }],
  'star without food': [STAR, { mindsFood: false }],
};
test('both episodes play as in version 1, month by month', async () => {
  const stored: Record<string, string[]> = await file('golden-episodes.json').json();
  for (const [name, [plan, habits]] of Object.entries(PLAYERS)) {
    const player = newPlayer(plan, habits);
    const months: string[] = [];
    const look = () => months.push(fingerprint(player.t.state));
    playEpisode(player, 48, look);
    player.t.startEpisode(2);
    playEpisode(player, 40, look);
    expect(months, name).toEqual(stored[name]);
  }
}, 20000);

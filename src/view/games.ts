// The day of the games: who runs on the sand of the amphitheatre and of the Colosseum, and who sits round it. It lies on the picture of the
// finished work as the races of the circus do: see race.ts.
import { GAMES } from '../data/greatWorks';
import { gamesNow } from '../sim/games';
import { isFinished } from '../sim/greatWorks';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { hasArt, sprite } from './art';
import { tableOf, turnedPoint } from './greatParts';
import { chance } from './life';
import { reducedMotion } from './motion';
import type { Put } from './race';
import { eighthOf, roundsOf } from './raceRun';
import type { View } from './view';

/** Half axes of the sand in tiles, and how deep it lies. */
const SMALL_SAND = { sand: [1.1, 1.45], floor: -0.3 };
/** Pixels of one unit of height in the drawings of art/. */
const UP = 49;
const RUNNERS = ['manA', 'manB', 'manC', 'manD', 'manE', 'manF'];
const STEP = 62;
const STEPS = 8;
/** Two pairs wrestle, and somebody plays. */
const MUSIC = 260;
const CHEERS = 940;
export const hasGames = (t: Town, b: Bld) =>
  (b.kind === 'amphitheatre' || b.kind === 'colosseum') &&
  gamesNow(t, b) &&
  !b.work!.running &&
  (b.kind === 'colosseum' ? isFinished(b) : b.work!.done >= GAMES.thanks.from);

export function drawGames(v: View, b: Bld, side: number, put: Put, lay: (name: string) => void) {
  const isGiant = b.kind === 'colosseum';
  const race = (isGiant ? tableOf('colosseum').race : undefined) as unknown as typeof SMALL_SAND | undefined;
  const { sand, floor } = race ?? SMALL_SAND;
  const clock = reducedMotion() ? 0 : v.life.clock;
  const turn = side % tableOf(isGiant ? 'colosseum' : 'amphitheatre').sides;
  if (isGiant) {
    // Each crowd lies on the smaller one. Every partner town is here, so the house is full.
    const beat = Math.floor(clock / CHEERS) % 2 ? 'b' : 'a';
    for (const full of [1, 2, 3]) lay(`gwl_colosseum_crowd-${full}${beat}_0_${turn}`);
  }
  const people = RUNNERS.map((who, i) => {
    const angle = (roundsOf(clock, i) + i * 0.085 + chance(b.id, i) * 0.04) * 2 * Math.PI;
    const lane = 0.36 + (i % 3) * 0.07;
    const [x, y] = [Math.cos(angle) * sand[0] * lane, Math.sin(angle) * sand[1] * lane];
    const looks = turnedPoint(-Math.sin(angle) * sand[0], Math.cos(angle) * sand[1], turn);
    const heading = [0, 3, 2, 1][Math.floor(eighthOf(looks[0], looks[1]) / 2)];
    return { x, y, name: `P${who}_${Math.floor(clock / STEP + i * 3) % STEPS}_${heading}` };
  });
  people.push({ x: 0, y: 0, name: `Pmusician_${Math.floor(clock / MUSIC) % 4}_0` });
  const placed = people.map((one) => ({ ...one, at: turnedPoint(one.x, one.y, turn) }));
  placed.sort((one, other) => one.at[0] - one.at[1] - (other.at[0] - other.at[1]));
  for (const { at, name } of placed) {
    if (!hasArt(name)) continue;
    const own = sprite(name);
    put(own.texture, (at[0] + at[1]) * 40, (at[0] - at[1]) * 20 - floor * UP, own.pivot.x, own.pivot.y);
    own.destroy();
  }
}

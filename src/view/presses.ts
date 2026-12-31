// The two presses. The house has a picture for the harvest and one for the cold months. On it lie its people: two who tread the
// grapes, or the ass that turns the mill. Then come the lids of the jars that wait for April. See art/groves.py.
import { today } from '../sim/calendar';
import { pressLook } from '../sim/groves';
import type { Town } from '../sim/town';
import type { Bld, Kind } from '../sim/types';

export const PRESS_NAMES: Partial<Record<Kind, string>> = { winePress: 'winepress', olivePress: 'oilpress' };
/** The house of the wine is shut from November on, until the jars are opened. */
const COLD = [11, 12, 1, 2, 3];
const [IDLE, SHUT] = [1, 3];
export const PRESSING = 2;
export function pressStage(t: Town, b: Bld): number {
  if (pressLook(t, b).isPressing) return PRESSING;
  return b.kind === 'winePress' && COLD.includes(today(t).month) ? SHUT : IDLE;
}
/** So many jars stand before the house. */
const JARS = 4;
/** The lids of the closed jars. */
export function lidsOf(t: Town, b: Bld): string | undefined {
  if (b.kind !== 'winePress' || pressStage(t, b) !== SHUT) return undefined;
  const { closed } = pressLook(t, b);
  return closed ? `winelids_${Math.min(JARS, closed)}_0` : undefined;
}
/** Who moves on a press while it works: the picture, how many there are, and milliseconds of each. */
const MOVES: Partial<Record<Kind, { name: string; pictures: number; time: number }>> = {
  winePress: { name: 'winetread', pictures: 8, time: 190 },
  // One round of the ass in seven seconds.
  olivePress: { name: 'oilsweep', pictures: 32, time: 220 },
};
export function pressMoves(b: Bld, clock: number): string | undefined {
  const move = MOVES[b.kind];
  return move && `${move.name}_${1 + (Math.floor(clock / move.time + b.id * 3) % move.pictures)}_0`;
}
/** Smoke rises from the hearth that keeps the oil warm, and in the cold months from the house that watches the jars. */
export const pressSmokes = (t: Town, b: Bld) =>
  b.kind === 'olivePress' ? pressLook(t, b).isPressing : !b.paused && !!lidsOf(t, b);

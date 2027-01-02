// The yard of a farmhouse: one small scene after the other, with a rest between them. Somebody feeds the hens, an old man
// hones his sickle, the dog lies down. In the cold months smoke comes from the oven. It is only picture.
import { today } from '../sim/calendar';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { chance } from './life';
import type { State } from './states';

/** Each scene has four pictures. "time" is milliseconds of one, and "beats" how many of them it lasts. */
const SCENES = {
  feed: { time: 420, beats: 40 },
  hone: { time: 380, beats: 36 },
  // The dog lies down once, and then it sleeps.
  rest: { time: 600, beats: 26, isOnce: true },
} as const;
type Scene = keyof typeof SCENES;
const NAMES = Object.keys(SCENES) as Scene[];
const REST = 9000;
const LENGTH = Math.max(...NAMES.map((name) => SCENES[name].time * SCENES[name].beats)) + REST;
const SMOKE_TIME = 260;
export const isCold = (t: Town) => [12, 1, 2].includes(today(t).month);

/** Work and rest in the yard, but nobody is there when the house has no people. */
export const EMPTY_YARD: State[] = ['nobody', 'paused', 'cutOff', 'burns', 'site'];

/** The picture of the scene that goes on now, without the side of the house. Undefined between two scenes, and in the north, where
 * the yard of the long house has other places. */
export function yardScene(t: Town, b: Pick<Bld, 'id'>, state: State, clock: number): string | undefined {
  if (EMPTY_YARD.includes(state) || t.map.land === 'north') return undefined;
  const now = clock + b.id * 4711;
  const turn = Math.floor(now / LENGTH);
  // Nobody hones a sickle in the snow, and the hens want their grain all year.
  const names = isCold(t) ? NAMES.filter((name) => name !== 'hone') : NAMES;
  const name = names[Math.floor(chance(b.id, turn) * names.length)];
  const scene = SCENES[name];
  const beat = Math.floor((now % LENGTH) / scene.time);
  if (beat >= scene.beats) return undefined;
  return `yard_${name}_work_${1 + ('isOnce' in scene ? Math.min(3, beat) : beat % 4)}_0`;
}
export function ovenSmoke(t: Town, b: Pick<Bld, 'id'>, state: State, clock: number): string | undefined {
  if (EMPTY_YARD.includes(state) || !isCold(t) || t.map.land === 'north') return undefined;
  return `yard_smoke_work_${1 + (Math.floor(clock / SMOKE_TIME + b.id) % 4)}_0`;
}

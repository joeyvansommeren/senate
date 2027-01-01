// People who work on the spot: six pictures of one movement. After some of them everybody rests for a moment, so that
// nothing repeats without an end.
import { chance } from './life';

/** Milliseconds of one picture. */
export const POSES = {
  hammer: 110,
  // A long hammer is slow.
  sledge: 170,
  split: 130,
  chop: 130,
  dig: 160,
  cut: 140,
  bind: 200,
  net: 180,
  netB: 180,
  haul: 160,
  sweep: 170,
  sweepB: 170,
  // Gardeners take their time.
  prune: 260,
  pour: 300,
  weed: 280,
  // On the hill: see art/groves.py.
  vintager: 230,
  gleaner: 250,
  oilreach: 300,
  // A hoe on the field: lift, reach, bite, draw.
  fieldhoe: 210,
  // At the stream: see art/gold.py. Cold and patient work.
  goldscrape: 330,
  goldpour: 360,
  goldstoke: 420,
  goldpan: 340,
  // At a fire: see art/fire.py.
  splash: 240,
  hook: 420,
  lookup: 950,
  lookupB: 1050,
  lookupC: 1150,
  // By the water: see art/water.py. The pair saws up and down without haste.
  adze: 150,
  pegs: 130,
  tarbrush: 260,
  sawpair: 160,
  launchpull: 220,
  launchpullB: 220,
  launchpullC: 220,
  angler: 700,
  panrake: 280,
  saucestir: 420,
  oyster_wade: 420,
  sits: 1500,
  sitsB: 1700,
} as const;
export type Pose = keyof typeof POSES;
const PICTURES = 6;
/** These have fewer. */
const SHORT: Partial<Record<Pose, number>> = { tarbrush: 4, angler: 4, saucestir: 4, oyster_wade: 4 };

/** Movements before a rest, and the length of the rest in milliseconds. Each round is a little different. */
const AT_LEAST = 3;
const MORE = 4;
const REST = 1500;

/** The number of the picture now, from 0 to 5. While somebody rests it is the first one. */
export function workBeat(clock: number, time: number, seed: number, pictures = PICTURES) {
  const movement = time * pictures;
  // The longest round. In a shorter one the rest begins sooner.
  const round = (AT_LEAST + MORE) * movement + REST;
  const at = clock + chance(seed, 11) * round;
  const count = AT_LEAST + Math.floor(chance(seed, Math.floor(at / round)) * MORE);
  const beat = Math.floor((at % round) / time);
  return beat < count * pictures ? beat % pictures : 0;
}
/** The same for a pose with its own time and its own number of pictures. */
export const beatOfPose = (clock: number, does: Pose, seed: number) =>
  workBeat(clock, POSES[does], seed, SHORT[does]);

// Where somebody is at a moment of the shift. His day is a list of stops; between two of them he walks. Everything
// follows from the clock alone, so nobody jumps when the map moves away and comes back.
// Places are tiles from the middle of the building: x goes to its right, y from its front to its back. Sides are those
// of the picture: 0 looks to the front, 1 to the left, 2 to the back, 3 to the right.
import type { Pose } from './poses';

export type Post = [x: number, y: number];
export interface Stop {
  /** The moment at which he leaves for this stop, in milliseconds. */
  from: number;
  at: Post;
  /** He goes there and back, and stands a moment at each end. */
  to?: Post;
  /** What he does there with his hands. */
  does?: Pose;
  looks: number;
  /** Which way he looks at the other end. */
  looksThere?: number;
  /** Pixels above the ground. */
  lift?: number;
  /** When he arrives, he is gone. */
  isLast?: boolean;
}
export interface Moment {
  post: Post;
  looks: number;
  /** Tiles walked, 0 = he stands. */
  way: number;
  does?: Pose;
  lift?: number;
}

/** Milliseconds for one tile. */
export const WALK = 1300;
/** Milliseconds at each end of a way to and fro. */
const STANDS = 6500;

const farFrom = (a: Post, b: Post) => Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);

/** So many tiles along the way from a to b. First along x, then along y, so that no foot slides. */
function along(a: Post, b: Post, walked: number): { post: Post; looks: number } {
  const [dx, dy] = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
  const alongX = Math.abs(b[0] - a[0]);
  const post: Post = [a[0] + dx * Math.min(walked, alongX), a[1] + dy * Math.max(0, walked - alongX)];
  const isOnX = walked < alongX || !dy;
  return { post, looks: isOnX ? (dx > 0 ? 3 : 1) : dy > 0 ? 2 : 0 };
}

/** To and fro, or on the spot. "passed" is the time since he arrived. */
function atStop({ at, to, does, looks, looksThere = looks, lift }: Stop, passed: number): Moment {
  if (!to) return { post: at, looks, way: 0, does, ...(lift && { lift }) };
  const far = farFrom(at, to);
  const half = far * WALK + STANDS;
  // He stands first, so that a long day begins quietly.
  const inTurn = (((passed - STANDS) % (2 * half)) + 2 * half) % (2 * half);
  const isBack = inTurn >= half;
  const walked = (inTurn % half) / WALK;
  if (walked >= far) return isBack ? { post: at, looks, way: 0 } : { post: to, looks: looksThere, way: 0 };
  // Back the same way, so the corner stays where it is.
  const { post, looks: ahead } = along(at, to, isBack ? far - walked : walked);
  return { post, looks: isBack ? (ahead + 2) % 4 : ahead, way: Math.max(0.001, walked) };
}

/** Undefined while he is not there. The stops stand in the order of their times. */
export function whereIs(stops: Stop[], time: number): Moment | undefined {
  let index = -1;
  while (index + 1 < stops.length && stops[index + 1].from <= time) index++;
  if (index < 0) return undefined;
  const stop = stops[index];
  const passed = time - stop.from;
  const before = stops[index - 1];
  // Where he was when he left. The first stop has none: he comes in there, or he was there all the time.
  const left = before ? whereIs(stops.slice(0, index), stop.from - 0.001)?.post : undefined;
  const far = left ? farFrom(left, stop.at) : 0;
  const walked = passed / WALK;
  if (left && walked < far) return { ...along(left, stop.at, walked), way: Math.max(0.001, walked) };
  return stop.isLast ? undefined : atStop(stop, passed - far * WALK);
}

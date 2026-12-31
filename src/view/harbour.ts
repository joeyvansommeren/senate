// The man with the rope at the quay, as those who stand there see him: he holds the barge, the barge leaves, and he is gone. His knot
// and his wet feet are still there. All of it follows from the event in the rules and from the clock of the town. The
// places on the boards follow the picture of the quay, whichever way it looks.
import { BUILDINGS } from '../data/buildings';
import { BOATMAN } from '../data/visits';
import { SCHEDULE } from '../data/year';
import { boatmanAt, boatmanOf, lampMonth } from '../sim/harbour';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { depthOf, groundAt, headingTo, type Point, SIDES } from './camera';
import { place } from './life';
import type { View } from './view';

/** Tiles from the edge of the boards, where the barge lies: "in" goes to the land. The crane stands on the other half. */
interface Spot {
  in: number;
  along: number;
}
/** The boards reach so far over the water. */
const OVER = 0.32;
const POST: Spot = { in: 0.17, along: -0.4 };
const MAN: Spot = { in: 0.56, along: -0.4 };
const ROPE: Spot = { in: -0.15, along: -0.4 };
const FEET: Spot = { in: 0.62, along: -0.4 };
const LAMP: Spot = { in: 0.2, along: 0.05 };
const WOMAN: Spot = { in: 1.05, along: -1 };
const SON: Spot = { in: 0.95, along: -0.74 };

/** Ticks until the rope is tight, and until he lets it go. */
const TIGHT = 14;
const [, GONE] = BOATMAN.hush;

/** His own people make room for the moment. */
export const isQuayWatching = (t: Town, b: Bld) => boatmanAt(t) !== undefined && boatmanOf(t)?.b === b;

/** The place on the map, and where he stands to look at the rope. Undefined while the quay has no picture. */
function frameOf(v: View, b: Bld) {
  const front = v.fronts.get(b.id);
  if (front === undefined) return undefined;
  const half = BUILDINGS[b.kind].size / 2;
  const [ox, oy] = SIDES[front];
  const middle: Point = [b.x + half, b.y + half];
  const edge = half + OVER;
  const at = (spot: Spot): Point => [
    middle[0] + ox * (edge - spot.in) + oy * spot.along,
    middle[1] + oy * (edge - spot.in) - ox * spot.along,
  ];
  return { middle, at, out: [ox, oy] as Point };
}
/** Where who stands near looks, and whom nobody stands on. */
export function harbourFocus(v: View, t: Town): Point | undefined {
  const boatman = boatmanOf(t);
  return boatman && frameOf(v, boatman.b)?.at(MAN);
}

export function drawHarbour(v: View, t: Town, part: number) {
  const boatman = boatmanOf(t);
  if (!boatman) return;
  const { b, event } = boatman;
  const hasKnot = t.month() <= event.at + BOATMAN.hangs;
  const hasLamp = event.taken !== undefined && (hasKnot || t.month() <= (lampMonth(t) ?? 0));
  if (!hasKnot && !hasLamp) return;
  const picture = v.buildings.get(b.id);
  const frame = frameOf(v, b);
  if (!frame || !picture?.sprite || !picture.box.visible) return;
  const { middle, at, out } = frame;
  const show = (key: string, pose: string, spot: Spot, looks: Point) => {
    const [x, y] = at(spot);
    // The quay is flat, so nobody stands behind it.
    const ahead = Math.max(0.05, depthOf(v, t, x, y) - depthOf(v, t, ...middle));
    place(v, t, `crew ${b.id} ${key}`, `P${pose}_${headingTo(v, ...looks)}`, {
      x,
      y,
      up: groundAt(t, b.x, b.y),
      depth: picture.depth + ahead,
      alpha: picture.alpha,
    });
  };
  const ticks = boatmanAt(t);
  const time = ticks === undefined ? Number.POSITIVE_INFINITY : ticks + part;
  const holdsRope = time < SCHEDULE.loading;
  const isTight = time >= TIGHT;
  if (hasKnot) show('harbourKnot', `mooring_${isTight ? 1 : 0}`, POST, out);
  if (time < GONE) {
    show('harbourMan', `stranger_${holdsRope && isTight ? 1 : 0}`, MAN, out);
    if (holdsRope) show('harbourRope', `towline_${isTight ? 1 : 0}`, ROPE, out);
  } else if (ticks !== undefined) show('harbourFeet', 'wetfeet_0', FEET, [-out[0], -out[1]]);
  if (hasLamp) show('harbourLamp', 'votive_0', LAMP, out);
  if (t.month() !== event.at) return;
  // She looks at him first, and then over the water for him.
  const towards: Point = [out[1], -out[0]];
  const looks = time < GONE ? towards : out;
  show('harbourWoman', 'womanB_0', WOMAN, looks);
  show('harbourWoman son', 'boy_0', SON, looks);
}

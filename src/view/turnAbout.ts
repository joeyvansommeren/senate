// A cart that goes back the way it came. For the rules it has turned already, and here it does so slowly enough to follow:
// the driver walks round first, then the donkey, and the cart comes last. Each one shows its side in between.
import { show } from './art';
import { TILE_X, TILE_Y } from './camera';
import type { Figure } from './people';

/** Milliseconds at speed 1. The rules let a cart stand for 1,500, and the hands at its door take 720 of them. */
const TIME = 520;
/** The part of that time in which one of the three turns, and how much later the next one begins. */
const [OWN, LATER] = [0.64, 0.18];
/** Where they stand, in tiles before the point where the cart stands on the map, and to its right: see art/people.py. The
 * order is that of Figure.parts, and the driver holds the donkey by the head. */
const CART = [
  { ahead: -0.42, right: 0, begins: 2 * LATER },
  { ahead: 0.26, right: 0, begins: LATER },
  { ahead: 0.52, right: 0.33, begins: 0 },
];
/** An ox cart is one picture, from its wheels to its oxen. A block on it is a second picture at the same place. */
const OX_CART = [{ ahead: 0, right: 0, begins: 0 }];

export interface Turning {
  /** The direction of the map in which it came. */
  from: number;
  /** 0 to 1. */
  age: number;
}

/** So many milliseconds of the calm clock later. A quick town has less time for it. */
export function goOnTurning(turning: Turning, passed: number, speed: number) {
  turning.age += (passed * (0.4 + 0.6 * Math.max(1, speed))) / TIME;
}

/** The direction for an angle in quarters, as in SIDES. */
const towards = (quarters: number) => {
  const angle = (quarters * Math.PI) / 2;
  return [-Math.sin(angle), Math.cos(angle)];
};
/** The place of a part that looks this way: tiles in the turned map. */
function placeAt({ ahead, right }: (typeof CART)[number], quarters: number) {
  const [[ax, ay], [rx, ry]] = [towards(quarters), towards(quarters + 1)];
  return [ax * ahead + rx * right, ay * ahead + ry * right];
}

/** All parts at this moment. "turn" is the quarter turn of the map. */
export function posesOf({ from, age }: Turning, turn: number, parts = 3) {
  const isTeam = parts === CART.length;
  return (isTeam ? CART : OX_CART).map((place, part) => {
    const own = Math.min(1, Math.max(0, (age - place.begins) / (isTeam ? OWN : 1)));
    // Slow at both ends. To the left, over the street: the other side of the way is there, and its own side has the doors.
    const done = own * own * (3 - 2 * own);
    const quarters = from + turn - 2 * done;
    const heading = Math.round(quarters);
    const [x, y] = placeAt(place, quarters);
    const [drawnX, drawnY] = placeAt(place, heading);
    const [dx, dy] = [x - drawnX, y - drawnY];
    return {
      part,
      heading: ((heading % 4) + 4) % 4,
      // Six pictures of its walk while it goes round.
      frame: own > 0 && own < 1 ? Math.floor(own * 6) : 0,
      off: [Math.round((dx - dy) * TILE_X), Math.round((dx + dy) * TILE_Y)],
      depth: x + y,
    };
  });
}

/** Shows them in the middle of their turn. */
export function showTurning(figure: Figure, turning: Turning, turn: number) {
  const poses = posesOf(turning, turn, figure.parts.length).sort((a, b) => a.depth - b.depth);
  if (poses.length < figure.parts.length) {
    // The block turns with the cart below it, and has one picture for each direction.
    const [{ heading, frame }] = poses;
    figure.parts.forEach((part, i) => {
      show(figure.bodies[i], `P${part}_${i ? 0 : frame}_${heading}`);
    });
    figure.pose = 'turns';
    return;
  }
  poses.forEach(({ part, heading, frame, off }, i) => {
    const body = figure.bodies[i];
    show(body, `P${figure.parts[part]}_${frame}_${heading}`);
    body.position.set(off[0], off[1]);
  });
  // The next picture sets all of them again.
  figure.pose = 'turns';
}

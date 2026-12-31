// The wolf in the street, as the neighbours see him: he runs from the gate to the one door with the smoke, looks at it, and runs back.
// Then the smith comes, and leaves a bowl. The way and the hour follow from the event in the rules: see sim/wolf.ts.
import { BUILDINGS } from '../data/buildings';
import { WOLF } from '../data/visits';
import { xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import { wayTo, wolfAt, wolfOf } from '../sim/wolf';
import { headingTo, type Point } from './camera';
import { surfaceAt } from './height';
import { place } from './life';
import { visitorPoint } from './roadVisit';
import type { View } from './view';

/** His pictures in art/visits.py: four of a trot, and one in which he stands and looks. He trots twice in one tile, so that a
 * foot on the ground stays where it is. */
const TROT = { pictures: 4, inOneTile: 2 };
const LOOKS = 4;
/** Tiles in which the neighbour hears him come. */
const HEARS = 6;
const NEAR = 2.5;
/** Ticks after which the smith has seen him go. */
const SMITH = 90;

/** Where the wolf is now. */
export function wolfPoint(t: Town, part = 0): Point | undefined {
  const wolf = wolfAt(t, part);
  return wolf && visitorPoint(t, wolf.way, wolf.steps);
}

export function drawWolf(v: View, t: Town, part: number) {
  const guest = wolfOf(t);
  if (!guest || t.month() > guest.event.at + WOLF.hangs) return;
  const { b, event } = guest;
  const way = wayTo(t, b);
  if (!way) return;
  const door = xyOf(t, way[way.length - 1]).map((n) => n + 0.5) as Point;
  const half = BUILDINGS[b.kind].size / 2;
  const [hx, hy] = [b.x + half - door[0], b.y + half - door[1]];
  /** To the wall of the house, and along it. */
  const wall: Point = Math.abs(hx) > Math.abs(hy) ? [Math.sign(hx), 0] : [0, Math.sign(hy)];
  const at = (near: number, along: number): Point => [
    door[0] + wall[0] * near + wall[1] * along,
    door[1] + wall[1] * near - wall[0] * along,
  ];
  const show = (key: string, pose: string, [x, y]: Point, [lx, ly]: Point) =>
    place(v, t, `crew ${b.id} ${key}`, `P${pose}_${headingTo(v, lx, ly)}`, { x, y, up: surfaceAt(t, x, y) });

  const wolf = wolfAt(t, part);
  const here = wolfPoint(t, part);
  if (wolf && here) {
    const i = Math.min(Math.floor(wolf.steps), way.length - 2);
    const [[x, y], [nx, ny]] = [xyOf(t, way[i]), xyOf(t, way[i + 1])];
    const sign = wolf.does === 'returns' ? -1 : 1;
    const ahead: Point = wolf.does === 'looks' ? wall : [(nx - x) * sign, (ny - y) * sign];
    // Counted along the way that he has gone: on his way back the steps to the gate get less, and he still walks forward.
    const gone = (wolf.does === 'returns' ? wolf.ticks - wolf.back : wolf.ticks) / WOLF.tile;
    const trot = Math.floor(gone * TROT.inOneTile * TROT.pictures) % TROT.pictures;
    const pose = wolf.does === 'looks' ? LOOKS : trot;
    show('wolf', `silverwolf_${pose}`, here, ahead);
    const far = Math.hypot(here[0] - door[0], here[1] - door[1]);
    // He lives across the street, and steps back into his own door.
    const spot = at(-0.34, 0.42);
    if (far <= HEARS)
      show('wolfNeighbour', `startled_${far <= NEAR ? 1 : 0}`, spot, [here[0] - spot[0], here[1] - spot[1]]);
  }
  if (wolf && wolf.ticks < wolf.back + SMITH) return;
  show('wolfBowl', 'milk_0', at(0.42, 0.36), wall);
  if (t.month() === event.at) show('wolfSmith', 'smith_0', at(0.24, -0.26), wall);
}

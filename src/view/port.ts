// What belongs to a port and stands beside its picture: the pier in the water, the crane with its wheel, the breakwater, and the people.
// All of it lies on the points of art/water_points.py.

import { BUILDINGS } from '../data/buildings';
import { isPostKind, PORT } from '../data/posts';
import { DEEP } from '../data/terrain';
import { inside, tileAt } from '../sim/ground';
import { isOpenPost } from '../sim/posts';
import { berthOf, onMapOf, shoreSide } from '../sim/shoreSide';
import type { Town } from '../sim/town';
import type { Bld, GuestPartner } from '../sim/types';
import { wayToEdge } from '../sim/water';
import { depthOf, groundAt, type Point } from './camera';
import { isNear, place } from './life';
import type { Worker } from './posts';
import type { View } from './view';
import points from './waterPoints.json';

/** Pixels from the ground to the floor of the port and of its pier. */
export const PORT_FLOOR = 8;
const PIER: Point = [points.port.pier.x, points.port.pier.y];
/** Milliseconds of one of the eight pictures of the wheel. Two men walk in it. */
const WHEEL = 260;
const TURNS = 8;

/** Somebody loads or unloads here now. */
export const isBusyPort = (t: Town, b: Bld) =>
  t.state.walkers.some((w) => w.job === 'barge' && w.bld === b.id && w.wait > 0);

/** Where a vessel lies at this port, and the way out from the pier. */
export function berthInPicture(t: Town, b: Bld): { at: Point; out: Point } | undefined {
  const side = shoreSide(t, b);
  const berth = berthOf(t, b);
  if (side === undefined || !berth) return undefined;
  const { x, y } = points.port.berths[berth.side < 0 ? 0 : 1];
  const at = onMapOf(b, side, [x, y]);
  const [farX, farY] = onMapOf(b, side, [x + berth.side, y]);
  return { at: [...at], out: [farX - at[0], farY - at[1]] };
}
/** The other side of the pier, for a ship of our own. */
export function secondBerth(t: Town, b: Bld): Point | undefined {
  const side = shoreSide(t, b);
  const berth = berthOf(t, b);
  if (side === undefined || !berth) return undefined;
  const { x, y } = points.port.berths[berth.side < 0 ? 1 : 0];
  const isFree = [-1.2, 0, 1.2].every((far) => isWater(t, onMapOf(b, side, [x, y + far])));
  return isFree ? [...onMapOf(b, side, [x, y])] : undefined;
}
function isWater(t: Town, [x, y]: readonly [number, number]) {
  const [a, c] = [Math.floor(x), Math.floor(y)];
  return inside(t, a, c) && DEEP.includes(t.map.terrain[tileAt(t, a, c)]);
}

/** Two pieces of the breakwater, on the side of the pier where no ship goes. A narrow river may have no room for them. */
const WALLS = [-3.5, 3.5, -4.5, 4.5, -5.5, 5.5, -6.5, 6.5];
const known = new WeakMap<Bld[], Point[]>();
function wallOf(t: Town, b: Bld, side: number): Point[] {
  const list = t.listOf('port', ['port']);
  let pieces = known.get(list);
  if (pieces) return pieces;
  const way = new Set(wayToEdge(t, b) ?? []);
  const isFree = (at: Point) =>
    [-0.5, 0.5].every((dx) =>
      [-0.5, 0.5].every((dy) => {
        const [x, y] = onMapOf(b, side, [at[0] + dx, at[1] + dy]);
        return isWater(t, [x, y]) && !way.has(tileAt(t, Math.floor(x), Math.floor(y)));
      }),
    );
  const x = WALLS.find((one) =>
    [
      [one, -3.5],
      [one, -5.5],
    ].every((at) => isFree(at as Point)),
  );
  pieces =
    x === undefined
      ? []
      : [
          [x, -3.5],
          [x, -5.5],
        ];
  known.set(list, pieces);
  return pieces;
}

export function drawPorts(v: View, t: Town) {
  for (const b of t.listOf('port', ['port'])) {
    const side = shoreSide(t, b);
    if (side === undefined || !isNear(v, t, b.x + 2, b.y + 2, 8)) continue;
    const seen = (side + v.turn) % 4;
    const done = b.work?.done ?? 0;
    const show = (key: string, name: string, at: Point, lift = 0, ahead = 0, hasShade = true) => {
      const [x, y] = onMapOf(b, side, at);
      place(v, t, `port ${b.id} ${key}`, `${name}_${seen}`, {
        x,
        y,
        up: groundAt(t, b.x, b.y) + lift,
        depth: depthOf(v, t, x, y) + ahead,
        ...(hasShade && { shade: `${name}_${seen}_s` }),
      });
    };
    const pier = `pier_${done >= PORT.pier ? 2 : 1}_0`;
    show('pier', pier, PIER, 0, -0.6);
    if (done >= PORT.wall || (done === PORT.office && b.work?.running)) {
      const stage = done >= PORT.wall ? 2 : 1;
      wallOf(t, b, side).forEach((at, i) => {
        show(`wall ${i}`, `breakwater_${stage}_${i}`, at);
      });
    }
    if (done >= PORT.crane && v.buildings.get(b.id)?.sprite) {
      const turn = isBusyPort(t, b) ? 2 + (Math.floor(v.life.clock / WHEEL) % TURNS) : 1;
      show('crane', `portcrane_${turn}_0`, [0, 0], PORT_FLOOR, 0.02, false);
    }
  }
}

/** Most porters that show at one port. */
const PORTERS = 2;
/** The people of an inn or a port, as posts beside the building. */
export function postCrew(t: Town, b: Bld): Worker[] {
  if (!isPostKind(b.kind) || !isOpenPost(b) || !b.staffed) return [];
  if (b.kind === 'gateInn')
    return [
      { who: 'matron', at: [0.4, -1.5], looks: 0 },
      { who: 'boy', at: [-0.4, -0.6], to: [0.9, 0.4], looks: 3, looksThere: 1 },
    ];
  const crew: Worker[] = [];
  if ((b.work?.done ?? 0) >= PORT.office) {
    const [{ x, y, side }] = points.port.spots.portclerk;
    crew.push({ who: 'portclerk', at: [x, y], looks: side });
  }
  if (isBusyPort(t, b)) {
    const ways: Worker[] = [
      { who: 'amphora_porter', at: [0.3, -4.4], to: [0.3, -1], looks: 2, looksThere: 0 },
      { who: 'salt_basket', at: [-0.3, -1.2], to: [-0.3, -4], looks: 0, looksThere: 2 },
    ];
    crew.push(...ways.slice(0, PORTERS));
  } else {
    const [{ x, y, side }] = points.pier.spots.angler;
    crew.push({ who: 'fisher', does: 'angler', at: [x + PIER[0], y + PIER[1]], looks: side });
  }
  return crew;
}
/** Is this place, counted from the middle of the port, on its floor or on its pier? */
export const isOnPortFloor = ([x, y]: Point) => {
  const half = BUILDINGS.port.size / 2;
  return (Math.abs(x) <= half && Math.abs(y) <= half) || (Math.abs(x) <= 1 && y < -half && y > -half - 3);
};
/** Partners who come with mules, and not with oxen. */
export const WITH_MULES: GuestPartner[] = ['volaterrae', 'perusia', 'luca', 'bononia', 'ticinum', 'bergomum'];

// What belongs to a port and stands beside its picture: the pier in the water, the crane with its wheel, the breakwater, and the people.
// All of it lies on the points of art/water_points.py.

import { BUILDINGS } from '../data/buildings';
import { isPostKind, PORT } from '../data/posts';
import { DEEP } from '../data/terrain';
import { inside, tileAt, xyOf } from '../sim/ground';
import { breakwaterOf } from '../sim/offshore';
import { isOpenPost } from '../sim/posts';
import { berthOf, isWharf, onMapOf, shoreSide } from '../sim/shoreSide';
import type { Town } from '../sim/town';
import type { Bld, GuestPartner } from '../sim/types';
import { hasArt } from './art';
import { depthOf, groundAt, type Point } from './camera';
import { isNear, place } from './life';
import type { Worker } from './posts';
import type { View } from './view';
import { drawWetWalls } from './waterFoot';
import { hasWharfArt } from './waterPictures';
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

/** The stage of a wharf, two tiles wide and one out, and the barge that lies along it. */
const STAGE: Point = [points.wharf.stage.x, points.wharf.stage.y];
const ALONG_STAGE: Point = [points.wharf.berths[0].x, points.wharf.berths[0].y];
const hasStage = (t: Town, b: Bld) => isWharf(t, b) && hasWharfArt();

/** Where a vessel lies at this port, and the way out from the pier. */
export function berthInPicture(t: Town, b: Bld): { at: Point; out: Point } | undefined {
  const side = shoreSide(t, b);
  const berth = berthOf(t, b);
  if (side === undefined || !berth) return undefined;
  if (hasStage(t, b)) {
    const [x, y] = onMapOf(b, side, ALONG_STAGE);
    const [farX, farY] = onMapOf(b, side, [ALONG_STAGE[0], ALONG_STAGE[1] - 1]);
    return { at: [x, y], out: [farX - x, farY - y] };
  }
  const { x, y } = points.port.berths[berth.side < 0 ? 0 : 1];
  const at = onMapOf(b, side, [x, y]);
  const [farX, farY] = onMapOf(b, side, [x + berth.side, y]);
  return { at: [...at], out: [farX - at[0], farY - at[1]] };
}
/** The other side of the pier, for a ship of our own, and a second one beside her. */
export function secondBerths(t: Town, b: Bld): Point[] {
  const side = shoreSide(t, b);
  const berth = berthOf(t, b);
  if (side === undefined || !berth) return [];
  const { x, y } = points.port.berths[berth.side < 0 ? 1 : 0];
  return [0, 1].flatMap((out): Point[] => {
    const at = x - out * berth.side;
    const isFree = [-1.2, 0, 1.2].every((far) => isWater(t, onMapOf(b, side, [at, y + far])));
    return isFree ? [[...onMapOf(b, side, [at, y])]] : [];
  });
}
function isWater(t: Town, [x, y]: readonly [number, number]) {
  const [a, c] = [Math.floor(x), Math.floor(y)];
  return inside(t, a, c) && DEEP.includes(t.map.terrain[tileAt(t, a, c)]);
}

const known = new WeakMap<Bld[], Point[]>();
/** The same pieces until somebody builds or removes a port. */
function wallOf(t: Town, b: Bld): Point[] {
  const list = t.listOf('port', ['port']);
  const pieces = known.get(list) ?? breakwaterOf(t, b);
  known.set(list, pieces);
  return pieces;
}

export function drawPorts(v: View, t: Town) {
  for (const b of t.listOf('port', ['port'])) {
    const side = shoreSide(t, b);
    if (side === undefined || !isNear(v, t, b.x + 2, b.y + 2, 8)) continue;
    const seen = (side + v.turn) % 4;
    const done = b.work?.done ?? 0;
    // The bank may be higher than the water. A pier and a wall stand in the water, and only the crane on the floor of the port.
    const [ground, water] = levelsOf(t, b);
    const show = (key: string, name: string, at: Point, up: number, ahead = 0, hasShade = true) => {
      const [x, y] = onMapOf(b, side, at);
      place(v, t, `port ${b.id} ${key}`, `${name}_${seen}`, {
        x,
        y,
        up,
        depth: depthOf(v, t, x, y) + ahead,
        ...(hasShade && { shade: `${name}_${seen}_s` }),
      });
    };
    if (hasStage(t, b)) {
      const isHigh = ground > water;
      const step = done >= PORT.pier ? 2 : 1;
      // Below a high bank its picture leaves out what the bank hides.
      show('pier', `${isHigh ? 'wharflow' : 'wharfstage'}_${step}_0`, STAGE, water, -0.6, !isHigh);
      // Its third part. Until the picture is packed one sees only what it does.
      if (done >= PORT.crane && hasArt('wharfcrane_1_0_0'))
        show('crane', 'wharfcrane_1_0', [0, 0], ground, 0.02, false);
      if (isHigh && step === 2) show('steps', 'wharfsteps_1_0', STAGE, water, -0.55, false);
      continue;
    }
    drawWetWalls(v, t, b, side);
    const pier = `pier_${done >= PORT.pier ? 2 : 1}_0`;
    show('pier', pier, PIER, water, -0.6);
    if (done >= PORT.wall || (done === PORT.office && b.work?.running)) {
      const stage = done >= PORT.wall ? 2 : 1;
      // The first one is the head, and all others are the same piece.
      wallOf(t, b).forEach((at, i) => {
        show(`wall ${i}`, `breakwater_${stage}_${i ? 0 : 1}`, at, water);
      });
    }
    if (done >= PORT.crane && v.buildings.get(b.id)?.sprite) {
      const turn = isBusyPort(t, b) ? 2 + (Math.floor(v.life.clock / WHEEL) % TURNS) : 1;
      show('crane', `portcrane_${turn}_0`, [0, 0], ground + PORT_FLOOR, 0.02, false);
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
  const isSmall = hasStage(t, b);
  const crew: Worker[] = [];
  if ((b.work?.done ?? 0) >= (isSmall ? PORT.crane : PORT.office)) {
    const [{ x, y, side }] = (isSmall ? points.wharf : points.port).spots.portclerk;
    crew.push({ who: 'portclerk', at: [x, y], looks: side });
  }
  if (isBusyPort(t, b)) {
    const far = isSmall ? -2.8 : -4.4;
    const ways: Worker[] = [
      { who: 'amphora_porter', at: [0.3, far], to: [0.3, -1], looks: 2, looksThere: 0 },
      { who: 'salt_basket', at: [-0.3, -1.2], to: [-0.3, far + 0.4], looks: 0, looksThere: 2 },
    ];
    const [ground, water] = levelsOf(t, b);
    // Below a high bank they go over the stairs, and there is room for one.
    if (isSmall && ground > water)
      ways.splice(0, 2, {
        who: 'amphora_porter',
        at: [STAIRS.top + 0.3, STAIRS.y],
        to: [STAIRS.foot - 0.2, STAIRS.y],
        looks: 2,
        looksThere: 0,
      });
    crew.push(...ways.slice(0, PORTERS));
  } else {
    const [{ x, y, side }] = (isSmall ? points.wharf : points.pier).spots.angler;
    const at: Point = isSmall ? [x, y] : [x + PIER[0], y + PIER[1]];
    crew.push({ who: 'fisher', does: 'angler', at, looks: side });
  }
  return crew;
}
/** Pixels up to the boards under this place, counted from the middle of the port, if it lies on its floor or on its pier. From a high bank
 * people go down to the pier on the last steps before it. */
export function portFloorAt(t: Town, b: Bld, [x, y]: Point): number | undefined {
  const half = BUILDINGS.port.size / 2;
  const [ground, water] = levelsOf(t, b);
  if (hasStage(t, b)) {
    if (ground > water && y < -half && y > STAIRS.y - STAIRS.half) {
      // The stairs lie along the face of the bank: down from the right to the left.
      const part = (STAIRS.top - x) / (STAIRS.top - STAIRS.foot);
      return ground + (water + DECK - ground) * Math.min(1, Math.max(0, part));
    }
    // Earth on the bank, and the boards of the stage one tile out.
    if (Math.abs(x) > 1 || y > -half || y < -half - 1) return undefined;
    return ground + (water + DECK - ground) * Math.min(1, (-half - y) / STEPS);
  }
  if (Math.abs(x) <= half && Math.abs(y) <= half) return ground + PORT_FLOOR;
  if (Math.abs(x) > 1 || y > -half || y < -half - 3) return undefined;
  return ground + (water - ground) * Math.min(1, (-half - y) / STEPS) + PORT_FLOOR;
}
/** wharfsteps in art/coast.py, counted from the middle of the plot. */
const STAIRS = { y: -2.17, half: 0.2, top: 0.42, foot: -0.72 };
const STEPS = 0.6;
/** Pixels up to the boards of a wharf. */
const DECK = Math.round((points.wharf.deck / points.port.floor) * PORT_FLOOR);
/** Pixels up to the ground of the port and to the water before it. */
function levelsOf(t: Town, b: Bld): [ground: number, water: number] {
  const ground = groundAt(t, b.x, b.y);
  const berth = berthOf(t, b);
  return [ground, berth ? groundAt(t, ...xyOf(t, berth.tile)) : ground];
}
/** Partners who come with mules, and not with oxen. */
export const WITH_MULES: GuestPartner[] = ['volaterrae', 'perusia', 'luca', 'bononia', 'ticinum', 'bergomum'];

// The ground of the theatre. People first sit on grass: on the side of a hill, or on a bank of earth that they heap up on
// flat land. The land itself takes that shape here, so it has the grass of every season and needs no picture of its own.
import type { Back } from '../data/theatre';
import { THEATRE } from '../data/theatre';
import { theatreBack } from '../sim/theatreLand';
import type { Town } from '../sim/town';
import type { Kind } from '../sim/types';

const HALF = THEATRE.side / 2;

export interface TheatreGround {
  /** The middle on the map. */
  x: number;
  y: number;
  /** Which way the stage lies from the middle, on the map. */
  front: [x: number, y: number];
  /** The level at the stage. */
  low: number;
  isBank: boolean;
  /** While men still heap it up it is lower. */
  grown: number;
}

/** The high side of the land is at the back, so the stage lies on the other side. */
const FRONTS: Record<Back, [number, number]> = {
  north: [0, 1],
  east: [-1, 0],
  south: [0, -1],
  west: [1, 0],
  // On level ground the player may see the stage, and the sun lights its wall.
  arches: [0, -1],
};
/** The side of the pictures that this front needs while the map is not turned. See SIDES in camera.ts. */
export const theatreSide = (back: Back) => ({ north: 0, east: 1, south: 2, arches: 2, west: 3 })[back];

/** "planned" is a building that is only in the hand of the player. */
export function theatreGrounds(
  t: Town,
  planned?: { kind: Kind; x: number; y: number },
): Map<number, TheatreGround> | undefined {
  const { size, height } = t.map;
  let tiles: Map<number, TheatreGround> | undefined;
  const all: { x: number; y: number; back: Back; done: number }[] = t.state.blds.flatMap((b) =>
    b.kind === 'theatre' && b.theatre
      ? [{ x: b.x, y: b.y, back: b.theatre.back, done: b.work?.done ?? 0 }]
      : [],
  );
  const plannedBack = planned?.kind === 'theatre' && theatreBack(t.map, planned.x, planned.y);
  if (planned && plannedBack) all.push({ ...planned, back: plannedBack, done: 1 });
  for (const b of all) {
    const isBank = b.back === 'arches';
    // From the second stage on the arches carry the seats.
    if (isBank && b.done > 1) continue;
    const own: number[] = [];
    for (let y = b.y; y < b.y + THEATRE.side; y++)
      for (let x = b.x; x < b.x + THEATRE.side; x++) own.push(y * size + x);
    const low = Math.min(...own.map((tile) => height[tile]));
    const ground = {
      x: b.x + HALF,
      y: b.y + HALF,
      front: FRONTS[b.back],
      low,
      isBank,
      grown: b.done ? 1 : 0.45,
    };
    tiles ??= new Map();
    for (const tile of own) tiles.set(tile, ground);
  }
  return tiles;
}

const soft = (n: number) => {
  const c = Math.min(1, Math.max(0, n));
  return c * c * (3 - 2 * c);
};
/** Tiles over which the shaped ground goes over into the land around it. */
const HEM = 0.5;

/** The height at a point in levels. "natural" is what the land would be there without a theatre. */
export function theatreHeight(
  { x, y, front, low, isBank, grown }: TheatreGround,
  px: number,
  py: number,
  natural: number,
) {
  const [dx, dy] = [px - x, py - y];
  /** Tiles from the middle to the back, and to the side. */
  const deep = -(dx * front[0] + dy * front[1]);
  const aside = Math.abs(dx * front[1] - dy * front[0]);
  if (isBank) {
    const away = deep > 0 ? Math.hypot(aside, deep) : aside;
    const inner = soft((away - 0.85) / 1.2);
    const outer = soft((HALF - 0.03 - away) / 0.6);
    return natural + 0.7 * grown * Math.min(inner, outer) * soft((deep + 0.6) / 0.55);
  }
  // Never so steep that it hides the next row from somebody who looks at it from behind.
  const part = Math.min(1, Math.max(0, (deep + 0.13 * aside * aside + 0.1) / 2.45));
  const rise = (part + soft(part)) / 2;
  const own = soft((HALF - Math.max(aside, Math.abs(deep))) / HEM);
  return natural + (low + rise - natural) * own;
}

/** So many rows of people find a place on the grass. */
export const GRASS_ROWS = 5;
/** Where people sit row above row, their feet tread narrow steps into the grass: dark below a row, light on its edge. */
export function trodRow(up: number) {
  if (up < 0.06 || up > 0.94) return 0;
  const part = (up * GRASS_ROWS) % 1;
  if (part < 0.24) return -2;
  return part > 0.8 ? 1 : 0;
}
/** The place before the seats where the grass is worn away. */
export const isTrodden = ({ x, y, front }: TheatreGround, tx: number, ty: number) => {
  const [dx, dy] = [tx + 0.5 - x, ty + 0.5 - y];
  const ahead = dx * front[0] + dy * front[1];
  return ahead > -0.5 && ahead < 1.5 && Math.abs(dx * front[1] - dy * front[0]) < 1.5;
};

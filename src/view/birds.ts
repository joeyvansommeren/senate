// Birds in the air and a ship on the sea. Each flight is a long loop over its own place, with its own pauses, so that two
// of them never do the same at the same moment.
import { isTemple } from '../data/gods';
import { tileHash } from '../data/hash';
import { TERRAIN } from '../data/terrain';
import { today } from '../sim/calendar';
import { inside, neighbours, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { MapDef } from '../sim/types';
import { depthOf, headingTo } from './camera';
import { seenOn } from './edge';
import { middleOfBuilding } from './flocks';
import { surfaceAt } from './height';
import { chance, isNear, place } from './life';
import { reducedMotion } from './motion';
import type { View } from './view';

type Bird = 'swallow' | 'gull' | 'dove_fly' | 'heron_fly';
interface Wing {
  /** Milliseconds of one picture, and for one tile. */
  time: number;
  tile: number;
  /** Pixels above the ground, the lowest and the highest. */
  low: number;
  high: number;
  /** The part of the time in which it moves its wings. Else it glides. */
  flaps: number;
  /** Seconds in the air, and seconds away. */
  stays: number;
  away: number;
  most: number;
  /** Tiles from the middle of the loop to its long side. */
  wide: number;
}
const WINGS: Record<Bird, Wing> = {
  swallow: { time: 90, tile: 300, low: 46, high: 78, flaps: 0.45, stays: 34, away: 30, most: 3, wide: 3.4 },
  gull: { time: 160, tile: 640, low: 48, high: 90, flaps: 0.3, stays: 60, away: 22, most: 2, wide: 4 },
  dove_fly: { time: 80, tile: 380, low: 62, high: 84, flaps: 0.75, stays: 16, away: 62, most: 3, wide: 4.4 },
  heron_fly: { time: 180, tile: 620, low: 60, high: 90, flaps: 0.7, stays: 22, away: 95, most: 1, wide: 6 },
};
/** Frame 1 is a glide. */
const GLIDE = 1;
/** Swallows are here in these months. */
const SUMMER = [4, 9];

interface Flight {
  bird: Bird;
  x: number;
  y: number;
  seed: number;
}

// ---------- where they fly ----------
const known = new WeakMap<MapDef, Flight[]>();
const EDGE = 7;
/** Flights over water never change. */
function overWater(t: Town): Flight[] {
  let flights = known.get(t.map);
  if (flights) return flights;
  const { terrain, size } = t.map;
  const { sea, water, fish, marsh } = TERRAIN;
  const isBank = (tile: number) =>
    neighbours(t, tile).some((next) => ![sea, water, fish].includes(terrain[next] as 1));
  const find = (bird: Bird, apart: number, fits: (tile: number) => boolean) => {
    const found: Flight[] = [];
    const tiles = [...terrain.keys()].filter((tile) => {
      const [x, y] = xyOf(t, tile);
      return Math.min(x, y, size - 1 - x, size - 1 - y) >= EDGE && fits(tile);
    });
    tiles.sort((a, b) => tileHash(a, 77) - tileHash(b, 77) || a - b);
    for (const tile of tiles) {
      const [x, y] = xyOf(t, tile);
      if (found.every((other) => Math.hypot(other.x - x, other.y - y) >= apart))
        found.push({ bird, x: x + 0.5, y: y + 0.5, seed: tile * 8 });
    }
    return found;
  };
  flights = [
    ...find('gull', 15, (tile) => terrain[tile] === fish || (terrain[tile] === sea && isBank(tile))),
    ...find('swallow', 17, (tile) => terrain[tile] === water && isBank(tile)),
    ...find('heron_fly', 26, (tile) => terrain[tile] === marsh),
  ];
  known.set(t.map, flights);
  return flights;
}

const ROOFS_APART = 15;
/** Over the roofs. A building that comes later never sends the birds of an older one away. */
function overRoofs(t: Town): Flight[] {
  const flights: Flight[] = [];
  for (const b of t.state.blds) {
    const isTall = b.kind === 'granary' || isTemple(b.kind) || b.kind === 'baths' || (b.live && b.q > 0);
    if (!isTall || b.site) continue;
    const [x, y] = middleOfBuilding(b);
    if (flights.some((other) => Math.hypot(other.x - x, other.y - y) < ROOFS_APART)) continue;
    const seed = tileHash(b.x, b.y) >>> 8;
    flights.push({ bird: 'dove_fly', x, y, seed }, { bird: 'swallow', x, y, seed: seed + 8 });
  }
  return flights;
}

export interface Birds {
  key: string;
  roofs: Flight[];
}
export const newBirds = (): Birds => ({ key: '', roofs: [] });

// ---------- flying ----------
/** A point of a loop with two long sides and two round ends, and the way on from there. "s" counts tiles. */
function onLoop(s: number, long: number, wide: number) {
  const straight = 2 * long;
  const round = Math.PI * wide;
  const all = 2 * (straight + round);
  let at = ((s % all) + all) % all;
  if (at < straight) return { x: at - long, y: -wide, dx: 1, dy: 0 };
  at -= straight;
  if (at < round) {
    const angle = at / wide;
    return {
      x: long + wide * Math.sin(angle),
      y: -wide * Math.cos(angle),
      dx: Math.cos(angle),
      dy: Math.sin(angle),
    };
  }
  at -= round;
  if (at < straight) return { x: long - at, y: wide, dx: -1, dy: 0 };
  const angle = (at - straight) / wide;
  return {
    x: -long - wide * Math.sin(angle),
    y: wide * Math.cos(angle),
    dx: -Math.cos(angle),
    dy: -Math.sin(angle),
  };
}

const COMES = 1.6;
function drawFlight(v: View, t: Town, flight: Flight) {
  const { bird, x, y, seed } = flight;
  const wing = WINGS[bird];
  const seconds = v.life.clock / 1000 + chance(seed, 1) * 200;
  const all = wing.stays + wing.away * (0.7 + 0.6 * chance(seed, 2));
  const round = Math.floor(seconds / all);
  const since = seconds - round * all;
  if (since > wing.stays) return;
  // Each visit is a little different.
  const visit = seed + round * 31;
  const count = 1 + Math.floor(chance(visit, 3) * wing.most);
  const wide = wing.wide * (0.45 + 0.35 * chance(visit, 4));
  const long = wing.wide * (0.6 + 0.8 * chance(visit, 5));
  const alongX = chance(visit, 6) < 0.5;
  const back = chance(visit, 7) < 0.5 ? -1 : 1;
  for (let i = 0; i < count; i++) {
    const own = visit * 4 + i;
    const s = (since * 1000) / (wing.tile * (0.94 + 0.12 * chance(own, 8))) - i * (0.9 + chance(own, 9));
    const at = onLoop(back * s, long + i * 0.2, wide - i * 0.35);
    const [a, b, da, db] = alongX ? [at.x, at.y, at.dx, at.dy] : [at.y, at.x, at.dy, at.dx];
    const [px, py] = [x + a, y + b];
    const beat = Math.floor(v.life.clock / (wing.time * 14) + chance(own, 10) * 9);
    const isFlapping = chance(own, beat) < wing.flaps;
    const frame = isFlapping ? Math.floor(v.life.clock / wing.time + i * 1.7) % 4 : GLIDE;
    const middle = (wing.low + wing.high) / 2;
    const lift = middle + ((wing.high - wing.low) / 2) * Math.sin(since * 0.7 + own);
    place(v, t, `bird ${bird} ${seed} ${i}`, `P${bird}_${frame}_${headingTo(v, back * da, back * db)}`, {
      x: px,
      y: py,
      up: surfaceAt(t, px, py),
      lift,
      // It flies over the roofs, but behind a house that stands well before it.
      depth: depthOf(v, t, px, py) + 4,
      alpha: Math.min(1, since / COMES, (wing.stays - since) / COMES) * edgeAt(t, px, py),
    });
  }
}
/** How clear things are here: near the edge of the map they go into the paper. */
export function edgeAt(t: Town, x: number, y: number) {
  const [a, b] = [Math.floor(x), Math.floor(y)];
  return inside(t, a, b) ? seenOn(t, a, b) : 0;
}

export function drawBirds(v: View, t: Town) {
  // These flights and the ship at sea are scenery. Traders and ferries have their own journeys.
  if (reducedMotion()) return;
  if (v.townLife.birds.key !== `${t.revision}`)
    v.townLife.birds = { key: `${t.revision}`, roofs: overRoofs(t) };
  const { month } = today(t);
  const isSummer = month >= SUMMER[0] && month <= SUMMER[1];
  for (const flights of [overWater(t), v.townLife.birds.roofs])
    for (const flight of flights) {
      if (flight.bird === 'swallow' && !isSummer) continue;
      if (isNear(v, t, flight.x, flight.y, WINGS[flight.bird].wide * 2)) drawFlight(v, t, flight);
    }
  drawShip(v, t);
}

// ---------- the ship ----------
/** Milliseconds for one tile, and of one picture. */
const SHIP = { tile: 2300, time: 350 };
/** The ship needs so many tiles of open sea on each side. */
const SEA_ROOM = 2;
/** The part of the time in which it is out of sight. */
const SHIP_AWAY = 0.45;
const lanes = new WeakMap<MapDef, { x?: number; y?: number } | null>();

/** The line over the open sea that lies nearest to the land. Null if this map has no such sea. */
function shipLane(t: Town) {
  let lane = lanes.get(t.map);
  if (lane !== undefined) return lane;
  const { size, terrain } = t.map;
  const isSea = (tile: number) => terrain[tile] === TERRAIN.sea;
  const isOpen = (at: number, alongY: boolean) => {
    for (let n = 0; n < size; n++)
      for (let side = -SEA_ROOM; side <= SEA_ROOM; side++)
        if (!isSea(alongY ? tileAt(t, at + side, n) : tileAt(t, n, at + side))) return false;
    return true;
  };
  lane = null;
  const middle = size / 2;
  let nearest = middle;
  for (let at = SEA_ROOM; at < size - SEA_ROOM; at++)
    for (const alongY of [true, false])
      if (Math.abs(at - middle) < nearest && isOpen(at, alongY)) {
        nearest = Math.abs(at - middle);
        lane = alongY ? { x: at + 0.5 } : { y: at + 0.5 };
      }
  lanes.set(t.map, lane);
  return lane;
}

function drawShip(v: View, t: Town) {
  const lane = shipLane(t);
  if (!lane) return;
  const { size } = t.map;
  const all = (size * SHIP.tile) / (1 - SHIP_AWAY);
  const round = Math.floor(v.life.clock / all);
  const far = (v.life.clock - round * all) / SHIP.tile;
  if (far > size) return;
  const back = round % 2 === 1;
  const at = back ? size - far : far;
  const [x, y] = [lane.x ?? at, lane.y ?? at];
  if (!isNear(v, t, x, y, 2)) return;
  const way = back ? -1 : 1;
  const heading = headingTo(v, lane.x ? 0 : way, lane.x ? way : 0);
  const pose = `Pship_${Math.floor(v.life.clock / SHIP.time) % 4}_${heading}`;
  place(v, t, 'ship', pose, { x, y, up: 0, alpha: edgeAt(t, x, y) });
}

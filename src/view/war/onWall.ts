// Where our men stand who hold the wall. The rule knows one place for a whole band, and a line of eight is wider than a gate. So on the walk
// they stand along it, whichever way they look, and who has no room on it stands behind the wall. Nobody is outside before he is told to go.
import { FINE } from '../../data/war/rules';
import { BAND } from '../../data/war/units';
import { inside, tileAt, xyOf } from '../../sim/ground';
import type { Town } from '../../sim/town';
import { AHEAD, type Fight, type FightBand } from '../../sim/war/fight';
import { wallAt } from '../../sim/war/wallLine';
import { isInside } from '../../sim/war/walls';
import { onWalk } from './walls';

/** Tiles from the middle of the wall to the men behind it, and from one of their rows to the next. */
const [BEHIND_IT, ROW] = [1.15, 0.6];
/** Tiles from one man to the next on the walk. */
const ON_WALK = 0.42;
/** Nearer than this two men stand in each other. */
const CLOSE = 0.2;
/** Men in the first row. */
const FILES = 8;
/** Half of a gate, with a little room: beside it the walk begins. */
const HALF_GATE = 1.75;

/** This band of ours is on a part of the wall that still holds, or in its gate, and not on its way out. */
export function holdsWall(f: Fight, b: FightBand): boolean {
  if (b.side || !f.walls) return false;
  const [x, y] = [b.x / FINE, b.y / FINE];
  const tile = (Math.floor(y) - f.y) * f.wide + Math.floor(x) - f.x;
  const piece = f.walls.find((one) => one.tile === tile);
  return !!piece && piece.left > 0 && !(b.doing === 'walks' && goesOut(f, b));
}
/** He was sent to a place before the wall. */
const goesOut = (f: Fight, { x, y, order }: FightBand) => {
  const [ax, ay] = AHEAD[f.ours];
  return order?.x !== undefined && order.y !== undefined && (order.x - x) * ax + (order.y - y) * ay > FINE;
};
/** The places of all bands on the wall. They change when a band moves or a piece of the wall falls, so never within a beat. */
const known = new WeakMap<Town, { at: string; places: Map<number, [x: number, y: number][]> }>();
/** The place of this man, the n-th of the band with this number in the fight, in tiles. */
export function placeOnWall(t: Town, f: Fight, band: number, n: number): [x: number, y: number] {
  const at = `${t.revision} ${f.seed} ${f.beat}`;
  let old = known.get(t);
  if (old?.at !== at) {
    old = { at, places: new Map() };
    known.set(t, old);
  }
  let places = old.places.get(band);
  if (!places) {
    // One after the other, so that nobody stands where somebody else stands already.
    const taken = [...old.places.values()].flat();
    const { x, y } = f.bands[band];
    places = placesAt(t, tileAt(t, Math.floor(x / FINE), Math.floor(y / FINE)), taken);
    old.places.set(band, places);
  }
  return places[n];
}
function placesAt(t: Town, tile: number, taken: [x: number, y: number][]): [x: number, y: number][] {
  const own = wallAt(t, tile)!;
  const isGate = own.kind === 'gate';
  const isLow = own.kind === 'fence' || !!own.low;
  // The middle of the tile: on its edge half of them would stand on the grass. At a gate they stand on both sides of it.
  const [x, y] = xyOf(t, isGate ? own.tiles[1] : tile).map((n) => n + 0.5);
  const isIn = (dx: number, dy: number) => {
    const [a, c] = [Math.floor(x + dx), Math.floor(y + dy)];
    return inside(t, a, c) && isInside(t, tileAt(t, a, c));
  };
  // The wall runs along the way on which both sides of him are closed off, and the outside is where they can walk.
  const isAlongX = !isIn(0, 1) || !isIn(0, -1);
  const out = isAlongX ? (isIn(0, 1) ? -1 : 1) : isIn(1, 0) ? -1 : 1;
  const at = (along: number, ahead: number): [number, number] =>
    isAlongX ? [x + along, y + ahead * out] : [x + ahead * out, y + along];
  const places: [number, number][] = [];
  const isTaken = ([a, c]: [number, number]) =>
    taken.some(([d, e]) => Math.abs(a - d) < CLOSE && Math.abs(c - e) < CLOSE);
  const take = (one: [number, number], isFree: boolean) => {
    if (isFree && places.length < BAND && !isTaken(one)) places.push(one);
  };
  // With another band beside them they go further along the walk.
  const wide = taken.length ? 2 * FILES : FILES;
  // From the middle to both sides, and no further than eight men are wide. The second row looks over the shoulders of the first one.
  const from = isGate ? HALF_GATE : 0;
  for (const ahead of isLow ? [-0.15, -0.45] : [0.12, -0.2])
    for (let i = 0; i < wide; i++) {
      const way = i % 2 ? 1 : -1;
      const along = from ? way * (from + (i >> 1) * ON_WALK) : way * Math.ceil(i / 2) * ON_WALK;
      const one = at(along, ahead);
      take(one, onWalk(t, ...one) > 0);
    }
  // The others stand behind it, where no house is.
  for (let row = 0; row < 12; row++)
    for (const along of [-0.25, 0.25, -0.75, 0.75, -1.25, 1.25]) {
      const one = at(along, -BEHIND_IT - row * ROW);
      const [a, c] = one.map(Math.floor);
      const here = inside(t, a, c) ? tileAt(t, a, c) : -1;
      take(one, here >= 0 && isInside(t, here) && !t.buildingAt[here]);
    }
  // No room at all: close together under the arch.
  while (places.length < BAND)
    places.push(at((places.length - BAND / 2) * 0.09, -0.3 - 0.03 * (taken.length / BAND)));
  return places;
}

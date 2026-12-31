// Boats below a bridge. The far pier of a bay stands behind the boat, the near pier and the deck before it. That is true
// for the whole length of the boat, so near a bridge its middle does not decide alone.

import { CROSSINGS } from '../data/crossings';
import { DEEP } from '../data/terrain';
import { bays, crossingsOf } from '../sim/crossingLine';
import { xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import { aqueductsOf, lineOf, STAGE } from './aqueductPlan';
import { deckBand } from './bands';
import { depthOf, type Point } from './camera';
import { spanOf } from './decks';
import type { View } from './view';

/** Something with piers in the water: a bridge, or the arches of an aqueduct. "q" counts tiles along it, as x or as y. */
interface Over {
  alongX: boolean;
  row: number;
  low: number;
  high: number;
  /** The width of each opening, in tiles. */
  bays: number[];
  /** Low enough for the men to bend down. */
  isLow: boolean;
  isBridge: boolean;
}
const found = new WeakMap<Town, { key: string; crossings: unknown; all: Over[] }>();
/** The same list as long as nothing changes, so that boats can keep their way. */
export function allOver(t: Town): Over[] {
  const crossings = crossingsOf(t);
  const lines = aqueductsOf(t).filter(
    ({ done, part }) => done >= STAGE.bridge || (done === STAGE.bridge - 1 && part !== undefined),
  );
  const key = lines.map(({ id, line }) => `${id} ${line.length} ${line[0]}`).join();
  const old = found.get(t);
  if (old?.crossings === crossings && old.key === key) return old.all;
  const all: Over[] = [];
  for (const c of crossings) {
    if (c.kind === 'ferry') continue;
    const { alongX, row, low, high } = spanOf(t, c);
    all.push({
      alongX,
      row,
      low,
      high,
      bays: bays(high - low),
      isLow: c.kind !== 'stone' || high - low < CROSSINGS.stone.boatsFrom,
      isBridge: true,
    });
  }
  for (const plan of lines) {
    let last: Over | undefined;
    for (const { tile, x, y, lift, way, isBend } of lineOf(t, plan).links) {
      const alongX = way[0] !== 0;
      const [q, row] = alongX ? [x, y] : [y, x];
      if (!lift || isBend || !DEEP.includes(t.map.terrain[tile])) {
        last = undefined;
        continue;
      }
      // One arch for each tile.
      if (last) {
        last.low = Math.min(last.low, q);
        last.high = Math.max(last.high, q + 1);
        last.bays.push(1);
        last.isLow ||= lift === 1;
        continue;
      }
      last = { alongX, row, low: q, high: q + 1, bays: [1], isLow: lift === 1, isBridge: false };
      all.push(last);
    }
  }
  found.set(t, { key, crossings, all });
  return all;
}

/** So many tiles from the middle of the deck a part of a barge is still below it. */
const REACHES = 1.65;
/** From here on the men bend down. */
const BENDS = 1.75;
/** The bridge near this point of the water, how far it is, and the place along it. */
function deckNear(
  t: Town,
  x: number,
  y: number,
  reach: number,
): { span: Over; far: number; q: number } | undefined {
  for (const span of allOver(t)) {
    const [q, across] = span.alongX ? [x, y] : [y, x];
    const far = across - span.row - 0.5;
    if (Math.abs(far) < reach && q > span.low && q < span.high) return { span, far, q };
  }
  return undefined;
}
export const isUnderDeck = (t: Town, x: number, y: number) => !!deckNear(t, x, y, BENDS)?.span.isLow;

/** The place of a boat from back to front. */
export function hullUnderDeck(v: View, t: Town, x: number, y: number) {
  const depth = depthOf(v, t, x, y);
  const near = deckNear(t, x, y, REACHES);
  // Below an aqueduct a boat is cut into strips, see underLine.ts.
  if (!near?.span.isBridge) return depth;
  const { alongX, row } = near.span;
  const q = Math.floor(near.q) + 0.5;
  const band = deckBand(depthOf(v, t, ...((alongX ? [q, row + 0.5] : [row + 0.5, q]) as Point)));
  return Math.min(band - 0.02, Math.max(band - 0.98, depth));
}

/** So far from the middle of the deck a boat goes along a bridge, and so far out it takes its place before a bay. */
const BESIDE = 2;
const BEFORE = 1.8;
/**
 * The rules let a boat turn on any tile, also below the deck. A pier would then stand in its hull. So in the picture it
 * goes along the bridge outside, takes its place before one bay, and passes there straight on. True if points changed.
 */
export function roundPiers(
  t: Town,
  path: number[],
  points: Point[],
  isWater: (x: number, y: number) => boolean,
) {
  let isChanged = false;
  for (const { alongX, row, low, high, bays } of allOver(t)) {
    const at = path.map((tile) => {
      const [x, y] = xyOf(t, tile);
      return alongX ? { q: x, side: y - row } : { q: y, side: x - row };
    });
    const put = (i: number, q: number, side: number) => {
      const across = row + 0.5 + side;
      const point: Point = alongX ? [q, across] : [across, q];
      if (!isWater(...point)) return;
      points[i] = point;
      isChanged = true;
    };
    const isNear = (i: number) => at[i] && Math.abs(at[i].side) <= 1 && at[i].q >= low && at[i].q < high;
    for (let from = 0; from < at.length; from++) {
      if (!isNear(from)) continue;
      let to = from;
      while (isNear(to + 1)) to++;
      const comes = Math.sign(at[from].side) || Math.sign(at[from - 1]?.side ?? 0);
      const goes = Math.sign(at[to].side) || Math.sign(at[to + 1]?.side ?? 0);
      const below = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((i) => !at[i].side);
      const isStraight = to - from === 2 && below.length === 1 && at[from].q === at[to].q;
      if (below.length && !isStraight) {
        const passes = comes && goes && comes !== goes;
        // Of all the tiles that it had below the deck it takes the one nearest to the middle of a bay.
        const best = below.reduce((a, b) =>
          offMiddle(at[b].q, low, bays) < offMiddle(at[a].q, low, bays) ? b : a,
        );
        const q = at[best].q + 0.5;
        for (let i = from; i <= to; i++) {
          if (passes && i === best) put(i, q, 0);
          else if (passes && Math.abs(i - best) === 1) put(i, q, (i < best ? comes : goes) * BEFORE);
          else put(i, at[i].q + 0.5, (passes && i > best ? goes : comes || goes) * BESIDE);
        }
        // The next points outside come close to its line, so that it does not turn at the pier.
        if (passes && best - 1 < from && from > 0) put(from - 1, q, comes * BEFORE);
        if (passes && best + 1 > to && to + 1 < at.length) put(to + 1, q, goes * BEFORE);
      }
      from = to;
    }
  }
  return isChanged;
}
/** Tiles from the middle of the bay in which this tile lies. */
function offMiddle(q: number, low: number, bays: number[]) {
  let from = low;
  for (const tiles of bays) {
    if (q < from + tiles) return Math.abs(q + 0.5 - from - tiles / 2);
    from += tiles;
  }
  return 0;
}

const PIER = 0.45;
/** Would a hull of this size stand in a pier? Half its length and half its width, and does it look along x? */
export function hitsPier(t: Town, x: number, y: number, isAlongX: boolean, long: number, wide: number) {
  for (const { alongX, row, low, high, bays } of allOver(t)) {
    const [q, across] = alongX ? [x, y] : [y, x];
    const [onLine, aside] = isAlongX === alongX ? [long, wide] : [wide, long];
    if (Math.abs(across - row - 0.5) >= aside + PIER) continue;
    let pier = low;
    for (const tiles of bays) {
      pier += tiles;
      if (pier < high && Math.abs(q - pier) < onLine) return true;
    }
  }
  return false;
}

/** Half the width of a barge and a little water. */
const FREE = 0.45;
/** A boat keeps away from the piers beside it. In a bay of one tile that is the middle of the tile. */
export function keepInBay(t: Town, tile: number, [x, y]: Point): Point {
  const [tx, ty] = xyOf(t, tile);
  for (const { alongX, row, low, high, bays } of allOver(t)) {
    const [q, across] = alongX ? [tx, ty] : [ty, tx];
    if (Math.abs(across - row) > 2 || q < low || q >= high) continue;
    let from = low;
    for (const tiles of bays) {
      if (q < from + tiles) {
        const keep = (n: number) => Math.min(from + tiles - FREE, Math.max(from + FREE, n));
        return alongX ? [keep(x), y] : [x, keep(y)];
      }
      from += tiles;
    }
  }
  return [x, y];
}

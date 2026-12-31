// Carts keep a distance, so that you can count them. The rules let many of them stand on one tile, because nobody blocks
// anybody. The picture shows a cart a little further back on its own way when another one is just before it. It only ever
// lingers: no cart goes backwards, and none leaves its street.
import { TILE_TICKS } from '../data/year';
import { stepCost } from '../sim/ground';
import { isPorter } from '../sim/porters';
import type { Town } from '../sim/town';
import type { Walker } from '../sim/types';

/** Tiles from the middle of one cart to the middle of the next, so that a donkey does not walk in the load before it. */
const GAP = 1.55;
/** The ox cart of a merchant is longer. */
const GAP_OF_OXEN = 2.1;
/** No cart is shown further back than this. In a longer row the last ones stand closer. */
const MOST = 3.2;
/** Somebody who has room again walks so much quicker. */
const CATCHES_UP = 0.4;

export const isCartJob = (w: Walker) => w.job === 'cart' || w.job === 'merchant';

interface Shown {
  path: number[];
  /** Where it is for the rules, in tiles from the start of its way. */
  at: number;
  /** The end of the way before this one, if it went on without turning: there it may still show for a moment. */
  before: number[];
  /** So many tiles further back it shows. Less than 0 = it has just turned round and is still ahead on the new way. */
  back: number;
  /** Where it turned round on this way, in tiles from the start. It goes to its own side of the street from there. */
  turnedAt?: number;
  /** It did not move in this picture. */
  stands: boolean;
}
export type Carts = Map<number, Shown>;
export const newCarts = (): Carts => new Map();

/** Tiles from the start of its way. "part" is the part of a tick that has passed. */
function placeOnWay(t: Town, { path, i, t: ticks, wait }: Walker, part: number) {
  if (i >= path.length - 1 || wait > 0) return Math.min(i, path.length - 1);
  return i + Math.min(1, (ticks + part) / (TILE_TICKS * stepCost(t, path[i], path[i + 1])));
}

/** A cart that is gone for the rules and hands over its last load: see transfer.ts. */
interface Ending {
  source: Walker;
  stop?: { back: number };
}

/** Works out for each cart how far back it shows. Call this once for each picture. */
export function stepCartGaps(
  t: Town,
  carts: Carts,
  part: number,
  ending: Ending[] = [],
  /** Who stands still although the clock runs: see visits.ts. */
  stopped?: (w: Walker) => boolean,
) {
  const on = new Map<number, Walker[]>();
  const walkers = t.state.walkers.filter(isCartJob);
  // Nobody makes room for a porter, and he for nobody. But he too may show a little behind: see transfer.ts.
  const onFoot = new Set(walkers.filter((w) => isPorter(t, w)));
  for (const { source } of ending) walkers.push({ ...source, i: source.path.length - 1 });
  for (const w of walkers) {
    if (onFoot.has(w)) continue;
    const tile = w.path[w.i];
    const here = on.get(tile);
    if (here) here.push(w);
    else on.set(tile, [w]);
  }
  const now = new Map(walkers.map((w) => [w.id, placeOnWay(t, w, stopped?.(w) ? 0 : part)]));
  // A town that was just opened: nobody has seen them before, so they stand apart at once. A row needs some rounds.
  if (!carts.size) {
    for (const w of walkers)
      carts.set(w.id, { path: w.path, at: now.get(w.id)!, before: [], back: 0, stands: true });
    for (let round = 0; round < 3; round++)
      for (const w of walkers)
        carts.get(w.id)!.back = onFoot.has(w) ? 0 : wantedBack(w, now.get(w.id)!, on, now, carts);
    return;
  }
  const ids = new Set(now.keys());
  for (const id of carts.keys()) if (!ids.has(id)) carts.delete(id);
  for (const w of walkers) {
    const at = now.get(w.id)!;
    const old = carts.get(w.id);
    if (!old) {
      carts.set(w.id, { path: w.path, at, before: [], back: 0, stands: true });
      continue;
    }
    if (old.path !== w.path) {
      const goesOn = old.path.at(-1) === w.path[0];
      const isTurned = goesOn && w.path[1] === old.path.at(-2);
      if (isTurned) {
        // It turned round where it stood. What was behind is now before it.
        const ahead = Math.min(Math.max(0, old.back), w.path.length - 1 - at);
        Object.assign(old, {
          ...{ path: w.path, at, before: [], back: -ahead, turnedAt: ahead, stands: true },
        });
        continue;
      }
      // It goes on to the next place. It still shows where it was, on the end of the old way.
      const passed = [...old.before, ...old.path].slice(-Math.ceil(MOST) - 2, -1);
      const back = goesOn ? Math.min(Math.max(0, old.back), passed.length + at) : 0;
      Object.assign(old, {
        ...{ path: w.path, at, before: back ? passed : [], back, turnedAt: undefined, stands: true },
      });
      continue;
    }
    const moved = Math.max(0, at - old.at);
    const wanted = onFoot.has(w) ? 0 : wantedBack(w, at, on, now, carts);
    const shown = old.at - old.back;
    // It waits until there is room, or it walks a little quicker. It never goes back.
    const back =
      old.back < wanted
        ? Math.min(wanted, old.back + moved)
        : Math.max(wanted, old.back - moved * CATCHES_UP);
    old.stands = at - back - shown < 1e-6;
    old.at = at;
    old.back = back;
  }
  for (const { source, stop } of ending) carts.get(source.id)!.back = stop!.back;
}

/** How far back this cart must show, so that it has room behind those that go the same way before it. */
function wantedBack(
  w: Walker,
  at: number,
  on: Map<number, Walker[]>,
  now: Map<number, number>,
  carts: Carts,
) {
  let wanted = 0;
  const reach = Math.ceil(GAP_OF_OXEN + MOST);
  for (let i = w.i; i < Math.min(w.path.length, w.i + reach); i++) {
    for (const other of on.get(w.path[i]) ?? []) {
      if (other === w) continue;
      const [next, itsNext] = [w.path[i + 1], other.path[other.i + 1]];
      // Who comes from the other side has a lane of his own.
      if (next !== undefined && itsNext !== undefined && next !== itsNext) continue;
      if (itsNext === w.path[i - 1] && itsNext !== undefined) continue;
      const far = i + now.get(other.id)! - other.i - at;
      if (far < 0 || (far < 1e-6 && other.id > w.id)) continue;
      const gap = w.job === 'merchant' || other.job === 'merchant' ? GAP_OF_OXEN : GAP;
      wanted = Math.max(wanted, gap - far + Math.max(0, carts.get(other.id)?.back ?? 0));
    }
  }
  return Math.min(wanted, MOST, at);
}

/** The cart as the picture shows it: the same one, a little further back on its way. */
export function shownCart(
  t: Town,
  carts: Carts,
  w: Walker,
  part: number,
): { w: Walker; stands: boolean; turnedAt?: number } {
  const shown = carts.get(w.id);
  if (shown?.path !== w.path) return { w, stands: false };
  const { before, turnedAt } = shown;
  if (!shown.back) return { w, stands: false, turnedAt };
  const path = before.length ? [...before, ...w.path] : w.path;
  const at = Math.max(0, before.length + placeOnWay(t, w, part) - shown.back);
  const i = Math.min(Math.floor(at), path.length - 1);
  if (i >= path.length - 1) return { w: { ...w, path, i, t: 0 }, stands: true, turnedAt };
  const ticks = (at - i) * TILE_TICKS * stepCost(t, path[i], path[i + 1]);
  return { w: { ...w, path, i, t: ticks - part, wait: 0 }, stands: shown.stands, turnedAt };
}

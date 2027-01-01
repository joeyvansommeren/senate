import { FERRY } from '../data/crossings';
import { PAVING } from '../data/stone';
import { CROSSING_WORDS as words } from '../data/text/crossings';
import { MONTH, TILE_TICKS } from '../data/year';
import {
  admitsCarts,
  crossingAt,
  crossingsOf,
  isOpenCrossing,
  onFerry,
  streetStep,
  stride,
  widthOf,
} from './crossingLine';
import { crossingJobs, isWorn, masonryAt, monthsOfDeck } from './crossingSites';
import { stepCost } from './ground';
import { Distances, netOf } from './streetNet';
import type { Town } from './town';
import type { Crossing, Walker } from './types';
import { isBarred } from './war/wallLine';

const onWater = (w: Walker) => w.job === 'boat' || w.job === 'barge';
const cart = (w: Walker) => w.job === 'cart' || w.job === 'merchant';

/** On the raft, or on the step onto it. Such a trip goes on to the other bank, whatever the player does with the ferry. */
export function isOnRaft(t: Town, w: Walker) {
  if (!crossingsOf(t).length || onWater(w)) return false;
  return onFerry(t, w.path[w.i]) || (w.t > 0 && w.i + 1 < w.path.length && onFerry(t, w.path[w.i + 1]));
}

/** Can he go on? Who is on the raft hears it on the other bank. */
export function streetStillOpen(t: Town, w: Walker) {
  if (isOnRaft(t, w)) return true;
  return w.path.every((tile, i) => {
    if (!t.state.roads[tile]) return false;
    // A shut gate is no broken street: he waits before it.
    if (
      i &&
      crossingsOf(t).length &&
      !isBarred(t, w.path[i - 1], tile) &&
      !streetStep(t, w.path[i - 1], tile)
    )
      return false;
    if (!cart(w)) return true;
    const part = crossingAt(t, tile);
    return !part?.water || admitsCarts(part.crossing);
  });
}

function waitingFor(t: Town, w: Walker) {
  if (w.wait || onWater(w) || w.i >= w.path.length - 1) return;
  const part = crossingAt(t, w.path[w.i + 1]);
  if (!part?.water) return;
  const bank = w.path[w.i];
  if (bank !== part.crossing.from && bank !== part.crossing.to) return;
  if (part.crossing.kind === 'ferry') return w.t ? undefined : part.crossing;
  if (cart(w) && w.t === halfStep(t, bank, w.path[w.i + 1])) return part.crossing;
}
/** Where two tiles meet: there a cart waits, still on the bank. */
const halfStep = (t: Town, a: number, b: number) => (TILE_TICKS * stepCost(t, a, b)) / 2;
/** The bridge under this cart: from the edge of one bank to the edge of the other one. */
function deckUnder(t: Town, w: Walker) {
  const [here, next] = [w.path[w.i], w.path[w.i + 1]];
  const part = crossingAt(t, here);
  const ahead = next === undefined ? undefined : crossingAt(t, next);
  const isPastEdge = next !== undefined && w.t > halfStep(t, here, next);
  if (part?.water) return ahead?.water || !isPastEdge ? part.crossing : undefined;
  return ahead?.water && isPastEdge ? ahead.crossing : undefined;
}

/** Read the walkers once, even when many carts wait. Their saved order breaks ties. */
export function crossingPasses(t: Town) {
  // Timber shares one lane between the banks. Stone has one each way.
  const first = new Set<Crossing>();
  const second = new Set<Crossing>();
  const lane = (c: Crossing, w: Walker) =>
    c.kind === 'stone' && w.path[w.i + 1] > w.path[w.i] ? second : first;
  const boarding = new Set<number>();
  const queues = new Map<Crossing, Walker[]>();
  for (const w of t.state.walkers) {
    if (cart(w)) {
      const deck = deckUnder(t, w);
      if (deck) lane(deck, w).add(deck);
    }
    const c = waitingFor(t, w);
    if (!c || !isOpenCrossing(c) || (c.sailing && c.sailing.until > t.state.tick)) continue;
    const queue = queues.get(c) ?? [];
    queue.push(w);
    queues.set(c, queue);
  }
  for (const [c, queue] of queues) {
    if (c.kind !== 'ferry') {
      if (!admitsCarts(c)) continue;
      for (const w of queue) {
        const side = lane(c, w);
        if (side.has(c)) continue;
        side.add(c);
        boarding.add(w.id);
      }
      continue;
    }
    const bank = c.sailing?.to ?? queue[0].path[queue[0].i];
    let passengers = 0;
    for (const w of queue) {
      if (w.path[w.i] !== bank || (passengers && cart(w))) continue;
      boarding.add(w.id);
      passengers++;
      if (cart(w) || passengers === FERRY.people) break;
    }
    // When nobody waits on this side the ferry returns empty.
    const ticks = FERRY.tileTicks * widthOf(t, c) + (passengers ? FERRY.loading : 0);
    c.sailing = { to: bank === c.from ? c.to : c.from, until: t.state.tick + ticks };
  }
  return boarding;
}

/** A fitted block shortens the step onto it. Ramps keep the time of the crossing. */
export function cartStepTicks(t: Town, here: number, next: number) {
  const fitted = t.state.roads[next] === PAVING.level && !crossingAt(t, here) && !crossingAt(t, next);
  return (fitted ? PAVING.cartTicks : TILE_TICKS) * stepCost(t, here, next);
}

/** Travel time without a queue. Loading replaces the first step of a ferry trip. */
export function travelTicks(t: Town, here: number, next: number, boat = false, wheels = true) {
  if (boat) return TILE_TICKS;
  const part = crossingAt(t, next);
  if (part?.water && part.crossing.kind === 'ferry' && !crossingAt(t, here)?.water) return FERRY.loading;
  return wheels ? cartStepTicks(t, here, next) : TILE_TICKS * stepCost(t, here, next);
}

/** Carts can approach together. Only the first in each clear lane may leave the bank. */
export function crossingTicks(t: Town, w: Walker, boarding?: Set<number>) {
  if (waitingFor(t, w) && !boarding?.has(w.id)) return Infinity;
  return travelTicks(t, w.path[w.i], w.path[w.i + 1], onWater(w), cart(w));
}

/** Counts a trip that ends here. True if he comes from a ferry, and must look if his way is still there. */
export function reachedBank(t: Town, w: Walker): boolean {
  if (onWater(w)) return false;
  const part = crossingAt(t, w.path[w.i - 1]);
  if (!part?.water) return false;
  const c = part.crossing;
  const here = w.path[w.i];
  if (here !== c.from && here !== c.to) return false;
  // A short trip onto the deck and back to the same bank does not count.
  if (w.path[w.i - widthOf(t, c) - 1] !== (here === c.from ? c.to : c.from)) return false;
  if (c.month !== t.month()) {
    c.month = t.month();
    c.carts = 0;
    c.people = 0;
  }
  if (cart(w)) c.carts++;
  else c.people++;
  return c.kind === 'ferry';
}

export function crossingTraffic(t: Town, c: Crossing) {
  const now = c.month === t.month();
  let cartsWaiting = 0,
    peopleWaiting = 0;
  for (const w of t.state.walkers)
    if (waitingFor(t, w) === c) {
      if (cart(w)) cartsWaiting++;
      else if (c.kind === 'ferry') peopleWaiting++;
    }
  return { carts: now ? c.carts : 0, people: now ? c.people : 0, cartsWaiting, peopleWaiting };
}

/** Total steps between the same banks without this crossing. -1 means no other way. */
export function crossingDetour(t: Town, c: Crossing, forCart = admitsCarts(c)) {
  return new Distances(netOf(t), [c.from], forCart, c.from + stride(t.map, c.from, c.to)).stepsTo(c.to);
}

const days = (ticks: number) => Math.ceil((30 * ticks) / MONTH);
export function crossingSentence(t: Town, c: Crossing) {
  if (c.closed) {
    const steps = crossingDetour(t, c);
    return steps < 0 ? words.closed : words.round(steps, admitsCarts(c));
  }
  const hands = crossingJobs(c, t);
  if (hands && !c.staffed) return words.hands(hands);
  const work = masonryAt(t, c);
  if (work) return words[work.waits ? 'dry' : work.part](work.number, work.total);
  if (c.ticksLeft) return words.site(days(c.ticksLeft));
  if (c.damagedBay !== undefined) return words.broken;
  const { carts, people, cartsWaiting, peopleWaiting } = crossingTraffic(t, c);
  if (cartsWaiting || peopleWaiting) return words.busy(cartsWaiting, peopleWaiting);
  if (isWorn(t, c)) return words.wearsOut(monthsOfDeck(t, c)!);
  return c.kind === 'planks' ? words.onFoot(people) : words.ready(carts, people);
}

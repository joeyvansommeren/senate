// What a captain tells his bands. He sees the same as everybody and plays by the same rules: no hidden help on either side. Each people
// that comes has one habit of its own here.
import type { Enemy } from '../../data/war/enemies';
import { FIGHT, FINE } from '../../data/war/rules';
import { UNITS } from '../../data/war/units';
import {
  between,
  type Captain,
  type Fight,
  type FightBand,
  homeward,
  isOut,
  isThere,
  mayThrow,
  nearestFoe,
  type Order,
  reachOf,
} from './fight';
import { heightAt, isOpenAt, type Land } from './land';

const HOLD: Order = { manner: 'hold' };
const GO: Order = { manner: 'go' };
const SHIELDS: Order = { manner: 'shields' };
const isThrower = (b: FightBand) => !!UNITS[b.unit].throws;
const isRider = (b: FightBand) => !!UNITS[b.unit].rides;
/** What a captain on either side tells those who throw. They throw at whom they reach, and give ground before who comes at them, as long as
 * there is ground. With empty hands the light ones help at an open side, and the others stay out of it. */
function throwing(f: Fight, b: FightBand, land: Land): Order {
  if (b.foe !== undefined) return GO;
  const near = nearestFoe(f.bands, b);
  if (!near) return HOLD;
  const isAlone = !f.bands.some((o) => o.side === b.side && isThere(o) && !isThrower(o));
  if (!mayThrow(b)) return UNITS[b.unit].isLight || isAlone ? GO : HOLD;
  if (near.foe === undefined && between(b, near) < FIGHT.keeps) {
    const way = Math.max(1, between(b, near));
    const [hx, hy] = homeward(f, b.side);
    // Away from him and towards home.
    const x = Math.round(b.x + (((b.x - near.x) / way + hx) * FIGHT.keeps) / 2);
    const y = Math.round(b.y + (((b.y - near.y) / way + hy) * FIGHT.keeps) / 2);
    if (isOpenAt(land, x, y)) return { manner: 'hold', x, y };
  }
  return between(b, near) > reachOf(f, land, b) ? GO : HOLD;
}
/** Riders go at who throws, or at somebody who is busy, for his side is open. Alone they go at whom they find. */
function riding(f: Fight, b: FightBand): Order {
  if (b.foe !== undefined) return GO;
  const theirs = f.bands.map((o, i) => ({ o, i })).filter(({ o }) => o.side !== b.side && isThere(o));
  const prey = theirs
    .filter(({ o }) => isThrower(o) || (o.foe !== undefined && f.bands[o.foe] !== b))
    .sort((one, other) => between(b, one.o) - between(b, other.o))[0];
  if (prey) return { manner: 'go', foe: prey.i };
  const hasFriends = f.bands.some((o) => o.side === b.side && o !== b && isThere(o));
  return hasFriends ? HOLD : GO;
}
/** An engine goes no further than it must. In the open a ram is of no use, and nobody brings it there. */
function atEngine(f: Fight, b: FightBand, land: Land): Order {
  const near = nearestFoe(f.bands, b);
  if (!UNITS[b.unit].throws) return f.walls?.some(isOut) ? HOLD : GO;
  return !b.side || !near || f.walls || between(b, near) <= reachOf(f, land, b) ? HOLD : GO;
}
/** The same words for everybody but these. */
const withArms = (f: Fight, side: 0 | 1, land: Land, orders: Order[]): Order[] =>
  orders.map((order, i) => {
    const b = f.bands[i];
    if (b.side !== side || !isThere(b)) return order;
    if (UNITS[b.unit].engine) return atEngine(f, b, land);
    return isThrower(b) ? throwing(f, b, land) : isRider(b) ? riding(f, b) : order;
  });
/** Ours keeps his men still and rested until the others are close. Then all go together, so that nobody is alone. On higher ground he
 * lets them come up. */
export const ourCaptain: Captain = (f, side, land) =>
  f.walls && !f.walls.some(isOut)
    ? onTheWall(f, side, land)
    : withArms(f, side, land, inTheField(f, side, land));
/** "comes": he does not wait for them. */
const inTheField = (f: Fight, side: 0 | 1, land: Land, comes = false): Order[] => {
  const mine = f.bands.filter((b) => b.side === side && isThere(b));
  const isClose = mine.some((b) => {
    const near = nearestFoe(f.bands, b);
    if (b.foe !== undefined || !near) return b.foe !== undefined;
    const isAbove = heightAt(land, b.x, b.y) > heightAt(land, near.x, near.y);
    return between(b, near) <= (isAbove ? FIGHT.waitsAbove : FIGHT.waits);
  });
  // Nobody stands still for somebody who throws, unless his own throw back.
  const isShotAt = mine.some((b) => f.bands.some(({ aim }) => aim === f.bands.indexOf(b)));
  const throwsBack = mine.some((b) => b.aim !== undefined);
  if (!comes && !isClose && !(isShotAt && !throwsBack)) return f.bands.map(() => HOLD);
  const theirs = f.bands.filter((b) => b.side !== side && isThere(b));
  /** Who has two of them on him raises the shields. The others strike for him. */
  const isPressed = (b: FightBand) => theirs.filter((o) => o.foe === f.bands.indexOf(b)).length > 1;
  const orders = f.bands.map((b): Order => (mine.length > 1 && isPressed(b) ? SHIELDS : GO));
  if (theirs.length <= mine.length || mine.length < 2) return orders;
  // They are more. Then two and two of his go at one and the same: the one who is fought already, or the nearest.
  const free = new Set(mine.filter((b) => b.foe === undefined && !isPressed(b)));
  while (free.size) {
    const [b] = free;
    const [target] = [...theirs].sort((one, other) => seems(b, one) - seems(b, other));
    const pair = [...free].sort((one, other) => between(one, target) - between(other, target)).slice(0, 2);
    for (const one of pair.length ? pair : [b]) {
      orders[f.bands.indexOf(one)] = { manner: 'go', foe: f.bands.indexOf(target) };
      free.delete(one);
    }
  }
  return orders;
};
/** An engine of its side is at work, and it is no engine and has no ladders. */
const waits = (f: Fight, b: FightBand) =>
  !b.ladders && f.bands.some((o) => o.side === b.side && isThere(o) && !!UNITS[o.unit].engine);
/** How far a band seems. One that is fought already is so much nearer, in sixteenths of a tile. */
const BUSY = 6 * FINE;
const seems = (b: FightBand, o: FightBand) => between(b, o) - (o.foe === undefined ? 0 : BUSY);
/** As long as the wall is whole nobody leaves it. Each band goes along the walk to those who work at it and have nobody above them. */
function onTheWall(f: Fight, side: 0 | 1, land: Land): Order[] {
  const watched = new Set(
    f.bands.flatMap(({ side: of, foe }) => (of === side && foe !== undefined ? [foe] : [])),
  );
  return f.bands.map((b): Order => {
    if (b.side !== side || !isThere(b) || b.foe !== undefined || UNITS[b.unit].engine) return HOLD;
    const near = f.bands
      .map((o, i) => ({ o, i }))
      .filter(({ o, i }) => o.side !== side && isThere(o) && !watched.has(i))
      .sort((one, other) => between(b, one.o) - between(b, other.o))[0];
    if (!near || between(b, near.o) > FIGHT.waits) return HOLD;
    watched.add(near.i);
    if (between(b, near.o) <= FIGHT.gap.front + FIGHT.near) return { manner: 'go', foe: near.i };
    const spots = f.walls!.map(({ tile }) => ({
      x: (land.x + (tile % land.wide)) * FINE + FINE / 2,
      y: (land.y + Math.floor(tile / land.wide)) * FINE + FINE / 2,
    }));
    const [spot] = spots
      .filter(({ x, y }) => isOpenAt(land, x, y))
      .sort((one, other) => between(one, near.o) - between(other, near.o));
    return spot ? { manner: 'hold', ...spot, look: b.look } : HOLD;
  });
}
/** Seconds. */
const SINGS = 12;
export const THEIR_CAPTAINS: Record<Enemy, Captain> = {
  // They stand still and sing, until we are near or their breath is back. Then all of them come at once.
  valley: (f, side, land) => {
    const isStill =
      f.beat < SINGS &&
      f.bands.every((b) => {
        const near = b.side === side && isThere(b) ? nearestFoe(f.bands, b) : undefined;
        return b.foe === undefined && b.aim === undefined && (!near || between(b, near) > FIGHT.waits);
      });
    return withArms(
      f,
      side,
      land,
      f.bands.map(() => (isStill ? HOLD : GO)),
    );
  },
  // They did this for ten years. They come in one row, two at one, and who is pressed raises his shield. Before a whole wall
  // those without ladders wait for the engine, if there is one: until a piece is out or somebody is over it.
  unpaid: (f, side, land) => {
    const isWhole = !!f.walls && !f.walls.some(isOut);
    const orders = isWhole ? f.bands.map((b) => (waits(f, b) ? HOLD : GO)) : inTheField(f, side, land, true);
    return withArms(f, side, land, orders);
  },
  // Boats come on, as men from the road do.
  crews: (f, side, land) => THEIR_CAPTAINS.road(f, side, land),
  lakemen: (f, side, land) => THEIR_CAPTAINS.road(f, side, land),
  // They came for grain, and it is not far. They run at us, and they run home early: see "leaves" in units.ts.
  road: (f, side, land) =>
    withArms(
      f,
      side,
      land,
      f.bands.map(() => GO),
    ),
};

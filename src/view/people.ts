// Everybody who walks in the town.

import { Container, Graphics, Sprite } from 'pixi.js';
import { STRANGERS } from '../data/cast';
import { CROPS, FIELDS } from '../data/fields';
import { godOf } from '../data/gods';
import { isBlock } from '../data/goods';
import { TREES } from '../data/land';
import { COLOURS, roundColour } from '../data/look';
import { porterOf } from '../data/porters';
import { TILE_TICKS } from '../data/year';
import { today } from '../sim/calendar';
import { crossingsOf } from '../sim/crossingLine';
import { fieldAt } from '../sim/fieldLand';
import { stepCost, xyOf } from '../sim/ground';
import { hasPits } from '../sim/pitLand';
import { hasWheels, isPorter } from '../sim/porters';
import type { Town } from '../sim/town';
import { hasTrunk, treeAtWork } from '../sim/trees';
import type { GuestPartner, Kind, Walker } from '../sim/types';
import { whoStops } from '../sim/visits';
import { belowArch } from './archFront';
import { isSolidAt, show, sprite } from './art';
import { edgeAt } from './birds';
import { boatPose, isBoat, placeOfBoat } from './boats';
import {
  depthOf,
  groundAt,
  headingOf,
  headingTo,
  isOnScreen,
  LEVEL,
  type Point,
  project,
  type Rect,
  screenRect,
  TILE_X,
  toPicture,
} from './camera';
import { shownCart, stepCartGaps } from './carts';
import { coverAt } from './covered';
import { rampFoot } from './decks';
import { ferryOf, placeOnFerry, upOnFerry } from './ferry';
import { waistAt } from './fieldPlants';
import { basketOf, pickedTree, placeAtPlant, workAtPlant } from './grovePlants';
import { fetchesWater, isAtWater, placeAtErrand, placeAtFeast } from './guests';
import { shapeOf, surfaceAt, upOnWay, wayUp } from './height';
import { cartBelowArm, cartFades, isLifted } from './lift';
import { lookOf, memberOf } from './looks';
import { reducedMotion } from './motion';
import { bridgeNear, cutOnDeck, laneOnDeck } from './onDeck';
import { showsRounds, tripAlpha } from './plans';
import { WITH_MULES } from './port';
import { POSES, type Pose, workBeat } from './poses';
import { blocksOf, stoneOf } from './rockKinds';
import { type Household, isOutOfSight, isTroupe, moveHousehold, newHousehold, rollsIn } from './showGoers';
import { forgetStrips, hideStrips, showStrips, showWaist } from './strips';
import { manAtTree } from './timber';
import {
  cartTrip,
  FASTEST_HANDOVER,
  forgetTransfer,
  goOnWith,
  lastStop,
  showTransfer,
  type Transfer,
  type Trip,
} from './transfer';
import { goOnTurning, showTurning, type Turning } from './turnAbout';
import { archNear, cutAt } from './underLine';
import type { View } from './view';
import { stepsBack } from './visit';
import { rockOfYard } from './yard';

const WORKERS: Partial<Record<Kind, string>> = {
  food: 'foodman',
  goods: 'potman',
  yard: 'builder',
  watch: 'watchman',
};
/** Steps in one tile: 1 is the whole walk of eight pictures. The figures take long steps, so they do not look hurried. */
export const STEPS = 1;

export interface Figure {
  box: Container;
  /** One picture for a person. A cart has three: the cart, its donkey and its driver. */
  bodies: Sprite[];
  /** What he is for the rules, and what he carries. */
  role: string;
  /** Which people or things of the art. */
  parts: string[];
  /** Where he is on the map. */
  x: number;
  y: number;
  /** Those of his home who go to a show with him. */
  household?: Household[];
  /** The round sign above a hawker, in the colour of his round. */
  mark?: Container;
  markColour?: number;
  /** What shows now. */
  pose: string;
  trip?: Trip;
  /** A cart: the direction of the map in which it showed last, and its turn as long as it lasts. */
  along?: number;
  turning?: Turning;
  transfer?: Transfer;
}

/** The colour of a round in all lines and signs. */
export const colourOfBeat = (t: Town, id?: number) =>
  roundColour(
    Math.max(
      0,
      t.state.beats.findIndex((b) => b.id === id),
    ),
  );

/** The tile before, the tile here and the tile after. */
const tilesAround = (w: Walker) => ({
  last: w.path[Math.max(0, w.i - 1)],
  here: w.path[w.i],
  next: w.path[Math.min(w.i + 1, w.path.length - 1)],
});

/** How far a walker is on the way to the next tile, 0 to 1. "part" is the part of a tick that has passed. */
function progress(t: Town, w: Walker, part: number) {
  const { here, next } = tilesAround(w);
  if (here === next || w.wait > 0) return 0;
  return Math.min(1, (w.t + part) / (TILE_TICKS * stepCost(t, here, next)));
}

/** "turnedAt" is for a cart that turned round in the middle of a street, see carts.ts. */
export function placeOfWalker(v: View, t: Town, w: Walker, part = 0, turnedAt?: number, aside = 0) {
  if (isBoat(w)) {
    const boat = placeOfBoat(v, t, w, part);
    return { ...boat, up: groundAt(t, boat.x, boat.y), guest: undefined };
  }
  const middle = (tile: number): Point => {
    const [x, y] = xyOf(t, tile);
    return [x + 0.5, y + 0.5];
  };
  const { last, here, next } = tilesAround(w);
  const [lastX, lastY] = middle(last);
  const [hereX, hereY] = middle(here);
  const [nextX, nextY] = middle(next);
  const done = progress(t, w, part);
  const ferry = ferryOf(t, w);
  if (ferry) return { ...placeOnFerry(v, t, ferry, w, done), guest: undefined };
  const [dx, dy] = [nextX - hereX, nextY - hereY];
  // At the start of a way he stands on the side on which he came: most who set out have just turned round.
  const [lastDx, lastDy] = last === here ? [-dx, -dy] : [hereX - lastX, hereY - lastY];
  // People keep right, so that two streams can pass each other. In a corner they change side slowly.
  // "aside" is for somebody who walks beside him, nearer to the middle of the street.
  const side = laneOf(t, w, done) - aside;
  const turn = Math.min(1, done * 2);
  let x = hereX + dx * done - (lastDy + (dy - lastDy) * turn) * side;
  let y = hereY + dy * done + (lastDx + (dx - lastDx) * turn) * side;
  // Who turned round here is still on the other side, which is his own side of the way back. He crosses over half a tile.
  const crossed = turnedAt ? Math.min(1, Math.max(0, w.i + done - turnedAt) * 2) : 1;
  if (crossed < 1) {
    x = hereX + dx * done - dy * side * (2 * crossed - 1);
    y = hereY + dy * done + dx * side * (2 * crossed - 1);
  }
  [x, y] = belowArch(t, x, y);
  const up = wayUp(t, here, next, done);
  const tree = placeAtTree(t, w, x, y);
  const guest =
    placeAtFeast(t, w) ??
    placeAtErrand(v, t, w) ??
    placeAtPlant(t, w, x, y, FIELDS.stays) ??
    manAtTree(t, w, x, y) ??
    cartBelowArm(t, w, x, y, part) ??
    tree;
  const [atX, atY] = guest ? [x + guest.off[0], y + guest.off[1]] : [x, y];
  return {
    // Who goes on from the street stands on the ground that is there.
    at: project(v, t, atX, atY, guest && !tree ? surfaceAt(t, atX, atY) : up + (tree?.up ?? 0)),
    up,
    depth: depthOf(v, t, atX, atY),
    guest,
    x: atX,
    y: atY,
  };
}

/** So far from the middle of the way he keeps to the right. On a single board there is only the middle. */
function laneOf(t: Town, w: Walker, done: number) {
  const lane = hasWheels(t, w) ? 0.18 : 0.24;
  if (!crossingsOf(t).length) return lane;
  const { here, next } = tilesAround(w);
  const [from, to] = [laneOnDeck(t, here, w.job, lane), laneOnDeck(t, next, w.job, lane)];
  return from + (to - from) * done;
}

/** Where this person is now in the picture. Undefined if he is at home, or gone. */
export function placeOnWay(v: View, t: Town, id: number, part: number): Point | undefined {
  const w = t.state.walkers.find((one) => one.id === id);
  return w && placeInPicture(v, t, w, part).at;
}
/** A cart that hands over its load stands still, whatever the rules already do with it. */
function placeInPicture(v: View, t: Town, w: Walker, partOfTick: number) {
  const part = v.stopped?.(w) ? 0 : partOfTick;
  const trip = v.figures.get(w.id)?.trip;
  if (trip?.stop && trip.source === w) return placeOfWalker(v, t, trip.stop.at);
  const shown = shownCart(t, v.carts, w, part);
  return placeOfWalker(v, t, rollsIn(t, shown.w, progress(t, shown.w, part), part), part, shown.turnedAt);
}

/** The trunk stands so many tiles before the man who fells it. */
const TO_TRUNK = 0.32;
/** The rules let the woodman stop on the tile before his tree. In the picture he goes on to the trunk, and comes back
 * before he takes the wood home. */
function placeAtTree(t: Town, w: Walker, x: number, y: number) {
  if (w.job !== 'woodman' || w.left !== 2 || w.wait <= 0 || hasPits(t)) return undefined;
  const [treeX, treeY] = xyOf(t, w.place!);
  const [hereX, hereY] = xyOf(t, w.path[w.path.length - 1]);
  const [dx, dy] = [Math.sign(treeX - hereX), Math.sign(treeY - hereY)];
  const far = [treeX + 0.5 - dx * TO_TRUNK - x, treeY + 0.5 - dy * TO_TRUNK - y];
  const time = Math.hypot(far[0], far[1]) * TILE_TICKS * 1.4;
  const since = TREES.chopping - w.wait;
  const part = Math.min(1, since / time, w.wait / time);
  const way = part < 1 ? Math.max(0.01, part * Math.hypot(far[0], far[1])) : 0;
  const isBack = part < 1 && since > w.wait;
  const looks: Point = isBack ? [-dx, -dy] : [dx, dy];
  // The tree may stand a level higher or lower.
  const { height } = t.map;
  const up = (height[w.place!] - height[w.path[w.path.length - 1]]) * LEVEL * part;
  return { off: [far[0] * part, far[1] * part] as Point, looks, way, up };
}

/** A boat is there from the bow to the stern, whichever way it looks, and so many pixels around it. */
const BESIDE_BOAT = [-4, 0, 4];
/** Somebody who walks before the boat goes first. */
const BOAT_FAR = 12;
function farFromBoat(v: View, w: Walker, { x, y }: { x: number; y: number }) {
  const figure = v.figures.get(w.id);
  if (!figure?.box.visible) return Number.POSITIVE_INFINITY;
  const [dx, dy] = [x - figure.box.x, y - figure.box.y];
  const isOnIt = BESIDE_BOAT.some((a) => BESIDE_BOAT.some((b) => isSolidAt(figure.pose, dx + a, dy + b)));
  return isOnIt ? BOAT_FAR : Number.POSITIVE_INFINITY;
}
/** To the middle of somebody who stands here. */
const farFrom = (p: { x: number; y: number }, [x, y]: Point) => Math.hypot(p.x - x, p.y - y + 17);
/** The person at this point of the screen, at most 20 pixels away. */
export function walkerUnder(v: View, t: Town, screenX: number, screenY: number): Walker | undefined {
  const p = toPicture(v, screenX, screenY);
  const isCovered = coverAt(v, t, p);
  let best: Walker | undefined;
  let nearest = 20;
  for (const w of t.state.walkers) {
    if (isHidden(t, w)) continue;
    const spot = placeInPicture(v, t, w, 0);
    const distance = isBoat(w) ? farFromBoat(v, w, p) : farFrom(p, spot.at);
    if (distance < nearest && !isCovered(spot.depth, spot.up)) {
      nearest = distance;
      best = w;
    }
  }
  return best;
}

// ---------- drawing ----------
export function newFigure(v: View, who: string, role = who, look = who): Figure {
  const box = new Container();
  const parts = partsOf(role, look);
  // The shade is a part of the picture.
  const bodies = parts.map((part) => box.addChild(sprite(`P${part}_0_0`)));
  v.layers.things.addChild(box);
  return { box, bodies, role, parts, x: 0, y: 0, pose: '' };
}
export function forgetFigure(figure: Figure) {
  forgetStrips(figure);
  forgetTransfer(figure);
  figure.box.destroy({ children: true });
}

/** Cart, donkey and driver have one anchor. The nearest one comes last, in each of the four directions. */
const CART_ORDER = [
  [0, 2, 1],
  [2, 1, 0],
  [1, 2, 0],
  [0, 1, 2],
];
/** Where the cart, the donkey and the driver touch the ground: tiles before the point where the cart stands on the map,
 * see art/people.py. The merchant has one picture, from his wheels to his oxen. */
const FEET = { cart: [-0.42], donkey: [0.04, 0.48], driver: [0.52], merchant: [-0.65, 0.7] };
/** In front of its middle. On a ramp the ground before a cart would else cover its nearest part. */
const HALF_CART = 0.5;
/** On a street that climbs, each part of a cart stands at its own height, and what is long leans. False on flat ground. */
export function putOnRamp(
  t: Town,
  w: Walker,
  f: Figure,
  heading: number,
  far: number,
  up: number,
  /** The height so many tiles before him, where the way is no street: on a ferry and its landing. */
  upBefore = (tiles: number) => upOnWay(t, w.path, far + tiles),
  isSlope = isRampNear(t, w),
) {
  if (!hasWheels(t, w)) return false;
  const isOxCart = f.parts[0] === OX_CART;
  const order = isOxCart ? f.parts.map((_, i) => i) : f.parts.length > 1 ? CART_ORDER[heading] : [0];
  // Pixels to the right for one tile on.
  const right = heading < 2 && heading >= 0 ? -TILE_X : TILE_X;
  f.bodies.forEach((body, i) => {
    const feet =
      w.job === 'merchant' || isOxCart || isTroupe(w)
        ? FEET.merchant
        : [FEET.cart, FEET.donkey, FEET.driver][order[i]];
    const [from, to = from] = feet;
    const rise = isSlope ? upBefore(from) - up : 0;
    const more = isSlope ? upBefore(to) - up - rise : 0;
    const lean = more && more / (to - from);
    body.y = from * lean - rise;
    body.skew.y = Math.atan(-lean / right);
  });
  return isSlope;
}
function isRampNear(t: Town, w: Walker) {
  const { climbs } = shapeOf(t);
  return [-1, 0, 1, 2].some((n) => {
    const tile = w.path[w.i + n];
    return tile !== undefined && (climbs[tile] || rampFoot(t, tile) !== undefined);
  });
}
/** The pictures of a role in this look. */
const OX_CART = 'oxcart';
/** What lies on an ox cart is a picture of its own, and lies still while the oxen walk. */
const LOAD_PART = 'oxload_';
/** The great block of a pit, with the number of its rock, and an ox with a trunk behind it. */
const GREAT_LOAD = 'oxcart_great';
const OX_TRUNK = 'oxcart_drag';
/** These have four pictures of a walk and not eight. */
const SHORT_WALKS = [OX_TRUNK, 'oxled'];
function partsOf(role: string, look: string) {
  if (SHORT_WALKS.includes(role)) return [role];
  if (role.startsWith(OX_CART)) {
    const load = role.split('_')[1];
    if (load?.startsWith('great')) return [OX_CART, LOAD_PART + load];
    return load ? [OX_CART, `${LOAD_PART}stone${load}`] : [OX_CART];
  }
  if (isCart(role)) {
    const [driver, donkey] = look.split(' ');
    return [role, `donkey${donkey}`, `driver${driver}`];
  }
  return [role.endsWith('_jar') ? `${look}_jar` : look];
}
const isCart = (role: string) => /^cart(less)?(_|$)/.test(role);

/** Shows a picture that is no walk. */
function setPicture(f: Figure, pose: string) {
  if (pose === f.pose) return;
  f.pose = pose;
  show(f.bodies[0], pose);
}
/** "way" counts steps: 1 is the whole walk cycle of eight pictures. */
export function setPose(f: Figure, heading: number, way: number) {
  const many = SHORT_WALKS.includes(f.role) ? 4 : 8;
  // The shorter steps of a team cover half a tile per cycle, including its driver.
  if (isCart(f.role) || f.role.startsWith(OX_CART) || ['oxled', 'merchant', 'troupe'].includes(f.role))
    way *= 2;
  const pose = `${((Math.floor(way * many) % many) + many) % many}_${heading}`;
  if (pose === f.pose) return;
  f.pose = pose;
  if (f.role.startsWith(OX_CART)) {
    f.parts.forEach((part, i) => {
      show(f.bodies[i], `P${part}_${part.startsWith(LOAD_PART) ? `0_${heading}` : pose}`);
    });
    return;
  }
  const order = f.parts.length > 1 ? CART_ORDER[heading] : [0];
  order.forEach((part, i) => {
    show(f.bodies[i], `P${f.parts[part]}_${pose}`);
  });
}

export function roleOf(t: Town, w: Walker, kind: Kind) {
  if (isPorter(t, w)) return porterOf(w.carry!, w.bld)[w.units ? 'loaded' : 'empty'];
  // One block fills an ox cart. Oxen also go back with it when it is empty.
  if (w.job === 'cart' && isBlock(w.carry))
    return w.units ? `${OX_CART}_${blocksOf(w.carry, stoneOf(t))}` : OX_CART;
  if (w.job === 'ox') {
    const b = t.bld(w.bld);
    const isLoaded = w.left === 1 || (w.left === 3 && !isLifted(t, w));
    return b && isLoaded ? GREAT_LOAD + rockOfYard(t, b) : OX_CART;
  }
  if (isTroupe(w)) return 'troupe';
  if (w.job === 'cart') return `cart_${w.units && w.carry ? w.carry : 'empty'}`;
  if (w.job === 'merchant' && WITH_MULES.includes(w.trip?.partner as GuestPartner)) return 'muleled';
  if (w.job === 'mover' || w.job === 'merchant') return w.job;
  if (w.job === 'stranger') {
    const god = godOf(t.bld(w.bld));
    return god ? STRANGERS[god] : 'resident';
  }
  if (w.job === 'master') return 'masters';
  if (w.job === 'pedlar') return 'pedlar';
  if (w.job === 'herder') return kind === 'sheep' ? 'shepherd' : 'pigboy';
  // He carries the trunk home. Before that he has only his axe, which is too small to see.
  if (w.job === 'woodman' && hasPits(t) && !treeAtWork(w)) return hasTrunk(t, w) ? OX_TRUNK : 'oxled';
  if (w.job === 'woodman') return w.units ? 'woodman' : 'manB';
  if (w.job === 'hand') return w.units ? 'sack' : 'farmer';
  // Home from the ripe field he carries what he cut.
  const basket = w.job === 'farmer' && basketOf(t, w);
  if (basket) return basket;
  if (w.job === 'farmer') return w.left === 1 && w.wait <= 0 && isReaping(t, w.place!) ? 'armful' : 'farmer';
  if (isBoat(w)) return w.job === 'boat' ? 'boat_row' : 'barge';
  if (w.job === 'round') return WORKERS[kind] ?? 'foodman';
  return isAtWater(t, w) ? 'resident_jar' : 'resident';
}

function roundMark(v: View, colour: number, kind: Kind) {
  const mark = new Container();
  const icon = new Sprite(v.icons.get(kind)!);
  icon.anchor.set(0.5);
  icon.scale.set(18 / 48);
  const plate = new Graphics().circle(0, 0, 11).fill(COLOURS.signPaper).stroke({ width: 3, color: colour });
  mark.addChild(plate, icon);
  mark.position.set(0, -58);
  return mark;
}

export function drawPeople(v: View, t: Town, part: number) {
  const transfers = !v.isPhoto && v.speed <= FASTEST_HANDOVER && !reducedMotion();
  const passed = v.life.isStill ? 0 : v.life.passed;
  const seen = new Set<number>();
  const screen = screenRect(v);
  // Who hands over his last load is gone for the rules, and still has his place in the row of carts.
  const ending = new Map<number, Trip>();
  if (transfers) for (const [id, { trip }] of v.figures) if (trip && lastStop(t, trip)) ending.set(id, trip);
  v.stopped = whoStops(t);
  stepCartGaps(t, v.carts, part, [...ending.values()], v.stopped);
  for (const w of t.state.walkers) {
    seen.add(w.id);
    const trip =
      // Nobody lifts a block by hand from an ox cart.
      !v.isPhoto && w.job === 'cart' && w.carry && !isBlock(w.carry)
        ? cartTrip(t, w, v.figures.get(w.id)?.trip, v.carts.get(w.id)!.back, w.id >= v.nextWalker, transfers)
        : undefined;
    if (trip?.stop) {
      // It goes on from where it stands, a little quicker, as a cart that waited behind another one.
      const shown = v.carts.get(w.id)!;
      shown.back = shown.at - trip.stop.back;
    }
    drawWalker(v, t, w, part, screen, trip);
    if (trip?.stop) goOnWith(trip.stop, passed, v.speed);
  }
  v.nextWalker = t.state.next;
  for (const [id, figure] of v.figures) {
    if (seen.has(id)) continue;
    const trip = ending.get(id);
    if (trip) {
      drawWalker(v, t, trip.source, 0, screen, trip);
      goOnWith(trip.stop!, passed, v.speed);
      continue;
    }
    forgetFigure(figure);
    v.figures.delete(id);
  }
  // Many of them never came into sight, so they never had a figure.
  for (const id of v.guests.keys()) if (!seen.has(id)) v.guests.delete(id);
}

/** While a fight is on nobody walks in the streets. They come back where they were. */
export function hidePeople(v: View) {
  for (const figure of v.figures.values()) {
    hideStrips(figure);
    for (const { box } of figure.transfer?.people ?? []) box.visible = false;
    figure.box.removeFromParent();
  }
}

export function lookOfWalker(t: Town, w: Walker, role: string) {
  // Who fetches water works in the house, on the way there and with the full jar.
  const isErrand = role === 'resident' && !fetchesWater(t, w);
  return isErrand ? memberOf(t.bld(w.bld), w.id) : lookOf(role, OF_THE_HOUSE.includes(w.job) ? w.bld : w.id);
}
/** The same man always goes out from a workshop or a shop, so he looks the same each month. */
const OF_THE_HOUSE: Walker['job'][] = ['cart', 'round'];
function drawWalker(v: View, t: Town, walker: Walker, partOfTick: number, screen: Rect, trip?: Trip) {
  const stop = trip?.stop;
  const isStopped = !stop && !!v.stopped?.(walker);
  const part = stop || isStopped ? 0 : partOfTick;
  const shown = stop
    ? { w: stop.at, stands: true, turnedAt: undefined }
    : shownCart(t, v.carts, walker, part);
  const { stands, turnedAt } = shown;
  const w = rollsIn(t, shown.w, progress(t, shown.w, part), part);
  const kind = t.bld(w.bld)?.kind ?? 'food';
  const job = roleOf(t, w, kind);
  const role = trip?.hasRest && !stop && !isPorter(t, w) ? `cartless_${w.carry!}` : job;
  let figure = v.figures.get(w.id);
  // Also outside the screen: what happened there is over when he comes into sight.
  if (figure && w.job === 'cart') figure.trip = trip;
  const spot = isBoat(w) ? undefined : placeOfWalker(v, t, w, part, turnedAt);
  if (spot) {
    // Most people of a large town walk outside the screen. They cost nothing until they come into sight.
    const [x, y] = spot.at;
    const isSeen =
      !isHidden(t, w) && isOnScreen(screen, { left: x - 95, right: x + 95, top: y - 100, bottom: y + 65 });
    if (!isSeen) {
      if (figure) hideStrips(figure);
      for (const { box } of figure?.transfer?.people ?? []) box.visible = false;
      figure?.box.removeFromParent();
      if (figure) figure.along = figure.turning = undefined;
      return;
    }
    if (figure && !figure.box.parent) v.layers.things.addChild(figure.box);
  }
  if (!figure || figure.role !== role || (figure.transfer && !stop)) {
    const { along, turning } = figure ?? {};
    if (figure) forgetFigure(figure);
    figure = newFigure(v, role, role, lookOfWalker(t, w, job));
    Object.assign(figure, { along, turning });
    v.figures.set(w.id, figure);
    figure.household = newHousehold(w);
    if (figure.household.length) {
      figure.box.sortableChildren = true;
      figure.box.addChild(...figure.household.map(({ body }) => body));
    }
  }
  if (w.job === 'round') {
    // When an older round goes, all later ones move up and get another colour.
    const colour = colourOfBeat(t, w.beat);
    if (figure.markColour !== colour) {
      figure.mark?.destroy({ children: true });
      figure.mark = roundMark(v, colour, kind);
      figure.markColour = colour;
      figure.box.addChild(figure.mark);
    }
  }
  if (w.job === 'cart') figure.trip = trip;
  if (!spot) {
    drawBoat(v, t, w, figure, part, screen);
    return;
  }
  const { guest } = spot;
  // Something has stopped the street: he steps back a little, and looks.
  const stopped = isStopped ? stepsBack(v, t, walker, partOfTick, [spot.x, spot.y]) : undefined;
  if (stopped) {
    spot.x += stopped.off[0];
    spot.y += stopped.off[1];
    spot.at = project(v, t, spot.x, spot.y, spot.up);
    spot.depth = depthOf(v, t, spot.x, spot.y);
  }
  const { at, depth } = spot;
  Object.assign(figure, { x: spot.x, y: spot.y });
  const [x, y] = [Math.round(at[0]), Math.round(at[1])];
  if (figure.mark) figure.mark.visible = showsRounds(v);

  const { last, here, next } = tilesAround(w);
  const isWalking = !isStopped && here !== next && w.wait <= 0 && !('isStanding' in spot && spot.isStanding);
  const heading = here !== next ? headingOf(v, t, here, next) : headingOf(v, t, last, here);
  const work = guest?.way || stopped ? undefined : standing(v, t, w);
  if (work) setPicture(figure, work);
  else if (stopped && !hasWheels(t, w)) setPose(figure, headingTo(v, ...stopped.looks), 0);
  else if (guest) setPose(figure, headingTo(v, ...guest.looks), guest.way * STEPS);
  else
    setPose(figure, heading, isWalking && !stands ? (w.i + progress(t, w, part)) * STEPS + w.id * 0.13 : 0);
  figure.box.position.set(x, y);
  if (figure.household?.length)
    moveHousehold(t, w, figure.household, progress(t, w, part), at, (then, aside) => {
      const place = placeOfWalker(v, t, then, 0, undefined, aside);
      const way = tilesAround(then);
      return { at: place.at, heading: way.here !== way.next ? headingOf(v, t, way.here, way.next) : heading };
    });
  const ferry = ferryOf(t, w);
  const far = w.i + progress(t, w, part);
  if (ferry) putOnRamp(t, w, figure, heading, far, spot.up, upOnFerry(t, ferry, w, far - w.i), true);
  const isOnRamp = !ferry && putOnRamp(t, w, figure, heading, far, spot.up);
  figure.box.zIndex = isOnRamp ? depth + HALF_CART : depth;
  figure.box.alpha = tripAlpha(v, w) * cartFades(t, w);
  // On a bridge he stands between its rails.
  const bridge = guest || ferry ? undefined : bridgeNear(t, spot.x, spot.y);
  const arch =
    bridge || guest || ferry ? undefined : archNear(t, spot.x, spot.y, hasWheels(t, w) ? CART_REACH : 0);
  const cut = bridge ? cutOnDeck(v, t, bridge, depth) : arch && cutAt(v, t, arch, spot.x, spot.y);
  const waist = cut || w.job !== 'farmer' ? undefined : waistAt(v, t, spot.x, spot.y, depth);
  for (const body of figure.bodies) body.visible = !cut && !waist;
  // Between the rails of a bridge there is room for one.
  if (cut) for (const { body } of figure.household ?? []) body.visible = false;
  if (hasWheels(t, w)) turnAbout(v, figure, heading, !cut && !ferry && !isOnRamp);
  if (stop) showTransfer(v, t, figure, stop, heading, CART_ORDER[heading], !cut && !ferry && !isOnRamp);
  if (cut) showStrips(v, figure, figure.bodies, [x, y], cut, figure.box.alpha);
  else if (waist) showWaist(v, figure, figure.bodies, [x, y], waist, figure.box.alpha);
  else hideStrips(figure);
}

/** A cart that now looks the other way turns round slowly, if there is flat ground and the town is not too quick. */
function turnAbout(v: View, figure: Figure, heading: number, hasRoom: boolean) {
  const along = (heading - v.turn + 4) % 4;
  if (figure.along !== undefined && (figure.along + 2) % 4 === along)
    figure.turning = { from: figure.along, age: 0 };
  figure.along = along;
  const { turning } = figure;
  if (!turning) return;
  if (turning.age < 1 && hasRoom && !v.isPhoto && v.speed <= FASTEST_HANDOVER && !reducedMotion()) {
    showTurning(figure, turning, v.turn);
    goOnTurning(turning, v.life.isStill ? 0 : v.life.passed, v.speed);
    return;
  }
  figure.turning = undefined;
  for (const body of figure.bodies) body.x = 0;
}

/** Milliseconds of one picture of a herder who rests. */
const HERDER_RESTS = { shepherd: 900, pigboy: 400 };
/** The picture of somebody who stands at his work away from the street, or undefined if he walks. */
/** Grain is cut on this tile in this month. */
function isReaping(t: Town, tile: number) {
  const crop = fieldAt(t, tile)?.crop;
  return !!crop && CROPS[crop].good === 'grain' && CROPS[crop].reaps.includes(today(t).month);
}
/** What a man does on his field: he cuts or binds grain, picks beans and greens on one knee, and hoes what grows. */
function atHisField(v: View, t: Town, w: Walker): string {
  const field = fieldAt(t, w.place!);
  const isRipe = !!field && CROPS[field.crop].reaps.includes(today(t).month);
  const does: Pose = !isRipe ? 'fieldhoe' : isReaping(t, w.place!) ? (field.cut ? 'bind' : 'cut') : 'weed';
  // He looks along the rows, and not all of them the same way.
  const heading = w.id % 2 ? 1 : 3;
  return `P${does}_${workBeat(v.life.clock, POSES[does], w.id)}_${heading}`;
}

/** He sits in the theatre, or he stands on the ladder in the picture of his olive tree. */
const isHidden = (t: Town, w: Walker) => isOutOfSight(w) || pickedTree(t, w) !== undefined;
function atHisPlant(v: View, t: Town, w: Walker): string | undefined {
  const does = workAtPlant(t, w);
  const at = does && placeAtPlant(t, w, 0, 0, FIELDS.stays);
  if (!at) return undefined;
  return `P${does}_${workBeat(v.life.clock, POSES[does], w.id)}_${headingTo(v, ...at.looks)}`;
}
function standing(v: View, t: Town, w: Walker): string | undefined {
  if (w.wait <= 0) return undefined;
  const { clock } = v.life;
  if (hasPits(t) && treeAtWork(w)) {
    const man = manAtTree(t, w, 0, 0);
    if (!man?.isChopping) return undefined;
    return `Pchop_${workBeat(clock, POSES.chop, w.id)}_${headingTo(v, ...man.looks)}`;
  }
  if (w.job === 'woodman' && w.left === 2) {
    // He looks at his tree.
    const [x, y] = xyOf(t, w.path[w.path.length - 1]);
    const [a, b] = xyOf(t, w.place!);
    return `Pchop_${workBeat(clock, POSES.chop, w.id)}_${headingTo(v, a - x, b - y)}`;
  }
  if (w.job === 'farmer') return atHisPlant(v, t, w) ?? atHisField(v, t, w);
  if (w.job !== 'herder' || w.path.length < 2) return undefined;
  const who = t.bld(w.bld)?.kind === 'sheep' ? 'shepherd' : 'pigboy';
  const beat = Math.floor(clock / HERDER_RESTS[who]) % 4;
  return `P${who}_rest_${beat}_${(headingOf(v, t, w.path[0], w.path[1]) + 2) % 4}`;
}

/** Tiles from the middle of a cart and of a barge to their ends. */
const CART_REACH = 1;
const BOAT_REACH = 1.3;
function drawBoat(v: View, t: Town, w: Walker, figure: Figure, part: number, screen: Rect) {
  const { box } = figure;
  const { at, depth, x, y, heading, isLow } = placeOfBoat(v, t, w, part);
  const [px, py] = [Math.round(at[0]), Math.round(at[1])];
  box.visible = isOnScreen(screen, { left: px - 110, right: px + 110, top: py - 100, bottom: py + 80 });
  if (!box.visible) {
    hideStrips(figure);
    return;
  }
  setPicture(figure, boatPose(v, t, w, heading, isLow));
  box.position.set(px, py);
  box.zIndex = depth;
  box.alpha = tripAlpha(v, w) * edgeAt(t, x, y);
  const arch = archNear(t, x, y, BOAT_REACH);
  for (const body of figure.bodies) body.visible = !arch;
  if (arch) showStrips(v, figure, figure.bodies, [px, py], cutAt(v, t, arch, x, y), box.alpha);
  else hideStrips(figure);
}

export function forgetAllPeople(v: View) {
  v.nextWalker = Infinity;
  for (const figure of v.figures.values()) forgetFigure(figure);
  v.figures.clear();
}

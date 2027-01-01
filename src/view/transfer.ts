// A cart belongs to the rules only until it has delivered. Keep the last trip in the picture long
// enough to see the goods change hands. Nothing here writes to a walker or to a building.

import { Container } from 'pixi.js';
import { BUILDINGS } from '../data/buildings';
import { BRINGS } from '../data/making';
import { CARRIERS } from '../data/porters';
import { DEEP } from '../data/terrain';
import { TILE_TICKS } from '../data/year';
import { inside, stepCost, tileAt } from '../sim/ground';
import { isPorter } from '../sim/porters';
import type { Town } from '../sim/town';
import type { Bld, Kind, Walker } from '../sim/types';
import { hasArt, show, sprite } from './art';
import { depthOf, type Point, project, SIDES } from './camera';
import type { Figure } from './people';
import type { View } from './view';

const POSES = 3;
/** The poses and the fade in milliseconds. A quick town has less time: the hands are ready before a cart leaves a store. */
const POSE = 240;
const FADE = 360;
/** At this speed a pose takes its full time. The rules let a cart stand for 30 ticks, so at speed 4 it is a half. */
const CALM_SPEED = 2;
/** Above this speed nobody could follow the hands, and the carts would only stand in the way. */
export const FASTEST_HANDOVER = 4;
/** Further from the door than this, in tiles, nobody comes out to a cart that waits in a row. */
const AT_DOOR = 1;

export interface Trip {
  source: Walker;
  path: number[];
  place?: number;
  units: number;
  /** So many tiles further back than the rules say it shows now: see carts.ts. */
  back: number;
  stop?: Stop;
  /** A place had no room for all of it, and it brings home what is left. */
  hasRest: boolean;
}
export interface Stop {
  /** The cart as it stands there, on the way on which it came. */
  at: Walker;
  /** A man on foot, with a small load. */
  onFoot: boolean;
  door: Bld;
  /** Tiles between the cart and the end of its way: it waits behind others. */
  back: number;
  /** 1 for each pose, and one more for the fade. */
  age: number;
  kind: 'send' | 'load' | 'unload' | 'home';
  /** The side of the hands, as a direction of the map, when it was chosen. */
  side?: number;
  /** It came with what another place had no room for. */
  hadRest: boolean;
  /** The place had no room for all of it. */
  hasRest: boolean;
}

/** The rules turn a cart round in place, or mark its last path finished before removing it.
 * A cart lost to a broken street or a cancelled order has not arrived. */
export function cartTrip(
  t: Town,
  w: Walker,
  old: Trip | undefined,
  back: number,
  isNew: boolean,
  /** False when the town is too quick, or nothing may move. */
  showsHands = true,
): Trip {
  if (old?.path === w.path && old.source === w) {
    if (old.stop && (!showsHands || old.stop.age >= POSES || !stands(t, old.stop.door))) old.stop = undefined;
    old.back = back;
    return old;
  }
  const trip: Trip = { source: w, path: w.path, place: w.place, units: w.units ?? 0, back, hasRest: false };
  if (old?.source === w && old.place && !w.place && old.path.at(-1) === w.path[0]) {
    const door = t.bld(old.place);
    // The row of carts turned it round where it stood, so on the new way it is ahead.
    if (door && old.units !== trip.units)
      trip.stop = stopAt(
        t,
        w,
        old.path,
        door,
        trip.units > old.units ? 'load' : 'unload',
        Math.max(0, -back),
      );
  } else if (isNew && w.place && w.units && w.i === 0) {
    const door = t.bld(w.bld);
    if (door && BRINGS[door.kind] === w.carry) trip.stop = stopAt(t, w, w.path, door, 'send', 0);
  }
  // It may go on to another store with the same rest.
  trip.hasRest = trip.stop?.hasRest || (old?.source === w && old.hasRest && old.units === trip.units);
  if (!showsHands) trip.stop = undefined;
  return trip;
}
/** It is not removed and has not burned down. */
const stands = (t: Town, door: Bld) => t.bld(door.id) === door;

/** The cart is home and gone for the rules. Undefined when it did not bring anything, or when all is done. */
export function lastStop(t: Town, trip: Trip): Stop | undefined {
  const { source: w, units, path } = trip;
  const door = t.bld(w.bld);
  if (!door || !units || trip.place || w.path !== path || w.i !== path.length || w.units) return;
  if (trip.stop?.kind !== 'home') {
    trip.stop = stopAt(t, w, path, door, 'home', Math.max(0, trip.back));
    trip.stop.hadRest = trip.hasRest;
  }
  if (trip.stop.door === door && trip.stop.age < POSES + 1) return trip.stop;
}

function stopAt(t: Town, w: Walker, path: number[], door: Bld, kind: Stop['kind'], far: number): Stop {
  const end = path.length - 1;
  const back = Math.min(far, end);
  const place = kind === 'send' ? 0 : end - back;
  const i = Math.floor(place);
  const ticks = i < end ? (place - i) * TILE_TICKS * stepCost(t, path[i], path[i + 1]) : 0;
  const at = { ...w, path, i, t: ticks, wait: 0 };
  return {
    at,
    onFoot: isPorter(t, w),
    door,
    back,
    age: 0,
    kind,
    hadRest: false,
    hasRest: kind === 'unload' && !!w.units,
  };
}

/** So many milliseconds of the calm clock later. That clock stands still while the town does. */
export function goOnWith(stop: Stop, passed: number, speed: number) {
  const time = passed * Math.max(1, speed / CALM_SPEED);
  const poses = Math.min(time / POSE, Math.max(0, POSES - stop.age));
  stop.age += poses + (time - poses * POSE) / FADE;
}

/** The three poses from art/README.md. At the workshop they run in reverse. */
export function handover({ age, kind }: Stop) {
  const pose = Math.floor(age + 1e-9);
  return {
    pose: kind === 'load' || kind === 'send' ? POSES - 1 - pose : pose,
    alpha: kind === 'home' ? Math.min(1, Math.max(0, 1 - (age - POSES))) : 1,
  };
}

const NOBODY = -1;
/** How far the hands are from the anchor of the cart: behind it, and beside it to the giver and to the taker. */
const AT_CART = { bed: 0.62, giver: 0.48, taker: 0.98 };
/** A porter stands where he is. */
const ON_FOOT = { bed: 0, giver: 0, taker: 0.5 };
/** These have an open yard at the street. All others have a wall, and nobody can stand in a wall. */
const YARDS: Kind[] = [
  'store',
  'kiln',
  'family',
  'claypit',
  'forester',
  'beans',
  'pigs',
  'sheep',
  'landing',
  'quay',
];
/** Room for the hands behind a cart, in tiles: the donkey of the next cart comes so near. */
const NEXT_CART = 2.6;
/** On which side of the cart they stand, as a direction of the map: in the yard of the door, else behind the cart in the
 * street, else on the free side. Undefined when there is only water, a house or another cart. */
export function sideOf(
  t: Town,
  door: Bld,
  x: number,
  y: number,
  along: number,
  others: { x: number; y: number }[],
  { bed, taker } = AT_CART,
) {
  const size = BUILDINGS[door.kind].size / 2;
  const [dx, dy] = SIDES[along];
  const toDoor = (side: number) =>
    SIDES[side][0] * (door.x + size - x) + SIDES[side][1] * (door.y + size - y);
  const isFree = (side: number) => {
    const [sx, sy] = SIDES[side];
    const [a, b] = [Math.floor(x - dx * bed + sx * taker), Math.floor(y - dy * bed + sy * taker)];
    if (!inside(t, a, b)) return false;
    const tile = tileAt(t, a, b);
    const house = t.buildingAt[tile];
    return (
      !DEEP.includes(t.map.terrain[tile]) && (!house || (house === door.id && YARDS.includes(door.kind)))
    );
  };
  const back = (along + 2) % 4;
  const isAlone = others.every((one) => {
    const far = (x - one.x) * dx + (y - one.y) * dy;
    return far <= 0 || far > NEXT_CART || Math.abs((x - one.x) * dy) + Math.abs((y - one.y) * dx) > 0.7;
  });
  const [near, away] = [(along + 1) % 4, (along + 3) % 4].sort((p, q) => toDoor(q) - toDoor(p));
  const sides = YARDS.includes(door.kind) ? [near, back, away] : [back, near, away];
  return sides.find((side) => isFree(side) && (side !== back || isAlone));
}

export interface Transfer {
  key: string;
  /** Who gives and who takes, each with the piece in his hands. A house before them hides them, so each one has his own
   * place from back to front. "off" is counted from the cart, in pixels. */
  people: { box: Container; off: Point; depth: number; gives: boolean }[];
}
export function forgetTransfer(figure: Figure) {
  for (const { box } of figure.transfer?.people ?? []) box.destroy({ children: true });
  figure.transfer = undefined;
}

/** Shows this moment of the handover beside its cart, which is drawn already. */
export function showTransfer(
  v: View,
  t: Town,
  figure: Figure,
  stop: Stop,
  heading: number,
  order: number[],
  /** Beside a bridge, a ramp or a ferry there is no ground to stand on. */
  hasRoom: boolean,
) {
  const { pose, alpha } = handover(stop);
  const { box, bodies } = figure;
  box.alpha *= alpha;
  const key = `${heading} ${pose} ${hasRoom}`;
  if (figure.transfer?.key !== key) {
    forgetTransfer(figure);
    if (stop.onFoot) show(bodies[0], `P${carrierNow(stop, pose)}_0_${heading}`);
    else show(bodies[order.indexOf(0)], `P${cartNow(stop, pose)}_0_${heading}`);
    figure.transfer = {
      key,
      people: pose < POSES ? peopleAt(v, t, figure, stop, heading, pose, hasRoom) : [],
    };
  }
  const { people } = figure.transfer!;
  // The driver has left his place beside the donkey, and a porter is one of the two.
  if (people.some((one) => one.gives)) bodies[stop.onFoot ? 0 : order.indexOf(2)].visible = false;
  for (const one of people) {
    one.box.position.set(box.x + one.off[0], box.y + one.off[1]);
    one.box.zIndex = one.depth;
    one.box.alpha = box.alpha;
    one.box.visible = true;
  }
}

/** The cart with all of its load, with a half, or empty. */
function cartNow({ at, hadRest, hasRest }: Stop, pose: number) {
  const isHalf = pose === 0 ? hadRest : pose === 1 || hasRest;
  if (isHalf && hasArt(`Pcartless_${at.carry!}_0_0`)) return `cartless_${at.carry!}`;
  return pose >= 2 && !hasRest ? 'cart_empty' : `cart_${at.carry!}`;
}
/** A porter with the load still on his shoulder, or without it. */
const carrierNow = ({ at, hasRest }: Stop, pose: number) =>
  pose === 0 || hasRest ? `carrier_${at.carry!}` : `carrier${CARRIERS[at.carry!]}`;

function peopleAt(
  v: View,
  t: Town,
  figure: Figure,
  stop: Stop,
  heading: number,
  pose: number,
  hasRoom: boolean,
): Transfer['people'] {
  const { door, at, onFoot } = stop;
  const { x, y, parts } = figure;
  const place = onFoot ? ON_FOOT : AT_CART;
  const along = (heading - v.turn + 4) % 4;
  if (stop.side === undefined) {
    // Only the donkey of a next cart needs room.
    const others = onFoot
      ? []
      : [...v.figures.values()].filter((f) => f !== figure && f.parts.length > 1 && f.box.parent);
    const canStand = hasRoom && stop.back <= AT_DOOR;
    stop.side = (canStand ? sideOf(t, door, x, y, along, others, place) : undefined) ?? NOBODY;
  }
  if (stop.side === NOBODY || !hasRoom) return [];
  const side = (stop.side + v.turn) % 4;
  const back = (side + 2) % 4;
  const letter = onFoot ? CARRIERS[at.carry!] : parts[2].slice(-1);
  const giver = `Pgive${letter}_${pose}_${pose ? side : back}`;
  const who = door.kind === 'goods' || door.kind === 'food' ? (door.id % 2 ? 'A' : 'B') : 'C';
  const taker = `Ptake${who}_${pose}_${back}`;
  const piece = `Ppiece_${at.carry!}_${pose}_${pose === 1 ? side : back}`;
  if (![giver, taker, piece].every(hasArt)) return [];

  const [dx, dy] = SIDES[along];
  const [sx, sy] = SIDES[stop.side];
  const [ox, oy] = project(v, t, x, y);
  const middle = depthOf(v, t, x, y);
  // The floor of a yard is a part of the picture of its building, so there they go with the cart.
  const isInYard =
    YARDS.includes(door.kind) && t.buildingAt[tileAt(t, Math.floor(x + sx), Math.floor(y + sy))] === door.id;
  // The directions 1 and 2 go up in the picture.
  const beside = side === 1 || side === 2 ? -0.001 : 0.001;
  const hands = [giver, taker].map((name, i) => {
    const across = i ? place.taker : place.giver;
    const [a, b] = [x - dx * place.bed + sx * across, y - dy * place.bed + sy * across];
    const [px, py] = project(v, t, a, b);
    const box = v.layers.things.addChild(new Container());
    box.addChild(sprite(name));
    // The piece is cut out by the arms of who holds it, so it comes after him.
    if (i === (pose === 2 ? 1 : 0)) box.addChild(sprite(piece));
    const depth = isInYard ? middle + beside * (i + 1) : depthOf(v, t, a, b);
    return { box, off: [Math.round(px - ox), Math.round(py - oy)] as Point, depth, gives: !i };
  });
  if (!onFoot || pose) return hands;
  // There is no cart to bend over: the load is still on his shoulder, and only the other one waits.
  hands[0].box.destroy({ children: true });
  return [hands[1]];
}

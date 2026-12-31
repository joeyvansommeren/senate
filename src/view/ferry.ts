// The ferry: a raft on a rope. The rules let everybody who is on board go at the same pace; here they stand on the raft side
// by side, and the raft waits where the rules say that it is.
import { Container, Graphics, type Sprite } from 'pixi.js';
import { FERRY } from '../data/crossings';
import { COLOURS } from '../data/look';
import { crossingAt, crossingsOf } from '../sim/crossingLine';
import { hasWheels } from '../sim/porters';
import type { Town } from '../sim/town';
import type { Crossing, Walker } from '../sim/types';
import { show, sprite } from './art';
import { depthOf, headingTo, isOnScreen, LEVEL, type Point, project, screenRect } from './camera';
import { type Span, spanOf } from './decks';
import { POSES, workBeat } from './poses';
import type { View } from './view';

export interface Raft {
  box: Container;
  body: Sprite;
  man: Sprite;
  ropes: Graphics;
}

/** Pixels from the water to the boards of the raft. */
export const RAFT_HIGH = 7;
/** Milliseconds of one picture of the water round it. */
const RIPPLE = 320;
/** Places on board: along the raft, and to the side. A cart stands in the middle. */
const SPOTS: Point[] = [
  [0.52, 0.14],
  [0.15, -0.2],
  [0.44, -0.17],
  [-0.12, 0.17],
  [0.2, 0.18],
  [-0.2, -0.16],
  [-0.46, 0.13],
  [-0.52, -0.2],
];
/** The ferryman stands at the side of the rope, behind the others. */
const MAN: Point = [-0.8, 0.23];
const ROPE_SIDE = 0.39;
/** Half the length of the raft. */
const HALF_RAFT = 1;
/** Tiles from a low bank to the middle of the raft: there is a little water between. */
const LANDS = 1.1;
/** Before a high bank a slope for carts goes out over the water, so many tiles for each level. The raft lies at its foot,
 * where the slope is as high as its boards. */
export const SLIPWAY = 0.85;
const OVER_FOOT = 0.16;

/** Where the raft is: tiles from the middle of the first water tile at bank "from", and which way it goes (0 = it waits). */
export function raftPlace(t: Town, c: Crossing, part = 0): { at: number; way: number } {
  const span = spanOf(t, c);
  const last = span.high - span.low - 1;
  const { sailing } = c;
  if (!sailing) return { at: 0, way: 0 };
  const left = sailing.until - t.state.tick - part;
  const isHome = sailing.to === c.from;
  // The last step leads from the raft to the bank, so the raft itself has arrived one step earlier.
  const far = Math.min(last, Math.max(0, (left - FERRY.tileTicks) / FERRY.tileTicks));
  const isMoving = left > FERRY.tileTicks && far < last;
  return { at: isHome ? far : last - far, way: isMoving ? (isHome ? -1 : 1) : 0 };
}

/** The rules count the middles of tiles: -1 is bank "from", 0 the first water. The raft is longer than a tile and lies
 * further out, so in the picture everybody is a little elsewhere. Both count from the same point. */
export function shownAt(t: Town, c: Crossing, at: number) {
  const { low, high, water } = spanOf(t, c);
  const last = high - low - 1;
  const lands = (bank: number) => {
    const rise = t.map.height[bank] - water;
    return rise > 0 ? rise * SLIPWAY + HALF_RAFT - OVER_FOOT : LANDS;
  };
  let [first, end] = [lands(c.from) - 0.5, last + 0.5 - lands(c.to)];
  // Two slopes may leave less water than the raft is long.
  if (first > end) first = end = (first + end) / 2;
  if (at < 0) return -1 + (at + 1) * (first + 1);
  if (at > last) return end + (at - last) * (last + 1 - end);
  return first + (end - first) * (at / last);
}
/** Pixels above level 0 of the way at a place in the picture: the bank, its slope, or the raft. */
function upAt(t: Town, c: Crossing, place: number, raft: number) {
  const { low, high, water } = spanOf(t, c);
  const boards = water * LEVEL + RAFT_HIGH;
  const gap = Math.abs(place - raft) - HALF_RAFT;
  if (gap <= 0) return boards;
  const isStart = place < raft;
  const bank = t.map.height[isStart ? c.from : c.to];
  const out = isStart ? place + 0.5 : high - low - 0.5 - place;
  const way = bank > water && out > 0 ? Math.max(water, bank - out / SLIPWAY) * LEVEL : bank * LEVEL;
  // The last step goes from the way to the boards.
  return gap < ONTO ? boards + ((way - boards) * gap) / ONTO : way;
}
const ONTO = 0.3;

function placeOnMap(t: Town, c: Crossing, shown: number, aside = 0): Point {
  const { alongX, row, low, high, way } = spanOf(t, c);
  const q = way > 0 ? low + 0.5 + shown : high - 0.5 - shown;
  return alongX ? [q, row + 0.5 + aside] : [row + 0.5 + aside, q];
}

/** Is he on board, or on the step between the bank and the raft? */
export function ferryOf(t: Town, w: Walker): Crossing | undefined {
  if (!crossingsOf(t).length) return undefined;
  for (const tile of [w.path[w.i], w.path[w.i + 1]]) {
    const part = tile === undefined ? undefined : crossingAt(t, tile);
    if (part?.water && part.crossing.kind === 'ferry') return part.crossing;
  }
  return undefined;
}
/** A passenger in the count of the rules, and the raft that he is on or goes to. */
function tripOf(t: Town, c: Crossing, w: Walker, done: number) {
  const { line, way } = spanOf(t, c);
  const last = line.water.length - 1;
  const step = w.path[Math.min(w.i + 1, w.path.length - 1)] - w.path[w.i];
  const isForward = step ? Math.sign(step) === way : true;
  const at = (w.path[w.i] - c.from) / ((c.to - c.from) / (last + 2)) - 1 + (isForward ? done : -done);
  return {
    at,
    isForward,
    raft: Math.min(last, Math.max(0, at)),
    onBoard: Math.max(0, Math.min(1, at + 1, last + 1 - at)),
  };
}
/** The height so many tiles before a cart that goes on or off the ferry. */
export function upOnFerry(t: Town, c: Crossing, w: Walker, done: number) {
  const { at, isForward, raft } = tripOf(t, c, w, done);
  const [place, boards] = [shownAt(t, c, at), shownAt(t, c, raft)];
  return (tiles: number) => upAt(t, c, place + (isForward ? tiles : -tiles), boards);
}
/** Where he is, and if he stands there. "done" is his part of the way to the next tile. */
export function placeOnFerry(v: View, t: Town, c: Crossing, w: Walker, done: number) {
  const { at, raft, onBoard } = tripOf(t, c, w, done);
  const isCart = hasWheels(t, w);
  const mates = t.state.walkers.filter((other) => ferryOf(t, other) === c && isAboard(t, other));
  const spot =
    Math.max(
      0,
      mates.findIndex((one) => one.id === w.id),
    ) % SPOTS.length;
  const [along, aside] = isCart ? [0, 0] : SPOTS[spot];
  const [shown, boards] = [shownAt(t, c, at) + along * onBoard, shownAt(t, c, raft)];
  const [x, y] = placeOnMap(t, c, shown, aside * onBoard);
  const up = upAt(t, c, shown, boards);
  const own = depthOf(v, t, x, y);
  const raftDepth = depthOf(v, t, ...placeOnMap(t, c, boards));
  // All on board stand after the raft, in their own order.
  const isOnRaft = Math.abs(shown - boards) < HALF_RAFT;
  const depth = isOnRaft ? raftDepth + 0.02 + 0.01 * (own - raftDepth) : own;
  return { at: project(v, t, x, y, up), up, depth, x, y, isStanding: onBoard === 1 };
}
const isAboard = (t: Town, w: Walker) => w.t > 0 || !!crossingAt(t, w.path[w.i])?.water;

export function drawFerries(v: View, t: Town, part: number) {
  const seen = new Set<number>();
  for (const c of crossingsOf(t)) {
    if (c.kind !== 'ferry') continue;
    seen.add(c.id);
    let raft = v.rafts.get(c.id);
    if (!raft) {
      raft = newRaft(v);
      v.rafts.set(c.id, raft);
    }
    drawRaft(v, t, c, raft, part);
  }
  for (const [id, raft] of v.rafts)
    if (!seen.has(id)) {
      raft.box.destroy({ children: true });
      v.rafts.delete(id);
    }
}
function newRaft(v: View): Raft {
  const box = new Container();
  const ropes = box.addChild(new Graphics());
  const body = box.addChild(sprite('Praft_0_0'));
  const man = box.addChild(sprite('Pferryman_0_0'));
  v.layers.things.addChild(box);
  return { box, body, man, ropes };
}
/** The raft in the middle of the water, for a ferry that nobody has paid yet. */
export function ferryGhost(v: View, t: Town, { alongX, row, low, high, water }: Span) {
  const q = (low + high) / 2;
  const [x, y] = project(v, t, ...((alongX ? [q, row + 0.5] : [row + 0.5, q]) as Point), water * LEVEL);
  const side = alongX ? headingTo(v, 1, 0) : headingTo(v, 0, 1);
  return sprite(`Praft_0_${side}`, Math.round(x), Math.round(y));
}
export function forgetFerry(v: View) {
  for (const { box } of v.rafts.values()) box.destroy({ children: true });
  v.rafts.clear();
}

function drawRaft(v: View, t: Town, c: Crossing, { box, body, man, ropes }: Raft, part: number) {
  const { alongX, way, water } = spanOf(t, c);
  const { at, way: goes } = raftPlace(t, c, part);
  const shown = shownAt(t, c, at);
  const place = placeOnMap(t, c, shown);
  const [px, py] = project(v, t, ...place, water * LEVEL).map(Math.round);
  box.visible = isOnScreen(screenRect(v), {
    left: px - 200,
    right: px + 200,
    top: py - 120,
    bottom: py + 120,
  });
  if (!box.visible) return;
  box.position.set(px, py);
  box.zIndex = depthOf(v, t, ...place);
  const side = headingTo(v, ...((alongX ? [way, 0] : [0, way]) as Point));
  const { clock } = v.life;
  show(body, `Praft_${goes ? Math.floor(clock / RIPPLE) % 4 : 0}_${side}`);
  // He brings the raft to the bank before he goes.
  man.visible = (!c.closed && c.staffed) || (c.sailing?.until ?? 0) > t.state.tick;
  // He pulls in the direction in which the raft goes.
  const looks = goes < 0 ? (side + 2) % 4 : side;
  show(man, `Pferryman_${goes ? workBeat(clock, POSES.haul, c.id) : 0}_${looks}`);
  const [mx, my] = project(v, t, ...placeOnMap(t, c, shown + MAN[0], MAN[1]), water * LEVEL + RAFT_HIGH);
  man.position.set(Math.round(mx) - px, Math.round(my) - py);
  drawRopes(v, t, c, ropes, shown, [px, py]);
}
/** The rope hangs from a post on each bank and from the raft. Between them it lies under water, so that boats can pass. */
const SINKS = 1.3;
const POST_HIGH = 21;
/** The post stands so far from the middle of the first water tile. */
const POST = 0.72;
function drawRopes(v: View, t: Town, c: Crossing, g: Graphics, raft: number, [px, py]: number[]) {
  const { water, line } = spanOf(t, c);
  const last = line.water.length - 1;
  const low = water * LEVEL;
  const point = (far: number, up: number): Point => {
    const [x, y] = project(v, t, ...placeOnMap(t, c, far, ROPE_SIDE), up);
    return [x - px, y - py];
  };
  g.clear();
  const hang = (from: number, high: number, to: number, end: number) => {
    const steps = 8;
    g.moveTo(...point(from, high));
    for (let i = 1; i <= steps; i++) {
      const p = i / steps;
      const sag = Math.sin(Math.PI * p) * 3 * Math.min(1, Math.abs(to - from));
      g.lineTo(...point(from + (to - from) * p, high + (end - high) * p - sag));
    }
  };
  for (const [bank, tile, way] of [
    [-POST, c.from, 1],
    [last + POST, c.to, -1],
  ]) {
    const post = t.map.height[tile] * LEVEL + POST_HIGH;
    const end = raft - HALF_RAFT * way;
    if ((end - bank) * way < 2 * SINKS) hang(bank, post, end, low + RAFT_HIGH + 12);
    else {
      hang(bank, post, bank + SINKS * way, low);
      hang(end, low + RAFT_HIGH + 12, end - SINKS * way, low);
    }
  }
  g.stroke({ width: 1, color: COLOURS.rope });
}

// The people and animals that are only a picture: crews at work, herds, dogs, birds. The rules do not know them.
// Where each of them is follows from its own number and from the calm clock, so nothing jumps when the map moves away
// and comes back. What comes and what goes does so softly.
import type { Sprite } from 'pixi.js';
import { TICK_MS } from '../data/year';
import type { Town } from '../sim/town';
import { show, sprite } from './art';
import { depthOf, groundAt, isOnScreen, project, screenRect, TILE_X, TILE_Y } from './camera';
import type { View } from './view';

export interface Creature {
  body: Sprite;
  /** Only what flies has one of its own, and what stands still for years. All others have it in their picture. */
  shade?: Sprite;
  /** How dark that one is. */
  dark?: number;
  pose: string;
  /** On the map. */
  x: number;
  y: number;
  alpha: number;
  /** How clear it was in its last place. It goes from there, and never flashes up. */
  share: number;
  /** The picture in which it was last wanted. */
  seen: number;
}

export interface Life {
  creatures: Map<string, Creature>;
  /** Sprites that wait for the next creature. */
  spare: Sprite[];
  /** Counts the pictures. */
  frame: number;
  /** Milliseconds that the picture has lived. It goes on in real time while the town runs, also when the town runs four
   * times as fast: a hammer or a sheep in a hurry would make the street restless. */
  clock: number;
  /** The clock of the town does not run: a pause, or a card that waits. */
  isStill: boolean;
  /** The moment of the town in the last picture. */
  townTime: number;
  /** The first picture of a town, or the first one after a plan. All are there at once. */
  isNew: boolean;
  turn: number;
  /** Milliseconds since the last picture, for everything that comes and goes. */
  passed: number;
}
export const newLife = (): Life => ({
  creatures: new Map(),
  spare: [],
  frame: 0,
  clock: 0,
  isStill: false,
  townTime: -1,
  isNew: true,
  turn: 0,
  passed: 0,
});

/** Milliseconds in which one comes or goes. */
const FADE = 500;
/** Nobody walks so many tiles from one picture to the next. Then the land under him has changed, and he goes there softly. */
const JUMP = 0.5;
const LONGEST_FRAME = 100;

/** Call this at the start of each picture. */
export function stepLife(v: View, t: Town, now: number, part: number) {
  const { life } = v;
  // In a fight the calendar stands still, and its own steps count.
  const time = t.state.tick + (t.state.freePlay?.war?.steps ?? 0) + part;
  life.passed = Math.min(LONGEST_FRAME, Math.max(0, now - v.lastDraw));
  if (life.townTime < 0) life.clock = time * TICK_MS;
  else if (time !== life.townTime) life.clock += life.passed;
  life.isStill = time === life.townTime;
  life.townTime = time;
  life.frame++;
  // A quarter turn puts everything in another place at once.
  if (life.turn !== v.turn) forgetCreatures(life);
  life.turn = v.turn;
}

export interface Spot {
  /** On the map. */
  x: number;
  y: number;
  /** Height of the ground there, in pixels. */
  up: number;
  /** Pixels above the ground. */
  lift?: number;
  depth?: number;
  alpha?: number;
  /** The name of the picture of its shade. */
  shade?: string;
}

/** Shows somebody in this picture. The same key is always the same one. */
export function place(v: View, t: Town, key: string, pose: string, spot: Spot) {
  const { life } = v;
  let one = life.creatures.get(key);
  if (one && Math.hypot(one.x - spot.x, one.y - spot.y) > JUMP) {
    life.creatures.delete(key);
    life.creatures.set(`${key} left ${life.frame}`, one);
    one = undefined;
  }
  if (!one) {
    one = { body: takeSprite(v), pose: '', x: 0, y: 0, alpha: life.isNew ? 1 : 0, share: 1, seen: 0 };
    life.creatures.set(key, one);
  }
  const { x, y, up, lift = 0, depth = depthOf(v, t, x, y), alpha = 1, shade } = spot;
  const [px, py] = project(v, t, x, y, up).map(Math.round);
  const { body } = one;
  if (one.pose !== pose) show(body, pose);
  Object.assign(one, { pose, x, y, share: alpha, seen: life.frame });
  one.alpha = Math.min(1, one.alpha + fadeStep(v));
  body.position.set(px, py - Math.round(lift));
  body.zIndex = depth;
  body.alpha = one.alpha * alpha;
  if (shade) {
    one.shade ??= v.layers.shades.addChild(sprite(shade));
    show(one.shade, shade);
    one.dark = 1;
    one.shade.position.set(px, py);
    one.shade.alpha = body.alpha;
    return;
  }
  if (!lift) {
    if (one.shade) one.shade.alpha = 0;
    return;
  }
  one.shade ??= v.layers.shades.addChild(sprite('blob'));
  one.shade.position.set(px, py);
  one.shade.alpha = 0.5 * body.alpha;
}
const fadeStep = (v: View) => v.life.passed / FADE;

function takeSprite(v: View) {
  const body = v.life.spare.pop() ?? sprite('blob');
  body.visible = true;
  // The last one may have had the colour of the grass.
  body.tint = 0xffffff;
  return v.layers.things.addChild(body);
}
function letGo(life: Life, key: string, one: Creature) {
  one.body.removeFromParent();
  one.shade?.destroy();
  life.spare.push(one.body);
  life.creatures.delete(key);
}

/** Call this at the end of each picture: who was not wanted goes away. */
export function endLife(v: View) {
  const { life } = v;
  for (const [key, one] of life.creatures) {
    if (one.seen === life.frame) continue;
    one.alpha -= fadeStep(v);
    one.body.alpha = Math.max(0, one.alpha) * one.share;
    if (one.shade?.alpha) one.shade.alpha = (one.dark ?? 0.5) * one.body.alpha;
    if (one.alpha <= 0) letGo(life, key, one);
  }
  life.isNew = false;
}

/** In a plan of the town nobody of them shows. */
export function forgetCreatures(life: Life) {
  for (const [key, one] of life.creatures) letGo(life, key, one);
  life.isNew = true;
}
export function forgetLife(v: View) {
  forgetCreatures(v.life);
  for (const one of v.life.spare) one.destroy();
  v.life = newLife();
}

/** Is a place with this many tiles around it on the screen? What is outside costs nothing. */
export function isNear(v: View, t: Town, x: number, y: number, around: number) {
  const [px, py] = project(v, t, x, y, groundAt(t, x, y));
  return isOnScreen(screenRect(v), {
    left: px - around * TILE_X * 1.5 - 60,
    right: px + around * TILE_X * 1.5 + 60,
    top: py - around * TILE_Y * 1.5 - 90,
    bottom: py + around * TILE_Y * 1.5 + 60,
  });
}

/** A number from 0 to 1 that always belongs to the same two numbers. */
export function chance(seed: number, n = 0) {
  let x = Math.imul((seed + 1) * 374761393 + (n + 1) * 668265263, 1274126177);
  x = Math.imul(x ^ (x >>> 15), 1 | x);
  x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

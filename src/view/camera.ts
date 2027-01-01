// From the map to the screen and back. The map can turn in four steps; that turn exists only in the picture.

import type { Fronted } from '../data/footprint';
import { isGreat } from '../data/greatWorks';
import { MOTION } from '../data/look';
import { TERRAIN } from '../data/terrain';
import { lowestUnder } from '../sim/greatGround';
import { inside, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import { deckAt, highestDeck } from './decks';
import { found, surfaceAt } from './height';
import { reducedMotion } from './motion';
import { mountainsOf } from './mountains';
import type { View } from './view';

// The art is drawn for these sizes, in pixels.
/** Half the width and half the height of a tile. */
export const TILE_X = 40;
export const TILE_Y = 20;
/** One level of the ground. */
export const LEVEL = 36;

export type Point = [x: number, y: number];

/** The four sides of a tile on the map. A building with front 0 looks to +y, 1 to -x, 2 to -y, 3 to +x. */
export const SIDES: Point[] = [
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
];

/** Turns a point of the map. */
export function turned(x: number, y: number, size: number, turn: number): Point {
  if (turn === 1) return [size - y, x];
  if (turn === 2) return [size - x, size - y];
  if (turn === 3) return [y, size - x];
  return [x, y];
}
const turnedBack = (v: View, x: number, y: number, size: number) => turned(x, y, size, (4 - v.turn) % 4);

/** Where a point of the map is in the picture. "up" is its height in pixels. */
export function project(v: View, t: Town, x: number, y: number, up = 0): Point {
  const [a, b] = turned(x, y, t.map.size, v.turn);
  return [(a - b) * TILE_X, (a + b) * TILE_Y - up];
}
/** The higher this number, the closer to the front. */
export function depthOf(v: View, t: Town, x: number, y: number) {
  const [a, b] = turned(x, y, t.map.size, v.turn);
  return a + b;
}
/** Height of the ground in pixels. */
/** The floor of a building, in pixels. That of a great work on a slope lies on the low side. */
export const floorOf = (t: Town, b: Fronted & { x: number; y: number }) =>
  isGreat(b.kind) ? lowestUnder(t.map, b) * LEVEL : groundAt(t, b.x, b.y);
export function groundAt(t: Town, x: number, y: number) {
  const clamp = (n: number) => Math.min(t.map.size - 1, Math.max(0, Math.floor(n)));
  return t.map.height[tileAt(t, clamp(x), clamp(y))] * LEVEL;
}
/** The middle of a tile in the picture. */
export function middleOf(v: View, t: Town, tile: number): Point {
  const [x, y] = xyOf(t, tile);
  return project(v, t, x + 0.5, y + 0.5, t.map.height[tile] * LEVEL);
}
/** Which way a step goes in the picture: 0 left-down, 1 left-up, 2 right-up, 3 right-down. */
export function headingOf(v: View, t: Town, from: number, to: number) {
  const [ax, ay] = xyOf(t, from);
  const [bx, by] = xyOf(t, to);
  return headingTo(v, bx - ax, by - ay);
}
/** The same for a way that is not exactly along one side. */
export function headingTo(v: View, dx: number, dy: number) {
  const [x, y] = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  const side = SIDES.findIndex(([a, b]) => a === x && b === y);
  return (Math.max(0, side) + v.turn) % 4;
}

// ---------- from the screen to the map ----------
/** Screen to picture. Uses the present position, not the one of the last drawn picture. */
export function toPicture(v: View, screenX: number, screenY: number) {
  const { x, y, scale } = v.world;
  return { x: (screenX - x) / scale.x, y: (screenY - y) / scale.y };
}

/** Which tile is under this point of the screen? The nearest ground that covers the point wins. On the steep side of a
 * hill that is the tile above it. -1 = none. */
export const tileUnder = (v: View, t: Town, screenX: number, screenY: number) =>
  pointUnder(v, t, screenX, screenY).tile;

/** A place on the map, finer than its tile. */
export interface MapPoint {
  tile: number;
  x: number;
  y: number;
}
export function pointUnder(v: View, t: Town, screenX: number, screenY: number): MapPoint {
  const p = toPicture(v, screenX, screenY);
  const ground = groundUnder(v, t, p.x, p.y);
  if (!ground) return { tile: -1, x: -1, y: -1 };
  const { x, y } = ground;
  return { tile: ownerOfSlope(t, x, y), x, y };
}
/** The nearest ground that covers this point of the picture, with its height in pixels. */
export function groundUnder(v: View, t: Town, px: number, py: number): Ground | undefined {
  for (let down = py + highestIn(t); down > py - 1; down -= 1) {
    const [x, y] = onLevel0(v, t, px, down);
    if (!inside(t, Math.floor(x), Math.floor(y))) continue;
    if (down - surfaceAt(t, x, y) <= py) return { x, y, up: down - py };
  }
  return undefined;
}
interface Ground {
  x: number;
  y: number;
  up: number;
}
/** From the picture back to the map, for a point on level 0. */
export function onLevel0(v: View, t: Town, px: number, py: number): Point {
  const [a, b] = [px / TILE_X, py / TILE_Y];
  return turnedBack(v, (a + b) / 2, (b - a) / 2, t.map.size);
}
/** The foot of a cliff reaches a little over the low tile. From some pixels up it still belongs to the high one. */
function ownerOfSlope(t: Town, x: number, y: number) {
  const tile = tileAt(t, Math.floor(x), Math.floor(y));
  // A bridge has no slope that belongs to the tile above it.
  if (deckAt(t, x, y) !== undefined) return tile;
  const up = surfaceAt(t, x, y);
  const { height } = t.map;
  if (!found.drop || height[tile] > found.base || up < found.base * LEVEL + 6) return tile;
  const { base } = found;
  for (const far of [0.25, 0.5])
    for (const [dx, dy] of SIDES) {
      const [nx, ny] = [Math.floor(x + dx * far), Math.floor(y + dy * far)];
      if (inside(t, nx, ny) && height[tileAt(t, nx, ny)] > base) return tileAt(t, nx, ny);
    }
  return tile;
}
/** Does nearer ground cover this point of the map? "up" is its height in pixels. */
export function isHidden(v: View, t: Town, x: number, y: number, up: number) {
  const [a, b] = turned(x, y, t.map.size, v.turn);
  const most = highestIn(t) - up;
  for (let down = 5; down < most; down += 5) {
    const far = down / TILE_Y / 2;
    const [px, py] = turnedBack(v, a + far, b + far, t.map.size);
    if (!inside(t, Math.floor(px), Math.floor(py))) return false;
    if (surfaceAt(t, px, py) > up + down + 2) return true;
  }
  return false;
}
/** The highest ground of the map, in pixels. */
const highest = new WeakMap<object, number>();
function highestIn(t: Town) {
  let most = highest.get(t.map);
  if (most === undefined) {
    const { height, terrain } = t.map;
    const tops = terrain.includes(TERRAIN.mountain) ? mountainsOf(t.map).tops : undefined;
    most = 1;
    for (let tile = 0; tile < height.length; tile++)
      most = Math.max(most, height[tile] * LEVEL + (tops?.[tile] ?? 0));
    highest.set(t.map, most);
  }
  return Math.max(most, highestDeck(t));
}

/** A part of the picture. */
export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
/** The part of the picture that is on the screen now. */
export function screenRect(v: View): Rect {
  if (v.frame) return v.frame;
  const { x, y, scale } = v.world;
  const { width, height } = v.app.screen;
  return {
    left: -x / scale.x,
    right: (width - x) / scale.x,
    top: -y / scale.y,
    bottom: (height - y) / scale.y,
  };
}
export const isOnScreen = (screen: Rect, r: Rect) =>
  r.right > screen.left && r.left < screen.right && r.bottom > screen.top && r.top < screen.bottom;

// ---------- moving the camera ----------
const screenMiddle = (v: View) => ({ x: v.app.screen.width / 2, y: v.app.screen.height / 2 });

/** The middle of the screen stays at least so many pixels inside the edge of the map. */
const STAYS_INSIDE = 200;
/** In a fight at the edge of the map it may stay so many tiles outside: panels cover the lower part of the screen. */
const GOES_OUT = 9;
/** The nearest position of the camera that still shows enough of the map. */
function onMap(v: View, t: Town, [x, y]: Point): Point {
  const middle = screenMiddle(v);
  const scale = v.world.scale.x;
  const px = (middle.x - x) / scale / TILE_X;
  const py = (middle.y - y) / scale / TILE_Y;
  const inset = t.state.freePlay?.war?.fight ? -GOES_OUT : STAYS_INSIDE / scale / TILE_X;
  const keep = (n: number) => Math.min(t.map.size - inset, Math.max(inset, n));
  const [a, b] = [(px + py) / 2, (py - px) / 2];
  if (keep(a) === a && keep(b) === b) return [x, y];
  return [
    Math.round(middle.x - (keep(a) - keep(b)) * TILE_X * scale),
    Math.round(middle.y - (keep(a) + keep(b)) * TILE_Y * scale),
  ];
}
export function keepOnMap(v: View, t: Town) {
  const [x, y] = onMap(v, t, [v.world.x, v.world.y]);
  if (x !== v.world.x || y !== v.world.y) v.world.position.set(x, y);
}

/** Puts this point of the picture in the middle of the screen. */
function lookAt(v: View, [x, y]: Point) {
  const middle = screenMiddle(v);
  const scale = v.world.scale.x;
  v.world.position.set(middle.x - x * scale, middle.y - y * scale);
}
export const centre = (v: View, t: Town, x: number, y: number) =>
  lookAt(v, project(v, t, x, y, groundAt(t, x, y)));

/** The place in the middle of the screen, with the height of its ground. After a turn a hill may stand before it. It
 * stays the middle until the map moves, so four quarter turns lead back to it. */
export interface Middle extends Ground {
  /** Where the camera was then. */
  world: Point;
}
function middleOnMap(v: View, t: Town): Ground {
  const { x, y } = v.world;
  const old = v.middle;
  // Drawing puts the camera on whole pixels.
  if (old && Math.abs(old.world[0] - x) <= 1 && Math.abs(old.world[1] - y) <= 1) return old;
  const middle = screenMiddle(v);
  const p = toPicture(v, middle.x, middle.y);
  const [levelX, levelY] = onLevel0(v, t, p.x, p.y);
  return groundUnder(v, t, p.x, p.y) ?? { x: levelX, y: levelY, up: 0 };
}
/** Turns the map a quarter and keeps the same place in the middle. */
export function rotate(v: View, t: Town, quarter: number) {
  const { x, y, up } = middleOnMap(v, t);
  v.turn = (v.turn + quarter + 4) % 4;
  lookAt(v, project(v, t, x, y, up));
  v.middle = { x, y, up, world: [v.world.x, v.world.y] };
}
/** What the picture would be after that: the same view, turned, and the part that the screen would show. */
export function afterTurn(v: View, t: Town, quarter: number): { view: View; screen: Rect } {
  const { x, y, up } = middleOnMap(v, t);
  const view: View = Object.create(v, { turn: { value: (v.turn + quarter + 4) % 4 } });
  const [px, py] = project(view, t, x, y, up);
  const { width, height } = v.app.screen;
  const [w, h] = [width / v.world.scale.x / 2, height / v.world.scale.y / 2];
  return { view, screen: { left: px - w, right: px + w, top: py - h, bottom: py + h } };
}

/** On a finer screen nobody sees more pixels. */
const FINEST = 2;
export const screenResolution = () => Math.min(FINEST, devicePixelRatio);

interface ZoomStep {
  scale: number;
  /** Pixels of the drawing for one pixel of the page. */
  resolution: number;
}
/** Pixels stay sharp only at whole sizes, so the zoom moves in steps. The smallest step shows the whole town. A
 * screen without fine pixels has no room for that, so there the drawing is as large as for a fine screen, and the
 * browser makes it smaller. Each pixel is then the mean of four, and nothing flickers when the map moves. */
function zoomSteps(): ZoomStep[] {
  const own = screenResolution();
  const steps = own < FINEST ? [{ scale: 1 / FINEST, resolution: FINEST }] : [];
  for (let size = 1; size <= FINEST * own; size++) steps.push({ scale: size / own, resolution: own });
  return steps;
}
function takeStep(v: View, { scale, resolution }: ZoomStep) {
  const { renderer, screen } = v.app;
  if (renderer.resolution !== resolution) renderer.resize(screen.width, screen.height, resolution);
  v.world.scale.set(scale);
}
/** The size at which each town opens. */
export function resetZoom(v: View) {
  v.pull = 1;
  takeStep(v, { scale: 1, resolution: screenResolution() });
}

/** The window went to a finer or a coarser screen: the same size of the town, in the pixels of that screen. */
export function followScreen(v: View) {
  const middle = screenMiddle(v);
  const p = toPicture(v, middle.x, middle.y);
  const near = zoomSteps().sort(
    (a, b) => Math.abs(a.scale - v.world.scale.x) - Math.abs(b.scale - v.world.scale.x),
  );
  takeStep(v, near[0]);
  const { scale } = near[0];
  v.world.position.set(middle.x - p.x * scale, middle.y - p.y * scale);
}

export function zoom(v: View, factor: number, screenX = screenMiddle(v).x, screenY = screenMiddle(v).y) {
  v.pull *= factor;
  if (v.pull < 1.16 && v.pull > 1 / 1.16) return;
  const step = v.pull > 1 ? 1 : -1;
  v.pull = 1;
  const steps = zoomSteps();
  const far = steps.map(({ scale }) => Math.abs(scale - v.world.scale.x));
  const next = steps[far.indexOf(Math.min(...far)) + step];
  if (next) scaleTo(v, next, [screenX, screenY]);
}
/** Another size, and what lies at this place of the screen stays there. */
function scaleTo(v: View, step: ZoomStep, [screenX, screenY]: Point) {
  const p = toPicture(v, screenX, screenY);
  takeStep(v, step);
  v.world.position.set(screenX - p.x * step.scale, screenY - p.y * step.scale);
}
/** Goes back to a size of before. */
export function resize(v: View, scale: number) {
  const step = zoomSteps().find((one) => one.scale === scale);
  const { x, y } = screenMiddle(v);
  if (step && scale !== v.world.scale.x) scaleTo(v, step, [x, y]);
}
/** Goes to these points of the picture, and so far away that all of them are in this part of the screen. It never comes nearer. */
export function showAll(v: View, t: Town, points: Point[], part: Rect, atOnce = false) {
  const sides = [0, 1].map((i) => points.map((p) => p[i])).map((all) => [Math.min(...all), Math.max(...all)]);
  const [[left, right], [top, bottom]] = sides;
  const steps = zoomSteps().filter(({ scale }) => scale <= v.world.scale.x);
  const fits = steps.filter(
    ({ scale }) =>
      (right - left) * scale <= part.right - part.left && (bottom - top) * scale <= part.bottom - part.top,
  );
  const at: Point = [(part.left + part.right) / 2, (part.top + part.bottom) / 2];
  const step = fits.at(-1) ?? steps[0];
  const middle: Point = [(left + right) / 2, (top + bottom) / 2];
  if (!step || (step.scale === v.world.scale.x && !atOnce)) return glideTo(v, t, middle, at);
  // Another size, or a turned map, is another picture anyway, so it is there at once.
  takeStep(v, step);
  v.glide = undefined;
  v.world.position.set(...onMap(v, t, [at[0] - middle[0] * step.scale, at[1] - middle[1] * step.scale]));
}

// ---------- a slow way to a place ----------
/** A camera on its way. It stops as soon as the player moves the map himself. */
export interface Glide {
  from: Point;
  to: Point;
  start: number;
  /** Milliseconds. */
  time: number;
  /** Where the glide left the camera. */
  last: Point;
}
/** Distance in screen pixels. The slope is zero where the short and long journeys meet the curve. */
export function glideTime(distance: number) {
  const { near, far, short, long } = MOTION.glide;
  const p = Math.max(0, Math.min(1, (distance - near) / (far - near)));
  return Math.round(short + (long - short) * p * p * (3 - 2 * p));
}
/** Moves the camera slowly, until this point of the picture is at this place on the screen, or in its middle. */
export function glideTo(v: View, t: Town, [px, py]: Point, at?: Point) {
  const { x, y, scale } = v.world;
  const middle = screenMiddle(v);
  const [atX, atY] = at ?? [middle.x, middle.y];
  const to = onMap(v, t, [atX - px * scale.x, atY - py * scale.y]);
  const time = glideTime(Math.hypot(to[0] - x, to[1] - y));
  if (reducedMotion()) {
    v.glide = undefined;
    v.world.position.set(...to);
  } else v.glide = { from: [x, y], to, start: performance.now(), time, last: [x, y] };
}
export function stepGlide(v: View, now: number) {
  const { glide, world } = v;
  if (!glide) return;
  if (world.x !== glide.last[0] || world.y !== glide.last[1]) {
    v.glide = undefined;
    return;
  }
  const p = reducedMotion() ? 1 : Math.min(1, Math.max(0, now - glide.start) / glide.time);
  const done = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
  const at = (i: 0 | 1) => Math.round(glide.from[i] + (glide.to[i] - glide.from[i]) * done);
  world.position.set(at(0), at(1));
  glide.last = [world.x, world.y];
  if (p === 1) v.glide = undefined;
}

// ---------- walking along with somebody ----------
/** The camera goes with a walker. It stops as soon as anything else moves the map, or when he is at his door. */
export interface Follow {
  walker: number;
  /** Where on the screen he stays. */
  at: Point;
  /** Where this left the camera: another place means that somebody else moved it. */
  last?: string;
  /** The time of the last picture. */
  seen: number;
}
const cameraNow = (v: View) => [v.world.x, v.world.y, v.world.scale.x, v.turn].join();
/** Milliseconds until the camera has caught up with most of the way to him. */
const CATCHES_UP = 260;
/** "place" is where he is now in the picture. Undefined = he is gone. */
export function stepFollow(v: View, t: Town, now: number, place: Point | undefined) {
  const { follow, world } = v;
  if (!follow) return;
  if (!place || v.glide || (follow.last !== undefined && follow.last !== cameraNow(v))) {
    v.follow = undefined;
    return;
  }
  const scale = world.scale.x;
  const goal = onMap(v, t, [follow.at[0] - place[0] * scale, follow.at[1] - place[1] * scale]);
  // The first picture has no time behind it.
  const part = follow.seen ? 1 - Math.exp(-Math.min(200, now - follow.seen) / CATCHES_UP) : 0;
  const pixels = screenResolution();
  const step = (from: number, to: number) => Math.round((from + (to - from) * part) * pixels) / pixels;
  world.position.set(step(world.x, goal[0]), step(world.y, goal[1]));
  follow.last = cameraNow(v);
  follow.seen = now;
}

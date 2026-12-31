// The shade of an aqueduct on the land. Pictures of single tiles cannot throw it: it falls over cliffs, streets and water, and
// a high line throws it many tiles away. So each pixel of the ground beside the line looks to the sun: does the ray meet a
// pier, the wall above the arches or the tower, or does it go through an arch? Arches of light on the grass are half of the beauty.
import { Graphics } from 'pixi.js';
import { inside, tileAt } from '../sim/ground';
import type { Town } from '../sim/town';
import { type AqueductPlan, type Line, type Link, lineOf, lookOf, STAGE } from './aqueductPlan';
import { LEVEL, type Point, project, TILE_X, TILE_Y } from './camera';
import { surfaceAt } from './height';
import type { View } from './view';

/** So far the shade of something one level high falls, in pixels of the picture: see the sun in art/render.py. */
const SHADE: Point = [28, -13.4];
const COLOUR = 0x261e2c;
const ALPHA = 0.36;

// The shape of the parts, in tiles and in pixels, from art/aqueduct.py.
const HALF = 0.22;
const HALF_LOW = 0.28;
const PIER = 0.13;
const ARCH = 0.5 - PIER;
/** Pixels from the foot of a level to the beginning of its arch, and to the top of the channel. */
const SPRING = { top: 14.7, low: 12 };
const TOP = LEVEL + 12;
const PER_TILE = 49;
const TOWER = { half: 0.74, high: LEVEL + 24, roof: 20 };

/** What stands on a tile and can stop the sun. */
interface Wall {
  link: Link;
  /** Pixels above level 0 of the ground. */
  foot: number;
  /** Levels that stand. The highest one carries the channel if the tile is ready. */
  levels: number;
  isReady: boolean;
  /** Pixels above level 0. */
  top: number;
}
/** Is there something at this place of a tile? "along" goes from -0.5 to 0.5 with the line, "high" counts pixels from the ground. */
function isSolid({ link, levels, isReady }: Wall, along: number, across: number, high: number) {
  const { lift, isBend } = link;
  if (high < 0) return false;
  const side = Math.abs(across);
  if (!lift) return isReady && side < 0.21 && high < 12;
  if (high > (isReady ? (lift - 1) * LEVEL + TOP : levels * LEVEL)) return false;
  if (isBend) return side < 0.31 && Math.abs(along) < 0.5;
  const level = Math.floor(high / LEVEL);
  const isLow = lift >= 3 && level <= lift - 3;
  if (side > (isLow ? HALF_LOW : HALF)) return false;
  const gap = ARCH - Math.abs(along);
  if (gap <= 0) return true;
  // Above the spring of an arch the opening becomes narrow, and above its crown there is the wall.
  const spring =
    lift >= 3 && level === lift - 3 ? SPRING.low : level >= lift - 1 && isReady ? SPRING.top : undefined;
  if (spring === undefined) return false;
  const above = high - Math.min(level, lift - 1) * LEVEL - spring;
  return above > 0 && Math.hypot(along * PER_TILE, above) > ARCH * PER_TILE;
}

export interface LineShade {
  key: string;
  box: Graphics | undefined;
  /** What it found for the last states and sides. */
  rows: Map<string, Rows>;
  work: { key: string; steps: ReturnType<typeof findShade> } | undefined;
}
export const newLineShade = (): LineShade => ({ key: '', box: undefined, rows: new Map(), work: undefined });
export function forgetLineShade(shade: LineShade) {
  shade.box?.destroy();
  shade.box = undefined;
  shade.key = '';
  shade.rows.clear();
  shade.work = undefined;
}

/** From a point on the ground towards the sun: tiles of the map for each pixel that the ray climbs. */
function toSun(turn: number): Point {
  const [px, py] = [-SHADE[0] / LEVEL, -SHADE[1] / LEVEL];
  const [a, b] = [(px / TILE_X + py / TILE_Y) / 2, (py / TILE_Y - px / TILE_X) / 2];
  const back: Point[] = [
    [a, b],
    [b, -a],
    [-a, -b],
    [-b, a],
  ];
  return back[turn];
}
/** From an offset in the picture on level ground back to the map. */
function toMap(turn: number, dx: number, dy: number): Point {
  const [a, b] = [(dx / TILE_X + dy / TILE_Y) / 2, (dy / TILE_Y - dx / TILE_X) / 2];
  if (turn === 0) return [a, b];
  if (turn === 1) return [b, -a];
  return turn === 2 ? [-a, -b] : [-b, a];
}
/** Pixels that the ray climbs from one question to the next, inside something. */
const STEP = 4;
const CORNERS: Point[] = [
  [0.02, 0.02],
  [0.98, 0.02],
  [0.02, 0.98],
  [0.98, 0.98],
  [0.5, 0.5],
];

type Rows = [x: number, y: number, width: number][];
/** The spots of the ground that lie in the shade, as rows of whole pixels. */
export function shadeRows(v: Pick<View, 'turn'>, t: Town, plan: AqueductPlan): Rows {
  const work = findShade(v, t, plan);
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}
/** The same, tile by tile, so that a long line never holds up a picture. */
function* findShade({ turn }: Pick<View, 'turn'>, t: Town, plan: AqueductPlan): Generator<undefined, Rows> {
  const view = { turn } as View;
  const line = lineOf(t, plan);
  const walls: Wall[] = [];
  for (const link of line.links.slice(1)) {
    const look = lookOf(plan, line, link);
    const levels = look.is === 'ready' ? link.lift : look.is === 'rising' ? look.levels : 0;
    const isReady = look.is === 'ready';
    if (levels || isReady)
      walls.push({ link, foot: (line.level - link.lift) * LEVEL, levels, isReady, top: 0 });
  }
  for (const wall of walls)
    wall.top = wall.isReady
      ? line.level * LEVEL + (wall.link.lift ? TOP - LEVEL : 12)
      : wall.foot + wall.levels * LEVEL;
  const [sx, sy] = toSun(turn);
  const longest = Math.max(Math.abs(sx), Math.abs(sy));

  /** What may lie between a tile of the ground and the sun. The tower has no arches. */
  interface Stop {
    x: number;
    y: number;
    half: number;
    top: number;
    foot: number;
    wall?: Wall;
  }
  const stops: Stop[] = walls.map((wall) => ({
    x: wall.link.x + 0.5,
    y: wall.link.y + 0.5,
    half: 0.5,
    top: wall.top,
    foot: wall.foot,
    wall,
  }));
  if (plan.done >= STAGE.tower) {
    const foot = t.map.height[tileAt(t, plan.x, plan.y)] * LEVEL;
    const eaves = line.level * LEVEL + TOWER.high;
    const [x, y] = [plan.x + 1, plan.y + 1];
    stops.push({ x, y, half: TOWER.half, top: eaves, foot });
    // The roof in three steps, each smaller than the one below it.
    for (const k of [1, 2, 3])
      stops.push({
        x,
        y,
        half: TOWER.half * (1 - k / 4) + 0.1,
        top: eaves + (TOWER.roof * k) / 3,
        foot: eaves,
      });
  }
  // Each of them throws its shade away from the sun, on so many tiles.
  const near = new Map<number, Stop[]>();
  const { size } = t.map;
  for (const stop of stops) {
    const reach = stop.top * longest + 0.5;
    const seen = new Set<number>();
    for (let far = -0.5; far <= reach; far += 0.25)
      for (const [ox, oy] of [
        [0, 0],
        [-stop.half, -stop.half],
        [stop.half, -stop.half],
        [-stop.half, stop.half],
        [stop.half, stop.half],
      ]) {
        const [x, y] = [stop.x - (sx / longest) * far + ox * 0.98, stop.y - (sy / longest) * far + oy * 0.98];
        const [tx, ty] = [Math.floor(x), Math.floor(y)];
        if (inside(t, tx, ty)) seen.add(ty * size + tx);
      }
    for (const tile of seen) {
      const own = near.get(tile);
      if (own) own.push(stop);
      else near.set(tile, [stop]);
    }
  }

  /** Does the ray from this point meet something? */
  const isShaded = (x: number, y: number, up: number, own: Stop[]) => {
    for (const stop of own) {
      if (stop.top <= up) continue;
      // The part of the ray that lies over the square of this one.
      let [from, to] = [Math.max(1, stop.foot - up), stop.top - up];
      for (const [at, middle, way] of [
        [x, stop.x, sx],
        [y, stop.y, sy],
      ]) {
        if (Math.abs(way) < 1e-6) {
          if (Math.abs(at - middle) > stop.half) to = -1;
          continue;
        }
        const [a, b] = [(middle - stop.half - at) / way, (middle + stop.half - at) / way];
        from = Math.max(from, Math.min(a, b));
        to = Math.min(to, Math.max(a, b));
      }
      if (from >= to) continue;
      const { wall } = stop;
      if (!wall) return true;
      const [wx, wy] = wall.link.way;
      for (let climb = from + 0.5; climb < to; climb += STEP) {
        const [dx, dy] = [x + sx * climb - stop.x, y + sy * climb - stop.y];
        if (isSolid(wall, dx * wx + dy * wy, dx * -wy + dy * wx, up + climb - stop.foot)) return true;
      }
    }
    return false;
  };

  const spots = new Map<number, number[]>();
  const mark = (x: number, y: number) => {
    const row = spots.get(y);
    if (row) row.push(x);
    else spots.set(y, [x]);
  };
  for (const [tile, own] of near) {
    yield;
    const [x, y] = [tile % size, Math.floor(tile / size)];
    const [middle, ...others] = CORNERS.map(([a, b]) => surfaceAt(t, x + a, y + b)).reverse();
    if (others.every((up) => Math.abs(up - middle) < 0.5)) {
      // Straight from the pixels of the picture back to the map.
      const [px, py] = project(view, t, x + 0.5, y + 0.5, middle);
      for (let row = Math.ceil(py - TILE_Y); row < py + TILE_Y; row++) {
        const half = TILE_X * (1 - Math.abs(row + 0.5 - py) / TILE_Y);
        for (let column = Math.ceil(px - half - 0.5); column + 0.5 < px + half; column++) {
          const [dx, dy] = toMap(turn, column + 0.5 - px, row + 0.5 - py);
          if (isShaded(x + 0.5 + dx, y + 0.5 + dy, middle, own)) mark(column, row);
        }
      }
      continue;
    }
    // On a slope in small steps, so that no pixel is left out.
    const parts = 48;
    for (let i = 0; i < parts; i++)
      for (let j = 0; j < parts; j++) {
        const [ax, ay] = [x + (i + 0.5) / parts, y + (j + 0.5) / parts];
        const up = surfaceAt(t, ax, ay);
        if (!isShaded(ax, ay, up, own)) continue;
        const [px, py] = project(view, t, ax, ay, up);
        mark(Math.floor(px), Math.floor(py));
      }
  }
  const rows: Rows = [];
  for (const [y, columns] of spots) {
    columns.sort((a, b) => a - b);
    let start = columns[0];
    let last = start;
    for (const x of columns) {
      // One pixel of light between two of shade is only a step of the sums.
      if (x - last > 2) {
        rows.push([start, y, last - start + 1]);
        start = x;
      }
      last = x;
    }
    rows.push([start, y, last - start + 1]);
  }
  return rows;
}

export function drawLineShade(
  v: View,
  t: Town,
  plan: AqueductPlan,
  line: Line,
  shade: LineShade,
  isSeen: boolean,
) {
  if (shade.box) shade.box.visible = isSeen;
  if (!isSeen) return;
  const looks = line.links.map((link) => {
    const look = lookOf(plan, line, link);
    return look.is === 'rising' ? look.levels : look.is[0];
  });
  const key = [v.turn, t.map.key, plan.x, plan.y, plan.done >= STAGE.tower, looks.join('')].join('|');
  if (shade.key === key) return;
  const rows = shade.rows.get(key) ?? goOn(v, t, plan, shade, key);
  if (!rows) {
    // On another side of the map the old shade would be wrong. A work that goes on may keep it for a moment.
    if (shade.box && shade.key.split('|')[0] !== String(v.turn)) shade.box.visible = false;
    return;
  }
  shade.box?.destroy();
  shade.key = key;
  const box = new Graphics();
  for (const [x, y, width] of rows) box.rect(x, y, width, 1);
  shade.box = v.layers.shades.addChild(box.fill({ color: COLOUR, alpha: ALPHA }));
}
/** Milliseconds of one picture for this. */
const TIME = 4;
function goOn(v: View, t: Town, plan: AqueductPlan, shade: LineShade, key: string): Rows | undefined {
  if (shade.work?.key !== key) shade.work = { key, steps: findShade(v, t, plan) };
  const end = v.isPhoto ? Number.POSITIVE_INFINITY : performance.now() + TIME;
  while (performance.now() < end) {
    const { done, value } = shade.work.steps.next();
    if (!done) continue;
    shade.work = undefined;
    // The four sides of the map stay ready.
    if (shade.rows.size >= 4) shade.rows.clear();
    shade.rows.set(key, value);
    return value;
  }
  return undefined;
}

// The wall of the town. Each tile has its own picture, which follows from what stands beside it: straight, corner, end, three that meet,
// and a stair where the ground rises. The breast wall is a layer of its own, so that men stand behind it. Gates and towers are one
// picture each. See "Walls" in art/war_things.py for the sides.
import { Graphics, type Sprite } from 'pixi.js';
import { tileHash } from '../../data/hash';
import { COLOURS, FADED } from '../../data/look';
import { FINE } from '../../data/war/rules';
import { AT_WALL, isLine } from '../../data/war/walls';
import { inside, tileAt, xyOf } from '../../sim/ground';
import type { Town } from '../../sim/town';
import type { Wall } from '../../sim/types';
import { fightOf } from '../../sim/war/battle';
import { AHEAD, isThere, type Look, opposite, targetOf } from '../../sim/war/fight';
import { isShut, wallAt, wallsOf } from '../../sim/war/wallLine';
import { isInside, workOf } from '../../sim/war/walls';
import { hasArt, sprite } from '../art';
import { covers } from '../buildings';
import { depthOf, headingTo, LEVEL, type Point, project, toPicture } from '../camera';
import { alphaStep } from '../fade';
import { surfaceAt } from '../height';
import { landOf } from '../lands';
import { drynessAt } from '../moods';
import { isFlat } from '../plans';
import { grassTint, placeInYear } from '../season';
import type { View } from '../view';
import points from '../warPoints.json';
import { ramStrikes } from './engines';

/** Pixels from the ground to the walk, to the top of the breast wall, and to the floor of a tower. */
export const WALK = 60;
/** The bank under the stakes of a fence. */
const BANK = 14;
const TOPS = { fence: 40, wall: 74, gate: 110, tower: 150 };
export const TOWER_FLOOR = 94;
/** Pixels for one unit of height in the models, as in effects.ts. */
const HEIGHT_UNIT = 49;
/** Inside one tile, from back to front: the wall, who stands on it, the breast wall. */
const ORDER = { wall: 0, men: 0.02, crest: 0.4 };

interface Drawn {
  key: string;
  things: Sprite[];
  shades: Sprite[];
  alpha: number;
}
export interface WallPicture {
  parts: Map<number, Drawn>;
  arrows: Graphics;
}
export const newWallPicture = (): WallPicture => ({ parts: new Map(), arrows: new Graphics() });

const sideOf = (v: View, look: Look) => headingTo(v, ...AHEAD[look]);
/** The way of +x in the drawing of a piece whose outside looks this way. */
const rightOf = (look: Look) => ((look + 3) % 4) as Look;
const LOOKS: Look[] = [0, 1, 2, 3];
const step = (t: Town, tile: number, look: Look) => {
  const [x, y] = xyOf(t, tile);
  const [dx, dy] = AHEAD[look];
  return inside(t, x + dx, y + dy) ? tileAt(t, x + dx, y + dy) : -1;
};
/** In a fight: how much of this tile still holds, 0 to 1. The town itself hears of it when the fight is over. */
function holdsNow(t: Town, tile: number): number {
  const w = wallAt(t, tile);
  if (!w || w.broken?.includes(tile)) return 0;
  const f = fightOf(t);
  if (!f?.walls) return 1;
  const [x, y] = xyOf(t, tile);
  const inField = (y - f.y) * f.wide + x - f.x;
  if (x < f.x || y < f.y || x >= f.x + f.wide || y >= f.y + f.deep) return 1;
  const piece = f.walls.find((one) => one.tile === inField);
  return piece ? Math.max(0, piece.left) / (w.low ? AT_WALL.lowGate : AT_WALL.holds[w.kind]) : 1;
}
/** A piece is out here, and only this tile of it. */
const isHole = (t: Town, tile: number) => tile >= 0 && wallAt(t, tile)?.kind === 'wall' && !holdsNow(t, tile);
/** Does the wall go on there? A gate only at its two ends, and a height of two levels is an end. A hole has the broken edges of both
 * sides in its own picture, so the piece beside it is whole. */
function goesOn(t: Town, w: Wall, tile: number, look: Look): boolean {
  const to = step(t, tile, look);
  const other = to < 0 ? undefined : wallAt(t, to);
  if (!other) return false;
  if (Math.abs(t.map.height[to] - t.map.height[tile]) > 1) return false;
  if (other.kind !== 'gate') return true;
  const along = Math.abs(other.tiles[1] - other.tiles[0]) === 1 ? 1 : 0;
  return w === other || look % 2 === along;
}
/** Which side of this tile is outside. In a ring that is still open: the side away from the middle of the town. */
function outsideOf(t: Town, tile: number, ways: Look[]): Look {
  const free = LOOKS.filter((look) => !ways.includes(look));
  const looks = free.length ? free : LOOKS;
  const isOut = (look: Look) => {
    const to = step(t, tile, look);
    return to >= 0 && !wallAt(t, to) && !isInside(t, to);
  };
  const isIn = (look: Look) => {
    const to = step(t, tile, look);
    return to >= 0 && !wallAt(t, to) && isInside(t, to);
  };
  const sure = looks.find((look) => isOut(look) && isIn(opposite(look)));
  if (sure !== undefined) return sure;
  const homes = t.listOf('homes for the wall', ['plot']);
  const [x, y] = xyOf(t, tile);
  const middle = (pick: 'x' | 'y') =>
    homes.length ? homes.reduce((sum, b) => sum + b[pick], 0) / homes.length : t.map.size / 2;
  const [dx, dy] = [x - middle('x'), y - middle('y')];
  const away = (look: Look) => AHEAD[look][0] * dx + AHEAD[look][1] * dy;
  return [...looks].sort((a, b) => away(b) - away(a))[0];
}

interface Piece {
  name: string;
  x: number;
  y: number;
  up: number;
  depth: number;
  tint?: number;
}
/** The grass of this month, and dry where the land is dry. */
const turfAt = (t: Town, x: number, y: number) =>
  grassTint(turfStep(t) / TURF_STEPS, drynessAt(t, x, y), landOf(t.map)?.colours);
const TURF_STEPS = 48;
export const turfStep = (t: Town) => Math.floor(placeInYear(t) * TURF_STEPS);
/** The ram is at its blow on this tile. */
const isStruck = (v: View, t: Town, tile: number) => {
  const f = fightOf(t);
  const [x, y] = xyOf(t, tile);
  return !!f && ramStrikes(v, f, (y - f.y) * f.wide + x - f.x);
};
/** All pictures of one part, from back to front. */
function piecesOf(v: View, t: Town, w: Wall): Piece[] {
  const { size, height } = t.map;
  const isSite = w.ticksLeft > 0 && !w.broken;
  /** The foot comes first, and in the second half of the work the rest between its poles. */
  const stage = isSite && w.ticksLeft < workOf(w) / 2 ? 2 : 1;
  const pieces: Piece[] = [];
  if (!isLine(w.kind)) {
    const [first] = w.tiles;
    const [x0, y0] = xyOf(t, first);
    const alongX = w.tiles[1] - first === 1;
    const [x, y] =
      w.kind === 'tower' ? [x0 + 1, y0 + 1] : alongX ? [x0 + 1.5, y0 + 0.5] : [x0 + 0.5, y0 + 1.5];
    const up = height[first] * LEVEL;
    const depth = depthOf(v, t, x, y);
    const look = w.kind === 'tower' ? 0 : outsideOf(t, w.tiles[1], alongX ? [1, 3] : [0, 2]);
    const side = sideOf(v, look);
    const add = (name: string, order = 0, tint?: number) =>
      pieces.push({ name, x, y, up, depth: depth + order, tint });
    const addFence = (name: string, n: number, at: number) => {
      add(`${name}_${n}_0_${at}`);
      // The turf is grey in the sheet, and has the colour of the season here.
      add(`${name}sod_${n}_0_${at}`, 0.001, turfAt(t, x, y));
    };
    if (isSite && w.low) addFence('fencegatesite', stage, side % 2);
    else if (isSite) add(`${w.kind}site_${stage}_0_${side % 2}`);
    else if (w.kind === 'gate') {
      if (w.low) addFence('fencegate', 1, side);
      else add(`towngate_1_0_${side}`);
      const holds = holdsNow(t, w.tiles[1]);
      // Split as soon as half of it is gone, and it gives while the ram strikes.
      const wing = !holds ? 4 : !isShut(t) ? 1 : isStruck(v, t, w.tiles[1]) ? 6 : holds < 0.6 ? 5 : 3;
      add(`${w.low ? 'fencewing' : 'gatewing'}_${wing}_0_${side}`, 0.01);
    } else {
      add(`towntower_${w.broken ? 2 : 1}_0_${side}`);
      if (isShut(t) && !w.broken) add(`towerguard_1_0_${side}`, 0.01);
    }
    return pieces;
  }
  for (const tile of w.tiles) {
    const [x, y] = [(tile % size) + 0.5, Math.floor(tile / size) + 0.5];
    const up = height[tile] * LEVEL;
    const depth = depthOf(v, t, x, y);
    const add = (name: string, order: number, tint?: number) =>
      pieces.push({ name, x, y, up, depth: depth + order, tint });
    const addFence = (name: string, n: number, at: number) => {
      add(`${name}_${n}_0_${at}`, ORDER.wall);
      add(`${name}sod_${n}_0_${at}`, ORDER.wall + 0.001, turfAt(t, x, y));
    };
    const ways = LOOKS.filter((look) => goesOn(t, w, tile, look));
    const isAlongX = ways.some((look) => look % 2 === 1) || (!ways.length && w.tiles[1] - w.tiles[0] === 1);
    const straight: Look[] = isAlongX ? [1, 3] : [0, 2];
    const isStraight = ways.length < 3 && ways.every((look) => straight.includes(look));
    const out = outsideOf(t, tile, isStraight ? straight : ways);
    const side = sideOf(v, out);
    if (isSite && w.kind === 'fence') {
      addFence('palisadesite', stage, side % 2);
      continue;
    }
    if (isSite) {
      add(`wallsite_${stage}_0_${side % 2}`, ORDER.wall);
      continue;
    }
    const holds = holdsNow(t, tile);
    if (w.kind === 'fence') {
      // A corner is drawn for a ring with its outside on the long side. Anywhere else the straight pieces meet.
      const isCorner = ways.length === 2 && !isStraight;
      const look =
        isCorner &&
        LOOKS.find((one) => ways.includes(opposite(rightOf(one))) && ways.includes(opposite(one)));
      const isBent = isCorner && look !== false && look !== undefined && !isInside(t, step(t, tile, look));
      const end = ways.length === 1 ? LOOKS.find((one) => rightOf(one) === opposite(ways[0])) : undefined;
      if (holds && isBent) addFence('palisade', 2, sideOf(v, look));
      else if (holds >= 0.5 && end !== undefined) addFence('palisade', 5, sideOf(v, end));
      else addFence('palisade', holds < 0.5 ? 3 : tileHash(tile, 71) % 9 === 0 ? 4 : 1, side);
      continue;
    }
    if (!holds) {
      // Later the poles of those who close it.
      if (w.ticksLeft && w.ticksLeft < workOf(w) / 2) add(`wallsite_2_0_${side % 2}`, ORDER.wall);
      else {
        const right = isHole(t, step(t, tile, rightOf(out)));
        const left = isHole(t, step(t, tile, opposite(rightOf(out))));
        // One as one looks at the outside: a hole of one tile, the left end of a wide one, its right end, and what lies between.
        const part = left && right ? 4 : left ? 3 : right ? 2 : 1;
        add(`wallhole_${part}_${tileHash(tile, 67) % 2}_${side}`, ORDER.wall);
      }
      continue;
    }
    const uphill = ways.find((look) => height[step(t, tile, look)] > height[tile]);
    if (uphill !== undefined) {
      const isRight = uphill === rightOf(out);
      add(`wallstep_1_${isRight ? 0 : 1}_${side}`, ORDER.wall);
      continue;
    }
    if (ways.length > 2) {
      // The third one goes to the inside of the drawing, so its outside is the side without a wall.
      const third = LOOKS.find((look) => !ways.includes(look)) ?? out;
      add(`wallend_2_0_${sideOf(v, third)}`, ORDER.wall);
      continue;
    }
    if (ways.length === 2 && !isStraight) {
      const [a, b] = ways;
      const nook = step(t, step(t, tile, a), b);
      const isConvex = nook < 0 || isInside(t, nook) || outsideOf(t, tile, ways) !== a;
      const isOwn = (look: Look, inner: Look) =>
        ways.includes(opposite(rightOf(look))) && ways.includes(inner);
      const isOut = nook >= 0 && !isInside(t, nook) && isRingClosed(t);
      const look = isOut
        ? LOOKS.find((one) => isOwn(one, one))
        : LOOKS.find((one) => isConvex && isOwn(one, opposite(one)));
      add(`wallcorner_${isOut ? 2 : 1}_0_${sideOf(v, look ?? out)}`, ORDER.wall);
      continue;
    }
    if (ways.length === 1) {
      // It ends to the right of its drawing.
      const look = LOOKS.find((one) => rightOf(one) === opposite(ways[0]))!;
      add(`wallend_1_0_${sideOf(v, look)}`, ORDER.wall);
      continue;
    }
    add(`wall_1_0_${side}`, ORDER.wall);
    // From two sides the breast wall lies before the men, and from the other two behind them.
    const isHurt = holds < 0.5;
    add(`wall_${isHurt ? 3 : 2}_0_${side}`, side === 0 || side === 3 ? ORDER.crest : 0.01);
    if (isHurt) add(`wallmark_1_0_${side}`, 0.012);
    else if (tileHash(tile, 61) % 4 === 0) add(`wallmark_3_0_${side}`, 0.012);
  }
  return pieces;
}
const isRingClosed = (t: Town) =>
  t.state.blds.some((b) => b.kind === 'plot' && isInside(t, tileAt(t, b.x, b.y)));

function forget(one: Drawn) {
  for (const s of [...one.things, ...one.shades]) s.destroy();
}
export function forgetWalls(v: View) {
  for (const one of v.walls.parts.values()) forget(one);
  v.walls.parts.clear();
}
export function drawWalls(v: View, t: Town, now: number) {
  const all = wallsOf(t);
  const { parts } = v.walls;
  if (!all.length && !parts.size) return;
  const ids = new Set(all.map(({ id }) => id));
  for (const [id, one] of parts)
    if (!ids.has(id)) {
      forget(one);
      parts.delete(id);
    }
  const change = alphaStep(v, now);
  for (const w of all) {
    const half = w.ticksLeft > 0 && w.ticksLeft < workOf(w) / 2;
    const hurt = fightOf(t)?.walls ? w.tiles.map((tile) => Math.ceil(2 * holdsNow(t, tile))).join('') : '';
    const isTurf = w.low || w.kind === 'fence';
    const struck = w.kind === 'gate' && isStruck(v, t, w.tiles[1]);
    const key = [t.revision, v.turn, t.map.key, half, isShut(t), hurt, isTurf && turfStep(t), struck].join();
    let one = parts.get(w.id);
    if (one?.key !== key) {
      const alpha = one?.alpha ?? 1;
      if (one) forget(one);
      one = { key, things: [], shades: [], alpha };
      for (const { name, x, y, up, depth, tint } of piecesOf(v, t, w)) {
        if (!hasArt(name)) continue;
        const [px, py] = project(v, t, x, y, up);
        const s = sprite(name, px, py);
        s.zIndex = depth;
        if (tint !== undefined) s.tint = tint;
        v.layers.things.addChild(s);
        one.things.push(s);
        if (!hasArt(`${name}_s`)) continue;
        const shade = sprite(`${name}_s`, px, py);
        v.layers.shades.addChild(shade);
        one.shades.push(shade);
      }
      parts.set(w.id, one);
    }
    const wanted = isFlat(v) || hidesHand(v, t, w) ? FADED : 1;
    one.alpha += (wanted - one.alpha) * (Math.abs(wanted - one.alpha) < 0.02 ? 1 : change);
    for (const s of one.things) s.alpha = one.alpha;
    for (const s of one.shades) s.alpha = one.alpha;
  }
}
const footOf = (v: View, t: Town, tile: number): Point => {
  const [x, y] = xyOf(t, tile);
  return project(v, t, x + 0.5, y + 0.5);
};
/** It stands before the tile that the tool in the hand is about. */
function hidesHand(v: View, t: Town, w: Wall): boolean {
  const { ghost, streets, remove, under } = v.hints;
  const tile = ghost ? tileAt(t, ghost.x, ghost.y) : (streets?.at(-1) ?? remove ?? under ?? -1);
  if (tile < 0 || w.tiles.includes(tile)) return false;
  const [px, py] = footOf(v, t, tile);
  const [x, y] = xyOf(t, tile);
  const depth = depthOf(v, t, x + 0.5, y + 0.5);
  return w.tiles.some((one) => {
    const [a, b] = xyOf(t, one);
    return depthOf(v, t, a + 0.5, b + 0.5) > depth && covers(footOf(v, t, one), 1, TOPS[w.kind], px, py);
  });
}
/** The part of the wall under this point of the screen, the front one first. */
export function wallUnder(v: View, t: Town, screenX: number, screenY: number): Wall | undefined {
  const p = toPicture(v, screenX, screenY);
  let best: { w: Wall; depth: number } | undefined;
  for (const w of wallsOf(t))
    for (const tile of w.tiles) {
      const [x, y] = xyOf(t, tile);
      const depth = depthOf(v, t, x + 0.5, y + 0.5);
      const high = w.ticksLeft && !w.broken ? 20 : TOPS[w.kind];
      if ((!best || depth > best.depth) && covers(footOf(v, t, tile), 1, high, p.x, p.y)) best = { w, depth };
    }
  return best?.w;
}

/** Pixels that somebody of ours stands higher here, and how far to the front he is drawn. */
export function onWalk(t: Town, x: number, y: number): number {
  const [a, b] = [Math.floor(x), Math.floor(y)];
  if (!inside(t, a, b)) return 0;
  const tile = tileAt(t, a, b);
  const w = wallAt(t, tile);
  if (!w || !isLine(w.kind) || w.ticksLeft || !holdsNow(t, tile)) return 0;
  return w.kind === 'fence' ? BANK : WALK;
}
/** Pixels that a heap of broken bricks is high here. Who goes through a hole climbs over it. */
export function heapAt(t: Town, x: number, y: number): number {
  const near = (dx: number, dy: number) => {
    const [a, b] = [Math.floor(x + dx), Math.floor(y + dy)];
    return inside(t, a, b) && isHole(t, tileAt(t, a, b)) ? tileAt(t, a, b) : -1;
  };
  // The heap reaches into the next tile on both sides.
  for (const [dx, dy] of [[0, 0], ...LOOKS.map((look) => AHEAD[look])]) {
    const tile = near(dx, dy);
    if (tile < 0) continue;
    const w = wallAt(t, tile)!;
    const isAlongX =
      w.tiles.length < 2
        ? goesOn(t, w, tile, 1) || goesOn(t, w, tile, 3)
        : Math.abs(w.tiles[1] - w.tiles[0]) === 1;
    const [a, b] = xyOf(t, tile);
    const off = isAlongX ? y - b - 0.5 : x - a - 0.5;
    if ((isAlongX ? dx : dy) !== 0) continue;
    const { climb } = points.wallhole;
    const at = (off - climb[0][0]) * 10;
    const i = Math.floor(at);
    if (i < 0 || i >= climb.length - 1) continue;
    return HEIGHT_UNIT * (climb[i][1] + (climb[i + 1][1] - climb[i][1]) * (at - i));
  }
  return 0;
}

/** Arrows from the towers: two in each second, and each flies half of it. */
export function drawArrows(v: View, t: Town, part: number) {
  const pen = v.walls.arrows;
  pen.clear();
  const f = fightOf(t);
  if (!f?.towers || f.winner !== undefined || isFlat(v)) return;
  for (const tower of f.towers) {
    const at = targetOf(f, f.bands, tower);
    const b = f.bands[at];
    if (!b || !isThere(b)) continue;
    const [x0, y0] = project(
      v,
      t,
      tower.x / FINE,
      tower.y / FINE,
      surfaceAt(t, tower.x / FINE, tower.y / FINE) + TOWER_FLOOR,
    );
    for (const shift of [0, 0.5]) {
      const way = (part + shift) % 1;
      const n = tileHash(f.beat * 2 + (shift ? 1 : 0), at) % 7;
      const [gx, gy] = [b.x / FINE + (n - 3) * 0.3, b.y / FINE + ((n * 3) % 5) * 0.2 - 0.4];
      const [x1, y1] = project(v, t, gx, gy, surfaceAt(t, gx, gy) + 14);
      const point = (q: number): Point => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q - 46 * 4 * q * (1 - q)];
      const [from, to] = [point(Math.max(0, way - 0.05)), point(way)];
      pen
        .moveTo(...from)
        .lineTo(...to)
        .stroke({ width: 1.6, color: COLOURS.ink });
    }
  }
}

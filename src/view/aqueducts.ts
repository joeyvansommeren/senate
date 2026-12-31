// The aqueduct. art/aqueduct.py draws parts of one tile; here they become a line through the land. Each tile has its own piers
// at both ends, so it needs nothing from its neighbours. Tiles with arches come in two halves, and whoever goes below them
// comes between: see underLine.ts. One tile is about 0.8 wide in the row from back to front, so a long line needs no bands.
import { Container, type Sprite } from 'pixi.js';
import { tileHash } from '../data/hash';
import { FADED } from '../data/look';
import { DEEP, TERRAIN } from '../data/terrain';
import { freeSprings } from '../sim/aqueduct';
import { inside, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import {
  type AqueductPlan,
  aqueductsOf,
  footOfTop,
  isBroken,
  isWet,
  type Line,
  type Link,
  type Look,
  lineOf,
  lookOf,
  RIM,
  STAGE,
  TOWER_SIZE,
} from './aqueductPlan';
import { drawLineShade, forgetLineShade, type LineShade, newLineShade } from './aqueductShade';
import { isSolidAt, pictureOfAll, show, sprite } from './art';
import { hides } from './bands';
import {
  depthOf,
  headingTo,
  isOnScreen,
  LEVEL,
  type Point,
  project,
  type Rect,
  SIDES,
  screenRect,
  TILE_X,
  TILE_Y,
  toPicture,
} from './camera';
import { coverAt } from './covered';
import { alphaStep } from './fade';
import { reducedMotion } from './motion';
import { isFlat } from './plans';
import type { View } from './view';

// ---------- which pictures ----------
export interface Part {
  name: string;
  /** Pixels above level 0. */
  up: number;
  /** Before who goes below, or behind him. */
  isNear: boolean;
  /** Pictures of the same thing in motion: the first part of their names. */
  frames?: 'water' | 'back' | 'leak';
}
/** Half the depth of the lower row, in tiles, and a little. */
export const HALF_WALL = 0.26;
/** One of so many tiles has a leak, or other bricks. */
const LEAKS = 11;
const PATCHED = 4;

/** From three levels on there are two rows: the lower arch stands two levels below the channel. */
function levelName(lift: number, level: number) {
  if (lift < 3) return 'aqpier_1';
  return level === lift - 3 ? 'aqlow_1' : level < lift - 3 ? 'aqpier_2' : 'aqpier_1';
}
/** The same part of dressed stone. The channel on top is the same for both, so an old line and a new one join. */
const inStone = (name: string) =>
  name.replace(/^aqtop_[12]/, 'saqtop_1').replace(/^aq(low|pier|foot|bend)_/, 'saq$1_');
export function partsOf(v: Pick<View, 'turn'>, t: Town, plan: AqueductPlan, line: Line, link: Link): Part[] {
  const view = v as View;
  const look = lookOf(plan, line, link);
  const { lift, isBend, x, y, tile } = link;
  const side = headingTo(view, ...link.front);
  // The two long sides of a straight part are alike, so there are pictures of two sides only.
  const half = side % 2;
  const ground = (line.level - lift) * LEVEL;
  const parts: Part[] = [];
  const add = (name: string, up = ground, isNear = true, frames?: Part['frames']) =>
    parts.push({ name: plan.isStone ? inStone(name) : name, up, isNear, frames });
  const both = (name: string, up: number) => {
    add(`${name}_${1 - half}_${half}`, up, false);
    add(`${name}_${half}_${half}`, up);
  };
  const isWater = DEEP.includes(t.map.terrain[tile]);
  if (link === line.links[0]) {
    add(`aqspring_${look.is === 'ready' ? 3 : 2}_0_${side}`);
    return parts;
  }
  if (look.is === 'pegs') {
    if (!isWater && !t.state.roads[tile]) add(isBend ? `aqpeg_2_0_${side}` : `aqpeg_1_0_${side}`);
    return parts;
  }
  if (look.is === 'trench') {
    if (!t.state.roads[tile]) add(isBend ? `aqgroundbend_3_0_${side}` : `aqground_3_0_${half}`);
    return parts;
  }
  if (look.is === 'none') return parts;
  const top = footOfTop(line, link);
  const isReady = look.is === 'ready';
  if (isReady && isBroken(plan, line, link)) {
    both(`aqfoot_${isWater ? 2 : 1}`, ground);
    for (let k = 0; k < lift - 1; k++) both(levelName(lift, k), ground + k * LEVEL);
    both('aqtop_4', top);
    if (!isWater && !t.state.roads[tile]) add('aqrubble_1_0_0');
    return parts;
  }
  const levels = isReady ? lift : look.levels;
  if (isBend) {
    for (let k = 0; k < Math.min(levels, lift - 1); k++)
      add(`aqbend_${lift >= 3 && k === lift - 3 ? 3 : 2}_0_${side}`, ground + k * LEVEL);
    if (isReady) add(lift ? `aqbend_1_0_${side}` : `aqgroundbend_1_0_${side}`, top);
  } else if (lift) {
    both(`aqfoot_${isWater ? 2 : 1}`, ground);
    for (let k = 0; k < Math.min(levels, lift - 1); k++) both(levelName(lift, k), ground + k * LEVEL);
    if (isReady) both(tileHash(x, y) % PATCHED ? 'aqtop_1' : 'aqtop_2', top);
    else if (levels >= lift) both('aqtop_3', top);
  } else add(`aqground_${t.state.roads[tile] ? 2 : 1}_0_${half}`, top);
  if (!isReady) {
    for (let k = 0; k <= Math.min(levels, lift - 1); k++) if (!isBend) both('aqscaf_1', ground + k * LEVEL);
    return parts;
  }
  const isCovered = !lift && !isBend && t.state.roads[tile];
  const channel = lift ? top : top - LEVEL;
  if (look.isTwin && !isCovered) {
    if (isBend) add(`aqtwinbend_1_0_${side}`, channel);
    else both('aqtwin_1', channel);
  }
  const isAfterGap = plan.broken !== undefined && line.links.indexOf(link) > plan.broken;
  if (isWet(plan) && !isCovered && !isAfterGap) {
    const flow = channel + (look.isTwin ? TWIN : 0);
    // The picture of a straight part has only two sides, so on the other two the water runs back through its pictures.
    const isBack = isBend ? link.isReversed : side > 1;
    add(isBend ? `aqwaterbend_1_0_${side}` : `aqwater_1_0_${half}`, flow, true, isBack ? 'back' : 'water');
  }
  const isSeen = side === 0 || side === 3;
  if (lift && !isBend && isWet(plan) && !isAfterGap && isSeen && tileHash(x + 5, y) % LEAKS === 0)
    add(`aqleak_1_0_${side}`, top, true, 'leak');
  return parts;
}
/** The second channel lies so many pixels higher than the first. */
const TWIN = 12;
/** The order from back to front in one half. The picture of the water is cut out by the near wall, so it comes after it. */
const ORDER = [
  /^aq(pier|low|bend_[23])/,
  /^aq(top|bend_1|ground)/,
  /^aqtwin/,
  /^aqwater/,
  /^aqfoot/,
  /^aqscaf/,
];
const FOOT = 4;
function rankOf({ name, isNear }: Part) {
  const rank = ORDER.findIndex((one) => one.test(name));
  // The poles on the far side stand behind the wall.
  if (!isNear && rank >= FOOT) return -1;
  return rank < 0 ? ORDER.length : rank;
}

// ---------- on the screen ----------
interface LinkPicture {
  far: Container;
  near: Container;
  moving: { one: Sprite; name: string; frames: NonNullable<Part['frames']> }[];
  parts: Part[];
  px: number;
  py: number;
  alpha: number;
}
export interface AqueductPicture {
  key: string;
  links: LinkPicture[];
  tower: Container;
  shade: LineShade;
  bounds: Rect;
  /** The moment at which water came into the finished line, on the clock of the life. */
  wetSince: number;
  wasWet: boolean;
  birds: Sprite[];
}
export type AqueductPictures = Map<number, AqueductPicture>;

/** Parts in the order in which they are drawn, for one tile. */
const sorted = (parts: Part[]) => [...parts].sort((a, b) => rankOf(a) - rankOf(b) || a.up - b.up);
function buildLink(v: View, t: Town, plan: AqueductPlan, line: Line, link: Link): LinkPicture {
  const parts = sorted(partsOf(v, t, plan, line, link));
  const [px, py] = project(v, t, link.x + 0.5, link.y + 0.5).map(Math.round);
  const row = depthOf(v, t, link.x + 0.5, link.y + 0.5);
  const [far, near] = [new Container(), new Container()];
  const moving: LinkPicture['moving'] = [];
  for (const { name, up, isNear, frames } of parts) {
    const one = (isNear ? near : far).addChild(sprite(name, px, py - Math.round(up)));
    if (frames) moving.push({ one, name, frames });
  }
  const isOpen = link.lift > 0 && !link.isBend;
  far.zIndex = row - HALF_WALL;
  near.zIndex = isOpen ? row + HALF_WALL : row;
  v.layers.things.addChild(far, near);
  return { far, near, moving, parts, px, py, alpha: 1 };
}

/** The tower from the ground up. Its foot is a building like all others (pictures.ts); this is what stands on it. */
export function towerParts(v: Pick<View, 'turn'>, t: Town, plan: AqueductPlan, line: Line, street: number) {
  const view = v as View;
  const { done, part, x, y } = plan;
  const ground = t.map.height[tileAt(t, x, y)];
  const lift = line.level - ground;
  const parts: { name: string; up: number; at: Point; z: number }[] = [];
  const middle: Point = [x + TOWER_SIZE / 2, y + TOWER_SIZE / 2];
  const add = (name: string, level: number, at = middle, z = 0) =>
    parts.push({ name, up: level * LEVEL, at, z: z + parts.length * 0.0001 });
  const isReady = done >= STAGE.tower;
  const works = done === STAGE.tower - 1 ? part : undefined;
  if (!isReady && works === undefined) return { parts, lift };
  const levels = isReady ? lift + 1 : Math.floor(works! * (lift + 1.6));
  for (let k = 0; k < Math.min(levels, lift); k++) add('aqtower_2_0_0', ground + k);
  if (levels > lift) add('aqtower_1_0_0', line.level);
  if (!isReady) for (let k = 0; k <= Math.min(levels, lift); k++) add('aqtower_3_0_0', ground + k);
  // The last step of the channel stands before the tower if the line comes from the side of the camera.
  const [dx, dy] = line.into;
  const isBefore = depthOf(view, t, x + dx, y + dy) < depthOf(view, t, x, y);
  const link: Point = [line.meets[0] + 0.5, line.meets[1] + 0.5];
  if (levels > lift) {
    const side = headingTo(view, -dy, dx);
    add(`aqlink_${done >= STAGE.twin ? 2 : 1}_0_${side}`, line.level - 1, link, isBefore ? 0.3 : -0.3);
  }
  if (isReady) {
    // The basin looks to the street, but never to the side on which the channel comes in.
    const isTaken = (k: number) => SIDES[k][0] === -dx && SIDES[k][1] === -dy;
    const front = isTaken(street) ? (street + 1) % 4 : street;
    const side = headingTo(view, ...SIDES[front]);
    add(
      `aqbasin_${plan.broken === undefined ? 2 : 1}_0_${side}`,
      ground,
      middle,
      side === 0 || side === 3 ? 0.2 : -0.2,
    );
  }
  return { parts, lift };
}
/** Pixels from the foot of the tower to the top of its roof. */
export function topOfTower(t: Town, id: number) {
  const plan = aqueductsOf(t).find((one) => one.id === id);
  if (!plan || plan.done < STAGE.tower) return 30;
  return (lineOf(t, plan).level - t.map.height[tileAt(t, plan.x, plan.y)]) * LEVEL + 100;
}
/** The side of the tower along which most of the street lies. */
function streetSide(t: Town, { x, y }: AqueductPlan) {
  const counts = SIDES.map(([dx, dy]) => {
    let count = 0;
    for (let k = 0; k < TOWER_SIZE; k++) {
      const [a, b] = [
        dx ? x + (dx > 0 ? TOWER_SIZE : -1) : x + k,
        dy ? y + (dy > 0 ? TOWER_SIZE : -1) : y + k,
      ];
      if (inside(t, a, b) && t.state.roads[tileAt(t, a, b)]) count++;
    }
    return count;
  });
  return counts.indexOf(Math.max(...counts));
}

function buildTower(v: View, t: Town, plan: AqueductPlan, line: Line) {
  const box = new Container({ sortableChildren: true });
  for (const { name, up, at, z } of towerParts(v, t, plan, line, streetSide(t, plan)).parts) {
    const [px, py] = project(v, t, ...at, up).map(Math.round);
    box.addChild(sprite(name, px, py)).zIndex = z;
  }
  box.zIndex = depthOf(v, t, plan.x + 1, plan.y + 1) + 0.01;
  return v.layers.things.addChild(box);
}

function build(v: View, t: Town, plan: AqueductPlan, key: string, old?: AqueductPicture): AqueductPicture {
  const line = lineOf(t, plan);
  const links = line.links.map((link) => buildLink(v, t, plan, line, link));
  addSite(v, t, plan, line, links);
  links.forEach((picture, i) => {
    picture.alpha = old?.links[i]?.alpha ?? 1;
  });
  const top = (line.level + 1) * LEVEL + 60;
  const xs = links.map(({ px }) => px);
  const ys = links.map(({ py }) => py);
  return {
    key,
    links,
    tower: buildTower(v, t, plan, line),
    shade: old?.shade ?? newLineShade(),
    bounds: {
      left: Math.min(...xs) - 200,
      right: Math.max(...xs) + 200,
      top: Math.min(...ys) - top - 60,
      bottom: Math.max(...ys) + 100,
    },
    wetSince: old?.wetSince ?? 0,
    wasWet: old?.wasWet ?? isWet(plan),
    birds: addBirds(v, plan, line, links),
  };
}
/** Where the work is: a crane on the last finished tile, and stones and a cart where the line will go on. */
function addSite(v: View, t: Town, plan: AqueductPlan, line: Line, links: LinkPicture[]) {
  if (plan.part === undefined || (plan.done !== STAGE.bridge - 1 && plan.done !== STAGE.twin - 1)) return;
  const looks = line.links.map((link) => lookOf(plan, line, link));
  const isLast = (look: Look, i: number) =>
    look.is === 'ready' &&
    line.links[i].lift > 0 &&
    !line.links[i].isBend &&
    (plan.done === STAGE.twin - 1 ? look.isTwin : true);
  const crane = looks.map(isLast).lastIndexOf(true);
  const put = (i: number, name: string, up: number) => {
    const { near, px, py } = links[i];
    near.addChild(sprite(name, px, py - Math.round(up)));
  };
  if (crane >= 0) {
    const link = line.links[crane];
    const side = headingTo(v, -link.way[1], link.way[0]);
    put(crane, `aqcrane_1_0_${side}`, footOfTop(line, link) + (plan.done === STAGE.twin - 1 ? TWIN : 0));
  }
  const yard = line.links.findIndex(
    ({ tile, isBend }, i) =>
      i > crane &&
      looks[i].is === 'pegs' &&
      !isBend &&
      !t.state.roads[tile] &&
      !DEEP.includes(t.map.terrain[tile]),
  );
  if (yard >= 0) {
    const link = line.links[yard];
    put(yard, `aqyard_1_0_${headingTo(v, -link.way[1], link.way[0])}`, (line.level - link.lift) * LEVEL);
  }
}
/** Doves like a long warm wall. They look round now and then, and in some minutes the place is empty. */
const DOVES = 7;
const PERCH = 31;
function addBirds(v: View, plan: AqueductPlan, line: Line, links: LinkPicture[]) {
  if (plan.done < STAGE.bridge) return [];
  return line.links.flatMap((link, i) => {
    if (!link.lift || link.isBend || tileHash(link.x, link.y + 9) % DOVES) return [];
    const { near, px, py } = links[i];
    const [dx, dy] = link.way;
    // On the near wall of the channel.
    const seat = ((tileHash(link.x + 3, link.y) % 50) - 25) / 100;
    const side = headingTo(v, -dy, dx) < 2 ? 1 : -1;
    const [ox, oy] = [dx * seat - dy * 0.17 * side, dy * seat + dx * 0.17 * side];
    const [ax, ay] = project(v, { map: { size: 0 } } as Town, ox, oy);
    const [bx, by] = project(v, { map: { size: 0 } } as Town, 0, 0);
    const up = footOfTop(line, link) + LEVEL + 11 + (plan.done >= STAGE.twin ? TWIN : 0);
    const one = sprite('Pdove_0_0', Math.round(px + ax - bx), Math.round(py + ay - by - up));
    return [near.addChild(one)];
  });
}

const keyOf = (v: View, t: Town, plan: AqueductPlan) => {
  const { line, done, part, x, y, broken } = plan;
  // A site grows in small steps, and streets can come below the line at any time.
  const step = part === undefined ? -1 : Math.floor(part * (line.length + 8) * 2);
  return [v.turn, t.map.key, x, y, line.length, line[0], done, step, broken, t.revision].join('|');
};
function forgetSprites({ links, tower }: AqueductPicture) {
  for (const { far, near } of links) {
    far.destroy({ children: true });
    near.destroy({ children: true });
  }
  tower.destroy({ children: true });
}
export function forgetAqueducts(v: View) {
  for (const picture of v.aqueducts.values()) {
    forgetSprites(picture);
    forgetLineShade(picture.shade);
  }
  v.aqueducts.clear();
  for (const one of v.springs.all) one.destroy();
  v.springs = { key: '', all: [] };
}

/** The springs from which nobody leads water yet: water between stones, that runs to the lowest land beside it. */
function drawSprings(v: View, t: Town) {
  const free = t.rules.bigTown ? freeSprings(t) : [];
  const key = [v.turn, t.map.key, ...free.map(({ tile }) => tile)].join();
  if (v.springs.key === key) return;
  for (const one of v.springs.all) one.destroy();
  v.springs.key = key;
  v.springs.all = free.map(({ tile }) => {
    const [x, y] = xyOf(t, tile);
    const height = (k: number) => {
      const [a, b] = [x + SIDES[k][0], y + SIDES[k][1]];
      const isStream = inside(t, a, b) && WET.includes(t.map.terrain[tileAt(t, a, b)]);
      return inside(t, a, b) ? t.map.height[tileAt(t, a, b)] - (isStream ? 0.5 : 0) : 99;
    };
    const lowest = [0, 1, 2, 3].reduce((a, b) => (height(b) < height(a) ? b : a));
    const [px, py] = project(v, t, x + 0.5, y + 0.5, t.map.height[tile] * LEVEL).map(Math.round);
    const one = sprite(`aqspring_1_0_${headingTo(v, ...SIDES[lowest])}`, px, py);
    one.zIndex = depthOf(v, t, x + 0.5, y + 0.5);
    return v.layers.things.addChild(one);
  });
}
const WET: number[] = [...DEEP, TERRAIN.ford, TERRAIN.marsh];

/** Milliseconds of one picture of the water and of the drops, and in which new water passes one tile. */
const TIMES = { water: 320, leak: 380, front: 170 };
export function drawAqueducts(v: View, t: Town, now: number) {
  drawSprings(v, t);
  const all = aqueductsOf(t);
  if (!all.length && !v.aqueducts.size) return;
  for (const [id, picture] of v.aqueducts)
    if (!all.some((plan) => plan.id === id)) {
      forgetSprites(picture);
      forgetLineShade(picture.shade);
      v.aqueducts.delete(id);
    }
  const screen = screenRect(v);
  const step = alphaStep(v, now);
  const still = reducedMotion();
  const clock = still ? 0 : v.life.clock;
  for (const plan of all) {
    const key = keyOf(v, t, plan);
    let picture = v.aqueducts.get(plan.id);
    if (picture?.key !== key) {
      const old = picture;
      if (old) forgetSprites(old);
      picture = build(v, t, plan, key, old);
      v.aqueducts.set(plan.id, picture);
    }
    // The day on which the water comes: it runs through the whole line before your eyes.
    if (isWet(plan) !== picture.wasWet) {
      picture.wasWet = isWet(plan);
      picture.wetSince = clock;
    }
    if (still) picture.wetSince = 0;
    const line = lineOf(t, plan);
    const isNear = isOnScreen(screen, picture.bounds);
    drawLineShade(v, t, plan, line, picture.shade, isNear);
    const hidden = linksInTheWay(v, t, line);
    const drops = Math.floor(clock / TIMES.leak) % 3;
    const ripple = Math.floor(clock / TIMES.water) % 4;
    const reached = picture.wetSince ? (clock - picture.wetSince) / TIMES.front : Number.POSITIVE_INFINITY;
    picture.links.forEach((link, i) => {
      const { px, py, far, near } = link;
      const high = (line.level + 1) * LEVEL + 70;
      const isSeen =
        isNear && isOnScreen(screen, { left: px - 60, right: px + 60, top: py - high, bottom: py + 40 });
      far.visible = near.visible = isSeen;
      const wanted = isFlat(v) || hidden.has(i) ? FADED : 1;
      link.alpha += (wanted - link.alpha) * (Math.abs(wanted - link.alpha) < 0.02 ? 1 : step);
      far.alpha = near.alpha = link.alpha;
      if (!isSeen) return;
      for (const { one, name, frames } of link.moving) {
        one.visible = i < reached;
        const frame = frames === 'leak' ? drops : frames === 'back' ? 3 - ripple : ripple;
        show(one, name.replace('_1_', `_${1 + frame}_`));
      }
    });
    picture.birds.forEach((bird, i) => {
      const seconds = Math.floor(clock / 1000) + i * PERCH;
      bird.visible = Math.floor(seconds / PERCH) % 3 !== 2;
      show(bird, `Pdove_${[0, 0, 1, 0, 3, 0][Math.floor(clock / 900 + i * 1.7) % 6]}_${i % 4}`);
    });
    picture.tower.visible = isNear;
    picture.tower.alpha = v.hiding.has(plan.id) || isFlat(v) ? FADED : 1;
  }
}

/** The tiles of the line that hide the place that the tool in the hand is about, and one tile beside them. */
function linksInTheWay(v: View, t: Town, line: Line): Set<number> {
  const found = new Set<number>();
  const { ghost, streets, remove, under } = v.hints;
  const tile = ghost ? tileAt(t, ghost.x, ghost.y) : (streets?.at(-1) ?? remove ?? under ?? -1);
  if (tile < 0) return found;
  const place = (x: number, y: number) => ({
    depth: depthOf(v, t, x + 0.5, y + 0.5),
    column: project(v, t, x + 0.5, y + 0.5)[0] / TILE_X,
  });
  const own = place(...xyOf(t, tile));
  const top = line.level * LEVEL + RIM;
  line.links.forEach((link, i) => {
    const { depth, column } = place(link.x, link.y);
    if (Math.abs(column - own.column) > 1 || !hides(top, t.map.height[tile] * LEVEL, depth - own.depth))
      return;
    for (const k of [i - 1, i, i + 1]) found.add(k);
  });
  // Work below the line itself: a street that crosses it.
  const at = line.links.findIndex((link) => link.tile === tile);
  if (at >= 0) for (const k of [at - 1, at, at + 1]) found.add(k);
  return found;
}

/** The aqueduct at this point of the screen, with its place from back to front and the tile of the arch. Through an open arch you click what is behind. */
export function aqueductUnder(v: View, t: Town, screenX: number, screenY: number) {
  let best: { id: number; depth: number; x: number; y: number } | undefined;
  const all = aqueductsOf(t);
  if (!all.length) return best;
  const p = toPicture(v, screenX, screenY);
  const isCovered = coverAt(v, t, p);
  for (const plan of all) {
    const line = lineOf(t, plan);
    v.aqueducts.get(plan.id)?.links.forEach(({ parts, px, py }, i) => {
      if (Math.abs(p.x - px) > TILE_X + 20) return;
      const { x, y, lift } = line.links[i];
      const depth = depthOf(v, t, x + 0.5, y + 0.5);
      if (best && best.depth > depth) return;
      if (isCovered(depth, (line.level - lift) * LEVEL)) return;
      if (parts.some(({ name, up }) => isSolidAt(name, p.x - px, p.y - py + Math.round(up))))
        best = { id: plan.id, depth, x, y };
    });
  }
  return best;
}

/** What a panel shows for each finished stage: a small piece of the line, or its tower. */
export function pictureOfAqueduct(stage: number) {
  const parts: { name: string; at: Point }[] = [];
  const add = (name: string, tile = 0, level = 0, up = 0) =>
    parts.push({ name, at: [tile * TILE_X, tile * TILE_Y - level * LEVEL - up] });
  if (stage === STAGE.spring - 1) add('aqspring_3_0_0');
  else if (stage === STAGE.channel - 1) for (const tile of [0, 1, 2]) add('aqground_1_0_0', tile);
  else if (stage === STAGE.tower - 1) {
    add('aqtower_2_0_0');
    add('aqtower_1_0_0', 0, 1);
    add('aqbasin_2_0_0');
  } else
    for (const tile of [0, 1, 2])
      for (const half of [1, 0]) {
        add(`aqpier_1_${half}_0`, tile);
        add(`aqtop_1_${half}_0`, tile, 1);
        if (stage < STAGE.twin - 1) continue;
        add(`aqtwin_1_${half}_0`, tile, 1);
        if (!half) add('aqwater_1_0_0', tile, 1, TWIN);
      }
  return pictureOfAll(`aqueduct ${stage}`, parts);
}

/** The whole aqueduct before anybody pays: one box for the layer of the ghost. */
export function ghostOfAqueduct(v: View, t: Town, site: Pick<AqueductPlan, 'line' | 'x' | 'y'>): Container {
  const plan: AqueductPlan = { ...site, id: -1, done: STAGE.tower };
  const line = lineOf(t, plan);
  const box = new Container();
  const rows = line.links
    .map((link) => ({ link, depth: depthOf(v, t, link.x + 0.5, link.y + 0.5) }))
    .sort((a, b) => a.depth - b.depth);
  const tower = new Container({ sortableChildren: true });
  for (const { name, up, at, z } of towerParts(v, t, plan, line, streetSide(t, plan)).parts)
    tower.addChild(sprite(name, ...(project(v, t, ...at, up).map(Math.round) as Point))).zIndex = z;
  const towerRow = depthOf(v, t, plan.x + 1, plan.y + 1);
  let isTowerIn = false;
  for (const { link, depth } of rows) {
    if (!isTowerIn && depth > towerRow) {
      box.addChild(tower);
      isTowerIn = true;
    }
    const [px, py] = project(v, t, link.x + 0.5, link.y + 0.5).map(Math.round);
    const parts = sorted(partsOf(v, t, plan, line, link));
    for (const isNear of [false, true])
      for (const part of parts)
        if (part.isNear === isNear) box.addChild(sprite(part.name, px, py - Math.round(part.up)));
  }
  if (!isTowerIn) box.addChild(tower);
  return box;
}

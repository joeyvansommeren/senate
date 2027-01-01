// Beautiful things that stand up: beds, hedges, walls, trees, statues. The rules know a piece as one thing on one place;
// here it is made of parts, and each part has its own depth, so that people walk below a pergola, through a gate and
// behind a hedge. What lies flat is in floors.ts. The pictures are described in art/beauty.py.
import { Container, type Sprite } from 'pixi.js';
import { PIECES, type PieceKind } from '../data/beauty';
import { tileHash } from '../data/hash';
import { COLOURS, MOTION } from '../data/look';
import { conditionOf } from '../sim/beauty';
import type { Design } from '../sim/beautyBuildings';
import { hasGate, joinShape, type PieceSite, pieceAt, piecesOf, pieceTiles } from '../sim/beautyLayout';
import { withPieces } from '../sim/beautyPlans';
import { inside, tileAt, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { BeautyBuilding } from '../sim/types';
import { hasArt, show, sprite } from './art';
import {
  depthOf,
  isOnScreen,
  LEVEL,
  type MapPoint,
  pointUnder,
  project,
  type Rect,
  SIDES,
  screenRect,
} from './camera';
import { drawFloor, forgetFloors, squareOn } from './floors';
import { reducedMotion } from './motion';
import { isFlat } from './plans';
import { fruitLook } from './scenery';
import { seasonTint } from './season';
import type { View } from './view';

/** One picture of a piece. */
interface Part {
  name: string;
  /** Its foot on the map. */
  x: number;
  y: number;
  /** Closer to the front than its foot. */
  before?: number;
  /** The level of its foot, where that is not simply the ground below it. */
  level?: number;
  /** Plants take the colour of the season. */
  isPlant?: boolean;
  /** Pictures in a row that repeats, and the milliseconds of each one. */
  frames?: string[];
  time?: number;
  /** It lies on another part, which has the shade. */
  isOnTop?: boolean;
}
interface PiecePicture {
  /** As long as this text is the same, nothing is made again. */
  key: string;
  sprites: Sprite[];
  shades: Sprite[];
  plants: Sprite[];
  moving: { sprite: Sprite; frames: string[]; time: number }[];
  bounds: Rect;
  isVisible: boolean;
}
export interface PiecesPicture {
  news: string;
  shown: Map<string, PiecePicture>;
}
export const newPiecesPicture = (): PiecesPicture => ({ news: '', shown: new Map() });

/** Pieces look at the rules and at the month again after so many milliseconds, and after each change of the layout. */
const LOOK_AGAIN = 400;
/** The place of a roof over the heads of all who walk on its tile, and before the next row of tiles. */
const OVERHEAD = 0.513;
/** Parts on one tile, from back to front. */
const NUDGE = 0.004;

export function drawPieces(v: View, t: Town, now: number) {
  const { pieces } = v;
  const all = piecesOf(t);
  if (!all.length && !pieces.shown.size) return;
  const flat = isFlat(v);
  const news = [t.revision, Math.floor(now / LOOK_AGAIN), v.turn, flat].join();
  if (news !== pieces.news) {
    pieces.news = news;
    renew(v, t, all, flat);
  }
  const screen = screenRect(v);
  for (const picture of pieces.shown.values()) {
    const isVisible = isOnScreen(screen, picture.bounds);
    if (isVisible !== picture.isVisible) {
      picture.isVisible = isVisible;
      for (const one of [...picture.sprites, ...picture.shades]) one.visible = isVisible;
    }
    if (!isVisible) continue;
    for (const { sprite: one, frames, time } of picture.moving)
      show(one, frames[reducedMotion() ? 0 : Math.floor(v.life.clock / time) % frames.length]);
  }
}

function renew(v: View, t: Town, all: BeautyBuilding[], flat: boolean) {
  const { shown } = v.pieces;
  const wanted = new Set<string>();
  const colour = seasonTint(t);
  const put = (id: string, parts: Part[]) => {
    wanted.add(id);
    const key = [v.turn, ...parts.map((part) => `${part.name}${part.x}${part.y}${part.level ?? ''}`)].join();
    let picture = shown.get(id);
    if (picture?.key !== key) {
      if (picture) forget(picture);
      picture = make(v, t, key, parts);
      shown.set(id, picture);
    }
    for (const plant of picture.plants) plant.tint = colour;
    // In a plan the town lies flat, and high things may not hide it.
    for (const one of picture.sprites) one.alpha = flat ? 0.4 : 1;
  };
  for (const p of all) {
    const parts = partsOf(v, t, p);
    if (parts.length) put(`${p.id}`, parts);
  }
  for (const [corner, parts] of postsOf(t, all)) put(corner, parts);
  for (const [id, picture] of shown) {
    if (wanted.has(id)) continue;
    forget(picture);
    shown.delete(id);
  }
}

function make(v: View, t: Town, key: string, parts: Part[]): PiecePicture {
  const picture: PiecePicture = {
    key,
    sprites: [],
    shades: [],
    plants: [],
    moving: [],
    bounds: {
      left: Number.POSITIVE_INFINITY,
      right: Number.NEGATIVE_INFINITY,
      top: Number.POSITIVE_INFINITY,
      bottom: Number.NEGATIVE_INFINITY,
    },
    isVisible: true,
  };
  const { bounds } = picture;
  for (const { name, x, y, before = 0, level = levelAt(t, x, y), isPlant, frames, time, isOnTop } of parts) {
    const [px, py] = project(v, t, x, y, level * LEVEL).map(Math.round);
    const one = v.layers.things.addChild(sprite(name, px, py));
    one.zIndex = depthOf(v, t, x, y) + before;
    picture.sprites.push(one);
    if (isPlant) picture.plants.push(one);
    if (frames && time) picture.moving.push({ sprite: one, frames, time });
    if (!isOnTop && hasArt(`${name}_s`))
      picture.shades.push(v.layers.shades.addChild(sprite(`${name}_s`, px, py)));
    const around = one.getLocalBounds();
    bounds.left = Math.min(bounds.left, px + around.minX - one.pivot.x - 40);
    bounds.right = Math.max(bounds.right, px + around.maxX - one.pivot.x + 40);
    bounds.top = Math.min(bounds.top, py + around.minY - one.pivot.y);
    bounds.bottom = Math.max(bounds.bottom, py + around.maxY - one.pivot.y + 20);
  }
  return picture;
}
/** The level of the ground. On the border between two levels a wall stands on the higher one. */
function levelAt(t: Town, x: number, y: number) {
  const { size, height } = t.map;
  const tiles = [-0.01, 0.01].map((d) => [Math.floor(x + d), Math.floor(y + d)] as const);
  return Math.max(
    ...tiles.map(([a, b]) => (a >= 0 && b >= 0 && a < size && b < size ? height[b * size + a] : 0)),
  );
}

// ---------- under the pointer ----------
/** So near to a border, as a part of a tile, the pointer means the garden wall on it. */
const NEAR_BORDER = 0.24;
/** The middle of a wall or of a small tree stands so many pixels above its foot. */
const ABOVE_FOOT = 18;
function wallNear(t: Town, { tile, x, y }: MapPoint) {
  if (tile < 0) return;
  const [left, top] = xyOf(t, tile);
  const [u, w] = [x - left, y - top];
  const sides: [far: number, dx: number, dy: number][] = [
    [u, -1, 0],
    [1 - u, 1, 0],
    [w, 0, -1],
    [1 - w, 0, 1],
  ];
  for (const [far, dx, dy] of sides.sort((a, b) => a[0] - b[0])) {
    if (far > NEAR_BORDER || !inside(t, left + dx, top + dy)) continue;
    const found = pieceAt(t, tile, tileAt(t, left + dx, top + dy));
    if (found) return found;
  }
}
/** The beautiful thing at this point of the screen: first a wall on the border of a tile, then what stands on the tile, then
 * what rises in front of it. */
export function pieceUnder(v: View, t: Town, screenX: number, screenY: number): BeautyBuilding | undefined {
  if (!piecesOf(t).length) return;
  const here = pointUnder(v, t, screenX, screenY);
  const foot = pointUnder(v, t, screenX, screenY + ABOVE_FOOT * v.world.scale.y);
  const onTile = here.tile >= 0 ? pieceAt(t, here.tile) : undefined;
  const inFront = foot.tile >= 0 ? pieceAt(t, foot.tile) : undefined;
  return (
    wallNear(t, here) ?? wallNear(t, foot) ?? onTile ?? (inFront && !isLow(inFront) ? inFront : undefined)
  );
}
const isLow = ({ kind }: BeautyBuilding) => ['paving', 'pool', 'herbs', 'roses'].includes(kind);

// ---------- what is not there yet ----------
/** Shows a plan as it will stand, over the town. The town has these pieces for the time of this look only. */
export function drawPlan(v: View, t: Town, design: Design, isBad: boolean) {
  // Two pieces on one tile would leave the town without either of them in its index.
  const isFree = (p: PieceSite) => {
    if (p.across !== undefined) return !pieceAt(t, p.tile, p.across);
    const [x, y] = xyOf(t, p.tile);
    const last = PIECES[p.kind].size - 1;
    return inside(t, x + last, y + last) && pieceTiles(t, p).every((one) => !pieceAt(t, one));
  };
  const plan = design.pieces.filter(isFree).map((p, i) => ({ id: -1 - i, ...p }));
  const box = v.layers.ghost;
  withPieces(t, plan, new Set(design.roads), (town) => {
    forgetFloors(town);
    const floor = box.addChild(new Container());
    for (const p of plan)
      if (p.across === undefined) for (const tile of pieceTiles(town, p)) drawFloor(v, town, floor, tile, []);
    const parts = [...plan.flatMap((p) => partsOf(v, town, p)), ...[...postsOf(town, plan).values()].flat()];
    const things = parts.map(({ name, x, y, before = 0, level = levelAt(town, x, y) }) => {
      const [px, py] = project(v, town, x, y, level * LEVEL).map(Math.round);
      return { name, px, py, depth: depthOf(v, town, x, y) + before };
    });
    for (const { name, px, py } of things)
      if (hasArt(`${name}_s`)) floor.addChild(sprite(`${name}_s`, px, py));
    for (const { name, px, py } of things.sort((a, b) => a.depth - b.depth))
      box.addChild(sprite(name, px, py));
    forgetFloors(town);
  });
  if (isBad) for (const one of box.children) one.tint = COLOURS.badTint;
}

function forget({ sprites, shades }: PiecePicture) {
  for (const one of [...sprites, ...shades]) one.destroy();
}
export function forgetPieces(v: View) {
  for (const picture of v.pieces.shown.values()) forget(picture);
  v.pieces = newPiecesPicture();
}

// ---------- the year ----------
/** Between these places in the year, from 0 (1 January) to 12. */
const within = (place: number, from: number, to: number) => place > from && place < to;
/** 1 winter, 2 green, 3 flowers. */
const bedLook = (place: number, from: number, to: number) =>
  within(place, from, to) ? 3 : within(place, 2.7, 10.9) ? 2 : 1;
/** 1 bare, 2 young leaves, 3 full, 4 with grapes. */
function vineLook(place: number) {
  if (!within(place, 3.1, 10.9)) return 1;
  if (place < 4.6) return 2;
  return place < 8.4 ? 3 : 4;
}
/** 1 young leaves, 2 summer, 3 gold, 4 bare. Not all trees on one day. */
function planeLook(place: number, own: number) {
  if (!within(place, 3 + own * 0.5, 10.9 + own * 0.5)) return 4;
  if (place < 4.7) return 1;
  return place < 9.2 + own * 0.6 ? 2 : 3;
}
/** A pomegranate: 1 bare, 2 leaves, 3 flowers, 4 fruit. */
function potLook(place: number) {
  if (!within(place, 3.1, 10.8)) return 1;
  if (within(place, 4.8, 6.4)) return 3;
  return place < 8.2 ? 2 : 4;
}

// ---------- which parts ----------
/** joinShape counts north 1, east 2, south 4, west 8. A quarter turn of the map moves each of them on by one. */
const turnedShape = (shape: number, turn: number) => ((shape << turn) | (shape >> (4 - turn))) & 15;
const EAST_WEST = 10;
const NORTH_SOUTH = 5;
const isStraight = (shape: number) => shape === EAST_WEST || shape === NORTH_SOUTH;
/** A long part along x shows side 0 when the map is not turned. */
const alongSide = (v: Look, isAlongX: boolean) => (isAlongX ? 0 : 1) ^ (v.turn & 1);

/** What the parts must know of the view. */
type Look = Pick<View, 'turn'> & { ground: Pick<View['ground'], 'place'> };
export function partsOf(v: Look, t: Town, p: BeautyBuilding): Part[] {
  const { kind } = p;
  const [left, top] = xyOf(t, p.tile);
  const half = PIECES[kind].size / 2;
  const [x, y] = [left + half, top + half];
  const chance = tileHash(left + 7, top + 13);
  const own = ((chance >>> 9) % 32) / 32;
  const { place } = v.ground;
  const isKept = conditionOf(t, p) === 'kept';
  const state = isKept ? 1 : 2;
  const one = (name: string, more: Partial<Part> = {}): Part => ({ name, x, y, ...more });
  const plant = (name: string, more: Partial<Part> = {}) => one(name, { isPlant: true, ...more });
  const side = () => (frontOf(t, p) + v.turn) % 4;
  switch (kind) {
    case 'herbs':
      return bed(v, t, p, `herbs_${isKept ? bedLook(place, 4.8, 7.8) : 4}_${top % 3}_0`);
    case 'roses':
      return bed(v, t, p, `roses_${isKept ? bedLook(place, 4.2, 9.6) : 4}_${(left + top) % 2}_0`);
    case 'hedge':
      if (hasGate(t, p)) return hedgeGate(v, t, p);
      return [plant(`hedge_${turnedShape(joinShape(t, p), v.turn) + 1}_${state - 1}_0`)];
    case 'clippedBird':
      if (chance % 3 === 0) return [plant(`clippedbird_${state}_0_${(chance + v.turn) % 4}`)];
      return [plant(`topiary_${state}_${chance % 2}_0`)];
    case 'fruitPot':
      return [plant(`fruitpot_${isKept ? potLook(place) : 5}_0_0`)];
    case 'flowerRing':
      return [plant(`flowerring_${isKept ? bedLook(place, 3.4, 8.6) : 4}_${chance % 2}_0`)];
    case 'arbour':
      return [one(`arbour_${isKept ? [1, 2, 2, 3][vineLook(place) - 1] : 4}_0_${side()}`)];
    case 'orchard':
      return orchard(v, x, y, `orchard_${state}_0_${side()}`);
    case 'trough': {
      const s = side();
      const water = [1, 2, 3, 4].map((n) => `troughwater_${n}_0_${s}`);
      const stone = one(`trough_${state}_0_${s}`);
      return isKept
        ? [stone, one(water[0], { frames: water, time: MOTION.spout, before: NUDGE, isOnTop: true })]
        : [stone];
    }
    case 'urn': {
      // All urns of one square are alike.
      const square = squareOn(t, p.tile);
      return [one(`urn_${within(place, 3, 10.6) ? 2 : 1}_${square < 0 ? chance % 3 : square}_0`)];
    }
    case 'wall':
    case 'paintedWall':
      return wall(v, t, p);
    case 'bench': {
      const s = side();
      const seat = one(`gbench_1_${squareOn(t, p.tile) < 0 ? 1 : 0}_${s}`);
      // Somebody else sits there in the next month. In winter it is too cold.
      const luck = tileHash(chance % 997, Math.floor(place));
      if (!within(place, 2.4, 10.8) || luck % 5 > 2) return [seat];
      return [seat, one(`benchsit_1_${(luck >>> 5) % 3}_${s}`, { before: NUDGE, isOnTop: true })];
    }
    case 'plane':
      return tree(x, y, place, 0, `planetree_${planeLook(place, own)}_0_0`);
    case 'kerb':
      return tree(x, y, place, 1, `kerbtree_${planeLook(place, own)}_${chance % 2}_0`);
    case 'cypress':
      return tree(x, y, place, 2, 'cypress_1_0_0');
    case 'almond':
      return tree(x, y, place, 2, `fruit_${fruitLook(place, own, 0)}_0_0`);
    case 'pergola':
      return pergola(v, t, p, chance % 2);
    case 'crossroads':
      return [one(`crossroads_${state}_0_${side()}`)];
    case 'offering':
      return [one(`offering_${state}_0_${side()}`)];
    case 'figure':
      return [one(`godfigure_${state}_${chance % 4}_${side()}`)];
    case 'trophy':
      return [one(`trophy_1_${p.honour?.startsWith('work-') ? 2 : chance % 2}_${side()}`)];
    // The floor is all there is.
    case 'paving':
    case 'pool':
      return [];
  }
}

/** Which way it looks: 0 to +y, 1 to -x, 2 to -y, 3 to +x, as for buildings. To the open place before it, and not to a
 * wall behind it. */
function frontOf(t: Town, p: BeautyBuilding) {
  const { size } = PIECES[p.kind];
  const [x, y] = xyOf(t, p.tile);
  const open = SIDES.map(([dx, dy]) => {
    let much = 0;
    for (let k = 0; k < size; k++) {
      const nx = dx ? x + (dx > 0 ? size : -1) : x + k;
      const ny = dy ? y + (dy > 0 ? size : -1) : y + k;
      if (!inside(t, nx, ny)) continue;
      const tile = tileAt(t, nx, ny);
      if (squareOn(t, tile) >= 0) much += 3;
      else if (t.state.roads[tile]) much += 2;
      else if (!t.buildingAt[tile] && !pieceAt(t, tile)) much += 1;
    }
    return much;
  });
  const score = open.map((much, k) => much - open[(k + 2) % 4] / 2);
  return score.indexOf(Math.max(...score));
}

/** The four sides on the map in the order of joinShape. */
const COMPASS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
/** The number of the picture whose front is on this side of the map, at turn 0. */
const FRONTS = [2, 3, 0, 1];

/** Soil with plants, and low box where the bed ends. */
function bed(v: Look, t: Town, p: BeautyBuilding, name: string): Part[] {
  const [left, top] = xyOf(t, p.tile);
  const [x, y] = [left + 0.5, top + 0.5];
  const shape = joinShape(t, p);
  const parts: Part[] = [{ name, x, y, isPlant: true }];
  // A clipped cone stands in the middle of a bed of two by two, and at the same distance in a large one.
  if (isConePlace(t, p)) {
    const look = conditionOf(t, p) === 'kept' ? 1 : 2;
    // Its foot is on the corner of four tiles, and the soil of the nearest one may not cover it.
    parts.push({
      name: `bedcone_${look}_0_0`,
      x: left + 1,
      y: top + 1,
      before: 1 + NUDGE / 2,
      isPlant: true,
    });
  }
  for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4;
    const side = (FRONTS[k] + v.turn) % 4;
    const isNear = side === 0 || side === 3;
    if (!(shape & (1 << k)))
      parts.push({
        name: `bededge_1_0_${side}`,
        x,
        y,
        before: isNear ? NUDGE : -NUDGE,
        isPlant: true,
        isOnTop: true,
      });
    else if (shape & (1 << next)) {
      const [dx, dy] = [COMPASS[k][0] + COMPASS[next][0], COMPASS[k][1] + COMPASS[next][1]];
      const other = inside(t, left + dx, top + dy) && pieceAt(t, tileAt(t, left + dx, top + dy));
      // The picture shows the corner between its front and the side on its right.
      if (!other || other.kind !== p.kind)
        parts.push({
          name: `bedcorner_1_0_${(FRONTS[next] + v.turn) % 4}`,
          x,
          y,
          before: NUDGE,
          isPlant: true,
          isOnTop: true,
        });
    }
  }
  return parts;
}

/** Is this the first tile of two by two, counted from where the bed begins? */
function isConePlace(t: Town, p: BeautyBuilding) {
  const [x, y] = xyOf(t, p.tile);
  const isBed = (dx: number, dy: number) =>
    inside(t, x + dx, y + dy) && pieceAt(t, tileAt(t, x + dx, y + dy))?.kind === p.kind;
  if (!isBed(1, 0) || !isBed(0, 1) || !isBed(1, 1)) return false;
  let [before, above] = [0, 0];
  while (isBed(-before - 1, 0)) before++;
  while (isBed(0, -above - 1)) above++;
  return !(before % 2) && !(above % 2);
}

/** Trees on a yard with a low wall. */
const ORCHARD_TREES = [
  [-0.82, -0.82],
  [0.82, -0.82],
  [-0.82, 0.82],
  [0.82, 0.82],
];
function orchard(v: Look, x: number, y: number, yard: string): Part[] {
  // The yard lies behind all its trees.
  const parts: Part[] = [{ name: yard, x, y, before: -1.45 }];
  ORCHARD_TREES.forEach(([dx, dy], i) => {
    const look = fruitLook(v.ground.place, i / 5, i % 2);
    parts.push({ name: `fruit_${look}_${i % 2}_0`, x: x + dx, y: y + dy, isPlant: true });
  });
  return parts;
}

function tree(x: number, y: number, place: number, base: number, name: string): Part[] {
  const flowers = within(place, 2.2, 5.6) ? 2 : 1;
  return [
    { name: `treebase_${flowers}_${base}_0`, x, y, before: -NUDGE },
    { name, x, y, isPlant: true },
  ];
}

/** Does the line of this piece go along x? A piece alone stands across the street that it crosses. */
function isAlongX(t: Town, p: BeautyBuilding, isAcross: boolean) {
  const shape = joinShape(t, p);
  if (shape & EAST_WEST && !(shape & NORTH_SOUTH)) return true;
  if (shape & NORTH_SOUTH && !(shape & EAST_WEST)) return false;
  const [x, y] = xyOf(t, p.tile);
  const isStreet = (dx: number, dy: number) =>
    inside(t, x + dx, y + dy) && !!t.state.roads[tileAt(t, x + dx, y + dy)];
  const streetAlongX = isStreet(1, 0) || isStreet(-1, 0);
  return streetAlongX !== isAcross;
}

/** Two high posts of box with an arch between them. */
const GATE_POST = 0.39;
function hedgeGate(v: Look, t: Town, p: BeautyBuilding): Part[] {
  const [left, top] = xyOf(t, p.tile);
  const [x, y] = [left + 0.5, top + 0.5];
  const along = isAlongX(t, p, true);
  const post = (d: number): Part => ({
    name: 'hedgepier_1_0_0',
    x: x + (along ? d : 0),
    y: y + (along ? 0 : d),
    isPlant: true,
  });
  return [
    post(-GATE_POST),
    post(GATE_POST),
    { name: `hedgearch_1_0_${alongSide(v, along)}`, x, y, isPlant: true },
  ];
}

/** Posts stand beside the way. Where ways meet there is one at each corner. */
const POSTS = 0.41;
function pergola(v: Look, t: Town, p: BeautyBuilding, variant: number): Part[] {
  const [left, top] = xyOf(t, p.tile);
  const [x, y] = [left + 0.5, top + 0.5];
  const shape = joinShape(t, p);
  const isCross = !!(shape & EAST_WEST) && !!(shape & NORTH_SOUTH);
  const along = isAlongX(t, p, false);
  const look = vineLook(v.ground.place);
  const feet = isCross
    ? [-POSTS, POSTS].flatMap((dx) => [-POSTS, POSTS].map((dy) => [dx, dy]))
    : [-POSTS, POSTS].map((d) => (along ? [0, d] : [d, 0]));
  const roof = isCross ? `pergolacross_${look}_0_0` : `pergola_${look}_${variant}_${alongSide(v, along)}`;
  return [
    ...feet.map(([dx, dy]): Part => ({ name: 'pergolapost_1_0_0', x: x + dx, y: y + dy })),
    { name: roof, x, y, before: OVERHEAD, isPlant: true },
  ];
}

// ---------- walls ----------
/** The middle of the border on which a wall stands, and if it goes along x. */
function borderOf(t: Town, p: BeautyBuilding) {
  const [x, y] = xyOf(t, p.tile);
  const along = p.across !== p.tile + 1;
  return { x: along ? x + 0.5 : x + 1, y: along ? y + 1 : y + 0.5, along };
}
const GATE_PIER = 0.415;
/** Plain plaster, now and then ivy or a worn place. */
const WALL_LOOKS = [0, 0, 1, 0, 2, 0, 1];
function wall(v: Look, t: Town, p: BeautyBuilding): Part[] {
  const { x, y, along } = borderOf(t, p);
  const isPainted = p.kind === 'paintedWall';
  const side = alongSide(v, along);
  const at = (name: string, d: number): Part => ({ name, x: x + (along ? d : 0), y: y + (along ? 0 : d) });
  if (hasGate(t, p))
    return [
      at('gatepier_1_0_0', -GATE_PIER),
      at('gatepier_1_0_0', GATE_PIER),
      at(`gatearch_1_${isPainted ? 1 : 0}_${side}`, 0),
    ];
  return [-0.25, 0.25].map((d, i) => {
    const chance = tileHash(p.tile * 2 + i, 31);
    // Along a painted wall every second field is calm.
    const [px, py] = xyOf(t, p.tile);
    const look = isPainted ? (i ? 3 : (px + py) % 3) : WALL_LOOKS[chance % WALL_LOOKS.length];
    return at(`${isPainted ? 'pwall' : 'gwall'}_1_${look}_${side}`, d);
  });
}

/** In a long wall there is a post at every fourth corner. */
const POST_EVERY = 4;
/** The posts where walls end, turn or meet. Each corner has one, also when four walls come together there. */
export function postsOf(t: Town, all: BeautyBuilding[]): Map<string, Part[]> {
  const posts = new Map<string, Part[]>();
  const isPainted = new Set<string>();
  const kinds: PieceKind[] = ['wall', 'paintedWall'];
  for (const p of all) {
    if (!kinds.includes(p.kind)) continue;
    const { x, y, along } = borderOf(t, p);
    for (const end of [0, 1] as const) {
      const d = end - 0.5;
      const [cx, cy] = along ? [x + d, y] : [x, y + d];
      const key = `post ${cx} ${cy}`;
      const shape = joinShape(t, p, end);
      if (isStraight(shape) && (cx + cy) % POST_EVERY) continue;
      if (p.kind === 'paintedWall') isPainted.add(key);
      // On a terrace the ground beside the corner may lie lower than the wall that ends there.
      const level = Math.max(levelAt(t, x, y), posts.get(key)?.[0].level ?? 0);
      const isEnd = [1, 2, 4, 8].includes(shape);
      const name = `wallpost_${isEnd ? 2 : 1}_${isPainted.has(key) ? 1 : 0}_0`;
      posts.set(key, [{ name, x: cx, y: cy, before: NUDGE, level }]);
    }
  }
  return posts;
}

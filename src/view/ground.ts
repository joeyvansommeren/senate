// The ground in blocks of 8 x 8 tiles. A block is drawn only when it comes on the screen for the first time or
// when something in it changed, and it sleeps while it is outside the screen.

import { Container } from 'pixi.js';
import { BUILDINGS } from '../data/buildings';
import { type Fronted, sidesOf } from '../data/footprint';
import { type GroundColours, WINTER_REED } from '../data/look';
import { PIT } from '../data/rockFields';
import { TERRAIN } from '../data/terrain';
import { STORM } from '../data/weather';
import { MONTH } from '../data/year';
import { pieceAt } from '../sim/beautyLayout';
import { isField } from '../sim/fieldLand';
import { inside, tileAt, tilesOf } from '../sim/ground';
import { groveAt } from '../sim/groves';
import { wheelStreets } from '../sim/porters';
import { rankOf } from '../sim/rank';
import type { Town } from '../sim/town';
import { show } from './art';
import { type Banded, bandsOf, hides, reachOf } from './bands';
import { brownOf } from './brownWater';
import { afterTurn, depthOf, isOnScreen, LEVEL, project, type Rect, screenRect, turned } from './camera';
import { markOfStones } from './councilStones';
import { type Cut, cutsOf, isSameCut, troughsOf } from './ditchLook';
import { edgeOf, seenOn } from './edge';
import { renewSoil } from './fieldPlants';
import { floorsOf } from './floors';
import { renewGroveSoil } from './grovePlants';
import { findShape, type Shape, shapeOf } from './height';
import { growGrass, landMesh, stepLand } from './land';
import { landOf } from './lands';
import { isWet, MOOD_COUNT, type Moods, moodsOf } from './moods';
import { deepOf, FLOOR_DEEP, type PitLand, pitLandOf } from './pitShape';
import { isFlat } from './plans';
import { MOST_BANDS, Relief, type ReliefPicture, type ReliefSheet, reliefMesh, reliefSheet } from './relief';
import {
  drawPlants,
  drawScenery,
  dressForSeason,
  gardenOn,
  isChannelWet,
  newScenery,
  quayBanks,
  type Scenery,
  type TreeStage,
  treeStage,
} from './scenery';
import { grassTint, placeInYear, seasonTint } from './season';
import { drawTile, drawTracksOnRelief, landTile, pictureSide, type Soft } from './tiles';
import { lyingTrees } from './timber';
import type { View } from './view';
import { coverOf } from './war/cover';

const BLOCK = 8;
/** Room above a block for trees on high ground, and below it for walls. */
const ROOM_ABOVE = 190;
const ROOM_BELOW = 60;
/** The season reaches so many blocks in one picture. One step of colour is too small to see. */
const TINTED_AT_ONCE = 4;

export interface Block extends Scenery {
  /** The first tile. */
  x: number;
  y: number;
  /** The flat part of the ground. */
  box: Container;
  shades: Container;
  soft: Soft[];
  bounds: Rect;
  isDrawn: boolean;
  isAwake: boolean;
  /** The season that it shows. */
  season: number;
  /** Something small changed: draw it again in a quiet moment. */
  isStale: boolean;
  /** The paper over it, near the edge of the map. */
  edge?: Container;
  /** Its cliffs, which are not worked out again when only the grass or a tree changes. */
  cliffs?: Cliffs;
  /** Parts of hills that stand between the buildings, because they hide something. */
  hills: Hill[];
}
export interface Hill {
  box: Container;
  /** The tiles, and how close to the front the first of them lies. */
  tiles: number[];
  depth: number;
}

/** What this file remembers between two pictures. */
export interface GroundPicture {
  /** In the plan of the carts: the streets on which it draws wheel tracks. */
  wheels?: Uint8Array;
  /** Traffic can change even on streets without wheels. */
  busy?: Uint8Array;
  /** The other changes that call for a new ground. */
  key: string;
  blocks: Block[];
  /** The streets as they are drawn. */
  terrain: Uint8Array;
  roads: Uint8Array;
  /** The floors of squares and basins as they are drawn, see floors.ts. */
  floors: Uint8Array;
  /** The ground of the fight that is on. */
  battle?: ReturnType<typeof coverOf>;
  /** The shape of the ground as it is drawn. */
  shape?: Shape;
  /** A new town: the ground comes in small parts, so that nobody waits for the first picture. */
  isOpening?: boolean;
  way?: Way;
  /** What is ready for a quarter turn. */
  ahead?: Ahead;
  /** The revision of the town in which the streets were compared last. */
  revision: number;
  /** The blocks nearest to the screen, and the place of the screen for which that is true. */
  near: Set<Block>;
  nearTo: string;
  /** The layout for which the plants under buildings are hidden. */
  layout: string;
  nextTint: number;
  /** The place in the year, 0 to 12. */
  place: number;
  /** The grass as it is drawn. */
  moods?: Moods;
  /** The ditches that the blocks show. */
  cuts?: Map<number, Cut>;
  troughs?: readonly number[];
  /** For each tile the age of its tree and the small garden in the gap between homes, see scenery.ts. */
  ages: Uint8Array;
  gardens: Uint8Array;
  /** The pits as they were at the last look. */
  pit?: PitLand;
  nextLook: number;
}
/** So many blocks may be ready at one time: four screens full, and never more than a map of 112 tiles. The blocks further
 * from the screen are forgotten and drawn again when the screen comes near. Each block holds a hundred sprites or more, and
 * its cliffs half a megabyte on the graphics card. */
const SCREENS_READY = 4;
const [LEAST_READY, MOST_READY] = [90, 200];
/** The order gives each stage of a tree a number. */
const STAGES: TreeStage[] = ['old', 'young', 'shoot', 'stump', 'felled'];
/** Trees and gardens change slowly: look at them once in so many milliseconds. */
const LOOK_EVERY = 700;
export const newGroundPicture = (): GroundPicture => ({
  key: '',
  blocks: [],
  terrain: new Uint8Array(),
  roads: new Uint8Array(),
  floors: new Uint8Array(),
  revision: -1,
  near: new Set(),
  nearTo: '',
  layout: '',
  nextTint: 0,
  place: 0,
  ages: new Uint8Array(),
  gardens: new Uint8Array(),
  nextLook: 0,
});

/** Milliseconds for the ground in the first picture of a town, and in the next ones until the whole screen is there. */
const FIRST_TIME = 50;
const OPENING_TIME = 10;

/** Compare the tiles directly. A string of two whole maps is dear to make every frame. */
function sameTiles(before: Uint8Array | undefined, now: Uint8Array) {
  if (before?.length !== now.length) return false;
  for (let i = 0; i < now.length; i++) if (before[i] !== now[i]) return false;
  return true;
}

/** True when all the ground had to change. */
function refreshGround(v: View, t: Town) {
  const { ground } = v;
  const wheels = v.lens === 'busy' ? wheelStreets(t) : undefined;
  const key = [v.turn, !!wheels, isChannelWet(t), rankOf(t), markOfStones(t), t.map.key].join('|');
  if (key === ground.key && (!wheels || (sameTiles(ground.busy, t.busy) && sameTiles(ground.wheels, wheels))))
    return false;
  startAgain(v, t, key, wheels);
  return true;
}

/** Puddles keep the date of the storm, including after a save or a pause.
 * They fill as the rain starts and drain over the following week. */
export function stormPuddles(tick: number, last?: number) {
  if (last === undefined) return 0;
  const age = tick / MONTH - last;
  return Math.max(0, Math.min(1, (age - STORM.from) / STORM.fades, 1 - (age - STORM.to) * 4));
}

export function drawGround(v: View, t: Town, now: number) {
  // The first picture of a town, and not a turn of it.
  const isFirst = v.ground.key === '';
  if (!refreshGround(v, t)) {
    wakeChangedBlocks(v, t);
    lookForSmallChanges(v, t, now);
  }
  v.ground.place = placeInYear(t);
  stepLand(
    v.ground.place,
    now,
    t.rules.fields,
    brownOf(t),
    stormPuddles(t.state.tick, t.state.freePlay?.storm?.last),
    landOf(t.map)?.colours,
  );
  growGrass(v, t);

  const screen = screenRect(v);
  let isIdle = true;
  if (isFirst) v.ground.isOpening = true;
  const { isOpening } = v.ground;
  const end = performance.now() + (isFirst ? FIRST_TIME : OPENING_TIME);
  v.ground.isOpening = false;
  // A town opens from the middle of the screen.
  const [x, y] = [(screen.left + screen.right) / 2, screen.top + screen.bottom];
  const farFrom = ({ bounds }: Block) =>
    Math.hypot((bounds.left + bounds.right) / 2 - x, bounds.top + bounds.bottom - y);
  const { blocks } = v.ground;
  for (const block of isOpening ? [...blocks].sort((a, b) => farFrom(a) - farFrom(b)) : blocks) {
    const isVisible = isOnScreen(screen, block.bounds);
    if (isVisible !== block.isAwake) {
      setAwake(block, isVisible);
      v.ground.layout = '';
    }
    if (!isVisible || block.isDrawn) continue;
    isIdle = false;
    if (isOpening && !v.frame && performance.now() > end) v.ground.isOpening = true;
    else drawBlock(v, t, block);
  }
  if (isIdle && !v.frame && !v.waits) prepareBlock(v, t, screen);

  tintBlocks(v, t);
  hidePlants(v, t);
}

/** For a view that takes pictures: gets the ground of this part of the map ready, bit by bit. True when all of it is. */
export function prepareGround(v: View, t: Town, part: Rect): boolean {
  if (refreshGround(v, t)) return false;
  wakeChangedBlocks(v, t);
  const next = v.ground.blocks.find((block) => !block.isDrawn && isOnScreen(part, block.bounds));
  if (next) prepare(v, t, next);
  return !next;
}
/** Forgets some blocks of such a view, because all at once would take too long. True when none is left. */
export function forgetSomeGround(v: View, many: number): boolean {
  const drawn = v.ground.blocks.filter((block) => block.isDrawn || block.cliffs);
  for (const block of drawn.slice(0, many)) renew(block);
  return drawn.length <= many;
}

/** In a quiet moment one more block gets ready, so that the map moves without a stop, or a far one is forgotten. */
function prepareBlock(v: View, t: Town, screen: Rect) {
  const { blocks } = v.ground;
  const near = blocksNear(v, screen);
  const isWaiting = (block: Block) => !block.isDrawn || block.isStale;
  // What is on the screen first, then the nearest ones, then a quarter turn to either side, and then the rest.
  let next = blocks.find((block) => block.isAwake && block.isStale);
  let count = 0;
  const way = follow(v, performance.now());
  const isResting = way.now - way.since > RESTS;
  if (!next && !isResting) {
    // While the map moves, what comes on the screen first.
    const [x, y] = [(-way.dx / v.world.scale.x) * LOOKS_AHEAD, (-way.dy / v.world.scale.y) * LOOKS_AHEAD];
    const soon = {
      left: Math.min(screen.left, screen.left + x),
      right: Math.max(screen.right, screen.right + x),
      top: Math.min(screen.top, screen.top + y),
      bottom: Math.max(screen.bottom, screen.bottom + y),
    };
    for (const block of near)
      if (isWaiting(block) && isOnScreen(soon, block.bounds)) {
        next = block;
        break;
      }
  }
  if (!next)
    for (const block of near) {
      if (count++ === AROUND && isResting && prepareTurn(v, t)) return;
      if (!isWaiting(block)) continue;
      next = block;
      break;
    }
  if (next) {
    prepare(v, t, next);
    return;
  }
  const far = blocks.find((block) => block.isDrawn && !block.isAwake && !near.has(block));
  if (far) renew(far);
}
/** While the map moves, the next blocks on its way are more useful than a turn. It rests after so many milliseconds. */
const RESTS = 250;
/** So many pictures before a block comes on the screen it gets its turn. */
const LOOKS_AHEAD = 45;
/** Where the map goes now. */
interface Way {
  x: number;
  y: number;
  /** Pixels in the last picture. */
  dx: number;
  dy: number;
  /** Since when it stands still. */
  since: number;
  now: number;
}
function follow(v: View, now: number): Way {
  const { x, y } = v.world;
  const old = v.ground.way ?? { x, y, since: now };
  const [dx, dy] = [x - old.x, y - old.y];
  v.ground.way = { x, y, dx, dy, since: dx || dy ? now : old.since, now };
  return v.ground.way;
}
/** So many blocks get ready before the first one for a turned map. */
const AROUND = 40;

/** The cliffs of the blocks that a quarter turn would bring on the screen. They cost the most of a turn, so they are
 * worked out before. */
interface Ahead {
  /** The town, the map and the place of the screen for which this is right. */
  key: string;
  revision: number;
  /** For each turn of the map: the blocks by their first tile, with their cliffs when those are ready. */
  turns: Map<number, { view: View; blocks: Map<number, Pick<Block, 'x' | 'y' | 'cliffs'>> }>;
}
function forgetAhead(ground: GroundPicture) {
  for (const { blocks } of ground.ahead?.turns.values() ?? [])
    for (const { cliffs } of blocks.values()) cliffs?.sheet?.destroy();
  ground.ahead = undefined;
}
/** Works on one block of the turned map. False when all of them are ready. */
function prepareTurn(v: View, t: Town): boolean {
  const { ground } = v;
  const { size } = t.map;
  const key = [v.turn, ground.nearTo, v.world.scale.x].join();
  if (ground.ahead?.revision !== t.revision) forgetAhead(ground);
  if (ground.ahead?.key !== key) {
    const old = ground.ahead?.turns;
    const turns: Ahead['turns'] = new Map();
    for (const quarter of [1, 3]) {
      const { view, screen } = afterTurn(v, t, quarter);
      const wanted: [number, Pick<Block, 'x' | 'y' | 'cliffs'>][] = [];
      for (const { x, y } of ground.blocks) {
        if (!isOnScreen(screen, boundsOf(view, t, x, y))) continue;
        const others = old?.get(view.turn)?.blocks;
        wanted.push([y * size + x, others?.get(y * size + x) ?? { x, y }]);
        others?.delete(y * size + x);
      }
      turns.set(view.turn, { view, blocks: new Map(wanted) });
    }
    // What the screen would not show any more.
    forgetAhead(ground);
    ground.ahead = { key, revision: t.revision, turns };
  }
  for (const { view, blocks } of ground.ahead!.turns.values())
    for (const block of blocks.values())
      if (!block.cliffs) {
        block.cliffs = work(v, t, block, view);
        if (block.cliffs) upload(v, block.cliffs);
        return true;
      }
  return false;
}
function blocksNear(v: View, { left, right, top, bottom }: Rect): Set<Block> {
  const { ground } = v;
  const [x, y] = [(left + right) / 2, (top + bottom) / 2];
  // A new choice only after the screen has moved by about one block.
  const place = [x / 640, y / 320, v.world.scale.x].map((n, i) => (i < 2 ? Math.round(n) : n)).join();
  if (ground.nearTo === place) return ground.near;
  ground.nearTo = place;
  const farFrom = ({ bounds }: Block) =>
    Math.hypot((bounds.left + bounds.right) / 2 - x, bounds.top + bounds.bottom - 2 * y);
  const all = ground.blocks.map((block) => ({ block, far: farFrom(block) }));
  all.sort((a, b) => a.far - b.far);
  const seen = ground.blocks.filter(({ isAwake }) => isAwake).length;
  const ready = Math.min(MOST_READY, Math.max(LEAST_READY, seen * SCREENS_READY));
  ground.near = new Set(all.slice(0, ready).map(({ block }) => block));
  return ground.near;
}

function startAgain(v: View, t: Town, key: string, wheels?: Uint8Array) {
  const { ahead } = v.ground;
  const ready = ahead?.revision === t.revision ? ahead.turns.get(v.turn)?.blocks : undefined;
  // These now belong to the new blocks.
  if (ready) ahead?.turns.delete(v.turn);
  forgetGround(v);
  const blocks: Block[] = [];
  for (let y = 0; y < t.map.size; y += BLOCK)
    for (let x = 0; x < t.map.size; x += BLOCK)
      blocks.push({
        ...newScenery(),
        x,
        y,
        box: new Container({ isRenderGroup: true }),
        shades: new Container(),
        soft: [],
        hills: [],
        bounds: boundsOf(v, t, x, y),
        isDrawn: false,
        cliffs: ready?.get(y * t.map.size + x)?.cliffs,
        isAwake: true,
        isStale: false,
        season: -1,
      });
  const depth = (block: Block) => depthOf(v, t, block.x + BLOCK / 2, block.y + BLOCK / 2);
  blocks.sort((a, b) => depth(a) - depth(b));
  for (const block of blocks) {
    v.layers.ground.addChild(block.box);
    v.layers.shades.addChildAt(block.shades, 0);
  }
  v.ground = {
    ...newGroundPicture(),
    key,
    wheels,
    busy: wheels ? t.busy.slice() : undefined,
    blocks,
    terrain: t.map.terrain,
    roads: Uint8Array.from(t.state.roads),
    floors: floorsOf(t),
    shape: shapeOf(t),
    revision: t.revision,
    moods: moodsOf(t),
    ages: agesOf(t),
    gardens: gardensOf(t),
    pit: pitLandOf(t),
  };
}
/** All trees are old but those that somebody felled. The banks at a quay have a number of their own, because its reeds go. */
const AT_QUAY = 99;
function agesOf(t: Town) {
  const ages = new Uint8Array(t.map.terrain.length);
  for (const tile of Object.keys(t.state.freePlay?.felled ?? {}).map(Number))
    if (t.map.terrain[tile] === TERRAIN.wood) ages[tile] = STAGES.indexOf(treeStage(t, tile));
  for (const tile of lyingTrees(t)) ages[tile] = STAGES.indexOf('felled');
  for (const tile of quayBanks(t)) ages[tile] = AT_QUAY;
  return ages;
}
/** A garden needs a good home beside it, so only the tiles around those are looked at. */
function gardensOf(t: Town) {
  const gardens = new Uint8Array(t.map.terrain.length);
  const { size } = BUILDINGS.plot;
  for (const b of t.state.blds) {
    if (b.kind !== 'plot' || !b.live || !b.q) continue;
    for (let y = b.y - 1; y <= b.y + size; y++)
      for (let x = b.x - 1; x <= b.x + size; x++)
        if (inside(t, x, y)) gardens[tileAt(t, x, y)] = gardenOn(t, tileAt(t, x, y));
  }
  return gardens;
}

export function forgetGround(v: View) {
  for (const block of v.ground.blocks) {
    forgetCliffs(block);
    block.box.destroy();
    block.shades.destroy();
  }
  forgetAhead(v.ground);
  v.ground = newGroundPicture();
}

function boundsOf(v: View, t: Town, x: number, y: number): Rect {
  const corners = [
    [x, y],
    [x + BLOCK, y],
    [x, y + BLOCK],
    [x + BLOCK, y + BLOCK],
  ].map(([cx, cy]) => project(v, t, cx, cy));
  const across = corners.map(([px]) => px);
  const down = corners.map(([, py]) => py);
  const { level, mountain } = shapeOf(t);
  let highest = 0;
  for (let ty = y; ty < Math.min(t.map.size, y + BLOCK); ty++)
    for (let tx = x; tx < Math.min(t.map.size, x + BLOCK); tx++) {
      const tile = tileAt(t, tx, ty);
      highest = Math.max(highest, level[tile] * LEVEL + (mountain?.tops[tile] ?? 0));
    }
  return {
    left: Math.min(...across) - 60,
    right: Math.max(...across) + 60,
    top: Math.min(...down) - ROOM_ABOVE - highest,
    bottom: Math.max(...down) + ROOM_BELOW,
  };
}

/** A street changes its own tile and the edges of the eight tiles around it. */
function wakeChangedBlocks(v: View, t: Town) {
  if (v.ground.revision === t.revision) return;
  v.ground.revision = t.revision;
  const { roads, floors, blocks, terrain } = v.ground;
  v.ground.terrain = t.map.terrain;
  const now = t.state.roads;
  const newFloors = floorsOf(t);
  v.ground.floors = newFloors;
  for (let tile = 0; tile < roads.length; tile++) {
    if (
      terrain[tile] === t.map.terrain[tile] &&
      roads[tile] === now[tile] &&
      floors[tile] === newFloors[tile]
    )
      continue;
    roads[tile] = now[tile];
    const x = tile % t.map.size;
    const y = Math.floor(tile / t.map.size);
    for (const block of blocks)
      if (x >= block.x - 1 && x <= block.x + BLOCK && y >= block.y - 1 && y <= block.y + BLOCK) renew(block);
  }
  wakeWalls(v, t);
  wakeBattleground(v, t);
}
/** The ground of a fight looks different while it is on: see soilOf() in tiles.ts. */
function wakeBattleground(v: View, t: Town) {
  const now = coverOf(t);
  const old = v.ground.battle;
  if (now?.x === old?.x && now?.y === old?.y && !now === !old) return;
  v.ground.battle = now;
  for (const part of [old, now])
    for (const block of v.ground.blocks)
      if (
        part &&
        block.x - 1 < part.x + part.wide &&
        block.x + BLOCK >= part.x &&
        block.y - 1 < part.y + part.deep &&
        block.y + BLOCK >= part.y
      )
        renew(block);
}

/** Does this tile stand so high in front of a point of the map that it hides it? */
export function hidesPoint(v: View, t: Town, tile: number, x: number, y: number) {
  const shape = shapeOf(t);
  const [tx, ty] = [tile % t.map.size, Math.floor(tile / t.map.size)];
  const [a, b] = turned(tx + 0.5, ty + 0.5, t.map.size, v.turn);
  const [c, d] = turned(x, y, t.map.size, v.turn);
  const before = a + b - c - d;
  const top = topOf(shape, tile);
  const low = lowOf(shape, tileAt(t, Math.floor(x), Math.floor(y)));
  return Math.abs(a - b - c + d) <= 1 && hides(top, low, before);
}

/** A new building stands on a wall where the ground falls, and a new side street changes how a street climbs, also some
 * tiles further on. */
function wakeWalls(v: View, t: Town) {
  const { ground } = v;
  const shape = shapeOf(t);
  const old = ground.shape;
  if (shape === old) return;
  ground.shape = shape;
  shape.hold.forEach((hold, tile) => {
    const isSame =
      (old?.pit?.cut[tile] ?? 0) === (shape.pit?.cut[tile] ?? 0) &&
      (old?.pit?.field[tile] ?? 0) === (shape.pit?.field[tile] ?? 0) &&
      old?.hold[tile] === hold &&
      Math.abs(old.middle[tile] - shape.middle[tile]) < 0.01;
    // Inside a hill that was cut away the ground is even before and after.
    const isLower = old?.level[tile] !== shape.level[tile];
    if (!isLower && (isSame || !(shape.isUneven[tile] || old?.isUneven[tile]))) return;
    const [x, y] = [tile % t.map.size, Math.floor(tile / t.map.size)];
    for (const block of ground.blocks)
      if (x >= block.x - 1 && x <= block.x + BLOCK && y >= block.y - 1 && y <= block.y + BLOCK) renew(block);
  });
}
/** The lowest ground on a tile: in a pit its floor. */
const lowOf = ({ level, pit }: Shape, tile: number) => level[tile] * LEVEL - deepOf(pit, tile);
const topOf = ({ level, mountain }: Shape, tile: number) => level[tile] * LEVEL + (mountain?.tops[tile] ?? 0);

/** Worn grass, felled trees and new gardens. Nobody waits for them, so one block at a time is drawn again. */
function lookForSmallChanges(v: View, t: Town, now: number) {
  const { ground } = v;
  const { size } = t.map;
  const stale = new Set<number>();
  const moods = moodsOf(t);
  const old = ground.moods;
  if (old && moods !== old) {
    ground.moods = moods;
    moods.paths.forEach((path, tile) => {
      if (path !== old.paths[tile]) stale.add(tile);
    });
    for (let at = 0; at < moods.grass.length; at++) {
      if (moods.grass[at] === old.grass[at]) continue;
      const corner = Math.floor(at / MOOD_COUNT);
      const x = corner % (size + 1);
      const y = Math.floor(corner / (size + 1));
      // The tiles on both sides of this corner may lie in two blocks.
      for (const tx of [x - 1, x])
        for (const ty of [y - 1, y]) if (inside(t, tx, ty)) stale.add(tileAt(t, tx, ty));
    }
  }
  // The water in a ditch rises and falls with the months.
  const cuts = cutsOf(t);
  if (cuts !== ground.cuts) {
    const before = ground.cuts;
    ground.cuts = cuts;
    for (const tile of new Set([...cuts.keys(), ...(before?.keys() ?? [])]))
      if (!isSameCut(cuts.get(tile), before?.get(tile))) stale.add(tile);
  }
  const troughs = troughsOf(t);
  if (troughs !== ground.troughs) {
    const before = ground.troughs ?? [];
    ground.troughs = troughs;
    for (const tile of [...troughs, ...before])
      if (troughs.includes(tile) !== before.includes(tile)) stale.add(tile);
  }
  if (now > ground.nextLook) {
    ground.nextLook = now + LOOK_EVERY;
    const [ages, gardens] = [agesOf(t), gardensOf(t)];
    ages.forEach((age, tile) => {
      if (age !== ground.ages[tile] || gardens[tile] !== ground.gardens[tile]) stale.add(tile);
    });
    Object.assign(ground, { ages, gardens });
    // Grass comes back in a pit, and rain fills it, a little in each quarter of a year.
    const pit = pitLandOf(t);
    if (pit !== ground.pit)
      pit?.quarters.forEach((quarters, tile) => {
        if (quarters !== (ground.pit?.quarters[tile] ?? 0)) stale.add(tile);
      });
    ground.pit = pit;
  }
  if (!stale.size) return;
  const blockAt = (x: number, y: number) => Math.floor(y / BLOCK) * size + Math.floor(x / BLOCK);
  const numbers = new Set([...stale].map((tile) => blockAt(tile % size, Math.floor(tile / size))));
  for (const block of ground.blocks) if (numbers.has(blockAt(block.x, block.y))) block.isStale = true;
}

function setAwake(block: Block, isAwake: boolean) {
  block.isAwake = isAwake;
  block.box.visible = isAwake;
  block.shades.visible = isAwake;
  if (block.edge) block.edge.visible = isAwake;
  for (const thing of block.standing) thing.visible = isAwake;
}

/** The shape of the ground changed here, so its cliffs must be worked out again, and at once. */
function renew(block: Block) {
  block.isDrawn = false;
  forgetCliffs(block);
}
function forgetCliffs(block: Block) {
  // What is still on the map needs the picture of the cliffs, so that goes first.
  clear(block);
  block.cliffs?.sheet?.destroy();
  block.cliffs = undefined;
  block.edge?.destroy();
  block.edge = undefined;
}
function clear(block: Block) {
  for (const old of block.box.removeChildren()) old.destroy({ children: true });
  for (const old of block.shades.removeChildren()) old.destroy();
  for (const old of block.standing) old.destroy({ children: true });
  Object.assign(block, newScenery());
  block.soft = [];
  block.hills = [];
}

/** A block that gets ready bit by bit, while nobody needs it. */
interface Job {
  block: Pick<Block, 'x' | 'y' | 'cliffs'>;
  /** The town as it was when the work began. */
  revision: number;
  steps: Generator<void, Cliffs>;
}
/** The cliffs of a block. They stay the same until somebody builds there or the map turns. */
interface Cliffs {
  /** The tiles of the block, from back to front. */
  tiles: Deep[];
  /** The picture, until it is on the graphics card. */
  picture?: ReliefPicture;
  sheet?: ReliefSheet;
  hills: Banded<Deep>[];
}
/** Milliseconds that a block may take from one picture while it gets ready, and from a picture that is already late. */
const JOB_TIME = 3;
const JOB_TIME_LATE = 0.7;
const LATE = 6;
const isLate = (v: View) => performance.now() - v.begun > LATE;

/** The block that gets ready now. All views share the lists of relief.ts, so there is only one. */
let job: Job | undefined;

/** Goes on with this block for a short time. Gives its cliffs when they are ready. "view" may be a turned one. */
function work(v: View, t: Town, block: Job['block'], view = v): Cliffs | undefined {
  if (job?.block !== block || job.revision !== t.revision)
    job = { block, revision: t.revision, steps: cliffsOf(view, t, block) };
  const end = performance.now() + (isLate(v) ? JOB_TIME_LATE : JOB_TIME);
  while (performance.now() < end) {
    const { done, value } = job.steps.next();
    if (!done) continue;
    job = undefined;
    return value;
  }
}
function prepare(v: View, t: Town, block: Block) {
  if (!block.cliffs) {
    block.cliffs = work(v, t, block);
    // Putting it on the map takes some time too, and can wait for a quiet picture.
    if (!block.cliffs || isLate(v)) return;
  }
  showBlock(v, t, block, block.cliffs);
}
/** Draws a block at once. */
function drawBlock(v: View, t: Town, block: Block) {
  // All blocks share the lists of relief.ts, so work that is half done is lost.
  job = undefined;
  const steps = cliffsOf(v, t, block);
  while (true) {
    const { done, value } = steps.next();
    if (!done) continue;
    showBlock(v, t, block, value);
    return;
  }
}

/** The wall that a building in the hand would stand on, where the ground falls away beside it. */
export function wallUnder(v: View, t: Town, building: Fronted & { x: number; y: number }) {
  const { x, y } = building;
  const [wide, deep] = sidesOf(building);
  if (!tilesOf(t, building).some((tile) => shapeOf(t).isUneven[tile])) return undefined;
  const [a0, b0] = turned(x, y, t.map.size, v.turn);
  const [a1, b1] = turned(x + wide, y + deep, t.map.size, v.turn);
  const part = { a0: Math.min(a0, a1), a1: Math.max(a0, a1), b0: Math.min(b0, b1), b1: Math.max(b0, b1) };
  const relief = new Relief(v, t, part, findShape(t, t.state.roads, building));
  // It uses the same lists as the block that gets ready now.
  job = undefined;
  if (!relief.choose()) return undefined;
  for (const _ of relief.measure());
  const steps = relief.paint(new Map());
  let step = steps.next();
  while (!step.done) step = steps.next();
  if (!step.value) return undefined;
  const sheet = reliefSheet(v, step.value);
  const wall = reliefMesh(sheet);
  wall?.on('destroyed', () => sheet.destroy());
  return wall;
}

function* cliffsOf(v: View, t: Town, block: Job['block']): Generator<void, Cliffs> {
  if (block.cliffs) return block.cliffs;
  const { size } = t.map;
  const tiles: Deep[] = [];
  for (let y = block.y; y < Math.min(size, block.y + BLOCK); y++)
    for (let x = block.x; x < Math.min(size, block.x + BLOCK); x++)
      tiles.push({ x, y, depth: depthOf(v, t, x + 0.5, y + 0.5) });
  tiles.sort((a, b) => a.depth - b.depth);
  const [a0, b0] = turned(block.x, block.y, size, v.turn);
  const [a1, b1] = turned(Math.min(size, block.x + BLOCK), Math.min(size, block.y + BLOCK), size, v.turn);
  const relief = new Relief(v, t, {
    a0: Math.min(a0, a1),
    a1: Math.max(a0, a1),
    b0: Math.min(b0, b1),
    b1: Math.max(b0, b1),
  });
  if (!relief.choose()) return { tiles, hills: [] };
  yield* relief.measure();
  const hills = hillsOf(v, t, tiles);
  // So many bands are rare. The last ones then share one place in the row from back to front.
  for (const more of hills.splice(MOST_BANDS)) hills[MOST_BANDS - 1].tiles.push(...more.tiles);
  const bandOf = new Map(hills.flatMap((hill, i) => hill.tiles.map(({ x, y }) => [tileAt(t, x, y), i + 1])));
  const picture = yield* relief.paint(bandOf);
  return { tiles, picture, hills };
}

function showBlock(v: View, t: Town, block: Block, cliffs: Cliffs) {
  clear(block);
  block.cliffs = cliffs;
  upload(v, cliffs);
  const { tiles, sheet, hills } = cliffs;
  // First the flat ground of many tiles at once, then what lies on it. High ground hides a part of the lower ground
  // behind it, with everything on it, so it comes in a later round.
  for (const round of roundsOf(v, t, tiles)) {
    addFlat(v, t, block.box, round);
    for (const { x, y } of round) {
      drawTile(v, t, block.box, x, y, block.moving);
      drawScenery(v, t, block, x, y);
    }
  }
  const whole = sheet && reliefMesh(sheet);
  if (whole) block.box.addChild(whole);
  for (const { x, y } of tiles) drawTracksOnRelief(v, t, block.box, x, y);
  const depths = new Map<number, number>();
  hills.forEach(({ depth, tiles: own }, i) => {
    const box = new Container();
    addFlat(v, t, box, own);
    for (const { x, y } of own) {
      drawTile(v, t, box, x, y, block.moving);
      depths.set(tileAt(t, x, y), depth);
    }
    const band = sheet && reliefMesh(sheet, i + 1);
    if (band) box.addChild(band);
    for (const { x, y } of own) drawTracksOnRelief(v, t, box, x, y);
    box.zIndex = depth;
    v.layers.things.addChild(box);
    block.standing.push(box);
    block.hills.push({ box, tiles: own.map(({ x, y }) => tileAt(t, x, y)), depth });
  });
  if (hills.length) {
    renewSoil(v);
    renewGroveSoil(v, t);
  }
  for (const { x, y } of tiles) drawPlants(v, t, block, x, y, depths.get(tileAt(t, x, y)));
  if (!block.edge) {
    block.edge = edgeOf(v, t, tiles);
    if (block.edge) {
      // From front to back, see edge.ts.
      block.edge.zIndex = -depthOf(v, t, block.x, block.y);
      v.layers.edge.addChild(block.edge);
    }
  }
  block.isDrawn = true;
  block.isStale = false;
  block.season = -1;
  tint(block, v.ground.place, seasonTint(t), landOf(t.map)?.colours);
  v.ground.layout = '';
  setAwake(block, block.isAwake);
}
function upload(v: View, cliffs: Cliffs) {
  if (cliffs.picture) cliffs.sheet = reliefSheet(v, cliffs.picture);
  cliffs.picture = undefined;
}
/** Adds those of these tiles that land.ts draws. */
function addFlat(v: View, t: Town, to: Container, tiles: Place[]) {
  const { isExact } = shapeOf(t);
  const flat = tiles.filter(({ x, y }) => isExact[tileAt(t, x, y)]).map(({ x, y }) => landTile(v, t, x, y));
  if (flat.length) to.addChild(landMesh(v, t, flat));
}

interface Place {
  x: number;
  y: number;
}
type Deep = Place & { depth: number };

/** Raised ground must also hide what stands or walks behind it, so that part of it is drawn once more between the
 * buildings, in bands. */
function hillsOf(v: View, t: Town, tiles: Deep[]) {
  const shape = shapeOf(t);
  const [left, right] = [pictureSide(v, 2), pictureSide(v, 3)];
  /** The depth of the nearest open ground that this tile hides. */
  const hidden = ({ x, y, depth }: Deep) => {
    const tile = tileAt(t, x, y);
    // The seats on the grass hide nobody: see theatreHeight().
    if (shape.theatre?.has(tile)) return -1;
    const top = topOf(shape, tile);
    // Near the edge of the map the paper must lie over it.
    // Level ground hides only the feet of who stands in a pit behind it.
    const deepest = shape.pit ? FLOOR_DEEP * PIT.floors : 0;
    if (!(top + deepest) || seenOn(t, x, y) < 1) return -1;
    for (let rows = 1; rows <= reachOf(top + deepest); rows++) {
      // Straight behind it, or half a tile to the left and to the right.
      const both = rows >> 1;
      for (const [dx, dy] of rows % 2 ? [left, right] : [[0, 0]]) {
        const nx = x + dx + both * (left[0] + right[0]);
        const ny = y + dy + both * (left[1] + right[1]);
        if (!inside(t, nx, ny)) continue;
        const other = tileAt(t, nx, ny);
        if (shape.theatre?.has(other)) continue;
        if (isOpenTo(t, other) && hides(top, lowOf(shape, other), rows)) return depth - rows;
      }
    }
    return -1;
  };
  return bandsOf(tiles, hidden);
}
/** Everywhere but in the rock somebody can stand: a home, a tree, people, a deer or a boat. */
const isOpenTo = (t: Town, tile: number) => t.map.terrain[tile] !== TERRAIN.mountain;
function roundsOf(v: View, t: Town, tiles: Place[]) {
  const { size } = t.map;
  const { level: height } = shapeOf(t);
  /** Does something lie flat on this tile that higher ground before it must cover? */
  const hasPictures = (x: number, y: number) => {
    const tile = tileAt(t, x, y);
    return (
      !!t.state.roads[tile] ||
      !!floorsOf(t)[tile] ||
      isWet(t.map.terrain[tile]) ||
      !!t.map.channel?.includes(tile)
    );
  };
  const rounds: Place[][] = [];
  const roundOf = new Map<number, number>();
  const behind = [pictureSide(v, 2), pictureSide(v, 3)];
  behind.push([behind[0][0] + behind[1][0], behind[0][1] + behind[1][1]]);
  for (const place of tiles) {
    const tile = place.y * size + place.x;
    let round = 0;
    for (const [dx, dy] of behind) {
      const other = (place.y + dy) * size + place.x + dx;
      const before = roundOf.get(other);
      if (before === undefined) continue;
      const covers = height[tile] > height[other] && hasPictures(place.x + dx, place.y + dy);
      round = Math.max(round, before + (covers ? 1 : 0));
    }
    roundOf.set(tile, round);
    rounds[round] ??= [];
    rounds[round].push(place);
  }
  return rounds;
}

// ---------- the season ----------
/** The colour of plants changes in so many steps in a month. */
const SEASON_STEPS = 24;
/** Reeds are dry between these places in the year. */
const REED_SLEEPS = 10.7;
const REED_WAKES = 2.7;
function tintBlocks(v: View, t: Town) {
  const { blocks, place } = v.ground;
  const colour = seasonTint(t);
  for (let i = 0; i < TINTED_AT_ONCE; i++) {
    v.ground.nextTint = (v.ground.nextTint + 1) % blocks.length;
    const block = blocks[v.ground.nextTint];
    if (block.isDrawn) tint(block, place, colour, landOf(t.map)?.colours);
  }
}
function tint(block: Block, place: number, colour: number, of?: GroundColours[]) {
  const season = Math.floor(place * SEASON_STEPS);
  if (block.season === season) return;
  block.season = season;
  const reed = place > REED_SLEEPS || place < REED_WAKES ? WINTER_REED : colour;
  for (const { sprite, isReed, dryness } of block.soft)
    sprite.tint = isReed ? reed : dryness === undefined ? colour : grassTint(place, dryness, of);
  dressForSeason(block, place);
}

// ---------- plants and trees ----------
function hidePlants(v: View, t: Town) {
  const flat = isFlat(v);
  // What the hand holds hides them too.
  const { sowing } = v.hints;
  const layout = `${t.revision}|${flat}|${[...(sowing?.sown.keys() ?? [])].join()}|${sowing?.clears.length ?? 0}|${sowing?.planted?.join() ?? ''}`;
  if (layout === v.ground.layout) return;
  v.ground.layout = layout;
  const sown = new Set([...(sowing?.sown.keys() ?? []), ...(sowing?.planted ?? [])]);
  for (const block of v.ground.blocks) {
    for (const { tile, sprite } of block.plants)
      sprite.visible =
        block.isAwake &&
        !t.buildingAt[tile] &&
        !pieceAt(t, tile) &&
        !isField(t, tile) &&
        !groveAt(t, tile) &&
        !sown.has(tile);
    for (const { sprite: tree, seen } of block.trees) tree.alpha = flat ? 0.4 * seen : seen;
  }
}

/** Small lights on the water come and go. */
export function drawGlints(v: View, now: number) {
  for (const block of v.ground.blocks) {
    if (!block.isAwake) continue;
    for (const { sprite: glint, start } of block.glints) {
      const p = (now / 2600 + start) % 1;
      glint.visible = p < 0.54;
      if (!glint.visible) continue;
      const size = p < 0.12 ? 0 : p < 0.24 ? 1 : p < 0.36 ? 2 : p < 0.46 ? 1 : 0;
      show(glint, `glint_${size}`);
      glint.pivot.x = [1, 3, 4][size];
    }
  }
}

/** Reeds move a little in the wind, and fish swim in a ring. */
export function drawMoving(v: View, now: number) {
  for (const block of v.ground.blocks) {
    if (!block.isAwake) continue;
    for (const { sprite: thing, frames: usual, time, start, other, bed } of block.moving) {
      const frames = other?.when() ? other.frames : usual;
      show(thing, frames[Math.floor(now / time + start) % frames.length]);
      if (bed) bed.visible = v.siteTool === 'landing';
    }
  }
}

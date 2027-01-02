// Everything on the map that somebody can ask about: who or what stands at this point of the screen, and where it is now.
// The rules know people and buildings. Trees, animals and the land are only in the picture.

import type { Container, Sprite } from 'pixi.js';
import { CROSSINGS } from '../data/crossings';
import { sidesOf } from '../data/footprint';
import { BUILDABLE, TERRAIN } from '../data/terrain';
import type { CardThing } from '../data/text/cards';
import { piecesOf, pieceTiles } from '../sim/beautyLayout';
import { crossingsOf } from '../sim/crossingLine';
import { drained } from '../sim/ditches';
import { cutAt, dug } from '../sim/ditchLine';
import { inside, neighbours, tileAt, tilesIn, xyOf } from '../sim/ground';
import { groveAt } from '../sim/groveLand';
import { oreAt } from '../sim/ironworks';
import { fieldAt, hasPits, isPit } from '../sim/pitLand';
import { rankOf } from '../sim/rank';
import { ruinAt, ruinsOf } from '../sim/ruins';
import type { Town } from '../sim/town';
import type { CouncilMember, MapDef } from '../sim/types';
import { wallsOf } from '../sim/war/wallLine';
import { aqueductUnder } from './aqueducts';
import { heightOf, isSolidAt } from './art';
import { covers, footOf, groundNow, tallness } from './buildings';
import {
  groundAt,
  isOnScreen,
  LEVEL,
  middleOf,
  type Point,
  project,
  type Rect,
  screenRect,
  TILE_X,
  TILE_Y,
  toPicture,
} from './camera';
import { standingStones } from './councilStones';
import { coverAt } from './covered';
import { landOf } from './lands';
import type { Creature } from './life';
import { isFlat } from './plans';
import { placeOfStone } from './scenery';
import type { View } from './view';

export type Met =
  /** "tile" is the arch of an aqueduct that was asked: its tower may stand far away. */
  | { is: 'person' | 'building' | 'piece' | 'crossing' | 'wall' | 'ruin'; id: number; tile?: number }
  /** "key" is its own name in the picture, "tile" the place of what cannot walk, "member" whose name a stone carries. */
  | { is: 'thing'; what: CardThing; key: string; tile?: number; member?: CouncilMember };

export const isSame = (a: Met, b: Met) =>
  a.is === 'thing' ? b.is === 'thing' && a.key === b.key : b.is === a.is && b.id === a.id;

/** Where it is in the picture. "face" is the point to look at. */
export interface Place {
  rect: Rect;
  face: Point;
}

// ---------- animals and those who work beside a building ----------
const BEASTS: Record<string, CardThing> = {
  deer: 'deer',
  stag: 'deer',
  boar: 'boar',
  goat: 'goat',
  hare: 'hare',
  heron: 'heron',
  duck: 'duck',
  dog: 'dog',
  sheep: 'sheep',
  shorn: 'sheep',
  pig: 'pig',
};
/** These people belong to a building of the rules, and are asked with it. */
const CREW = /^(?:crew|herder|bucket) (\d+)/;
/** Who and what belongs to a visit stands beside a building, and has a card of its own: see visit.ts. */
const VISIT = /^crew \d+ (snake\w*|harbour\w*|wolf\w*|brewer|beerMule|poet)/;
const FAMILY = /^(?:tent|family) (\d+)/;
/** So many pixels beside an animal still mean the animal. */
const NEAR = [0, -5, 5];
/** So many pixels around the driver of a cart, as in people.ts. */
const AT_CART = 18;
const CREATURE = { wide: 17, high: 30, face: 10 };

function metCreature(t: Town, key: string, { pose }: Creature): Met | undefined {
  const visitor = VISIT.exec(key)?.[1] as CardThing | undefined;
  if (visitor) return { is: 'thing', what: visitor, key };
  const crew = Number(CREW.exec(key)?.[1]);
  const what = BEASTS[/^P([a-z]+)_/.exec(pose)?.[1] ?? ''] ?? landOf(t.map)?.thingOf(pose);
  if (what === 'goat' && key.startsWith('yard')) return { is: 'thing', what: 'yardGoat', key };
  if (what) return { is: 'thing', what, key };
  if (t.bld(crew)) return { is: 'building', id: crew };
  const family = Number(FAMILY.exec(key)?.[1]);
  return ruinsOf(t).some(({ id }) => id === family) ? { is: 'ruin', id: family } : undefined;
}
function creatureUnder(v: View, t: Town, [px, py]: Point): Met | undefined {
  let best: { met: Met; depth: number } | undefined;
  for (const [key, one] of v.life.creatures) {
    const { body, pose } = one;
    const [dx, dy] = [px - body.x, py - body.y];
    if (Math.abs(dx) > 40 || dy > 20 || dy < -60 || body.alpha < 0.2) continue;
    if (best && best.depth > body.zIndex) continue;
    if (!NEAR.some((a) => NEAR.some((b) => isSolidAt(pose, dx + a, dy + b)))) continue;
    const met = metCreature(t, key, one);
    if (met) best = { met, depth: body.zIndex };
  }
  return best?.met;
}

// ---------- trees and rocks ----------
const TREES: Record<string, CardThing> = {
  oak: 'oak',
  youngoak: 'oak',
  grove: 'oak',
  pine: 'pine',
  youngpine: 'pine',
  pinegrove: 'pine',
  olive: 'olive',
  macchia: 'olive',
  cypress: 'cypress',
};
interface Tree {
  met: Met;
  name: string;
  sprite: Sprite;
}
/** All trees on the screen, the front ones first. */
function treesInSight(v: View, t: Town): Tree[] {
  const screen = screenRect(v);
  return v.ground.blocks
    .filter((block) => block.isAwake && isOnScreen(screen, block.bounds))
    .flatMap(({ seasonal }) => seasonal)
    .flatMap(({ sprite, name = '', what: own }): Tree[] => {
      const what = own ?? TREES[name.split('_')[0]] ?? landOf(t.map)?.thingOf(name);
      return what ? [{ met: { is: 'thing', what, key: `tree ${sprite.x} ${sprite.y}` }, name, sprite }] : [];
    })
    .sort((a, b) => b.sprite.zIndex - a.sprite.zIndex);
}
const treeUnder = (v: View, t: Town, [px, py]: Point) =>
  treesInSight(v, t).find(({ name, sprite }) => isSolidAt(name, px - sprite.x, py - sprite.y));
function placeOfTree({ name, sprite: { x, y } }: Tree): Place {
  const high = heightOf(name);
  // Four trees that grow together are one picture.
  const wide = name.startsWith('nedge') ? 130 : /grove|macchia/.test(name) ? 90 : 34;
  return { rect: around([x, y], wide, high, 8), face: [x, y - high / 2] };
}

// ---------- the land ----------
/** A hill is ground that lies this many levels above the lowest one. */
const HILL = 2;
const LAND: Partial<Record<number, CardThing>> = {
  [TERRAIN.sea]: 'sea',
  [TERRAIN.ford]: 'ford',
  [TERRAIN.mountain]: 'mountain',
  [TERRAIN.meadow]: 'meadow',
  [TERRAIN.clay]: 'clay',
  [TERRAIN.rock]: 'rocks',
  [TERRAIN.marsh]: 'reeds',
};
/** The stone with the rank, past the gate. */
function isAtStone(v: View, t: Town, px: number, py: number) {
  if (!rankOf(t)) return false;
  const [x, y] = project(v, t, ...placeOfStone(v, t), groundAt(t, ...xyOf(t, t.map.start[1])));
  return Math.abs(px - x) < 14 && py < y + 6 && py > y - 34;
}
/** The small stones at the works of the council. They stand on the ground of a building, so they are asked before it. */
function councilStoneUnder(v: View, t: Town, [px, py]: Point): Met | undefined {
  if (!t.state.freePlay?.council?.stones.length) return undefined;
  for (const { name, tile, x, y } of standingStones(v, t)) {
    const [cx, cy] = project(v, t, x, y, t.map.height[tile] * LEVEL);
    if (!NEAR.some((a) => NEAR.some((b) => isSolidAt(name, px - cx + a, py - cy + b)))) continue;
    const member = name.split('_')[1] as CouncilMember;
    return { is: 'thing', what: 'councilStone', key: `stone ${member} ${x} ${y}`, tile, member };
  }
  return undefined;
}
/** A ditch, the place where it takes its water, a trough, and land that was a marsh. */
function fieldWaterAt(t: Town, tile: number): Met | undefined {
  const cut = cutAt(t, tile);
  if (cut) return { is: 'thing', what: cut.i ? 'ditch' : 'intake', key: `ditch ${cut.line.tiles[0]}`, tile };
  if (dug(t, tile)) return { is: 'thing', what: 'fieldTrough', key: `trough ${tile}`, tile };
  return drained(t, tile) ? { is: 'thing', what: 'drainedLand', key: 'drained', tile } : undefined;
}
function landAt(t: Town, tile: number): Met | undefined {
  const grove = groveAt(t, tile);
  if (grove)
    return {
      is: 'thing',
      what: grove.plant === 'vine' ? 'vineRow' : 'oliveTree',
      key: `grove ${tile}`,
      tile,
    };
  const [x, y] = xyOf(t, tile);
  const [startX, startY] = xyOf(t, t.map.start[1]);
  if (Math.abs(x - startX) <= 1 && Math.abs(y - startY) <= 1)
    return { is: 'thing', what: 'gate', key: 'gate', tile: t.map.start[1] };
  if (t.state.roads[tile]) return undefined;
  const fields = fieldWaterAt(t, tile);
  if (fields) return fields;
  const ore = oreAt(t, tile);
  if (ore) return { is: 'thing', what: 'ironOre', key: `ironOre ${ore.id}`, tile };
  const field = hasPits(t) ? fieldAt(t.map, tile) : undefined;
  if (field) {
    // The whole field is one thing, and so is its pit.
    const what = isPit(t, tile) ? 'pit' : 'rockField';
    return { is: 'thing', what, key: `${what} ${field.id}`, tile };
  }
  const what = waterAt(t, tile) ?? LAND[t.map.terrain[tile]];
  // One river is one thing, wherever you ask it.
  if (what && !isBuildable(t, tile)) return { is: 'thing', what, key: what, tile };
  const ground = what ?? (t.map.height[tile] >= HILL ? 'hill' : 'ground');
  // But no two places for a house are the same.
  return { is: 'thing', what: ground, key: `${ground} ${tile}`, tile };
}
export const isBuildable = (t: Town, tile: number) =>
  BUILDABLE.includes(t.map.terrain[tile]) || t.map.terrain[tile] === TERRAIN.farmland;

// ---------- what kind of water ----------
/** Water that has so many tiles of water around it on each side is no river, and so near to it there is still the lake. */
const OPEN_WATER = 3;
const SHORE = 5;
/** By the heights: a cleared tree makes another map, with the same water. */
const lakes = new WeakMap<MapDef['height'], Set<number>>();
/** The tiles of all lakes: the wide water, and its bays. */
function lakeOf(t: Town): Set<number> {
  const known = lakes.get(t.map.height);
  if (known) return known;
  const { terrain, size } = t.map;
  const isWater = (tile: number) => terrain[tile] === TERRAIN.water || terrain[tile] === TERRAIN.fish;
  const wide = OPEN_WATER * 2 + 1;
  const open = [...terrain.keys()].flatMap((tile) => {
    const [x, y] = [(tile % size) - OPEN_WATER, Math.floor(tile / size) - OPEN_WATER];
    const isInside = inside(t, x, y) && inside(t, x + wide - 1, y + wide - 1);
    return isInside && tilesIn(t, x, y, wide).every(isWater) ? [tile] : [];
  });
  const steps = new Map(open.map((tile) => [tile, 0]));
  // The map grows while we walk to the shore.
  for (const [tile, far] of steps)
    if (far < SHORE)
      for (const next of neighbours(t, tile)) if (isWater(next) && !steps.has(next)) steps.set(next, far + 1);
  const lake = new Set(steps.keys());
  lakes.set(t.map.height, lake);
  return lake;
}
function waterAt(t: Town, tile: number): CardThing | undefined {
  const { terrain, height } = t.map;
  if (terrain[tile] !== TERRAIN.water && terrain[tile] !== TERRAIN.fish) return undefined;
  const beside = neighbours(t, tile);
  if (beside.some((next) => terrain[next] === TERRAIN.water && height[next] !== height[tile])) return 'falls';
  if (lakeOf(t).has(tile)) return 'lake';
  // Fish in the sea are still in the sea.
  const isSalt = terrain[tile] === TERRAIN.fish && beside.some((next) => terrain[next] === TERRAIN.sea);
  return isSalt ? 'sea' : 'river';
}

// ---------- the two questions ----------
/** So many pixels of the screen beside something still mean it: a goat is small, and it moves. */
const MISSES = [12, 24];
const ROUND: Point[] = [
  [0, 1],
  [1, 0],
  [-1, 0],
  [0, -1],
];
/** Who or what is at this point of the screen, or else close to it. "isWanted" is false for what has no card. */
export function metAt(
  v: View,
  t: Town,
  screenX: number,
  screenY: number,
  isWanted: (met: Met) => boolean,
): Met | undefined {
  const points = [...MISSES.flatMap((far) => ROUND.map(([x, y]) => [screenX + x * far, screenY + y * far]))];
  const exact = metOn(v, t, screenX, screenY);
  const isGround = exact?.is === 'thing' && GROUND.includes(exact.what);
  if (exact && !isGround && isWanted(exact)) return exact;
  for (const [x, y] of points) {
    const met = metOn(v, t, x, y);
    // Beside a house you may want to build. Beside somebody who walks you only missed him.
    const isMoving = met?.is === 'person' || (met?.is === 'thing' && v.life.creatures.has(met.key));
    const isPlain = met?.is === 'thing' && GROUND.includes(met.what);
    if (met && isWanted(met) && (isMoving || (!isGround && !isPlain))) return met;
  }
  return exact && isWanted(exact) ? exact : undefined;
}
/** On these you can build, so what lies there matters more than what stands beside it. */
const GROUND: CardThing[] = ['ground', 'hill', 'meadow', 'rockField', 'ironOre'];
/** A cart that is home hands over its load, and is gone for the rules already. Then its building is asked. */
function doorOfLastCart(v: View, t: Town, [px, py]: Point): number | undefined {
  for (const [id, { box, trip }] of v.figures) {
    const isNear = Math.hypot(box.x - px, box.y - py + 14) < AT_CART;
    if (trip?.stop?.kind === 'home' && isNear && box.parent && !t.state.walkers.some((w) => w.id === id))
      return trip.stop.door.id;
  }
  return undefined;
}
/** People and animals come before what stands behind them. */
function metOn(v: View, t: Town, screenX: number, screenY: number): Met | undefined {
  const walker = v.walkerUnder(t, screenX, screenY);
  if (walker) return { is: 'person', id: walker.id };
  const { x, y } = toPicture(v, screenX, screenY);
  const door = doorOfLastCart(v, t, [x, y]);
  if (door) return { is: 'building', id: door };
  const creature = isFlat(v) ? undefined : creatureUnder(v, t, [x, y]);
  if (creature) return creature;
  const stone = isFlat(v) ? undefined : councilStoneUnder(v, t, [x, y]);
  if (stone) return stone;
  const b = v.buildingUnder(t, screenX, screenY);
  const tree = isFlat(v) ? undefined : treeUnder(v, t, [x, y]);
  const isCovered = coverAt(v, t, { x, y });
  // A tree may stand before a house, and a hill before both.
  const depth = tree?.sprite.zIndex ?? 0;
  if (tree && !isCovered(depth, 0) && (!b || depth > (v.buildings.get(b.id)?.depth ?? 0))) return tree.met;
  if (b?.kind === 'aqueduct') {
    // Its tower may stand far from the arch that was asked. Whoever asks the tower sees the tower.
    const arch = aqueductUnder(v, t, screenX, screenY);
    return { is: 'building', id: b.id, ...(arch?.id === b.id && { tile: tileAt(t, arch.x, arch.y) }) };
  }
  if (b) return { is: 'building', id: b.id };
  const tile = v.tileUnder(t, screenX, screenY);
  if (isAtStone(v, t, x, y)) return { is: 'thing', what: 'stone', key: 'stone', tile: t.map.start[1] };
  const ruin = tile < 0 ? undefined : ruinAt(t, tile);
  if (ruin) return { is: 'ruin', id: ruin.id };
  const piece = v.pieceUnder(t, screenX, screenY);
  if (piece) return { is: 'piece', id: piece.id };
  const wall = v.wallUnder(t, screenX, screenY);
  if (wall) return { is: 'wall', id: wall.id };
  const crossing = v.crossingUnder(t, screenX, screenY);
  if (crossing) return { is: 'crossing', id: crossing.id };
  return tile < 0 ? undefined : landAt(t, tile);
}

/** Roofs and trees between us and somebody. In his picture they step aside. */
export function hiders(v: View, t: Town, met: Met, [x, y]: Point): Container[] {
  const body = met.is === 'person' ? v.figures.get(met.id)?.box : undefined;
  const depth = body?.zIndex ?? (met.is === 'thing' ? v.life.creatures.get(met.key)?.body.zIndex : undefined);
  if (depth === undefined) return [];
  const roofs = t.state.blds.flatMap((b) => {
    const picture = v.buildings.get(b.id);
    if (!picture || picture.depth <= depth) return [];
    const ground = groundNow(v, b);
    // A little more than the building: his whole picture must be free.
    const wider = typeof ground === 'number' ? ground + 0.5 : ([ground[0] + 0.5, ground[1] + 0.5] as const);
    return covers(picture.foot, wider, picture.high, x, y) ? [picture.box] : [];
  });
  const trees = treesInSight(v, t)
    .filter(({ sprite }) => sprite.zIndex > depth)
    .filter((tree) => {
      const { left, right, top, bottom } = placeOfTree(tree).rect;
      return x > left && x < right && y > top && y < bottom;
    });
  return [...roofs, ...trees.map(({ sprite }) => sprite)];
}

const around = ([x, y]: Point, wide: number, up: number, down = 4): Rect => ({
  left: x - wide,
  right: x + wide,
  top: y - up,
  bottom: y + down,
});
/** Where it is now. Undefined if it is gone: a person went home, a house was pulled down. */
export function placeOf(v: View, t: Town, met: Met): Place | undefined {
  switch (met.is) {
    case 'person':
      return placeOfPerson(v, met.id);
    case 'building':
    case 'ruin': {
      const b = met.is === 'ruin' ? ruinsOf(t).find(({ id }) => id === met.id) : t.bld(met.id);
      if (!b) return undefined;
      // An aqueduct is long: here is the part of it that was asked.
      if (b.kind === 'aqueduct' && met.tile !== undefined && t.buildingAt[met.tile] !== b.id)
        return roundPoints([middleOf(v, t, met.tile)], 90);
      const foot = footOf(v, t, b);
      const size = (sidesOf(b)[0] + sidesOf(b)[1]) / 2;
      const high = met.is === 'ruin' ? 30 : tallness(v, t, t.bld(met.id)!);
      return {
        rect: around(foot, size * TILE_X, Math.max(size * TILE_Y, high), size * TILE_Y),
        // The door, the people and the work are below. Above is only a roof.
        face: [foot[0], foot[1] - high * 0.3],
      };
    }
    case 'piece': {
      const piece = piecesOf(t).find(({ id }) => id === met.id);
      if (!piece) return undefined;
      const tiles = pieceTiles(t, piece).map((tile) => middleOf(v, t, tile));
      return roundPoints(tiles, 34);
    }
    case 'wall': {
      const w = wallsOf(t).find(({ id }) => id === met.id);
      return (
        w &&
        roundPoints(
          w.tiles.map((tile) => middleOf(v, t, tile)),
          60,
        )
      );
    }
    case 'crossing': {
      const c = crossingsOf(t).find(({ id }) => id === met.id);
      if (!c) return undefined;
      // The deck of a high bridge is far above the water, and people walk there.
      const up = CROSSINGS[c.kind].levels * LEVEL;
      const { rect, face } = roundPoints([middleOf(v, t, c.from), middleOf(v, t, c.to)], 30 + up);
      return { rect, face: [face[0], (rect.top + rect.bottom - up) / 2] };
    }
    case 'thing': {
      if (met.tile !== undefined)
        return roundPoints([middleOf(v, t, met.tile)], met.what === 'gate' ? 70 : 20);
      const body = v.life.creatures.get(met.key)?.body;
      if (!body) {
        const tree = treesInSight(v, t).find((one) => isSame(one.met, met));
        return tree && placeOfTree(tree);
      }
      const { wide, high, face } = CREATURE;
      return { rect: around([body.x, body.y], wide, high), face: [body.x, body.y - face] };
    }
  }
}
function placeOfPerson(v: View, id: number): Place | undefined {
  const figure = v.figures.get(id);
  // Who walks outside the screen has no place in the picture.
  if (!figure?.box.visible || !figure.box.parent) return undefined;
  const { x, y } = figure.box;
  const isLarge = figure.parts.length > 1 || /boat|barge/.test(figure.role);
  return isLarge
    ? { rect: around([x, y], 56, 52, 24), face: [x, y - 14] }
    : { rect: around([x, y], 16, 46), face: [x, y - 21] };
}
function roundPoints(points: Point[], high: number): Place {
  const [across, down] = [points.map(([x]) => x), points.map(([, y]) => y)];
  const rect = {
    left: Math.min(...across) - TILE_X,
    right: Math.max(...across) + TILE_X,
    top: Math.min(...down) - Math.max(TILE_Y, high),
    bottom: Math.max(...down) + TILE_Y,
  };
  return { rect, face: [(rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2] };
}

/** The same part of the picture, on the screen. */
export function onScreen(v: View, { left, right, top, bottom }: Rect): Rect {
  const { x, y, scale } = v.world;
  return {
    left: x + left * scale.x,
    right: x + right * scale.x,
    top: y + top * scale.y,
    bottom: y + bottom * scale.y,
  };
}

// What stands on the ground and is no building: trees, rocks, plants, reeds, small gardens, the old channel, the gate
// and the ready water tower of the test maps. All of it belongs to one block of the ground.

import { type Container, Graphics, Sprite } from 'pixi.js';
import { BUILDINGS } from '../data/buildings';
import { tileHash } from '../data/hash';
import { TREES } from '../data/land';
import { COLOURS, MOTION } from '../data/look';
import { waves } from '../data/maps/shape';
import { PLANTS, type PlantKind } from '../data/plants';
import { BUILDABLE, TERRAIN, TREE } from '../data/terrain';
import type { CardThing } from '../data/text/cards';
import { pieceAt } from '../sim/beautyLayout';
import { inside, neighbours, tileAt, xyOf } from '../sim/ground';
import { waterNow } from '../sim/irrigation';
import { treeAge } from '../sim/land';
import { fishGrounds } from '../sim/landing';
import { hasPits } from '../sim/pitLand';
import { stoneAt } from '../sim/quarry';
import { rankOf } from '../sim/rank';
import { countsFish, isThin } from '../sim/shore';
import type { Town } from '../sim/town';
import { isBelowLine } from './aqueductPlan';
import { show, sprite } from './art';
import { depthOf, isHidden, LEVEL, middleOf, project, TILE_X, TILE_Y, turned } from './camera';
import { standingStones } from './councilStones';
import { cutsOf, dryStep, troughsOf } from './ditchLook';
import { seenOn } from './edge';
import type { Block } from './ground';
import { shapeOf, surfaceAt } from './height';
import { type FarLand, landOf } from './lands';
import { drynessAt, isWet, MOOD_COUNT, MOODS, moodsOf } from './moods';
import { rockNumber } from './rockKinds';
import { MIST_FRAMES } from './standin';
import { pictureSide } from './tiles';
import { lyingTrees } from './timber';
import type { View } from './view';

/** The pictures of a tree from the day it is cut, each with the months after which it begins. */
const AGES = [
  ['felled', 0],
  ['stump', 1],
  ['shoot', 10],
  ['young', 34],
  ['old', TREES.growsIn],
] as const;
export type TreeStage = (typeof AGES)[number][0];
export function treeStage(t: Town, tile: number): TreeStage {
  if (lyingTrees(t).has(tile)) return 'felled';
  const months = treeAge(t, tile) ?? TREES.growsIn;
  return AGES.filter(([, from]) => months >= from).at(-1)?.[0] ?? 'felled';
}

/** A thing that looks different in some months, and the picture for a place in the year. */
type Lying = NonNullable<ReturnType<FarLand['lyingAt']>>;
interface Seasonal {
  sprite: Sprite;
  shade?: Sprite;
  /** Nothing in the months in which it is not there. */
  nameAt: (place: number) => string | undefined;
  name?: string;
  /** Its card, where the picture alone does not tell. */
  what?: CardThing;
}

export interface Scenery {
  /** Everything that stands between the buildings. */
  standing: Container[];
  /** Small plants, hidden when a building stands on them. */
  plants: { tile: number; sprite: Sprite }[];
  seasonal: Seasonal[];
  /** Trees, and how clear each of them is: near the edge of the map they go into the paper. */
  trees: { sprite: Sprite; seen: number }[];
  glints: { sprite: Sprite; start: number }[];
  /** Reeds and fish: pictures in a row that repeats. */
  moving: {
    sprite: Sprite;
    frames: string[];
    time: number;
    start: number;
    /** Other pictures, as long as this is true. */
    other?: { frames: string[]; when: () => boolean };
    /** Pale water below the fish, while a landing is in the hand. */
    bed?: Graphics;
  }[];
}
export const newScenery = (): Scenery => ({
  standing: [],
  plants: [],
  seasonal: [],
  trees: [],
  glints: [],
  moving: [],
});

const channelOf = (t: Town) => t.map.channel ?? [];
/** Water runs in the old channel after the first stage of the conduit. */
export const isChannelWet = (t: Town) =>
  t.state.blds.some((b) => b.kind === 'conduit' && (b.work?.done ?? 0) >= 1);

/** Everything on one tile. */
export function drawScenery(v: View, t: Town, block: Block, x: number, y: number) {
  const tile = tileAt(t, x, y);
  const terrain = t.map.terrain[tile];
  const chance = tileHash(x + 91, y + 17);
  const channel = channelOf(t).indexOf(tile);

  const seen = seenOn(t, x, y);
  if (isWet(terrain)) drawWater(v, t, block, x, y, seen);
  if (isBelowLine(t, tile)) return;
  if (terrain === TERRAIN.wood) drawTree(v, t, block, x, y, seen);
  if (terrain === TERRAIN.rock) drawRock(v, t, block, x, y, seen);
  if (terrain === TERRAIN.mountain) drawPines(v, t, block, x, y);
  // On a marsh that dries fewer reeds stand each season.
  if (terrain === TERRAIN.marsh && !cutsOf(t).has(tile))
    drawReeds(v, t, block, x, y, seen, chance % 5 < 2 && chance % 3 >= dryStep(t, tile) ? 1 : 0);

  if (channel >= 0 && !t.state.roads[tile] && !shapeOf(t).climbs[tile]) drawChannel(v, t, block, channel);
  if (troughsOf(t).includes(tile)) drawTrough(v, t, block, tile);
  const garden = v.ground.gardens[tile];
  if (garden) drawGarden(v, t, block, tile, garden - 1);
  const lying = landOf(t.map)?.lyingAt(v, t, x, y);
  if (lying) drawLying(v, t, block, x, y, seen, lying);
  drawLandmarks(v, t, block, tile);
}

/** Rain in the ruts of the north has the colour of the other water there, and ice has its own. */
const tintOf = (name?: string) => (name?.startsWith('npool_1') ? 0xd8dcc2 : 0xffffff);
/** In the north: logs over wet ground, rain in the ruts, fallen leaves. */
function drawLying(
  v: View,
  t: Town,
  block: Block,
  x: number,
  y: number,
  seen: number,
  { nameAt, aside }: Lying,
) {
  const tile = tileAt(t, x, y);
  const up = t.map.height[tile] * LEVEL;
  const [cx, cy] = project(v, t, x + 0.5 + aside[0], y + 0.5 + aside[1], up).map(Math.round);
  const name = nameAt(v.ground.place);
  const thing = name ? sprite(name, cx, cy) : new Sprite();
  thing.position.set(cx, cy);
  thing.renderable = !!name;
  thing.alpha = seen;
  thing.tint = tintOf(name);
  block.box.addChild(thing);
  block.plants.push({ tile, sprite: thing });
  block.seasonal.push({ sprite: thing, nameAt, name });
}

/** What comes over the cliffs: small plants, and the channel where it goes down. "depth" is given on ground that hides something. */
export function drawPlants(v: View, t: Town, block: Block, x: number, y: number, depth?: number) {
  const tile = tileAt(t, x, y);
  const terrain = t.map.terrain[tile];
  if (isWet(terrain)) drawMist(v, t, block, x, y);
  if (t.state.roads[tile] || isBelowLine(t, tile) || cutsOf(t).has(tile)) return;
  const channel = channelOf(t).indexOf(tile);
  if (channel >= 0) {
    const isOver =
      shapeOf(t).climbs[tile] && !isHidden(v, t, x + 0.5, y + 0.5, surfaceAt(t, x + 0.5, y + 0.5) + 2);
    if (isOver) drawChannel(v, t, block, channel);
    if (depth !== undefined) drawChannel(v, t, block, channel, depth + 0.05);
  } else if (
    !v.ground.gardens[tile] &&
    seenOn(t, x, y) > 0.25 &&
    (BUILDABLE.includes(terrain) || terrain === TERRAIN.wood)
  )
    drawPlant(v, t, block, tile, depth === undefined ? undefined : depth + 0.1);
}

/** Mist at the foot of water that falls towards us. Behind an edge nobody sees the foot. */
function drawMist(v: View, t: Town, block: Block, x: number, y: number) {
  const { height, terrain } = t.map;
  const tile = tileAt(t, x, y);
  for (const k of [0, 1]) {
    const [dx, dy] = pictureSide(v, k);
    if (!inside(t, x + dx, y + dy)) continue;
    const next = tileAt(t, x + dx, y + dy);
    const levels = height[tile] - height[next];
    if (levels < 1 || !isWet(terrain[next])) continue;
    const [px, py] = [x + 0.5 + dx * 0.86, y + 0.5 + dy * 0.86];
    const [cx, cy] = project(v, t, px, py, height[next] * LEVEL).map(Math.round);
    const frames = Array.from({ length: MIST_FRAMES }, (_, n) => `mist_${Math.min(3, levels)}_${n}`);
    const mist = sprite(frames[0], cx, cy);
    mist.alpha = seenOn(t, x, y);
    addStanding(v, block, mist, depthOf(v, t, px, py) + 0.4);
    block.moving.push({ sprite: mist, frames, time: MOTION.mist, start: tileHash(x, y) % MIST_FRAMES });
  }
}

// ---------- trees ----------
type Kind = 'oak' | 'pine' | 'olive' | 'cypress' | 'fruit';

const OTHER: Kind[] = ['olive', 'olive', 'cypress', 'olive'];
const ALONE: Kind[] = ['fruit', 'oak', 'fruit', 'cypress', 'pine'];
/** Trees of one kind stand together. A tree that stands alone may bear fruit. */
function treeKind(t: Town, x: number, y: number): Kind {
  // There every tree is good wood, as an oak is. Which one it is says tree() in northLand.ts.
  if (landOf(t.map)) return 'oak';
  const tile = tileAt(t, x, y);
  const chance = tileHash(x + 91, y + 17);
  const noted = t.map.trees?.[tile];
  const isAlone = neighbours(t, tile).every((next) => t.map.terrain[next] !== TERRAIN.wood);
  if (noted === TREE.oak) return 'oak';
  if (noted === TREE.pine) return 'pine';
  if (noted) return isAlone ? 'fruit' : OTHER[chance % OTHER.length];
  if (isAlone) return ALONE[chance % ALONE.length];
  const zone = waves(x, y, 7, 61);
  if (zone > 0.3) return 'pine';
  return zone < -0.42 ? OTHER[chance % OTHER.length] : 'oak';
}

/** Olives, cypresses and fruit trees make one mixed group. */
const isLike = (a: Kind, b: Kind) => a === b || ![a, b].some((kind) => kind === 'oak' || kind === 'pine');

/** Four old trees on one level grow together. Each group belongs to the tile with even numbers. */
function isGrove(t: Town, x: number, y: number) {
  const [left, top] = [x & ~1, y & ~1];
  const first = tileAt(t, left, top);
  if (tileHash(left + 3, top) % 5 === 0) return false;
  const kind = treeKind(t, left, top);
  return [0, 1, 2, 3].every((i) => {
    const [tx, ty] = [left + (i % 2), top + (i >> 1)];
    if (!inside(t, tx, ty)) return false;
    const tile = tileAt(t, tx, ty);
    const isSame = t.map.terrain[tile] === TERRAIN.wood && t.map.height[tile] === t.map.height[first];
    if (edgeAt(t, tx, ty)) return false;
    return isSame && treeStage(t, tile) === 'old' && isLike(treeKind(t, tx, ty), kind);
  });
}

const edgeAt = (t: Town, x: number, y: number) =>
  landOf(t.map)?.edgeOfWood(
    t,
    x,
    y,
    (tile) => t.map.terrain[tile] === TERRAIN.wood && treeStage(t, tile) === 'old' && !isBelowLine(t, tile),
  );

/** Oaks turn brown in autumn, stand bare in winter and are green again in spring. Not all on one day. */
function oakLook(place: number, own: number) {
  if (place >= 11 + own * 0.7 || place < 2.7 + own * 0.8) return 3;
  return place > 9.2 + own * 1.1 ? 2 : 1;
}
/** The time when nearly all trees stand bare. */
export const hasNoLeaves = (place: number) => place >= 11.3 || place < 3;
/** Almond and apple: flowers, leaves, fruit, bare. The almond is the first. */
export function fruitLook(place: number, own: number, variant: number) {
  const early = variant ? 0.9 : 0;
  if (place > 1.5 + early + own * 0.4 && place < 2.9 + early + own * 0.3) return 1;
  if (place >= 2.9 + early && place < 7.3 + own * 0.4) return 2;
  return place >= 7.3 && place < 10 + own * 0.8 ? 3 : 4;
}

/** A tree whose trunk is hidden to this height shows only a tuft of leaves. */
const TRUNK = 26;
/** Near the edge of the map the paper lies over the ground behind a hill, so there even half a tree hangs in the air. */
const TREE_AT_EDGE = 60;
/** A single tree does not stand on the paper. A wood may fade away there. */
const ALONE_FROM = 0.6;
function drawTree(v: View, t: Town, block: Block, x: number, y: number, seen: number) {
  if (seen < 1) {
    const hasWoodBeside = neighbours(t, tileAt(t, x, y)).some((next) => t.map.terrain[next] === TERRAIN.wood);
    if (seen < ALONE_FROM && !hasWoodBeside) return;
    if (isHidden(v, t, x + 0.5, y + 0.5, t.map.height[tileAt(t, x, y)] * LEVEL + TREE_AT_EDGE)) return;
  }
  const { kind, own, variant, shift, isPine } = treeOf(t, x, y);
  const age = treeStage(t, tileAt(t, x, y));
  const add = (nameAt: (place: number) => string, px: number, py: number, what?: CardThing) => {
    const name = nameAt(v.ground.place);
    const { thing, shade } = stand(v, t, block, name, px, py);
    block.trees.push({ sprite: thing, seen });
    block.soft.push({ sprite: thing });
    block.seasonal.push({ sprite: thing, shade, nameAt, name, what });
  };
  const far = landOf(t.map);
  const tree = far?.tree(t, x, y);
  const edge = edgeAt(t, x, y);
  if (far && edge) {
    // The whole edge belongs to its first tile.
    if (x !== edge.left || y !== edge.top) return;
    const side = (edge.side + v.turn) % 4;
    add((p) => `nedge_${far.look(p, own)}_${edge.variant}_${side}`, x + 1.5, y + 1.5);
    return;
  }
  if (isGrove(t, x, y)) {
    if (x % 2 || y % 2) return;
    if (far && tree) {
      add(
        (p) => `ngrove_${far.look(p, own)}_${far.grove(tree)}_0`,
        x + 1 + shift(8, 0.03),
        y + 1 + shift(12, 0.03),
      );
      return;
    }
    const group = woodVariant(x >> 1, y >> 1);
    const nameAt = (p: number) => {
      if (kind === 'oak') return `grove_${oakLook(p, own)}_${group}_0`;
      return `${kind === 'pine' ? 'pinegrove' : 'macchia'}_1_${group}_0`;
    };
    add(nameAt, x + 1 + shift(8, 0.03), y + 1 + shift(12, 0.03));
    return;
  }
  const stem = isPine ? 1 : 0;
  const place = treeOf(t, x, y);
  if (far && tree) {
    const isGrown = age === 'young' || age === 'old';
    add(
      (p) => far.treeName(tree, age, far.look(p, own), variant),
      place.x,
      place.y,
      isGrown ? far.cardOf(tree) : undefined,
    );
    return;
  }
  if (hasPits(t) && age !== 'old') {
    drawCut(age, add, place, own);
    return;
  }
  const nameAt = (p: number) => {
    if (age === 'felled') return `stump_2_${stem}_0`;
    if (age === 'stump') return `stump_1_${stem}_0`;
    if (age === 'shoot') return `shoot_${isPine || oakLook(p, own) === 1 ? 1 : 2}_${stem}_0`;
    if (age === 'young') return isPine ? 'youngpine_1_0_0' : `youngoak_${oakLook(p, own)}_0_0`;
    return grownTree(kind, p, own, variant);
  };
  add(nameAt, place.x, place.y);
}
const grownTree = (kind: Kind, p: number, own: number, variant: number) => {
  if (kind === 'oak') return `oak_${oakLook(p, own)}_${variant}_0`;
  return kind === 'fruit' ? `fruit_${fruitLook(p, own, variant)}_${variant}_0` : `${kind}_1_${variant}_0`;
};
// The front row runs along a map diagonal. Pair neighbours along both
// diagonals so that a turn never puts a row of identical trunks in front.
// Change the first tree in each patch, keeping that choice in every season.
function woodVariant(x: number, y: number) {
  return (x ^ tileHash((x + y) >> 2, (x - y) >> 2)) & 1;
}
/** What stands on a tile of wood, and where exactly. */
export function treeOf(t: Town, x: number, y: number) {
  const chance = tileHash(x + 91, y + 17);
  const shift = (bits: number, much: number) => (((chance >>> bits) % 9) - 4) * much;
  const kind = treeKind(t, x, y);
  return {
    kind,
    own: ((chance >>> 16) % 32) / 32,
    variant: kind === 'fruit' ? (chance >>> 4) % 2 : woodVariant(x, y),
    shift,
    // A cut tree is an oak or a pine: only these are good wood for building.
    isPine: kind === 'pine' || kind === 'cypress',
    x: x + 0.5 + shift(8, 0.05),
    y: y + 0.5 + shift(12, 0.05),
  };
}
/** The picture of the grown tree here, also where it stands in a group. */
export function standingTree(v: View, t: Town, x: number, y: number) {
  const { kind, own, variant } = treeOf(t, x, y);
  const far = landOf(t.map);
  if (far) return far.treeName(far.tree(t, x, y), 'old', far.look(v.ground.place, own), variant);
  return grownTree(kind, v.ground.place, own, variant);
}
/** How the leaves of an oak are here today. */
export function leavesOf(v: View, t: Town, x: number, y: number): 'green' | 'brown' | 'bare' {
  const { own } = treeOf(t, x, y);
  const look = (landOf(t.map)?.look ?? oakLook)(v.ground.place, own);
  return (['green', 'brown', 'bare', 'green'] as const)[look - 1];
}

/** A clearing, in a town that cuts its rock from the land: light ground with chips, then a grey stump in the grass with
 * shoots, and at last a young tree beside it. */
function drawCut(
  age: Exclude<TreeStage, 'old'>,
  add: (nameAt: (place: number) => string, x: number, y: number) => void,
  { x, y, isPine, variant }: ReturnType<typeof treeOf>,
  own: number,
) {
  const stem = isPine ? 1 : 0;
  if (age === 'felled' || age === 'stump') {
    add(() => `woodcut_1_${variant}_0`, x, y);
    return;
  }
  if (age === 'shoot') {
    add((p) => `oldcut_${isPine || oakLook(p, own) === 1 ? 2 : 3}_${stem}_0`, x, y);
    return;
  }
  add(() => `oldcut_1_${stem}_0`, x, y);
  add(
    (p) => (isPine ? 'youngpine_1_0_0' : `youngoak_${oakLook(p, own)}_0_0`),
    x - BESIDE_STUMP,
    y - BESIDE_STUMP,
  );
}
const BESIDE_STUMP = 0.16;

/** What grows on a mountain, up to which height of the rock in pixels. Nobody would believe one tree many times. */
export type OnRock = [to: number, trees: string[], bushes: string[]][];
const ON_ROCK: OnRock = [
  [
    46,
    [
      'pine_1_0_0',
      'pine_1_1_0',
      'olive_1_0_0',
      'cypress_1_1_0',
      'olive_1_1_0',
      'pine_1_1_0',
      'cypress_1_0_0',
    ],
    ['plant_1_3_0', 'deco_1_3_0', 'plant_1_7_0'],
  ],
  [
    84,
    ['olive_1_1_0', 'cypress_1_0_0', 'pine_1_0_0', 'youngpine_1_0_0'],
    ['deco_1_3_0', 'plant_1_3_0', 'plant_1_7_0'],
  ],
  [130, [], ['deco_1_3_0', 'plant_1_7_0']],
];
/** Places on one tile where something may grow. */
const ROCK_PLACES = 5;
/** Trees and bushes hold on where a mountain is not yet too high. They stand in groups, with bare rock between them. */
function drawPines(v: View, t: Town, block: Block, x: number, y: number) {
  const { mountain, level } = shapeOf(t);
  const ground = level[tileAt(t, x, y)] * LEVEL;
  const far = landOf(t.map);
  /** In the north they have their seasons here too. */
  const change = (thing: Sprite, first: string, shade?: Sprite) => {
    if (!far) return;
    const nameAt = (place: number) => far.growthAt(first, place);
    block.seasonal.push({ sprite: thing, shade, nameAt, name: first });
  };
  for (let i = 0; i < ROCK_PLACES; i++) {
    const chance = tileHash(x * 7 + i, y * 7 + 41);
    const [px, py] = [x + ((chance >>> 3) % 64) / 64, y + ((chance >>> 9) % 64) / 64];
    const rock = mountain?.at(px, py) ?? 0;
    const zone = (far?.onRock ?? ON_ROCK).find(([to]) => rock < to);
    if (rock < 6 || !zone) continue;
    const thick = waves(px, py, 2.1, 62) + 0.3 * waves(px, py, 0.8, 63) - rock / 160;
    if (thick < 0.05) continue;
    const [, trees, bushes] = zone;
    const isTree = trees.length > 0 && thick > 0.16 && (chance >>> 15) % 5 < 3;
    if (isHidden(v, t, px, py, ground + rock + (isTree ? TRUNK : 6))) continue;
    if (!isTree) {
      const [cx, cy] = project(v, t, px, py, ground + rock).map(Math.round);
      const name = bushes[(chance >>> 18) % bushes.length];
      const bush = sprite(name, cx, cy);
      change(bush, name);
      bush.alpha = seenOn(t, x, y);
      addStanding(v, block, bush, depthOf(v, t, px, py));
      block.soft.push({ sprite: bush });
      continue;
    }
    const name = trees[(chance >>> 18) % trees.length];
    const { thing, shade } = stand(v, t, block, name, px, py, depthOf(v, t, px, py), rock);
    change(thing, name, shade);
    // The rock falls away under it, so only a part of its shade lies there.
    shade.alpha *= 0.55;
    block.trees.push({ sprite: thing, seen: seenOn(t, x, y) });
    block.soft.push({ sprite: thing });
  }
}

// ---------- rocks ----------
const FACES = { whole: 1, cut: 2, bare: 3 };
function drawRock(v: View, t: Town, block: Block, x: number, y: number, seen: number) {
  const own = tileAt(t, x, y);
  // Where stone can be cut, a rock shows of what kind it is, and how much of it is gone. A quarry that stands there shows
  // that itself.
  const bank = stoneAt(t, own);
  if (bank) {
    if (t.buildingAt[own]) return;
    const face = FACES[bank.face as keyof typeof FACES];
    const kind = tileHash(x + 5, y + 71) % 2;
    const { thing, shade } = stand(
      v,
      t,
      block,
      `stonebank${rockNumber(bank.rock)}_${face}_${kind}_0`,
      x + 0.5,
      y + 0.5,
    );
    const grass = thing.addChild(sprite(`banksod_${face}_${kind}_0`));
    // Inside another picture a place counts from its corner.
    grass.position.copyFrom(thing.pivot);
    block.soft.push({ sprite: grass, dryness: drynessAt(t, x, y) });
    thing.alpha = seen;
    shade.alpha = seen;
    return;
  }
  const name = `rock_1_${tileHash(x + 5, y + 71) % 3}_0`;
  stand(v, t, block, name, x + 0.5, y + 0.5).thing.alpha = seen;
}

// ---------- water ----------
/** Reeds stand in groups along the quiet parts of the bank. */
const REEDS = { size: 4, seed: 71, from: 0.045, many: 0.38 };

/** The planks of a quay reach over the bank, and nobody lets reeds grow where a barge must lie. */
const QUAY_REACH = 2;
const BY_THE_WATER: string[] = ['quay', 'slip', 'port'];
export function quayBanks(t: Town): Set<number> {
  const tiles = new Set<number>();
  for (const b of t.state.blds) {
    if (!BY_THE_WATER.includes(b.kind)) continue;
    // Before a yard and a port ships go in and out.
    const reach = b.kind === 'quay' ? QUAY_REACH : 3;
    const last = BUILDINGS[b.kind].size - 1 + reach;
    for (let y = b.y - reach; y <= b.y + last; y++)
      for (let x = b.x - reach; x <= b.x + last; x++) if (inside(t, x, y)) tiles.add(tileAt(t, x, y));
  }
  return tiles;
}

function drawWater(v: View, t: Town, block: Block, x: number, y: number, seen: number) {
  const tile = tileAt(t, x, y);
  const terrain = t.map.terrain[tile];
  const [cx, cy] = middleOf(v, t, tile);
  const chance = tileHash(x + 91, y + 17);
  const banks = neighbours(t, tile).filter((next) => !isWet(t.map.terrain[next]));
  // Under a rock the water is too deep for reeds.
  const shores = banks.filter((next) => t.map.height[next] === t.map.height[tile]);
  if (terrain === TERRAIN.fish) {
    const fish = sprite('shoal_0', cx - 40, cy - 20);
    const bed = new Graphics()
      .poly([cx, cy - 20, cx + 40, cy, cx, cy + 20, cx - 40, cy])
      .fill({ color: COLOURS.white, alpha: 0.3 });
    bed.visible = false;
    block.box.addChild(bed, fish);
    const names = (name: string) => [0, 1, 2, 3].map((n) => `${name}_${n}`);
    const ground = fishGrounds(t).find(({ tiles }) => tiles.includes(tile));
    const isFew = () => !!ground && countsFish(t) && isThin(t, ground.tiles[0]);
    block.moving.push({
      sprite: fish,
      frames: names('shoal'),
      time: MOTION.fish,
      bed,
      start: chance % 4,
      // Few are left, and everybody can see it.
      other: { frames: names('shoalthin'), when: isFew },
    });
  } else if (terrain !== TERRAIN.ford && !banks.length && chance % 5 === 0)
    addGlint(block, cx - 12 + ((chance >>> 5) % 18), cy - 6 + ((chance >>> 9) % 12), chance);
  if (terrain !== TERRAIN.water || !banks.length) return;
  if (banks.some((next) => t.state.roads[next])) return;
  if (quayBanks(t).has(tile)) return;
  if (banks.length === 3 && !isAtEdge(t, x, y)) {
    drawSpring(v, t, block, x, y, seen);
    return;
  }
  const quiet = waves(x, y, REEDS.size, REEDS.seed);
  // Along a slow river they stand nearly everywhere.
  if (quiet < (landOf(t.map) ? -0.45 : REEDS.from) || !shores.length) return;
  const [bx, by] = xyOf(t, shores[chance % shores.length]);
  drawReeds(v, t, block, x, y, seen, quiet > REEDS.many ? 2 : 1, [bx - x, by - y]);
}

const isAtEdge = (t: Town, x: number, y: number) =>
  Math.min(x, y, t.map.size - 1 - x, t.map.size - 1 - y) === 0;
/** Where a brook begins, water comes out between rocks. "back" and "aside" are told from the middle of the first tile,
 * against the stream and across it. */
const SPRING = [
  { back: 0.46, aside: -0.3, name: 'rock_1_1_0' },
  { back: 0.52, aside: 0.12, name: 'rock_1_0_0' },
  { back: 0.2, aside: 0.47, name: 'rock_1_2_0' },
  { back: 0.05, aside: -0.52, name: 'rock_1_2_0' },
];
function drawSpring(v: View, t: Town, block: Block, x: number, y: number, seen: number) {
  const tile = tileAt(t, x, y);
  const on = neighbours(t, tile).find((next) => isWet(t.map.terrain[next]));
  if (on === undefined) return;
  const [nx, ny] = xyOf(t, on);
  const [dx, dy] = [nx - x, ny - y];
  for (const { back, aside, name } of SPRING) {
    const px = x + 0.5 - dx * back - dy * aside;
    const py = y + 0.5 - dy * back + dx * aside;
    // The rocks belong to this tile, also when they stand a little beside it.
    const up = (t.map.height[tile] - t.map.height[tileAt(t, Math.floor(px), Math.floor(py))]) * LEVEL;
    stand(v, t, block, name, px, py, depthOf(v, t, px, py), up).thing.alpha = seen;
  }
  drawReeds(v, t, block, x, y, seen, 1, [dy, -dx]);
}

/** One or two bunches of reeds, close to the bank when there is one on the side [dx, dy]. */
function drawReeds(
  v: View,
  t: Town,
  block: Block,
  x: number,
  y: number,
  seen: number,
  count: number,
  [dx, dy]: [number, number] = [0, 0],
) {
  for (let i = 0; i < count; i++) {
    const chance = tileHash(x * 3 + i, y * 3 + 29);
    const shift = (bits: number) => (((chance >>> bits) % 9) - 4) * 0.05;
    const along = count > 1 ? (i ? 0.24 : -0.24) : shift(3);
    const near = 0.17 + ((chance >>> 7) % 5) * 0.03;
    const px = x + 0.5 + (dx ? dx * near : along);
    const py = y + 0.5 + (dy ? dy * near : dx ? along : shift(11));
    const variant = chance % 3;
    const { thing } = stand(v, t, block, `reeds_1_${variant}_0`, px, py);
    thing.alpha = seen;
    block.soft.push({ sprite: thing, isReed: true });
    const frames = [1, 2].map((n) => `reeds_${n}_${variant}_0`);
    // Wind goes over them from one side to the other.
    block.moving.push({ sprite: thing, frames, time: MOTION.reeds, start: ((x + y) % 5) / 2.5 });
  }
}

// ---------- plants and gardens ----------
/** The grass that is strongest on this tile. */
function moodOn(t: Town, tile: number) {
  const [x, y] = xyOf(t, tile);
  const wide = t.map.size + 1;
  const { grass } = moodsOf(t);
  const corners = [y * wide + x, y * wide + x + 1, (y + 1) * wide + x, (y + 1) * wide + x + 1];
  const much = MOODS.map((_, i) => corners.reduce((sum, at) => sum + grass[at * MOOD_COUNT + i], 0));
  return MOODS[much.indexOf(Math.max(...much))];
}

function drawPlant(v: View, t: Town, block: Block, tile: number, depth?: number) {
  const [x, y] = xyOf(t, tile);
  if (moodsOf(t).paths[tile]) return;
  const far = landOf(t.map);
  const { often, kinds } = (far?.plants ?? PLANTS)[moodOn(t, tile)];
  const up = t.map.height[tile] * LEVEL;
  const [cx, cy] = middleOf(v, t, tile);
  for (let i = 0; i < 2; i++) {
    const chance = tileHash(x * 2 + i + 91, y * 2 + 17);
    if ((chance % 100) / 100 >= often) continue;
    const kind: PlantKind = kinds[(chance >>> 7) % kinds.length];
    const nameAt = (place: number) => {
      if (far && kind.isGrowth) return far.growthAt(kind.name, place);
      const isOpen = !kind.open || (place > kind.open[0] && place < kind.open[1]);
      return isOpen ? kind.name : (kind.closed ?? kind.name);
    };
    const plantX = cx - 24 + i * 22 + ((chance >>> 10) % 26);
    const plantY = cy - 8 + ((chance >>> 15) % 16);
    if (!standsFree(v, t, plantX, plantY + up, up)) continue;
    const name = nameAt(v.ground.place);
    const plant = sprite(name, plantX, plantY);
    // A plant with a shade of its own always has the light from the same side.
    const shade = kind.isGrowth ? block.shades.addChild(sprite(`${name}_s`, plantX, plantY)) : undefined;
    if (shade) block.plants.push({ tile, sprite: shade });
    else if ((chance >>> 20) & 1) plant.scale.x = -1;
    if (depth !== undefined) addStanding(v, block, plant, depth);
    else block.box.addChild(plant);
    block.plants.push({ tile, sprite: plant });
    block.soft.push({ sprite: plant });
    if (kind.open || shade) block.seasonal.push({ sprite: plant, shade, nameAt, name });
  }
}

/** Is the ground flat at this place, and does nothing in front of it cover it? */
function standsFree(v: View, t: Town, px: number, py: number, up: number) {
  if (!shapeOf(t).isUneven.includes(1)) return true;
  const [a, b] = [(px / TILE_X + py / TILE_Y) / 2, (py / TILE_Y - px / TILE_X) / 2];
  const [x, y] = turned(a, b, t.map.size, (4 - v.turn) % 4);
  return Math.abs(surfaceAt(t, x, y) - up) < 2 && !isHidden(v, t, x, y, up);
}

/** A trough for the animals. It stands along the ditch that fills it. */
function drawTrough(v: View, t: Town, block: Block, tile: number) {
  const [x, y] = xyOf(t, tile);
  const cuts = cutsOf(t);
  const from = neighbours(t, tile).find((next) => cuts.has(next));
  const isFull = waterNow(t).troughs.has(tile);
  const isAlongX = from === undefined || Math.abs(from - tile) > 1;
  stand(
    v,
    t,
    block,
    `fieldtrough_${isFull ? 2 : 1}_0_${(v.turn + (isAlongX ? 0 : 1)) % 2}`,
    x + 0.5,
    y + 0.5,
  );
}

/** Garden tiles, see art/plants.py. The last one has a front. */
const GARDENS = 6;
const BENCH = 5;
function drawGarden(v: View, t: Town, block: Block, tile: number, kind: number) {
  const [x, y] = xyOf(t, tile);
  const name = kind === BENCH ? `bench_1_0_${v.turn}` : `garden_1_${kind}_0`;
  const { thing, shade } = stand(v, t, block, name, x + 0.5, y + 0.5);
  block.plants.push({ tile, sprite: thing }, { tile, sprite: shade });
  block.soft.push({ sprite: thing });
}

/** In a gap between good homes somebody makes a small garden. 0 = none. It is only picture: you can build there. */
export function gardenOn(t: Town, tile: number) {
  if (!BUILDABLE.includes(t.map.terrain[tile]) || t.state.roads[tile] || t.buildingAt[tile]) return 0;
  if (pieceAt(t, tile)) return 0;
  let homes = 0;
  let closed = 0;
  for (const next of neighbours(t, tile)) {
    if (t.map.height[next] !== t.map.height[tile]) return 0;
    const b = t.bld(t.buildingAt[next]);
    if (b || t.state.roads[next]) closed++;
    if (b?.kind === 'plot' && b.live && b.q >= 1) homes += b.q;
  }
  if (closed < 3 || homes < 2) return 0;
  // Beds with herbs and a hedge beside Plain homes; pools, urns and a bench beside better ones.
  return 1 + (tileHash(...xyOf(t, tile)) % (homes > 3 ? GARDENS : 3));
}

/** Tiles from the middle of the gate to the stone: past the gate, at one side of the street or the other. */
const STONE = { past: 0.95, aside: 0.42 };

export function placeOfStone(v: View, t: Town): [x: number, y: number] {
  const [x, y] = xyOf(t, t.map.start[1]);
  const inward = Math.sign(xyOf(t, t.map.start[2])[0] - x) || 1;
  const stoneX = x + 0.5 + inward * STONE.past;
  const [near, far] = [y + 0.5 - STONE.aside, y + 0.5 + STONE.aside];
  return [stoneX, depthOf(v, t, stoneX, near) < depthOf(v, t, stoneX, far) ? near : far];
}

function drawLandmarks(v: View, t: Town, block: Block, tile: number) {
  if (t.state.freePlay?.council?.stones.length)
    for (const stone of standingStones(v, t))
      if (stone.tile === tile) stand(v, t, block, stone.name, stone.x, stone.y);
  if (tile !== t.map.start[1]) return;
  // The gate has two halves, so that people walk between them.
  const [x, y] = xyOf(t, tile);
  for (const half of [0, 1]) {
    const depth = depthOf(v, t, x + 0.5, y + (half ? 0.25 : 0.75));
    stand(v, t, block, `gate_1_${half}_${v.turn}`, x + 0.5, y + 0.5, depth);
  }
  // The stone with the rank of the town stands past the gate, at the far side of the street: there no building hides it.
  const rank = rankOf(t);
  if (!rank) return;
  const [stoneX, stoneY] = placeOfStone(v, t);
  stand(v, t, block, `rankstone_${rank}`, stoneX, stoneY);
}

const isTower = (t: Town, tile: number) => {
  const [x, y] = xyOf(t, tile);
  const { tower } = t.map;
  return x >= tower.x && x < tower.x + 2 && y >= tower.y && y < tower.y + 2;
};

/** One tile of the old channel. "depth" is given when it stands on a high edge. */
function drawChannel(v: View, t: Town, block: Block, index: number, depth?: number) {
  const channel = channelOf(t);
  const tile = channel[index];
  const [x, y] = xyOf(t, tile);
  // At its ends it goes on into the spring and to the tower.
  const beside = [channel[index - 1], channel[index + 1]];
  if (index === 0)
    beside.push(
      ...neighbours(t, tile)
        .filter((next) => isWet(t.map.terrain[next]))
        .slice(0, 1),
    );
  if (index === channel.length - 1) beside.push(...neighbours(t, tile).filter((next) => isTower(t, next)));
  const isFull = isChannelWet(t);
  const shape = shapeOf(t);
  const middle = shape.middle[tile];
  const [cx, cy] = project(v, t, x + 0.5, y + 0.5, middle * LEVEL).map(Math.round);
  const add = (name: string, px: number, py: number) => {
    const piece = sprite(name, px, py);
    if (depth === undefined) block.box.addChild(piece);
    else addStanding(v, block, piece, depth);
    block.plants.push({ tile, sprite: piece });
  };
  let sides = 0;
  /** Pixels that the channel lies higher or lower at each side than in the middle of the tile. */
  const lifts = [0, 0, 0, 0];
  for (let k = 0; k < 4; k++) {
    const [dx, dy] = pictureSide(v, k);
    const next = tileAt(t, x + dx, y + dy);
    if (!beside.includes(next)) continue;
    sides |= 1 << k;
    // The sides of the map are the same sides, turned.
    const side = shape.sides[tile * 4 + ((k + 3 * v.turn) % 4)];
    if (!Number.isNaN(side)) lifts[k] = Math.round((side - middle) * LEVEL);
  }
  add(`channel_${isFull ? 'wet' : 'dry'}_${[sides, ...lifts].join('_')}`, cx, cy);
  if (isFull && index % 2 === 0) addGlint(block, cx - 2, cy - 4, index * 7);
}

function addGlint(block: Block, x: number, y: number, chance: number) {
  const glint = sprite('glint_0', x, y);
  block.box.addChild(glint);
  block.glints.push({ sprite: glint, start: (chance % 97) / 97 });
}

function addStanding(v: View, block: Block, thing: Container, depth: number) {
  thing.zIndex = depth;
  v.layers.things.addChild(thing);
  block.standing.push(thing);
}

/** A thing that never changes: a tree, a rock, the gate. Its shade lies on the ground. */
function stand(
  v: View,
  t: Town,
  block: Block,
  name: string,
  x: number,
  y: number,
  depth = depthOf(v, t, x, y),
  /** Pixels above the ground of its tile. */
  up = 0,
) {
  const level = t.map.height[tileAt(t, Math.floor(x), Math.floor(y))];
  const [cx, cy] = project(v, t, x, y, level * LEVEL + up).map(Math.round);
  const thing = sprite(name, cx, cy);
  const shade = block.shades.addChild(sprite(`${name}_s`, cx, cy));
  // Outside the map no paper lies over it.
  shade.alpha = seenOn(t, Math.floor(x), Math.floor(y));
  addStanding(v, block, thing, depth);
  return { thing, shade };
}

/** Changes the pictures that belong to a month. */
export function dressForSeason(block: Block, place: number) {
  for (const it of block.seasonal) {
    const name = it.nameAt(place);
    if (name === it.name) continue;
    it.name = name;
    // The ground itself says with "visible" whether a building stands there.
    it.sprite.renderable = !!name;
    if (!name) continue;
    show(it.sprite, name);
    if (name.startsWith('npool')) it.sprite.tint = tintOf(name);
    if (it.shade) show(it.shade, `${name}_s`);
  }
}

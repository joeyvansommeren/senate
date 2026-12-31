// What lies or stands on the land for a while and belongs to no building: a tree that goes over, an ox that waits, a great block
// beside a pit. Each has a name of its own, so its picture stays the same from one look to the next.
import type { Sprite } from 'pixi.js';
import { xyOf } from '../sim/ground';
import { looseBlocks } from '../sim/pit';
import { floorOf, hasPits } from '../sim/pitLand';
import type { Town } from '../sim/town';
import type { Walker } from '../sim/types';
import { show, sprite } from './art';
import { depthOf, headingTo, isOnScreen, project, screenRect } from './camera';
import { addHaze } from './effects';
import { surfaceAt } from './height';
import { hangingBlock, isLifted } from './lift';
import { FLOOR_DEEP } from './pitShape';
import { pitThings, rockNear } from './pitThings';
import { leavesOf, standingTree, treeOf } from './scenery';
import { fallenTree, waitingOx } from './timber';
import type { View } from './view';
import { rockOfYard } from './yard';

export interface Thing {
  name: string;
  /** On the map. */
  x: number;
  y: number;
  /** Its middle, if that is another place: what lies far out. */
  middle?: [number, number];
  /** Before what lies further back, in tiles. */
  before?: number;
  /** Pixels above the ground. */
  up?: number;
  /** The name of its shade, if that is a picture of its own. A figure carries it. */
  shade?: string;
}
export interface LandThing {
  body: Sprite;
  shade?: Sprite;
  name: string;
}
export type LandThings = Map<string, LandThing>;
export const newLandThings = (): LandThings => new Map();

/** The variants of an oak that falls. */
const LEAVES = { green: 0, bare: 1, brown: 2 };
/** Half of a tree that lies: its middle decides what stands before it. */
const LONG = 0.6;
function thingsOf(v: View, t: Town): Map<string, Thing> {
  if (!hasPits(t)) return new Map();
  const things = pitThings(v, t);
  for (const w of t.state.walkers)
    if (w.job === 'woodman') putTree(v, t, w, things);
    else if (isLifted(t, w)) things.set(`lift${w.id}`, blockOnRope(v, t, w));
  for (const { tile } of looseBlocks(t)) {
    const [x, y] = xyOf(t, tile);
    const side = v.turn % 2;
    things.set(`block${tile}`, {
      name: `loose_1_${rockNear(t, tile)}_${side}`,
      x: x + 0.5,
      y: y + 0.5,
      shade: `loose_1_0_${side}_s`,
    });
  }
  return things;
}

/** The tree that he fells, and his ox. */
function putTree(v: View, t: Town, w: Walker, things: Map<string, Thing>) {
  const tree = fallenTree(t, w);
  if (tree) {
    const [tx, ty] = xyOf(t, tree.tile);
    const { x, y, isPine } = treeOf(t, tx, ty);
    // Only the pine has a picture for the moment before it lands.
    const frame = tree.frame === 5 && !isPine ? 4 : tree.frame;
    const side = (tree.side + v.turn) % 4;
    const oak = `fallingoak_${frame}_${LEAVES[leavesOf(v, t, tx, ty)]}_${side}`;
    const name = frame === 1 ? standingTree(v, t, tx, ty) : isPine ? `falling_${frame}_0_${side}` : oak;
    const far = frame > 3 ? LONG : 0;
    const middle: [number, number] = [x + tree.way[0] * far, y + tree.way[1] * far];
    things.set(`tree${w.id}`, { name, x, y, middle, before: 0.02, shade: `${name}_s` });
  }
  const ox = waitingOx(t, w);
  if (!ox) return;
  const step = ox.way ? Math.floor(ox.way * OX_STEPS) % 4 : 0;
  const name = `Poxrest_${step}_${headingTo(v, ...ox.looks)}`;
  things.set(`ox${w.id}`, { name, x: ox.at[0], y: ox.at[1] });
}
/** Pictures of its walk for one tile. */
const OX_STEPS = 8;

/** Over the cart, the yard and all who stand there. */
const HANGS = 3;
function blockOnRope(v: View, t: Town, w: Walker): Thing {
  const b = t.bld(w.bld)!;
  const { frame, off, up } = hangingBlock(w);
  return {
    name: `hewlift_${frame}_${rockOfYard(t, b)}_${v.turn}`,
    // The front of a yard looks to the south of the map.
    x: b.x + 1.5 + off[0],
    y: b.y + 1.5 - off[1],
    up,
    before: HANGS,
  };
}

const AROUND = 150;
export function drawLandThings(v: View, t: Town, now: number) {
  const things = thingsOf(v, t);
  dustOfBlocks(v, t, now);
  for (const [key, old] of v.landThings) if (!things.has(key)) forget(v, key, old);
  if (!things.size) return;
  const screen = screenRect(v);
  for (const [key, { name, x, y, middle = [x, y], before = 0, up = 0, shade }] of things) {
    const [px, py] = project(v, t, x, y, surfaceAt(t, x, y) + up).map(Math.round);
    const isSeen = isOnScreen(screen, {
      left: px - AROUND,
      right: px + AROUND,
      top: py - AROUND,
      bottom: py + AROUND,
    });
    let thing = v.landThings.get(key);
    if (!thing) {
      thing = {
        name,
        body: v.layers.things.addChild(sprite(name)),
        shade: shade ? v.layers.shades.addChild(sprite(shade)) : undefined,
      };
      v.landThings.set(key, thing);
    } else if (thing.name !== name) {
      thing.name = name;
      show(thing.body, name);
      if (thing.shade && shade) show(thing.shade, shade);
    }
    for (const one of [thing.body, thing.shade]) {
      one?.position.set(px, py);
      if (one) one.visible = isSeen;
    }
    thing.body.zIndex = depthOf(v, t, middle[0], middle[1]) + before;
  }
}
/** The yards of this town a moment ago: which tile each one cut, and how deep it was. */
interface Cuts {
  t: Town;
  tiles: Map<number, { tile: number; floor: number }>;
}
const cuts = new WeakMap<View, Cuts>();
/** A block leaves its wall and lies beside the pit in one moment. Some dust at both places tells what happened. */
function dustOfBlocks(v: View, t: Town, now: number) {
  const old = cuts.get(v);
  const tiles: Cuts['tiles'] = new Map();
  for (const b of t.listOf('quarry', ['quarry'])) {
    const cut = old?.t === t ? old.tiles.get(b.id) : undefined;
    if (cut && (floorOf(t, cut.tile) ?? 0) > cut.floor && b.dig?.loose !== undefined)
      for (const tile of [cut.tile, b.dig.loose]) {
        const [x, y] = xyOf(t, tile).map((n) => n + 0.5);
        // At the wall it hangs where the block was, over the near edge of the pit.
        const up = tile === cut.tile ? FLOOR_DEEP : 0;
        // Beside the pit it lies round the foot of the block, and never on it.
        const depth = depthOf(v, t, x, y) + (up ? 1 : -0.01);
        addHaze(v, project(v, t, x, y, surfaceAt(t, x, y) + up), tile, depth, now);
      }
    const tile = b.dig?.tile;
    if (tile !== undefined) tiles.set(b.id, { tile, floor: floorOf(t, tile) ?? 0 });
  }
  cuts.set(v, { t, tiles });
}
function forget(v: View, key: string, { body, shade }: LandThing) {
  body.destroy();
  shade?.destroy();
  v.landThings.delete(key);
}
export function forgetLandThings(v: View) {
  for (const [key, thing] of v.landThings) forget(v, key, thing);
}

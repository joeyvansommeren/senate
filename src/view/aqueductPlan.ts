// The line of an aqueduct as the picture needs it. The rules give the tiles from the spring to the tower and how far the work
// is (src/sim/aqueduct.ts). Here each tile gets its way, its corner, its height above the ground, and what stands on it now.
// Water does not climb and does not fall here: the channel lies on one level from end to end, that of the spring.
import { MONTH } from '../data/year';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { stagesOf } from '../sim/works';
import { LEVEL, type Point } from './camera';

/** What must be known to draw one: also before anybody pays. */
export interface AqueductPlan {
  id: number;
  /** From the spring to the last tile before the tower. */
  line: number[];
  /** The corner of the tower, which is two tiles wide. */
  x: number;
  y: number;
  /** Stages that are ready: 1 spring, 2 channel, 3 water bridge, 4 tower, 5 second channel. */
  done: number;
  /** Its piers and arches are of dressed stone. */
  isStone?: boolean;
  /** How far the next stage is, 0 to 1. Undefined = nobody works on it. */
  part?: number;
  /** A broken arch: its place in the line. The water stops there. No rule breaks one yet. */
  broken?: number;
}
const plans = new WeakMap<Bld[], { news: string; plans: AqueductPlan[] }>();
/** All aqueducts of the town, as their pictures need them. A picture asks this many times, so it is worked out once. */
export function aqueductsOf(t: Town): AqueductPlan[] {
  if (!t.rules.bigTown) return NONE;
  // A new list comes with each change of the buildings.
  const all = t.listOf('aqueduct', ['aqueduct']);
  if (!all.length) return NONE;
  const news = all
    .map(({ work }) => [work!.done, work!.running, work!.ticksLeft, work!.stone].join())
    .join('|');
  let known = plans.get(all);
  if (known?.news !== news) {
    known = { news, plans: all.map((b) => planOf(t, b)) };
    plans.set(all, known);
  }
  return known.plans;
}
const NONE: AqueductPlan[] = [];
function planOf(t: Town, b: Bld): AqueductPlan {
  const { done, running, ticksLeft, stone } = b.work!;
  const { id, x, y } = b;
  const part = running ? 1 - ticksLeft / (stagesOf(t, b)[done].months * MONTH) : undefined;
  return { id, line: b.line!, x, y, done, part, isStone: stone };
}
/** The land below a line is cleared as soon as the work on the channel begins. */
export const isCleared = ({ done, part }: AqueductPlan) =>
  done > STAGE.spring || (done === STAGE.spring && part !== undefined);
export const isBelowLine = (t: Town, tile: number) =>
  aqueductsOf(t).some((plan) => isCleared(plan) && lineOf(t, plan).byTile.has(tile));
export const STAGE = { spring: 1, channel: 2, bridge: 3, tower: 4, twin: 5 } as const;
export const TOWER_SIZE = 2;

export interface Link {
  tile: number;
  x: number;
  y: number;
  /** Levels between the ground and the lower edge of the channel. 0 = it lies in the grass. */
  lift: number;
  /** The way of the water. */
  way: Point;
  /** To which side of the map the front of its picture looks, see art/aqueduct.py. */
  front: Point;
  isBend: boolean;
  /** The picture of a corner has the water from its front to its right. Here it goes the other way. */
  isReversed: boolean;
  /** Its number among the tiles of the same stage. */
  order: number;
}
export interface Line {
  links: Link[];
  /** The level of the water. */
  level: number;
  /** Tiles with the channel on the ground, and tiles with arches. */
  low: number;
  high: number;
  /** The way from the last tile into the tower, and the tile of the tower that it meets. */
  into: Point;
  meets: Point;
  byTile: Map<number, Link>;
}

const lines = new WeakMap<number[], Line>();
export function lineOf(t: Town, plan: Pick<AqueductPlan, 'line' | 'x' | 'y'>): Line {
  let line = lines.get(plan.line);
  if (!line) {
    line = findLine(t, plan);
    lines.set(plan.line, line);
  }
  return line;
}
function findLine(t: Town, { line, x: towerX, y: towerY }: Pick<AqueductPlan, 'line' | 'x' | 'y'>): Line {
  const { size, height } = t.map;
  const at = (tile: number): Point => [tile % size, Math.floor(tile / size)];
  const step = (from: number, to: number): Point => {
    const [[ax, ay], [bx, by]] = [at(from), at(to)];
    return [bx - ax, by - ay];
  };
  const level = height[line[0]];
  const last = line.length - 1;
  const isTower = (x: number, y: number) =>
    x >= towerX && y >= towerY && x < towerX + TOWER_SIZE && y < towerY + TOWER_SIZE;
  const [lastX, lastY] = at(line[last]);
  // Straight on, if the tower stands there.
  const before: Point = last ? step(line[last - 1], line[last]) : [0, 1];
  const sides: Point[] = [before, [1, 0], [0, 1], [-1, 0], [0, -1]];
  const into = sides.find(([dx, dy]) => isTower(lastX + dx, lastY + dy)) ?? before;
  const counts = [0, 0];
  const links = line.map((tile, i): Link => {
    const [x, y] = at(tile);
    const way = i < last ? step(tile, line[i + 1]) : into;
    const from = i ? step(tile, line[i - 1]) : ([-way[0], -way[1]] as Point);
    const isBend = from[0] !== -way[0] || from[1] !== -way[1];
    const isRight = (a: Point, b: Point) => b[0] === a[1] && b[1] === -a[0];
    const isReversed = isBend && !isRight(from, way);
    const front: Point = !i ? way : isBend ? (isReversed ? way : from) : [-way[1], way[0]];
    const lift = level - height[tile];
    return { tile, x, y, lift, way, front, isBend, isReversed, order: i ? counts[lift ? 1 : 0]++ : 0 };
  });
  return {
    links,
    level,
    low: counts[0],
    high: counts[1],
    into,
    meets: [lastX + into[0], lastY + into[1]],
    byTile: new Map(links.map((link) => [link.tile, link])),
  };
}

/** So many tiles of arches are in hand at the same time. */
export const IN_HAND = 6;
export type Look =
  | { is: 'none' }
  /** A cord between pegs. */
  | { is: 'pegs' }
  | { is: 'trench' }
  /** So many levels of the pier stand. As many as the lift = the arch is on its timber form. */
  | { is: 'rising'; levels: number }
  | { is: 'ready'; isTwin: boolean };

/** What stands on this tile now. The work goes from the spring to the town. */
export function lookOf(plan: AqueductPlan, { low, high, links }: Line, link: Link): Look {
  const { done, part } = plan;
  if (link === links[0]) return done >= STAGE.spring ? { is: 'ready', isTwin: false } : { is: 'trench' };
  const works = (stage: number) => (done === stage - 1 && part !== undefined ? part : done >= stage ? 1 : 0);
  if (link.lift) {
    const age = (works(STAGE.bridge) * (high + IN_HAND) - link.order) / IN_HAND;
    if (age <= 0) return { is: 'pegs' };
    if (age < 1) return { is: 'rising', levels: Math.floor(age * (link.lift + 1)) };
  } else {
    const front = works(STAGE.channel) * low - link.order;
    if (front <= 0) return { is: 'pegs' };
    if (front < 1) return { is: 'trench' };
  }
  return { is: 'ready', isTwin: works(STAGE.twin) * links.length > links.indexOf(link) };
}
/** Water runs through as soon as there is a tower that takes it. */
export const isWet = ({ done }: AqueductPlan) => done >= STAGE.tower;
export const isBroken = ({ broken }: AqueductPlan, { links }: Line, link: Link) =>
  broken !== undefined && link === links[broken] && link.lift > 0 && !link.isBend;

/** Pixels above level 0 of the lower edge of the channel's own level: there its picture has its foot. */
export const footOfTop = ({ level }: Line, { lift }: Link) => (lift ? level - 1 : level) * LEVEL;
/** The upper edge of the channel, above level 0. */
export const RIM = 14;

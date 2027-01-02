// Wild animals: deer, boars and hares where the wood ends, herons in the reeds, ducks on the river. They have fixed places,
// far from each other, and are only there while no people live near. When a street comes near they walk away.
import { tileHash } from '../data/hash';
import { TERRAIN } from '../data/terrain';
import { crossingAt } from '../sim/crossingLine';
import { neighbours, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { MapDef } from '../sim/types';
import { isBelowLine } from './aqueductPlan';
import { type Beast, drawBeast, GAITS } from './beasts';
import { herdLand, isOpenLand } from './flocks';
import { surfaceAt } from './height';
import { chance, isNear } from './life';
import { along, openAround, type Place, roam, type Tour, tourOver, wayOut } from './roam';
import type { View } from './view';

type Kind = 'deer' | 'boar' | 'hare' | 'heron' | 'duck' | 'beaver';
interface Habit {
  /** Tiles between two places of this kind. */
  apart: number;
  /** Tiles between a place and the nearest building or street. */
  shy: number;
  most: number;
  /** How far they go from the middle of their place. */
  range: number;
  /** Milliseconds for one tile when they leave. */
  leaves: number;
}
/** The first ones choose their places first. */
const HABITS: Record<Kind, Habit> = {
  heron: { apart: 13, shy: 5, most: 1, range: 2, leaves: 1500 },
  deer: { apart: 17, shy: 9, most: 3, range: 2, leaves: 1100 },
  boar: { apart: 21, shy: 9, most: 2, range: 2, leaves: 1200 },
  hare: { apart: 14, shy: 6, most: 2, range: 2, leaves: 450 },
  duck: { apart: 12, shy: 3, most: 3, range: 2, leaves: 2200 },
  // Only in the north. One swims, and the second one sits on the bank at a trunk.
  beaver: { apart: 11, shy: 3, most: 2, range: 2, leaves: 1600 },
};
const KINDS = Object.keys(HABITS) as Kind[];

interface Lair {
  key: string;
  kind: Kind;
  tile: number;
  x: number;
  y: number;
  seed: number;
  count: number;
}

export interface Wild {
  /** The layout for which "far" is right. */
  key: string;
  /** For each tile the steps to the nearest people, at most FAR. */
  far: Uint8Array;
  /** What each lair does now. */
  news: Map<string, News>;
}
interface News {
  isHere: boolean;
  /** The moment in which they left, or -1. */
  left: number;
  tour?: Tour;
  ways?: { way: number[]; at: Place }[];
}
export const newWild = (): Wild => ({ key: '', far: new Uint8Array(), news: new Map() });

// ---------- where they live ----------
const known = new WeakMap<MapDef, Lair[]>();
const OPEN: number[] = [TERRAIN.grass, TERRAIN.meadow, TERRAIN.dry];

/** The places of a map never change. A street only decides which of them are empty. */
function lairsOf(t: Town): Lair[] {
  let lairs = known.get(t.map);
  if (!lairs) {
    lairs = [];
    // A beaver finds few good places, so it chooses before all others.
    const south = KINDS.filter((kind) => kind !== 'beaver');
    for (const kind of t.map.land === 'north' ? (['beaver', ...south] as const) : south)
      lairs.push(...findLairs(t, kind, lairs));
    known.set(t.map, lairs);
  }
  return lairs;
}

/** Nobody lives so near to the edge of the map, where the land goes into the paper. */
const EDGE = 5;
/** Two kinds do not meet either. */
const OTHERS_APART = 9;
function findLairs(t: Town, kind: Kind, others: Lair[]): Lair[] {
  const { size, terrain } = t.map;
  const { apart, most } = HABITS[kind];
  const isMarshy = terrain.includes(TERRAIN.marsh);
  const fits = terrain.reduce<number[]>((tiles, _, tile) => {
    const [x, y] = xyOf(t, tile);
    const isInside = Math.min(x, y, size - 1 - x, size - 1 - y) >= EDGE;
    if (isInside && isHome(t, kind, tile, isMarshy)) tiles.push(tile);
    return tiles;
  }, []);
  const salt = KINDS.indexOf(kind) * 101;
  fits.sort((a, b) => tileHash(a, salt) - tileHash(b, salt) || a - b);
  const lairs: Lair[] = [];
  for (const tile of fits) {
    const [x, y] = xyOf(t, tile);
    const isTooNear = (tiles: number) => (other: Lair) => Math.hypot(other.x - x, other.y - y) < tiles;
    if (lairs.some(isTooNear(apart)) || others.some(isTooNear(OTHERS_APART))) continue;
    const seed = tile * 32 + salt * 8;
    const count = kind === 'deer' ? 2 + (seed % 2) : 1 + (tileHash(tile, salt + 1) % most);
    lairs.push({ key: `${kind} ${tile}`, kind, tile, x, y, seed, count });
  }
  return lairs;
}

function isHome(t: Town, kind: Kind, tile: number, isMarshy: boolean) {
  const { terrain } = t.map;
  const here = terrain[tile];
  const beside = neighbours(t, tile).map((next) => terrain[next]);
  const trees = beside.filter((ground) => ground === TERRAIN.wood).length;
  if (kind === 'deer') return OPEN.includes(here) && trees > 0 && trees < 3;
  if (kind === 'boar') return here === TERRAIN.wood && beside.some((ground) => OPEN.includes(ground));
  if (kind === 'hare') return OPEN.includes(here) && beside.every((ground) => OPEN.includes(ground));
  if (kind === 'duck') return here === TERRAIN.water && beside.every((ground) => ground === TERRAIN.water);
  if (kind === 'beaver') return here === TERRAIN.water && bankOf(t, tile) !== undefined;
  if (isMarshy) return here === TERRAIN.marsh;
  return OPEN.includes(here) && beside.includes(TERRAIN.water);
}

/** Dry land with a tree beside this water. */
const bankOf = (t: Town, tile: number) =>
  neighbours(t, tile).find(
    (next) =>
      OPEN.includes(t.map.terrain[next]) &&
      t.map.height[next] === t.map.height[tile] &&
      neighbours(t, next).some((one) => t.map.terrain[one] === TERRAIN.wood),
  );

/** Where animals of this kind walk. */
function groundOf(t: Town, kind: Kind): (tile: number) => boolean {
  const { terrain } = t.map;
  if (kind === 'duck' || kind === 'beaver')
    return (tile) => terrain[tile] === TERRAIN.water && !crossingAt(t, tile) && !isBelowLine(t, tile);
  if (kind === 'heron')
    return (tile) =>
      terrain[tile] === TERRAIN.marsh || (isOpenLand(t)(tile) && terrain[tile] !== TERRAIN.wood);
  // The pools of a marsh reach a little over their own tiles.
  const isWet = (tile: number) => terrain[tile] === TERRAIN.marsh || terrain[tile] === TERRAIN.water;
  return (tile) =>
    isOpenLand(t)(tile) &&
    !t.state.roads[tile] &&
    !neighbours(t, tile).some(isWet) &&
    (OPEN.includes(terrain[tile]) || terrain[tile] === TERRAIN.wood);
}

// ---------- people ----------
const FAR = 12;
/** Steps to the nearest building, street or herd, for all tiles at once. */
function farFromPeople(t: Town) {
  const { size } = t.map;
  const far = new Uint8Array(size * size).fill(FAR);
  let edge: number[] = [];
  const start = (tile: number) => {
    if (!far[tile]) return;
    far[tile] = 0;
    edge.push(tile);
  };
  t.state.roads.forEach((road, tile) => {
    if (road || t.buildingAt[tile]) start(tile);
  });
  herdLand(t).forEach(start);
  for (let steps = 1; steps < FAR && edge.length; steps++) {
    const next: number[] = [];
    for (const tile of edge)
      for (const other of neighbours(t, tile))
        if (far[other] > steps) {
          far[other] = steps;
          next.push(other);
        }
    edge = next;
  }
  return far;
}
/** Somebody who walks over the land comes too near. */
const ALARM = 4;
const strangers = (t: Town) =>
  t.state.walkers
    .filter((w) => w.job === 'herder' || w.job === 'woodman')
    .map((w) => xyOf(t, w.path[Math.min(w.i, w.path.length - 1)]));

/** After an alarm they stay away so long, in milliseconds. */
const AWAY = 50000;

// ---------- drawing ----------
export function drawWild(v: View, t: Town) {
  const { wild } = v.townLife;
  const key = `${t.map.key}.${t.revision}`;
  if (wild.key !== key) {
    wild.key = key;
    wild.far = farFromPeople(t);
  }
  const people = strangers(t);
  const { clock } = v.life;
  for (const lair of lairsOf(t)) {
    const { shy, range } = HABITS[lair.kind];
    let news = wild.news.get(lair.key);
    const isSafe =
      wild.far[lair.tile] >= shy && !people.some(([x, y]) => Math.hypot(x - lair.x, y - lair.y) < ALARM);
    if (!news) {
      news = { isHere: isSafe, left: -1 };
      wild.news.set(lair.key, news);
    }
    if (news.isHere && !isSafe) Object.assign(news, { isHere: false, left: clock, ways: undefined });
    else if (!news.isHere && isSafe && (news.left < 0 || clock - news.left > AWAY))
      Object.assign(news, { isHere: true, left: -1, tour: undefined });
    if (!isNear(v, t, lair.x + 0.5, lair.y + 0.5, range + (news.isHere ? 1 : WAY_OUT))) continue;
    if (news.isHere) drawLair(v, t, lair, news, clock);
    else if (news.left >= 0) drawLeaving(v, t, lair, news, clock);
  }
}

const beastOf = ({ kind, seed }: Lair, i: number): Beast =>
  kind === 'deer' && !i && chance(seed, 3) < 0.6 ? 'stag' : kind;

function tourOfLair(t: Town, { kind, tile }: Lair, news: News) {
  const isOpen = groundOf(t, kind);
  news.tour ??= tourOver(
    t,
    openAround(t, tile, HABITS[kind].range, isOpen).slice(0, 12),
    isOpen,
    GAITS[kind],
  );
  return news.tour;
}
function drawLair(v: View, t: Town, lair: Lair, news: News, clock: number) {
  const tour = tourOfLair(t, lair, news);
  for (let i = 0; i < lair.count; i++) {
    const seed = lair.seed + i;
    if (lair.kind === 'beaver' && i) {
      const [x, y] = xyOf(t, bankOf(t, lair.tile)!);
      const at = {
        x: x + 0.5,
        y: y + 0.5,
        up: surfaceAt(t, x + 0.5, y + 0.5),
        dx: x - lair.x,
        dy: y - lair.y,
        way: 0,
      };
      drawBeast(v, t, `wild ${lair.key} ${i}`, 'gnawing', seed, at);
      continue;
    }
    const at = roam(t, tour, GAITS[lair.kind], seed, i, clock);
    drawBeast(v, t, `wild ${lair.key} ${i}`, beastOf(lair, i), seed, at);
  }
}

/** So many tiles they go before you lose them out of sight. */
const WAY_OUT = 7;
/** The second one waits a little before it follows the first. */
const FOLLOWS = 700;
function drawLeaving(v: View, t: Town, lair: Lair, news: News, clock: number) {
  if (!news.ways) {
    const tour = tourOfLair(t, lair, news);
    const isOpen = groundOf(t, lair.kind);
    news.ways = Array.from({ length: lair.count }, (_, i) => {
      const at = roam(t, tour, GAITS[lair.kind], lair.seed + i, i, news.left);
      const from = Math.floor(at.y) * t.map.size + Math.floor(at.x);
      return { at, way: wayOut(t, from, WAY_OUT, isOpen, v.townLife.wild.far) };
    });
  }
  news.ways.forEach(({ way, at }, i) => {
    const walked = Math.max(0, clock - news.left - i * FOLLOWS) / HABITS[lair.kind].leaves;
    const steps = way.length - 1;
    // At the end it is not drawn any more, and goes softly.
    if (walked > steps + 0.2) return;
    const laneX = at.x - Math.floor(at.x) - 0.5;
    const laneY = at.y - Math.floor(at.y) - 0.5;
    const now = steps ? along(t, way, walked, laneX, laneY) : at;
    drawBeast(v, t, `wild ${lair.key} ${i}`, beastOf(lair, i), lair.seed + i, now);
  });
}

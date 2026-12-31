// Pigs and sheep: which oaks and which meadow belong to whom, and the herder who goes out with them.

import { BUILDINGS } from '../data/buildings';
import { WATER } from '../data/irrigation';
import { GRAZING, HERDS, PIGS_THERE } from '../data/land';
import { TERRAIN } from '../data/terrain';
import { pieceAt } from './beautyLayout';
import { today } from './calendar';
import { isField } from './fieldLand';
import { xyOf } from './ground';
import { groveAt } from './groveLand';
import { atTrough } from './irrigation';
import { send, setOff } from './people';
import { type HerdKind, isHerd, landPart, workedPart } from './seasons';
import type { Town } from './town';
import { isGrown, isOak, isWithin, longestWay } from './trees';
import type { Bld, Herd, Walker } from './types';
import { type Place, wayAlong, waysOnFoot } from './ways';

const HERD_KINDS = Object.keys(HERDS) as HerdKind[];
const NOTHING: ReadonlySet<number> = new Set();

/** Can this herd live from this tile? */
const feeds = (t: Town, kind: HerdKind, tile: number) =>
  kind === 'pigs' ? isOak(t, tile) && isGrown(t, tile) : t.map.terrain[tile] === TERRAIN.meadow;

/** The square of the distance between a tile and the nearest side of a building. */
function farFrom(t: Town, { kind, x, y }: Place, tile: number) {
  const last = BUILDINGS[kind].size - 1;
  const [a, b] = xyOf(t, tile);
  const across = Math.max(x - a, 0, a - x - last);
  const down = Math.max(y - b, 0, b - y - last);
  return across ** 2 + down ** 2;
}

/** Sheep graze below the olive trees, on any ground. */
const isUnderOlives = (t: Town, tile: number) => groveAt(t, tile)?.plant === 'olive';

/** The tiles of each herd of one kind, by the id of its building, the nearest first. Each tile has one herd: that of the
 * nearest building, and then of the oldest one. "more" is a building that is not there yet, "taken" is land that would be
 * built over. A herd walks across a street, but not through a house. */
export function planLand(
  t: Town,
  kind: HerdKind,
  more?: Place,
  taken = NOTHING,
  isStreet = false,
): Map<number, number[]> {
  const herds: Place[] = t.state.blds.filter((b) => b.kind === kind);
  if (more?.kind === kind) herds.push(more);
  const { tiles, within } = HERDS[kind];
  const drinking = new Set(herds.filter((b) => atTrough(t, b)).map((b) => b.id));
  const wishes: { herd: number; tile: number; far: number }[] = [];
  for (const herd of herds) {
    const ways = waysOnFoot(t, herd, longestWay(within), isStreet ? NOTHING : taken);
    for (const tile of ways.keys()) {
      if (taken.has(tile) || t.state.roads[tile]) continue;
      const underOlives = kind === 'sheep' && isUnderOlives(t, tile);
      if (!underOlives && (!feeds(t, kind, tile) || isField(t, tile))) continue;
      if (pieceAt(t, tile) || !isWithin(t, herd, tile, within)) continue;
      wishes.push({ herd: herd.id, tile, far: farFrom(t, herd, tile) });
    }
  }
  wishes.sort((a, b) => a.far - b.far || a.herd - b.herd || a.tile - b.tile);
  const land = new Map<number, number[]>(herds.map(({ id }) => [id, []]));
  const given = new Set<number>();
  for (const { herd, tile } of wishes) {
    const own = land.get(herd)!;
    if (given.has(tile) || own.length >= (drinking.has(herd) ? WATER.meadow : tiles)) continue;
    own.push(tile);
    given.add(tile);
  }
  return land;
}

/** Shares the oaks and the meadow again, after each change of the layout and when trees are grown. */
export function shareLand(t: Town) {
  if (!t.state.freePlay) return;
  for (const kind of HERD_KINDS) {
    if (!t.state.blds.some((b) => b.kind === kind)) continue;
    const land = planLand(t, kind);
    for (const b of t.state.blds) if (b.kind === kind) b.land = land.get(b.id)!;
  }
}

// ---------- the herder ----------
/** Once a month he leaves, each month to another tile of his own land. */
export function sendHerder(t: Town, b: Bld) {
  if (!b.staffed || !b.land?.length || t.state.walkers.some((w) => w.job === 'herder' && w.bld === b.id))
    return;
  const goal = b.land[(t.month() * 5 + b.id) % b.land.length];
  const ways = waysOnFoot(t, b, longestWay(HERDS[b.kind as HerdKind].within));
  if (ways.has(goal)) send(t, 'herder', b.id, wayAlong(ways, goal));
}
/** True if he is home again. */
export function herderArrives(w: Walker): boolean {
  if (w.left === 1) return true;
  w.left = 1;
  setOff(w, [...w.path].reverse(), GRAZING);
  return false;
}

export const fullHerd = (kind: HerdKind) => Math.round(HERDS[kind].tiles / HERDS[kind].tilesForOne);
/** The animals of a pig hut or a sheepfold. Null for all other buildings. They are only a picture of the yield: three
 * sheep for four tiles of meadow, one pig for each oak, and fewer after months without a herder. */
export function herdOf(t: Town, b: Bld): Herd | null {
  if (!isHerd(b)) return null;
  const tiles = b.land ?? [];
  if (b.site || !tiles.length) return { animals: 0, tiles };
  const { month } = today(t);
  const there = b.kind === 'pigs' ? PIGS_THERE[month - 1] : 1;
  const animals = Math.round(
    fullHerd(b.kind) * Math.min(landPart(b.kind, tiles.length, atTrough(t, b)), workedPart(t, b)) * there,
  );
  return { animals: Math.max(1, animals), tiles };
}

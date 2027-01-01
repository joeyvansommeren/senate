// Fields are derived from the town. They never enter a save or change a tile in the map.

import {
  BEAUTY,
  type BeautyWord,
  FAMILIES,
  type Family,
  type Grade,
  JOINED,
  LAND,
  PIECES,
  REACH,
  type Spoil,
  WORDS,
} from '../data/beauty';
import { sidesOf } from '../data/footprint';
import { DEEP, TERRAIN } from '../data/terrain';
import { care, type Neglect } from './beautyCare';
import { forgetLayout, indexPieces, piecesOf, pieceTiles, touching } from './beautyLayout';
import { newSpoils, type Spoils, updateBuildings, updateCarts, updateSource } from './beautySpoils';
import { godBeauty } from './gods';
import { greatBeauty } from './greatWorks';
import { staffGardens } from './staff';
import { theatreBeauty } from './theatre';
import type { Town } from './town';
import type { BeautyBuilding, Bld } from './types';

export function beautyWord(points: number): BeautyWord {
  if (points >= BEAUTY.splendid) return WORDS[3];
  if (points >= BEAUTY.fine) return WORDS[2];
  return points >= BEAUTY.pleasant ? WORDS[1] : WORDS[0];
}

interface Group {
  kind: BeautyBuilding['kind'];
  tiles: number;
  centre: boolean;
  mixed: boolean;
}

interface Fields {
  points: Int16Array;
  water: Uint8Array;
  trees: Uint8Array;
  river: number;
  families: Record<Family, Uint16Array[]>;
  /** Joined pieces of one family. */
  groups: Map<BeautyBuilding, Group>;
  grades: Map<BeautyBuilding, Grade>;
  lacks: Map<BeautyBuilding, Neglect>;
  spoils: Spoils;
}
const known = new WeakMap<Town, Fields>();

/** A square reach, clipped at the map edge. */
function around(size: number, tile: number, reach: number, visit: (tile: number) => void) {
  const x = tile % size;
  const y = Math.floor(tile / size);
  const x0 = Math.max(0, x - reach);
  const x1 = Math.min(size - 1, x + reach);
  const y1 = Math.min(size - 1, y + reach);
  for (let j = Math.max(0, y - reach); j <= y1; j++)
    for (let i = j * size + x0; i <= j * size + x1; i++) visit(i);
}

export function recountBeauty(t: Town) {
  if (!t.state.freePlay) return;
  forgetLayout(t);
  const { size, terrain, height } = t.map;
  const points = new Int16Array(size * size);
  const water = new Uint8Array(points.length);
  const trees = new Uint8Array(points.length);
  let river = Number.POSITIVE_INFINITY;
  for (let tile = 0; tile < points.length; tile++) {
    if (DEEP.includes(terrain[tile]) || terrain[tile] === TERRAIN.ford) {
      river = Math.min(river, height[tile]);
      around(size, tile, LAND.within, (i) => {
        water[i] = 1;
      });
    } else if (terrain[tile] === TERRAIN.wood && t.state.freePlay.felled[tile] === undefined)
      around(size, tile, LAND.within, (i) => {
        trees[i]++;
      });
  }
  if (!Number.isFinite(river)) river = 0;
  for (let i = 0; i < points.length; i++)
    points[i] = water[i] + Number(trees[i] >= LAND.trees) + Number(height[i] >= river + LAND.aboveRiver);
  const families = Object.fromEntries(
    FAMILIES.map((name) => [name, [1, 2, 3].map(() => new Uint16Array(points.length))]),
  ) as Fields['families'];
  const f: Fields = {
    points,
    water,
    trees,
    river,
    families,
    groups: new Map(),
    grades: new Map(),
    lacks: care(t).lacks,
    spoils: newSpoils(points),
  };
  known.set(t, f);
  updateBuildings(t, f.spoils);
  updateCarts(t, f.spoils);
  gradeGroups(t, f, piecesOf(t));
}

function fields(t: Town) {
  if (!known.has(t)) recountBeauty(t);
  return known.get(t)!;
}

/** A single tree can change the word only where it is the fourth one. */
export function treeChanged(t: Town, tile: number, change: 1 | -1) {
  const f = known.get(t);
  if (!f) return;
  around(t.map.size, tile, LAND.within, (i) => {
    const before = f.trees[i] >= LAND.trees;
    f.trees[i] += change;
    const after = f.trees[i] >= LAND.trees;
    if (before !== after) f.points[i] += change;
  });
  t.revision++;
}

export const beautyAt = (t: Town, tile: number) =>
  t.state.freePlay
    ? (fields(t).points[tile] ?? 0) + theatreBeauty(t, tile) + godBeauty(t, tile) + greatBeauty(t, tile)
    : 0;

/** One real view from this building. Never combine the best parts of different views. */
export function bestView(t: Town, b: Bld) {
  const [wide, deep] = sidesOf(b);
  let best = b.y * t.map.size + b.x;
  if (!t.state.freePlay) return best;
  const { points } = fields(t);
  const theatre = t.rules.theatre;
  let high =
    points[best] + (theatre ? theatreBeauty(t, best) : 0) + godBeauty(t, best) + greatBeauty(t, best);
  for (let y = b.y; y < b.y + deep; y++)
    for (let x = b.x; x < b.x + wide; x++) {
      const tile = y * t.map.size + x;
      const value =
        points[tile] + (theatre ? theatreBeauty(t, tile) : 0) + godBeauty(t, tile) + greatBeauty(t, tile);
      if (value > high) {
        high = value;
        best = tile;
      }
    }
  return best;
}
export const beautyOf = (t: Town, b: Bld) => beautyAt(t, bestView(t, b));
/** The best that this ground gets from everything around it. The temple that stands on it does not count. */
export function beautyBeside(
  t: Town,
  { kind, x, y, front, id }: Pick<Bld, 'kind' | 'x' | 'y' | 'front'> & { id?: number },
) {
  const [wide, deep] = sidesOf({ kind, front });
  const { points } = fields(t);
  let best = Number.NEGATIVE_INFINITY;
  for (let b = y; b < y + deep; b++)
    for (let a = x; a < x + wide; a++) {
      const tile = b * t.map.size + a;
      best = Math.max(
        best,
        points[tile] + theatreBeauty(t, tile) + godBeauty(t, tile, id) + greatBeauty(t, tile),
      );
    }
  return best;
}
export const isPleasant = (t: Town, b: Bld) => beautyOf(t, b) >= BEAUTY.pleasant;

/** Grade three covers all three layers. A weaker piece under it can take over immediately when it goes. */
function mark(t: Town, f: Fields, p: BeautyBuilding, grade: Grade, change: 1 | -1) {
  const layers = f.families[PIECES[p.kind].family];
  for (const tile of pieceTiles(t, p))
    around(t.map.size, tile, REACH[grade], (i) => {
      for (let k = 0; k < grade; k++) {
        const layer = layers[k];
        if (change === 1 ? layer[i]++ === 0 : --layer[i] === 0) f.points[i] += change;
      }
    });
}

function join(t: Town, f: Fields, p: BeautyBuilding, group?: Group) {
  const old = f.grades.get(p);
  const now = group && (Math.max(PIECES[p.kind].size, groupGrade(group)) as Grade);
  if (old !== now) {
    if (old) mark(t, f, p, old, -1);
    if (now) mark(t, f, p, now, 1);
  }
  if (group && now) {
    f.groups.set(p, group);
    f.grades.set(p, now);
  } else {
    f.groups.delete(p);
    f.grades.delete(p);
  }
}

function include(group: Group, p: BeautyBuilding) {
  const def = PIECES[p.kind];
  group.tiles += def.size ** 2;
  group.centre ||= def.centre;
  group.mixed ||= p.kind !== group.kind;
}
/** A centre must differ from its surroundings. Thirty copies of one small piece still give two. */
function groupGrade({ tiles, centre, mixed }: Group): Grade {
  if (tiles >= JOINED.withCentre && centre && mixed) return 3;
  return tiles >= JOINED.group ? 2 : 1;
}

/** Extending a long row usually changes only the new piece. A merger or a new grade needs the group. */
function extend(t: Town, f: Fields, p: BeautyBuilding) {
  let group: Group | undefined;
  for (const next of touching(t, p)) {
    const other = f.groups.get(next);
    if (!other) continue;
    if (group && group !== other) return false;
    group = other;
  }
  if (!group) return false;
  const larger = { ...group };
  include(larger, p);
  if (groupGrade(larger) !== groupGrade(group)) return false;
  Object.assign(group, larger);
  join(t, f, p, group);
  return true;
}

function gradeGroups(t: Town, f: Fields, starts: Iterable<BeautyBuilding>) {
  const seen = new Set<BeautyBuilding>();
  for (const start of starts) {
    if (seen.has(start) || f.lacks.has(start)) continue;
    const pieces = new Set([start]);
    const group: Group = { kind: start.kind, tiles: 0, centre: false, mixed: false };
    for (const p of pieces) {
      seen.add(p);
      include(group, p);
      for (const next of touching(t, p)) if (!f.lacks.has(next)) pieces.add(next);
    }
    for (const p of pieces) join(t, f, p, group);
  }
}

/** Knock out a bridge in a bed and both of its halves must be counted again. */
function refresh(t: Town, f: Fields, added: BeautyBuilding[], removed: BeautyBuilding[]) {
  const { lacks } = care(t);
  const starts = new Set(added);
  let changed = false;
  const drop = (p: BeautyBuilding) => {
    changed = true;
    join(t, f, p);
    for (const next of touching(t, p)) starts.add(next);
  };
  for (const p of removed) drop(p);
  for (const p of lacks.keys()) if (!f.lacks.has(p)) drop(p);
  for (const p of f.lacks.keys()) if (!lacks.has(p) && !removed.includes(p)) starts.add(p);
  f.lacks = lacks;
  if (!changed && starts.size === 1 && added.length === 1 && !lacks.has(added[0]) && extend(t, f, added[0]))
    return true;
  if (starts.size) gradeGroups(t, f, starts);
  return changed || starts.size > 0;
}

export function piecesChanged(t: Town, added: BeautyBuilding[], removed: BeautyBuilding[], inserted = false) {
  indexPieces(t, added, removed, inserted);
  staffGardens(t);
  const f = known.get(t);
  if (!f) return;
  for (const p of [...added, ...removed]) {
    if (p.across === undefined) continue;
    for (const tile of [p.tile, p.across]) {
      const b = t.bld(t.buildingAt[tile]);
      if (b) updateSource(t, f.spoils, b, true);
    }
  }
  refresh(t, f, added, removed);
}

export function careChanged(t: Town) {
  const f = known.get(t);
  if (!f) return;
  const changed = updateBuildings(t, f.spoils);
  if (refresh(t, f, [], []) || changed) t.revision++;
}

export function cartsChanged(t: Town) {
  const f = known.get(t);
  if (f) updateCarts(t, f.spoils);
}

export const conditionOf = (t: Town, p: BeautyBuilding) => fields(t).lacks.get(p) ?? 'kept';
export const gradeOf = (t: Town, p: BeautyBuilding) => fields(t).grades.get(p) ?? 0;

/** Does smoke, a herd or a busy street spoil this place? */
export function isSpoiled(t: Town, tile: number) {
  const { counts } = fields(t).spoils;
  for (const kind in counts) if (counts[kind as Spoil][tile]) return true;
  return false;
}

/** The panel can explain the word using the same counts as the rule. */
export function beautyDetails(t: Town, tile: number) {
  if (!t.state.freePlay) return null;
  const f = fields(t);
  const theatre = theatreBeauty(t, tile);
  const gods = godBeauty(t, tile);
  const bronze = greatBeauty(t, tile);
  const points = f.points[tile] + theatre + gods + bronze;
  const families = Object.fromEntries(
    FAMILIES.map((name) => [name, f.families[name].filter((layer) => layer[tile]).length]),
  ) as Record<Family, number>;
  const spoils = (Object.keys(f.spoils.counts) as Spoil[]).filter((kind) => f.spoils.counts[kind][tile]);
  return {
    points,
    ...(theatre && { theatre }),
    ...(gods && { gods }),
    ...(bronze && { bronze }),
    word: beautyWord(points),
    families,
    spoils,
    water: !!f.water[tile],
    trees: f.trees[tile] >= LAND.trees,
    high: t.map.height[tile] >= f.river + LAND.aboveRiver,
  };
}

export function pictureLevel(t: Town, b: Bld): 0 | 1 {
  return ['well', 'fountain', 'watch', 'shrine'].includes(b.kind) && beautyOf(t, b) >= BEAUTY.fine ? 1 : 0;
}

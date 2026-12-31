// Look up a tile and a border separately. A wall can stand between two occupied tiles.
import { GARDENERS, PIECES, type PieceKind } from '../data/beauty';
import { inside, neighbours, tileAt, tilesIn, xyOf } from './ground';
import type { Town } from './town';
import type { BeautyBuilding } from './types';

export type PieceSite = Pick<BeautyBuilding, 'kind' | 'tile' | 'across' | 'honour'>;

export const piecesOf = (t: Town): BeautyBuilding[] => t.state.freePlay?.pieces ?? [];

export function pieceTiles(t: Pick<Town, 'map'>, p: PieceSite) {
  if (p.across !== undefined) return [p.tile, p.across];
  const size = PIECES[p.kind].size;
  return size === 1 ? [p.tile] : tilesIn(t, ...xyOf(t, p.tile), size);
}

export const border = (a: number, b: number) => 2 * Math.min(a, b) + Number(Math.abs(a - b) > 1);

interface Crew {
  tile: number;
  left: number;
  pieces: BeautyBuilding[];
}
export interface Layout {
  tiles: Map<number, BeautyBuilding>;
  walls: Map<number, BeautyBuilding>;
  crews: Crew[];
  water: Set<BeautyBuilding>;
  sacred: Set<BeautyBuilding>;
}
const indexes = new WeakMap<Town, Layout>();

/** One crew works from its oldest bed. A large court must fit wholly in one crew's round. */
function garden(t: Town, crews: Crew[], p: BeautyBuilding) {
  const { hands, size } = PIECES[p.kind];
  const [x, y] = xyOf(t, p.tile);
  let crew = crews.find((c) => {
    if (c.left < hands) return false;
    const [a, b] = xyOf(t, c.tile);
    return Math.max(a - x, b - y, x + size - 1 - a, y + size - 1 - b) <= GARDENERS.within;
  });
  if (!crew) {
    crew = { tile: p.tile, left: GARDENERS.tiles, pieces: [] };
    crews.push(crew);
  }
  crew.left -= hands;
  crew.pieces.push(p);
}

function put(t: Town, l: Layout, p: BeautyBuilding) {
  if (p.across !== undefined) l.walls.set(border(p.tile, p.across), p);
  else for (const tile of pieceTiles(t, p)) l.tiles.set(tile, p);
  const def = PIECES[p.kind];
  if (def.hands) garden(t, l.crews, p);
  if (def.water) l.water.add(p);
  if (def.family === 'sacred') l.sacred.add(p);
}

export function forgetLayout(t: Town) {
  indexes.delete(t);
}

export function layout(t: Town) {
  let l = indexes.get(t);
  if (!l) {
    l = { tiles: new Map(), walls: new Map(), crews: [], water: new Set(), sacred: new Set() };
    for (const p of piecesOf(t)) put(t, l, p);
    indexes.set(t, l);
  }
  return l;
}

/** Changes to the order matter for water and gardeners. Undo of a removal restores that order. */
export function indexPieces(t: Town, added: BeautyBuilding[], removed: BeautyBuilding[], inserted: boolean) {
  const l = indexes.get(t);
  if (!l) return;
  if (inserted) {
    indexes.delete(t);
    return;
  }
  for (const p of removed) {
    if (p.across !== undefined) l.walls.delete(border(p.tile, p.across));
    else for (const tile of pieceTiles(t, p)) l.tiles.delete(tile);
    l.sacred.delete(p);
    l.water.delete(p);
  }
  if (removed.some((p) => PIECES[p.kind].hands)) {
    l.crews = [];
    for (const p of piecesOf(t)) if (PIECES[p.kind].hands) garden(t, l.crews, p);
  }
  for (const p of added) put(t, l, p);
}

export function pieceAt(t: Town, tile: number, across?: number) {
  if (!t.state.freePlay) return;
  if (across === undefined) return layout(t).tiles.get(tile);
  if (!neighbours(t, tile).includes(across)) return;
  return layout(t).walls.get(border(tile, across));
}

/** A building cannot straddle a wall. A street through a wall has a gate. */
export function crossesWall(t: Town, tiles: number[]) {
  if (!t.state.freePlay || tiles.length === 1 || !layout(t).walls.size) return false;
  return tiles.some((i) => neighbours(t, i).some((j) => j > i && tiles.includes(j) && pieceAt(t, i, j)));
}

/** North, east, south, west, including empty places at the edge of the map. */
function sides(t: Town, tile: number) {
  const n = t.map.size;
  return [tile - n, tile % n === n - 1 ? -1 : tile + 1, tile + n, tile % n ? tile - 1 : -1];
}

// Each end of a wall is a corner of the grid. Adjacent walls meet at a corner, even on a turn.
function ends(t: Town, p: BeautyBuilding) {
  const [x, y] = xyOf(t, p.tile);
  const stride = t.map.size + 1;
  const corner = y * stride + x;
  return p.across === p.tile + 1 ? [corner + 1, corner + 1 + stride] : [corner + stride, corner + stride + 1];
}

function atCorner(t: Town, corner: number) {
  const n = t.map.size;
  const x = corner % (n + 1),
    y = Math.floor(corner / (n + 1));
  const i = y * n + x;
  return [
    x > 0 && x < n && y > 0 ? pieceAt(t, i - n - 1, i - n) : undefined,
    y > 0 && y < n && x < n ? pieceAt(t, i - n, i) : undefined,
    x > 0 && x < n && y < n ? pieceAt(t, i - 1, i) : undefined,
    y > 0 && y < n && x > 0 ? pieceAt(t, i - n - 1, i - 1) : undefined,
  ];
}

/** Trees along a street stand on every second tile, so a row goes on over one tile. */
function rowOf(t: Town, p: BeautyBuilding) {
  const [x, y] = xyOf(t, p.tile);
  return [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ].flatMap(([dx, dy]) => {
    const next = inside(t, x + dx, y + dy) ? pieceAt(t, tileAt(t, x + dx, y + dy)) : undefined;
    return next?.kind === p.kind ? [next] : [];
  });
}

/** Shared sides, never a diagonal. A wall can meet an urn on either side. */
export function touching(t: Town, p: BeautyBuilding) {
  const found = new Set<BeautyBuilding>();
  const add = (next?: BeautyBuilding) => {
    if (next && next !== p && PIECES[next.kind].family === PIECES[p.kind].family) found.add(next);
  };
  if (p.across !== undefined) {
    for (const corner of ends(t, p)) for (const next of atCorner(t, corner)) add(next);
    add(pieceAt(t, p.tile));
    add(pieceAt(t, p.across));
  } else {
    for (const tile of pieceTiles(t, p))
      for (const next of sides(t, tile)) {
        add(pieceAt(t, next));
        if (PIECES[p.kind].family === 'stone' && next >= 0) add(pieceAt(t, tile, next));
      }
    if (PIECES[p.kind].joins === 'row') for (const next of rowOf(t, p)) found.add(next);
  }
  return found;
}

const mask = (sides: boolean[]) => sides.reduce((bits, on, index) => (on ? bits | (1 << index) : bits), 0);

/** Four bits, north 1 through west 8. For walls ask at each end, to draw corners and posts. */
export function joinShape(t: Town, p: BeautyBuilding, end: 0 | 1 = 0) {
  const { joins } = PIECES[p.kind];
  if (p.across !== undefined) return mask(atCorner(t, ends(t, p)[end]).map(Boolean));
  if (joins === 'none') return 0;
  return mask(
    sides(t, p.tile).map((tile) => {
      const other = pieceAt(t, tile);
      if (other?.kind === p.kind) return true;
      return p.kind === 'hedge' && tile >= 0 && !!pieceAt(t, p.tile, tile);
    }),
  );
}

export const overStreet = (kind: PieceKind) => ['hedge', 'paving', 'pergola'].includes(kind);
export function hasGate(t: Town, p: BeautyBuilding) {
  if (p.across === undefined) return !!t.state.roads[p.tile] && PIECES[p.kind].joins === 'line';
  const [a, b] = [p.tile, p.across];
  return !!(
    (t.state.roads[a] && (t.state.roads[b] || t.buildingAt[b])) ||
    (t.state.roads[b] && t.buildingAt[a])
  );
}

export function insideBuilding(t: Town, tile: number, across: number) {
  const id = t.buildingAt[tile];
  return !!id && id === t.buildingAt[across];
}

// A drag and a single building use the same price, checks, payment and undo.

import { BRICK_PIECES, PIECES, type PieceKind } from '../data/beauty';
import { REFUND, STREET_COST } from '../data/rules';
import { TERRAIN } from '../data/terrain';
import { BEAUTY_PROBLEMS, PLACE_PROBLEMS } from '../data/text/rules';
import { goesUnder } from './aqueduct';
import { piecesChanged } from './beauty';
import { type PieceSite, pieceAt, piecesOf, pieceTiles } from './beautyLayout';
import { sitesFor } from './beautySites';
import { buildsInBrick } from './bricks';
import { note } from './coins';
import { isField } from './fieldLand';
import { returnBids } from './forum';
import { add, countUsed } from './goods';
import { canPave, isTaken, streetReason, tilesIn, xyOf } from './ground';
import { shareLand } from './herds';
import { rollBlocks } from './pit';
import { hasPieceLostGround } from './pitLand';
import { giveBack } from './places';
import { availableAt, isOpenStore, roomToReturn } from './stores';
import type { Town } from './town';
import type { BeautyBuilding } from './types';

export { pieceAt };
export interface Design {
  pieces: PieceSite[];
  roads: number[];
}
/** Units of bricks in the stores that nobody was promised. */
const bricksReady = (t: Town) =>
  t
    .listOf('beauty stores', ['store'])
    .reduce((sum, b) => sum + (isOpenStore(b) ? availableAt(t, b, 'brick') : 0), 0);
export function costOf(t: Town, { pieces, roads }: Design) {
  const cost = { coins: roads.length * STREET_COST, brick: 0, pottery: 0, wood: 0, water: 0, gardenTiles: 0 };
  for (const p of pieces) {
    const { coins, pottery, wood, water, hands } = PIECES[p.kind];
    cost.coins += coins;
    cost.pottery += pottery;
    cost.wood += wood;
    cost.water += water;
    cost.gardenTiles += hands;
    if (BRICK_PIECES.includes(p.kind)) cost.brick += pottery;
  }
  cost.brick = cost.brick && buildsInBrick(t.state.freePlay) ? Math.min(cost.brick, bricksReady(t)) : 0;
  cost.pottery -= cost.brick;
  return cost;
}

interface Payment {
  store: number;
  good: 'brick' | 'pottery' | 'wood';
  units: number;
}

/** Nothing is paid until the last tile fits and the last unit is found. */
export function checkDesign(t: Town, design: Design) {
  const pieces = design.pieces.map(({ kind, tile, across, honour }) => ({ kind, tile, across, honour }));
  const roads = new Set(design.roads);
  if (!t.state.freePlay) return BEAUTY_PROBLEMS.free;
  if (!pieces.length && !roads.size) return BEAUTY_PROBLEMS.empty;
  const blocked = design.roads.find((i) => Number.isInteger(i) && !t.state.roads[i] && !canPave(t, i));
  if (blocked !== undefined) return streetReason(t, blocked);
  if (!goesUnder(t, design.roads)) return PLACE_PROBLEMS.arches;
  if (
    roads.size !== design.roads.length ||
    design.roads.some((i) => !Number.isInteger(i) || !canPave(t, i) || isField(t, i))
  )
    return PLACE_PROBLEMS.taken;
  const problem = sitesFor(t, pieces, roads);
  if (problem) return problem;
  const price = costOf(t, design);
  const goods: Payment[] = [];
  return { pieces, roads, price, goods, shortage: gather(t, price, goods) };
}

/** A plan can still show the effect of a garden the player cannot yet afford. */
function gather(t: Town, price: ReturnType<typeof costOf>, goods: Payment[]) {
  if (price.coins && t.state.money - price.coins < t.creditLimit)
    return PLACE_PROBLEMS.money(price.coins, Math.floor(t.state.money));
  for (const good of ['brick', 'pottery', 'wood'] as const) {
    let left = price[good];
    if (!left) continue;
    for (const b of t.listOf('beauty stores', ['store'])) {
      if (!isOpenStore(b)) continue;
      const units = Math.min(left, availableAt(t, b, good));
      if (units) goods.push({ store: b.id, good, units });
      left -= units;
      if (!left) break;
    }
    if (left) return BEAUTY_PROBLEMS.goods(left, good);
  }
  return '';
}

function pay(t: Town, coins: number) {
  t.state.money -= coins;
  note(t, 'building', -coins);
  t.revision++;
}

export function updatePieces(
  t: Town,
  added: BeautyBuilding[],
  removed: BeautyBuilding[],
  streets: boolean,
  inserted = false,
) {
  piecesChanged(t, added, removed, inserted);
  if (streets) t.rebuild(true);
  else if (
    [...added, ...removed].some(
      (p) => p.across === undefined && pieceTiles(t, p).some((i) => t.map.terrain[i] === TERRAIN.meadow),
    )
  )
    shareLand(t);
  // Most pieces change no street and no home, so nobody rebuilds the town for them. A block can still lie below one.
  rollBlocks(t);
}

/** Recheck before spending. A cart may have claimed the pottery since the pointer moved. */
export function buildDesign(t: Town, design: Design): BeautyBuilding[] | null {
  const checked = checkDesign(t, design);
  if (typeof checked === 'string' || checked.shortage) return null;
  const { pieces, roads, price, goods } = checked;
  const built = pieces.map((p) => ({ id: t.state.next++, ...p }));
  const free = t.state.freePlay!;
  free.pieces ??= [];
  const all = free.pieces;
  for (const { store, good, units } of goods) {
    add(t.bld(store)!, good, -units);
    countUsed(t, good, units);
  }
  // New street may give a round a better walk. Undo takes the street away, so it must give the old walk back.
  const rounds = roads.size ? JSON.stringify(t.state.beats) : undefined;
  for (const tile of roads) t.state.roads[tile] = 1;
  for (const p of built) {
    all.push(p);
    if (p.honour && !free.deeds.includes(p.honour) && !free.seen.includes(p.honour)) free.seen.push(p.honour);
  }
  pay(t, price.coins);
  updatePieces(t, built, [], !!roads.size);
  const since = t.state.tick;
  const gone = () => built.filter((p) => hasPieceLostGround(t, p));
  const gives = () => ({
    goods: goods.length > 0,
    ...t.backFor(
      since,
      price.coins,
      () => {
        const there = new Set(all);
        return built.reduce((sum, p) => sum + (there.has(p) ? refundOf(t, p) : 0), 0);
      },
      () => gone().reduce((sum, p) => sum + refundOf(t, p), 0),
    ),
  });
  const undo = () => {
    const back = gives().coins;
    // Some of it he took away, and then the men cut there. That part is over, and gave its coins already.
    const lost = gone();
    if (lost.length) for (const p of built) if (all.includes(p)) all.splice(all.indexOf(p), 1);
    if (!lost.length) all.splice(all.length - built.length, built.length);
    for (const tile of roads) t.state.roads[tile] = 0;
    if (rounds) t.state.beats = JSON.parse(rounds);
    for (const { store, good, units } of t.isLate(since) ? [] : goods) {
      const b = t.bld(store);
      const back = b ? Math.min(units, roomToReturn(t, b, good)) : 0;
      if (b) add(b, good, back);
      // Time has not gone back. The original store may have filled while the garden stood.
      const lost = back < units ? giveBack(t, good, units - back, b) : 0;
      countUsed(t, good, lost - units);
    }
    returnBids(t, 'building', back, since);
    pay(t, -back);
    updatePieces(
      t,
      [],
      built.filter((p) => !lost.includes(p)),
      !!roads.size,
    );
  };
  t.remember(Object.assign(undo, { gives }));
  return built;
}

export const placePiece = (t: Town, kind: PieceKind, tile: number, across?: number, honour?: string) =>
  buildDesign(t, { pieces: [{ kind, tile, across, honour }], roads: [] })?.[0] ?? null;

const refundOf = (t: Town, { kind, id }: BeautyBuilding) =>
  t.refundAfterRelief(id, Math.floor(PIECES[kind].coins * REFUND));
/** A wall stands between two tiles, so a building on one of them does not take its place. */
const isPieceTaken = (t: Town, { kind, tile, across }: BeautyBuilding) =>
  across === undefined && isTaken(t, tilesIn(t, ...xyOf(t, tile), PIECES[kind].size));
/** Passing the tile on the other side selects a wall instead of a building or a street. */
export function removePieceAt(t: Town, tile: number, across?: number) {
  const piece = pieceAt(t, tile, across);
  if (!piece) return false;
  const pieces = piecesOf(t);
  const index = pieces.indexOf(piece);
  const gift = t.state.freePlay?.bench?.placed?.id === piece.id;
  const refund = gift ? 0 : refundOf(t, piece);
  pieces.splice(index, 1);
  pay(t, -refund);
  updatePieces(t, [], [piece], false);
  t.remember(
    () => {
      pieces.splice(index, 0, piece);
      pay(t, refund);
      updatePieces(t, [piece], [], false, true);
      return true;
    },
    () => hasPieceLostGround(t, piece) || isPieceTaken(t, piece),
  );
  return true;
}

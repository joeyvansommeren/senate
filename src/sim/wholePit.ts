// Is the pit of a save whole? Only a free town from after this rule has one.

import { PIECES } from '../data/beauty';
import { BUILDINGS } from '../data/buildings';
import { type Size, sizeOf, spanOf } from '../data/footprint';
import { BLOCK_WORK, PIT } from '../data/rockFields';
import { scenarioHas } from '../data/scenarios';
import { BANKS, QUARRY } from '../data/stone';
import { BUILDABLE } from '../data/terrain';
import { MONTH } from '../data/year';
import { fieldAt, rockFieldsOf, sidesOf } from './pitLand';
import type { Bld, Dig, MapDef, State } from './types';

const isWhole = (n: unknown, from: number, to: number): n is number =>
  Number.isInteger(n) && (n as number) >= from && (n as number) <= to;
const isRecord = (one: unknown): one is Record<number, number> =>
  !!one && typeof one === 'object' && !Array.isArray(one);

/** A yard needs level, open ground. The rock lies beside it and not below it. */
export function isYardPlace({ size, terrain, height }: MapDef, { x, y }: Pick<Bld, 'x' | 'y'>) {
  const side = BUILDINGS.quarry.size;
  if (!isWhole(x, 0, size - side) || !isWhole(y, 0, size - side)) return false;
  for (let j = y; j < y + side; j++)
    for (let i = x; i < x + side; i++) {
      const tile = j * size + i;
      if (!BUILDABLE.includes(terrain[tile]) || height[tile] !== height[y * size + x]) return false;
    }
  return true;
}

export function wholePit({ freePlay, blds, roads, walkers, tick }: State, map: MapDef): boolean {
  const pit = freePlay?.pit;
  if (!pit) return !blds.some((b) => b.dig !== undefined) && !walkers.some((w) => w.job === 'ox');
  if ((freePlay.scenario && !scenarioHas(freePlay.scenario.id, 'stone')) || freePlay.cut || freePlay.bare)
    return false;
  const { floors, since, first, blocks, lost } = pit;
  if (lost !== undefined && !(isWhole(lost, 1, Number.MAX_SAFE_INTEGER) as boolean)) return false;
  if (![floors, since, first].every(isRecord)) return false;
  if (
    blocks !== undefined &&
    (!Array.isArray(blocks) ||
      !blocks.length ||
      new Set(blocks).size !== blocks.length ||
      !blocks.every((tile) => isWhole(tile, 0, roads.length - 1) && floors[tile] === undefined))
  )
    return false;
  const tiles = Object.keys(floors).map(Number);
  const now = Math.floor(tick / MONTH);
  if (Object.keys(since).length !== tiles.length) return false;
  const taken = takenTiles(blds, freePlay.pieces ?? [], freePlay.ruins ?? [], map);
  for (const tile of Object.keys(freePlay.fields ?? {})) taken.add(Number(tile));
  for (const { tiles: cut } of freePlay.irrigation?.ditches ?? []) for (const tile of cut) taken.add(tile);
  for (const tile of freePlay.irrigation?.troughs ?? []) taken.add(tile);
  for (const tile of tiles) {
    const field = fieldAt(map, tile);
    if (!field || !isWhole(floors[tile], 0, PIT.floors) || !isWhole(since[tile], 0, now)) return false;
    if (roads[tile] || taken.has(tile) || first[field.id] === undefined) return false;
    // A ledge stays round the second floor.
    if (floors[tile] === PIT.floors && !sidesOf(map, tile).every((side) => floors[side] >= 1)) return false;
  }
  for (const [id, tile] of Object.entries(first)) {
    const field = rockFieldsOf(map).find((one) => one.id === Number(id));
    if (!field?.tiles.includes(tile) || floors[tile] === undefined) return false;
  }
  const cutNow = blds.flatMap(({ dig }) => (dig?.tile === undefined ? [] : [dig.tile]));
  if (new Set(cutNow).size !== cutNow.length) return false;
  const oxen = walkers.filter((w) => w.job === 'ox');
  if (new Set(oxen.map((w) => w.bld)).size !== oxen.length) return false;
  for (const { bld, left, place, carry, units } of oxen) {
    if (blds.find((b) => b.id === bld)?.kind !== 'quarry' || carry !== undefined || units !== undefined)
      return false;
    if (
      left === 1 || left === 3
        ? place !== undefined
        : (left !== undefined && left !== 2) || !isWhole(place, 0, roads.length - 1)
    )
      return false;
  }
  return blds.every(
    ({ kind, dig }) => dig === undefined || (kind === 'quarry' && isDig(dig, floors, roads.length)),
  );
}
/** While a block waits beside the pit, the work of the last tick can be a little more than the whole. */
const MOST_CUT =
  BLOCK_WORK +
  (BUILDINGS.quarry.jobs + QUARRY.helpers) * Math.max(...Object.values(BANKS).map((one) => one.perYear));
function isDig({ tile, cut, loose, cart, block }: Dig, floors: Record<number, number>, size: number) {
  return (
    isWhole(cut, 0, MOST_CUT) &&
    (tile === undefined || isWhole(floors[tile], 0, PIT.floors - 1)) &&
    (loose === undefined || (isWhole(loose, 0, size - 1) && floors[loose] === undefined)) &&
    // Somebody can build over the way of the ox: then the block waits for the next tick without him.
    (cart === undefined || (cart === true && block === undefined)) &&
    (block === undefined || isWhole(block, 0, BLOCK_WORK - 1))
  );
}
function takenTiles(
  blds: State['blds'],
  pieces: NonNullable<NonNullable<State['freePlay']>['pieces']>,
  ruins: NonNullable<NonNullable<State['freePlay']>['ruins']>,
  { size }: MapDef,
) {
  const taken = new Set<number>();
  const cover = (corner: number, ground: Size) => {
    const [wide, deep] = spanOf(ground);
    for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) taken.add(corner + j * size + i);
  };
  for (const b of [...blds, ...ruins]) cover(b.y * size + b.x, sizeOf(b));
  for (const { kind, tile, across } of pieces) if (across === undefined) cover(tile, PIECES[kind].size);
  return taken;
}

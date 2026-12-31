// The shortest ditch from fresh water to a field that has none: for the sign writer, and for a player with the tool in his
// hand. It is only a proposal, and previewDitch() has the last word.
import { WATER } from '../data/irrigation';
import { TERRAIN } from '../data/terrain';
import { pieceAt } from './beautyLayout';
import { crossingAt } from './crossingLine';
import { previewDitch } from './ditches';
import { ditchGround, dug, freshBank } from './ditchLine';
import { fieldsOf, isWet } from './fieldLand';
import { neighbours, xyOf } from './ground';
import type { Town } from './town';
import type { Bld } from './types';

/** A field further from the water is no first ditch. */
const FAR = 14;
const isFree = (t: Town, tile: number) =>
  ditchGround(t.map.terrain[tile]) &&
  t.map.terrain[tile] !== TERRAIN.marsh &&
  !t.buildingAt[tile] &&
  !t.state.roads[tile] &&
  !dug(t, tile) &&
  !pieceAt(t, tile) &&
  !crossingAt(t, tile);

/** The tiles of the ditch, from the bank to the field. Water never climbs, so the search goes up from the field. */
export function ditchTo(t: Town, field: Bld): number[] | undefined {
  const { height } = t.map;
  const wanted = fieldsOf(t, field.id);
  const own = wanted.map((tile) => ({ at: xyOf(t, tile), up: height[tile] }));
  const waters = (tile: number) => {
    const [x, y] = xyOf(t, tile);
    return own.some(
      ({ at: [a, b], up }) => Math.abs(a - x) + Math.abs(b - y) <= WATER.reach && up <= height[tile],
    );
  };
  const before = new Map<number, number>();
  let now = [...new Set(wanted.flatMap((tile) => around(t, tile)))].filter(
    (tile) => isFree(t, tile) && waters(tile),
  );
  for (const tile of now) before.set(tile, -1);
  for (let step = 0; step < FAR && now.length; step++) {
    const later: number[] = [];
    for (const tile of now) {
      if (neighbours(t, tile).some((next) => freshBank(t.map, next) && height[next] >= height[tile])) {
        const way = [tile];
        while (before.get(way.at(-1)!)! >= 0) way.push(before.get(way.at(-1)!)!);
        const { why, gains } = previewDitch(t, way);
        if (!why && (gains.get(field.id) ?? 0) > 0) return way;
        continue;
      }
      for (const next of neighbours(t, tile)) {
        if (before.has(next) || !isFree(t, next) || height[next] < height[tile]) continue;
        before.set(next, tile);
        later.push(next);
      }
    }
    now = later;
  }
  return undefined;
}
/** All tiles from which a ditch could still reach this one. */
function around(t: Town, tile: number) {
  const { size } = t.map;
  const [x, y] = xyOf(t, tile);
  const all: number[] = [];
  for (let j = -WATER.reach; j <= WATER.reach; j++)
    for (let i = -WATER.reach; i <= WATER.reach; i++)
      if (x + i >= 0 && y + j >= 0 && x + i < size && y + j < size) all.push((y + j) * size + x + i);
  return all;
}

/** The fields that a ditch would help, each with that ditch. */
export function ditchesFor(t: Town): { field: Bld; tiles: number[] }[] {
  if (!t.rules.water) return [];
  return t.listOf('farmhouses', ['farmhouse']).flatMap((field) => {
    if (field.site || field.paused || fieldsOf(t, field.id).some((tile) => isWet(t, tile))) return [];
    const tiles = ditchTo(t, field);
    return tiles ? [{ field, tiles }] : [];
  });
}

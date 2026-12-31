// Who washes gold makes the stream brown, from the hut down into the lake. How far down a place lies never changes. The program of
// the ground knows it for each tile, and only the two numbers of brownOf() change: so no ground is drawn again.
import { GOLD, GOLD_MOUTHS } from '../data/gold';
import { banksOfGold, goldOf, washerOf } from '../sim/gold';
import type { Town } from '../sim/town';
import type { MapDef } from '../sim/types';
import { isWet } from './moods';

const streams = new WeakMap<MapDef, Set<number>>();
/** The water above the mouth: it lies higher than the lake. */
function streamOf(map: MapDef): Set<number> {
  let stream = streams.get(map);
  if (stream) return stream;
  stream = new Set();
  streams.set(map, stream);
  const mouth = GOLD_MOUTHS[map.key];
  if (!mouth) return stream;
  const { size, terrain, height } = map;
  const lake = height[(mouth[1] + 1) * size + mouth[0]];
  stream.add(mouth[1] * size + mouth[0]);
  for (const tile of stream)
    for (const next of [tile - size, tile - 1, tile + 1, tile + size])
      if (isWet(terrain[next]) && height[next] > lake) stream.add(next);
  return stream;
}

/** 0: this map has no gold. From 1 to 2 down the stream, and from 2 to 3 out into the lake. At 3 the water is always clear. */
export function downStream(map: MapDef, x: number, y: number, tile: number): number {
  const mouth = GOLD_MOUTHS[map.key];
  if (!mouth) return 0;
  if (streamOf(map).has(tile)) return 1 + y / map.size;
  const far = Math.hypot(x - mouth[0] - 0.5, y - mouth[1] - 1) / GOLD.plume;
  return 2 + Math.min(1, far);
}

/** From which place down the water is brown, and how brown, 0 to 1. The spring flood takes the most of it away. */
export function brownOf(t: Town): [from: number, much: number] {
  const last = goldOf(t)?.last;
  if (last === undefined) return [3, 0];
  const hut = washerOf(t);
  // The hut may be gone, and the water still brown.
  const banks = banksOfGold(t.map);
  const first = Math.min(banks.length - 1, ...Object.keys(goldOf(t)!.sand).map(Number));
  const row = hut ? hut.y + 1 : banks[first].rows[1];
  const months = t.month() - last;
  const much = months <= 1 ? 1 : months <= GOLD.brown ? 0.5 : 0;
  return [1 + row / t.map.size, much];
}

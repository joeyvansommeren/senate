// The annals and the income checks follow the same player for all ten years.
import type { AnnalYear, MapDef } from '../../src/sim/types';
import { type FreeYear, liveFree } from './freeYears';
import { Steward, TRADES } from './steward';

const played = new Map<MapDef, { years: FreeYear[]; annals: AnnalYear[] }>();
export function mixedTown(map: MapDef) {
  if (!played.has(map)) {
    const player = new Steward(map, TRADES.mixed, { pause: 140, people: 1000 });
    const years = liveFree(player, 10);
    played.set(map, { years, annals: player.t.state.freePlay!.annals! });
  }
  return structuredClone(played.get(map)!);
}

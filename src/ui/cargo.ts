import { loadCount, loadsOf } from '../data/text';
import type { Town } from '../sim/town';
import type { Good, TradeTrip } from '../sim/types';

// Exports already collected and imports not yet unloaded. Empty stops and promises carry nothing.
export function cargo(t: TradeTrip) {
  const goods = Object.entries(t.load)
    .filter(([, n]) => n > 0)
    .map(([name, n]) => [name as Good, n] as const);
  for (const stop of t.stops) if (stop.way === 'in' && stop.units > 0) goods.push([stop.good, stop.units]);
  return goods;
}
export function manifests(t: Town) {
  return t.state.walkers.flatMap(({ trip }) => {
    if (!trip) return [];
    const goods = cargo(trip);
    return goods.length ? [{ trip, goods }] : [];
  });
}
/** With the word, because half a load is no number of carts: "1.5 loads". Nothing is only "0". */
export function onRoad(t: Town) {
  const units = manifests(t).reduce((sum, { goods }) => sum + goods.reduce((n, [, one]) => n + one, 0), 0);
  return units ? loadsOf(Number(loadCount(units).replaceAll(',', ''))) : '0';
}

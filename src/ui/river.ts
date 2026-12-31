// The row about the river in the panel of a building on the low ground.
import { HIGH_WATER } from '../data/highWater';
import { exactLoads, RIVER_WORDS, WATER_LINE } from '../data/text';
import { floodPrice, floodRisk } from '../sim/flood';
import { grainAtRisk, highWaterAt, isDryStore, WATER_MEASURES } from '../sim/highWater';
import { availableAt } from '../sim/stores';
import type { Bld, Kind } from '../sim/types';
import { game } from './game';

type Site = { kind: Kind; x: number; y: number };
/** A plan has no households yet. Give the rate per floor and the bill for the other buildings. */
export function riverTip(sites: Site[]) {
  if (!game.town.state.freePlay?.flood) return '';
  let buildings = 0,
    floor = 0;
  for (const { kind, x, y } of sites) {
    const price = floodPrice(game.town, kind, x, y);
    if (kind === 'plot') floor = Math.max(floor, price);
    else buildings += price;
  }
  if (!buildings && !floor) return '';
  return floodRisk(game.town) ? RIVER_WORDS.tip(buildings, floor) : RIVER_WORDS.row;
}

export function riverNote(sites: Site[]) {
  const line = riverTip(sites);
  return line && `<p class="warn">${line}.</p>`;
}

const row = (label: string, value: string) => `<div><dt><span>${label}</span></dt><dd>${value}</dd></div>`;

export function riverRow(b: Bld) {
  const t = game.town;
  const coins = floodPrice(t, b.kind, b.x, b.y, Math.max(1, b.floors));
  const cost = coins && floodRisk(t) ? row(RIVER_WORDS.row, RIVER_WORDS.costs(coins)) : '';
  if (!t.state.freePlay?.flood || t.state.freePlay.scenario?.state !== 'open') return cost;
  if (isDryStore(t, b)) return row(WATER_LINE.dry, exactLoads(availableAt(t, b, 'grain')));
  if (coins && b.kind === 'granary' && !cost) return row(RIVER_WORDS.row, WATER_LINE.excluded);
  const next = [HIGH_WATER.first, HIGH_WATER.second].find((rise) => t.state.tick < highWaterAt(rise));
  if (!coins || next === undefined) return cost;
  if (b.kind === 'granary') return cost + row(WATER_LINE.atRisk, exactLoads(grainAtRisk(t, b, next)));
  if (b.kind === 'plot' && b.live && next === HIGH_WATER.second)
    return cost + row(WATER_LINE.short, String(WATER_MEASURES.handsShort({ t })));
  return cost;
}

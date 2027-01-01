// Some days of wind in October. Boats stay on the bank, a few trees fall, and homes that stand in the open lose some tiles.
// A tree beside a home keeps the wind off. See docs/plan/24-weather.md.

import { BUILDINGS } from '../data/buildings';
import { sidesOf } from '../data/footprint';
import { textHash } from '../data/hash';
import { TREES } from '../data/land';
import { TERRAIN } from '../data/terrain';
import { STORM, WEATHER_AT } from '../data/weather';
import { MONTH } from '../data/year';
import { treeChanged } from './beauty';
import { piecesOf } from './beautyLayout';
import { note } from './coins';
import { countMade } from './goods';
import { isHidden } from './hidden';
import { giveBack } from './places';
import type { Town } from './town';
import { isGrown, oaksOfPigs } from './trees';
import type { Bld } from './types';
import { stormAtSea } from './voyages';
import { weatherIn, yearOfTown } from './weather';

/** Trees that a player plants. */
const PLANTED = ['plane', 'cypress', 'almond'];
/** The tick at which it is over, and the town counts what fell. */
const ENDS_AT = Math.round(STORM.to * MONTH);

/** How hard it blows, 0 to 1. */
export function windNow(t: Town): number {
  const last = t.state.freePlay?.storm?.last;
  if (last === undefined || t.month() !== last) return 0;
  const part = (t.state.tick % MONTH) / MONTH;
  if (part <= STORM.from || part >= STORM.to) return 0;
  return Math.min(1, (part - STORM.from) / STORM.fades, (STORM.to - part) / STORM.fades);
}
/** The town sees it coming for two weeks. */
export function isStormNear(t: Town) {
  const { last } = t.state.freePlay?.storm ?? {};
  return last === t.month() && (t.state.tick % MONTH) / MONTH <= STORM.from;
}
/** What fell is counted, and the news of it may wait a while for its turn on the wall. */
export function isStormJustOver(t: Town) {
  const { last, paid } = t.state.freePlay?.storm ?? {};
  return paid !== undefined && last !== undefined && t.month() - last < 2;
}

/** What keeps the wind off, by tile. */
function shelters(t: Town): (b: Bld) => boolean {
  const { size, height, terrain } = t.map;
  const planted = new Set(piecesOf(t).flatMap(({ kind, tile }) => (PLANTED.includes(kind) ? [tile] : [])));
  const groves = t.state.freePlay?.groves ?? {};
  return (b) => {
    const level = height[b.y * size + b.x];
    const end = BUILDINGS[b.kind].size - 1 + STORM.shelter;
    for (let y = Math.max(0, b.y - STORM.shelter); y <= Math.min(size - 1, b.y + end); y++)
      for (let x = Math.max(0, b.x - STORM.shelter); x <= Math.min(size - 1, b.x + end); x++) {
        const tile = y * size + x;
        const isTree = terrain[tile] === TERRAIN.wood && isGrown(t, tile);
        if (isTree || planted.has(tile) || groves[tile] || height[tile] > level) return true;
      }
    return false;
  };
}
/** Homes that the wind can reach. */
export function openHomes(t: Town): Bld[] {
  if (!t.state.freePlay?.storm) return [];
  const isSheltered = shelters(t);
  return t.state.blds.filter((b) => b.kind === 'plot' && b.live && !b.site && !isSheltered(b));
}
/** Coins for the tiles that fly from these homes. */
export const stormBill = (t: Town, homes: number) =>
  t.state.money < STORM.coins ? 0 : Math.min(STORM.most, Math.ceil(homes / STORM.every) * STORM.tiles);

/** The trees that go, always the same ones in the same town and year: near the houses, and never an oak of the pigs. */
function fallen(t: Town): number[] {
  const { start } = t.state.freePlay!;
  const { size, terrain } = t.map;
  const near = new Set<number>();
  for (const b of t.state.blds) {
    const [right, down] = sidesOf(b).map((side) => side - 1 + STORM.near);
    for (let y = Math.max(0, b.y - STORM.near); y <= Math.min(size - 1, b.y + down); y++)
      for (let x = Math.max(0, b.x - STORM.near); x <= Math.min(size - 1, b.x + right); x++)
        near.add(y * size + x);
  }
  const taken = oaksOfPigs(t);
  // Nobody loses the tree under his axe.
  for (const w of t.state.walkers) if (w.job === 'woodman') taken.add(w.place!);
  return [...near]
    .filter((tile) => terrain[tile] === TERRAIN.wood && isGrown(t, tile) && !taken.has(tile))
    .map((tile) => ({ tile, turn: textHash(start!, 'storm', t.month(), tile) }))
    .sort((a, b) => a.turn - b.turn || a.tile - b.tile)
    .slice(0, STORM.trees)
    .map(({ tile }) => tile);
}

export function stepStorm(t: Town, tickOfMonth: number) {
  const book = t.state.freePlay?.storm;
  if (!book) return;
  const month = t.month();
  if (tickOfMonth === WEATHER_AT) {
    if (isHidden(t, 'storm')) return;
    if (month % 12 !== STORM.month || month < STORM.after || weatherIn(t, yearOfTown(t)) !== 'storm') return;
    t.state.freePlay!.storm = { last: month };
  } else if (tickOfMonth === ENDS_AT && book.last === month) {
    const homes = openHomes(t).length;
    const trees = fallen(t);
    for (const tile of trees) {
      t.state.freePlay!.felled[tile] = month;
      treeChanged(t, tile, -1);
    }
    // What finds no room in a store goes to the kitchens, and nobody counts it.
    const units = trees.length * TREES.wood;
    const kept = units - giveBack(t, 'wood', units);
    if (kept) countMade(t, 'wood', kept);
    const paid = stormBill(t, homes);
    t.state.money -= paid;
    note(t, 'upkeep', -paid);
    Object.assign(book, { paid, trees: trees.length });
    stormAtSea(t);
    t.revision++;
  }
}
/** Coins that the wind takes on this very tick. */
export function stormPaidNow(t: Town) {
  const { last, paid = 0 } = t.state.freePlay?.storm ?? {};
  return last !== undefined && t.state.tick === last * MONTH + ENDS_AT ? paid : 0;
}

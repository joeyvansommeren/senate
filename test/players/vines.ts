// The same town two or four times, from the same day: without a press, with one of them, and with both.
import { BUILDINGS } from '../../src/data/buildings';
import { HANDSOME } from '../../src/data/homes';
import { partnersOf } from '../../src/data/trade';
import { GROVE, PLANTS } from '../../src/data/vines';
import { MONTH } from '../../src/data/year';
import { foodMonths } from '../../src/sim/goods';
import { gapTo, placeProblem, tilesIn, xyOf } from '../../src/sim/ground';
import { isHill, layPress, plantOf, previewPress, waitOfPress } from '../../src/sim/groves';
import { countPeople } from '../../src/sim/homes';
import { Town } from '../../src/sim/town';
import { mostLoads, setTrade } from '../../src/sim/trade';
import type { Bld } from '../../src/sim/types';
import type { Steward } from './steward';

export type PressKind = 'winePress' | 'olivePress';
/** Hill tiles that a press here could reach. Quick to count, so it goes before everything else. */
function hillAround(t: Town, x: number, y: number) {
  const { size } = t.map;
  const last = BUILDINGS.winePress.size + GROVE.reach;
  let hill = 0;
  for (let b = Math.max(0, y - GROVE.reach); b < Math.min(size, y + last); b++)
    for (let a = Math.max(0, x - GROVE.reach); a < Math.min(size, x + last); a++)
      hill += Number(isHill(t, b * size + a));
  return hill;
}
/** The hill nearest to the streets that has room for all plants. */
export function buildPress(t: Town, kind: PressKind, isFree = (_tile: number) => true): Bld | undefined {
  const spots: { x: number; y: number; gap: number[]; worth: number }[] = [];
  for (let tile = 0; tile < t.map.size ** 2; tile++) {
    const [x, y] = xyOf(t, tile);
    if (hillAround(t, x, y) < GROVE.most) continue;
    // He sees the red house on a slope, and does not click there.
    const problem = placeProblem(t, kind, x, y);
    if (problem && problem !== 'street') continue;
    const { plants, units } = previewPress(t, kind, x, y);
    if (plants.length < GROVE.most || !plants.every(isFree)) continue;
    if (!tilesIn(t, x, y, BUILDINGS[kind].size).every(isFree)) continue;
    const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)));
    // A tile of street costs about as much as half a unit a year is worth.
    if (gap) spots.push({ x, y, gap, worth: units - gap.length / 2 });
  }
  for (const { x, y, gap } of spots.sort((a, b) => b.worth - a.worth).slice(0, 40)) {
    if (gap.length && !t.pave(gap)) continue;
    const b = layPress(t, kind, x, y);
    if (b) return b;
    if (gap.length) t.undo();
  }
  return undefined;
}
/** Every partner who buys wine or oil may have it. The shops take theirs from the same store. */
export function sellJars(t: Town) {
  for (const good of [PLANTS.vine.good, PLANTS.olive.good])
    for (const partner of partnersOf(t.map))
      if (mostLoads(t, partner, good, 'sell')) setTrade(t, partner, good, { kind: 'sell', loads: 0 });
}

export function liveWith(settled: Town, kinds: PressKind[], years: number) {
  const t = new Town(settled.map, structuredClone(settled.state));
  const built = kinds.filter((kind) => buildPress(t, kind));
  if (kinds.length) sellJars(t);
  const coins: number[] = [];
  let food = Number.POSITIVE_INFINITY;
  for (let month = 0; month < years * 12; month++) {
    for (let i = 0; i < MONTH; i++) {
      t.step();
      t.news.length = 0;
    }
    coins.push(t.state.money);
    food = Math.min(food, foodMonths(t));
  }
  const handsome = t.state.blds.filter((b) => b.live && b.q >= HANDSOME).length;
  return { coins, food, handsome, people: countPeople(t), built };
}
/** Months until the town with the presses has as many coins as the one without them, and stays there for a year. */
export function monthsToPay(plain: number[], other: number[]): number | undefined {
  const more = other.map((coins, i) => coins - plain[i]);
  const at = more.findIndex((_, i) => more.slice(i, i + 12).every((coins) => coins >= 0));
  return at < 0 ? undefined : at + 1;
}

/** A player who goes on building for so many years. "from" is the month in which he wants both presses. He buys each as soon as
 * he can pay it and keep a small reserve. Without it he never thinks of them. Who listens waits until the card of the press
 * says no "Too early" any more. */
export function playOn(player: Steward, years: number, from?: number, listens = false) {
  const { t } = player;
  const wanted: PressKind[] = from === undefined ? [] : ['winePress', 'olivePress'];
  const seen = {
    coins: [] as number[],
    people: [] as number[],
    lowest: t.state.money,
    inDebt: 0,
    planted: [] as number[],
  };
  for (let month = 0; month < years * 12; month++) {
    const cost =
      wanted.length && BUILDINGS[wanted[0]].cost + GROVE.most * PLANTS[plantOf({ kind: wanted[0] })].coins;
    const isTime =
      wanted.length > 0 &&
      month >= from! &&
      (listens ? !waitOfPress(t, wanted[0], cost).worry : t.state.money >= 250);
    if (isTime && buildPress(t, wanted[0], (tile) => !player.isKept(tile))) {
      wanted.shift();
      seen.planted.push(month);
      sellJars(t);
    }
    for (let i = 0; i < MONTH; i++) {
      if (t.state.tick % player.ways.pause === 0) player.act();
      t.step();
      t.news.length = 0;
    }
    seen.lowest = Math.min(seen.lowest, t.state.money);
    seen.inDebt += Number(t.state.money < 0);
    seen.coins.push(t.state.money);
    seen.people.push(countPeople(t));
  }
  const handsome = t.state.blds.filter((b) => b.live && b.q >= HANDSOME).length;
  return { ...seen, handsome, isRuined: !!t.state.freePlay!.ruined };
}

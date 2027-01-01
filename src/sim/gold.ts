// Gold sand. In winter, when the stream is low, free people wash it at one slow stretch. The dust goes to the money changer on the
// first day of the next month. Each winter there is less, the water below runs brown, and the fishers feel it.
import { BUILDINGS } from '../data/buildings';
import { GOLD, GOLD_BANKS, GOLD_MOUTHS, GOLD_TICK, type GoldBank } from '../data/gold';
import { mapOf } from '../data/maps';
import { MODES } from '../data/modes';
import { WAGE } from '../data/rules';
import { scenarioHas } from '../data/scenarios';
import { KNOT } from '../data/scenarios/knot';
import { SILVER } from '../data/silver';
import { BUILDABLE, TERRAIN } from '../data/terrain';
import { GOLD_WORDS } from '../data/text/gold';
import { MONTH, SCHEDULE } from '../data/year';
import { today } from './calendar';
import { groundOf } from './clearing';
import { isCoinRecord, note } from './coins';
import { hasGateRoad, hasNeighbours } from './ferryRoads';
import type { Wait } from './goods';
import { neighbours, tilesIn } from './ground';
import { fisheryAt } from './landing';
import { strikesGold } from './silver';
import { countWorkers, filledJobs, shareWorkers } from './staff';
import type { Town } from './town';
import type { Bld, MapDef, State } from './types';

export const goldOf = (t: Town) => {
  const gold = t.state.freePlay?.gold;
  return gold && t.rules.gold ? gold : undefined;
};
export const banksOfGold = (map: MapDef): GoldBank[] => GOLD_BANKS[map.key] ?? [];
export const hasGold = (t: Town) => !!goldOf(t) && banksOfGold(t.map).length > 0;
export const isGoldSeason = (month: number) => GOLD.months.includes(month);
export const washerOf = (t: Town): Bld | undefined => t.listOf('goldWasher', ['goldWasher'])[0];

const FRESH: number[] = [TERRAIN.water, TERRAIN.ford];
/** So far from its column the stream bends. */
const BENDS = 4;
/** The stretch to which this tile of water belongs. */
export function stretchAt(map: MapDef, tile: number): number | undefined {
  if (!FRESH.includes(map.terrain[tile])) return undefined;
  const [x, y] = [tile % map.size, Math.floor(tile / map.size)];
  const at = banksOfGold(map).findIndex(
    ({ rows: [from, to], column }) => y >= from && y <= to && Math.abs(x - column) <= BENDS,
  );
  return at < 0 ? undefined : at;
}
/** The stretch beside a hut here. */
export function stretchOf(t: Pick<Town, 'map'>, { x, y }: Pick<Bld, 'x' | 'y'>): number | undefined {
  for (const tile of tilesIn(t, x, y, BUILDINGS.goldWasher.size))
    for (const next of neighbours(t, tile)) {
      const stretch = stretchAt(t.map, next);
      if (stretch !== undefined) return stretch;
    }
  return undefined;
}
/** Coins that still lie there. */
export const sandIn = (t: Town, stretch: number) =>
  goldOf(t)?.sand[stretch] ?? banksOfGold(t.map)[stretch]?.sand ?? 0;
/** Coins that so many hands bring from there in one winter. */
export const winterOf = (sand: number, hands: number) =>
  sand * (1 - (1 - GOLD_TICK) ** (hands * GOLD.months.length * MONTH));

/** Why no aqueduct can drink from this spring, or no hut can stand at this stretch: the one spoils the other. */
export const isSpoilt = (t: Town, spring: number) => {
  const hut = hasGold(t) ? washerOf(t) : undefined;
  const stretch = hut && stretchOf(t, hut);
  return stretch !== undefined && !!banksOfGold(t.map)[stretch].spoils?.includes(spring);
};
export const drinksBelow = (t: Town, stretch: number) =>
  t.listOf('aqueduct', ['aqueduct']).some((b) => banksOfGold(t.map)[stretch].spoils?.includes(b.line![0]));

/** Is it worth their wages? Who washed last month goes on for a while. */
function isWorth(t: Town, sand: number) {
  const last = goldOf(t)?.last;
  const goesOn = last !== undefined && t.month() - last <= 1 && isGoldSeason(today(t).month);
  return sand >= (goesOn ? GOLD.ends : GOLD.begins);
}
export interface GoldMonth {
  /** What the money changer pays on the first day after this month. */
  coins: number;
  /** People at the hut, for the part of the month that is left. */
  hands: number;
}
/** The next months at the hut, this one first. In its season the hands of today go on. For the next one the town can hope for all of them. */
export function goldAhead(t: Town, count: number): GoldMonth[] {
  const gold = hasGold(t) ? goldOf(t) : undefined;
  const list = Array.from({ length: count }, (): GoldMonth => ({ coins: 0, hands: 0 }));
  if (!gold) return list;
  const worth = strikesGold(t) ? SILVER.goldPieces : 1;
  if (list.length) list[0].coins = (gold.dust ?? 0) * worth;
  const hut = washerOf(t);
  const stretch = hut && stretchOf(t, hut);
  if (!hut || stretch === undefined || hut.site || hut.paused) return list;
  // The same two questions as for the hands of each month: see shareWorkers.
  if (!hasGateRoad(t, hut) || !hasNeighbours(t, hut)) return list;
  const full = banksOfGold(t.map)[stretch].sand;
  const now = today(t).month;
  let hands = isGoldSeason(now) ? (hut.helpers ?? 0) : GOLD.hands;
  let sand = sandIn(t, stretch);
  let goesOn = gold.last !== undefined && t.month() - gold.last <= 1;
  for (const [i, one] of list.entries()) {
    const month = ((now - 1 + i) % 12) + 1;
    // The flood comes on the day on which he pays.
    if (month === 3 && (i || t.state.tick % MONTH < SCHEDULE.taxes)) sand = Math.min(full, sand + GOLD.flood);
    // Who rests today may come back in the next winter: the flood lays new sand down.
    if (!isGoldSeason(month)) hands = GOLD.hands;
    goesOn = isGoldSeason(month) && sand >= (goesOn ? GOLD.ends : GOLD.begins);
    if (!goesOn) continue;
    const part = i ? 1 : 1 - (t.state.tick % MONTH) / MONTH;
    const dust = sand * (1 - (1 - GOLD_TICK) ** (hands * part * MONTH));
    sand -= dust;
    one.coins += dust * worth;
    one.hands = hands * part;
  }
  return list;
}
/** The people that this hut can use now. It has no crew of its own. */
export function goldHands(t: Town): number {
  const hut = hasGold(t) ? washerOf(t) : undefined;
  const stretch = hut && stretchOf(t, hut);
  if (!hut || stretch === undefined || hut.site || hut.paused || !isGoldSeason(today(t).month)) return 0;
  return isWorth(t, sandIn(t, stretch)) ? GOLD.hands : 0;
}
/** What the panel says of this hut. */
export interface GoldYear {
  /** Coins in the sand, and before anybody washed. */
  sand: number;
  full: number;
  /** Coins of the next winter with all hands, and what those are paid. Nothing while the sand rests. */
  brings: number;
  wages: number;
}
export function goldYear(t: Town, hut: Pick<Bld, 'x' | 'y'>): GoldYear | undefined {
  const stretch = stretchOf(t, hut);
  if (stretch === undefined) return undefined;
  const sand = sandIn(t, stretch);
  const full = banksOfGold(t.map)[stretch].sand;
  const floodDue = today(t).month === 3 && t.state.tick % MONTH < SCHEDULE.taxes;
  const winterSand = floodDue ? Math.min(full, sand + GOLD.flood) : sand;
  return {
    sand,
    full,
    brings: isWorth(t, winterSand) ? Math.min(winterOf(winterSand, GOLD.hands), winterSand - GOLD.ends) : 0,
    wages: GOLD.hands * GOLD.months.length * WAGE,
  };
}
/** Why nobody washes at this hut now. */
export function goldWait(t: Town, hut: Bld): Wait | undefined {
  if (hut.helpers) return undefined;
  const { month } = today(t);
  if (goldYear(t, hut)?.brings === 0) return { why: 'rest', text: GOLD_WORDS.poor };
  if (!isGoldSeason(month)) return { why: 'rest', text: GOLD_WORDS.rest };
  if (!hasNeighbours(t, hut)) return { why: 'rest', text: GOLD_WORDS.road };
  const atStone = goldOf(t)?.stoneFirst && t.listOf('quarry', ['quarry']).some((b) => b.helpers);
  return { why: 'rest', text: atStone ? GOLD_WORDS.atStone : GOLD_WORDS.noHands };
}
/** One tick of the people at the hut. */
export function stepGold(t: Town, hut: Bld) {
  const gold = goldOf(t);
  const stretch = stretchOf(t, hut);
  if (!gold || !hut.helpers || stretch === undefined || !isGoldSeason(today(t).month)) return;
  const sand = sandIn(t, stretch);
  const dust = sand * (1 - (1 - GOLD_TICK) ** hut.helpers);
  // The dust stays in the account even if the player takes the hut away.
  if (t.canUndo && t.state.freePlay?.scenario?.id === KNOT.id) t.settle(hut);
  gold.sand[stretch] = sand - dust;
  gold.dust = (gold.dust ?? 0) + dust;
  gold.last = t.month();
}
/** The first day of the month: he pays for the dust from last month. In March the flood lays new sand down. */
export function closeGold(t: Town) {
  const gold = goldOf(t);
  if (!gold) return;
  if (gold.dust) {
    const coins = gold.dust * (strikesGold(t) ? SILVER.goldPieces : 1);
    t.state.money += coins;
    note(t, 'gold', coins);
    delete gold.dust;
  }
  if (today(t).month !== 3) return;
  for (const [key, sand] of Object.entries(gold.sand)) {
    const { sand: full } = banksOfGold(t.map)[Number(key)];
    if (sand + GOLD.flood >= full) delete gold.sand[Number(key)];
    else gold.sand[Number(key)] = sand + GOLD.flood;
  }
}
/** The stream still runs brown into the lake, and the fish stay away from it. */
export const isBrown = (t: Town) => {
  const last = goldOf(t)?.last;
  return last !== undefined && t.month() - last <= GOLD.brown;
};
/** Does the stream run out beside this ground? */
function isInPlume(t: Town, ground: number[]) {
  const mouth = GOLD_MOUTHS[t.map.key];
  if (!mouth) return false;
  return ground.some((tile) => {
    const [x, y] = [tile % t.map.size, Math.floor(tile / t.map.size)];
    return Math.hypot(x - mouth[0], y - mouth[1]) <= GOLD.plume;
  });
}
/** Do the fish of this ground feel the brown water now? */
export const isBelowGold = (t: Town, ground: number[]) => isBrown(t) && isInPlume(t, ground);
/** Landings whose fish would feel this stretch: they stand below it, washed or not. */
export const landingsBelow = (t: Town) =>
  t.listOf('landing', ['landing']).filter((b) => {
    const fishery = fisheryAt(t, b);
    return !!fishery && isInPlume(t, fishery.ground.tiles);
  });
/** The player chooses who gets the free hands of the winter first. */
export function setStoneFirst(t: Town, isStone: boolean) {
  const gold = goldOf(t);
  if (!gold || !!gold.stoneFirst === isStone) return;
  if (isStone) gold.stoneFirst = true;
  else delete gold.stoneFirst;
  shareWorkers(t);
}

/** The dust of this year is paid. */
export const hasPaidGold = (t: Town) => (t.state.coins?.gold ?? []).some((coins) => coins > 0);
/** Nobody washes yet, and enough people have nothing to do. */
export const couldWash = (t: Town) =>
  hasGold(t) && !washerOf(t) && countWorkers(t) - filledJobs(t) >= GOLD.hands;
/** The sand that lies nearest to the lake, for a notice that shows it. */
export function placeOfGold({ key, size }: MapDef): number | undefined {
  const bank = GOLD_BANKS[key]?.at(-1);
  return bank && bank.rows[0] * size + bank.column;
}
/** A save from another version may hold gold where this town knows none, or more of it than there is. That is no reason to refuse a
 * town: what cannot be is dropped. */
export function dropFalseGold(state: State): State {
  const book = state?.freePlay;
  if (!Array.isArray(state?.blds)) return state;
  // The wash shelters do not burn down. A save from an experimental build may still hold a ruin.
  if (Array.isArray(book?.ruins) && book.ruins.some((r) => r?.kind === 'goldWasher'))
    book.ruins = book.ruins.filter((r) => r?.kind !== 'goldWasher');
  const banks = Object.hasOwn(GOLD_BANKS, state.map) ? GOLD_BANKS[state.map] : undefined;
  const gold = book?.gold;
  const now = Math.floor(state.tick / MONTH);
  const isCoins = (n: unknown, most: number) => typeof n === 'number' && n >= 0 && n <= most;
  if (
    state.mode !== 'freePlay' ||
    !MODES.freePlay.gold ||
    !banks ||
    (book?.scenario && !scenarioHas(book.scenario.id, 'gold')) ||
    !gold?.sand ||
    typeof gold.sand !== 'object' ||
    Array.isArray(gold.sand)
  ) {
    if (book && typeof book === 'object') delete book.gold;
    if (state.coins) delete state.coins.gold;
    if (state.blds.some((b) => b?.kind === 'goldWasher'))
      state.blds = state.blds.filter((b) => b?.kind !== 'goldWasher');
    return state;
  }
  const { sand, dust, last, stoneFirst } = gold;
  const paid = state.coins?.gold;
  if (paid !== undefined && (!isCoinRecord({ gold: paid }) || paid.some((n) => n < 0)))
    delete state.coins!.gold;
  const keptSand = Object.fromEntries(
    Object.entries(sand).filter(
      ([key, coins]) =>
        key === String(Number(key)) && banks[Number(key)] && isCoins(coins, banks[Number(key)].sand),
    ),
  );
  // Dust is paid before the flood can refill a bank. Allow for rounding across a month of small subtractions.
  const washed = banks.reduce((sum, bank, i) => sum + bank.sand - (keptSand[i] ?? bank.sand), 0);
  book!.gold = {
    sand: keptSand,
    ...(isCoins(dust, washed + 1e-6) && { dust }),
    ...(Number.isInteger(last) && last! >= 0 && last! <= now && { last }),
    ...(stoneFirst === true && { stoneFirst }),
  };
  if (!state.blds.some((b) => b?.kind === 'goldWasher')) return state;

  const map = groundOf(mapOf(state.map), state.cleared);
  const size = BUILDINGS.goldWasher.size;
  let kept = false;
  state.blds = state.blds.filter((b) => {
    if (b?.kind !== 'goldWasher') return true;
    const { x, y } = b;
    if (kept || ![x, y].every((n) => Number.isInteger(n) && n >= 0 && n <= map.size - size)) return false;
    const footprint = tilesIn({ map }, x, y, size);
    const stretch = stretchOf({ map }, b);
    if (
      stretch === undefined ||
      !footprint.every(
        (tile) => BUILDABLE.includes(map.terrain[tile]) && map.height[tile] === map.height[footprint[0]],
      )
    )
      return false;
    const springs = banks[stretch].spoils;
    if (
      springs &&
      state.blds.some((other) => other?.kind === 'aqueduct' && springs.includes(other.line?.[0] ?? -1))
    )
      return false;
    if (!Number.isInteger(b.helpers) || b.helpers! < 1 || b.helpers! > GOLD.hands) delete b.helpers;
    delete b.heat;
    delete b.watched;
    delete b.risen;
    kept = true;
    return true;
  });
  return state;
}

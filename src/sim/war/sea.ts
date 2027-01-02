// Who comes over the water, and the day on which we meet them there. Their boats are seen half a year before, and in the last months nobody sails
// or fishes past them unless ships of ours are on guard. A fight on the water is the fight of fight.ts: a ship is a band that looks ahead,
// water is its open field and the land is its wall. So the same few orders and the same captain lead it.
import { HULLS } from '../../data/hulls';
import { WIDE_WATER } from '../../data/shore';
import { ENEMIES, type Enemy } from '../../data/war/enemies';
import { SEA } from '../../data/war/rules';
import { doorsOf, pathBetween } from '../ground';
import type { Town } from '../town';
import type { Bld, Raid } from '../types';
import { waterAt } from '../waters';
import { watersAt, waysOverWater } from '../ways';
import { warOf } from './book';
import type { Fight } from './fight';
import { fleetCounts, hasSeaWar, isRowing, warShips, whoSails } from './fleet';
import type { Comes } from './line';

export const comesBySea = (who: Enemy) => !!ENEMIES[who].water;
/** So many tiles over the water from a quay to the sea or the lake itself. */
const NEAR = 40;
/** The first wide water before this place. A quay may stand some way up the river. */
function wideBefore(t: Town, b: Bld) {
  for (const tile of waysOverWater(t, watersAt(t, b), NEAR).keys())
    if (WIDE_WATER.includes(waterAt(t.map, tile)!)) return tile;
  return undefined;
}
/** Where the town lives from the water, with the wide water before it: first where its ships come, then where its fishers do. */
function* moorings(t: Town): Generator<{ b: Bld; tile: number }> {
  for (const b of [...t.listOf('quays and ports', ['port', 'quay']), ...t.listOf('landing', ['landing'])]) {
    const tile = b.site ? undefined : wideBefore(t, b);
    if (tile !== undefined) yield { b, tile };
  }
}
const mooring = (t: Town) => moorings(t).next().value as { b: Bld; tile: number } | undefined;
/** Somebody of this kind could come: there is such water, the town uses it, and it is the time of the year for boats. */
export function mayComeBySea(t: Town, who: Enemy, month: number) {
  if (!hasSeaWar(t) || !isRowing(month)) return false;
  const tile = mooring(t)?.tile;
  return tile !== undefined && ENEMIES[who].water!.includes(waterAt(t.map, tile)!);
}

// ---------- before the coast ----------
/** Their boats lie off the coast, and no ship of ours or of a partner goes past them. Our ships on guard keep the way open when they count
 * for half of them. Asked for each visit of a partner, so the quick question goes first. */
export function isSeaShut(t: Town, month = t.month()): boolean {
  const raid = warOf(t)?.coming;
  if (!raid || !comesBySea(raid.who)) return false;
  const left = raid.due - month;
  return left >= 0 && left < SEA.shuts && fleetCounts(t, month) < SEA.keepsOpen * raid.men;
}

/** The boats are counted, and the town has not said a word to them. */
export function asksAtSea(t: Town): boolean {
  const raid = warOf(t)?.coming;
  return !!raid && !raid.answer && !!raid.seen && comesBySea(raid.who);
}

// ---------- the two places where we can meet them ----------
/** The tile of water round which they fight: before the quay or the landing. */
export const roadstead = (t: Town) => mooring(t)?.tile;
/** Their way over the land, from where they pull their boats up to what they want. */
export function wayFromBeach(t: Town, aim: Bld | undefined): number[] | undefined {
  const b = mooring(t)?.b;
  return b && aim ? (pathBetween(t, doorsOf(t, b), doorsOf(t, aim)) ?? undefined) : undefined;
}

// ---------- who sails ----------
/** The ships that go out, as the rule of a fight sees them. Everybody on board counts: who rows has something in his hand too. "crews" are
 * those who sit there on the day, by name. Without it these are the ships that would go. */
export function ourShips(t: Town, crews?: NonNullable<Fight['crews']>): Comes[] {
  const skillOf = (id: number) => warOf(t)!.bands.find((band) => band.id === id)?.skill ?? 0;
  const all =
    crews?.map(({ ship, rowers, spears }) => ({
      ship,
      rowers: rowers.length,
      bands: spears.map((m) => m.band),
    })) ??
    whoSails(t, 'called').map(({ ship, marines }) => ({
      ship: ship.id,
      rowers: HULLS[ship.kind].crew,
      bands: marines.map(({ band }) => band.id),
    }));
  return all.map(({ ship, rowers, bands }) => ({
    unit: warShips(t).find(({ id }) => id === ship)!.kind,
    men: rowers + bands.length,
    skill: Math.max(0, ...bands.map(skillOf)),
    ship,
  }));
}
export const sailsOut = ({ answer }: Pick<Raid, 'answer'>) => answer === 'sail';

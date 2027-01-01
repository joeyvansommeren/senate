// The market hall: one shop for all that is sold at doors. What it sells, and to how many streets, follows from its stages.
import { HALL } from '../data/bigTown';
import { ROUND_SERVICES } from '../data/buildings';
import { doorsOf, pathBetween } from './ground';
import type { Town } from './town';
import type { Beat, Bld, Good, Kind } from './types';

const stagesOfHall = (b: Bld) => (b.kind === 'marketHall' ? b.work!.done : 0);
export const hallOf = (b: Bld) => HALL[stagesOfHall(b)];
export const sellsFood = (b: Bld) => b.kind === 'food' || stagesOfHall(b) > 0;
export const sellsGoods = (b: Bld) => b.kind === 'goods' || stagesOfHall(b) >= 4;
/** Does this building do the work of that one? Whoever asks "who brings food here?" means a hall too, from the stage on that sells it. */
export const doesWorkOf = (b: Bld, kind: Kind) =>
  kind === 'food' ? sellsFood(b) : kind === 'goods' ? sellsGoods(b) : b.kind === kind;
/** From which stage on a hall sells this. */
const FROM_STAGE: Partial<Record<Good, number>> = {
  grain: 1,
  bread: 1,
  barley: 1,
  beans: 2,
  vegetables: 2,
  pork: 2,
  fish: 3,
  shellfish: 3,
  pottery: 4,
  cloth: 4,
  wine: 1,
  beer: 1,
  oil: 4,
  sauce: 4,
};
export const onSale = (b: Bld, good: Good) =>
  b.kind !== 'marketHall' || stagesOfHall(b) >= (FROM_STAGE[good] ?? Number.POSITIVE_INFINITY);

/** Old shops keep their streets. A new hall takes the nearest rounds with no food first. */
export function shareMarkets(t: Town) {
  const served = roundsWithShop(t);
  for (const hall of t.listOf('marketHall', ['marketHall'])) {
    hall.beats = roundsFor(t, doorsOf(t, hall), hallOf(hall), served).map(({ id }) => id);
    for (const id of hall.beats) served.add(id);
  }
}
/** Rounds on which a food shop sells already. */
export const roundsWithShop = (t: Town) => new Set(t.listOf('food', ['food']).flatMap((b) => b.beats));
/** The rounds that a hall with these doors takes, and the steps to each. */
export function roundsFor(
  t: Town,
  doors: number[],
  { sellers, reach }: (typeof HALL)[number],
  served: ReadonlySet<number>,
  beats = t.state.beats,
): { id: number; far: number }[] {
  if (!sellers) return [];
  return beats
    .flatMap((beat) => {
      const path = beat.broken ? null : pathBetween(t, doors, beat.tiles);
      return path && path.length <= reach + 1 ? [{ id: beat.id, far: path.length - 1 }] : [];
    })
    .sort((a, b) => Number(served.has(a.id)) - Number(served.has(b.id)) || a.far - b.far || a.id - b.id)
    .slice(0, sellers);
}
/** Shops that sell on no other rounds than these: a hall with these rounds takes all their work. */
export const shopsOn = (t: Town, rounds: number[], kinds: Kind[]) =>
  t.state.blds.filter(
    (b) => kinds.includes(b.kind) && b.beats.length && b.beats.every((id) => rounds.includes(id)),
  );
export const approach = (t: Town, hall: Bld, beat: Beat) => pathBetween(t, doorsOf(t, hall), beat.tiles);
/** Services that nobody brings on this round. */
export const missingOn = (t: Town, beat: Beat): Kind[] =>
  ROUND_SERVICES.filter(
    (kind) => !t.state.blds.some((b) => doesWorkOf(b, kind) && b.beats.includes(beat.id)),
  );

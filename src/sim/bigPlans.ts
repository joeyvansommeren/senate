// The aqueduct, the market hall and the large baths: when they make sense, and what they would change. The tools, the ghosts,
// the sign writer and the town council ask here.
import { FIRST_PIPE_TAKES, HALL } from '../data/bigTown';
import { BUILDINGS } from '../data/buildings';
import { freeSprings, waterFor } from './aqueduct';
import { publicWater } from './beautyCare';
import { doorsAt } from './ground';
import { countFloors, hasNeed } from './homes';
import { roundsFor, roundsWithShop, shopsOn } from './market';
import { FOODS } from './meals';
import { homesOn } from './rounds';
import { has } from './stores';
import type { Town } from './town';
import type { Bld, Kind } from './types';
import { stagesOf, waterSupply } from './works';

export type LargeKind = 'aqueduct' | 'marketHall' | 'largeBaths';
export const LARGE_KINDS: LargeKind[] = ['aqueduct', 'marketHall', 'largeBaths'];
export const isLarge = (kind: string): kind is LargeKind => (LARGE_KINDS as string[]).includes(kind);

/** A hall for less than two streets only stands in the way. */
const HALL_FLOORS = 120;
/** Two fountains more, and the water is gone. */
const WATER_LEFT = 8;
/** Floors of Decent homes. Nobody else goes to the baths. */
const BATH_FLOORS = 100;

const standsThere = (t: Town, kind: Kind) => t.state.blds.some((b) => b.kind === kind);
export const waterLeft = (t: Town) => waterSupply(t) - publicWater(t);
/** What this kind takes at the best place of the town. Beside a tower whose first pipe is for it that is less than usual. */
export function leastWater(t: Town, kind: 'fountain' | 'baths'): number {
  const pipe = kind === 'baths' ? 'baths' : 'streets';
  const hasPipe = t.rules.bigTown && t.listOf('aqueduct', ['aqueduct']).some((b) => b.work!.answer === pipe);
  return BUILDINGS[kind].water! * (hasPipe ? FIRST_PIPE_TAKES[pipe] : 1);
}
/** A town without baths has the water for them, and after a fountain here it has not. Gives what would be left then. */
export function leftForBaths(t: Town, x: number, y: number): number | undefined {
  if (!t.state.freePlay || standsThere(t, 'baths') || standsThere(t, 'largeBaths')) return undefined;
  const left = waterLeft(t) - waterFor(t, 'fountain', x, y);
  const wants = leastWater(t, 'baths');
  return waterLeft(t) >= wants && left < wants ? left : undefined;
}
const DECENT = 2;
export const wantsBaths = (t: Town, b: Bld) => b.live && b.q >= DECENT && !hasNeed(t, b, 'baths');
/** Homes that would use baths, and have none. */
const homesWithoutBaths = (t: Town) => t.listOf('plot', ['plot']).filter((b) => wantsBaths(t, b));
const floorsOf = (homes: Bld[]) => homes.reduce((sum, home) => sum + home.floors, 0);

/** Is it time for this one? */
const IS_TIME: Record<LargeKind, (t: Town) => boolean> = {
  marketHall: (t) => countFloors(t) >= HALL_FLOORS,
  // The last stage of the old channel is cheaper, so it goes first.
  aqueduct: (t) => {
    const old = t.listOf('conduit', ['conduit'])[0];
    const isReady = !old || old.work!.done === stagesOf(t, old).length;
    return isReady && waterLeft(t) <= WATER_LEFT && freeSprings(t).length > 0;
  },
  // Without the water for them the wish would only hurt.
  largeBaths: (t) =>
    waterLeft(t) >= BUILDINGS.largeBaths.water! && floorsOf(homesWithoutBaths(t)) >= BATH_FLOORS,
};
/** Would one more of these help now? */
export const isTime = (t: Town, kind: LargeKind) => IS_TIME[kind](t);
/** Can the player build this now? What he once had in the list stays there. */
export function canOffer(t: Town, kind: LargeKind): boolean {
  if (!t.rules.bigTown) return false;
  const { seen, council } = t.state.freePlay ?? {};
  // What the council asks for, the player must be able to take.
  const isAsked = council?.asks.some(({ work }) => work === kind);
  return !!seen?.includes(kind) || !!isAsked || standsThere(t, kind) || IS_TIME[kind](t);
}
/** True in the moment in which the sign writer should speak of it. */
export const isNews = (t: Town, kind: LargeKind) =>
  t.rules.bigTown && !standsThere(t, kind) && IS_TIME[kind](t);

export interface LargeHelp {
  /** Units of water that the best free spring brings, and that are left now. */
  aqueduct: { water: number; left: number };
  /** All small shops of the town, and their hands. */
  marketHall: { shops: number; hands: number };
  /** Homes and floors that want baths and have none. */
  largeBaths: { homes: number; floors: number };
}
/** What this would change for the town of now, as numbers. */
export function whatHelps(t: Town): LargeHelp {
  const shops = t.listOf('small shops', ['food', 'goods']);
  const homes = homesWithoutBaths(t);
  return {
    aqueduct: { water: Math.max(0, ...freeSprings(t).map(({ water }) => water)), left: waterLeft(t) },
    marketHall: { shops: shops.length, hands: shops.reduce((sum, b) => sum + BUILDINGS[b.kind].jobs, 0) },
    largeBaths: { homes: homes.length, floors: floorsOf(homes) },
  };
}

// ---------- a hall ----------
export interface HallPlan {
  /** The rounds of a finished hall here, the homes on them, and the small shops that nobody needs then. */
  rounds: number[];
  homes: number[];
  shops: Bld[];
  /** Hands of these shops. A finished hall wants HALL.at(-1).hands. */
  hands: number;
  /** Steps to the nearest round. The first stage goes only HALL[1].reach steps. */
  far?: number;
}
export function hallPlan(t: Town, x: number, y: number): HallPlan {
  const doors = doorsAt(t, x, y, BUILDINGS.marketHall.size);
  const near = roundsFor(t, doors, HALL.at(-1)!, roundsWithShop(t));
  const rounds = near.map(({ id }) => id);
  const tiles = t.state.beats.filter(({ id }) => rounds.includes(id)).flatMap((beat) => beat.tiles);
  const shops = shopsOn(t, rounds, ['food', 'goods']);
  return {
    rounds,
    homes: [...homesOn(t, tiles)],
    shops,
    hands: shops.reduce((sum, b) => sum + BUILDINGS[b.kind].jobs, 0),
    far: near.length ? Math.min(...near.map(({ far }) => far)) : undefined,
  };
}
/** Shops beside a standing hall that have nothing left to do: it sells all that they sell, on all their rounds, and its
 * shelves are not empty. */
export function sparedShops(t: Town, hall: Bld): Bld[] {
  const { done } = hall.work!;
  if (!hall.staffed || hall.paused) return [];
  const kinds: Kind[] = [];
  if (done >= 3 && FOODS.some((good) => has(hall, good))) kinds.push('food');
  if (done >= HALL.length - 1 && has(hall, 'pottery')) kinds.push('goods');
  return shopsOn(t, hall.beats, kinds).filter((b) => !b.site);
}

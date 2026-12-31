// Stone under a timber bridge that stands already. The masons set their piers and arches below the deck, and the old timber
// is their frame. Carts go on, the road stays where it is, and one day the bridge is of stone.
import { buildingTicks, CROSSINGS, crossingCost, STONE_SPANS } from '../data/crossings';
import { CROSSING_WORDS as words } from '../data/text/crossings';
import { MONTH } from '../data/year';
import { crossingLine, crossingsOf, widthOf } from './crossingLine';
import { buy } from './crossingSites';
import { bridgeStores, waitForPiers } from './crossings';
import type { Town } from './town';
import type { Crossing } from './types';

export interface MasonsOffer {
  coins: number;
  /** Loads. The timber is there already. */
  stone: number;
  hands: number;
  piers: number;
  arches: number;
  /** Ticks of work, and before or between them the wait for low water. */
  ticks: number;
  waitTicks: number;
  /** Why not now. Empty if he can order it. */
  why: string;
}

/** What stone under this deck would cost. Undefined if it can never carry one: a low deck over a wide river lies too low for
 * the arches, and a ferry has no deck. */
export function masonsOffer(t: Town, c: Crossing): MasonsOffer | undefined {
  if (!t.rules.stone || (c.kind !== 'timberLow' && c.kind !== 'timberHigh')) return;
  const [now, then] = [c.kind, 'stone' as const].map((kind) => crossingLine(t.map, c.from, c.to, kind));
  if (!now || !then || JSON.stringify([now.deck, now.ends]) !== JSON.stringify([then.deck, then.ends]))
    return;
  const width = widthOf(t, c);
  const { piers, arches } = STONE_SPANS[width];
  const [coins, stone] = [crossingCost('stone', width), CROSSINGS.stone.stone * width];
  const poor = t.state.money - coins < t.creditLimit;
  const why = c.masons
    ? words.taken
    : c.ticksLeft || c.damagedBay !== undefined
      ? words.mendFirst
      : poor
        ? words.money(t.creditLimit + coins - t.state.money)
        : bridgeStores(t, then, [], 0, stone).why;
  const ticks = buildingTicks('stone', width);
  const { hands } = CROSSINGS.stone;
  return { coins, stone, hands, piers, arches, ticks, waitTicks: waitForPiers(t, piers), why };
}

/** Gives the reason if this is not possible, else an empty text. */
export function callMasons(t: Town, c: Crossing): string {
  const offer = crossingsOf(t).includes(c) ? masonsOffer(t, c) : undefined;
  if (!offer) return words.noArch;
  if (offer.why) return offer.why;
  const { since, kind } = c;
  return buy(
    t,
    crossingLine(t.map, c.from, c.to, 'stone')!,
    offer.coins,
    0,
    offer.stone,
    () => {
      c.masons = offer.ticks;
      // Their frame holds the old deck, so it does not give way any more.
      delete c.since;
    },
    () => {
      // Also when it was ready: the timber comes back, and the stone goes to the stores.
      delete c.masons;
      c.kind = kind;
      if (since !== undefined) c.since = since;
      const book = t.state.freePlay!;
      book.crossings = [...book.crossings!];
    },
  );
}

/** Months of work that are left, for the panel. */
export const monthsOfMasons = (c: Crossing) => Math.ceil((c.masons ?? 0) / MONTH);

// A work waits for goods that no store has. Who brings them, and when?
import { LOAD } from '../data/goods';
import { NEXT_LOAD } from '../data/text/trade';
import { today } from '../sim/calendar';
import { incoming, type NextLoad, sellersOf, supplyOf } from '../sim/nextLoad';
import { withinReach } from '../sim/places';
import { makesNow } from '../sim/quarry';
import { ownGoods } from '../sim/trade';
import type { Good } from '../sim/types';
import { game } from './game';

const monthIn = (after: number) => ((today(game.town).month - 1 + after) % 12) + 1;
/** Why it waits, and the month in which it is here or paid for. */
export function waitWords({
  why,
  after,
  isHere,
  isUnsure,
}: Pick<NextLoad, 'why' | 'after' | 'isHere' | 'isUnsure'>): string {
  const when = isHere
    ? NEXT_LOAD.here(after ? monthIn(after) : undefined)
    : after !== undefined
      ? NEXT_LOAD.month(monthIn(after))
      : !isUnsure && NEXT_LOAD.none;
  return [why, when].filter(Boolean).join('. ');
}
/** One line for each good that has to come from a partner. Empty for what is made here, or lies in the stores in full. */
export function supplyHtml(needs: [Good, units: number][]): string {
  const { town } = game;
  const lines = needs.flatMap(([good, units]) => {
    const isMade = good === 'stone' ? makesNow(town, good) : ownGoods(town).includes(good);
    const lacks = units - withinReach(town, [town.map.gate], good);
    if (lacks < 1) return [];
    // What is on its way comes, also when the player has cancelled the order since, or makes it himself.
    const now = incoming(town, good);
    const here = now && NEXT_LOAD.from(good, now.partner, waitWords({ ...now, isHere: true }));
    if (isMade || (now && now.units >= lacks)) return here ? [here] : [];
    const next = supplyOf(town, good);
    const [seller] = sellersOf(town, good);
    const more = next?.isHere
      ? NEXT_LOAD.short(Math.ceil((lacks - now!.units) / LOAD))
      : next
        ? NEXT_LOAD.from(good, next.partner, waitWords(next))
        : seller && NEXT_LOAD.nobody(good, seller);
    return [here, more].filter((line) => !!line);
  });
  return lines.map((line) => `<p class="dim">${line}.</p>`).join('');
}

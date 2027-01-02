// A pedlar on foot, twice a year: he walks in through the gate, sits at a food shop, and has half a load of something that the town
// lacks. He is there for who has no partner for it yet. Nobody has to buy, and he never gets angry.

import { GOOD_DEFS, isBlock, LOAD } from '../data/goods';
import { PEDLAR } from '../data/posts';
import { GOOD_NAMES } from '../data/text';
import { POST_WORDS } from '../data/text/posts';
import { IN_A_BOX } from '../data/trade';
import { today } from './calendar';
import { note } from './coins';
import { countMade, onTheWay, stockOf } from './goods';
import { doorsOf, pathBetween } from './ground';
import { countPeople } from './homes';
import { send, setOff } from './people';
import { giveBack, nearest, openPlaces, placesToReturn } from './places';
import { rememberBought } from './resale';
import { roomFor } from './stores';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { FreePlay, Good, Walker } from './types';

type Offer = NonNullable<FreePlay['pedlar']>;

/** The good that the town misses most, of all that a store or a granary here would take. The first one of the list if several are gone, so
 * the same town always hears the same offer. */
function lacks(t: Town): Good | undefined {
  const there = (good: Good) => stockOf(t, good) + onTheWay(t, good);
  return t.rules.goods
    .filter(
      (good) =>
        // Nobody carries half a block on his back.
        !isBlock(good) &&
        !IN_A_BOX.includes(good) &&
        GOOD_DEFS[good].costs &&
        openPlaces(t, [t.map.gate], good).some((b) => roomFor(t, b, good) >= PEDLAR.units),
    )
    .map((good) => ({ good, units: there(good) }))
    .filter(({ units }) => units < LOAD)
    .sort((a, b) => a.units - b.units)[0]?.good;
}

export function stepPedlar(t: Town, tickOfMonth: number) {
  if (tickOfMonth !== PEDLAR.comes || !t.state.freePlay?.shore || !t.rules.shore) return;
  if (!PEDLAR.months.includes(today(t).month) || countPeople(t) < PEDLAR.people) return;
  const good = lacks(t);
  const gate = [t.map.gate];
  const shop = nearest(
    t,
    gate,
    t.listOf('food', ['food']).filter((b) => !b.site),
    undefined,
    false,
  );
  if (!good || !shop) return;
  const coins = Math.round((GOOD_DEFS[good].costs! * PEDLAR.asks * PEDLAR.units) / LOAD);
  const free = t.state.freePlay;
  // An older town knows only his last basket.
  const told = free.pedlar?.told ?? (free.pedlar ? [free.pedlar.good] : []);
  const isNews = !told.includes(good);
  free.pedlar = { month: t.month(), good, units: PEDLAR.units, coins, told: isNews ? [...told, good] : told };
  // His own number, and not the next one of the town: who only looks at his basket has the same town as without him.
  const next = t.state.next;
  send(t, 'pedlar', shop.place.id, shop.way).id = -t.month();
  t.state.next = next;
  if (isNews)
    addNotice(
      t,
      free,
      'news',
      `pedlar-${t.month()}`,
      POST_WORDS.pedlar.news(GOOD_NAMES[good].toLowerCase(), coins),
      doorsOf(t, shop.place)[0],
    );
  t.revision++;
}
/** At the shop he sits down, and then he goes back the same way. True if he is gone. */
export function pedlarArrives(t: Town, w: Walker): boolean {
  if (w.left === 1) return true;
  const way = pathBetween(t, [w.path[w.i]], [t.map.gate]);
  if (!way) return true;
  w.left = 1;
  setOff(w, way, PEDLAR.stays);
  return false;
}

/** What he has, as long as he is in the town. */
export function pedlarOffer(t: Town): Offer | undefined {
  const offer = t.state.freePlay?.pedlar;
  if (!offer || offer.taken || t.month() !== offer.month) return undefined;
  return t.state.walkers.some(({ job }) => job === 'pedlar') ? offer : undefined;
}
/** Is there a place for all that he has? A store can refuse it or fill up while he sits there. */
export function pedlarFits(t: Town): boolean {
  const offer = pedlarOffer(t);
  if (!offer) return false;
  const room = placesToReturn(t, offer.good).reduce((sum, b) => sum + roomFor(t, b, offer.good), 0);
  return room >= offer.units;
}
/** Why nobody can buy from him now, or an empty text. He is gone tomorrow, so nobody pays him later. */
export function pedlarProblem(t: Town): string {
  const offer = pedlarOffer(t);
  if (!offer) return '';
  if (!pedlarFits(t)) return POST_WORDS.pedlar.full;
  return t.state.money < offer.coins ? POST_WORDS.pedlar.poor : '';
}
/** False if that is not possible now. */
export function buyFromPedlar(t: Town): boolean {
  const offer = pedlarOffer(t);
  if (!offer || pedlarProblem(t)) return false;
  countMade(t, offer.good, offer.units);
  giveBack(t, offer.good, offer.units);
  rememberBought(t, offer.good, offer.units);
  t.state.money -= offer.coins;
  note(t, 'bought', -offer.coins);
  offer.taken = true;
  t.revision++;
  return true;
}

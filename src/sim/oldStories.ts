// The guide of the two oldest stories. Their files say what they want, and a player also has to hear how: which building, which button,
// and until when. What the town needs first, food and a roof, is said before this: see needsFirst() in freePlay.ts.
import { BUILDINGS } from '../data/buildings';
import { LOAD } from '../data/goods';
import { STREET_COST } from '../data/rules';
import { FREE_STREET, FREE_STREET_OVER } from '../data/text/freePlay';
import { dateOf, OLD_STORY } from '../data/text/oldStories';
import { inSentence } from '../data/text/rules';
import { startOf } from './calendar';
import { stockOf } from './goods';
import { chestOf, monthlyBalance } from './money';
import { newStreetFor } from './nearPlaces';
import { spotFor } from './spots';
import { freeHands, moreOf, morePeople } from './story/advice';
import { kindsOf, type Scene } from './story/facts';
import type { Town } from './town';
import { tradeRows } from './trade';
import type { Good, GuideStep, Kind, ScenarioBook } from './types';

type Play = Scene & { book: ScenarioBook };
const step = (id: string, say: string, task: string, more: Partial<GuideStep> = {}): GuideStep => ({
  id: `story-${id}`,
  say,
  task,
  done: false,
  ...more,
});
/** "1 March 21 BCE": the last day of this story, or the first of a month so many months from now. */
const dayIn = (t: Town, month: number) => {
  const start = startOf(t);
  const count = start.month - 1 + month;
  return dateOf((count % 12) + 1, start.year + Math.floor(count / 12));
};
/** A building that only needs its price, its hands and a place. He says what is lacking, in this order. */
function build(
  f: Play,
  kind: Kind,
  near: number | undefined,
  say: string,
  kept: number,
): GuideStep | undefined {
  const { t, money } = f;
  const { cost, jobs } = BUILDINGS[kind];
  const spot = spotFor(t, kind, near ?? t.map.places.family ?? t.map.gate);
  if (!spot) return undefined;
  if (freeHands(t) < jobs) {
    const look = morePeople(f, OLD_STORY.hands(kind));
    return step('hands', say, look.task!, {
      ...(look.tool && { tool: look.tool }),
      ...(look.place !== undefined && { place: look.place }),
    });
  }
  const street = spot.street ? newStreetFor(t, kind, spot.tile) : undefined;
  // A place that no street can reach is no place.
  if (street === null) return undefined;
  const price = cost + (street?.length ?? 0) * STREET_COST;
  if (money < price + kept) return step('save', say, OLD_STORY.save(Math.ceil(price + kept - money), kind));
  if (street?.length)
    return step('street', say, (spot.overRiver ? FREE_STREET_OVER : FREE_STREET)(inSentence(kind)), {
      tool: 'street',
      place: street.at(-1),
    });
  return step(kind, say, OLD_STORY.build(kind), { tool: kind, place: spot.tile });
}
/** Is this good offered to each partner who takes it, and does no more than this stay at home? */
const isOffered = (t: Town, good: Good, keep: number) =>
  tradeRows(t)
    .filter((row) => row.good === good && row.way === 'sell' && !row.isShut)
    .every(({ order }) => order.kind === 'sell' && order.loads === keep);

/** Nobody sells what he also buys. */
const isBought = (t: Town, good: Good) =>
  tradeRows(t).some((row) => row.good === good && row.way === 'buy' && row.order.kind === 'buy');

/** The Creditor: a loan in parts of 500, paid with pottery. */
export function creditorGuide(f: Play): GuideStep | undefined {
  const { t, money, book } = f;
  const left = book.loan?.left ?? 0;
  if (!left) return undefined;
  const months = book.ends - t.month();
  const next = Math.min(500, left);
  const kept = months <= 2 ? 0 : chestOf(t) / 2;
  const coming = money + monthlyBalance(t) * months;
  const say =
    coming < left && months <= 36
      ? OLD_STORY.behind(left, dayIn(t, book.ends), Math.ceil(left - coming))
      : OLD_STORY.owes(left, dayIn(t, book.ends));
  if (!isOffered(t, 'pottery', 0))
    return step('sell', say, OLD_STORY.sell('pottery', 0), { good: 'pottery' });
  if (money >= next + kept) return step('pay', say, OLD_STORY.pay(next));
  // Two more years have to earn the price and the wages of a kiln back.
  const kilns = kindsOf(t, 'kiln').length;
  if (months >= 24 && kilns < 3) {
    const help = moreOf(f, 'pottery');
    if (help.tool && help.tool in BUILDINGS && help.tool !== 'plot') {
      const kind = help.tool as Kind;
      const near =
        kind === 'claypit' ? t.map.places.clay : kind === 'forester' ? t.map.places.wood : undefined;
      const more = build(f, kind, near, say, chestOf(t) / 2);
      if (more) return more;
    } else if (help.why === 'paused') return step('open', say, help.say, { place: help.place });
  }
  return step('save', say, OLD_STORY.saveFor(next, Math.ceil(next + kept - money)));
}

/** So many of each are enough for 55 loads in four years, and each of them pays its people with what it sends. */
const FOR_ROME: { kind: Kind; count: number; at: 'fields' | 'lagoon' | 'quay' }[] = [
  { kind: 'farm', count: 2, at: 'fields' },
  { kind: 'landing', count: 1, at: 'lagoon' },
  { kind: 'quay', count: 1, at: 'quay' },
  { kind: 'landing', count: 3, at: 'lagoon' },
  { kind: 'granary', count: 2, at: 'fields' },
  { kind: 'farm', count: 3, at: 'fields' },
];
const WANTED = 55;
/** Bread for Rome: 55 loads of food over the quay, and a town that eats too. */
export function breadGuide(f: Play): GuideStep | undefined {
  const { t, money, book } = f;
  const sent = Math.floor(Object.values(book.sent).reduce((sum, units) => sum + units, 0) / LOAD);
  if (sent >= WANTED) return undefined;
  const months = book.ends - t.month();
  const say = OLD_STORY.sent(sent, WANTED, months);
  // Grain feeds our own town first. Fish and pork go as soon as there is enough to eat.
  const keep = f.food < 4 ? 12 : 8;
  if (!isOffered(t, 'grain', 12) && !isOffered(t, 'grain', 8))
    return step('sell', say, OLD_STORY.sell('grain', keep), { good: 'grain' });
  for (const good of ['fish', 'beans', 'pork'] as const)
    if (stockOf(t, good) > 0 && !isBought(t, good) && !isOffered(t, good, 2))
      return step('sell', say, OLD_STORY.sell(good, 2), { good });
  if (months >= 12)
    for (const { kind, count, at } of FOR_ROME) {
      if (kindsOf(t, kind).length >= count) continue;
      const near =
        at === 'fields'
          ? t.map.places.fields
          : (t.map.sights?.[at as keyof NonNullable<typeof t.map.sights>]?.tile ?? t.map.places.ford);
      const more = build(f, kind, near, say, chestOf(t) / 2);
      if (more) return more;
    }
  // What is over becomes beans from Cortona, and the grain of our fields can go.
  const beans = tradeRows(t).find((row) => row.good === 'beans' && row.way === 'buy' && !row.isShut);
  if (beans && beans.order.kind !== 'buy' && money > chestOf(t) + 200)
    return step('buy', say, OLD_STORY.buy('beans', 6), { good: 'beans' });
  return step('wait', say, OLD_STORY.wait(WANTED - sent, dayIn(t, book.ends)));
}

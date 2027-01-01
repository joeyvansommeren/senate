// Silver: a run of the mint, the copper that hides in it, and what everybody asks for that later. Copper is a loan from the whole town.
import { GOOD_DEFS, LOAD } from '../data/goods';
import { WAGE } from '../data/rules';
import { MIXES, SILVER } from '../data/silver';
import { SILVER_NOTICES } from '../data/text/money';
import { partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { coinTotal, note } from './coins';
import { add, countUsed } from './goods';
import { priceNow } from './prices';
import { has } from './stores';
import { addNotice } from './story/wall';
import type { Town } from './town';
import { mostLoads } from './trade';
import type { Bld, FreePlay, Good, Partner, SilverMix, TradeOrder } from './types';

type Book = NonNullable<FreePlay['silver']>;
export const newSilver = (): Book => ({ fresh: [], hidden: 0 });
/** Only a town that began with it has the book. */
export const silverOf = (t: Town): Book | undefined =>
  t.rules.silver ? t.state.freePlay?.silver : undefined;
const NEEDS = Object.entries(SILVER.needs) as [Good, number][];

// ---------- a run ----------
/** The town's own bronze is out, so the mint can strike silver. */
export const mayStrike = (t: Town) => !!silverOf(t) && t.rules.minting;
export const runOf = (t: Town) => (mayStrike(t) ? silverOf(t)!.run : undefined);
/** Who brings silver to this map. */
export const silverSeller = (t: Town): Partner | undefined =>
  partnersOf(t.map).find((partner) => mostLoads(t, partner, 'silver', 'buy') > 0);
/** Units that the mint still waits for. Nothing once the first blow has fallen. */
export function mintLacks(t: Town, mint: Bld): [good: Good, units: number][] {
  const run = runOf(t);
  if (!run || run.worked) return [];
  return NEEDS.map(([good, units]): [Good, number] => [good, units - has(mint, good)]).filter(
    ([, units]) => units > 0,
  );
}
/** The hands come when all is there. */
export const mintStrikes = (t: Town, mint: Bld) => !!runOf(t) && !mintLacks(t, mint).length;

/** Units of silver that a run still has to buy. What lies at the mint was paid when it came, also for a run that the player stopped. */
export function silverToBuy(t: Town): number {
  const [mint] = t.listOf('mint', ['mint']);
  return Math.max(0, SILVER.needs.silver - (mint ? has(mint, 'silver') : 0));
}
/** What that silver costs today. */
export function costOfRun(t: Town): number {
  const seller = silverSeller(t);
  const price = seller ? priceNow(t, seller, 'silver', 'buy') : GOOD_DEFS.silver.costs!;
  return (price * silverToBuy(t)) / LOAD;
}
/** While a run waits for silver the town buys it, whatever stands on the page of orders. It ends with the last box, so nobody has to
 * think of it, and Undo finds the orders of the player as he left them. */
export function silverOrder(t: Town, partner: Partner): TradeOrder | undefined {
  const mint = runOf(t) && t.listOf('mint', ['mint'])[0];
  if (!mint || partner !== silverSeller(t)) return undefined;
  const units = mintLacks(t, mint).find(([good]) => good === 'silver')?.[1];
  return units ? { kind: 'buy', loads: Math.ceil(units / LOAD) } : undefined;
}
/** Begins a run. */
export function startRun(t: Town, mix: SilverMix): boolean {
  const book = silverOf(t);
  const mint = t.listOf('mint', ['mint'])[0];
  if (!book || !mayStrike(t) || book.run || !mint || mint.site || !MIXES.includes(mix)) return false;
  book.run = { mix, worked: 0 };
  t.rebuild();
  t.remember(
    () => stopRun(t),
    () => !book.run || book.run.worked > 0,
  );
  return true;
}
/** Only before the first blow. What lies at the mint stays there for the next time. */
export function stopRun(t: Town): boolean {
  const book = silverOf(t);
  if (!book?.run || book.run.worked) return false;
  delete book.run;
  t.rebuild();
  return true;
}
/** One tick of the crew. */
export function stepRun(t: Town, mint: Bld) {
  const book = silverOf(t);
  const run = runOf(t);
  if (!book || !run || mintLacks(t, mint).length) return;
  if (!run.worked)
    for (const [good, units] of NEEDS) {
      add(mint, good, -units);
      countUsed(t, good, units);
    }
  run.worked++;
  if (run.worked < SILVER.ticks) return;
  const { coins, copper } = SILVER.mixes[run.mix];
  t.state.money += coins;
  note(t, 'silver', coins);
  if (copper) book.fresh.push({ coins: copper, month: t.month() });
  else book.good = t.month() + SILVER.nameMonths;
  delete book.run;
  addNotice(
    t,
    t.state.freePlay!,
    'important',
    `silver-out-${t.month()}`,
    copper ? SILVER_NOTICES.thin(coins) : SILVER_NOTICES.full(coins),
    mint.y * t.map.size + mint.x,
  );
  t.revision++;
}
/** How far the crew is, 0 to 1. */
export const partOfRun = (t: Town) => (runOf(t)?.worked ?? 0) / SILVER.ticks;

// ---------- the copper ----------
/** Copper that is still out there, known or not: so many coins it costs to take it back. */
export const copperOut = (t: Town) => {
  const book = silverOf(t);
  return book ? book.fresh.reduce((sum, { coins }) => sum + coins, book.hidden) : 0;
};
/** The part that everybody asks more, for a month of work and for a load that we buy. */
export function askMore(t: Town): number {
  const hidden = silverOf(t)?.hidden;
  if (!hidden) return 0;
  const year = Math.max(SILVER.leastYear, coinTotal(t, 'taxes') + coinTotal(t, 'sold'));
  return Math.min(SILVER.mostMore, (SILVER.fear * hidden) / year);
}
/** Our silver is good, and nobody has bitten a bad coin. */
export const hasGoodName = (t: Town) => {
  const book = silverOf(t);
  return !!book && !book.hidden && t.month() < (book.good ?? 0);
};
/** Coins for a month of work of one hand. */
export const wageNow = (t: Town) => WAGE * (1 + askMore(t));

/** The first of the month: what nobody knew becomes known, and each December a third is gone. */
export function stepCopper(t: Town) {
  const book = silverOf(t);
  if (!book) return;
  if (today(t).month === 12) {
    book.hidden = Math.floor(book.hidden * SILVER.stays);
    book.fresh = book.fresh.map(({ coins, month }) => ({ coins: Math.floor(coins * SILVER.stays), month }));
  }
  const known = book.fresh.filter(({ month }) => t.month() - month >= SILVER.secret);
  if (known.length) {
    if (!book.hidden)
      addNotice(t, t.state.freePlay!, 'important', `silver-bitten-${t.month()}`, SILVER_NOTICES.bitten);
    book.hidden += known.reduce((sum, { coins }) => sum + coins, 0);
    book.fresh = book.fresh.filter((one) => !known.includes(one));
  }
  if (book.good !== undefined && t.month() >= book.good) delete book.good;
}
/** The town changes its thin coins for good ones. Nobody asks more from then on. */
export function takeBack(t: Town): boolean {
  const book = silverOf(t);
  const coins = copperOut(t);
  if (!book || !coins || t.state.money < coins) return false;
  t.state.money -= coins;
  note(t, 'silver', -coins);
  book.hidden = 0;
  book.fresh = [];
  t.revision++;
  return true;
}

// ---------- gold ----------
/** The dust of the winter becomes gold pieces where a mint stands. */
export const strikesGold = (t: Town) => mayStrike(t) && t.listOf('mint', ['mint']).some((mint) => !mint.site);

/** Coins of a run on the first of one of the next months, for the look ahead: only when the crew has begun. */
export function runAhead(t: Town, count: number): number[] {
  const list = new Array<number>(count).fill(0);
  const run = runOf(t);
  const mint = t.listOf('mint', ['mint'])[0];
  if (!run?.worked || !mint?.staffed) return list;
  const months = Math.ceil(((t.state.tick % MONTH) + SILVER.ticks - run.worked) / MONTH);
  if (months <= count) list[months - 1] = SILVER.mixes[run.mix].coins;
  return list;
}

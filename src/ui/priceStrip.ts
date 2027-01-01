// The price of a good with one partner: twelve months from today, around the line of the usual price, and why it is so today.
import { GOOD_DEFS } from '../data/goods';
import { PRICES } from '../data/prices';
import { PRICE_WORDS, SILVER_WORDS } from '../data/text/money';
import { marketOf, type PriceReason, priceReasons, priceYear } from '../sim/prices';
import { priceOf } from '../sim/trade';
import type { Good, TradeOrder, TradeRow } from '../sim/types';
import { html } from './dom';
import { game } from './game';
import { svg } from './icons';

/** Pixels above and below the line, and the part of the usual price that fills them. */
const HALF = 22;
const FULL = 0.35;

/** Over or under the usual price: an arrow with a word, and never a colour alone. */
export function priceMark(price: number, usual: number): string {
  if (price === usual) return '';
  const isDear = price > usual;
  const word = isDear ? PRICE_WORDS.dear : PRICE_WORDS.cheap;
  return `<i class="price-mark" role="img" aria-label="${word}" title="${word}">${svg(isDear ? 'up' : 'down', 14)}</i>`;
}

function reason({ why, part, loads, until, event }: PriceReason, { good, way }: TradeRow): string {
  switch (why) {
    case 'coin':
      return part > 0 === (way === 'sell') ? SILVER_WORDS.trust : SILVER_WORDS.bite;
    case 'shelf':
      return way === 'sell' ? PRICE_WORDS.ours(loads) : PRICE_WORDS.theirs(loads);
    case 'season':
      return PRICE_WORDS.season(good, part > 0, until!);
    case 'news':
      return PRICE_WORDS.news(event);
    case 'ship':
      return PRICE_WORDS.ship;
    case 'guests':
      return PRICE_WORDS.guests;
    case 'light':
      return PRICE_WORDS.light;
    case 'mercury':
      return PRICE_WORDS.mercury;
    case 'building':
      return PRICE_WORDS.building;
  }
}

/** Nothing where prices stand still. */
export function priceStrip(row: TradeRow): string {
  const { town } = game;
  if (!marketOf(town)) return '';
  const { partner, good, way } = row;
  const usual = priceOf(town, good, way);
  const year = priceYear(town, partner, good, way);
  const [low, high] = [
    year.reduce((a, b) => (b.price < a.price ? b : a)),
    year.reduce((a, b) => (b.price > a.price ? b : a)),
  ];
  const columns = year.map(({ month, price }, i) => {
    const part = Math.max(-FULL, Math.min(FULL, price / usual - 1));
    const size = Math.max(1, Math.round((Math.abs(part) / FULL) * HALF));
    return html(
      `<li${i ? '' : ' class="now"'} title="${PRICE_WORDS.month(month, price)}">`,
      `<i class="${part < 0 ? 'under' : 'over'}" style="--size:${size}px"></i>`,
      `<small>${PRICE_WORDS.letter(month)}</small></li>`,
    );
  });
  return html(
    '<div class="price-year">',
    `<ol role="img" aria-label="${PRICE_WORDS.year(low.price, low.month, high.price, high.month)}">${columns.join('')}</ol>`,
    `<p><small>${PRICE_WORDS.usual(usual)}</small>`,
    ...priceReasons(town, partner, good, way).map((one) => `<span>${reason(one, row)}</span>`),
    '</p></div>',
  );
}

const WISHES = [undefined, 'usual', 'best'] as const;
/** At which price the order of this good trades. The same for all partners, as its number is. */
export function priceWish(good: Good, way: TradeRow['way'], order: TradeOrder): string {
  if (!marketOf(game.town)) return '';
  const words = PRICE_WORDS[way];
  return html(
    `<fieldset class="wish"><legend>${PRICE_WORDS.when}</legend>`,
    ...WISHES.map(
      (wish) =>
        `<label><input type="radio" name="wish-${good}" data-change="trade-wish" data-good="${good}" value="${wish ?? ''}"${order.when === wish ? ' checked' : ''}>${words[wish ?? 'any']}</label>`,
    ),
    '</fieldset>',
    way === 'buy' &&
      !!order.when &&
      !!GOOD_DEFS[good].family &&
      `<p class="dim">${PRICE_WORDS.hungry(PRICES.hungry)}</p>`,
  );
}

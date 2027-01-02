// What the pedlar has in his basket: under his notice, and in his own panel. The sign writer does not tell the same twice, so who wants the
// same good again asks the man himself.
import { GOOD_NAMES } from '../data/text';
import { POST_WORDS } from '../data/text/posts';
import { pedlarFits, pedlarOffer } from '../sim/pedlar';
import { html } from './dom';
import { game } from './game';

const { pedlar: words } = POST_WORDS;
/** Empty when he has nothing any more. */
export function buyButton(): string {
  const offer = pedlarOffer(game.town);
  if (!offer) return '';
  const isOff = game.town.state.money < offer.coins || !pedlarFits(game.town);
  return `<button class="main" data-do="buy-pedlar"${isOff ? ' disabled' : ''}>${words.buy(offer.coins)}</button>`;
}
export function basketHtml(): string {
  const offer = pedlarOffer(game.town);
  if (!offer) return '';
  return html(`<p>${words.basket(GOOD_NAMES[offer.good].toLowerCase())}</p>`, buyButton());
}

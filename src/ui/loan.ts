// The loan of a scenario, on the page Money and on the panel of the family house: what is left, until when, and the
// street that pays its taxes to the lender.
import { dateName, LOAN, MONTH_NAMES } from '../data/text';
import { today } from '../sim/calendar';
import { lenderTax } from '../sim/money';
import { lenderName, nextPayment, paysLender, playOf } from '../sim/scenario';
import type { Bld } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { closeLedger } from './ledger';
import { goToTrouble } from './troubles';

/** The name of the month that is so many months from now. */
export function dateIn(months: number) {
  const now = today(game.town);
  const at = now.month - 1 + months;
  return dateName(MONTH_NAMES[((at % 12) + 12) % 12], now.year + Math.floor(at / 12));
}
/** Only its month, of a month since the start. */
export function monthIn(month: number) {
  const now = today(game.town);
  return ((((now.month - 1 + month - game.town.month()) % 12) + 12) % 12) + 1;
}
const hisHomes = () => game.town.state.blds.filter((b) => b.live && paysLender(game.town, b));

export function loanHtml() {
  const { town } = game;
  const play = playOf(town);
  const loan = play?.book.loan;
  if (!play || !loan?.left || play.book.state !== 'open') return '';
  const { streetCosts } = play.def.loan!;
  const button = (does: string, words: string, coins: number) =>
    `<button data-do="${does}"${town.state.money < coins ? ' disabled' : ''}>${words}</button>`;
  const homes = hisHomes().length;
  return html(
    `<section class="debt loan"><div><strong>${LOAN.title(lenderName(play))}</strong>`,
    `<span class="dim">${LOAN.left(loan.left, dateIn(play.book.ends - town.month()))}</span></div>`,
    button('pay-loan', LOAN.pay(nextPayment(town)), nextPayment(town)),
    loan.holdsStreet &&
      html(
        `<button class="link" data-do="show-street">${LOAN.street(homes, Math.round(lenderTax(town)))}</button>`,
        streetCosts && button('buy-street', LOAN.buy(streetCosts), streetCosts),
      ),
    '</section>',
  );
}
/** For the panel of a home. Empty if it pays the town. */
export function lenderOf(home: Bld): string {
  const play = playOf(game.town);
  return play?.def.loan && paysLender(game.town, home) ? LOAN.home(lenderName(play)) : '';
}

onAction({
  'pay-loan': () => {
    game.town.payLoan();
    commands.refresh();
  },
  'buy-street': () => {
    game.town.buyStreet();
    commands.refresh();
  },
  'show-street': () => {
    closeLedger();
    const ids = hisHomes().map(({ id }) => id);
    const text = LOAN.street(ids.length, Math.round(lenderTax(game.town)));
    if (ids.length) goToTrouble({ key: 'loan', about: 'home', text, ids, why: text });
  },
});

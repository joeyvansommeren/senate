// Loans on the page "Money": what we owe or could borrow, and what we lent or could lend.
import { LENDS, LOANS } from '../data/lenders';
import { LOAN_WORDS as words } from '../data/text/money';
import { partnersOf } from '../data/trade';
import {
  borrow,
  canBorrow,
  canLend,
  lend,
  loanPlan,
  loansOf,
  mayLend,
  mostToBorrow,
  payAll,
  yearlyInterest,
} from '../sim/lenders';
import { chestOf } from '../sim/money';
import type { Partner } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { dateIn } from './loan';

/** What the player looks at, before he takes it. */
let wanted = 2 * LOANS.step;
let sum = LENDS.sums[0];
const wantedNow = () => Math.min(Math.max(LOANS.step, wanted), mostToBorrow(game.town));

function borrowHtml(): string {
  const { town } = game;
  const loans = loansOf(town)!;
  const { owe, again = 0 } = loans;
  if (owe)
    return html(
      `<div class="lender"><p class="sum"><b>${words.owe(owe.left)}</b></p>`,
      owe.holds
        ? `<p class="warn">${words.holds}</p>`
        : html(
            `<p class="dim">${words.part(owe.part, dateIn(owe.months))}</p>`,
            owe.missed > 0 && `<p class="warn">${words.missed}</p>`,
          ),
      `<button data-do="pay-all"${town.state.money < owe.left ? ' disabled' : ''}>${words.payAll(owe.left)}</button></div>`,
    );
  if (town.month() < again)
    return `<div class="lender"><p class="sum"><b>${words.borrow}</b></p><p class="dim">${words.again(dateIn(again - town.month()))}</p></div>`;
  if (!canBorrow(town)) return '';
  const coins = wantedNow();
  const { part, all } = loanPlan(coins);
  const step = (by: number, icon: string, name: string) =>
    `<button class="icon" data-do="borrow-step" data-coins="${coins + by}" aria-label="${name}"${coins + by < LOANS.step || coins + by > mostToBorrow(town) ? ' disabled' : ''}>${svg(icon, 16)}</button>`;
  return html(
    `<div class="lender"><p class="sum"><b>${words.borrow}</b><span class="stepper">${step(-LOANS.step, 'less', words.less)}<output>${words.sum(coins)}</output>${step(LOANS.step, 'more', words.more)}</span></p>`,
    `<p class="dim">${words.plan(part, all)}</p>`,
    `<button data-do="borrow" data-coins="${coins}">${words.ask(coins)}</button></div>`,
  );
}

function lendHtml(): string {
  const { town } = game;
  const { lent } = loansOf(town)!;
  if (lent)
    return html(
      `<div class="lender"><p class="sum"><b>${words.lent(lent.partner, lent.coins)}</b></p>`,
      `<p class="dim">${words.gives(yearlyInterest(lent.coins), dateIn(Math.max(0, lent.due - town.month())))}</p></div>`,
    );
  if (!canLend(town)) return '';
  const may = mayLend(town, sum);
  const choices = LENDS.sums.map(
    (one) =>
      `<label><input type="radio" name="lend" data-change="lend-sum" value="${one}"${one === sum ? ' checked' : ''}>${words.sum(one)}</label>`,
  );
  return html(
    `<div class="lender"><p class="sum"><b>${words.lend}</b></p><div class="rates">${choices.join('')}</div>`,
    `<p class="dim">${may ? words.gives(yearlyInterest(sum), dateIn(LENDS.months)) : words.keeps(chestOf(town))}</p>`,
    '<div class="buttons">',
    ...partnersOf(town.map).map(
      (partner) =>
        `<button data-do="lend" data-partner="${partner}"${may ? '' : ' disabled'}>${words.to(partner)}</button>`,
    ),
    '</div></div>',
  );
}

/** Empty where nobody lends. */
export function loansHtml(): string {
  if (!loansOf(game.town)) return '';
  const parts = html(borrowHtml(), lendHtml());
  return parts && `<section class="loans">${parts}</section>`;
}

onAction({
  'borrow-step': (button) => {
    wanted = Number(button.dataset.coins);
    commands.refresh();
  },
  borrow: (button) => {
    borrow(game.town, Number(button.dataset.coins));
    commands.refresh();
  },
  'pay-all': () => {
    payAll(game.town);
    commands.refresh();
  },
  'lend-sum': (input) => {
    sum = Number((input as HTMLInputElement).value);
    commands.refresh();
  },
  lend: (button) => {
    lend(game.town, button.dataset.partner as Partner, sum);
    commands.refresh();
  },
});

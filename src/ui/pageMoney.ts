// The page "Money": where does it go?

import { COIN_NAMES, coins, LOAN, MONEY_PAGE, signed } from '../data/text';
import { coinsOf } from '../sim/coins';
import { isHidden } from '../sim/hidden';

import { moneySays } from './conclusions';
import { html } from './dom';
import { game } from './game';
import type { PageHtml } from './ledger';
import { loansHtml } from './lenders';
import { loanHtml } from './loan';
import { taxesHtml } from './taxes';
import { debtHtml } from './workplace';

export function moneyPage(): PageHtml {
  const { town } = game;
  const record = coinsOf(town);
  const total = record.reduce((sum, [, n]) => sum + Math.round(n), 0);
  return {
    says: moneySays(record, total),
    body: html(
      taxesHtml(),
      record.length > 0 && coinTable(record, total),
      !isHidden(town, 'lenders') && loansHtml(),
      town.state.story ? debtHtml() : loanHtml(),
    ),
  };
}

/** The months since the first coin in the record, so that a young town does not say "last 12 months". */
function monthsInRecord() {
  const lists = Object.values(game.town.state.coins ?? {});
  const firsts = lists.map((list) => list.findIndex((n) => n !== 0)).filter((i) => i >= 0);
  return 12 - Math.min(11, ...firsts);
}

function coinTable(record: ReturnType<typeof coinsOf>, total: number) {
  const row = (name: string, n: number) => `<th scope="row"><span>${name}</span></th><td>${signed(n)}</td>`;
  return html(
    `<table class="coins"><thead><tr><th colspan="2">${MONEY_PAGE.period(monthsInRecord())}</th></tr></thead><tbody>`,
    ...record.map(
      ([kind, n]) =>
        `<tr>${row(kind === 'debt' && game.town.state.freePlay ? LOAN.coins : COIN_NAMES[kind], n)}</tr>`,
    ),
    `</tbody><tfoot><tr>${total ? row(MONEY_PAGE.together, total) : `<th scope="row"><span>${MONEY_PAGE.together}</span></th><td>${coins(0)}</td>`}</tr></tfoot></table>`,
  );
}

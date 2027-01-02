// A favour that somebody asks of the town: the question on the panel of the sign writer, one line while the town works for
// it, and all of it on the page "Goals and council".

import { FAVOUR, FAVOUR_WORDS } from '../data/text/favours';
import { annalDate } from '../sim/annals';
import {
  answerFavour,
  favourAsked,
  favourIsWaiting,
  favourNow,
  favourProgress,
  favourTaken,
} from '../sim/favours';
import { isHidden } from '../sim/hidden';
import { levelRules } from '../sim/levelRules';
import type { Favour } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { isPageOpen, pageFor } from './ledger';
import { hasFavourPriorityNotice } from './notices';

const wordsOf = (favour: Favour) => {
  const words = FAVOUR_WORDS[favour.id];
  return {
    ...words,
    what: words.what(favour, annalDate(favour.due).month),
    so: words.so(favourProgress(game.town, favour), favour),
  };
};
const monthsLeft = ({ due }: Favour) => FAVOUR.monthsLeft(due - game.town.month());
const tableNote = () =>
  levelRules(game.town).roadShut.length ? `${FAVOUR.tableShop} ${FAVOUR.tableWinter}` : FAVOUR.tableShop;
const shopButton = ({ bld }: Favour) =>
  bld !== undefined && `<button data-do="show-building" data-id="${bld}">${FAVOUR.shop}</button>`;
const answers = (favour: Favour) =>
  html(
    `<button class="main" data-do="answer-favour" data-yes="1">${FAVOUR.yes}</button>`,
    `<button data-do="answer-favour">${FAVOUR.no}</button>`,
    shopButton(favour),
  );
/** Who asks, why, what counts, what the town gives up, and what it gets. */
function question(favour: Favour, isPage = false) {
  const { name, who, says, what, costs, so } = wordsOf(favour);
  const table = favour.id === 'table';
  const count = ['winter', 'doors'].includes(favour.id);
  return html(
    `<p>${name} ${who} ${says}</p>`,
    `<p><b>${what}</b> ${table ? `${costs} ${monthsLeft(favour)}.` : count ? `${FAVOUR.today}: ${so}. ${costs}` : costs}</p>`,
    // How foods count, and when no cart brings them, stands on the page.
    isPage && table && `<p>${tableNote()}</p>`,
    `<p class="dim">${FAVOUR.free}</p>`,
  );
}

/** The question. Undefined if nobody waits for an answer, or if the page that says the same is open. */
export function favourPanel(): { title: string; says: string; buttons: string } | undefined {
  const favour = favourAsked(game.town);
  if (!favour || isPageOpen('goals')) return;
  if (favourIsWaiting(game.town) || hasFavourPriorityNotice()) return;
  const title = FAVOUR.asks(favour.id);
  return {
    title,
    says: `<section class="writer terms" data-key="favour-asked"><h2>${title}</h2>${question(favour)}</section>`,
    buttons: answers(favour),
  };
}
/** One line that opens the page: what the town promised, or a question that waits behind something more urgent. */
export function favourLine(): string {
  const favour = favourNow(game.town);
  if (!favour || isPageOpen('goals')) return '';
  if (favour.state === 'asked' && !favourPanel()) return '';
  const { short, so } = wordsOf(favour);
  const page = pageFor('goals');
  const isTaken = favour.state === 'taken';
  return html(
    `<section class="goals" data-key="favour-${favour.state}"><button class="fold"${page ? ` data-do="page" data-page="${page}"` : ' disabled'}>`,
    `<span>${isTaken ? short : FAVOUR.asks(favour.id)}</span>`,
    isTaken && `<small>${so}<i> · ${monthsLeft(favour)}</i></small>`,
    `${svg('next', 16)}</button></section>`,
  );
}
/** On the page "Goals and council". */
export function favourSection(): string {
  if (isHidden(game.town, 'favours')) return '';
  const { town } = game;
  const favour = favourNow(town);
  if (!favour || favourIsWaiting(town)) return '';
  if (favourTaken(town)) {
    const { name, short, what, costs, so } = wordsOf(favour);
    return html(
      `<section class="year-order" data-key="favour"><h2>${short}</h2><p>${what}${favour.id === 'table' ? ` ${costs}` : ''}</p>`,
      `<p><b>${so}</b>. ${monthsLeft(favour)}. ${FAVOUR.for(name)}</p>`,
      favour.id === 'table' && `<p>${tableNote()}</p>`,
      shopButton(favour),
      '</section>',
    );
  }
  return html(
    `<section class="year-order" data-key="favour"><h2>${FAVOUR.asks(favour.id)}</h2>${question(favour, true)}`,
    `<div class="buttons">${answers(favour)}</div></section>`,
  );
}

onAction({
  'answer-favour': ({ dataset }) => {
    answerFavour(game.town, !!dataset.yes);
    commands.refresh();
  },
});

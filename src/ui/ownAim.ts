// An aim of one's own, after the last rank: the one question in the corner, the cards to choose from, a part of the page "Goals and council", and
// the last page when people say it. The list of its goals is in goals.ts.

import { box as boxLog } from '../blackbox/box';
import { AIMS_SHOWN, type AimId } from '../data/aims';
import { AIM_PAGE, GOAL_WORDS } from '../data/text/aims';
import {
  aimGoals,
  aimNow,
  aimsPast,
  aimsToChoose,
  aimWords,
  asksForAim,
  chooseAim,
  goalsOfAim,
  putAimAway,
} from '../sim/aim';
import type { Town } from '../sim/town';
import { noteChoice } from './choices';
import { dateOfMonth } from './dates';
import { asText, html, onAction } from './dom';
import { commands, game } from './game';
import { mark, svg } from './icons';
import { closeLedger } from './ledger';
import { isOtherAsking } from './patron';
import { rememberRank } from './rankCard';
import { closeButton, closeScreen, refreshScreens, showScreen } from './screens';
import { dateOf } from './title';

/** In the corner, when nobody else wants an answer. */
export function aimPanel() {
  const { town } = game;
  if (!asksForAim(town) || isOtherAsking(town)) return undefined;
  return {
    title: AIM_PAGE.ask,
    says: `<section class="writer" data-key="aim-asked"><h2>${AIM_PAGE.ask}</h2><p>${AIM_PAGE.asks}</p></section>`,
    buttons: `<button class="main" data-do="aims">${AIM_PAGE.choose}</button><button data-do="aim-away">${AIM_PAGE.later}</button>`,
  };
}

// ---------- the cards ----------
/** He looks at the other ones. */
let showsOthers = false;
function showCards() {
  showsOthers = false;
  closeLedger();
  showScreen({
    id: 'aims',
    label: AIM_PAGE.title,
    html: cardsHtml,
    escape: () => closeScreen('aims'),
    light: true,
    stopsClock: true,
  });
}
function cardsHtml() {
  const { town } = game;
  const all = aimsToChoose(town).filter((id) => id !== aimNow(town)?.id);
  const shown = showsOthers ? all.slice(AIMS_SHOWN) : all.slice(0, AIMS_SHOWN);
  return html(
    `<header><h1>${AIM_PAGE.title}</h1>${closeButton('aims')}<p>${AIM_PAGE.says}</p></header>`,
    `<ul class="aims">${shown.map((id) => cardHtml(town, id)).join('')}</ul>`,
    '<footer>',
    all.length > AIMS_SHOWN &&
      `<button data-do="aim-others">${showsOthers ? AIM_PAGE.first : AIM_PAGE.others}</button>`,
    `<button data-do="close-screen" data-screen="aims">${AIM_PAGE.back}</button></footer>`,
  );
}
function cardHtml(town: Town, id: AimId) {
  const { name, say, icon } = aimWords(id);
  const rows = goalsOfAim(town, id).map(
    ({ id: count, now, of, state, held }) =>
      `<li class="${state}"><span>${GOAL_WORDS[count as keyof typeof GOAL_WORDS]!.text}</span><small>${held ? AIM_PAGE.held(held.now, held.of, of, now) : AIM_PAGE.nowOf(now, of)}</small></li>`,
  );
  return html(
    `<li data-key="${id}"><i class="sign">${svg(icon, 40)}</i><h2>${name}</h2><p>${say}</p>`,
    `<ul class="asks">${rows.join('')}</ul>`,
    `<button class="main" data-do="aim-take" data-aim="${id}" aria-label="${AIM_PAGE.take}: ${name}">${AIM_PAGE.take}</button></li>`,
  );
}

// ---------- in the ledger ----------
export function aimSection() {
  const { town } = game;
  const now = aimNow(town);
  const past = aimsPast(town);
  const others = aimsToChoose(town).filter((id) => id !== now?.id);
  if (!now && !past.length && !others.length) return '';
  const rows = aimGoals(town).map(
    ({ text, now: count, of, state, held }) =>
      `<tr><th scope="row"><span>${text}</span>${held && state === 'open' ? `<small>${AIM_PAGE.today(held.now, held.of)}</small>` : ''}</th><td>${held ? AIM_PAGE.goodMonths(count, of) : AIM_PAGE.nowOf(count, of)}</td><td class="end">${mark(state)}</td></tr>`,
  );
  return html(
    '<section class="rank aim">',
    now && `<h2>${aimWords(now.id).name} <small>${AIM_PAGE.now}</small></h2>`,
    rows.length > 0 && `<table><tbody>${rows.join('')}</tbody></table>`,
    past.length > 0 &&
      `<h2>${AIM_PAGE.past}</h2><ul class="marks">${past.map(({ id, month }) => `<li class="done">${mark('done')}<span>${aimWords(id).name}</span><small>${dateOfMonth(town, month)}</small></li>`).join('')}</ul>`,
    `<div class="buttons">`,
    others.length > 0 && `<button data-do="aims">${now ? AIM_PAGE.change : AIM_PAGE.choose}</button>`,
    now && `<button data-do="aim-away">${AIM_PAGE.away}</button>`,
    '</div>',
    '</section>',
  );
}

// ---------- the last page ----------
let done: { town: Town; before: string; after: string; from: string } | undefined;
export function showAimDone(town: Town, before: Town, photos: { before: string | null; after: string }) {
  const last = aimsPast(town).at(-1);
  if (!last) return;
  done = { town, before: photos.before ?? '', after: photos.after, from: dateOf(before) };
  showScreen({
    id: 'end',
    label: aimWords(last.id).end.title,
    html: doneHtml,
    escape: () => closeScreen('end'),
    stopsClock: true,
    hidesPanels: true,
  });
}
function doneHtml() {
  const last = done && aimsPast(done.town).at(-1);
  if (!done || !last) return '';
  const { name, icon, end } = aimWords(last.id);
  const photo = (src: string, date: string) =>
    `<figure><img src="${src}" alt=""><figcaption>${date}</figcaption></figure>`;
  const goals = goalsOfAim(done.town, last.id as AimId).map(
    ({ text }) => `<li class="done">${mark('done')}<span>${text}</span></li>`,
  );
  return html(
    `<aside><i class="sign">${svg(icon, 72)}</i><strong>${name}</strong><ul class="marks">${goals.join('')}</ul>`,
    `<blockquote>${asText(end.thanks.line)}<small>${asText(end.thanks.who)}</small></blockquote></aside>`,
    `<div class="report"><header><h1>${end.title}</h1><p>${end.say}</p></header>`,
    `<div class="photos">${photo(done.before, done.from)}${photo(done.after, dateOf(done.town))}</div>`,
    `<footer><p></p><button data-do="stay">${AIM_PAGE.stay}</button>`,
    aimsToChoose(done.town).length > 0 && `<button class="main" data-do="aim-next">${AIM_PAGE.next}</button>`,
    '</footer></div>',
  );
}

onAction({
  aims: showCards,
  'aim-others': () => {
    showsOthers = !showsOthers;
    refreshScreens();
  },
  'aim-next': () => {
    closeScreen('end');
    showCards();
  },
  'aim-take': ({ dataset }) => {
    if (!boxLog.change(() => chooseAim(game.town, dataset.aim!))) return;
    noteChoice(game.town);
    // This day is the picture "before" on its last page.
    rememberRank(game.town);
    closeScreen('aims');
    commands.refresh();
  },
  'aim-away': () => {
    boxLog.change(() => putAimAway(game.town));
    noteChoice(game.town);
    commands.refresh();
  },
});

// Goods for somebody who leaves: a row for each good, with what the stores can spare and what stands ready. It is a part of the page
// "Goods and trade", as long as an episode of a saga asks for it. See sim/aside.ts.
import { box as boxLog } from '../blackbox/box';
import { RAFT_KEEPS } from '../data/sagas/form';
import { GOOD_NAMES, GUIDE_WORDS } from '../data/text';
import { SAGA_WORDS as words } from '../data/text/sagas';
import { asideDay, asideParts, asideRows, setAside, takeBack, whyNotAside, whyNotBack } from '../sim/aside';
import { wantedAtHome, whyNoRaft } from '../sim/otherTown';
import type { Good } from '../sim/types';
import { noteChoice } from './choices';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { mark } from './icons';

export function asideSection(): string {
  const { town } = game;
  const rows = asideRows(town);
  if (!rows.length) return '';
  const row = ({ good, free, aside }: (typeof rows)[number]) => {
    const why = whyNotAside(town, good);
    const notBack = whyNotBack(town, good);
    return html(
      `<tr data-key="aside-${good}"><th scope="row"><span>${GOOD_NAMES[good]}</span></th><td>${free}</td><td><b>${aside}</b></td><td class="end">`,
      `<button data-do="put-aside" data-good="${good}" aria-label="${words.putOf(good)}"${why ? ` disabled title="${why}"` : ''}>${words.put}</button>`,
      `<button data-do="take-aside" data-good="${good}" aria-label="${words.backOf(good)}"${notBack ? ` disabled title="${notBack}"` : ''}>${words.back}</button></td></tr>`,
    );
  };
  // What nobody has and nobody set aside only makes the list long.
  const shown = rows.filter(({ free, aside }) => free || aside);
  // Why a button rests, once for all rows.
  const reasons = new Set([
    ...shown.filter(({ free }) => free).map((one) => whyNotAside(town, one.good)),
    ...shown.filter(({ aside }) => aside).map((one) => whyNotBack(town, one.good)),
  ]);
  reasons.delete('');
  const { good, stores, aside } = words.columns;
  return html(
    `<section class="aside"><h2>${words.aside}</h2><p>${words.asideSays(asideDay(town))}</p><ul class="marks">`,
    ...asideParts(town).map(({ what, now, of }) => {
      const state = now >= of ? 'done' : 'open';
      return `<li class="${state}">${mark(state)}<span>${words.asked(what)}</span><small>${GUIDE_WORDS.countOf(now, of)}</small></li>`;
    }),
    '</ul>',
    `<table><thead><tr><th>${good}</th><th scope="col">${stores}</th><th scope="col">${aside}</th><th></th></tr></thead><tbody>${shown.map(row).join('')}</tbody></table>`,
    ...[...reasons].map((why) => `<p class="dim">${why}</p>`),
    '</section>',
  );
}
/** What goes home by raft. Nothing to press: a quay, a street and something to spare do it. */
export function raftSection(): string {
  const rows = wantedAtHome(game.town);
  if (!rows.length) return '';
  const why = whyNoRaft(game.town);
  return html(
    `<section class="raft"><h2>${words.raft.title}</h2><p>${words.raft.says(rows.some(({ good }) => good === 'wood') ? RAFT_KEEPS.wood! : 0)}</p><ul class="marks">`,
    ...rows.map(({ good, sent, of }) => {
      const state = sent >= of ? 'done' : 'open';
      return `<li class="${state}">${mark(state)}<span>${words.raft.row(good, sent, of)}</span></li>`;
    }),
    `</ul>${why && `<p class="warn">${why}</p>`}</section>`,
  );
}
/** What somebody brought, and for what no store has room yet. */
export function gateLine(): string {
  const goods = Object.entries(game.town.state.freePlay?.atGate ?? {}) as [Good, number][];
  return goods.length ? `<p class="warn">${words.atGate(goods)}</p>` : '';
}
const act = (what: typeof setAside) => (button: HTMLElement) => {
  // It is in no list of Undo, so another window could replace it without a question.
  if (!boxLog.change(() => what(game.town, button.dataset.good as Good))) noteChoice(game.town);
  commands.refresh();
};
onAction({ 'put-aside': act(setAside), 'take-aside': act(takeBack) });

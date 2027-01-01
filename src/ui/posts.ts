// The parts of the panels of an inn and a port, below their stages: who comes, what waits there, the dues, and our own ships.

import { LOAD } from '../data/goods';
import { DUES, type Dues, GUESTS, isPostKind } from '../data/posts';
import { GOOD_ICONS, GOOD_NAMES, loadCount, MONTH_NAMES, PARTNER_NAMES } from '../data/text';
import { POST_WORDS as words } from '../data/text/posts';
import { partnersOf } from '../data/trade';
import { today } from '../sim/calendar';
import { asksDues, duesNow, isOpenPost, roomAtPost, setDues, visitOf } from '../sim/posts';
import type { Bld, Good, Partner } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { shipsHtml } from './slip';

const row = (name: string, value: string, icon = '') =>
  `<div><dt>${icon && svg(icon)}${name}</dt><dd>${value}</dd></div>`;

/** The month in which this partner comes here next, or why not. */
function comesWhen(b: Bld, partner: Partner): string | undefined {
  const { town } = game;
  for (let after = 0; after < 12; after++) {
    const visit = visitOf(town, partner, after);
    if (visit?.post !== b) continue;
    const month = MONTH_NAMES[(today(town).month - 1 + after) % 12];
    return `${after ? words.next(month) : words.now} · ${words.carries(visit.room / LOAD)}`;
  }
  const isOwn = GUESTS[town.map.key]?.some((one) => one.partner === partner && one.post === b.kind);
  return isOwn ? words.away : undefined;
}

export function postHtml(b: Bld): string {
  if (!isPostKind(b.kind) || !isOpenPost(b)) return '';
  const { town } = game;
  const comes = partnersOf(town.map).flatMap((partner) => {
    const when = comesWhen(b, partner);
    return when ? [row(PARTNER_NAMES[partner], when)] : [];
  });
  const lies = (Object.entries(b.stock) as [Good, number][]).filter(([, units]) => units >= 1);
  return html(
    `<section><h2>${words.who}</h2><dl>${comes.join('')}</dl></section>`,
    `<section><h2>${words.shelves}</h2>`,
    lies.length
      ? `<dl>${lies.map(([good, units]) => row(GOOD_NAMES[good], loadCount(units), GOOD_ICONS[good])).join('')}</dl>`
      : `<p class="dim">${words.empty}. ${words.room(roomAtPost(b) / LOAD)}.</p>`,
    '</section>',
    asksDues(town, b) && duesHtml(),
    b.kind === 'port' && shipsHtml(),
  );
}
function duesHtml() {
  const now = duesNow(game.town);
  return html(
    `<fieldset class="ask"><legend>${words.dues}</legend>`,
    ...DUES.map((dues) => {
      const { name, says } = words.duesOf[dues];
      return `<label><input type="radio" name="dues" value="${dues}" data-change="set-dues"${dues === now ? ' checked' : ''}><span><b>${name}</b>${says && `<small>${says}</small>`}</span></label>`;
    }),
    '</fieldset>',
  );
}

onAction({
  'set-dues': (input) => {
    setDues(game.town, (input as HTMLInputElement).value as Dues);
    commands.refresh();
  },
});

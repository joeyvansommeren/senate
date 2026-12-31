import { BUILDINGS } from '../data/buildings';
import { isEliteQuestion } from '../data/elite';
import { isPatronQuestion, TOWN_SHARE, takesWalk, walkSteps } from '../data/patron';
import { PATRON_WORDS as words } from '../data/text/patron';
import { isNewsAsked } from '../sim/events';
import { answerWalk, newDoors, walkRequest, walkUsers } from '../sim/patron';
import { landRequest, patronOf, refuseLand } from '../sim/patronHouse';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { showHomes } from './look';

function question(key: string, title: string, lines: string[], buttons: string) {
  const says = `<section class="writer" data-key="patron-${key}"><h2>${title}</h2>${lines.map((s) => `<p>${s}</p>`).join('')}</section>`;
  return { title, says, buttons };
}

/** A family can wait while another question or a fire needs attention. */
export function isOtherAsking(town: Town) {
  const book = town.state.freePlay!;
  return (
    !!book.fire?.id ||
    book.council?.state === 'asked' ||
    book.order?.state === 'asked' ||
    book.favours?.now?.state === 'asked' ||
    isNewsAsked(town) ||
    book.queue.some(({ key }) => isPatronQuestion(key) || isEliteQuestion(key))
  );
}
export function patronPanel() {
  const { town } = game;
  const book = town.state.freePlay;
  if (!book?.patron || 'months' in book.patron) return;
  if (isOtherAsking(town)) return;
  const land = landRequest(town);
  if (land)
    return question(
      'land',
      words.land(land.family),
      [words.site, words.terms, words.gift],
      `<button class="main" data-do="take" data-tool="patron">${words.choose}</button>
       <button data-do="keep-land">${words.refuseLand}</button>`,
    );
  const proposal = walkRequest(town);
  if (!proposal) return;
  const { patron, b } = proposal;
  const n = newDoors(town, b).length;
  const short = Math.ceil(TOWN_SHARE - town.state.money);
  return question(
    'walk',
    words.walk(b.kind),
    [
      words.price(patron.family),
      n ? words.effect(n) : words.changed,
      short > 0 ? `${words.short(short)} ${words.wait}` : words.wait,
    ],
    `<button class="main" data-do="pay-walk" data-id="${b.id}"${!n || short > 0 ? ' disabled' : ''}>${words.pay}</button>
     <button data-do="pass-walk" data-id="${b.id}">${words.no}</button>
     <button data-do="show-building" data-id="${b.id}">${svg('pin')}${words.see(b.kind)}</button>
     <button data-do="walk-homes" data-id="${b.id}"${n ? '' : ' disabled'}>${words.homes}</button>`,
  );
}

export function patronLine(b: Bld) {
  const { town } = game;
  if (b.portico !== undefined)
    return `<p><b>${words.plaque(b.portico)}</b><br>${words.reach(BUILDINGS[b.kind].reach! + walkSteps(b), walkUsers(town, b))}</p>`;
  if (b.kind !== 'patron') return '';
  const patron = patronOf(town);
  if (!patron) return '';
  const wait = patron.again - town.month();
  const supplied = patron.suppliedUntil > town.month();
  return html(
    `<p><b>${words.land(patron.family)}</b></p>`,
    !b.site &&
      (wait > 0 || supplied) &&
      `<p>${wait > 0 ? words.next(wait) : walkRequest(town) ? words.asked : words.ready}</p>`,
  );
}

function answer(id: string | undefined, yes: boolean) {
  answerWalk(game.town, Number(id), yes);
  commands.refresh();
}
onAction({
  'keep-land': () => {
    if (refuseLand(game.town) && game.tool === 'patron') commands.setTool('hand');
    commands.refresh();
  },
  'pay-walk': ({ dataset }) => answer(dataset.id, true),
  'pass-walk': ({ dataset }) => answer(dataset.id, false),
  'walk-homes': ({ dataset }) => {
    const b = walkRequest(game.town)?.b;
    if (b && b.id === Number(dataset.id) && takesWalk(b.kind)) showHomes(newDoors(game.town, b), b.kind);
  },
});

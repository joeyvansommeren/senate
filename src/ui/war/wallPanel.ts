// The panel about a part of the wall: what it does, how far the masons are, and what a hole costs.
import { WORKPLACE } from '../../data/text';
import { WALL_NAMES, WALL_PANEL as words } from '../../data/text/war';
import { defOf, isLine } from '../../data/war/walls';
import { MONTH } from '../../data/year';
import type { Wall } from '../../sim/types';
import {
  isShut,
  lacksFor,
  mendPrice,
  mendWall,
  removeWall,
  sitesNow,
  wallJobs,
  wallsOf,
} from '../../sim/war/walls';
import { html, onAction } from '../dom';
import { commands, game } from '../game';
import { svg } from '../icons';
import { closeInfo } from '../info';
import { play } from '../sound';

/** Why the last try to mend failed. */
let refused = { id: 0, why: '' };

function stateOf(w: Wall): { icon: 'check' | 'wait' | 'pause' | 'repair'; text: string } {
  const { town } = game;
  if (w.ticksLeft) {
    if (isShut(town)) return { icon: 'pause', text: words.besieged };
    if (!sitesNow(town).includes(w)) return { icon: 'wait', text: words.next };
    const lacks = lacksFor(town, w);
    if (lacks.length) return { icon: 'wait', text: words.waits(lacks) };
    if (wallJobs(town, w) && !w.staffed) return { icon: 'wait', text: words.hands };
    return { icon: 'wait', text: w.broken ? words.mends : words.builds };
  }
  if (w.broken) return { icon: 'repair', text: words.broken };
  return { icon: 'check', text: isShut(town) && w.kind === 'gate' ? words.shut : words.ready[w.kind] };
}
export function wallHtml(w: Wall) {
  const { icon, text } = stateOf(w);
  const isBroken = !!w.broken && !w.ticksLeft;
  const { coins, goods } = mendPrice(w);
  return html(
    `<h1>${w.low ? words.lowGate : WALL_NAMES[w.kind]}</h1>`,
    `<p class="${isBroken ? 'warn' : 'state'}">${isBroken ? '' : svg(icon, 16)}${text}</p>`,
    '<dl>',
    w.ticksLeft > 0 &&
      `<div><dt>${words.left}</dt><dd>${words.weeks(Math.ceil((4 * w.ticksLeft) / MONTH))}</dd></div><div><dt>${WORKPLACE.hands}</dt><dd>${WORKPLACE.handsNow(w.staffed ? defOf(w).hands : 0, defOf(w).hands)}</dd></div>`,
    !isLine(w.kind) && !w.ticksLeft && `<div><dt>${words.crew}</dt><dd>${words.crewSays}</dd></div>`,
    '</dl>',
    refused.id === w.id && refused.why && `<p class="warn">${refused.why}</p>`,
    isBroken && `<p class="dim">${words.price(coins, goods)}</p>`,
    '<div class="buttons">',
    isBroken &&
      `<button class="main" data-do="mend-wall" data-id="${w.id}">${svg('repair')}${words.mend(coins)}</button>`,
    `<button data-do="remove-wall" data-id="${w.id}"${isShut(game.town) ? ' disabled' : ''}>${words.remove}</button></div>`,
  );
}
export const chosenWall = () => wallsOf(game.town).find(({ id }) => id === game.view.chosen.wall);

onAction({
  'mend-wall': ({ dataset }) => {
    const w = wallsOf(game.town).find(({ id }) => id === Number(dataset.id));
    if (!w) return;
    const why = mendWall(game.town, w);
    refused = { id: w.id, why };
    if (!why) play('place');
    commands.refresh();
  },
  'remove-wall': ({ dataset }) => {
    const w = wallsOf(game.town).find(({ id }) => id === Number(dataset.id));
    if (w && removeWall(game.town, w)) play('remove');
    closeInfo();
    commands.refresh();
  },
});

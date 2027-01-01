// The panel of a mint whose bronze is out: how much silver goes into the coins, what that brings and costs, the run that goes on, and
// the copper that is still out there.

import { MIXES, SILVER } from '../data/silver';
import { loadCount, PARTNER_NAMES } from '../data/text';
import { SILVER_WORDS as words } from '../data/text/money';
import {
  askMore,
  copperOut,
  costOfRun,
  hasGoodName,
  mayStrike,
  partOfRun,
  runOf,
  silverOf,
  silverSeller,
  silverToBuy,
  startRun,
  stopRun,
  takeBack,
} from '../sim/silver';
import type { Bld, SilverMix } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { dateIn } from './loan';

let mix: SilverMix = 'full';
/** Is there a mint here that can strike silver? */
export const strikesSilver = (b: Bld) => b.kind === 'mint' && !b.site && mayStrike(game.town);

function runHtml(): string {
  const { town } = game;
  const { mix: now, worked } = runOf(town)!;
  return html(
    `<p><b>${words.mix[now]}</b> · ${words.gives(SILVER.mixes[now].coins)}</p>`,
    worked
      ? `<p>${words.strikes}</p><div class="progress"><i style="transform:scaleX(${partOfRun(town).toFixed(3)})"></i></div>`
      : `<button data-do="stop-silver">${words.stop}</button>`,
  );
}
function choiceHtml(): string {
  const { town } = game;
  const seller = silverSeller(town);
  if (!seller) return '';
  const costs = Math.round(costOfRun(town));
  const short = Math.max(0, Math.ceil(costs - town.state.money));
  const choices = MIXES.map(
    (one) =>
      `<label><input type="radio" name="mix" data-change="mix" value="${one}"${one === mix ? ' checked' : ''}><span>${words.mix[one]}</span><b>${words.gives(SILVER.mixes[one].coins)}</b></label>`,
  );
  return html(
    `<fieldset class="mix"><legend>${words.how}</legend>${choices.join('')}</fieldset>`,
    `<p>${SILVER.mixes[mix].copper ? words.copper : words.full(SILVER.nameMonths / 12)}</p>`,
    `<p class="dim">${words.costs(loadCount(silverToBuy(town)), costs, PARTNER_NAMES[seller])}</p>`,
    short > 0 && `<p class="warn">${words.poor(short)}</p>`,
    `<button class="main" data-do="start-silver"${short > 0 ? ' disabled' : ''}>${words.start}</button>`,
  );
}
export function silverHtml(b: Bld): string {
  if (!strikesSilver(b)) return '';
  const { town } = game;
  const copper = copperOut(town);
  const asks = Math.round(askMore(town) * 100);
  const { good } = silverOf(town)!;
  return html(
    '<section class="silver">',
    runOf(town) ? runHtml() : choiceHtml(),
    copper > 0 &&
      html(
        `<p>${words.out(copper)}${asks ? ` ${words.asks(asks)}` : ''}</p>`,
        `<button data-do="take-back"${town.state.money < copper ? ' disabled' : ''}>${words.back(copper)}</button>`,
      ),
    hasGoodName(town) && good !== undefined && `<p>${words.name(dateIn(good - town.month()))}</p>`,
    town.rules.gold && !!town.state.freePlay?.gold && `<p class="dim">${words.gold}</p>`,
    '</section>',
  );
}

onAction({
  mix: (input) => {
    mix = (input as HTMLInputElement).value as SilverMix;
    commands.refresh();
  },
  'start-silver': () => {
    startRun(game.town, mix);
    commands.refresh();
  },
  'stop-silver': () => {
    stopRun(game.town);
    commands.refresh();
  },
  'take-back': () => {
    takeBack(game.town);
    commands.refresh();
  },
});

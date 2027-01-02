// Peace, raids or wars: three buttons and one line. At the founding, and later on the page Goals and council, where peace begins at once and the others wait for 1 January.

import { MODES } from '../../data/modes';
import { WAR_CHANGE, WAR_CHOICE, WAR_LINES, WAR_SETTINGS } from '../../data/text/war';
import type { WarSetting } from '../../sim/types';
import { mayChooseWar, settingOf, warOf } from '../../sim/war/book';
import { chooseWar } from '../../sim/war/setting';
import { html, onAction } from '../dom';
import { commands, game } from '../game';

const choices = Object.keys(WAR_SETTINGS) as WarSetting[];
const buttons = (does: string, now: WarSetting) =>
  html(
    `<div class="levels" role="group" aria-label="${WAR_CHOICE}">`,
    ...choices.map(
      (one) =>
        `<button data-do="${does}" data-setting="${one}" aria-pressed="${one === now}">${WAR_SETTINGS[one]}</button>`,
    ),
    '</div>',
  );

/** For the next town. Each town begins at peace, unless he says something else for this one. */
let chosen: WarSetting = 'peace';
export const warChosen = () => chosen;
export const forgetWarChoice = () => {
  chosen = 'peace';
};
export const warChoiceHtml = () =>
  MODES.freePlay.war
    ? `${buttons('war-setting', chosen)}<p class="dim war-line" aria-live="polite">${WAR_LINES[chosen]}</p>`
    : '';

let isOpen = false;
export const forgetWarChange = () => {
  isOpen = false;
};
/** One word beside the name of the level. */
export const warWord = () =>
  mayChooseWar(game.town)
    ? `<button class="link level" data-do="war-change" aria-expanded="${isOpen}">${WAR_SETTINGS[settingOf(game.town)]}</button>`
    : '';
export function warChangeHtml() {
  if (!isOpen || !mayChooseWar(game.town)) return '';
  const now = settingOf(game.town);
  const next = warOf(game.town)?.next;
  return html(
    `<div class="war-change" data-key="war-change">${buttons('war-next', next ?? now)}`,
    `<p class="dim" aria-live="polite">${WAR_CHANGE.now(next ?? now)}${next ? ` ${WAR_CHANGE.next(next)}` : ''}</p></div>`,
  );
}

onAction({
  'war-setting': ({ dataset }) => {
    chosen = dataset.setting as WarSetting;
    commands.refresh();
  },
  'war-change': () => {
    isOpen = !isOpen;
    commands.refresh();
  },
  'war-next': ({ dataset }) => {
    chooseWar(game.town, dataset.setting as WarSetting);
    commands.refresh();
  },
});

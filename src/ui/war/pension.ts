// The question about the homes of the fallen, on the card after a fight and on the page Defence until somebody answers it.
import { box as boxLog } from '../../blackbox/box';
import { WAR_WORDS } from '../../data/text/war';
import { PENSION } from '../../data/war/rules';
import { answerPensions, pensionAsks } from '../../sim/war/pension';
import { html, onAction } from '../dom';
import { commands, game } from '../game';

const words = WAR_WORDS.pension;
export function pensionHtml() {
  const homes = pensionAsks(game.town).length;
  if (!homes) return '';
  return html(
    `<section class="pension" data-key="pension"><p>${words.asks(homes)}</p><div class="buttons">`,
    `<button data-do="pension" data-is="yes">${words.yes(homes * PENSION.coins)}</button>`,
    `<button data-do="pension" data-is="no">${words.no}</button></div></section>`,
  );
}
onAction({
  pension: ({ dataset }) => {
    boxLog.change(() => answerPensions(game.town, dataset.is === 'yes'));
    commands.refresh();
  },
});

// A letter of a scenario: who writes, what he says, and the answers. The clock waits until it is answered.

import { box as boxLog } from '../blackbox/box';
import { LETTER } from '../data/text';
import { letterNow, whyNotAnswer } from '../sim/scenario';
import { noteChoice } from './choices';
import { asText, html, onAction } from './dom';
import { faceSvg } from './faces';
import { commands, game } from './game';
import { changes } from './letterWords';
import { closeScreen, isOpen, showScreen } from './screens';

/** Opens the letter that came, and closes the one that was answered. */
export function refreshLetter() {
  const letter = letterNow(game.town);
  if (!letter) {
    closeScreen('letter');
    return;
  }
  if (isOpen('letter')) return;
  if (letter.choices.length && game.speed > 1) commands.setSpeed(1);
  showScreen({
    id: 'letter',
    label: letter.from.name,
    html: letterHtml,
    // A letter without a question can be put away. A question wants an answer.
    escape: () => !letter.choices.length && answer(),
    stopsClock: true,
  });
}

function letterHtml() {
  const letter = letterNow(game.town);
  if (!letter) return '';
  const { from, says, choices } = letter;
  const buttons = choices.map((choice) => {
    const why = whyNotAnswer(game.town, choice);
    const small = why || changes(game.town, choice.does);
    return `<button data-do="answer" data-answer="${asText(choice.id)}"${why ? ' disabled' : ''}><span>${asText(choice.button)}</span>${small ? `<small>${small}</small>` : ''}</button>`;
  });
  return html(
    `<header>${faceSvg(from.face, from.name, 72)}<div><h1>${asText(from.name)}</h1><small>${asText(from.who)}</small></div></header>`,
    `<p data-key="${asText(letter.id)}">${asText(says)}</p>`,
    `<footer>${buttons.join('') || `<button class="main" data-do="answer">${LETTER.read}</button>`}</footer>`,
  );
}

function answer(id?: string) {
  if (!boxLog.change(() => game.town.answerLetter(id))) return;
  noteChoice(game.town);
  closeScreen('letter');
  commands.refresh();
}
onAction({ answer: (button) => answer(button.dataset.answer) });

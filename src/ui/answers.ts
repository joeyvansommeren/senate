// Yes and no to an offer from outside: on the notice, and as long as it is open also on the page "Goods and trade".
import type { EventId } from '../data/events';
import { answerNews } from '../sim/events';
import { onAction } from './dom';
import { commands, game } from './game';

export const answerButtons = (id: EventId, { yes, no }: { yes: string; no: string }) =>
  `<button class="main" data-do="answer-news" data-id="${id}" data-yes="1">${yes}</button><button data-do="answer-news" data-id="${id}">${no}</button>`;

onAction({
  'answer-news': ({ dataset: { id, yes } }) => {
    answerNews(game.town, id as EventId, !!yes);
    commands.refresh();
  },
});

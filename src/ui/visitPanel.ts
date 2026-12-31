// On the panels of the granary, the quay and the house that smells of smoke: what a visitor showed there, and what the town can
// do about it for a month.
import { exactLoads, HARBOUR_WORDS, SNAKE_WORDS, WOLF_WORDS } from '../data/text';
import { BARGE, OX_CART } from '../data/trade';
import { BOATMAN, WOLF } from '../data/visits';
import { today } from '../sim/calendar';
import { boatmanOf, isLampOffered, lampMonth, lightLamp } from '../sim/harbour';
import type { Bld } from '../sim/types';
import { closedUntil, closeHole, hangsSkin, isHoleOpen, snakeOf } from '../sim/visits';
import { areBucketsComing, areBucketsOffered, callNeighbours } from '../sim/wolf';
import { frontSide } from '../view/visit';
import { turnMap } from './bar';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { showPlace } from './look';
import { painted } from './paint';

let refused = '';
export const forgetVisitRefusal = () => {
  refused = '';
};

/** The month of the year of a month since the start, near to now. */
function calendarMonth(month: number) {
  const ahead = month - game.town.month();
  return ((((today(game.town).month - 1 + ahead) % 12) + 12) % 12) + 1;
}

export function visitHtml(b: Bld): string {
  const { town } = game;
  if (b.kind === 'quay') return harbourHtml(b);
  const snake = snakeOf(town);
  if (snake?.b !== b) return '';
  const { title, says, asks, button, closed } = SNAKE_WORDS;
  if (isHoleOpen(town))
    return html(
      `<h2>${painted('snakeSkin')}${title}</h2><p>${says}</p><p>${asks}</p>`,
      `<button data-do="close-hole">${svg('repair')}${button}</button>`,
      refused && `<p class="warn">${refused}</p>`,
    );
  const end = closedUntil(town);
  return end !== undefined && town.month() < end
    ? `<h2>${painted('snakeSkin')}${title}</h2><p>${closed(calendarMonth(end))}</p>`
    : '';
}
const warn = () => refused && `<p class="warn">${refused}</p>`;
function harbourHtml(b: Bld): string {
  const { town } = game;
  if (boatmanOf(town)?.b !== b) return '';
  const { title, says, asks, carries, button, lit } = HARBOUR_WORDS;
  if (isLampOffered(town))
    return html(
      `<h2>${title}</h2><p>${says}</p>`,
      `<p>${asks(BOATMAN.coins)}</p><p>${carries(exactLoads(BARGE), exactLoads(OX_CART))}</p>`,
      `<button data-do="light-lamp">${button}</button>`,
      warn(),
    );
  return town.month() <= (lampMonth(town) ?? -1) ? `<p>${lit}</p>` : '';
}
/** Below what the panel says about the smoke. */
export function bucketsHtml(b: Bld): string {
  const { town } = game;
  if (areBucketsComing(town, b)) return `<p>${WOLF_WORDS.coming}</p>`;
  if (!areBucketsOffered(town, b)) return '';
  return html(
    `<p>${WOLF_WORDS.asks(WOLF.coins)}</p>`,
    `<button data-do="call-neighbours">${WOLF_WORDS.button}</button>`,
    warn(),
  );
}
/** For the row of the grain: what the clay has kept here. */
export function keptByClay(b: Bld): string {
  const snake = snakeOf(game.town);
  const saved = snake?.b === b ? (snake.event.saved ?? 0) : 0;
  return saved && hangsSkin(game.town) ? SNAKE_WORDS.kept(exactLoads(saved)) : '';
}

/** The small line on the wall leads to the visitor. If the front of the granary looks away from us, the map turns until we can
 * see the snake. The others are seen from all sides. */
function showVisit(place: number) {
  const { town, view } = game;
  const snake = snakeOf(town)?.b;
  const isHers = snake && place === snake.y * town.map.size + snake.x;
  const side = isHers && frontSide(view, snake);
  // Sides 1 and 2 are behind the roof. One quarter brings each of them to the front.
  if (side === 1 || side === 2) turnMap(side === 1 ? -1 : 1);
  showPlace(place);
}

onAction({
  'close-hole': () => {
    refused = closeHole(game.town);
    commands.refresh();
  },
  'light-lamp': () => {
    refused = lightLamp(game.town);
    commands.refresh();
  },
  'call-neighbours': () => {
    refused = callNeighbours(game.town);
    commands.refresh();
  },
  'show-visit': (button) => showVisit(Number(button.dataset.place)),
});

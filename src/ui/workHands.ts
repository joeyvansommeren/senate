// In the panel of a great work: which good is late and from where it comes, and twice the hands for half the time.
import {
  BUILDING_NAMES,
  dateName,
  GOOD_NAMES,
  loadCount,
  loadsOf,
  MANY_HANDS,
  MONTH_NAMES,
} from '../data/text';
import { MONTH } from '../data/year';
import { today } from '../sim/calendar';
import { type Late, lateGoods, secondCrewAt } from '../sim/manyHands';
import type { Bld } from '../sim/types';
import { lackingGoods } from '../sim/works';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';

/** "May", or "May 24 BCE" if that was more than a year ago. */
function whenName(month: number) {
  const now = today(game.town);
  const at = now.month - 1 - (game.town.month() - month);
  const name = MONTH_NAMES[((at % 12) + 12) % 12];
  return game.town.month() - month < 12 ? name : dateName(name, now.year + Math.floor(at / 12));
}
function lateSays({ coming, goesTo, isNowhere, came }: Late) {
  const { onWay, goes, nowhere, last } = MANY_HANDS;
  return [
    coming > 0 && onWay(loadsOf(Number(loadCount(coming)))),
    goesTo && goes(BUILDING_NAMES[goesTo].toLowerCase()),
    isNowhere && nowhere,
    came !== undefined && last(whenName(came)),
  ]
    .filter(Boolean)
    .join(' ');
}
/** Of the running stage, with the hands that are there now. */
export const monthsLeft = ({ work }: Bld) => Math.ceil(work!.ticksLeft / (work!.second ? 2 : 1) / MONTH);

/** One line for each good of which there is something to say. The rows say how much is there. An episode has its guide. */
export const lateHtml = (b: Bld) =>
  !game.town.state.freePlay
    ? ''
    : lateGoods(game.town, b)
        .map((late) => ({ name: GOOD_NAMES[late.good], says: lateSays(late) }))
        .filter(({ says }) => says)
        .map(({ name, says }) => `<p class="late"><b>${name}.</b> ${says}</p>`)
        .join('');

/** Only where so many hands have nothing to do, or where the player asked for them already. */
export function handsHtml(b: Bld) {
  const crew = secondCrewAt(game.town, b);
  if (!crew) return '';
  const { double, second } = b.work!;
  const { ask, gives, now, soon, away, stop } = MANY_HANDS;
  const waits = lackingGoods(b).length > 0;
  if (double)
    return html(
      `<p>${second ? now(crew.hands) : waits ? soon(2 * crew.hands) : away}</p>`,
      `<button data-do="double-hands" data-id="${b.id}">${stop}</button>`,
    );
  if (crew.short) return '';
  return `<p>${gives(crew.hands)}</p><button data-do="double-hands" data-id="${b.id}" data-on="1">${svg('hand')}${ask}</button>`;
}

onAction({
  'double-hands': ({ dataset: { id, on } }) => {
    game.town.doubleHands(Number(id), !!on);
    commands.refresh();
  },
});

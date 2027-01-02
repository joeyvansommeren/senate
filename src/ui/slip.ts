// The panel of the shipyard: what grows on the stocks, the hulls that one can order, and all ships of the town.

import { HULL_KINDS, HULLS, type HullKind, WAR_HULLS } from '../data/hulls';
import { BUILDING_NAMES, GOOD_ICONS, GOOD_NAMES, loadCount, loadsOf } from '../data/text';
import { SHIP_GIVES, SHIP_NAMES, STEP_NAMES, SHIP_WORDS as words } from '../data/text/ships';
import { MONTH } from '../data/year';
import { isOnStocks, isSound, leaks, shipsOf, soundUntil } from '../sim/ships';
import { hullProblem, orderHull, stepsOf } from '../sim/slip';
import type { Bld, Good, Ship, Stock } from '../sim/types';
import { isAway, isSafeAtSea, setOctober } from '../sim/voyages';
import { hasSeaWar } from '../sim/war/fleet';
import { isSeenAtHome } from '../view/moorings';
import { dateOfMonth } from './dates';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { mark, svg } from './icons';
import { pauseButton, progress, stateLine } from './workplace';

/** All goods of a hull together. */
const billOf = (kind: HullKind): Stock =>
  HULLS[kind].steps.reduce<Stock>((sum, { goods }) => {
    for (const [good, units] of Object.entries(goods) as [Good, number][])
      sum[good] = (sum[good] ?? 0) + units;
    return sum;
  }, {});
const billSays = (kind: HullKind) =>
  [
    `${HULLS[kind].coins} coins`,
    ...(Object.entries(billOf(kind)) as [Good, number][]).map(
      ([good, units]) => `${loadCount(units)} ${GOOD_NAMES[good].toLowerCase()}`,
    ),
  ].join(', ');

export function slipHtml(b: Bld): string {
  return html(
    `<h1>${BUILDING_NAMES.slip}</h1>`,
    stateLine(b),
    b.hull && stocksHtml(b),
    !b.site && !b.hull && orderHtml(b),
    shipsHtml(),
    !b.site && pauseButton(b),
  );
}

/** The step of now, and what the carts have brought for it. */
function stocksHtml(b: Bld) {
  const { hull } = b;
  const work = b.work!;
  const steps = stepsOf(b);
  const step = steps[work.done];
  if (!hull || !step) return '';
  const rows = (Object.entries(step.goods) as [Good, number][]).map(([good, units]) => {
    const got = work.got[good] ?? 0;
    return html(
      `<div><dt>${svg(GOOD_ICONS[good])}${GOOD_NAMES[good]}</dt>`,
      `<dd>${loadCount(got)} of ${loadsOf(Number(loadCount(units)))}</dd>${mark(got >= units ? 'done' : 'open')}</div>`,
    );
  });
  const name = SHIP_NAMES[hull.kind];
  return html(
    `<section><h2>${name}</h2>`,
    `<p>${hull.mends === undefined ? words.step(work.done + 1, steps.length, STEP_NAMES[step.id]) : words.mending(name)}</p>`,
    work.running && progress(1 - work.ticksLeft / (step.months * MONTH)),
    rows.length > 0 && work.running && `<dl>${rows.join('')}</dl>`,
    '</section>',
  );
}

function orderHtml(b: Bld) {
  // A town at peace, or far from wide water, never hears of ships of war.
  const kinds: HullKind[] = [...HULL_KINDS, ...(hasSeaWar(game.town) ? WAR_HULLS : [])];
  const buttons = kinds.map((kind) => {
    const problem = hullProblem(game.town, b, kind);
    return html(
      `<button class="choice" data-do="order-hull" data-id="${b.id}" data-hull="${kind}"${problem ? ' disabled' : ''}>`,
      `<span>${SHIP_NAMES[kind]}</span><small>${problem || `${SHIP_GIVES[kind]}. ${billSays(kind)}`}</small></button>`,
    );
  });
  return `<section><h2>${words.build}</h2>${buttons.join('')}</section>`;
}

const monthName = (since: number) => dateOfMonth(game.town, since);
function stateOfShip(ship: Ship) {
  const { town } = game;
  if (isAway(town, ship)) return words.away;
  if (isOnStocks(town, ship)) return words.onStocks;
  if (ship.torn) return words.torn;
  if (!isSound(town, ship)) return words.rests;
  if (leaks(town, ship)) return words.leaks;
  const sound = words.sound(monthName(soundUntil(ship)));
  const isHidden = HULLS[ship.kind].loads > 0 && game.view && !isSeenAtHome(game.view, town, ship);
  return isHidden ? `${words.outOfSight}. ${sound}` : sound;
}
/** Every ship of the town, and the one thing that the player says about her. */
export function shipsHtml(): string {
  const { town } = game;
  // Those of war stand in the panel of their shed.
  const ships = shipsOf(town).filter(({ kind }) => HULLS[kind].side === 'trade');
  if (!ships.length) return '';
  const rows = ships.map((ship) => {
    const isWell = isSound(town, ship) && !leaks(town, ship);
    return html(
      `<li class="${isWell ? 'done' : 'lost'}">${mark(isWell ? 'done' : 'lost')}<span>${SHIP_NAMES[ship.kind]}<small>${stateOfShip(ship)}</small></span>`,
      HULLS[ship.kind].loads > 0 &&
        `<label title="${isSafeAtSea(town) ? words.safe : words.storm}"><input type="checkbox" data-change="ship-october" data-id="${ship.id}"${ship.october ? ' checked' : ''}>${words.october}</label>`,
      '</li>',
    );
  });
  return `<section class="ships"><h2>${words.title}</h2><ul class="marks">${rows.join('')}</ul></section>`;
}

onAction({
  'order-hull': ({ dataset }) => {
    orderHull(game.town, Number(dataset.id), dataset.hull as HullKind);
    commands.refresh();
  },
  'ship-october': (input) => {
    const { dataset, checked } = input as HTMLInputElement;
    setOctober(game.town, Number(dataset.id), checked);
    commands.refresh();
  },
});

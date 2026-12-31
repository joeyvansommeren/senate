// The panel about a bridge, planks or a ferry: how it is, who goes over it, and what the town would do without it.
import { buildingTicks, crossingStops } from '../data/crossings';
import { CROSSING_NAMES, CROSSING_PANEL, WORKPLACE } from '../data/text';
import { MONTH } from '../data/year';
import { crossingLine, widthOf } from '../sim/crossingLine';
import { crossingJobs, isWorn, masonryAt, repairOf } from '../sim/crossingSites';
import {
  closeCrossing,
  crossingDetour,
  crossingSentence,
  crossingTraffic,
  mendCrossing,
  removeCrossing,
  waitForPiers,
} from '../sim/crossings';
import { callMasons, masonsOffer } from '../sim/masons';
import { hasRock } from '../sim/quarryPlan';
import type { Town } from '../sim/town';
import type { Crossing } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { closeInfo, showInfo } from './info';
import { closeNotice } from './notices';
import { play } from './sound';
import { progress } from './workplace';

/** Why the last try to mend failed, until another thing is chosen. */
let refused = '';
export const forgetMending = () => {
  refused = '';
};

/** To look for the way round takes a moment, so the answer stays until the streets change. */
let known = { town: undefined as Town | undefined, revision: 0, id: 0, steps: 0 };
function detourOf(t: Town, c: Crossing) {
  if (known.town !== t || known.revision !== t.revision || known.id !== c.id)
    known = { town: t, revision: t.revision, id: c.id, steps: crossingDetour(t, c) };
  return known.steps;
}

type Look = 'closed' | 'broken' | 'worn' | 'waits' | 'site' | 'open';
function lookOf(t: Town, c: Crossing): Look {
  if (c.closed) return 'closed';
  if (crossingJobs(c, t) && !c.staffed) return 'waits';
  if (c.ticksLeft || c.masons) return 'site';
  if (c.damagedBay !== undefined) return 'broken';
  const { cartsWaiting, peopleWaiting } = crossingTraffic(t, c);
  if (cartsWaiting || peopleWaiting) return 'waits';
  return isWorn(t, c) ? 'worn' : 'open';
}
const ICONS = { closed: 'pause', worn: 'repair', waits: 'wait', site: 'wait', open: 'check' } as const;

export function crossingHtml(c: Crossing) {
  const { town } = game;
  const look = lookOf(town, c);
  const says = crossingSentence(town, c);
  const row = (name: string, value: string) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
  const { carts, people } = crossingTraffic(town, c);
  const jobs = crossingJobs(c, town);
  const steps = look === 'closed' ? -1 : detourOf(town, c);
  const isNew = c.ticksLeft > 0 && c.damagedBay === undefined;
  const stops = crossingStops(c.kind, widthOf(town, c));
  // Also while carts wait on it.
  const mends = look === 'broken' || (isWorn(town, c) && look !== 'closed');
  return html(
    `<h1>${CROSSING_NAMES[c.kind]}</h1>`,
    look === 'broken' ? `<p class="warn">${says}</p>` : `<p class="state">${svg(ICONS[look], 16)}${says}</p>`,
    c.ticksLeft > 0 && progress(1 - c.ticksLeft / workOf(town, c)),
    c.masons && progress(1 - c.masons / buildingTicks('stone', widthOf(town, c))),
    '<dl>',
    jobs > 0 && row(WORKPLACE.hands, WORKPLACE.handsNow(c.staffed ? jobs : 0, jobs)),
    c.masons && row(CROSSING_PANEL.ready, CROSSING_PANEL.months(monthsToStone(town, c))),
    // When all is well the sentence says it already.
    !isNew && look !== 'open' && row(CROSSING_PANEL.month, CROSSING_PANEL.traffic(carts, people)),
    look !== 'closed' &&
      row(CROSSING_PANEL.without, steps < 0 ? CROSSING_PANEL.noWay : CROSSING_PANEL.steps(steps)),
    row(CROSSING_PANEL.boats, stops === 'boats' ? CROSSING_PANEL.stop : CROSSING_PANEL.pass),
    mends && row(CROSSING_PANEL.takes, takes(town, c)),
    '</dl>',
    refused && `<p class="warn">${refused}</p>`,
    '<div class="buttons">',
    mends &&
      `<button class="main" data-do="mend-crossing" data-id="${c.id}">${svg('repair')}${CROSSING_PANEL.mend(repairOf(town, c).coins)}</button>`,
    `<button data-do="close-crossing">${c.closed ? CROSSING_PANEL.open : CROSSING_PANEL.close}</button>`,
    `<button data-do="remove-crossing">${CROSSING_PANEL.remove}</button></div>`,
    look !== 'closed' && belowHtml(town, c),
  );
}
/** Stone can grow under a timber deck. The offer stands apart, because nothing is wrong with the bridge. */
function belowHtml(t: Town, c: Crossing) {
  const offer = hasRock(t) && !c.masons ? masonsOffer(t, c) : undefined;
  if (!offer) return '';
  const { coins, stone, ticks, waitTicks, why } = offer;
  return html(
    `<section><h2>${CROSSING_PANEL.below}</h2>`,
    `<p>${CROSSING_PANEL.masons(stone, Math.ceil((ticks + waitTicks) / MONTH))}</p>`,
    why && `<p class="warn">${why}</p>`,
    `<button data-do="call-masons" data-id="${c.id}"${why ? ' disabled' : ''}>${svg('stone')}${CROSSING_PANEL.callMasons(coins)}</button></section>`,
  );
}
/** With the wait for low water. */
function monthsToStone(t: Town, c: Crossing) {
  const work = masonryAt(t, c);
  const piers = work?.part === 'pier' ? work.total - work.number + 1 : 0;
  return Math.ceil(((c.masons ?? 0) + waitForPiers(t, piers)) / MONTH);
}
function takes(t: Town, c: Crossing) {
  const { wood, ticks } = repairOf(t, c);
  return c.damagedBay === undefined
    ? CROSSING_PANEL.goesOn(wood)
    : CROSSING_PANEL.work(wood, Math.ceil((30 * ticks) / MONTH));
}
/** All ticks of the work that goes on. */
function workOf(t: Town, c: Crossing) {
  if (c.damagedBay !== undefined) return repairOf(t, c).ticks;
  return buildingTicks(c.kind, crossingLine(t.map, c.from, c.to, c.kind)!.water.length);
}
/** For the note beside the pointer. */
export const crossingNote = (c: Crossing) => `${CROSSING_NAMES[c.kind]}. ${crossingSentence(game.town, c)}`;

const chosen = () => game.town.state.freePlay?.crossings?.find(({ id }) => id === game.view.chosen.crossing);
onAction({
  'call-masons': (button) => {
    const { town } = game;
    const c = town.state.freePlay?.crossings?.find(({ id }) => id === Number(button.dataset.id));
    if (!c) return;
    refused = callMasons(town, c);
    if (!refused) play('place');
    commands.refresh();
  },
  /** From the panel, or from the notice about an old deck. Then the panel opens only if something is missing. */
  'mend-crossing': (button) => {
    const { town, view } = game;
    const id = Number(button.dataset.id);
    const c = town.state.freePlay?.crossings?.find((one) => one.id === id);
    if (!c) return;
    const why = mendCrossing(town, c);
    if (!why) play('place');
    if (button.closest('#notice')) {
      closeNotice();
      if (why) {
        view.chosen = { crossing: id };
        showInfo();
      }
    }
    refused = why;
    commands.refresh();
  },
  'close-crossing': () => {
    const c = chosen();
    if (c) closeCrossing(game.town, c, !c.closed);
    commands.refresh();
  },
  'remove-crossing': () => {
    const c = chosen();
    if (c && removeCrossing(game.town, c)) play('remove');
    closeInfo();
  },
});

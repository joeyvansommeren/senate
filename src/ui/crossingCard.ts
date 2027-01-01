// Bridges and ferries have no tool. The player pulls a street over the water, and this card says what can stand there.
// While the button is down the card follows the pointer. On the other bank he lets go, and it waits for his click.
import { CROSSINGS, type CrossingKind } from '../data/crossings';
import { CROSSING_CARD, CROSSING_LESSON, CROSSING_NAMES, CROSSING_TIPS } from '../data/text';
import { MONTH } from '../data/year';
import { lossByCrossing } from '../sim/beautyLosses';
import { hasFarBank, narrowNear, waterOn } from '../sim/crossingDrag';
import { stride } from '../sim/crossingLine';
import { buildCrossing, type CrossingOffer, crossingOffers, newStreet } from '../sim/crossings';
import { xyOf } from '../sim/ground';
import { hasRock } from '../sim/quarryPlan';
import { LEVEL, type Point, project } from '../view/camera';
import { elbow } from './aim';
import { $, html, onAction, paint } from './dom';
import { cropsUnder } from './fieldTool';
import { type CrossingDraft, type Drag, dropDrag, game, hideCard, redrawMarks, storage } from './game';
import { focusChoice, pinCard, placeCard } from './mapCard';
import { sayNow } from './notices';
import { handsFree } from './numbers';
import { painted } from './paint';
import { play } from './sound';

const KNOWS_WATER = 'knows-water';
let hasHeard = false;
/** The first time that a street touches water, the sign writer says how it goes on. */
function teachWater() {
  if (hasHeard || storage.get(KNOWS_WATER)) return;
  hasHeard = true;
  storage.set(KNOWS_WATER, 'yes');
  sayNow(CROSSING_LESSON);
}

// ---------- while the button is down ----------
/** The street goes over water. Gives a note for the pointer, "" when the card says it all, and false if this is a normal
 * street. "tiles" is the line that the pointer drew. */
export function drawOverWater(drag: Drag, tile: number, tiles: number[]): string | false {
  const { town, view } = game;
  if (!town.rules.crossings) return false;
  // A line that turns in the water may be right when it turns on land.
  const other = elbow(drag.from, tile, !drag.alongX);
  const line = [tiles, other].find((one) => waterOn(town, one)?.over) ?? tiles;
  const water = waterOn(town, line);
  if (!water) {
    dropCard();
    return false;
  }
  teachWater();
  if (!water.over) {
    dropCard();
    if (!hasFarBank(town, water.from, water.step)) {
      const better = narrowNear(town, water.from, water.step);
      view.hints.better = better;
      return better ? CROSSING_TIPS.better : CROSSING_TIPS.never;
    }
    // He is on his way, and the water is no mistake.
    view.hints.streets = line;
    return CROSSING_TIPS.goOn;
  }
  const { from, to, street } = water.over;
  const offers = offersNow(from, to, street);
  const before = game.crossing?.kind;
  game.crossing = { from, to, street, offers, kind: chooseFrom(offers, before), isPinned: false };
  view.hints.streets = street;
  showChoice();
  return chosenOf(game.crossing).why;
}
/** On land without rock nobody speaks of a bridge of stone. */
function offersNow(from: number, to: number, street: number[]) {
  const { town } = game;
  const all = crossingOffers(town, from, to, street);
  if (!hasRock(town)) return all.filter(({ kind }) => kind !== 'stone');
  // The bridges stand together, so that timber and stone are easy to compare.
  const place = ({ kind }: CrossingOffer) => (kind === 'ferry' && all[0].kind !== 'ferry' ? 1 : 0);
  return all.sort((a, b) => place(a) - place(b));
}
/** What the player chose stays, as long as it is possible. */
function chooseFrom(offers: CrossingOffer[], before?: CrossingKind): CrossingKind {
  const good = offers.filter(({ why }) => !why);
  return (good.find(({ kind }) => kind === before) ?? good[0] ?? offers[0]).kind;
}
const chosenOf = ({ offers, kind }: CrossingDraft) => offers.find((offer) => offer.kind === kind)!;

/** The ghost on the map, what it would cut off, and the card. */
function showChoice() {
  const { crossing, view } = game;
  if (!crossing) return;
  const { from, to, street, offers } = crossing;
  const offer = chosenOf(crossing);
  const { hints } = view;
  hints.crossing = offer.line ? { kind: offer.kind, from, to, bad: !!offer.why } : undefined;
  // Nothing can stand here: then the line itself is red.
  hints.streets = offer.line ? street : [...street, from, ...waterBetween(from, to), to];
  hints.refused = offer.line ? undefined : hints.streets;
  hints.better = offers.some(({ line }) => line) ? undefined : narrowNear(game.town, from, stepTo(from, to));
  const { buildingAt } = game.town;
  const doors = offer.closes.map((tile) => buildingAt[tile]).filter(Boolean);
  hints.loses = [...new Set([...offer.quays, ...offer.landings, ...doors, ...gardensLose().homes])];
  hints.closes = offer.closes.filter((tile) => !buildingAt[tile]);
  hints.alone = cropsBelow().lost;
  redrawMarks();
  paintCard();
}
/** Crops, vines and olive trees below its ends and the street that comes with it. */
function cropsBelow() {
  const { crossing, town } = game;
  const line = crossing && chosenOf(crossing).line;
  if (!line) return { lost: [], crops: '' };
  return cropsUnder([...newStreet(town, line, crossing.street), ...line.ends.map(({ tile }) => tile)]);
}
const stepTo = (from: number, to: number) => stride(game.town.map, from, to);
function waterBetween(from: number, to: number) {
  const step = stepTo(from, to);
  return Array.from({ length: Math.max(0, (to - from) / step - 1) }, (_, i) => from + (i + 1) * step);
}
// ---------- what the gardens lose ----------
/** The answer asks a copy of the town, so it stays until something changes. It comes only when the card waits. */
let asked = { key: '', gardeners: 0, homes: [] as number[] };
function gardensLose() {
  const { crossing, town } = game;
  if (!crossing?.isPinned || !chosenOf(crossing).hands || chosenOf(crossing).why)
    return { gardeners: 0, homes: [] };
  const { from, to, kind, street } = crossing;
  const key = [town.revision, from, to, kind].join();
  if (asked.key !== key) asked = { key, ...lossByCrossing(town, from, to, kind, street) };
  return asked;
}

export function dropCard() {
  game.crossing = null;
  hideCard();
}

// ---------- the card ----------
function timeOf({ ticks, months: work, waitTicks = 0 }: CrossingOffer) {
  if (!ticks) return CROSSING_CARD.now;
  const months = Math.ceil(work + waitTicks / MONTH);
  return months >= 1 ? CROSSING_CARD.months(months) : CROSSING_CARD.days(Math.ceil((30 * ticks) / MONTH));
}
function rowHtml(offer: CrossingOffer, isChosen: boolean) {
  const { kind, total, wood, stone, hands, why, width, lasts } = offer;
  const passes =
    (kind === 'timberLow' || kind === 'stone') && width <= CROSSINGS.planks.max
      ? CROSSING_CARD.brook
      : CROSSING_CARD.passes[kind];
  const wants = [
    stone && CROSSING_CARD.stone(stone),
    wood ? CROSSING_CARD.wood(wood) : hands && CROSSING_CARD.workers(hands),
    timeOf(offer),
  ];
  const years = lasts ? CROSSING_CARD.lasts(lasts) : kind === 'stone' && CROSSING_CARD.always;
  return html(
    `<button class="flat" data-do="crossing" data-key="${kind}" data-kind="${kind}" aria-pressed="${isChosen}"${why ? ' disabled' : ''}>`,
    `<b>${CROSSING_NAMES[kind]}</b><b>${CROSSING_CARD.coins(total)}</b>`,
    !why && `<small>${passes}</small><small>${wants.filter(Boolean).join(', ')}</small>`,
    years && `<small class="all">${years}</small>`,
    why && `<small class="warn">${why}</small>`,
    '</button>',
  );
}
function paintCard() {
  const { crossing, town } = game;
  const box = $('crossing');
  if (!crossing) return hideCard();
  box.hidden = false;
  const { offers, isPinned } = crossing;
  const offer = chosenOf(crossing);
  // The line itself is wrong, so there is nothing to choose.
  const nothing = offers.every(({ line, why }) => !line && why === offers[0].why) && offers[0].why;
  const free = handsFree(town);
  const gardens = gardensLose();
  const warnings = offer.why
    ? []
    : [
        ...[cropsBelow().crops].filter(Boolean),
        ...offer.warnings,
        ...(offer.hands > free ? [CROSSING_CARD.hands(offer.hands, free)] : []),
        ...(gardens.gardeners ? [CROSSING_CARD.gardeners(gardens.homes.length)] : []),
      ];
  box.classList.toggle('pinned', isPinned);
  box.setAttribute('aria-label', CROSSING_CARD.label);
  const isMany = offers.filter(({ why }) => !why).length > 1;
  paint(
    box,
    html(
      `<h2>${painted('bridge')}${CROSSING_CARD.title(offer.width)}${!nothing && isMany ? `<kbd>${CROSSING_CARD.next}</kbd>` : ''}</h2>`,
      nothing
        ? `<p>${nothing}</p>`
        : `<div class="offers">${offers.map((one) => rowHtml(one, one === offer)).join('')}</div>`,
      ...warnings.map((words) => `<p class="warn">${words}</p>`),
      !nothing &&
        `<button class="main" data-do="build-crossing"${offer.why ? ' disabled' : ''}>${CROSSING_CARD.build(offer.total)}</button>`,
      isPinned &&
        !nothing &&
        `<p class="heard" role="status">${CROSSING_CARD.chosen(CROSSING_NAMES[offer.kind], offer.total)}</p>`,
    ),
  );
}

/** The middle of the way over the water, in pixels of the screen. */
function deckPoints(): Point[] {
  const { town, view, crossing } = game;
  if (!crossing) return [];
  const { from, to } = crossing;
  const { world } = view;
  const { line, kind } = chosenOf(crossing);
  const [a, b] = [from, to].map((tile): Point => {
    const [x, y] = xyOf(town, tile);
    const up = line && kind !== 'ferry' ? line.deck : town.map.height[tile];
    const [px, py] = project(view, town, x + 0.5, y + 0.5, up * LEVEL);
    return [world.x + px * world.scale.x, world.y + py * world.scale.y];
  });
  return Array.from({ length: 13 }, (_, i) => [
    a[0] + ((b[0] - a[0]) * i) / 12,
    a[1] + ((b[1] - a[1]) * i) / 12,
  ]);
}

/** In each picture. */
export function placeCrossingCard() {
  if (game.crossing) placeCard(deckPoints(), game.crossing.isPinned);
}

/** The time goes on while the card waits: coins come, and a store fills. */
let looked = '';
export function refreshCrossingCard() {
  const { crossing, town } = game;
  if (!crossing?.isPinned) return;
  if (!$('ledger').hidden || document.querySelector('dialog[open]')) {
    dropDrag();
    return;
  }
  const now = [town.revision, Math.floor(town.state.money), Math.floor(town.state.tick / 40)].join();
  if (now === looked) return;
  looked = now;
  crossing.offers = offersNow(crossing.from, crossing.to, crossing.street);
  if (crossing.offers.length) showChoice();
  else dropDrag();
}

// ---------- the choice ----------
/** The button goes up. True if a card waits now, and the street with it. */
export function pinCrossing(x: number, y: number): boolean {
  const { crossing } = game;
  if (!crossing) return false;
  if (crossing.offers.every(({ line }) => !line)) {
    dropDrag();
    return true;
  }
  crossing.isPinned = true;
  pinCard(x, y);
  showChoice();
  focusChoice();
  return true;
}
/** Pixels from the middle of the deck in which a click means the bridge. */
const ON_DECK = 30;
/** A click on the map while the card waits: on the ghost it builds, beside it the card goes away and the click does what it
 * always does. */
export function clickCrossing(x: number, y: number): boolean {
  if (!game.crossing?.isPinned) return false;
  const near = Math.min(...deckPoints().map(([px, py]) => Math.hypot(px - x, py - y)));
  if (near <= ON_DECK * Math.max(1, game.view.world.scale.x)) {
    build();
    return true;
  }
  dropDrag();
  return false;
}
function choose(kind: CrossingKind) {
  const { crossing } = game;
  if (!crossing) return;
  crossing.kind = kind;
  showChoice();
}
function build() {
  const { crossing, town } = game;
  if (!crossing) return;
  const { from, to, kind, street } = crossing;
  if (!buildCrossing(town, from, to, kind, street)) {
    looked = '';
    refreshCrossingCard();
    return;
  }
  game.lastBuilt = 'street';
  play('place');
  dropDrag();
}

/** Tab takes the next one, Enter builds, Escape lets go. True if the key was for the card. */
export function crossingKey(e: KeyboardEvent): boolean {
  const { crossing } = game;
  if (!crossing) return false;
  if (e.key === 'Tab') {
    const good = crossing.offers.filter(({ why }) => !why);
    const now = good.findIndex(({ kind }) => kind === crossing.kind);
    if (good.length) choose(good[(now + (e.shiftKey ? -1 : 1) + good.length) % good.length].kind);
    if (crossing.isPinned) focusChoice();
  } else if (e.key === 'Enter' && crossing.isPinned) build();
  else if (e.key === 'Escape') dropDrag();
  else return false;
  e.preventDefault();
  return true;
}

onAction({
  crossing: (button) => choose(button.dataset.kind as CrossingKind),
  'build-crossing': build,
});

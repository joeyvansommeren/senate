// The tower of an aqueduct in the hand. Each spring of the map has a row on the card: what it gives, how long the line is,
// what all stages cost, and which land the water reaches. The line of the chosen spring lies on the map before the click.
import { BUILDING_NAMES, loadCount, loadsOf, SPRING_CARD } from '../data/text';
import { type SpringOffer, springOffers, springsOf } from '../sim/aqueduct';
import { hasBrickBills } from '../sim/bricks';
import type { PlaceProblem } from '../sim/ground';
import { xyOf } from '../sim/ground';
import type { Point } from '../view/camera';
import { LEVEL, project } from '../view/camera';
import { $, html, onAction, paint } from './dom';
import { cropsUnder } from './fieldTool';
import { dropDrag, game, hideCard, LOOK_AGAIN, redrawMarks } from './game';
import { showInfo } from './info';
import { focusChoice, pinCard, placeCard } from './mapCard';
import { riverNote } from './river';
import { play } from './sound';
import { setTool } from './tools';

/** With this tool in the hand all springs have their names on the map. */
export function markSprings() {
  const { town, view, aqueduct } = game;
  const chosen = aqueduct?.offers.find(({ spring }) => spring === aqueduct.spring);
  view.hints.springs = springsOf(town.map).map(({ tile }) => ({
    tile,
    name: Object.values(town.map.sights ?? {}).find((sight) => sight.tile === tile)?.name ?? '',
    isChosen: !!chosen?.line && chosen.spring === tile,
  }));
}

/** The tower is over this place. False if something else than the water is wrong here: then the note says it. */
export function holdTower(x: number, y: number, problem?: PlaceProblem): boolean {
  if (problem && problem !== 'noChannel') {
    dropCard();
    return false;
  }
  const { town } = game;
  const before = game.aqueduct?.spring;
  const offers = springOffers(town, x, y);
  game.aqueduct = { x, y, offers, spring: chooseFrom(offers, before), isPinned: false };
  showChoice();
  return true;
}
/** What the player chose stays, as long as its water comes here. */
function chooseFrom(offers: SpringOffer[], before?: number) {
  const good = offers.filter(({ line }) => line);
  return (good.find(({ spring }) => spring === before) ?? good[0] ?? offers[0]).spring;
}
const chosenOffer = () => game.aqueduct?.offers.find(({ spring }) => spring === game.aqueduct!.spring);
function dropCard() {
  game.aqueduct = null;
  hideCard();
}

/** The ghost, its line, the land that it reaches and the card. */
function showChoice() {
  const { aqueduct, view, town } = game;
  const offer = chosenOffer();
  if (!aqueduct || !offer) return;
  const { x, y } = aqueduct;
  const { hints } = view;
  hints.ghost = { kind: 'aqueduct', x, y, bad: !offer.line, spring: offer.spring };
  hints.line = offer.line ?? undefined;
  hints.tower = { x, y, level: town.map.height[offer.spring] };
  hints.marks = offer.line ? offer.homes : [];
  hints.closes = offer.inWay;
  hints.alone = cropsUnder(offer.line ?? []).lost;
  markSprings();
  redrawMarks();
  paintCard();
}

/** The names of what stands in the way, each once. */
function wayWords({ inWay }: SpringOffer) {
  const { town } = game;
  const names = inWay.map((tile) => {
    const b = town.bld(town.buildingAt[tile]);
    return b ? BUILDING_NAMES[b.kind] : SPRING_CARD.garden;
  });
  return SPRING_CARD.inWay([...new Set(names)].slice(0, 1).join(''));
}
function rowHtml(offer: SpringOffer, isChosen: boolean) {
  const { spring, name, water, line, coins, months, why, part } = offer;
  const words = why === 'built' ? wayWords(offer) : why && SPRING_CARD.why[why];
  return html(
    `<button class="flat" data-do="spring" data-key="${spring}" data-spring="${spring}" aria-pressed="${isChosen}"${line ? '' : ' disabled'}>`,
    `<b>${name}</b><b>${line ? SPRING_CARD.coins(coins) : ''}</b>`,
    line
      ? `<small>${SPRING_CARD.gives(water, line.length)}</small><small>${SPRING_CARD.months(months)}</small><small class="all">${SPRING_CARD.land(part)}</small>`
      : `<small class="warn">${words}</small>`,
    '</button>',
  );
}
const loadsIn = (n = 0) => loadsOf(Number(loadCount(n)));
function paintCard() {
  const { aqueduct } = game;
  const box = $('crossing');
  const offer = chosenOffer();
  if (!aqueduct) return hideCard();
  box.hidden = false;
  if (!offer) return;
  const { offers, isPinned } = aqueduct;
  box.classList.toggle('pinned', isPinned);
  box.setAttribute('aria-label', SPRING_CARD.label);
  const { crops } = cropsUnder(offer.line ?? []);
  const isMany = offers.filter(({ line }) => line).length > 1;
  paint(
    box,
    html(
      `<h2>${SPRING_CARD.title}${isMany ? `<kbd>${SPRING_CARD.next}</kbd>` : ''}</h2>`,
      `<div class="offers">${offers.map((one) => rowHtml(one, one === offer && !!one.line)).join('')}</div>`,
      riverNote([{ kind: 'aqueduct', x: aqueduct.x, y: aqueduct.y }]),
      offer.line &&
        `<p>${SPRING_CARD.goods(loadsIn(offer.goods.pottery), loadsIn(offer.goods.wood), hasBrickBills(game.town))}</p>`,
      offer.line && offer.homes.length > 0 && `<p>${SPRING_CARD.homes(offer.homes.length)}</p>`,
      crops && `<p class="warn">${crops}.</p>`,
      offer.line && `<button class="main" data-do="build-aqueduct">${SPRING_CARD.build}</button>`,
      isPinned && `<p class="heard" role="status">${SPRING_CARD.chosen(offer.name)}</p>`,
    ),
  );
}

/** The tower and some points of its line, in pixels of the screen. The tower is the last one. */
function ghostPoints(): Point[] {
  const { town, view, aqueduct } = game;
  if (!aqueduct) return [];
  const { world } = view;
  const at = (x: number, y: number, tile: number): Point => {
    const [px, py] = project(view, town, x, y, town.map.height[tile] * LEVEL);
    return [world.x + px * world.scale.x, world.y + py * world.scale.y];
  };
  const { x, y } = aqueduct;
  const near = (chosenOffer()?.line ?? []).slice(-12);
  const tower = at(x + 1, y + 1, y * town.map.size + x);
  // The tower weighs more than its line.
  return [
    ...near.map((tile) => {
      const [a, b] = xyOf(town, tile);
      return at(a + 0.5, b + 0.5, tile);
    }),
    ...Array.from({ length: 4 }, () => tower),
  ];
}
/** Pixels from the pointer to the side of the tower, with some space. */
const HALF_TOWER = 96;
/** In each picture. */
export function placeAqueductCard() {
  // The tower is wide, and the card stands beside it.
  if (game.aqueduct) placeCard(ghostPoints(), game.aqueduct.isPinned, HALF_TOWER * game.view.world.scale.x);
}

/** The town goes on while the card waits. */
let looked = 0;
export function refreshAqueductCard() {
  const { aqueduct, town } = game;
  if (!aqueduct?.isPinned) return;
  if (!$('ledger').hidden || document.querySelector('dialog[open]')) {
    dropDrag();
    return;
  }
  if (looked === town.revision) return;
  looked = town.revision;
  aqueduct.offers = springOffers(town, aqueduct.x, aqueduct.y);
  aqueduct.spring = chooseFrom(aqueduct.offers, aqueduct.spring);
  showChoice();
}

// ---------- the choice ----------
/** A click with the tower in the hand. The card waits now, if any water comes here. */
export function pinTower(x: number, y: number) {
  const { aqueduct, town } = game;
  if (!aqueduct || !chosenOffer()?.line) return;
  aqueduct.isPinned = true;
  looked = town.revision;
  pinCard(x, y);
  showChoice();
  focusChoice();
}
/** Pixels from the middle of the tower in which a click means the tower. */
const ON_TOWER = 46;
/** A click on the map while the card waits: on the tower it builds, beside it the tower goes to that place. */
export function clickTower(x: number, y: number): boolean {
  if (!game.aqueduct?.isPinned) return false;
  const [px, py] = ghostPoints().at(-1)!;
  if (Math.hypot(px - x, py - y) <= ON_TOWER * Math.max(1, game.view.world.scale.x)) {
    build();
    return true;
  }
  dropCard();
  game.hover = LOOK_AGAIN;
  return false;
}
function choose(spring: number) {
  if (!game.aqueduct) return;
  game.aqueduct.spring = spring;
  showChoice();
}
function build() {
  const { aqueduct, town, view } = game;
  if (!aqueduct || !chosenOffer()?.line) return;
  const { x, y, spring } = aqueduct;
  const b = town.place('aqueduct', x, y, spring);
  if (!b) return;
  play('place');
  setTool('hand');
  // It begins with a stage, and that is on its panel.
  view.chosen = { bld: b.id };
  showInfo();
}

/** Tab takes the next spring, Enter builds, Escape lets go. True if the key was for the card. */
export function aqueductKey(e: KeyboardEvent): boolean {
  const { aqueduct } = game;
  if (!aqueduct) return false;
  if (e.key === 'Tab') {
    const good = aqueduct.offers.filter(({ line }) => line);
    const now = good.findIndex(({ spring }) => spring === aqueduct.spring);
    if (good.length) choose(good[(now + (e.shiftKey ? -1 : 1) + good.length) % good.length].spring);
    if (aqueduct.isPinned) focusChoice();
  } else if (e.key === 'Enter' && aqueduct.isPinned) build();
  else if (e.key === 'Escape' && aqueduct.isPinned) {
    dropDrag();
    markSprings();
  } else return false;
  e.preventDefault();
  return true;
}

onAction({
  spring: (button) => choose(Number(button.dataset.spring)),
  'build-aqueduct': build,
});

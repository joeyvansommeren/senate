// The temples of the gods in the panels: the tool rows, the note in the hand, the parts of the panel below the
// stages, and the table in the ledger.

import { BUILDINGS } from '../data/buildings';
import { GOD_IDS, type God, godOf, isGod, OFFERING, OPEN, ROOF, templeHas } from '../data/gods';
import { LOAD } from '../data/goods';
import { GOOD_ICONS, GOOD_NAMES, loadsOf, MONTH_NAMES, WORK } from '../data/text';
import {
  CERES,
  CERES_SHORT,
  FAVOUR_LINES_OF_GODS,
  feastDay,
  GOD_NAMES,
  GOD_PANEL,
  GOD_PLACE,
  IN_HAND,
  LIKES_WORDS,
  POWER_LINES,
  POWER_SHORT,
  TWO_VOICES,
  WANTS_SHORT,
  WORTH_GOODS,
  WORTH_WORDS,
} from '../data/text/gods';
import {
  godPlaces,
  godShare,
  godTemples,
  hasPlaceFor,
  isOpenTemple,
  isWelcome,
  likesPlace,
  worthOf,
} from '../sim/gods';
import { isHidden } from '../sim/hidden';
import {
  favourNow,
  giveOffering,
  helpedWork,
  nextOffering,
  offeringNow,
  offeringProblem,
} from '../sim/offerings';
import { feastSays } from '../sim/sagaAdvice';
import type { Bld } from '../sim/types';
import { stagesOf, templeStageCalled } from '../sim/works';
import { isThere, pictureOf } from '../view/art';
import { dateOfMonth } from './dates';
import { html, onAction } from './dom';
import { firstCost } from './firstCost';
import { commands, game } from './game';
import { mark, svg } from './icons';
import { showInfo } from './info';
import { placeRow } from './ledger';
import { showBuilding } from './look';
import { painted } from './paint';

type Temple = God | 'temple';
/** Does the menu have a page for the gods here? Else the row of Ceres stands alone, as in the episodes. */
export const hasGodsPage = () => game.town.rules.gods && !!game.town.state.freePlay;
const isTempleTool = (tool: string): tool is Temple => tool === 'temple' || isGod(tool as God);
const standing = (kind: Temple) =>
  game.town.state.blds.find((b) => b.kind === kind || (kind !== 'temple' && godOf(b) === kind));

// ---------- what each god gives ----------
const nameOfGod = (kind: Temple) => (kind === 'temple' ? CERES : GOD_NAMES[kind]);
/** In a few words, with the whole power: why somebody would choose this god. */
export const giftSays = (kind: Temple) =>
  kind === 'temple' ? Object.values(CERES_SHORT).join(' ') : POWER_SHORT[kind](1);
/** What the temple of Ceres gives with the stages that are ready. Empty before the second one. */
const ceresNow = (b: Bld) =>
  (Object.keys(CERES_SHORT) as (keyof typeof CERES_SHORT)[])
    .filter((stage) => b.work!.done >= templeStageCalled(stage))
    .map((stage) => CERES_SHORT[stage])
    .join(' ');
/** A town of another version can have more temples than places. Those have no power. */
const isCounted = (god: God) => godTemples(game.town).some((b) => godOf(b) === god);
/** So much of the power would come with a roof today. On its terrace a great temple has all of it. */
const shareAhead = (b: Bld, god: God) => (!isGod(b.kind) || likesPlace(game.town, god, b) ? 1 : 0.5);

// ---------- the temple rows ----------
/** Why this god cannot come now, in a few words. Empty if he can, or if he is here. */
function whyNotYet(kind: Temple): string {
  const { town } = game;
  if (kind === 'temple' || standing(kind)) return '';
  if (!isWelcome(town, kind)) return WANTS_SHORT[kind];
  return hasPlaceFor(town, kind) ? '' : GOD_PLACE.taken;
}
/** Pixels of a small temple in the list. */
const FACE = 44;
/** The temple itself, very small. Until all of them are drawn it is the sign of the group. */
function faceOf(kind: Temple) {
  const name = kind === 'temple' ? 'temple_5_0_0' : `god_${kind}_${OPEN}_0_0`;
  if (!isThere(name)) return `<i class="face">${painted(kind)}</i>`;
  const { url, width, height } = pictureOf(name);
  const size = FACE / Math.max(width, height);
  return `<i class="face"><img src="${url}" alt="" width="${Math.round(width * size)}" height="${Math.round(height * size)}"></i>`;
}
/** One god: his picture, his name, what his roof gives, and why he cannot come yet. One who is here has a tick, and a click goes to him. */
export function godRow(kind: Temple, extra = '') {
  const isHere = !!standing(kind);
  const why = whyNotYet(kind);
  return html(
    `<button class="tool god${why ? ' later' : ''}" data-do="god" data-tool="${kind}" data-key="${kind}"`,
    ` aria-pressed="${game.tool === kind}"${why ? ' aria-disabled="true"' : ''}${extra}>`,
    `${faceOf(kind)}<span>${nameOfGod(kind)}<small>${giftSays(kind)}</small>${why ? `<small>${why}</small>` : ''}</span>`,
    !isHere && `<small>${BUILDINGS[kind].cost || firstCost(kind)}</small>`,
    isHere && `<small title="${GOD_PLACE.stands}">${svg('check', 16)}</small>`,
    '</button>',
  );
}
/** A temple that stands is not built again: the click shows it. True if that was so. */
export function goToTemple(tool: string): boolean {
  const b = isTempleTool(tool) && hasGodsPage() ? standing(tool) : undefined;
  if (!b) return false;
  commands.setTool('hand');
  game.view.chosen = { bld: b.id };
  showInfo();
  showBuilding(b);
  return true;
}
export const isGodTool = (tool: string): tool is Temple => isTempleTool(tool) && hasGodsPage();

// ---------- in the hand ----------
function worthSays(god: God, share: number) {
  const { what, amount } = worthOf(game.town, god, share);
  const least = what === 'loads' ? 0.05 : 0.5;
  if (amount < least) return WORTH_WORDS.nothing;
  return what === 'loads' ? WORTH_WORDS.loads(amount, WORTH_GOODS[god]!) : WORTH_WORDS[what](amount);
}
/** Two lines: does the god like this ground, and what would his power give in this town? */
export function godNotes(god: God, x: number, y: number): string {
  const isLiked = likesPlace(game.town, god, { kind: god, x, y });
  const likes = isLiked ? IN_HAND.likes(god) : IN_HAND.half(LIKES_WORDS[god].half);
  return `${likes}.\n${worthSays(god, isLiked ? 1 : 0.5)}.`;
}

// ---------- the panel ----------
const monthName = (since: number) => dateOfMonth(game.town, since);
/** Below the stages: the power, and the offering when the doors are open. */
export function godHtml(b: Bld): string {
  const god = godOf(b);
  if (b.kind === 'temple' && hasGodsPage()) {
    const now = ceresNow(b);
    return now && `<div class="stage power"><p><b>${now}</b></p></div>`;
  }
  if (!god) return '';
  if (!templeHas(b, 'roof')) return powerAhead(b, god);
  return html(powerHtml(b, god), isOpenTemple(b) && offeringHtml(b, god));
}
/** The stage of the roof says it itself. */
function powerAhead(b: Bld, god: God) {
  if (!isCounted(god) || (isGod(b.kind) && b.work!.done === ROOF - 1)) return '';
  const share = shareAhead(b, god);
  const half = share < 1 ? ` ${GOD_PANEL.half}. ${LIKES_WORDS[god].half}.` : '';
  return `<div class="stage power"><p><b>${POWER_LINES[god](share)}</b></p><p>${GOD_PANEL.later}.${half}</p></div>`;
}
function powerHtml(b: Bld, god: God) {
  const share = godShare(game.town, god);
  if (!share) return '';
  const isWhole = share === 1;
  // The great temple makes it whole, also while the old house still serves.
  const why =
    isWhole && !(isGod(b.kind) && b.god!.whole)
      ? GOD_PANEL.terrace
      : LIKES_WORDS[god][isWhole ? 'whole' : 'half'];
  return html(
    `<div class="stage power"><p><b>${POWER_LINES[god](share)}</b></p>`,
    `<p>${isWhole ? GOD_PANEL.whole : GOD_PANEL.half}. ${why}.</p>`,
    `<p class="dim">${worthSays(god, share)}.</p></div>`,
  );
}
function offeringHtml(b: Bld, god: God) {
  const { town } = game;
  const goods = offeringNow(town, b);
  const row = (icon: string, name: string, value: string, isEnough: boolean) =>
    `<div><dt>${svg(icon)}${name}</dt><dd>${value}</dd>${mark(isEnough ? 'done' : 'open')}</div>`;
  const price = goods.map(({ good, loads, there }, i) =>
    row(
      GOOD_ICONS[good],
      i ? GOD_PANEL.or(GOOD_NAMES[good].toLowerCase()) : GOOD_NAMES[good],
      `${Math.min(loads, Math.floor(there / LOAD))} of ${loadsOf(loads)}`,
      there >= loads * LOAD,
    ),
  );
  const favour = favourNow(town);
  const isOwn = favour?.god === god;
  const last = town.state.freePlay!.gods?.last;
  const isLast = last?.god === god && nextOffering(town) > town.month();
  const problem = offeringProblem(town, b);
  const rests = nextOffering(town) > town.month();
  const work = god === 'hercules' && !rests && helpedWork(town);
  const { priest, doubter } = TWO_VOICES[god];
  return html(
    `<dl><div><dt>${svg('month')}${GOD_PANEL.feast}</dt><dd>${feastDay(god, MONTH_NAMES)}</dd></div></dl>`,
    `<section class="offering"><h2>${GOD_PANEL.offering}</h2><p>${FAVOUR_LINES_OF_GODS[god]}${work ? ` ${GOD_PANEL.works(work)}` : ''}</p>`,
    isLast &&
      `<blockquote><small>${GOD_PANEL.priest}</small>${priest}</blockquote><blockquote><small>${GOD_PANEL.doubter}</small>${doubter}</blockquote>`,
    rests
      ? `<p class="dim">${feastSays(town, god) && `${feastSays(town, god)} `}${isOwn && favour!.until !== nextOffering(town) ? `${GOD_PANEL.until(monthName(favour!.until))} ` : ''}${GOD_PANEL.again(monthName(nextOffering(town)))}</p>`
      : html(
          `<dl>${row('coin', WORK.coins, String(OFFERING.coins), town.state.money >= OFFERING.coins)}${price.join('')}</dl>`,
          feastSays(town, god) && `<p class="warn">${feastSays(town, god)}</p>`,
          problem && `<p class="dim">${problem}</p>`,
          `<button class="main" data-do="give-offering" data-id="${b.id}"${problem ? ' disabled' : ''}>${GOD_PANEL.give}</button>`,
        ),
    '</section>',
  );
}

// ---------- the ledger ----------
/** What one god gives, and how it stands with his temple. */
function templeRow(kind: Temple) {
  const { town } = game;
  const b = standing(kind);
  const row = (gift: string, state: string) =>
    placeRow(nameOfGod(kind), [`<td>${gift}</td><td>${state}</td>`], b);
  if (!b) return row(giftSays(kind), whyNotYet(kind));
  const stages = stagesOf(town, b).length;
  const { done } = b.work!;
  const stage = done < stages ? WORK.stageOf(done + 1, stages) : WORK.finished;
  if (kind === 'temple') return row(ceresNow(b) || giftSays(kind), stage);
  if (!isCounted(kind)) return row(giftSays(kind), GOD_PLACE.taken);
  const share = godShare(town, kind);
  if (!share) return row(POWER_SHORT[kind](shareAhead(b, kind)), stage);
  return row(POWER_SHORT[kind](share), share === 1 ? GOD_PANEL.whole : GOD_PANEL.half);
}
/** All gods, those who have a temple here first. */
export function godsTable(): string {
  const { town } = game;
  if (isHidden(town, 'gods') || !hasGodsPage()) return '';
  const all: Temple[] = ['temple', ...GOD_IDS];
  const inOrder = [...all.filter(standing), ...all.filter((kind) => !standing(kind))];
  return html(
    `<section><h2>${GOD_PLACE.title} <small>${GOD_PLACE.used(godTemples(town).length, godPlaces(town))}</small></h2>`,
    `<table class="temples"><tbody>${inOrder.map(templeRow).join('')}</tbody></table></section>`,
  );
}

onAction({
  'give-offering': (button) => {
    giveOffering(game.town, Number(button.dataset.id));
    commands.refresh();
  },
});

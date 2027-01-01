// The temples of the gods in the panels: the page in the tool drawer, the note in the hand, the parts of the panel below the
// stages, and the line in the ledger.

import { GOD_IDS, type God, godOf, isGod, OFFERING, OPEN, templeHas } from '../data/gods';
import { LOAD } from '../data/goods';
import { GOOD_ICONS, GOOD_NAMES, loadsOf, MONTH_NAMES, WORK } from '../data/text';
import {
  FAVOUR_LINES_OF_GODS,
  feastDay,
  GOD_NAMES,
  GOD_PANEL,
  GOD_PLACE,
  GODS_LINE,
  IN_HAND,
  LIKES_WORDS,
  POWER_LINES,
  POWER_SHORT,
  TWO_VOICES,
  WANTS_SHORT,
  WORTH_GOODS,
  WORTH_WORDS,
} from '../data/text/gods';
import { godPlaces, godShare, godTemples, isOpenTemple, isWelcome, likesPlace, worthOf } from '../sim/gods';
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
import { pictureOf } from '../view/art';
import { dateOfMonth } from './dates';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { mark, svg } from './icons';
import { showInfo } from './info';
import { showBuilding } from './look';
import { painted } from './paint';

type Temple = God | 'temple';
/** Does the menu have a page for the gods here? Else the row of Ceres stands alone, as in the episodes. */
export const hasGodsPage = () => game.town.rules.gods && !!game.town.state.freePlay;
const isTempleTool = (tool: string): tool is Temple => tool === 'temple' || isGod(tool as God);
const standing = (kind: Temple) =>
  game.town.state.blds.find((b) => b.kind === kind || (kind !== 'temple' && godOf(b) === kind));

// ---------- the page in the drawer ----------
/** Why this god cannot come now, in a few words. Empty if he can, or if he is here. */
function whyNotYet(kind: Temple): string {
  const { town } = game;
  if (kind === 'temple' || standing(kind)) return '';
  if (!isWelcome(town, kind)) return WANTS_SHORT[kind];
  return godTemples(town).length >= godPlaces(town) ? GOD_PLACE.taken : '';
}
/** Pixels of a small temple in the list. */
const FACE = 44;
/** The temple itself, very small. Until all of them are drawn it is the sign of the group. */
function faceOf(kind: Temple) {
  const { url, width, height } = pictureOf(kind === 'temple' ? 'temple_5_0_0' : `god_${kind}_${OPEN}_0_0`);
  const size = FACE / Math.max(width, height);
  return `<i class="face"><img src="${url}" alt="" width="${Math.round(width * size)}" height="${Math.round(height * size)}"></i>`;
}
/** One god: his picture, his name, and what his roof gives. One who is here has a tick, and a click goes to him. */
export function godRow(kind: Temple, extra = '') {
  const isHere = !!standing(kind);
  const why = whyNotYet(kind);
  return html(
    `<button class="tool god${why ? ' later' : ''}" data-do="god" data-tool="${kind}" data-key="${kind}"`,
    ` aria-pressed="${game.tool === kind}"${why ? ' aria-disabled="true"' : ''}${extra}>`,
    `${faceOf(kind)}<span>${kind === 'temple' ? GODS_LINE.ceres : GOD_NAMES[kind]}<small>${why || POWER_SHORT[kind]}</small></span>`,
    isHere && `<small title="${GOD_PLACE.stands}">${svg('check', 16)}</small>`,
    '</button>',
  );
}
/** "Temples" in the group Town, at the place of the temple of Ceres. */
export const templesRow = () =>
  html(
    `<button class="tool" data-do="gods-page" data-key="temples" aria-pressed="${isTempleTool(game.tool)}">`,
    `<i>${painted('temple')}</i><span>${GOD_PLACE.title}</span><small>${svg('next', 16)}</small></button>`,
  );
export function godsPageHtml() {
  const { town } = game;
  return html(
    `<div data-key="gods-back"><button class="tool" data-do="gods-back" data-key="back"><i>${svg('back')}</i><span>${GOD_PLACE.title}</span><small>${GOD_PLACE.used(godTemples(town).length, godPlaces(town))}</small></button></div>`,
    `<div data-key="gods">${(['temple', ...GOD_IDS] as const).map((kind) => godRow(kind)).join('')}</div>`,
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
/** Below the stages: the power as soon as there is a roof, and the offering when the doors are open. */
export function godHtml(b: Bld): string {
  const god = godOf(b);
  if (!god || !templeHas(b, 'roof')) return '';
  return html(powerHtml(b, god), isOpenTemple(b) && offeringHtml(b, god));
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
/** "Gods: Ceres, Vulcan, 1 place free". Empty as long as there is nothing to say. */
export function godsLine(): string {
  if (isHidden(game.town, 'gods')) return '';
  if (!hasGodsPage()) return '';
  const { town } = game;
  const temples = godTemples(town);
  const free = godPlaces(town) - temples.length;
  const names = [
    standing('temple') && GODS_LINE.ceres,
    ...temples.map((b) => GOD_NAMES[godOf(b)!]),
    free > 0 && GODS_LINE.free(free),
  ].filter(Boolean);
  if (!names.length) return '';
  return `<p class="gods"><b>${GODS_LINE.title}:</b> ${names.join(', ')}</p>`;
}

onAction({
  'give-offering': (button) => {
    giveOffering(game.town, Number(button.dataset.id));
    commands.refresh();
  },
});

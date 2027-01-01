// Why a place has its word, what would help, and the panel of one beautiful thing.

import { BEAUTY, FAMILIES, type Family, WORDS } from '../data/beauty';
import { FAVOUR_HONOUR } from '../data/favours';
import { DEEP } from '../data/terrain';
import {
  ACTIONS,
  BUILDING_NAMES,
  FAMILY_HELP,
  FAMILY_NAMES,
  FREE_DEED_LINES,
  LAND_GIFTS,
  PIECE_NAMES,
  PIECE_WORDS,
  PLACE_WORDS,
  SPOIL_NAMES,
} from '../data/text';
import { FAVOUR_WORDS } from '../data/text/favours';
import { GOD_BEAUTY } from '../data/text/gods';
import { BRONZE_BEAUTY_NAME } from '../data/text/greatWorks';
import { PLATE } from '../data/text/plate';
import { beautyAt, beautyDetails, beautyOf, beautyWord, bestView, conditionOf } from '../sim/beauty';
import { isWaiting } from '../sim/beautyCare';
import { piecesOf } from '../sim/beautyLayout';
import { crossingAt } from '../sim/crossingLine';
import { towerReaches, xyOf } from '../sim/ground';
import type { Town } from '../sim/town';
import type { BeautyBuilding, Bld, FavourId } from '../sim/types';
import { waterSupply } from '../sim/works';
import { ask } from './ask';
import { html } from './dom';
import { game } from './game';
import { svg } from './icons';
import { nameOf } from './toolNames';

/** More than three names in one line is a list, and nobody reads it. */
const MOST = 3;

/** What is good here, what spoils it, and what is missing for the next word. */
function reasons(t: Town, tile: number) {
  const now = beautyDetails(t, tile);
  if (!now) return null;
  const has = [
    ...FAMILIES.filter((name) => now.families[name]).map((name) => FAMILY_NAMES[name]),
    ...(now.bronze ? [BRONZE_BEAUTY_NAME] : []),
    ...(now.gods ? [GOD_BEAUTY] : []),
    ...(['water', 'trees', 'high'] as const).filter((gift) => now[gift]).map((gift) => LAND_GIFTS[gift]),
  ];
  const spoils = now.spoils.map((kind) => SPOIL_NAMES[kind]);
  const wanted = [BEAUTY.pleasant, BEAUTY.fine, BEAUTY.splendid].find((points) => points > now.points);
  const missing = wanted === undefined ? 0 : wanted - now.points;
  return { ...now, has, spoils, missing };
}
const isEasy = (t: Town, tile: number, family: Family) =>
  family !== 'water' || towerReaches(t, ...xyOf(t, tile));
/** "Add a herb bed and a tree." Each of them brings one step, so the list is as long as the way to the next word. */
function thingsFor(t: Town, tile: number) {
  const now = reasons(t, tile);
  if (!now?.missing) return [];
  const things = FAMILY_HELP.filter(({ family }) => !now.families[family] && isEasy(t, tile, family));
  return things.slice(0, Math.min(MOST, now.missing));
}
function helpFor(t: Town, tile: number) {
  const things = thingsFor(t, tile);
  return things.length ? PLACE_WORDS.add(things.map(({ words }) => words)) : PLACE_WORDS.larger;
}

/** Nothing beautiful stands on the water, or on a bridge over it. */
const carries = (t: Town, tile: number) => !DEEP.includes(t.map.terrain[tile]) && !crossingAt(t, tile);
/** At most three lines for the note at the pointer in the plan "Beauty". */
export function placeSays(t: Town, tile: number): string {
  const now = reasons(t, tile);
  if (!now) return '';
  return [
    now.word,
    now.has.length > 0 && PLACE_WORDS.has(now.has.slice(0, MOST)),
    now.spoils.length
      ? PLACE_WORDS.spoiled(now.spoils.slice(0, MOST))
      : now.word === WORDS[0] && carries(t, tile) && helpFor(t, tile),
  ]
    .filter(Boolean)
    .join('\n');
}

/** Why the surroundings of this home are Plain, and the first tool that helps. */
export function homeWants(t: Town, home: Bld) {
  const tile = bestView(t, home);
  const now = reasons(t, tile);
  const spoils = now?.spoils.slice(0, MOST) ?? [];
  const text = [
    now && PLACE_WORDS.is(now.word),
    spoils.length > 0 && PLACE_WORDS.spoiled(spoils),
    helpFor(t, tile),
  ];
  return { text: text.filter(Boolean).join(' '), tool: thingsFor(t, tile)[0]?.tool ?? ('garden' as const) };
}
export const surroundingsRow = (t: Town, home: Bld) =>
  t.rules.beauty && `<div><dt>${PLACE_WORDS.row}</dt><dd>${beautyWord(beautyOf(t, home))}</dd></div>`;

// ---------- one piece ----------
export const chosenPiece = () => piecesOf(game.town).find(({ id }) => id === game.view.chosen.piece);

/** What helps a piece that lacks something: a sentence, and the tool or the page for it. */
function helpOf(
  t: Town,
  p: BeautyBuilding,
): { words: string; page?: string; tool?: 'shrine'; bld?: number } | null {
  const { help } = PIECE_WORDS;
  switch (conditionOf(t, p)) {
    case 'dry':
      // Without the conduit there is no water at all, wherever the basin stands.
      if (!waterSupply(t))
        return { words: help.tower, bld: t.state.blds.find((b) => b.kind === 'conduit')?.id };
      return { words: towerReaches(t, ...xyOf(t, p.tile)) ? help.water : help.far };
    case 'untended':
      return { words: help.hands, page: 'people' };
    case 'keeper':
      return { words: help.keeper, tool: 'shrine' };
    default:
      return null;
  }
}
const honourName = (honour: string) =>
  honour.startsWith(FAVOUR_HONOUR)
    ? FAVOUR_WORDS[honour.slice(FAVOUR_HONOUR.length) as FavourId]?.honour
    : honour.startsWith('work-')
      ? BUILDING_NAMES[honour.slice('work-'.length) as 'temple' | 'conduit']
      : FREE_DEED_LINES[honour as keyof typeof FREE_DEED_LINES]?.name;

export function pieceHtml(p: BeautyBuilding) {
  const { town } = game;
  const help = helpOf(town, p);
  const now = conditionOf(town, p);
  const gift = town.state.freePlay?.bench;
  return html(
    `<h1>${PIECE_NAMES[p.kind]}</h1>`,
    gift?.placed?.id === p.id && `<p class="dim">${PLATE.gift(gift.family)}</p>`,
    p.honour && `<p class="dim">${PIECE_WORDS.honour(honourName(p.honour) ?? '')}</p>`,
    `<p class="cause">${PIECE_WORDS[now === 'kept' && isWaiting(town, p) ? 'waits' : now]}</p>`,
    help && `<p>${help.words}</p>`,
    `<dl><div><dt>${PLACE_WORDS.row}</dt><dd>${beautyWord(beautyAt(town, p.tile))}</dd></div></dl>`,
    help?.tool &&
      ask.tools(town).includes(help.tool) &&
      `<button class="main" data-do="take" data-tool="${help.tool}">${svg(help.tool)}${ACTIONS.take(nameOf(help.tool))}</button>`,
    help?.bld !== undefined &&
      `<button class="main" data-do="show-building" data-id="${help.bld}">${svg('pin')}${ACTIONS.show}</button>`,
    help?.page && `<button data-do="page" data-page="${help.page}">${ACTIONS.show}</button>`,
  );
}
/** For the note beside the pointer. A piece that is well kept needs no word. */
export function pieceNote(p: BeautyBuilding) {
  const condition = conditionOf(game.town, p);
  return `${PIECE_NAMES[p.kind]}${condition === 'kept' ? '' : `. ${PIECE_WORDS[condition]}`}`;
}

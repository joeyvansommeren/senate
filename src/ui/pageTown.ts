// The page "Town": what needs me now? The troubles, each with a way to its place, and the great works.

import { FOUNTAINS } from '../data/fountains';
import { isTemple } from '../data/gods';
import {
  BUILDING_NAMES,
  LEDGER,
  LEVEL_NAMES,
  levelDescription,
  type PageName,
  RANK_CARDS,
  RANK_PAGE,
  TOWN_PAGE,
  WALL,
  WATER_TABLE,
  WORK,
} from '../data/text';
import { waterAt, waterFor } from '../sim/aqueduct';
import { care } from '../sim/beautyCare';
import { canOffer } from '../sim/bigPlans';
import { drinks } from '../sim/fountains';
import { dryPlaces, waterUsed } from '../sim/ground';
import { countPeople } from '../sim/homes';
import { nearHome } from '../sim/nearHome';
import { nextRank, rankOf } from '../sim/rank';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { stagesOf, waterSupply } from '../sim/works';
import { ask } from './ask';
import { nameOfBuilding } from './buildingName';
import { coinRow } from './coin';
import { LITTLE_FOOD, townSays } from './conclusions';
import { councilRow } from './council';
import { asText, html } from './dom';
import { favourSection } from './favours';
import { game } from './game';
import { godsLine } from './gods';
import { homeTitle } from './home';
import { mark, svg } from './icons';
import { type PageHtml, placeRow } from './ledger';
import { foodNow } from './numbers';
import { aimSection } from './ownAim';
import { wordsOfRank } from './rankCard';
import { afterRankHtml, isStepOpen, whyHtml } from './rankWhy';
import { hasTool } from './tools';
import { troublesNow } from './troubles';
import { warChangeHtml, warWord } from './war/choice';
import { workState } from './work';

/** One line. It leads to a place on the map, or to the page that knows more. */
const line = (key: string, text: string, does: string) =>
  `<tr class="leads" data-key="${key}" ${does}><th scope="row"><button class="go"><span class="warn"></span>${text}</button></th><td class="end">${svg('next', 16)}</td></tr>`;
const pageLine = (page: PageName, text: string) => line(page, text, `data-do="page" data-page="${page}"`);

export function townPage(): PageHtml {
  const { town } = game;
  const money = Math.floor(town.state.money);
  const food = foodNow(town);
  const [isPoor, isHungry] = [money < 0, food !== undefined && food <= LITTLE_FOOD];
  const rows = [
    isHungry && pageLine('food', food ? TOWN_PAGE.food(food) : TOWN_PAGE.noFood),
    isPoor && pageLine('money', TOWN_PAGE.debt(-money)),
    ...troublesNow().map(({ key, text }) => line(key, text, `data-do="trouble" data-trouble="${key}"`)),
  ].filter(Boolean);
  return {
    says: townSays({ people: countPeople(town), things: rows.length, isPoor, isHungry }),
    body: html(
      rows.length > 0 && `<table class="lines"><tbody>${rows.join('')}</tbody></table>`,
      favourSection(),
      councilRow(),
      coinRow(),
      godsLine(),
      worksTable(),
      waterTable(),
      rankTable(),
      aimSection(),
      town.state.freePlay && !town.state.freePlay.scenario && deedsLink(),
    ),
  };
}

/** The rank of the town, and how far the next one is. */
/** Only what he chose himself. The place and Vibius stand on many other things. */
function namesHtml({ state }: Town) {
  const { family, town } = state.freePlay?.names ?? {};
  const words = [town, family && RANK_PAGE.family(family)].filter((one) => !!one) as string[];
  return words.length ? `<p class="names">${asText(words.join(', '))}</p>` : '';
}
function rankTable() {
  const { town } = game;
  if (!town.state.freePlay || town.state.freePlay.scenario) return '';
  const { roman, plain } = wordsOfRank(rankOf(town));
  const { level = 'roman', levelRules } = town.state.freePlay;
  const next = nextRank(town);
  const rows = next?.steps.map(({ what, now, wants, isDone }) => {
    const candidate = what === 'homes' && !isDone && nearHome(town);
    const count = RANK_PAGE.nowOf(Math.min(now, wants), wants);
    const door = candidate && RANK_PAGE.near(homeTitle(candidate.home), candidate.needs[0], candidate.round);
    const link =
      candidate &&
      `<button class="link" data-do="show-building" data-id="${candidate.home.id}" aria-label="${count}. ${door}">${svg('pin', 14)}${count}</button>`;
    const cells = `<td>${link || count}</td><td class="end">${mark(isDone ? 'done' : 'open')}</td></tr>`;
    const name = RANK_PAGE.steps[what];
    // What is done needs no answer.
    if (isDone) return `<tr data-key="${what}"><th scope="row"><span>${name}</span></th>${cells}`;
    const isOpen = isStepOpen(what);
    return `<tr class="leads" data-key="${what}" data-do="rank-step" data-step="${what}"><th scope="row"><button class="go" aria-expanded="${isOpen}">${name}</button>${door ? `<small>${door}</small>` : ''}</th>${cells}${isOpen ? whyHtml(what) : ''}`;
  });
  return html(
    `<section class="rank">${namesHtml(town)}<h2>${roman} <small>${plain}</small><small class="level" title="${levelDescription(level, !!levelRules)}">${LEVEL_NAMES[level]}</small>${warWord()}</h2>`,
    warChangeHtml(),
    next && rows
      ? `<table><thead><tr><th colspan="3">${RANK_PAGE.next(RANK_CARDS[next.def.id])}</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
      : afterRankHtml(),
    next && `<p>${RANK_PAGE.asks(next.def)}</p>`,
    '</section>',
  );
}

/** In the story this stands below the goals. */
function deedsLink() {
  return `<button class="link" data-do="wall" title="${WALL.title} (D)">${WALL.title} <kbd>D</kbd></button>`;
}

/** Where the water comes from, and who takes it. It comes when the water is nearly used up. */
function waterTable() {
  const { town } = game;
  const all = waterSupply(town);
  if (!all || !canOffer(town, 'aqueduct')) return '';
  const { blds } = town.state;
  const row = (name: string, units: number, b?: Bld) =>
    b
      ? placeRow(name, [`<td class="end">${units}</td>`], b)
      : `<tr><th scope="row"><span>${name}</span></th><td class="end">${units}</td><td></td></tr>`;
  const lines = blds.filter((b) => b.kind === 'aqueduct');
  const old = blds.find((b) => b.kind === 'conduit');
  const brought = lines.map((b) => waterAt(town, b, b.work!.done));
  const dry = dryPlaces(town);
  const taken = (...kinds: string[]) =>
    blds
      .filter((b) => kinds.includes(b.kind) && drinks(b) && !dry.has(b.id))
      .reduce((sum, b) => sum + waterFor(town, b.kind, b.x, b.y), 0);
  const [baths, gardens] = [taken('baths', 'largeBaths'), care(town).used];
  return html(
    `<table class="water"><thead><tr><th colspan="3">${WATER_TABLE.title} <small>${WATER_TABLE.used(waterUsed(town), all)}</small></th></tr></thead><tbody>`,
    old && row(WATER_TABLE.old, all - brought.reduce((sum, n) => sum + n, 0), old),
    ...lines.map((b, i) => row(BUILDING_NAMES.aqueduct, brought[i], b)),
    row(WATER_TABLE.fountains, -taken(...FOUNTAINS)),
    baths > 0 && row(WATER_TABLE.baths, -baths),
    gardens > 0 && row(WATER_TABLE.gardens, -gardens),
    '</tbody></table>',
    dry.size > 0 && `<p class="warn">${WATER_TABLE.dry(dry.size)}</p>`,
  );
}

function worksTable() {
  // A finished work needs nobody.
  const works = game.town.state.blds.filter(
    (b) => b.work && b.work.done < stagesOf(game.town, b).length && (isTemple(b.kind) || hasTool('fountain')),
  );
  if (!works.length) return '';
  const rows = works.map((b) => {
    const stage = WORK.stageOf(b.work!.done + 1, stagesOf(game.town, b).length);
    const why = b.work!.running && !b.paused && ask.waiting(game.town, b);
    const state = why ? `<span class="waits">${svg('wait', 16)}${why}</span>` : workState(b);
    return placeRow(nameOfBuilding(game.town, b), [`<td>${stage}</td>`, `<td>${state}</td>`], b);
  });
  return `<table class="works"><thead><tr><th colspan="4">${LEDGER.works}</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

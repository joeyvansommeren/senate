// Goals, ranks and council decisions. The water and building tables have their own pages.

import { FOUNTAINS } from '../data/fountains';
import {
  BUILDING_NAMES,
  LEDGER,
  LEVEL_NAMES,
  levelDescription,
  RANK_CARDS,
  RANK_PAGE,
  WALL,
  WATER_TABLE,
  WORK,
} from '../data/text';
import { REPORT } from '../data/text/screen';
import { waterAt, waterFor } from '../sim/aqueduct';
import { care } from '../sim/beautyCare';
import { drinks } from '../sim/fountains';
import { dryPlaces, waterUsed } from '../sim/ground';
import { nearHome } from '../sim/nearHome';
import { nextRank, rankOf } from '../sim/rank';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { stagesOf, waterSupply } from '../sim/works';
import { ask } from './ask';

import { coinRow } from './coin';
import { councilRow } from './council';
import { asText, html } from './dom';
import { favourSection } from './favours';
import { game } from './game';
import { goalRows, untilDay } from './goals';
import { homeTitle } from './home';
import { mark, svg } from './icons';
import { type PageHtml, placeRow } from './ledger';
import { aimSection } from './ownAim';
import { wordsOfRank } from './rankCard';
import { afterRankHtml, isStepOpen, whyHtml } from './rankWhy';
import { projects, workName } from './subjectCounts';
import { warChangeHtml, warWord } from './war/choice';
import { workState } from './work';

// Keep G T and the old internal key for saved links to ranks, loans and the council.
export function goalsPage(): PageHtml {
  const { town } = game;
  const goals = ask.goals(town);
  return {
    says: REPORT.goals,
    body: html(
      goals.length > 0 && `<ul class="marks">${goalRows(goals)}</ul>`,
      untilDay() && `<p>${untilDay()}</p>`,
      favourSection(),
      councilRow(),
      coinRow(),
      rankTable(),
      aimSection(),
      !town.isTest && deedsLink(),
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
export function waterTable() {
  const { town } = game;
  const all = waterSupply(town);
  if (!all) return '';
  const { blds } = town.state;
  const row = (name: string, units: number | string, b?: Bld) =>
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
    row(WATER_TABLE.fountains, WATER_TABLE.taken(taken(...FOUNTAINS))),
    baths > 0 && row(WATER_TABLE.baths, WATER_TABLE.taken(baths)),
    gardens > 0 && row(WATER_TABLE.gardens, WATER_TABLE.taken(gardens)),
    '</tbody></table>',
    dry.size > 0 && `<p class="warn">${WATER_TABLE.dry(dry.size)}</p>`,
  );
}

export function worksTable() {
  const works = projects(game.town);
  if (!works.length) return '';
  const rows = works.map((b) => {
    const stage = WORK.stageOf(b.work!.done + 1, stagesOf(game.town, b).length);
    const why = b.work!.running && !b.paused && ask.waiting(game.town, b);
    const state = why ? `<span class="waits">${svg('wait', 16)}${why}</span>` : workState(b);
    return placeRow(workName(game.town, b), [`<td>${stage}</td>`, `<td>${state}</td>`], b);
  });
  return `<table class="works"><thead><tr><th colspan="4">${LEDGER.works}</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

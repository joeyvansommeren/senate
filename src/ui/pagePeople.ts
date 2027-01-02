// The page "People": who works, and who misses something?
import { STAFF_GROUPS } from '../data/buildings';
import { notFree } from '../data/notFree';
import {
  BUILDING_NAMES,
  NEED_NAMES,
  number,
  PEOPLE_PAGE,
  QUALITY_NAMES,
  STAFF_GROUP_NAMES,
} from '../data/text';
import { ELITE_WORDS } from '../data/text/elite';
import { SLOW_HOMES } from '../data/text/homes';
import { stillHungry } from '../sim/doorShop';
import { elitesOf } from '../sim/elite';
import { countPeople, homesWithoutFood } from '../sim/homes';
import { jobsOf } from '../sim/staff';
import { hirePotters } from '../sim/trust';
import type { Bld, Need, StaffGroup } from '../sim/types';
import { bestQuality, wantedBy } from '../view/plans';
import { homesWant, peopleSay, type Still } from './conclusions';
import { $, html, onAction } from './dom';
import { housesWant } from './elite';
import { commands, game } from './game';
import { svg } from './icons';
import { type PageHtml, placeRow } from './ledger';
import { handsFree, handsShort } from './numbers';
import { workLines } from './workLines';

export function peoplePage(): PageHtml {
  const { town } = game;
  const idle = town.state.blds.filter((b) => !b.staffed && jobsOf(town, b));
  const still: Still = Object.values(STAFF_GROUPS)
    .flat()
    .map((kind): Still[number] => [BUILDING_NAMES[kind], idle.filter((b) => b.kind === kind).length])
    .filter(([, count]) => count > 0);
  const people = countPeople(town);
  const waits = homesWithoutFood(town);
  return {
    says: peopleSay({
      people,
      short: handsShort(town),
      free: handsFree(town),
      still,
    }),
    body: `${workLines(town)}<table class="people">${homeRows()}${workRows()}</table>${waits ? `<p>${SLOW_HOMES.waits(waits)}</p>` : ''}${town.isTest ? '' : notFreeLine(notFree(people))}`,
  };
}
const notFreeLine = (count: number) =>
  count
    ? `<p>${PEOPLE_PAGE.notFree(count)} ${`<button type="button" class="link" data-do="handbook" data-topic="not-free">${PEOPLE_PAGE.howWeKnow}</button>`}</p>`
    : '';
const head = (name: string, count = '') =>
  `<thead><tr><th>${name}</th><th>${count}</th><th colspan="3"></th></tr></thead>`;

function homeRows() {
  const { town } = game;
  const homes = town.state.blds.filter((b) => b.kind === 'plot' && b.live);
  const best = bestQuality(town);
  const rows = QUALITY_NAMES.map((name, quality) => {
    const these = homes.filter((b) => b.q === quality);
    if (!these.length) return '';
    const hungry = these.filter(stillHungry);
    const wants = new Map<Need, Bld[]>();
    for (const b of these) {
      const need = wantedBy(town, b, best);
      if (need) wants.set(need, [...(wants.get(need) ?? []), b]);
    }
    const [most] = [...wants.values()].sort((a, b) => b.length - a.length);
    const want = homesWant(
      hungry.length,
      [...wants].map(([need, list]) => [NEED_NAMES[need], list.length]),
    );
    const cells = [
      `<td>${number(these.length)}</td>`,
      `<td class="note">${hungry.length ? `<span class="warn">${want}</span>` : want}</td>`,
    ];
    if (town.rules.staffGroups) cells.push('<td></td>');
    return placeRow(name, cells, hungry[0] ?? most?.[0] ?? these[0]);
  }).reverse();
  return html(head(PEOPLE_PAGE.homes), `<tbody>${houseRow()}${rows.join('')}</tbody>`);
}

/** The rich houses, with what most of them miss. */
function houseRow() {
  const { town } = game;
  const houses = elitesOf(town);
  if (!houses.length) return '';
  const wants = housesWant();
  const [most] = [...wants.values()].sort((a, b) => b.length - a.length);
  const want = homesWant(
    0,
    [...wants].map(([need, list]) => [ELITE_WORDS.short[need], list.length]),
  );
  const cells = [`<td>${number(houses.length)}</td>`, `<td class="note">${want}</td>`];
  if (town.rules.staffGroups) cells.push('<td></td>');
  return placeRow(ELITE_WORDS.row, cells, most?.[0] ?? houses[0]);
}

/** In free play the player puts these in order: the first group gets its workers first. */
const FIXED_ORDER: StaffGroup[] = ['food', 'stores', 'workshops', 'services', 'works'];
/** The groups that have a building. */
const groupsNow = () =>
  (game.town.state.freePlay?.staffOrder ?? FIXED_ORDER).filter((group) =>
    game.town.state.blds.some((b) => STAFF_GROUPS[group].includes(b.kind)),
  );

function workRows() {
  const { town } = game;
  const hasOrder = town.rules.staffGroups;
  const groups = groupsNow();
  const rows = groups.map((group, i) => {
    const places = town.state.blds.filter((b) => STAFF_GROUPS[group].includes(b.kind) && jobsOf(town, b));
    // In the story a group that needs nobody now is no news. In an order it keeps its place.
    if (!places.length && !hasOrder) return '';
    const sum = (list: Bld[]) => list.reduce((all, b) => all + jobsOf(town, b), 0);
    const idle = places.filter((b) => !b.staffed);
    const short = sum(idle);
    const name = STAFF_GROUP_NAMES[group];
    const move = (by: number, off: boolean) =>
      `<button class="flat icon" data-do="staff-order" data-group="${group}" data-by="${by}" aria-label="${by < 0 ? PEOPLE_PAGE.sooner(name) : PEOPLE_PAGE.later(name)}"${off ? ' disabled' : ''}>${svg(by < 0 ? 'up' : 'down', 16)}</button>`;
    const cells = [
      `<td>${PEOPLE_PAGE.handsNow(sum(places) - short, sum(places))}</td>`,
      `<td class="note">${short ? `<span class="warn">${PEOPLE_PAGE.short(short)}</span>` : ''}</td>`,
      ...(hasOrder ? [`<td class="moves">${move(-1, !i)}${move(1, i === groups.length - 1)}</td>`] : []),
    ];
    return placeRow(name, cells, idle[0] ?? places[0]);
  });
  if (!rows.join('')) return '';
  return html(head(PEOPLE_PAGE.work, PEOPLE_PAGE.hands), `<tbody>${rows.join('')}</tbody>`);
}

onAction({
  potters: (button) => {
    hirePotters(game.town, button.dataset.hire === 'true');
    commands.refresh();
  },
  'staff-order': (button) => {
    const { group, by } = button.dataset;
    const { town } = game;
    const groups = groupsNow();
    const other = groups[groups.indexOf(group as StaffGroup) + Number(by)];
    const order = [...town.state.freePlay!.staffOrder];
    const [a, b] = [order.indexOf(group as StaffGroup), order.indexOf(other)];
    [order[a], order[b]] = [order[b], order[a]];
    town.setStaffOrder(order);
    const hadKeyboard = document.activeElement === button;
    commands.refresh();
    // The keyboard goes with the group, so that a second press moves the same one.
    if (hadKeyboard)
      $('ledger')
        .querySelector<HTMLElement>(`[data-do=staff-order][data-group=${group}][data-by="${by}"]:enabled`)
        ?.focus();
  },
});

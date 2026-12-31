// The page "Districts": which part of the town needs me? Each row leads to its worst door, and shows its district on the
// map while the pointer is on it. An open row has the facts one by one, and what can be made better for all at once.
import { NEED_NAMES, number, QUALITY_NAMES } from '../data/text';
import { QUARTER as words } from '../data/text/blocks';
import { buildBeds, buildFountains, proposeBeds, proposeFountains } from '../sim/districtPlans';
import { districtReport, districtsOf, removeDistrict } from '../sim/districts';
import type { Town } from '../sim/town';
import type { District } from '../sim/types';
import { beginDistrict, middleOf, row } from './districts';
import { $, asText, html, onAction } from './dom';
import { commands, game, redrawMarks } from './game';
import { svg } from './icons';
import type { PageHtml } from './ledger';
import { freeRoom } from './look';
import { play } from './sound';

/** Nobody shares water or a shop any more outside the districts. */
let hasNoSuggestion = false;

/** Ten districts of a large town take some milliseconds, so the answers stay for a moment. */
let known = {
  town: undefined as Town | undefined,
  key: '',
  reports: [] as ReturnType<typeof districtReport>[],
};
function reportsNow(districts: District[]) {
  const { town } = game;
  const key = [town.revision, Math.floor(town.state.tick / 60)].join();
  if (known.town !== town || known.key !== key)
    known = { town, key, reports: districts.map((district) => districtReport(town, district)) };
  return known.reports;
}
type Report = ReturnType<typeof districtReport>;

/** What is wrong here, in a few words. Empty when nothing is. */
function missesOf({ hungry, most, tents }: Report) {
  if (tents) return words.tents(tents);
  if (hungry) return words.hungry(hungry);
  return most ? words.want(most[1], NEED_NAMES[most[0]].toLowerCase()) : '';
}

export function districtsPage(): PageHtml {
  const districts = districtsOf(game.town);
  const reports = reportsNow(districts);
  if (!districts.some(({ name }) => name === row.open)) row.open = undefined;
  // First the families in tents, then the hungry homes.
  const weight = ({ tents, hungry, most }: Report) => tents * 1000000 + hungry * 1000 + (most?.[1] ?? 0);
  const worst = reports.map((_, i) => i).sort((a, b) => weight(reports[b]) - weight(reports[a]))[0];
  const what = districts.length ? missesOf(reports[worst]) : '';
  return {
    says: !districts.length
      ? words.empty
      : what
        ? words.worst(asText(districts[worst].name), what)
        : words.well,
    body: html(
      districts.length > 0 &&
        html(
          `<table class="quarters"><thead><tr><th>${words.name}</th><th>${words.people}</th><th>${words.misses}</th><th></th></tr></thead>`,
          `<tbody>${districts.map((district, i) => rowHtml(district, i, reports[i])).join('')}</tbody></table>`,
        ),
      '<div class="buttons">',
      `<button${districts.length ? '' : ' class="main"'} data-do="suggest-district">${words.suggest}</button>`,
      `<button data-do="paint-district">${words.draw}</button></div>`,
      hasNoSuggestion && `<p class="dim" role="status">${words.noSuggestion}</p>`,
    ),
  };
}

function rowHtml(district: District, index: number, report: Report) {
  const isOpen = district.name === row.open;
  const { people, hungry, worst, fire } = report;
  const misses = missesOf(report);
  const door =
    fire !== undefined
      ? `<button class="go door hungry" data-do="show-fire" data-place="${fire}"><span class="warn"></span><span>${misses}</span>${svg('next', 16)}</button>`
      : misses && worst !== undefined
        ? `<button class="go door${hungry ? ' hungry' : ''}" data-do="show-building" data-id="${worst}">${hungry ? '<span class="warn"></span>' : ''}<span>${misses}</span>${svg('next', 16)}</button>`
        : `<span class="dim">${people ? words.nothing : words.nobody}</span>`;
  return html(
    `<tr data-key="district-${index}" data-district="${index}"${isOpen ? ' class="open"' : ''}>`,
    `<th scope="row"><button class="go" data-do="open-district" data-index="${index}" aria-expanded="${isOpen}">${svg(isOpen ? 'up' : 'down', 16)}${asText(district.name)}</button></th>`,
    `<td>${number(people)}</td><td class="note" colspan="2">${door}</td></tr>`,
    isOpen && detailHtml(district, index, report),
  );
}

function detailHtml(district: District, index: number, { quality, food, warm, beauty }: Report) {
  const fact = (name: string, value: string) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
  return html(
    `<tr class="detail" data-key="detail-${index}" data-district="${index}"><td colspan="4"><dl>`,
    ...quality.map((n, q) => n > 0 && fact(QUALITY_NAMES[q], number(n))).reverse(),
    food !== null && fact(words.food, words.months(food)),
    beauty && fact(words.surroundings, beauty),
    warm > 0 && fact(words.warm, number(warm)),
    `</dl>${betterHtml(district)}`,
    `<div class="links"><button class="link" data-do="change-district" data-index="${index}">${words.change}</button>`,
    `<button class="link" data-do="remove-district" data-index="${index}">${words.remove}</button></div></td></tr>`,
  );
}

/** What could be made better for the whole district: what happens, for how many homes, and then the price on the button. */
function betterHtml(district: District) {
  const wells = proposeFountains(game.town, district)!;
  const beds = proposeBeds(game.town, district)!;
  const offer = (does: string, says: string, coins: number, problem: string) =>
    html(
      `<p><span>${says || problem}</span>`,
      says &&
        `<button data-do="${does}"${problem ? ' disabled' : ''} title="${problem}">${words.pay(coins)}</button>`,
      says && problem && `<small class="warn">${problem}</small>`,
      '</p>',
    );
  const offers = [
    wells.all > 0 &&
      offer(
        'better-wells',
        wells.ids.length ? words.fountains(wells.ids.length, wells.homes) : '',
        wells.coins,
        wells.problem,
      ),
    beds.all > 0 &&
      offer(
        'better-beds',
        beds.pieces.length ? words.beds(beds.pieces.length, beds.homes) : '',
        beds.coins,
        beds.problem,
      ),
  ].filter(Boolean);
  return offers.length ? `<div class="better">${offers.join('')}</div>` : '';
}

// ---------- on the map ----------
/** The district of the row under the pointer, or with the keyboard on it. Without one it is the open row. */
function districtOnMap(): District | undefined {
  const box = $('ledger');
  if (box.hidden) return undefined;
  const under = box.querySelector<HTMLElement>('[data-district]:is(:hover,:focus-within)');
  const districts = districtsOf(game.town);
  const index = under?.dataset.district;
  return index !== undefined ? districts[Number(index)] : districts.find(({ name }) => name === row.open);
}

let shown: District | undefined;
/** After each movement in the ledger, and with each refresh. */
export function showDistrict() {
  const { view, town } = game;
  if (game.tool === 'district') return;
  const now = districtOnMap();
  if (now === shown && view.quarters.length === Number(!!now)) return;
  // Another town opened, or the ground changed.
  shown = now;
  view.quarters = now && districtsOf(town).includes(now) ? [now] : [];
  redrawMarks();
}
export function wireDistricts() {
  for (const event of ['pointerover', 'pointerleave', 'focusin', 'focusout'])
    $('ledger').addEventListener(event, showDistrict);
}

const openDistrict = () => districtsOf(game.town).find(({ name }) => name === row.open);
/** Builds it, or shows the new plan if something had changed. */
function improve(build: (t: Town, district: District) => boolean) {
  const district = openDistrict();
  if (district && build(game.town, district)) play('place');
  commands.refresh();
}
/** The map brings the district into the part of the screen that the ledger leaves free: beside it or below it. */
function lookAt(tiles: number[]) {
  const ledger = $('ledger').getBoundingClientRect();
  const free = freeRoom();
  const rooms = [
    { ...free, left: ledger.right },
    { ...free, left: ledger.left, top: ledger.bottom },
  ].map((room) => ({ ...room, wide: room.right - room.left, high: room.bottom - room.top }));
  const [best] = rooms
    .filter(({ wide, high }) => Math.min(wide, high) >= LEAST_ROOM)
    .sort((a, b) => b.wide * b.high - a.wide * a.high);
  // In a small window nothing is free, and the map stays where it is.
  if (!best) return;
  const { left, right, top, bottom } = best;
  game.view.goTo(game.town, middleOf(tiles), [(left + right) / 2, (top + bottom) / 2]);
}
const LEAST_ROOM = 180;
const districtOf = (button: HTMLElement) => districtsOf(game.town)[Number(button.dataset.index)];

onAction({
  'open-district': (button) => {
    const { name } = districtOf(button);
    row.open = row.open === name ? undefined : name;
    commands.refresh();
    if (row.open) lookAt(districtOf(button).tiles);
  },
  'better-wells': () => improve((t, district) => buildFountains(t, proposeFountains(t, district)!)),
  'better-beds': () => improve((t, district) => buildBeds(t, proposeBeds(t, district)!)),
  'change-district': (button) => beginDistrict({ old: districtOf(button) }),
  'remove-district': (button) => {
    removeDistrict(game.town, districtOf(button));
    commands.refresh();
  },
  'paint-district': () => beginDistrict({}),
  'suggest-district': () => {
    hasNoSuggestion = !beginDistrict({ suggests: true });
    commands.refresh();
  },
});

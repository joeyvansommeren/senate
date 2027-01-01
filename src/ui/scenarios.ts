import { episodeAfter } from '../data/episodes';
import type { ScenarioDef } from '../data/scenarios/form';
import { coins, dateName, END, MONTH_NAMES, SCENARIO_END } from '../data/text';
import { bookOf, playOf, scenarioReport } from '../sim/scenario';
import { buildScenario } from '../sim/scenarioTown';
import type { Town } from '../sim/town';
import { asText, html } from './dom';
import { game } from './game';
import { mark } from './icons';
import { takePhotos } from './photo';
import { plateSvg } from './plate';
import { readBest, writeBest, writePlate } from './saves';
import { showScreen } from './screens';

export const plateKey = (def: ScenarioDef) => (def.after ? def.after + 1 : def.id);
export const nameOfScenario = (town: Town) => playOf(town)?.def.name;
export const whenOf = ({ start }: ScenarioDef) => dateName(MONTH_NAMES[start.month - 1], start.year);

// ---------- the end ----------
let photos: ReturnType<typeof takePhotos> | undefined;
let before: Record<string, number> = {};
const numbersOf = (town: Town) =>
  (['months', 'people', 'coins'] as const).map((id) => ({
    id,
    value: bookOf(town)?.result?.[id] ?? 0,
    lessIsBetter: id === 'months',
  }));

/** The first day of the scenario that this town plays. */
export function firstTownOf(town: Town) {
  const play = playOf(town);
  return play ? buildScenario(play.def).town : null;
}
export function showWon(town: Town, first: Town | null) {
  const play = playOf(town);
  const report = scenarioReport(town);
  if (!play || !report) return;
  photos = takePhotos(first, town);
  const key = plateKey(play.def);
  before = readBest(key);
  writeBest(key, numbersOf(town));
  lightScenarioLamps();
  showScreen({ id: 'end', label: report.title, html: wonHtml, stopsClock: true, hidesPanels: true });
}
/** The first lamp is for the main goals. */
const lampsOf = (town: Town) => {
  const report = scenarioReport(town);
  if (!report?.isWon) return [];
  const small = report.goals.filter(({ main }) => !main);
  return [
    { text: report.title, lit: true },
    ...small.map(({ text, state }) => ({ text, lit: state === 'done' })),
  ];
};
export function lightScenarioLamps() {
  const { town } = game;
  const lamps = lampsOf(town);
  if (lamps.length)
    writePlate(
      plateKey(playOf(town)!.def),
      lamps.map(({ lit }) => lit),
    );
}

function wonHtml() {
  const { town } = game;
  const play = playOf(town);
  const report = scenarioReport(town);
  if (!play || !report || !photos) return '';
  const next = play.def.after && episodeAfter(play.def.after + 1);
  const lamps = lampsOf(town);
  const state = (lit: boolean) => (lit ? 'done' : 'open');
  const photo = (src: string, words: string) =>
    `<figure><img src="${src}" alt=""><figcaption>${words}</figcaption></figure>`;
  const hasBest = Object.keys(before).length > 0;
  const at = play.def.start.month - 1 + (play.book.result?.months ?? 0);
  const end = dateName(MONTH_NAMES[at % 12], play.def.start.year + Math.floor(at / 12));
  return html(
    '<aside>',
    plateSvg(
      lamps.map(({ lit }) => lit),
      208,
    ),
    `<ul class="marks">${lamps.map(({ text, lit }) => `<li class="${state(lit)}">${mark(state(lit))}<span>${asText(text)}</span></li>`).join('')}</ul>`,
    `<blockquote>${asText(report.thanks.line)}<small>${asText(report.thanks.who)}</small></blockquote></aside>`,
    `<div class="report"><header><h1>${asText(report.title)}</h1><p>${asText(report.say)} ${asText(report.you)}</p></header>`,
    `<div class="photos">${photos.before ? photo(photos.before, whenOf(play.def)) : ''}${photo(photos.after, end)}</div>`,
    `<div class="columns"><table>${hasBest ? `<thead><tr><th></th><th scope="col">${END.now}</th><th scope="col">${END.best}</th></tr></thead>` : ''}<tbody>`,
    ...numbersOf(town).map(
      ({ id, value }) =>
        `<tr><th scope="row">${SCENARIO_END[id]}</th><td>${coins(value)}</td>${hasBest ? `<td class="none">${coins(before[id] ?? value)}</td>` : ''}</tr>`,
    ),
    '</tbody></table></div>',
    `<footer><button data-do="stay">${END.stay}</button>`,
    next
      ? `<button class="main" data-do="next-episode">${END.next(next.name)}</button>`
      : `<button class="main" data-do="to-title">${END.toTitle}</button>`,
    '</footer></div>',
  );
}

import { episodeAfter } from '../data/episodes';
import { isEpisode } from '../data/sagas/form';
import type { ScenarioDef } from '../data/scenarios/form';
import { coins, dateName, END, MONTH_NAMES, SCENARIO_END } from '../data/text';
import { SAGA_WORDS } from '../data/text/sagas';
import { buildEpisode, isInOtherTown } from '../sim/saga';
import { beganIn, bookOf, playOf, scenarioReport } from '../sim/scenario';
import { buildScenario } from '../sim/scenarioTown';
import type { Town } from '../sim/town';
import { dateOfMonth } from './dates';
import { asText, html } from './dom';
import { game } from './game';
import { mark } from './icons';
import { takePhotos } from './photo';
import { plateSvg } from './plate';
import { episodeAhead, freeButton, stillToCome } from './sagas';
import { homeThatWaits, mainSaveOf, readBest, readSave, writeBest, writePlate } from './saves';
import { showScreen } from './screens';
import { dateOf } from './title';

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
  if (!play) return null;
  const { episode } = play.def;
  // A later episode began in a town that the player built, and nobody kept a picture of it.
  if (isEpisode(play.def)) return episode?.number === 1 ? buildEpisode(play.def).town : null;
  return buildScenario(play.def).town;
}
export function showWon(town: Town, first: Town | null) {
  const play = playOf(town);
  const report = scenarioReport(town);
  if (!play || !report) return;
  const stands = play.def.episode?.stands;
  photos = takePhotos(
    first,
    town,
    town.state.blds.find(({ kind }) => kind === stands),
  );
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

/** In the other town: his own one is still there, and on which day. */
function homeSays(town: Town): string {
  const there = isInOtherTown(town) ? homeThatWaits(mainSaveOf(town)) : undefined;
  const home = there && readSave(there);
  return home ? SAGA_WORDS.homeWaits(dateOf(home)) : '';
}

function wonHtml() {
  const { town } = game;
  const play = playOf(town);
  const report = scenarioReport(town);
  if (!play || !report || !photos) return '';
  const next = (play.def.after && episodeAfter(play.def.after + 1)) || episodeAhead(town);
  const wet = [stillToCome(town), homeSays(town)].filter(Boolean).join(' ');
  const lamps = lampsOf(town);
  const state = (lit: boolean) => (lit ? 'done' : 'open');
  const photo = (src: string, words: string) =>
    `<figure><img src="${src}" alt=""><figcaption>${words}</figcaption></figure>`;
  const hasBest = Object.keys(before).length > 0;
  const end = dateOfMonth(town, beganIn(town) + (play.book.result?.months ?? 0));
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
    `<footer>${wet && `<p>${wet}</p>`}<button data-do="stay">${END.stay}</button>`,
    freeButton(town),
    next
      ? `<button class="main" data-do="next-episode">${END.next(next.name)}</button>`
      : `<button class="main" data-do="to-title">${END.toTitle}</button>`,
    '</footer></div>',
  );
}

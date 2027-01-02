import { BOOK } from '../data/handbook/reader';
import { MAPS } from '../data/maps';
import { BOOKS } from '../data/scenarios';
import {
  backTo,
  FRESH,
  LEAVE,
  MAP_WORDS,
  MONTH_NAMES,
  NO_REPLAY,
  NOT_SAVED,
  PLACES,
  SAVE_PROBLEMS,
  TITLE,
} from '../data/text';
import { today } from '../sim/calendar';
import { countPeople } from '../sim/homes';
import type { Town } from '../sim/town';
import { episodeWords } from './ask';
import { dateOfMonth } from './dates';
import { forgetDisk, keepHtml } from './disk';
import { asText, html, onAction } from './dom';
import { isPainted } from './late';
import { onlyHere } from './oneWindow';
import { LETTERS } from './sagas';
import {
  type Found,
  findSave,
  freeSave,
  lastSave,
  type MainSave,
  plainName,
  saveThere,
  savingProblem,
  scenarioSave,
  usedPlaces,
  wayBack,
} from './saves';
import { closeScreen, showScreen } from './screens';
import { changeSettings, settings } from './settings';

export const dateOf = (town: Town) => dateOfMonth(town, town.month());

/** What the page shows about each save, and the text that it read. Another window may write a save in the meantime. */
const shown = new Map<MainSave, string>();
export function look(name: MainSave) {
  shown.set(name, saveThere(name));
  return findSave(name);
}
/** Is this save still the one that the page shows? */
export const isAsShown = (name: MainSave) => shown.get(name) === saveThere(name);

/** The save behind "Continue" on the first page. */
let last: MainSave = 'game';
let primary = '';
let story = '';
let canResume = false;
/** A town that does not open has a way back to its last 1 January. Empty if it has none. */
export function backHtml(save: MainSave, saved: Found, isMain = true) {
  const back = !saved.town && saved.problem === 'damaged' ? wayBack(save) : null;
  if (!back) return '';
  const { town, episode } = back;
  const why = noWay?.save === save && `<p class="warn" role="status">${noWay.why}</p>`;
  const { month } = today(town);
  return `<button class="${isMain ? 'main' : 'flat'} goes-on" data-do="back-to-january" data-save="${save}"><span>${backTo(MONTH_NAMES[month - 1])}</span><small>${episode ? `${asText(episode)}. ` : ''}${TITLE.town(dateOf(town), countPeople(town))}</small></button>${why || ''}`;
}
/** Why the last try to go back did not work. */
let noWay: { save: MainSave; why: string } | undefined;
/** Says it beside the button, and the player can try again. Without a reason the last one goes. */
export function sayNoWay(save: MainSave, why?: string) {
  noWay = why ? { save, why } : undefined;
  refreshTitle();
}
export const shownSave = () => last;
/** Keep the labels from the save. The town behind them goes on living from this moment. */
export function readTitle() {
  last = lastSave();
  const saved = look(last);
  const back = backHtml(last, saved);
  primary = html(continueHtml(last, saved, true), back);
  const home = last === 'game' ? undefined : look('game');
  story = home ? html(continueHtml('game', home, false), backHtml('game', home, false)) : '';
  canResume = !!saved.town || !!back;
  return saved.town;
}
/** Reads all saves again and says what is there now. */
export function refreshTitle() {
  readTitle();
  onTitle();
  redraw();
}

export function showTitle() {
  // Keep the town behind this card under the same save rules as the title.
  if (
    !settings.sawPhoneMessage &&
    Math.min(screen.width, screen.height) < 600 &&
    matchMedia('(pointer: coarse)').matches
  ) {
    return showScreen({
      id: 'title',
      label: TITLE.phone,
      html: () =>
        `<p class="phone">${TITLE.phone}</p><button class="main" data-do="play-anyway">${TITLE.playAnyway}</button>`,
      escape: playAnyway,
      hidesPanels: true,
    });
  }
  // Another window may have saved while the pictures were loading.
  if (last !== lastSave() || !isAsShown(last) || !isAsShown('game')) readTitle();
  showScreen({
    id: 'title',
    label: TITLE.name,
    html: titleHtml,
    escape: () => {},
    hidesPanels: true,
  });
}
function playAnyway() {
  changeSettings({ sawPhoneMessage: true });
  showTitle();
}
let redraw = () => {};
let onTitle = () => {};
/** main.ts tells how the screens refresh at once, and what else reads the saves. */
export const onTitleChange = (refresh: () => void, looksToo: () => void) => {
  redraw = refresh;
  onTitle = looksToo;
};

const titleHtml = () => html(`<header><h1>${TITLE.name}</h1></header>`, startHtml());

/** What the player called this town, ready for the page. */
export const nameGiven = (town: Town | null) => {
  const name = town?.state.freePlay?.names?.town;
  return name && asText(name);
};
/** The name of the town in this save: its scenario, its land, or the episode that it plays. */
export function placeName(save: MainSave, town: Town | null) {
  if (save === 'game') return town ? episodeWords(town.state.story!.episode).name : '';
  const scenario =
    BOOKS.find(({ id }) => scenarioSave(id) === save) ??
    LETTERS.find(({ id }) => scenarioSave(id) === save.replace(/-away$/, ''));
  const map = MAPS.find(({ key }) => freeSave(key) === plainName(save));
  return (
    town?.state.freePlay?.names?.town ?? scenario?.name ?? MAP_WORDS[map?.key ?? '']?.name ?? map?.name ?? ''
  );
}
/** A save that does not open keeps its place in the list, so that nobody thinks it is gone. */
function continueHtml(save: MainSave, saved: Found, primary: boolean) {
  if (!saved.town && saved.problem === 'missing') return '';
  const about = saved.town
    ? TITLE.town(dateOf(saved.town), countPeople(saved.town))
    : SAVE_PROBLEMS[saved.problem as keyof typeof SAVE_PROBLEMS];
  return `<button class="${saved.town && primary ? 'main' : 'flat'} goes-on" data-do="${primary ? 'continue' : 'continue-story'}"${saved.town ? '' : ' disabled'}><span>${TITLE.goOnIn(placeName(save, saved.town))}</span><small>${about}</small></button>`;
}

/** A new player has one thing to do. Whoever has a town finds everything else on the map. */
function startHtml() {
  const isFirst = !usedPlaces().length;
  return html(
    '<nav data-key="start">',
    primary,
    story,
    isFirst && `<button class="main" data-do="new-game"><span>${TITLE.fresh}</span></button>`,
    `<button class="${canResume || isFirst ? 'flat' : 'main'}" data-do="places"><span>${PLACES.name}</span></button>`,
    `<button class="flat" data-do="handbook"><span>${BOOK.name}</span></button>`,
    `<button class="flat" data-do="settings"><span>${TITLE.settings}</span></button>`,
    '</nav>',
  );
}

// ---------- before a town is lost ----------
/** Asks only if there is a save to lose. "look" tells what the new town "name" would replace now in this save, and "town" makes
 * that town, for its pictures. A town of free play never comes here: it gets a place of its own. */
export function askFresh(
  look: () => Found,
  name: string,
  town: () => Town | null,
  begin: () => void,
  save: MainSave = 'game',
  resume?: () => void,
) {
  const found = look();
  const asked = saveThere(save);
  if (resume) shown.set(save, asked);
  const check = () => {
    // Another window saved in the meantime. The player said yes to the loss of another town.
    if (saveThere(save) !== asked) askFresh(look, name, town, begin, save, resume);
    else if (isPainted(town, () => onlyHere(check))) begin();
  };
  if (!found.town && found.problem === 'missing') return check();
  const old = found.town;
  const loses = old ? FRESH.loses(dateOf(old), countPeople(old)) : FRESH.losesOther;
  // It may play again since the question came: then it saves first, and only after that the two texts are compared.
  const goOn = () => onlyHere(check);
  askLoss(
    FRESH.question(name),
    loses,
    FRESH.yes,
    goOn,
    () => keepHtml(save),
    old && resume ? resume : undefined,
  );
}
/** The town cannot be saved, and the player wants to go to the title. */
export const askLeave = (leave: () => void) =>
  askLoss(LEAVE.question, `${NOT_SAVED[savingProblem() ?? 'failed']} ${LEAVE.loses}`, LEAVE.yes, leave, () =>
    keepHtml(),
  );
/** The end of episode 1 cannot be saved, and the player wants to go on. */
export const askNoReplay = (goOn: () => void) =>
  askLoss(
    NO_REPLAY.question,
    `${NOT_SAVED[savingProblem() ?? 'failed']} ${NO_REPLAY.loses}`,
    NO_REPLAY.yes,
    goOn,
  );

let onLoss = () => {};
let onKeep = () => {};
export function askLoss(
  question: string,
  loses: string,
  yes: string,
  then: () => void,
  more = () => '',
  resume?: () => void,
) {
  forgetDisk();
  onLoss = then;
  onKeep = resume ?? keepTown;
  showScreen({
    id: 'fresh',
    label: question,
    escape: keepTown,
    light: true,
    stopsClock: true,
    html: () =>
      html(
        `<h1>${question}</h1><p>${loses}</p>`,
        more(),
        `<div class="buttons"><button class="main" data-do="keep-town">${resume ? TITLE.goOn : FRESH.no}</button>${resume ? `<button data-do="cancel-fresh">${TITLE.back}</button>` : ''}<button data-do="lose-town">${yes}</button></div>`,
      ),
  });
}
const keepTown = () => closeScreen('fresh');

onAction({
  'play-anyway': playAnyway,
  'keep-town': () => onKeep(),
  'cancel-fresh': () => keepTown(),
  'lose-town': () => {
    closeScreen('fresh');
    onLoss();
  },
});

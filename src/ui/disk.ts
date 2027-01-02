// Towns to the disk and back. A town lives in one browser, and whoever clears that browser clears the town: only a file is safe.
// The form of the file is in townFile.ts, and how a town comes into its place without a risk in places.ts.
import { PICTURES_KEPT } from '../data/annals';
import { DISK, MONTH_NAMES, NOT_SAVED, SAVE_PROBLEMS, TITLE } from '../data/text';
import { countPeople } from '../sim/homes';
import { readStamp } from '../sim/save';
import type { Town } from '../sim/town';
import { keepPicture, keptYears, readPictures } from './annalPictures';
import { download, html, onAction } from './dom';
import { commands, game, storage } from './game';
import { isPainted } from './late';
import { sayNow, waitingNotices } from './notices';
import { isAway, takeOver } from './oneWindow';
import { asides, deleteTown, exchange, hasRoom, notWith, readStoredTown, showTown } from './places';
import { cardOf, isPair } from './saveCard';
import { hasTail, isAt, isMain, PLACES_OF_TOWNS } from './saveNames';
import {
  addMarks,
  allMarks,
  fileStatus,
  findSave,
  goesOnAt,
  hiddenTowns,
  isEmptyAt,
  type MainSave,
  mainSaveOf,
  newPlace,
  openTogether,
  ownsSave,
  partnerOf,
  plainName,
  removeTown,
  saveThere,
  usedPlaces,
  wholeTown,
} from './saves';
import { closeButton, closeScreen, isOnTop, isOpen, refreshScreens, showScreen } from './screens';
import { askLoss, dateOf, placeName, refreshTitle } from './title';
import {
  type FileProblem,
  type FileTown,
  packTowns,
  type TownFile,
  townGroups,
  unpackTowns,
} from './townFile';

/** "28 December 2026". build.ts writes it, so that a player with more than one file sees which one is open. */
declare const BUILT: string;

/** The last thing that happened with a file, for the screen that asked for it. */
let says = '';
export const diskSays = () => says;
function say(words: string) {
  says = words;
  commands.refresh();
}

// ---------- to the disk ----------
/** The town that is played now. What lives behind the title is only a copy, and never goes into a file. */
const played = () => {
  const { town } = game;
  return isOpen('title') || town.isTest ? undefined : { town, waiting: waitingNotices() };
};
/** The town on the screen is the one in this place, only later. In a window that looks on, the browser has another one. */
const isLater = (name: MainSave) => {
  const now = played();
  return now && mainSaveOf(now.town) === name && ownsSave(now.town) ? now : undefined;
};
async function fileTownOf(name: MainSave, now = isLater(name)): Promise<FileTown> {
  const saves = wholeTown(name, now);
  const id = readStamp(saves.find((one) => one.name === plainName(name))?.text ?? '')?.town;
  if (!id) return { saves, pictures: [] };
  const { pictures, isWhole } = await readPictures(id);
  return {
    saves,
    pictures: pictures.map(({ game: _game, ...one }) => one),
    ...(!isWhole && { lacksPictures: true }),
  };
}
let lastExport = 0;
async function toDisk(button: HTMLElement, work: Promise<FileTown>[], fileName: string) {
  const mine = ++lastExport;
  const marks = allMarks();
  say('');
  const towns = await Promise.all(work);
  download(await packTowns({ towns, marks }), `${fileName}.senate`);
  // Finish the file even if he left. Only the button that asked for it gets the answer.
  if (!button.isConnected || mine !== lastExport || says) return;
  say(towns.some(({ lacksPictures }) => lacksPictures) ? DISK.lacks : DISK.kept);
}
/** "river-mouth-march-20-bce" */
const plain = (...words: string[]) =>
  words
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
/** The town in this place, or without a place the one on the screen. A question before a loss names one of the two. */
function oneToDisk(button: HTMLElement) {
  const place = button.dataset.save as MainSave | undefined;
  const now = place ? isLater(place) : played();
  const name = place ?? mainSaveOf(game.town);
  const town = now?.town ?? findSave(name).town;
  // A saga with two towns is one story. Without the other one nobody could come home.
  const other = partnerOf(name, now?.town);
  return toDisk(
    button,
    [fileTownOf(name, now), ...(other ? [fileTownOf(other)] : [])],
    plain('senate', placeName(name, town), town ? dateOf(town) : ''),
  );
}

// ---------- from the disk ----------
interface Row {
  town: FileTown;
  name: MainSave;
  found: Town | null;
  problem: string;
  /** His own town, which waits until he comes home from this one. They go together. */
  home?: Row;
  /** What does not come with it. */
  without: string[];
  /** It was put aside in this browser, under this key. */
  aside?: string;
  /** He removed it. It lies in its place, and only comes back into the lists. */
  isHidden?: boolean;
}
let rows: Row[] = [];
let marks: TownFile['marks'] = {};
let choice = 0;

function chooseFile() {
  const page = document.getElementById('screen-settings');
  const input = document.createElement('input');
  Object.assign(input, { type: 'file', accept: '.senate,.emperor' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    const mine = ++choice;
    const inside = await unpackTowns(file);
    // Reading the handbook is a detour. Wait for Settings to get the keyboard back.
    const ready = () => {
      if (!page?.isConnected || mine !== choice) return;
      if (isOnTop('settings')) showFile(inside);
      else page.addEventListener('focusin', () => queueMicrotask(ready), { once: true });
    };
    ready();
  });
  input.click();
}
function showFile(inside: TownFile | FileProblem) {
  if (typeof inside === 'string') return say(DISK.problems[inside]);
  marks = inside.marks;
  rows = withHomes(inside.towns.flatMap((town) => rowOf(town) ?? []));
  if (!rows.length) return say(DISK.problems.other);
  showRows(DISK.title);
}
function rowOf(town: FileTown): Row | undefined {
  const textOf = (name: string) => town.saves.find((save) => save.name === name)?.text;
  const name = PLACES_OF_TOWNS.find((one) => textOf(one));
  if (!name) return undefined;
  const read = readStoredTown(textOf(name)!);
  // A file in which somebody changed the names shows a town that does not open.
  const found = read.town && isAt(name, read.town) ? read.town : null;
  const { january, rank, end, pictures } = DISK.parts;
  const without = notWith(name, town.saves).map((one) =>
    one.startsWith('january') ? january : one.startsWith('rank') ? rank : end,
  );
  if (town.lacksPictures) without.push(pictures);
  return { town, name, found, problem: read.town ? 'damaged' : read.problem, without };
}
const cardOfRow = ({ name, town }: Row) => cardOf(town.saves.find((one) => one.name === name)?.text ?? '');
/** The two towns of one saga are one line: the one in which he is. */
function withHomes(all: Row[]): Row[] {
  const homes = new Set<Row>();
  for (const row of all) {
    const card = cardOfRow(row);
    if (!row.found || !row.name.endsWith('-away') || !card) continue;
    row.home = all.find((one) => {
      const own = one !== row && one.found && cardOfRow(one);
      return own && one.name === row.name.slice(0, -'-away'.length) && isPair(own, card);
    });
    if (row.home) homes.add(row.home);
    else row.without.push(DISK.parts.home);
  }
  return all.filter((row) => !homes.has(row));
}
let title = '';
function showRows(words: string) {
  title = words;
  says = '';
  closeScreen('settings');
  showScreen({
    id: 'disk',
    label: title,
    html: diskHtml,
    escape: () => closeScreen('disk'),
    light: true,
  });
}

// ---------- what was put aside ----------
/** Whole towns only. A January that was put aside goes along with "Keep all on disk". */
const asideTowns = () => asides(storage).filter(({ name }) => isMain(name));
function lookAside() {
  // Their pictures carry the number of their game, and are here.
  const read = (name: MainSave, text: string | null, more: Partial<Row>) => {
    const row = rowOf({ saves: [{ name: plainName(name), text: text ?? '' }], pictures: [] });
    return row ? [{ ...row, name, ...more }] : [];
  };
  rows = [
    ...hiddenTowns().flatMap(({ name }) => read(name, saveThere(name), { isHidden: true })),
    ...asideTowns().flatMap(({ key, name }) => read(name as MainSave, storage.get(key), { aside: key })),
  ];
}
function showAside() {
  lookAside();
  showRows(DISK.asideTitle);
}
function asideHtml() {
  const all = [...hiddenTowns(), ...asideTowns()];
  if (!all.length || played()) return '';
  const [{ day, month }] = all;
  return html(
    `<div class="aside"><p>${DISK.aside(all.length, DISK.onDay(day, MONTH_NAMES[month - 1]))}</p><button data-do="show-aside">${DISK.showAside(all.length)}</button></div>`,
  );
}

const mapOfSave = (name: MainSave) =>
  name.startsWith('free-') ? plainName(name).slice('free-'.length) : undefined;
const statusOf = ({ name, town, isHidden, found, home }: Row): ReturnType<typeof fileStatus> | false => {
  if (isHidden || !found) return false;
  const own = fileStatus(name, town.saves.find((one) => one.name === plainName(name))!.text, town.saves);
  const other = home && statusOf(home);
  return !other || other === own ? own : 'known';
};
const missing = () => rows.filter((row) => !row.aside && statusOf(row) === 'missing');

function diskHtml() {
  const busy = restoring ? ' disabled' : '';
  const status = rows.map(statusOf);
  const lost = status.filter((one, i) => !rows[i].aside && one === 'missing').length;
  return html(
    `<header><h1>${title}</h1>${closeButton('disk')}</header>`,
    '<ul class="file">',
    ...rows.map((row, i) => {
      const { found, name, problem, without } = row;
      const about = found
        ? TITLE.town(dateOf(found), countPeople(found))
        : SAVE_PROBLEMS[problem as keyof typeof SAVE_PROBLEMS];
      const isKnown = status[i] === 'here';
      return html(
        `<li><span><b>${placeName(name, found)}</b><small${found ? '' : ' class="warn"'}>${about}</small>`,
        found && without.length > 0 && `<small>${DISK.without(without)}</small>`,
        isKnown && `<small>${DISK.isHere}</small>`,
        row.isHidden && !hasTail(name) && `<small>${DISK.stays}</small>`,
        '</span>',
        '<span class="buttons">',
        row.isHidden &&
          hasTail(name) &&
          `<button class="flat" data-do="delete-town" data-row="${i}"${busy}>${DISK.delete}</button>`,
        found && !isKnown && `<button data-do="open-from-file" data-row="${i}"${busy}>${DISK.open}</button>`,
        '</span>',
        '</li>',
      );
    }),
    '</ul>',
    says && `<p role="status">${says}</p>`,
    rows.length > 1 &&
      lost > 0 &&
      `<div class="buttons"><button class="main" data-do="put-back"${busy}>${DISK.putBack(lost)}</button></div>`,
  );
}

/** True if the town is in its place now. "left" are pictures for which the browser has no room. */
async function putIn(
  { name, town, home }: Pick<Row, 'name' | 'town' | 'home'>,
  itsMarks: TownFile['marks'] = {},
  isCopy = false,
): Promise<{
  at?: MainSave;
  left: number;
}> {
  // The caller has just taken the lock and checked what stands here. Write before the first wait.
  const map = mapOfSave(name);
  const at = map ? newPlace(map) : name;
  const towns = [{ name: at, ...town }, ...(home ? [{ name: home.name, ...home.town }] : [])];
  const ids = openTogether(towns, isCopy);
  const [id] = ids;
  if (!id) return { left: 0 };
  for (const [i, { pictures }] of towns.entries())
    for (const one of pictures) await keepPicture({ ...one, game: ids[i] });
  addMarks(itsMarks);
  const kept = await keptYears(id);
  return { at, left: Math.min(town.pictures.length, PICTURES_KEPT) - kept.length };
}
/** Goes on in the town of this row, after all questions. */
async function goInto(row: Row, page: HTMLElement) {
  if (row.isHidden) showTown(storage, row.name);
  const { at, left } = row.isHidden
    ? { at: row.name, left: 0 }
    : row.aside
      ? { at: exchange(storage, row.name, row.aside) ? row.name : undefined, left: 0 }
      : await putIn(row, marks);
  if (!page.isConnected) return;
  if (!at) return say(isAway() ? NOT_SAVED.stays : DISK.noRoom);
  closeScreen('disk');
  commands.openPlace(at);
  if (left > 0) sayNow(DISK.picturesLeft(left));
}
async function openOne(row: Row): Promise<void> {
  const page = document.getElementById('screen-disk');
  if (!page) return;
  const { name } = row;
  const held = !isAway() || (await takeOver());
  if (!page.isConnected) return;
  if (!held) return say(NOT_SAVED.stays);
  const places = [name, ...(row.home ? [row.home.name] : [])];
  const textsThere = () => places.map((one) => saveThere(one)).join('\n');
  const areEmpty = () => places.every((one) => isEmptyAt(one));
  const there = textsThere();
  const goIn = async (): Promise<void> => {
    // The other window may play again since the question came. It saves first. Only then the texts are compared: the player
    // said yes to the loss of the town that he read about, and of no other.
    const held = await takeOver();
    if (!page.isConnected) return;
    if (!held) return say(NOT_SAVED.stays);
    if (textsThere() !== there || (!there.trim() && !areEmpty())) return openOne(row);
    // All of this comes again when its pictures are here. Nothing is written before that.
    if (
      !isPainted(
        () => row.found,
        () => void restore(goIn),
      )
    )
      return;
    return goInto(row, page);
  };
  // Among the towns of free play there is always room for one more.
  if (areEmpty() || row.isHidden || (mapOfSave(name) && !row.aside)) return goIn();
  // The one in which he is now: the saga of the browser may have two towns as well.
  const { town } = findSave(goesOnAt(name));
  const loses = row.aside ? DISK.swaps : DISK.loses;
  askLoss(
    DISK.question(placeName(name, row.found)),
    town ? loses(dateOf(town), countPeople(town)) : DISK.losesOther,
    row.aside ? DISK.open : DISK.yes,
    () => restore(goIn),
    () => html(!row.aside && `<p class="dim">${DISK.older}</p>`, keepHtml(name)),
  );
}
/** In a question before a town goes: the one in this place, or without a place the one on the screen. */
export const keepHtml = (name?: MainSave) =>
  html(
    `<div class="buttons"><button data-do="keep-on-disk"${name ? ` data-save="${name}"` : ''}>${DISK.keepFirst}</button></div>`,
    says && `<p role="status">${says}</p>`,
  );
// A second click while pictures are still coming in must not make a second copy.
let restoring = false;
async function restore(work: () => Promise<void>) {
  if (restoring) return;
  restoring = true;
  try {
    refreshScreens();
    await work();
  } finally {
    restoring = false;
    if (isOpen('disk')) refreshScreens();
  }
}
async function putBack() {
  let left = 0;
  const page = document.getElementById('screen-disk');
  for (const row of missing()) {
    // While the pictures of the previous town came in another window could have filled this place.
    const held = await takeOver();
    if (!page?.isConnected) return;
    if (!held) return say(NOT_SAVED.stays);
    if (statusOf(row) !== 'missing') continue;
    const done = await putIn(row, marks);
    if (!page.isConnected) return;
    left += done.left;
    if (!done.at) {
      refreshTitle();
      return say(isAway() ? NOT_SAVED.stays : DISK.noRoom);
    }
  }
  refreshTitle();
  say(left > 0 ? DISK.picturesLeft(left) : DISK.back);
}

const groupsNow = () => townGroups(usedPlaces(), (one, next) => partnerOf(one) === next);
/** Each file needs its own click. Browsers can block a second download from the same click. */
function keepButtons() {
  const groups = groupsNow();
  if (!groups.length) return '';
  if (groups.length === 1) return `<button data-do="keep-all">${DISK.keepAll}</button>`;
  return html(
    `<p>${DISK.keepEach}</p>`,
    ...groups.map(
      (_, i) => `<button data-do="keep-all" data-part="${i}">${DISK.keepPart(i + 1, groups.length)}</button>`,
    ),
  );
}

/** The part of the settings about the disk. */
export const diskSettingsHtml = () =>
  html(
    `<p class="dim">${DISK.about}</p>`,
    '<div class="buttons">',
    played() ? `<button data-do="keep-on-disk">${DISK.keep}</button>` : keepButtons(),
    !played() && `<button data-do="choose-file">${DISK.choose}</button>`,
    '</div>',
    says && `<p role="status">${says}</p>`,
    asideHtml(),
    !played() && BUILT && `<p class="dim built">${DISK.built(BUILT)}</p>`,
  );
export const forgetDisk = () => {
  says = '';
};

// ---------- a town that he has ----------
/** Characters that the browser needs for this town, with its January and its last rank. */
const sizeOf = (name: MainSave) => wholeTown(name).reduce((sum, { text }) => sum + text.length, 0);
/** A town of 1,000 people with its January and its last rank. */
const LARGE = 200_000;
let isWarned = false;
/** Is there room for one more town? Once he hears that it is nearly full, as long as there is still room for this one. Then he
 * decides what goes: the game never does. */
export function roomFor(length = LARGE): '' | 'nearly' | 'full' {
  if (!hasRoom(storage, length)) return 'full';
  if (isWarned || hasRoom(storage, 3 * Math.max(length, LARGE))) return '';
  isWarned = true;
  return 'nearly';
}
/** The same town once more, with a number and pictures of its own. Gives its place. */
export async function copyTown(name: MainSave): Promise<MainSave | '' | 'stays'> {
  if (!(await takeOver())) return 'stays';
  if (roomFor(sizeOf(name)) === 'full') return '';
  const town = await fileTownOf(name);
  if (!(await takeOver())) return 'stays';
  return (await putIn({ name, town }, {}, true)).at ?? '';
}
/** "after" puts the page in order. "news" is what happened since he was asked the last time. */
export async function askRemove(name: MainSave, after: () => void, news = ''): Promise<void> {
  // A town that is played in another window is saved first, so that he reads about the town of this moment.
  if (!(await takeOver())) return say(NOT_SAVED.stays);
  refreshTitle();
  const { town } = findSave(name);
  const asked = saveThere(name);
  if (!asked) return;
  const about = town && `${TITLE.town(dateOf(town), countPeople(town))}.`;
  askLoss(
    DISK.remove(placeName(name, town)),
    [news, about, DISK.removeSays].filter(Boolean).join(' '),
    DISK.removeYes,
    async () => {
      if (!(await takeOver())) return say(NOT_SAVED.stays);
      if (saveThere(name) !== asked) return askRemove(name, after, DISK.playedOn);
      if (!removeTown(name)) return say(DISK.notRemoved);
      after();
    },
    () => keepHtml(name),
  );
}
function askDelete({ name, found, town }: Row) {
  askLoss(
    DISK.deleteQuestion(placeName(name, found)),
    `${found ? `${TITLE.town(dateOf(found), countPeople(found))}. ` : ''}${DISK.deleteSays}`,
    DISK.delete,
    async () => {
      if (!(await takeOver())) return say(NOT_SAVED.stays);
      // He agreed to delete the save shown here. It may have been restored, played and removed again.
      if (saveThere(name) === town.saves[0]?.text) deleteTown(storage, name);
      else says = DISK.playedOn;
      lookAside();
      if (rows.length) refreshTitle();
      else closeScreen('disk');
    },
    () => keepHtml(name),
  );
}

onAction({
  'keep-on-disk': oneToDisk,
  'keep-all': (button) => {
    const groups = groupsNow();
    const part = Number(button.dataset.part ?? 0);
    const numbered = button.dataset.part !== undefined;
    if (!groups[part] || numbered !== groups.length > 1) return commands.refresh();
    return toDisk(
      button,
      groups[part].map((name) => fileTownOf(name)),
      plain('senate towns', new Date().toISOString().slice(0, 10), groups.length > 1 ? String(part + 1) : ''),
    );
  },
  'choose-file': chooseFile,
  'open-from-file': (button) => restore(() => openOne(rows[Number(button.dataset.row)])),
  'put-back': () => restore(putBack),
  'show-aside': showAside,
  'delete-town': (button) => askDelete(rows[Number(button.dataset.row)]),
});
